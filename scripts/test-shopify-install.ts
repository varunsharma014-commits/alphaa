// Shopify install + billing rules (App Store 1.2.2 / 1.2.3 / 2.3.x). Pure: no database, no Shopify.
//   CONNECTOR_SECRET=test-only-key npx tsx scripts/test-shopify-install.ts
import assert from "node:assert/strict"
import { readShopifyState, signShopifyState, sealShopifyPending, openShopifyPending } from "@/lib/connector/shopify-attach"
import { currentShopifySub, shopifyPlanFor, shopifyPlanNow, shopifyPricingUrl } from "@/lib/connector/shopify-billing"

const KEY = "test-secret"
const shop = "bright-smile.myshopify.com"

// --- state: signed, bound to the browser, expires ---
{
  const now = 1_800_000_000_000
  const { state, nonce } = signShopifyState({ shop, uid: "u1", now }, KEY)
  assert.deepEqual(readShopifyState(state, nonce, { now, key: KEY }), { shop, nonce, uid: "u1", exp: now + 3_600_000 })
  assert.equal(readShopifyState(state, "other-nonce", { now, key: KEY }), null, "another browser's callback is refused")
  assert.equal(readShopifyState(state, null, { now, key: KEY }), null, "no cookie = refused")
  assert.equal(readShopifyState(state, nonce, { now: now + 3_600_001, key: KEY }), null, "expired")
  assert.equal(readShopifyState(state, nonce, { now, key: "wrong" }), null, "wrong key")
  const [body, sig] = state.split(".")
  const forged = Buffer.from(JSON.stringify({ shop, nonce, uid: "victim", exp: now + 3_600_000 })).toString("base64url")
  assert.equal(readShopifyState(`${forged}.${sig}`, nonce, { now, key: KEY }), null, "a changed row id breaks the signature")
  assert.equal(readShopifyState(body, nonce, { now, key: KEY }), null, "unsigned")
  // the old plain base64 state is refused
  assert.equal(readShopifyState(Buffer.from(JSON.stringify({ userId: "u1", nonce, shop })).toString("base64url"), nonce, { now, key: KEY }), null)
  const anon = signShopifyState({ shop, uid: null, now }, KEY)
  assert.equal(readShopifyState(anon.state, anon.nonce, { now, key: KEY })?.uid, null, "a signed-out install has no row yet")
}

// --- pending token: sealed, expires ---
if (process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY) {
  const sealed = sealShopifyPending(shop, { accessToken: "shpat_x", refreshToken: "r" }, 1000)
  assert.ok(!sealed.includes("shpat_x"), "the token is not readable in the cookie")
  assert.deepEqual(openShopifyPending(sealed, 2000), { shop, tokens: { accessToken: "shpat_x", refreshToken: "r" } })
  assert.equal(openShopifyPending(sealed, 1000 + 3_600_001), null, "expired")
  assert.equal(openShopifyPending("garbage"), null)
  assert.equal(openShopifyPending(undefined), null)
} else console.log("(pending-token checks skipped: no encryption key in this shell)")

// --- which plan: the name first (dev stores are priced 0 since April 2026), then the price ---
const sub = (name: string, amount: number | null, interval = "EVERY_30_DAYS", createdAt = "2026-12-01T00:00:00Z") => ({
  name, status: "ACTIVE", test: false, createdAt,
  lineItems: amount === null ? [] : [{ plan: { pricingDetails: { __typename: "AppRecurringPricing", price: { amount: String(amount), currencyCode: "USD" }, interval } } }],
})
assert.equal(shopifyPlanFor(sub("Starter", 0)), "starter")
assert.equal(shopifyPlanFor(sub("Pro", 0)), "pro")
assert.equal(shopifyPlanFor(sub("Alphaa Pro (yearly)", 0, "ANNUAL")), "pro")
assert.equal(shopifyPlanFor(sub("Growth", 0)), "growth")
assert.equal(shopifyPlanFor(sub("Full Service", 0)), "pro", "the old name of the Pro-level plan")
assert.equal(shopifyPlanFor(sub("Plan B", 499)), "pro", "price when the name says nothing")
assert.equal(shopifyPlanFor(sub("Plan C", 799)), "growth")
assert.equal(shopifyPlanFor(sub("Mystery", 0)), "starter", "unknown never grants more than the cheapest")

// --- a plan change: the NEWEST subscription is the merchant's choice (a downgrade shows too) ---
{
  const pro = sub("Pro", 499, "EVERY_30_DAYS", "2026-12-01T10:00:00Z")
  const starter = sub("Starter", 99, "EVERY_30_DAYS", "2026-12-02T10:00:00Z")
  assert.equal(currentShopifySub([pro, starter])?.name, "Starter", "downgrade: not 'the highest plan wins'")
  assert.equal(currentShopifySub([starter, pro])?.name, "Starter")
  assert.equal(currentShopifySub([]), null)
  const now = shopifyPlanNow(starter)
  assert.deepEqual({ name: now.name, plan: now.alphaaPlan, amount: now.amount, currency: now.currency, interval: now.interval }, { name: "Starter", plan: "starter", amount: 99, currency: "USD", interval: "month" })
  assert.equal(shopifyPlanNow(sub("Pro", null)).amount, null)
}

// --- the plan page uses the app handle from shopify.app.toml ---
delete process.env.SHOPIFY_APP_HANDLE
assert.equal(shopifyPricingUrl(shop), "https://admin.shopify.com/store/bright-smile/charges/alphaa-ai-agent/pricing_plans")

console.log("shopify install + billing: all checks passed")
