// Wix App Market install, dashboard page proof, billing and webhook rules. Pure: no database, no Wix.
//   CONNECTOR_SECRET=test-only-key npx tsx scripts/test-wix-install.ts
import assert from "node:assert/strict"
import { createHmac, createSign, generateKeyPairSync } from "node:crypto"
import {
  INSTANCE_MAX_AGE_MS, afterWixRemoved, isInstanceId, openWixPending, readWixInstance, readWixLink, readWixState, sealWixPending,
  signWixLink, signWixState, verifyWixWebhook, wixDashboardUrl, wixEventKind, wixIsPaid, wixPlanFor, wixPlanNow, wixPublicKeyPem, wixUpgradeUrl, wixBlogMissing, WIX_BLOG_APP_ID,
} from "@/lib/connector/wix-app"
import { storeBilled, hasStripePlan, hasPaidPlan, wixBilledInstance, wixSubMarker, shopifyBilledShop } from "@/lib/billing"
import { routePolicy } from "@/lib/team/routes"
import { safeNext } from "@/lib/auth-redirect"

const SECRET = "wix-app-secret-for-tests"
const KEY = "state-key-for-tests"
const INSTANCE = "07e5ceb7-a0e6-4b12-8f0e-3d1c2b4a5f60"
const OTHER = "9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f"
const NOW = 1_800_000_000_000

// --- the signed `instance` Wix puts on the dashboard page URL ---
const b64 = (s: string) => Buffer.from(s).toString("base64url")
function signInstance(data: Record<string, unknown>, secret = SECRET) {
  const body = b64(JSON.stringify(data))
  return `${createHmac("sha256", secret).update(body).digest("base64url")}.${body}`
}
const base = { instanceId: INSTANCE, signDate: new Date(NOW - 60_000).toISOString(), uid: "wix-user-1", permissions: "OWNER", siteOwnerId: "wix-user-1", vendorProductId: null }
{
  assert.ok(isInstanceId(INSTANCE))
  assert.ok(!isInstanceId("not-a-guid"))
  assert.ok(!isInstanceId(undefined))

  const ok = readWixInstance(signInstance(base), { secret: SECRET, now: NOW })
  assert.ok(ok.ok)
  assert.deepEqual({ id: ok.instance.instanceId, uid: ok.instance.uid, owner: ok.instance.owner, plan: ok.instance.vendorProductId }, { id: INSTANCE, uid: "wix-user-1", owner: true, plan: null })

  // a site collaborator is a real Wix user but not the owner: no plan or billing for them
  const collab = readWixInstance(signInstance({ ...base, uid: "wix-user-2", permissions: null }), { secret: SECRET, now: NOW })
  assert.ok(collab.ok && !collab.instance.owner, "a collaborator is not the owner")

  assert.deepEqual(readWixInstance(undefined, { secret: SECRET, now: NOW }), { ok: false, why: "missing" })
  assert.deepEqual(readWixInstance("", { secret: SECRET, now: NOW }), { ok: false, why: "missing" })
  assert.deepEqual(readWixInstance(signInstance(base, "another-secret"), { secret: SECRET, now: NOW }), { ok: false, why: "forged" }, "signed with another app's secret")

  // tampered: the data is swapped for another site's, the signature kept
  const [sig] = signInstance(base).split(".")
  const swapped = `${sig}.${b64(JSON.stringify({ ...base, instanceId: OTHER }))}`
  assert.deepEqual(readWixInstance(swapped, { secret: SECRET, now: NOW }), { ok: false, why: "forged" }, "a changed instanceId breaks the signature")
  assert.deepEqual(readWixInstance(b64(JSON.stringify(base)), { secret: SECRET, now: NOW }), { ok: false, why: "forged" }, "unsigned")
  assert.deepEqual(readWixInstance(signInstance({ ...base, instanceId: "abc" }), { secret: SECRET, now: NOW }), { ok: false, why: "forged" }, "no real instanceId")
  assert.deepEqual(readWixInstance(signInstance(base), { secret: "", now: NOW }), { ok: false, why: "forged" }, "no app secret configured = nothing is trusted")

  // expired: older than one day (App Market review: reject a stale signed instance), no date at all, or dated in the future
  const old = signInstance({ ...base, signDate: new Date(NOW - INSTANCE_MAX_AGE_MS - 1000).toISOString() })
  assert.deepEqual(readWixInstance(old, { secret: SECRET, now: NOW }), { ok: false, why: "expired" })
  assert.ok(readWixInstance(signInstance({ ...base, signDate: new Date(NOW - INSTANCE_MAX_AGE_MS + 60_000).toISOString() }), { secret: SECRET, now: NOW }).ok, "just under a day is fine")
  const { signDate: _d, ...undated } = base
  void _d
  assert.deepEqual(readWixInstance(signInstance(undated), { secret: SECRET, now: NOW }), { ok: false, why: "expired" }, "no date = can't prove it is recent")
  assert.deepEqual(readWixInstance(signInstance({ ...base, signDate: new Date(NOW + 3_600_000).toISOString() }), { secret: SECRET, now: NOW }), { ok: false, why: "expired" }, "dated in the future")

  // anonymous: Wix signs `aid` and no uid for someone who is not signed in to Wix
  const anon = signInstance({ ...base, uid: null, aid: "anon-1", permissions: null })
  assert.deepEqual(readWixInstance(anon, { secret: SECRET, now: NOW }), { ok: false, why: "anonymous" }, "the dashboard page shows nothing to an anonymous visitor")
  assert.ok(readWixInstance(anon, { secret: SECRET, now: NOW, allowAnonymous: true }).ok, "the install redirect accepts it (the signature is the proof)")

  // a duplicated site carries where it came from, and is its own install
  const dup = readWixInstance(signInstance({ ...base, instanceId: OTHER, originInstanceId: INSTANCE }), { secret: SECRET, now: NOW })
  assert.ok(dup.ok && dup.instance.instanceId === OTHER && dup.instance.originInstanceId === INSTANCE)
}

// --- state for an install started from Alphaa: signed, bound to the browser, expires ---
{
  const { state, nonce } = signWixState({ uid: "row1", now: NOW }, KEY)
  assert.deepEqual(readWixState(state, nonce, { now: NOW, key: KEY }), { nonce, uid: "row1", exp: NOW + 3_600_000 })
  assert.equal(readWixState(state, "other-nonce", { now: NOW, key: KEY }), null, "another browser's callback is refused")
  assert.equal(readWixState(state, null, { now: NOW, key: KEY }), null, "no cookie = refused")
  assert.equal(readWixState(state, nonce, { now: NOW + 3_600_001, key: KEY }), null, "expired")
  assert.equal(readWixState(state, nonce, { now: NOW, key: "wrong" }), null, "wrong key")
  assert.equal(readWixState(state, nonce, { now: NOW, key: "" }), null, "no key")
  const [body, sig] = state.split(".")
  const forged = b64(JSON.stringify({ nonce, uid: "victim-row", exp: NOW + 3_600_000 }))
  assert.equal(readWixState(`${forged}.${sig}`, nonce, { now: NOW, key: KEY }), null, "a changed row id breaks the signature")
  assert.equal(readWixState(body, nonce, { now: NOW, key: KEY }), null, "unsigned")
  // the old plain base64 state ({ userId, nonce }) is refused
  assert.equal(readWixState(b64(JSON.stringify({ userId: "row1", nonce })), nonce, { now: NOW, key: KEY }), null)
  const anon = signWixState({ uid: null, now: NOW }, KEY)
  assert.equal(readWixState(anon.state, anon.nonce, { now: NOW, key: KEY })?.uid, null, "a signed-out start has no row yet")
}

// --- "Finish setting up": the short-lived link out of the Wix dashboard page ---
{
  const link = signWixLink({ instanceId: INSTANCE, wixUid: "wix-user-1", now: NOW }, KEY)
  assert.deepEqual(readWixLink(link, { now: NOW, key: KEY }), { instanceId: INSTANCE, wixUid: "wix-user-1", exp: NOW + 30 * 60_000 })
  assert.equal(readWixLink(link, { now: NOW + 30 * 60_000 + 1, key: KEY }), null, "30 minutes, then it is dead")
  assert.equal(readWixLink(link, { now: NOW, key: "wrong" }), null)
  const [, sig] = link.split(".")
  assert.equal(readWixLink(`${b64(JSON.stringify({ instanceId: OTHER, wixUid: null, exp: NOW + 60_000 }))}.${sig}`, { now: NOW, key: KEY }), null, "can't be pointed at another site")
  assert.equal(readWixLink(null, { now: NOW, key: KEY }), null)
  // a state can't be replayed as a link, or a link as a state (different signed text)
  const { state, nonce } = signWixState({ uid: "row1", now: NOW }, KEY)
  assert.equal(readWixLink(state, { now: NOW, key: KEY }), null)
  assert.equal(readWixState(link, nonce, { now: NOW, key: KEY }), null)
}

// --- the parked install: sealed, expires, holds no token ---
if (process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY) {
  const sealed = sealWixPending({ instanceId: INSTANCE, uid: null, confirmed: false, label: "Bright Smile Dental" }, 1000)
  assert.ok(!sealed.includes(INSTANCE), "the install is not readable in the cookie")
  assert.deepEqual(openWixPending(sealed, 2000), { instanceId: INSTANCE, uid: null, confirmed: false, label: "Bright Smile Dental" })
  assert.equal(openWixPending(sealed, 1000 + 3_600_001), null, "expired")
  assert.equal(openWixPending("garbage"), null)
  assert.equal(openWixPending(undefined), null)
  assert.equal(openWixPending(sealWixPending({ instanceId: "nope", uid: null, confirmed: true, label: null }, 1000), 2000), null, "not a real install id")
  const yes = openWixPending(sealWixPending({ instanceId: INSTANCE, uid: "row1", confirmed: true, label: null }, 1000), 2000)
  assert.deepEqual(yes, { instanceId: INSTANCE, uid: "row1", confirmed: true, label: null })
  // `confirmed` is only ever true when it was sealed true: anything else reads as "ask first"
  assert.equal(openWixPending(sealWixPending({ instanceId: INSTANCE, uid: null, confirmed: "yes" as unknown as boolean, label: null }, 1000), 2000)?.confirmed, false)
} else console.log("(parked-install checks skipped: no encryption key in this shell)")

// --- which plan a Wix package pays for ---
{
  assert.equal(wixPlanFor("Starter"), "starter")
  assert.equal(wixPlanFor("starter-yearly"), "starter")
  assert.equal(wixPlanFor("Pro"), "pro")
  assert.equal(wixPlanFor("pro_yearly"), "pro")
  assert.equal(wixPlanFor("Growth"), "growth")
  assert.equal(wixPlanFor("growth-pro"), "growth", "growth is checked before pro")
  assert.equal(wixPlanFor("Premium"), "pro")
  assert.equal(wixPlanFor("approval"), "starter", "\"pro\" inside another word is not Pro")
  assert.equal(wixPlanFor("e8f429d4-0a6a-468f-8044-87f519a53202"), "starter", "an id nobody mapped never grants more than the cheapest plan")
  assert.equal(wixPlanFor(null), "starter")
  // WIX_PLAN_IDS: opaque plan ids mapped by hand (the map wins over the name)
  const map = { "e8f429d4-0a6a-468f-8044-87f519a53202": "growth" as const, pro: "starter" as const }
  assert.equal(wixPlanFor("E8F429D4-0A6A-468F-8044-87F519A53202", map), "growth")
  assert.equal(wixPlanFor("Pro", map), "starter")

  const paid = { instance: { instanceId: INSTANCE, isFree: false, billing: { packageName: "Pro", billingCycle: "YEARLY", expirationDate: "2027-12-02T00:00:00Z", autoRenewing: true } } }
  assert.ok(wixIsPaid(paid))
  assert.deepEqual(wixPlanNow(paid), { name: "Pro", alphaaPlan: "pro", amount: null, currency: null, interval: "year", renewsAt: "2027-12-02T00:00:00Z" })
  // cancelled but still inside the paid period: still paid, and no renewal date is promised
  const ending = { instance: { isFree: false, billing: { packageName: "Starter", billingCycle: "MONTHLY", expirationDate: "2027-01-02T00:00:00Z", autoRenewing: false } } }
  assert.deepEqual(wixPlanNow(ending), { name: "Starter", alphaaPlan: "starter", amount: null, currency: null, interval: "month", renewsAt: null })
  assert.equal(wixPlanNow({ instance: { isFree: true } }), null, "free = no plan")
  assert.equal(wixPlanNow({ instance: { isFree: true, billing: { packageName: "Pro" } } }), null, "isFree wins over a stale package")
  assert.equal(wixPlanNow({ instance: { isFree: false } }), null, "no package named = not treated as paid")
  assert.equal(wixPlanNow({ instance: { billing: { packageName: "Pro" } } }), null, "isFree missing = not treated as paid")
  assert.equal(wixPlanNow(null), null)
  assert.equal(wixPlanNow({}), null)
}

// --- the paid marker: one field, one billing source ---
{
  const u = { stripeSubscriptionId: wixSubMarker(INSTANCE), subscriptionStatus: "active" }
  assert.equal(u.stripeSubscriptionId, `wix:${INSTANCE}`)
  assert.equal(wixBilledInstance(u), INSTANCE)
  assert.equal(storeBilled(u), "wix")
  assert.ok(hasPaidPlan(u), "the Wix marker is a paid plan for every gate and cron")
  assert.ok(!hasStripePlan(u), "and never a Stripe plan (no portal, no Stripe checkout, no Stripe cancel)")
  assert.equal(shopifyBilledShop(u), null)
  assert.equal(storeBilled({ stripeSubscriptionId: "shopify:bright-smile.myshopify.com" }), "shopify")
  assert.equal(storeBilled({ stripeSubscriptionId: "sub_123" }), null)
  assert.equal(wixBilledInstance({ stripeSubscriptionId: "sub_123" }), null)
  assert.equal(wixBilledInstance({ stripeSubscriptionId: null }), null)
  assert.ok(hasStripePlan({ stripeSubscriptionId: "sub_123", subscriptionStatus: "active" }))
}

// --- Wix links ---
assert.equal(wixUpgradeUrl(INSTANCE, "app-123"), `https://www.wix.com/apps/upgrade/app-123?appInstanceId=${INSTANCE}`)
assert.equal(wixDashboardUrl(INSTANCE, "app-123"), `https://www.wix.com/my-account/app/app-123/${INSTANCE}`)

// --- webhooks: a JWT signed with the app's key pair; we hold only the public key ---
{
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
  const pem = publicKey.export({ type: "spki", format: "pem" }).toString()
  const jwt = (payload: Record<string, unknown>, o: { alg?: string; key?: typeof privateKey } = {}) => {
    const head = b64(JSON.stringify({ alg: o.alg ?? "RS256", typ: "JWT" }))
    const body = b64(JSON.stringify(payload))
    const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(o.key ?? privateKey).toString("base64url")
    return `${head}.${body}.${sig}`
  }
  // Wix nests JSON strings: jwt.data → { eventType, instanceId, data: "<json>" }
  const event = (eventType: string, data: Record<string, unknown> = {}, instanceId = INSTANCE) => ({ data: JSON.stringify({ eventType, instanceId, data: JSON.stringify(data) }), iat: Math.floor(NOW / 1000), exp: Math.floor(NOW / 1000) + 600 })

  const purchased = verifyWixWebhook(jwt(event("PaidPlanPurchased", { vendorProductId: "Pro", cycle: "MONTHLY", operationTimeStamp: "2026-12-02T10:00:00Z" })), { publicKey: pem, now: NOW })
  assert.deepEqual(purchased, { eventType: "PaidPlanPurchased", instanceId: INSTANCE, data: { vendorProductId: "Pro", cycle: "MONTHLY", operationTimeStamp: "2026-12-02T10:00:00Z" } })
  // already-parsed objects (not strings) read the same
  assert.equal(verifyWixWebhook(jwt({ data: { eventType: "AppRemoved", instanceId: INSTANCE, data: {} } }), { publicKey: pem, now: NOW })?.eventType, "AppRemoved")

  // signed by someone else
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 })
  assert.equal(verifyWixWebhook(jwt(event("AppRemoved"), { key: other.privateKey }), { publicKey: pem, now: NOW }), null, "another key pair")
  // tampered: the body is swapped for another site's, the signature kept
  const good = jwt(event("AppRemoved"))
  const [h, , s] = good.split(".")
  assert.equal(verifyWixWebhook(`${h}.${b64(JSON.stringify(event("AppRemoved", {}, OTHER)))}.${s}`, { publicKey: pem, now: NOW }), null, "a changed instanceId breaks the signature")
  // "alg: none" and HMAC-with-the-public-key are refused
  assert.equal(verifyWixWebhook(`${b64(JSON.stringify({ alg: "none" }))}.${b64(JSON.stringify(event("AppRemoved")))}.`, { publicKey: pem, now: NOW }), null)
  const hsHead = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const hsBody = b64(JSON.stringify(event("AppRemoved")))
  assert.equal(verifyWixWebhook(`${hsHead}.${hsBody}.${createHmac("sha256", pem).update(`${hsHead}.${hsBody}`).digest("base64url")}`, { publicKey: pem, now: NOW }), null, "HS256 signed with the public key")
  // expired, malformed, no key configured, no real instance id
  assert.equal(verifyWixWebhook(good, { publicKey: pem, now: NOW + 601_000 }), null, "expired")
  assert.equal(verifyWixWebhook("not a jwt", { publicKey: pem, now: NOW }), null)
  assert.equal(verifyWixWebhook(JSON.stringify({ eventType: "AppRemoved", instanceId: INSTANCE }), { publicKey: pem, now: NOW }), null, "plain JSON is never trusted")
  assert.equal(verifyWixWebhook(good, { publicKey: "", now: NOW }), null, "no public key = everything refused")
  assert.equal(verifyWixWebhook(jwt(event("AppRemoved", {}, "nope")), { publicKey: pem, now: NOW }), null)

  // WIX_PUBLIC_KEY as it gets pasted into an env var
  const oneLine = pem.replace(/\n/g, "\\n")
  assert.equal(wixPublicKeyPem(oneLine), pem.trim())
  assert.ok(verifyWixWebhook(good, { publicKey: wixPublicKeyPem(oneLine), now: NOW }))
  const bare = pem.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "")
  assert.ok(verifyWixWebhook(good, { publicKey: wixPublicKeyPem(bare), now: NOW }), "bare base64 works too")
  assert.ok(verifyWixWebhook(good, { publicKey: wixPublicKeyPem(`"${oneLine}"`), now: NOW }), "quoted works too")
  assert.equal(wixPublicKeyPem(""), "")
}

// --- which events we act on ---
{
  assert.equal(wixEventKind("AppInstalled"), "installed")
  assert.equal(wixEventKind("wix.devcenter.apps.v1.app_instance_installed"), "installed")
  assert.equal(wixEventKind("AppRemoved"), "removed")
  assert.equal(wixEventKind("wix.devcenter.apps.v1.app_instance_removed"), "removed")
  for (const t of ["PaidPlanPurchased", "PaidPlanChanged", "PaidPlanAutoRenewalCancelled", "PlanConvertedToPaid", "PlanReactivated", "PlanTransferred", "wix.devcenter.apps.v1.app_instance_paid_plan_purchased"]) {
    assert.equal(wixEventKind(t), "plan", t)
  }
  assert.equal(wixEventKind("SitePropertiesUpdated"), null, "anything else is answered 200 and ignored")
  assert.equal(wixEventKind(""), null)
}

// --- app removed: what is forgotten and what is kept ---
{
  const site = { platform: "wix" as const, siteUrl: "https://brightsmile.com", label: "brightsmile.com", tokenEnc: "enc", config: { instanceId: INSTANCE, memberId: "m1" }, connectedAt: "2026-12-01T00:00:00Z" }
  const settings = { site, wixInstance: INSTANCE, voice: { picked: "warm" }, guardrails: { banned: ["cheap"] } }
  const { next, dropped } = afterWixRemoved(settings, INSTANCE)
  assert.ok(dropped)
  assert.equal((next as { site?: unknown }).site, undefined, "the connection (and its token) is gone")
  assert.equal(next.wixInstance, INSTANCE, "the install is remembered, so adding the app again lands on the same website")
  assert.deepEqual({ voice: next.voice, guardrails: next.guardrails }, { voice: { picked: "warm" }, guardrails: { banned: ["cheap"] } }, "everything else about the account stays")
  assert.equal(settings.site, site, "the input is not changed")

  // a removal on ANOTHER Wix site never touches this one
  const other = afterWixRemoved(settings, OTHER)
  assert.ok(!other.dropped)
  assert.equal(other.next, settings)
  // the owner moved this business to another platform since: that connection stays
  const moved = { site: { ...site, platform: "shopify" as const, config: { shop: "bright-smile.myshopify.com" } }, wixInstance: INSTANCE }
  assert.ok(!afterWixRemoved(moved, INSTANCE).dropped)
  // already disconnected (the event arrives twice): nothing to do
  assert.ok(!afterWixRemoved({ wixInstance: INSTANCE }, INSTANCE).dropped)
  // connected before `wixInstance` existed: it is filled in on the way out
  assert.equal(afterWixRemoved({ site } as { site: typeof site; wixInstance?: string }, INSTANCE).next.wixInstance, INSTANCE)
}

// --- routes: classified for team members, and the sign-up return is allowed ---
{
  assert.equal(routePolicy("GET", "/api/connect/wix/start"), "connect")
  assert.equal(routePolicy("GET", "/api/connect/wix/callback"), "connect")
  assert.equal(routePolicy("GET", "/api/connect/wix/link"), "connect")
  assert.equal(routePolicy("GET", "/api/connect/wix/finish"), "connect")
  assert.equal(routePolicy("POST", "/api/connect/wix/finish"), "connect")
  assert.ok(routePolicy("POST", "/api/webhooks/wix"), "the webhook is classified (signature-verified, no session)")
  assert.equal(safeNext("/wix/connect", "/dashboard"), "/wix/connect")
  assert.equal(safeNext("/api/connect/wix/finish", "/dashboard"), "/api/connect/wix/finish")
  assert.equal(safeNext("/wix/dashboard", "/dashboard"), "/dashboard", "the framed page is never a sign-in destination")
  assert.equal(safeNext("https://evil.example/wix/connect", "/dashboard"), "/dashboard")
}

// --- Wix Blog required-app check: only warns when the list is readable and Blog is absent ---
{
  const mk = (apps: unknown) => ({ site: { installedWixApps: apps } }) as Parameters<typeof wixBlogMissing>[0]
  assert.equal(wixBlogMissing(null), false)
  assert.equal(wixBlogMissing(mk(undefined)), false, "no list = say nothing")
  assert.equal(wixBlogMissing(mk([])), false, "empty list = say nothing")
  assert.equal(wixBlogMissing(mk(["Wix Blog"])), false, "names, not ids = say nothing")
  assert.equal(wixBlogMissing(mk(["1380b703-ce81-ff05-f115-39571d94dfcd"])), true, "ids without Blog = missing")
  assert.equal(wixBlogMissing(mk(["1380b703-ce81-ff05-f115-39571d94dfcd", WIX_BLOG_APP_ID.toUpperCase()])), false, "Blog present")
}

console.log("wix install + billing + webhooks: all checks passed")
