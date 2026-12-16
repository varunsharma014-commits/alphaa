// Fixture tests for the social providers + Shopify webhook verification + gating. No network, no DB.
// Run: CONNECTOR_SECRET=test-only-key RESEND_API_KEY=re_test npx tsx scripts/test-integrations-fixtures.ts
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"

process.env.CONNECTOR_SECRET = process.env.CONNECTOR_SECRET || "test-only-key"
Object.assign(process.env, { META_APP_ID: "29091869270477242", META_APP_SECRET: "ms", LINKEDIN_CLIENT_ID: "lid", LINKEDIN_CLIENT_SECRET: "ls", LINKEDIN_PAGES_CLIENT_ID: "pid", LINKEDIN_PAGES_CLIENT_SECRET: "ps", SHOPIFY_API_SECRET: "shpss_test" })
delete process.env.META_LOGIN_CONFIG_ID; delete process.env.META_INSIGHTS_IN_LOGIN; delete process.env.LINKEDIN_ORG_SCOPES

let n = 0
const t = async (name: string, f: () => unknown | Promise<unknown>) => { await f(); n++; console.log("ok -", name) }

type Call = { url: string; init?: RequestInit }
const calls: Call[] = []
let routes: [RegExp, () => Response][] = []
const json = (b: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", ...headers } })
globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
  const url = String(u); calls.push({ url, init })
  const r = routes.find(([re]) => re.test(url))
  if (!r) throw new Error("unmocked fetch " + url.replace(/access_token=[^&]+/, "access_token=X"))
  return r[1]()
}) as typeof fetch

const noop = (async () => undefined) as never
async function main() {
  const { meta, ROUND1_SCOPES, loginScopes } = await import("../src/lib/social/providers/meta")
  const { linkedin, linkedinPages } = await import("../src/lib/social/providers/linkedin")
  const { providerConfigured, PROVIDERS } = await import("../src/lib/social/types")
  const { signState, readState } = await import("../src/lib/social/oauth")
  const { dec } = await import("../src/lib/social/store")

  await t("meta round 1 asks exactly the five approved permissions", () => {
    assert.deepEqual([...ROUND1_SCOPES].sort(), ["instagram_basic", "instagram_content_publish", "pages_manage_posts", "pages_read_engagement", "pages_show_list"])
    assert.deepEqual(loginScopes(), ROUND1_SCOPES)
    const u = new URL(meta.authUrl({ state: "s", redirectUri: "https://x/cb" }))
    assert.equal(u.searchParams.get("scope"), ROUND1_SCOPES.join(","))
    assert.equal(u.searchParams.get("client_id"), "29091869270477242")
    assert.ok(!/ads_|business_management|insights/.test(u.search))
  })
  await t("meta with a login configuration sends config_id and no scope", () => {
    process.env.META_LOGIN_CONFIG_ID = "2980076495687685"
    const u = new URL(meta.authUrl({ state: "s", redirectUri: "https://x/cb" }))
    assert.equal(u.searchParams.get("config_id"), "2980076495687685")
    assert.equal(u.searchParams.get("override_default_response_type"), "true")
    assert.equal(u.searchParams.get("scope"), null)
    delete process.env.META_LOGIN_CONFIG_ID
  })
  await t("meta connect: pages + linked instagram, paging, tokens encrypted; publish FB text/photo and IG two-step", async () => {
    routes = [
      [/oauth\/access_token\?.*grant_type=fb_exchange_token/, () => json({ access_token: "LONG" })],
      [/oauth\/access_token/, () => json({ access_token: "SHORT" })],
      [/\/me\/accounts/, () => json({ data: [{ id: "P1", name: "Shop", access_token: "PT1", instagram_business_account: { id: "IG1", username: "shop" } }, { id: "P2", name: "Two", access_token: "PT2" }] })],
      [/\/me\?fields=id/, () => json({ id: "123" })],
    ]
    const out = await meta.connect({ code: "c", redirectUri: "https://x/cb", userId: "u" })
    assert.deepEqual(out.map((a) => [a.platform, a.externalId]), [["facebook", "P1"], ["instagram", "IG1"], ["facebook", "P2"]])
    assert.equal(dec(out[1].tokenEnc), "PT1"); assert.equal(out[1].extra?.pageId, "P1")
    assert.ok(!out.some((a) => a.tokenEnc.includes("PT1")))
    const acc = (i: number) => ({ id: "x", ...out[i], status: "active" as const, connectedAt: "", profileAt: "" }) as never
    calls.length = 0
    routes = [[/\/P1\/feed/, () => json({ id: "P1_9" })]]
    const r1 = await meta.publish(acc(0), { text: "hello" } as never, noop)
    assert.equal(r1.externalId, "P1_9"); assert.equal((calls[0].init!.body as URLSearchParams).get("message"), "hello")
    routes = [[/\/P1\/photos/, () => json({ id: "ph", post_id: "P1_10" })]]
    assert.equal((await meta.publish(acc(0), { text: "t", imageUrl: "https://i/x.jpg" } as never, noop)).externalId, "P1_10")
    routes = [[/\/IG1\/media_publish/, () => json({ id: "M1" })], [/\/IG1\/media$/, () => json({ id: "C1" })], [/\/C1\?fields=status_code/, () => json({ status_code: "FINISHED" })], [/\/M1\?fields=permalink/, () => json({ permalink: "https://instagram.com/p/abc" })]]
    const ig = await meta.publish(acc(1), { text: "cap", imageUrl: "https://i/x.jpg" } as never, noop)
    assert.equal(ig.url, "https://instagram.com/p/abc")
    await assert.rejects(meta.publish(acc(1), { text: "no image" } as never, noop), /need an image/)
    routes = [[/\/IG1\/media$/, () => json({ id: "C2" })], [/\/C2\?fields=status_code/, () => json({ status_code: "ERROR" })]]
    await assert.rejects(meta.publish(acc(1), { text: "x", imageUrl: "https://i/x.jpg" } as never, noop), /couldn.t process the image/)
  })
  await t("meta connect with no pages says so", async () => {
    routes = [[/oauth\/access_token/, () => json({ access_token: "A" })], [/\/me\/accounts/, () => json({ data: [] })], [/\/me\?fields=id/, () => json({ id: "1" })]]
    await assert.rejects(meta.connect({ code: "c", redirectUri: "r", userId: "u" }), /No Facebook Pages/)
  })
  await t("linkedin profile: scopes, org scopes only behind the flag, connect + image post shape", async () => {
    const sc = (u: string) => new URL(u).searchParams.get("scope")!.split(" ")
    assert.deepEqual(sc(linkedin.authUrl({ state: "s", redirectUri: "r" })), ["openid", "profile", "w_member_social"])
    routes = [[/accessToken/, () => json({ access_token: "LT", expires_in: 5184000 })], [/userinfo/, () => json({ sub: "abc", name: "Vee" })]]
    const out = await linkedin.connect({ code: "c", redirectUri: "r" } as never)
    assert.equal(out.length, 1); assert.equal(out[0].externalId, "urn:li:person:abc")
    calls.length = 0
    routes = [[/images\?action=initializeUpload/, () => json({ value: { uploadUrl: "https://upload.li/u", image: "urn:li:image:1" } })], [/upload\.li/, () => new Response(null, { status: 201 })], [/rest\/posts/, () => new Response(null, { status: 201, headers: { "x-restli-id": "urn:li:share:77" } })]]
    const acc = { id: "x", ...out[0], status: "active", connectedAt: "", profileAt: "" } as never
    const r = await linkedin.publish(acc, { text: "Hi #tag (x)", title: "T", imageBytes: Buffer.from("png") } as never, noop)
    assert.equal(r.url, "https://www.linkedin.com/feed/update/urn:li:share:77")
    const post = calls.find((c) => /rest\/posts/.test(c.url))!
    const body = JSON.parse(post.init!.body as string)
    assert.equal(body.author, "urn:li:person:abc"); assert.equal(body.commentary, "Hi \\#tag \\(x\\)"); assert.equal(body.content.media.id, "urn:li:image:1"); assert.equal(body.lifecycleState, "PUBLISHED")
    const h = post.init!.headers as Record<string, string>
    assert.ok(h["LinkedIn-Version"] && h["X-Restli-Protocol-Version"] === "2.0.0" && h.Authorization === "Bearer LT")
    await assert.rejects(linkedin.publish({ ...(acc as object), expiresAt: "2020-01-01T00:00:00Z" } as never, { text: "x" } as never, noop), /expired/)
    routes = [[/rest\/posts/, () => json({ message: "nope" }, 403)]]
    await assert.rejects(linkedin.publish(acc, { text: "x" } as never, noop))
  })
  await t("linkedin company Pages app: own client id, three org scopes, ACL -> organization accounts", async () => {
    const u = new URL(linkedinPages.authUrl({ state: "s", redirectUri: "r" }))
    assert.equal(u.searchParams.get("client_id"), "pid")
    assert.equal(u.searchParams.get("scope"), "w_organization_social r_organization_social rw_organization_admin")
    routes = [[/accessToken/, () => json({ access_token: "PTK", expires_in: 100 })], [/organizationAcls/, () => json({ elements: [{ organization: "urn:li:organization:555" }] })], [/organizations\/555/, () => json({ localizedName: "Acme", vanityName: "acme" })]]
    const out = await linkedinPages.connect({ code: "c", redirectUri: "r" } as never)
    assert.deepEqual([out[0].externalId, out[0].name, out[0].handle, out[0].extra?.kind], ["urn:li:organization:555", "Acme", "acme", "organization"])
    routes = [[/accessToken/, () => json({ access_token: "PTK", expires_in: 100 })], [/organizationAcls/, () => json({ elements: [] })]]
    await assert.rejects(linkedinPages.connect({ code: "c", redirectUri: "r" } as never), /admin of/)
    routes = [[/accessToken/, () => json({ access_token: "PTK", expires_in: 100 })], [/organizationAcls/, () => json({}, 403)]]
    await assert.rejects(linkedinPages.connect({ code: "c", redirectUri: "r" } as never), /didn.t show me your company Pages/)
  })
  await t("providers are gated on their keys (Coming soon) and states are signed, bound to user + provider", () => {
    for (const k of ["LINKEDIN_PAGES_CLIENT_ID", "LINKEDIN_PAGES_CLIENT_SECRET"]) delete process.env[k]
    assert.equal(providerConfigured("linkedin_pages"), false); assert.equal(providerConfigured("tiktok"), false)
    assert.ok(PROVIDERS.includes("linkedin_pages"))
    const s = signState("user1", "meta")
    assert.equal(readState(s, "meta")?.u, "user1"); assert.equal(readState(s, "linkedin"), null)
    assert.equal(readState(s.slice(0, -2) + "xx", "meta"), null); assert.equal(readState(null, "meta"), null)
  })
  await t("shopify: webhook + OAuth HMAC, tamper/missing/wrong-secret rejected", async () => {
    const { verifyShopifyWebhook, verifyShopifyHmac } = await import("../src/lib/connector/shopify")
    const raw = JSON.stringify({ shop_domain: "alphaa-test.myshopify.com", customer: { id: 1 } })
    const sig = createHmac("sha256", "shpss_test").update(raw).digest("base64")
    assert.ok(verifyShopifyWebhook(raw, sig)); assert.ok(!verifyShopifyWebhook(raw + " ", sig)); assert.ok(!verifyShopifyWebhook(raw, null)); assert.ok(!verifyShopifyWebhook(raw, sig, ""))
    const q = new URLSearchParams({ shop: "a.myshopify.com", code: "c", timestamp: "1", state: "s" })
    q.set("hmac", createHmac("sha256", "shpss_test").update("code=c&shop=a.myshopify.com&state=s&timestamp=1").digest("hex"))
    assert.ok(verifyShopifyHmac(q)); q.set("code", "d"); assert.ok(!verifyShopifyHmac(q))
  })
  await t("email platforms: Mailchimp + Constant Contact say Coming soon until their keys exist; key platforms open, switchable off", async () => {
    const { providerConfigured: pc } = await import("../src/lib/email-integrations/store")
    for (const k of ["MAILCHIMP_CLIENT_ID", "MAILCHIMP_CLIENT_SECRET", "CONSTANT_CONTACT_CLIENT_ID", "CONSTANT_CONTACT_CLIENT_SECRET", "BREVO_ENABLED"]) delete process.env[k]
    assert.equal(pc("mailchimp"), false); assert.equal(pc("constantcontact"), false)
    for (const p of ["klaviyo", "brevo", "mailerlite", "activecampaign", "kit"] as const) assert.equal(pc(p), true)
    process.env.MAILCHIMP_CLIENT_ID = "a"; assert.equal(pc("mailchimp"), false, "id alone is not enough")
    process.env.MAILCHIMP_CLIENT_SECRET = "b"; assert.equal(pc("mailchimp"), true)
    process.env.BREVO_ENABLED = "0"; assert.equal(pc("brevo"), false)
  })
  console.log(`\n${n} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })
