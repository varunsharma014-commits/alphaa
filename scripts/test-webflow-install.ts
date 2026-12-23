// Webflow install: the callback's state gate, the token that waits for sign-up (seal / open /
// expiry / single use), the site choice and the owner sentences. Pure: no database, no network.
//   npx tsx scripts/test-webflow-install.ts
process.env.CONNECTOR_SECRET ||= "test-only-secret"
import {
  WF_PENDING_MAX_AGE, checkWebflowState, chooseSite, memoryPendingStore, openPendingWith, pickSite, sealPendingWith, sitePickNote, webflowErrorMessage,
  type PendingRecord, type WfSite,
} from "../src/lib/connector/webflow"
import { wixErrorMessage } from "../src/lib/connector/wix"
import { looksFriendly } from "../src/lib/errors"
import { needsCanonicalHost } from "../src/lib/oauth-base"

let passed = 0
let failed = 0
const ok = (name: string, cond: unknown) => {
  if (cond) passed++
  else {
    failed++
    console.error(`FAIL ${name}`)
  }
}
const eq = (name: string, got: unknown, want: unknown) => ok(`${name} (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`, JSON.stringify(got) === JSON.stringify(want))
const b64 = (o: unknown) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url")

async function main() {
  // --- one host for the whole install (the state cookie) -------------------------------------
  for (const p of ["webflow", "shopify", "wix", "wp"]) ok(`${p} start moves to the canonical host`, needsCanonicalHost(`/api/connect/${p}/start`))
  ok("callbacks still move", needsCanonicalHost("/api/connect/webflow/callback") && needsCanonicalHost("/api/gads/callback"))
  ok("webhooks and tags stay put", !needsCanonicalHost("/api/webhooks/shopify") && !needsCanonicalHost("/api/webhooks/wix") && !needsCanonicalHost("/api/tag/abc"))

  // --- state gate ---------------------------------------------------------------------------
  eq("no state = missing (restart at the Install URL)", checkWebflowState(null, "n1", null), { ok: false, reason: "missing" })
  eq("empty state = missing", checkWebflowState("", "n1", "u1"), { ok: false, reason: "missing" })
  eq("state, no cookie = invalid", checkWebflowState(b64({ nonce: "n1" }), undefined, null), { ok: false, reason: "invalid" })
  eq("wrong nonce = invalid", checkWebflowState(b64({ nonce: "n2" }), "n1", null), { ok: false, reason: "invalid" })
  eq("state without a nonce = invalid", checkWebflowState(b64({ userId: "u1" }), "n1", "u1"), { ok: false, reason: "invalid" })
  eq("non-string nonce = invalid", checkWebflowState(b64({ nonce: 5 }), "5", null), { ok: false, reason: "invalid" })
  eq("garbage state = invalid", checkWebflowState("%%%not-json", "n1", null), { ok: false, reason: "invalid" })
  eq("JSON that isn't an object = invalid", checkWebflowState(b64("null"), "n1", null), { ok: false, reason: "invalid" })
  eq("another account's state = mismatch", checkWebflowState(b64({ userId: "u2", nonce: "n1" }), "n1", "u1"), { ok: false, reason: "mismatch" })
  eq("signed-in match", checkWebflowState(b64({ userId: "u1", nonce: "n1" }), "n1", "u1"), { ok: true, userId: "u1" })
  eq("signed-out install (no account in state)", checkWebflowState(b64({ nonce: "n1" }), "n1", null), { ok: true, userId: null })
  eq("started signed in, session ended at Webflow", checkWebflowState(b64({ userId: "u1", nonce: "n1" }), "n1", null), { ok: true, userId: "u1" })
  eq("started signed out, signed in since", checkWebflowState(b64({ nonce: "n1" }), "n1", "u1"), { ok: true, userId: null })

  // --- pending token --------------------------------------------------------------------------
  const TOKEN = "wf-test-token-123"
  const t0 = 1_800_000_000_000
  {
    const map = new Map<string, PendingRecord>()
    const store = memoryPendingStore(map)
    const cookie = await sealPendingWith(store, TOKEN, t0)
    ok("cookie doesn't carry the token", !cookie.includes(TOKEN) && !Buffer.from(cookie.split(".")[2] ?? "", "base64").toString("utf8").includes(TOKEN))
    eq("one record stored", map.size, 1)
    const [key, rec] = [...map.entries()][0]
    ok("stored key is a hash, not the handle", /^[0-9a-f]{64}$/.test(key))
    ok("stored token is encrypted", !rec.tokenEnc.includes(TOKEN) && rec.tokenEnc.split(".").length === 3)
    eq("expires after 60 minutes", rec.exp - t0, 3_600_000)
    eq("max age is 60 minutes", WF_PENDING_MAX_AGE, 3600)
    // a restart = a new store object over the same durable rows
    eq("opens after a restart", await openPendingWith(memoryPendingStore(map), cookie, t0 + 59 * 60_000), TOKEN)
    eq("single use: second open gets nothing", await openPendingWith(memoryPendingStore(map), cookie, t0 + 59 * 60_000 + 1), null)
    eq("record removed after use", map.size, 0)
  }
  {
    const map = new Map<string, PendingRecord>()
    const store = memoryPendingStore(map)
    const cookie = await sealPendingWith(store, TOKEN, t0)
    eq("expired at 60 minutes", await openPendingWith(store, cookie, t0 + 3_600_000), null)
    eq("an expired try burns the record", map.size, 0)
    eq("and stays dead earlier in time too", await openPendingWith(store, cookie, t0 + 1), null)
  }
  {
    const store = memoryPendingStore()
    const a = await sealPendingWith(store, "token-a", t0)
    const b = await sealPendingWith(store, "token-b", t0)
    ok("handles are random per install", a !== b)
    eq("each cookie opens its own token (b)", await openPendingWith(store, b, t0 + 1), "token-b")
    eq("each cookie opens its own token (a)", await openPendingWith(store, a, t0 + 1), "token-a")
    eq("no cookie", await openPendingWith(store, undefined, t0), null)
    eq("empty cookie", await openPendingWith(store, "", t0), null)
    eq("garbled cookie", await openPendingWith(store, "abc.def.ghi", t0), null)
    const c = await sealPendingWith(store, TOKEN, t0)
    const parts = c.split(".")
    const flipped = [parts[0], parts[1], Buffer.from(Buffer.from(parts[2], "base64").map((x, i) => (i === 0 ? x ^ 1 : x))).toString("base64")].join(".")
    eq("tampered cookie", await openPendingWith(store, flipped, t0 + 1), null)
    eq("the real cookie still works after a tampered try", await openPendingWith(store, c, t0 + 1), TOKEN)
    eq("a cookie for a store that lost the row (unknown handle)", await openPendingWith(memoryPendingStore(), await sealPendingWith(store, TOKEN, t0), t0 + 1), null)
  }
  {
    // two requests racing for one cookie: the store hands the record out once
    const store = memoryPendingStore()
    const cookie = await sealPendingWith(store, TOKEN, t0)
    const got = await Promise.all([openPendingWith(store, cookie, t0 + 1), openPendingWith(store, cookie, t0 + 1)])
    eq("a race yields the token once", got.filter(Boolean).length, 1)
  }

  // --- site choice ---------------------------------------------------------------------------
  const A: WfSite = { id: "2", shortName: "zeta", customDomains: [{ id: "d", url: "www.zeta.com" }] }
  const B: WfSite = { id: "1", shortName: "alpha-shop" }
  const C: WfSite = { id: "3", shortName: "midway" }
  eq("no sites", chooseSite([], "zeta.com"), null)
  eq("custom domain match", chooseSite([B, A], "zeta.com"), { site: A, matched: true, count: 2, needsSitePick: false })
  eq("webflow.io match", chooseSite([A, C, B], "midway.webflow.io")?.site.id, "3")
  eq("one site, other host: taken, no pick flag", chooseSite([A], "other.com"), { site: A, matched: false, count: 1, needsSitePick: false })
  eq("one site, no website on file", chooseSite([A], null), { site: A, matched: false, count: 1, needsSitePick: false })
  eq("several sites, none matches: flagged", chooseSite([A, C, B], "other.com")?.needsSitePick, true)
  eq("several sites, none matches: same pick whatever order (1)", chooseSite([A, C, B], "other.com")?.site.id, "1")
  eq("several sites, none matches: same pick whatever order (2)", chooseSite([C, B, A], null)?.site.id, "1")
  eq("pickSite agrees", pickSite([C, A, B], "nope.com")?.id, "1")
  eq("no note for their own site", sitePickNote("zeta.com", false), null)
  const note = sitePickNote("alpha-shop.webflow.io", true) ?? ""
  eq("the owner sentence", note, "I connected alpha-shop.webflow.io. If that’s the wrong site, disconnect and authorize only the site you want.")
  ok("note reads as an owner sentence", looksFriendly(note))

  // --- provider text never reaches the owner ---------------------------------------------------
  const quiet = console.error
  console.error = () => {}
  const RAW = "ValidationError: fieldData.category_ref is required {code:400}"
  for (const status of [400, 401, 403, 404, 409, 429, 500, 503]) {
    const wfMsg = webflowErrorMessage(status, { message: RAW, details: [{ message: "x_y_z broke" }] })
    const wixMsg = wixErrorMessage(status, { message: RAW, details: { applicationError: { description: RAW } } })
    ok(`webflow ${status}: no raw text`, !wfMsg.includes("ValidationError") && !/said:/i.test(wfMsg) && !wfMsg.includes(String(status)))
    ok(`wix ${status}: no raw text`, !wixMsg.includes("ValidationError") && !/said:/i.test(wixMsg) && !wixMsg.includes(String(status)))
    ok(`webflow ${status}: owner sentence`, looksFriendly(wfMsg))
    ok(`wix ${status}: owner sentence`, looksFriendly(wixMsg))
    ok(`${status}: no dashes`, !/[—–]/.test(wfMsg + wixMsg))
  }
  console.error = quiet

  // Required image fields the post didn't set: cover first, then the first body picture.
  {
    const { imageFieldValue } = await import("../src/lib/connector/webflow")
    const cover = { url: "https://x.com/c.png", alt: "A cover" }
    ok("image: uses the cover", JSON.stringify(imageFieldValue("Image", cover, "<p>a</p>", "T")) === JSON.stringify(cover))
    ok("image: multi-image is a list", JSON.stringify(imageFieldValue("MultiImage", cover, "", "T")) === JSON.stringify([cover]))
    ok("image: falls back to the body picture", JSON.stringify(imageFieldValue("Image", undefined, '<p><img alt="Shop" src="https://x.com/a.png?a=1&amp;b=2"></p>', "T")) === JSON.stringify({ url: "https://x.com/a.png?a=1&b=2", alt: "Shop" }))
    ok("image: title as alt when the picture has none", (imageFieldValue("Image", undefined, '<img src="https://x.com/a.png">', "T") as { alt: string }).alt === "T")
    ok("image: none when the post has no picture", imageFieldValue("Image", undefined, '<img src="http://x.com/a.png">', "T") === null)
  }

  // Publishing when the slug is already in the collection.
  {
    const { republishChoice, webflowErrorMessage: wem } = await import("../src/lib/connector/webflow")
    ok("slug: free", republishChoice(null, "T", "name") === "new")
    ok("slug: our undone draft is reused", republishChoice({ isDraft: true, fieldData: { name: " t " } }, "T", "name") === "reuse")
    ok("slug: a live item keeps its slug", republishChoice({ isDraft: false, fieldData: { name: "T" } }, "T", "name") === "rename")
    ok("slug: someone else's draft is left alone", republishChoice({ isDraft: true, fieldData: { name: "Other" } }, "T", "name") === "rename")
    const logged: string[] = []
    const prev = console.error
    console.error = (...a: unknown[]) => void logged.push(a.join(" "))
    wem(400, { message: "Validation Error", details: [{ param: "slug", description: "Unique value is already in database" }] })
    console.error = prev
    ok("error log names the field", logged.join(" ").includes("slug: Unique value"))
  }

  // Text fields with a character limit.
  {
    const { fitText } = await import("../src/lib/connector/webflow")
    const long = "word ".repeat(40).trim()
    ok("fit: short text untouched", fitText("abc", 140) === "abc" && fitText(long, undefined) === long)
    ok("fit: within the limit, on a word break", fitText(long, 140).length <= 140 && fitText(long, 140).endsWith("word"))
    const { tooLongLimit } = await import("../src/lib/connector/webflow")
    ok("fit: reads the limit from Webflow's refusal", tooLongLimit('{"details":[{"description":"Is too long (maximum is 140 characters), got: 161"}]}') === 140 && tooLongLimit("Validation Error") === null)
    ok("fit: one long word is cut hard", fitText("x".repeat(200), 140).length === 140)
  }

  console.log(`${passed} passed, ${failed} failed`)
  if (failed) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
