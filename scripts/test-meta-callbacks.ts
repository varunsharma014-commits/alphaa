// Pure tests for Meta's deauthorize / data deletion callbacks (lib/social/meta-signed-request.ts),
// the owner-facing provider sentences (lib/social/errors.ts), the login scopes and the one Graph
// version. No database, no network.
//   npx tsx scripts/test-meta-callbacks.ts
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

process.env.CONNECTOR_SECRET ||= "test-secret-for-meta-callbacks"

let passed = 0
async function test(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`ok   ${name}`) } catch (e) { console.error(`FAIL ${name}\n     ${e instanceof Error ? e.message : e}`); process.exitCode = 1 }
}

async function main() {
  const sr = await import("../src/lib/social/meta-signed-request")
  const er = await import("../src/lib/social/errors")
  const gv = await import("../src/lib/social/graph-version")
  const SECRET = "app-secret-for-tests"
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url")
  const sign = (payload: string, secret = SECRET) => createHmac("sha256", secret).update(payload).digest("base64url")

  await test("signed_request: a correctly signed payload is read", () => {
    const payload = b64({ algorithm: "HMAC-SHA256", issued_at: 1796000000, user_id: "218471" })
    const got = sr.parseSignedRequest(`${sign(payload)}.${payload}`, SECRET)
    assert.equal(got?.user_id, "218471")
    assert.equal(got?.issued_at, 1796000000)
    // signRequest builds the same thing, and a numeric user_id is read as a string.
    assert.equal(sr.parseSignedRequest(sr.signRequest({ algorithm: "HMAC-SHA256", user_id: 42 }, SECRET), SECRET)?.user_id, "42")
  })

  await test("signed_request: Meta's padded, +/ style base64 signature is accepted", () => {
    const payload = b64({ algorithm: "HMAC-SHA256", user_id: "7" })
    const padded = createHmac("sha256", SECRET).update(payload).digest("base64").replace(/\+/g, "-").replace(/\//g, "_")
    assert.equal(sr.parseSignedRequest(`${padded}.${payload}`, SECRET)?.user_id, "7")
  })

  await test("signed_request: bad signature, wrong secret, tampered payload, wrong algorithm are refused", () => {
    const payload = b64({ algorithm: "HMAC-SHA256", user_id: "218471" })
    assert.equal(sr.parseSignedRequest(`${sign(payload, "other-secret")}.${payload}`, SECRET), null)
    assert.equal(sr.parseSignedRequest(`${sign(payload)}.${b64({ algorithm: "HMAC-SHA256", user_id: "999" })}`, SECRET), null)
    assert.equal(sr.parseSignedRequest(`${"A".repeat(43)}.${payload}`, SECRET), null)
    assert.equal(sr.parseSignedRequest(`AAAA.${payload}`, SECRET), null) // wrong length never reaches the compare
    const none = b64({ algorithm: "none", user_id: "218471" })
    assert.equal(sr.parseSignedRequest(`${sign(none)}.${none}`, SECRET), null)
    const noUser = b64({ algorithm: "HMAC-SHA256" })
    assert.equal(sr.parseSignedRequest(`${sign(noUser)}.${noUser}`, SECRET), null)
    const oddUser = b64({ algorithm: "HMAC-SHA256", user_id: "12; drop" })
    assert.equal(sr.parseSignedRequest(`${sign(oddUser)}.${oddUser}`, SECRET), null)
  })

  await test("signed_request: junk in, null out (never throws)", () => {
    for (const bad of [null, undefined, 12, "", "abc", "a.b.c", ".", "x.", ".y", "!!!.???", "a".repeat(9000)]) assert.equal(sr.parseSignedRequest(bad, SECRET), null)
    const payload = b64({ algorithm: "HMAC-SHA256", user_id: "1" })
    assert.equal(sr.parseSignedRequest(`${sign(payload)}.${payload}`, ""), null) // no app secret = nothing verifies
    assert.equal(sr.parseSignedRequest(`${sign(payload)}.${payload}`, null), null)
    const notJson = Buffer.from("not json").toString("base64url")
    assert.equal(sr.parseSignedRequest(`${sign(notJson)}.${notJson}`, SECRET), null)
  })

  await test("deletion code: mine verifies and carries the time, anything else doesn't", () => {
    const now = Date.UTC(2026, 11, 2, 10, 0, 0)
    const code = sr.deletionCode("218471", SECRET, now)
    assert.match(code, /^d1\.[0-9a-z]+\.[0-9a-f]{12}\.[0-9a-f]{24}$/)
    assert.ok(!code.includes("218471"), "the Meta user id is not in the code")
    assert.equal(sr.readDeletionCode(code, SECRET)?.at.toISOString(), "2026-12-02T10:00:00.000Z")
    assert.equal(sr.readDeletionCode(code, "other"), null)
    assert.equal(sr.readDeletionCode(code.slice(0, -1) + (code.endsWith("0") ? "1" : "0"), SECRET), null)
    assert.equal(sr.readDeletionCode(code.replace(/^d1\.[0-9a-z]+/, "d1.zzzz"), SECRET), null)
    for (const bad of [null, "", "d1", "d1.a.b.c", 5]) assert.equal(sr.readDeletionCode(bad, SECRET), null)
    assert.notEqual(sr.deletionCode("218471", SECRET, now), sr.deletionCode("218472", SECRET, now))
  })

  await test("provider errors: the owner reads a sentence, never the platform's words", () => {
    const e = new er.ProviderError("Facebook", 400, "OAuthException (#190) Error validating access token: Session has expired")
    assert.equal(e.kind, "expired")
    assert.equal(er.isExpired(e), true)
    assert.equal(er.ownerError(e, "Instagram"), "My access to Instagram ran out. Reconnect Instagram and I’ll pick up where I left off.")
    assert.ok(er.rawOf(e).includes("#190"))
    // Meta types almost every error "OAuthException": a bad parameter is not a lost login.
    assert.equal(new er.ProviderError("Facebook", 400, "OAuthException (#100) Invalid parameter").kind, "other")
    assert.equal(new er.ProviderError("Facebook", 400, "OAuthException (#190/463) Error validating access token").kind, "expired")
    assert.equal(new er.ProviderError("Facebook", 400, "OAuthException (#100/1359188) Invalid parameter No Payment Method Update payment method").kind, "billing")
    assert.equal(new er.ProviderError("Facebook", 400, "OAuthException (#100/1885272) Invalid parameter Budget Is Too Low Your ad set budget must be more than CA$1.45 or your ads may not deliver.").kind, "budget")
    assert.equal(new er.ProviderError("LinkedIn", 429, "throttled").kind, "busy")
    assert.equal(new er.ProviderError("LinkedIn", 403, "ACCESS_DENIED").kind, "permission")
    assert.equal(new er.ProviderError("LinkedIn", 426, "{\"message\":\"Requested version 20250901 is not active\"}").kind, "other")
    // A sentence a provider wrote for the owner passes; a payload or status line never does.
    assert.equal(er.ownerError(new Error("Instagram posts need an image."), "Instagram"), "Instagram posts need an image.")
    for (const raw of ["HTTP 500", "{\"error\":{\"message\":\"(#100) param\"}}", "TypeError: fetch failed", "invalid_request", "Unsupported get request. Object with ID '1784' does not exist [fbtrace_id]"]) {
      const said = er.ownerError(new Error(raw), "Facebook")
      assert.equal(said, "Facebook didn’t accept that just now. Nothing changed. Try again in a minute.", raw)
    }
    for (const k of ["expired", "permission", "busy", "other"] as const) {
      const s = er.providerSentence("LinkedIn", k)
      assert.ok(!/[—–]| - /.test(s), `no dashes: ${s}`)
      assert.ok(!/\b(we|us|our)\b/i.test(s), `first person: ${s}`)
    }
    assert.match(er.loginRefusal("Facebook & Instagram", "access_denied user_denied"), /^You closed Facebook & Instagram before/)
    assert.match(er.loginRefusal("LinkedIn profile", "server_error"), /didn’t connect\. Nothing changed/)
  })

  await test("platformOfUrl names the platform and never echoes the URL", () => {
    assert.equal(er.platformOfUrl("https://graph.facebook.com/v24.0/me/accounts?access_token=SECRET"), "Facebook")
    assert.equal(er.platformOfUrl("https://www.linkedin.com/oauth/v2/accessToken"), "LinkedIn")
    assert.equal(er.platformOfUrl("https://api.linkedin.com/rest/posts"), "LinkedIn")
    assert.equal(er.platformOfUrl("https://open.tiktokapis.com/v2/oauth/token/"), "TikTok")
    assert.equal(er.platformOfUrl("https://api.x.com/2/tweets"), "X")
    assert.equal(er.platformOfUrl("not a url"), "That platform")
  })

  await test("Meta login asks for exactly the five round 1 permissions (insights only behind the env switch)", async () => {
    delete process.env.META_INSIGHTS_IN_LOGIN
    delete process.env.META_LOGIN_CONFIG_ID
    process.env.META_APP_ID = "1"
    const m = await import("../src/lib/social/providers/meta")
    assert.deepEqual([...m.ROUND1_SCOPES].sort(), ["instagram_basic", "instagram_content_publish", "pages_manage_posts", "pages_read_engagement", "pages_show_list"])
    assert.deepEqual(m.loginScopes(), m.ROUND1_SCOPES)
    const url = new URL(m.meta.authUrl({ state: "s", redirectUri: "https://alphaa.app/api/social/callback/meta" }))
    assert.equal(url.searchParams.get("scope"), m.ROUND1_SCOPES.join(","))
    assert.ok(!/business_management|ads_/.test(url.search))
    assert.equal(url.pathname, `/${gv.META_GRAPH_VERSION}/dialog/oauth`)
    process.env.META_INSIGHTS_IN_LOGIN = "1"
    assert.deepEqual(m.loginScopes(), [...m.ROUND1_SCOPES, "instagram_manage_insights", "read_insights"])
    delete process.env.META_INSIGHTS_IN_LOGIN
    process.env.META_LOGIN_CONFIG_ID = "123"
    const cfg = new URL(m.meta.authUrl({ state: "s", redirectUri: "https://alphaa.app/api/social/callback/meta" }))
    assert.equal(cfg.searchParams.get("config_id"), "123")
    assert.equal(cfg.searchParams.get("scope"), null)
    delete process.env.META_LOGIN_CONFIG_ID
  })

  await test("one Graph version under lib/social, and it is a listed one", () => {
    assert.match(gv.META_GRAPH_VERSION, /^v2[1-6]\.0$/)
    const dir = join(__dirname, "../src/lib/social")
    const files = [...readdirSync(dir).map((f) => join(dir, f)), ...readdirSync(join(dir, "providers")).map((f) => join(dir, "providers", f))].filter((f) => f.endsWith(".ts") && !f.endsWith("graph-version.ts"))
    for (const f of files) assert.ok(!/(graph|www)\.facebook\.com\/v\d+\.\d/.test(readFileSync(f, "utf8")), `${f} hard-codes a Graph version`)
  })

  await test("LinkedIn posting uses the same API version default as LinkedIn Ads", async () => {
    delete process.env.LINKEDIN_VERSION
    delete process.env.LINKEDIN_ADS_VERSION
    const li = await import("../src/lib/social/providers/linkedin")
    const ads = await import("../src/lib/linkedin-ads/api")
    assert.equal(li.rest("t")["LinkedIn-Version"], ads.LI_ADS_VERSION())
    assert.equal(li.rest("t")["LinkedIn-Version"], "202611")
  })

  console.log(`\n${passed} passed${process.exitCode ? ", with failures" : ""}`)
}
main()
