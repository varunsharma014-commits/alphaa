// Unit tests for agency-style Meta access (partner access): ids, the Graph request shapes, parsing
// (fixtures shaped like Meta's Business Asset Management docs: /{business-id}/client_ad_accounts,
// /client_pages, /{asset}/assigned_users), the ownership checks, and the token choice for a partner
// connection. Mocked fetch only: never calls Meta, never changes an account.
// Run: npx tsx scripts/test-meta-partner.ts
import assert from "node:assert/strict"
import {
  ACCOUNT_FIELDS, accessProblem, accountReq, assignReq, claimBlocker, cleanBusinessId, dropReq, findShared, listReq, missingEnv, normalizeActId, normalizePageId,
  pageReq, pagesFor, parseAccount, parseList, parsePage, partnerEmail, PARTNER_STEPS, REMOVE_STEPS, type Claim, type SharedAccount, type SharedPage,
} from "../src/lib/metaads/partner-rules"
import { graph } from "../src/lib/metaads/graph"

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) { await fn(); passed++; console.log(`ok - ${name}`) }

const BIZ = "574311160209067"
// GET /{business-id}/client_ad_accounts (AdAccount nodes; `business` = the business that owns the account).
const CLIENT_ACCOUNTS = { data: [
  { id: "act_1111111111", account_id: "1111111111", name: "Bright Smile Dental", account_status: 1, currency: "USD", timezone_name: "America/Chicago", business: { id: "9001", name: "Bright Smile LLC" } },
  { id: "act_2222222222", account_id: "2222222222", name: "Oak Roofing", account_status: 3, currency: "CAD", timezone_name: "America/Toronto", business: { id: "9002", name: "Oak Roofing Inc" } },
  { account_id: "3333333333", name: "No act prefix", account_status: 1, currency: "USD", timezone_name: "UTC" },
  { name: "broken row" },
], paging: { cursors: { before: "a", after: "b" } } }
const OWNED_ACCOUNTS = { data: [{ id: "act_7777777777", name: "Alphaa.app", account_status: 1, currency: "USD", timezone_name: "America/Toronto", business: { id: BIZ, name: "GT" } }] }
// GET /{business-id}/client_pages
const CLIENT_PAGES = { data: [
  { id: "501", name: "Bright Smile Dental", business: { id: "9001", name: "Bright Smile LLC" }, instagram_business_account: { id: "17841400000000001", username: "brightsmile" } },
  { id: "502", name: "Oak Roofing", business: { id: "9002", name: "Oak Roofing Inc" } },
  { id: "503", name: "Owner unknown" },
  { id: "not-a-page" },
] }
const accounts = parseList(CLIENT_ACCOUNTS, parseAccount)
const owned = parseList(OWNED_ACCOUNTS, parseAccount)
const pages = parseList(CLIENT_PAGES, parsePage)

async function main() {
  await test("config: both settings needed, names only; a business id is digits", () => {
    assert.deepEqual(missingEnv({ businessId: null, hasToken: false }), ["META_PARTNER_BUSINESS_ID", "META_SYSTEM_USER_TOKEN"])
    assert.deepEqual(missingEnv({ businessId: BIZ, hasToken: false }), ["META_SYSTEM_USER_TOKEN"])
    assert.deepEqual(missingEnv({ businessId: BIZ, hasToken: true }), [])
    assert.equal(cleanBusinessId(` ${BIZ} `), BIZ)
    assert.equal(cleanBusinessId("EAAB-token-pasted-here"), null)
    assert.equal(cleanBusinessId(""), null)
    assert.equal(cleanBusinessId(undefined), null)
  })

  await test("ids: act_…, digits, an Ads Manager link, spaces and dashes; junk is refused", () => {
    assert.equal(normalizeActId("act_1111111111"), "act_1111111111")
    assert.equal(normalizeActId(" 1111111111 "), "act_1111111111")
    assert.equal(normalizeActId("ACT_1111111111"), "act_1111111111")
    assert.equal(normalizeActId("1111-1111-11"), "act_1111111111")
    assert.equal(normalizeActId("https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1111111111&business_id=9001"), "act_1111111111")
    for (const bad of ["", "act_", "abc", "12", "act_12ab34", "1111111111/insights", "act_1111111111?fields=x"]) assert.equal(normalizeActId(bad), null, bad)
    assert.equal(normalizePageId("501501"), "501501")
    assert.equal(normalizePageId("https://business.facebook.com/settings/pages/?asset_id=501501501"), "501501501")
    assert.equal(normalizePageId("me/accounts"), null)
  })

  await test("requests: lists, single reads, assign and drop have Meta's documented shape", () => {
    assert.deepEqual(listReq(BIZ, "client_ad_accounts"), { path: `${BIZ}/client_ad_accounts`, method: "GET", params: { fields: ACCOUNT_FIELDS, limit: "100" } })
    assert.equal(listReq(BIZ, "client_pages").path, `${BIZ}/client_pages`)
    assert.match(String(listReq(BIZ, "client_pages").params.fields), /instagram_business_account\{id,username\}/)
    assert.equal(accountReq("act_1").path, "act_1")
    assert.match(String(pageReq("501").params.fields), /access_token/)
    assert.deepEqual(assignReq("ad_account", "act_1", "sys1", BIZ), { path: "act_1/assigned_users", method: "POST", params: { user: "sys1", tasks: ["MANAGE", "ADVERTISE", "ANALYZE"] } })
    assert.deepEqual(assignReq("page", "501", "sys1", BIZ), { path: "501/assigned_users", method: "POST", params: { user: "sys1", tasks: ["ADVERTISE", "ANALYZE"], business: BIZ } })
    assert.deepEqual(dropReq("ad_account", "act_1", BIZ), { path: `${BIZ}/ad_accounts`, method: "DELETE", params: { adaccount_id: "act_1" } })
    assert.deepEqual(dropReq("page", "501", BIZ), { path: `${BIZ}/pages`, method: "DELETE", params: { page_id: "501" } })
    // No request ever creates, edits or deletes a campaign, ad set or ad.
    for (const r of [listReq(BIZ, "client_ad_accounts"), accountReq("act_1"), pageReq("501"), assignReq("ad_account", "act_1", "s", BIZ), assignReq("page", "5", "s", BIZ), dropReq("ad_account", "act_1", BIZ), dropReq("page", "5", BIZ)]) assert.doesNotMatch(r.path, /campaigns|adsets|\/ads$|adcreatives/)
  })

  await test("the assign request is sent as form fields, tasks as a JSON array, token never in the path", async () => {
    const calls: { url: string; method: string; body: URLSearchParams }[] = []
    globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
      calls.push({ url: String(input), method: init?.method ?? "GET", body: new URLSearchParams(String(init?.body ?? "")) })
      return new Response(JSON.stringify({ success: true }), { status: 200, headers: { "Content-Type": "application/json" } })
    }) as typeof fetch
    const r = assignReq("page", "501", "sys1", BIZ)
    await graph(r.path, "SYSTEM_TOKEN", { method: r.method, params: r.params })
    assert.equal(calls.length, 1)
    assert.match(calls[0].url, /\/501\/assigned_users$/)
    assert.doesNotMatch(calls[0].url, /SYSTEM_TOKEN/)
    assert.equal(calls[0].method, "POST")
    assert.equal(calls[0].body.get("user"), "sys1")
    assert.deepEqual(JSON.parse(calls[0].body.get("tasks")!), ["ADVERTISE", "ANALYZE"])
    assert.equal(calls[0].body.get("business"), BIZ)
  })

  await test("parsing: client ad accounts and Pages; broken rows dropped; no token kept", () => {
    assert.equal(accounts.length, 3)
    assert.deepEqual(accounts[0], { id: "act_1111111111", name: "Bright Smile Dental", account_status: 1, currency: "USD", timezone_name: "America/Chicago", business: { id: "9001", name: "Bright Smile LLC" } })
    assert.equal(accounts[2].id, "act_3333333333")
    assert.equal(accounts[2].business, null)
    assert.equal(pages.length, 3)
    assert.deepEqual(pages[0], { id: "501", name: "Bright Smile Dental", business: { id: "9001", name: "Bright Smile LLC" }, ig: { id: "17841400000000001", name: "@brightsmile" } })
    assert.equal(pages[1].ig, null)
    const withToken = parsePage({ id: "501", name: "P", access_token: "PAGE_TOKEN" })!
    assert.equal(withToken.hasToken, true)
    assert.doesNotMatch(JSON.stringify(withToken), /PAGE_TOKEN/)
    assert.equal(parsePage({ id: "501", name: "P", access_token: "" })!.hasToken, false)
    assert.deepEqual(parseList(null, parseAccount), [])
    assert.deepEqual(parseList({ error: { message: "(#200)" } }, parseAccount), [])
  })

  const claims: Claim[] = [
    { userId: "brandA", adAccountId: "act_1111111111", pageId: "501" },
    { userId: "brandB", adAccountId: null, pageId: null },
  ]
  await test("ownership: only an account the system user really sees", () => {
    const lists = { client: accounts, owned }
    assert.equal(findShared("act_1111111111", lists, false)?.source, "client")
    assert.equal(findShared("act_9999999999", lists, false), null, "not shared with our business")
    assert.equal(findShared("act_7777777777", lists, false), null, "our own account is never offered to a customer")
    assert.equal(findShared("act_7777777777", lists, true)?.source, "owned")
  })

  await test("ownership: an asset another brand holds is refused; the same brand may re-check its own", () => {
    assert.match(claimBlocker(claims, "brandC", { adAccountId: "act_1111111111" })!, /already connected to another Agent Winnie business/)
    assert.match(claimBlocker(claims, "brandC", { pageId: "501" })!, /Facebook Page is already connected/)
    assert.equal(claimBlocker(claims, "brandA", { adAccountId: "act_1111111111", pageId: "501" }), null)
    assert.equal(claimBlocker(claims, "brandC", { adAccountId: "act_2222222222", pageId: "502" }), null)
    assert.equal(claimBlocker(claims, "brandC", { adAccountId: null, pageId: null }), null, "empty ids never match another brand's empty picks")
    assert.equal(claimBlocker([], "brandC", { adAccountId: "act_1111111111" }), null)
  })

  await test("ownership: Pages offered = same owner business as the ad account, unclaimed", () => {
    const oak = accounts[1]
    assert.deepEqual(pagesFor(oak, pages, claims, "brandC").map((p) => p.id), ["502"])
    // Bright Smile's Page is held by brandA: brandC is offered nothing, brandA still sees it.
    assert.deepEqual(pagesFor(accounts[0], pages, claims, "brandC"), [])
    assert.deepEqual(pagesFor(accounts[0], pages, claims, "brandA").map((p) => p.id), ["501"])
    // Owner unknown on either side: never offered (no other client's Page names leak).
    assert.deepEqual(pagesFor(accounts[2], pages, [], "brandC"), [])
    const lone: SharedAccount = { ...oak, business: { id: "9999", name: "Other" } }
    assert.deepEqual(pagesFor(lone, pages as SharedPage[], [], "brandC"), [])
  })

  await test("missing permission is reported in plain words, no dashes, no token", () => {
    const perm = accessProblem("ad account", "(#200) Requires ads_management permission to manage the object")
    assert.match(perm, /Manage campaigns/)
    assert.match(accessProblem("Page", "(#10) Application does not have permission for this action"), /Ads and Leads/)
    assert.match(accessProblem("ad account", "(#100) Object with ID 'act_1' does not exist"), /can’t find that ad account/)
    assert.match(accessProblem("Page", "Error validating access token: Session has expired (#190)"), /My own access/)
    for (const s of [perm, accessProblem("Page", "boom"), REMOVE_STEPS, ...PARTNER_STEPS(BIZ)]) assert.doesNotMatch(s, / [—–-] /, s)
  })

  await test("steps + hand-off email: the Business ID, the click path, the deep link, removable any time", () => {
    const steps = PARTNER_STEPS(BIZ)
    assert.ok(steps.some((s) => s.includes(BIZ)))
    assert.ok(steps[0].includes("business.facebook.com/settings/partners"))
    assert.ok(steps.some((s) => /Manage campaigns/.test(s)) && steps.some((s) => /Ads and Leads/.test(s)) && steps.some((s) => /pixel/.test(s) && /Instagram/.test(s)))
    assert.ok(PARTNER_STEPS(BIZ, "GT").some((s) => s.includes(BIZ) && s.includes("“GT”")), "the name Meta shows for the partner is explained")
    assert.ok(!steps.some((s) => s.includes("“GT”")))
    const mail = partnerEmail({ business: "Bright Smile", businessId: BIZ })
    assert.match(mail.subject, /Bright Smile/)
    assert.ok(mail.text.includes(BIZ) && /no password is shared/.test(mail.text) && /remove the partner any time/.test(mail.text) && /paying Meta directly/.test(mail.text))
    assert.equal(mail.text.split("\n").filter((l) => /^\d\. /.test(l)).length, steps.length)
  })

  await test("a partner connection uses the system user token; a login connection its own; neither leaks", async () => {
    process.env.TOKEN_ENCRYPTION_KEY ||= "0".repeat(64)
    const { decToken, isPartner } = await import("../src/lib/metaads/store")
    delete process.env.META_SYSTEM_USER_TOKEN
    assert.throws(() => decToken({ kind: "partner", tokenEnc: "" }), (e: Error) => !/EAAB|token=/.test(e.message))
    process.env.META_SYSTEM_USER_TOKEN = " SYS_TOKEN_1 "
    assert.equal(decToken({ kind: "partner", tokenEnc: "" }), "SYS_TOKEN_1")
    assert.equal(decToken({ kind: "partner", tokenEnc: "ignored" }), "SYS_TOKEN_1")
    assert.equal(isPartner({ kind: "partner" }), true)
    assert.equal(isPartner({}), false)
    assert.equal(isPartner(null), false)
    const { metaPartnerConfigured } = await import("../src/lib/metaads/connect")
    delete process.env.META_PARTNER_BUSINESS_ID
    assert.equal(metaPartnerConfigured(), false, "token alone is not enough")
    process.env.META_PARTNER_BUSINESS_ID = BIZ
    assert.equal(metaPartnerConfigured(), true)
    delete process.env.META_SYSTEM_USER_TOKEN
    assert.equal(metaPartnerConfigured(), false, "id alone is not enough")
  })

  console.log(`\n${passed} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })
