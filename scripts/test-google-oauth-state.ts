// Pure tests for the main Google connect: the signed OAuth state (sign / verify, expiry, wrong
// brand, tampering), the stored-token helpers (sealed round trip, old plain rows pass through),
// and the rule for telling Google on disconnect. No database, no Google, no network.
// Run: npx tsx scripts/test-google-oauth-state.ts
import assert from "node:assert/strict"

// Test-only values, set before the modules load (never the real ones).
process.env.CONNECTOR_SECRET = "test-only-secret"
process.env.DATABASE_URL ||= "postgresql://test@localhost:1/none" // lib/db is imported, never queried

let passed = 0
function test(name: string, fn: () => void) { fn(); passed++; console.log(`ok - ${name}`) }

async function main() {
  const g = await import("../src/lib/google")
  const { gadsAuthUrl } = await import("../src/lib/gads/oauth")
  const HOUR = 60 * 60_000
  const now = Date.UTC(2026, 11, 2, 12)

  test("state: sign then verify gives back the brand, the return page and the wants", () => {
    const raw = g.signGoogleState("user_abc", { returnTo: "onboarding", ret: "tok.sig", want: "listing,search" }, now)
    const s = g.readGoogleState(raw, now + 1000)
    assert.ok(s)
    assert.equal(s.u, "user_abc"); assert.equal(s.p, "google"); assert.equal(s.returnTo, "onboarding")
    assert.equal(s.ret, "tok.sig"); assert.equal(s.want, "listing,search")
    assert.match(s.n, /^[0-9a-f]{16}$/)
  })
  test("state: two states for the same brand differ (nonce)", () => {
    assert.notEqual(g.signGoogleState("u", {}, now), g.signGoogleState("u", {}, now))
  })
  test("state: good for 60 minutes, refused after", () => {
    const raw = g.signGoogleState("u1", {}, now)
    assert.ok(g.readGoogleState(raw, now + HOUR - 1000))
    assert.equal(g.readGoogleState(raw, now + HOUR + 1000), null)
    assert.equal(g.readGoogleState(raw, now - 10 * 60_000), null) // dated in the future
  })
  test("state: the caller's wrong-brand check has what it needs", () => {
    const s = g.readGoogleState(g.signGoogleState("user_a", {}, now), now)
    assert.ok(s)
    const signedIn: string = "user_b"
    assert.equal(s.u === signedIn, false)
    assert.equal(s.u === "user_a", true)
  })
  test("state: tampering is refused (body swapped, signature changed, extra part)", () => {
    const raw = g.signGoogleState("user_a", { returnTo: "integrations" }, now)
    const [body, sig] = raw.split(".")
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), u: "user_victim" })).toString("base64url")
    assert.equal(g.readGoogleState(`${forged}.${sig}`, now), null)
    assert.equal(g.readGoogleState(`${body}.${sig.slice(0, -2)}AA`, now), null)
    assert.equal(g.readGoogleState(`${body}.${sig}.x`, now), null)
    assert.equal(g.readGoogleState(body, now), null)
  })
  test("state: the old unsigned format, junk and nothing are refused", () => {
    const old = Buffer.from(JSON.stringify({ userId: "user_a", nonce: "n", returnTo: "onboarding" })).toString("base64url")
    assert.equal(g.readGoogleState(old, now), null)
    for (const v of [null, undefined, "", "a.b", "....", "%%%"]) assert.equal(g.readGoogleState(v, now), null)
    // Only the whitelisted page name is ever read from an untrusted state.
    assert.equal(g.peekReturnTo(old), "onboarding")
    assert.equal(g.peekReturnTo(Buffer.from(JSON.stringify({ returnTo: "https://evil.example" })).toString("base64url")), "integrations")
    assert.equal(g.peekReturnTo("junk"), "integrations"); assert.equal(g.peekReturnTo(null), "integrations")
  })
  test("state: signed with another secret, or for another flow, is refused", () => {
    const raw = g.signGoogleState("user_a", {}, now)
    process.env.CONNECTOR_SECRET = "another-secret"
    assert.equal(g.readGoogleState(raw, now), null)
    process.env.CONNECTOR_SECRET = "test-only-secret"
    assert.ok(g.readGoogleState(raw, now))
  })

  test("tokens: sealed value round trips and never contains the token", () => {
    const plain = "1//0gExampleRefreshToken-abc_DEF.123"
    const sealed = g.sealToken(plain)
    assert.notEqual(sealed, plain); assert.ok(!sealed.includes(plain)); assert.ok(g.isSealedToken(sealed))
    assert.equal(g.readToken(sealed), plain)
    assert.notEqual(g.sealToken(plain), sealed) // fresh IV each time
  })
  test("tokens: sealing twice changes nothing", () => {
    const sealed = g.sealToken("ya29.a0Example")
    assert.equal(g.sealToken(sealed), sealed)
    assert.equal(g.readToken(g.sealToken(sealed)), "ya29.a0Example")
  })
  test("tokens: an old plain row passes through unchanged, null stays null", () => {
    for (const v of ["ya29.a0AfH6.with.three.dots", "1//0gPlain", "aaa.bbb.ccc"]) { assert.equal(g.isSealedToken(v), false); assert.equal(g.readToken(v), v) }
    assert.equal(g.readToken(null), null); assert.equal(g.readToken(undefined), null)
  })
  test("tokens: a damaged sealed value throws instead of returning junk", () => {
    const sealed = g.sealToken("secret-token")
    assert.throws(() => g.readToken(sealed.slice(0, -4) + "AAAA"))
  })

  test("revoke rule: only when nothing else could share the grant", () => {
    const me = "brand1"
    assert.equal(g.lastGoogleGrant([{ userId: me, kind: "main" }], me, "main"), true)
    assert.equal(g.lastGoogleGrant([], me, "main"), true) // row already deleted
    assert.equal(g.lastGoogleGrant([{ userId: me, kind: "main" }, { userId: me, kind: "drive" }], me, "main"), false)
    assert.equal(g.lastGoogleGrant([{ userId: me, kind: "main" }, { userId: me, kind: "gads" }], me, "gads"), false)
    assert.equal(g.lastGoogleGrant([{ userId: me, kind: "drive" }], me, "drive"), true)
    // Another brand of the same login holds a Google sign-in: keep the grant.
    assert.equal(g.lastGoogleGrant([{ userId: me, kind: "main" }, { userId: "brand2", kind: "main" }], me, "main"), false)
  })

  test("Ads sign-in asks for its own scope only (include_granted_scopes off)", () => {
    const u = new URL(gadsAuthUrl("s"))
    assert.equal(u.searchParams.get("include_granted_scopes"), "false")
    assert.equal(u.searchParams.get("scope"), "https://www.googleapis.com/auth/adwords")
  })

  console.log(`\n${passed} passed`)
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
