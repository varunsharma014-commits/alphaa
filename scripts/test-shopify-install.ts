// Shopify install + billing rules (App Store 1.2.2 / 1.2.3 / 2.3.x). Pure: no database, no Shopify.
//   CONNECTOR_SECRET=test-only-key npx tsx scripts/test-shopify-install.ts
import assert from "node:assert/strict"
import { LEGACY_PLAN_PRICES, PLAN_PRICES } from "@/lib/constants"
import { readShopifyState, signShopifyState, sealShopifyPending, openShopifyPending } from "@/lib/connector/shopify-attach"
import { readFileSync } from "node:fs"
import { NEW_BLOG, pickBlog, SHOPIFY_API_VERSION } from "@/lib/connector/shopify"
import { holdsShop, noteCopied, redactPlan } from "@/lib/connector/shopify-redact-rules"
import { currentShopifySub, isFreeShopifySub, subscriptionCountsAsPaid, shopifyPlanFor, shopifyPlanNow, shopifyPricingUrl } from "@/lib/connector/shopify-billing"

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
// Today's prices (2026-12-24), monthly and yearly (the yearly total, or the per-month rate).
assert.equal(shopifyPlanFor(sub("Plan A", 29)), "starter", "price when the name says nothing")
assert.equal(shopifyPlanFor(sub("Plan B", 79)), "pro")
assert.equal(shopifyPlanFor(sub("Plan C", 199)), "growth")
assert.equal(shopifyPlanFor(sub("Plan A", 290, "ANNUAL")), "starter")
assert.equal(shopifyPlanFor(sub("Plan B", 790, "ANNUAL")), "pro")
assert.equal(shopifyPlanFor(sub("Plan B", 66, "ANNUAL")), "pro")
assert.equal(shopifyPlanFor(sub("Plan C", 1990, "ANNUAL")), "growth")
// The prices from 2026-12-04 ($299 / $599 / $999): existing listings and customers keep their plan.
assert.equal(shopifyPlanFor(sub("Plan A", 299)), "starter", "2026-12-04 Starter price")
assert.equal(shopifyPlanFor(sub("Plan B", 599)), "pro", "2026-12-04 Pro price")
assert.equal(shopifyPlanFor(sub("Plan C", 999)), "growth", "2026-12-04 Growth price")
assert.equal(shopifyPlanFor(sub("Plan A", 3050, "ANNUAL")), "starter")
assert.equal(shopifyPlanFor(sub("Plan B", 6110, "ANNUAL")), "pro")
assert.equal(shopifyPlanFor(sub("Plan B", 509, "ANNUAL")), "pro")
assert.equal(shopifyPlanFor(sub("Plan C", 10190, "ANNUAL")), "growth")
// The prices from before 2026-12-04: a store listing charges them until the owner changes it.
assert.equal(shopifyPlanFor(sub("Plan A", 99)), "starter", "old Starter price")
assert.equal(shopifyPlanFor(sub("Plan B", 499)), "pro", "old Pro price still reads as Pro")
assert.equal(shopifyPlanFor(sub("Plan C", 799)), "growth", "old Growth price still reads as Growth")
assert.equal(shopifyPlanFor(sub("Plan B", 5090, "ANNUAL")), "pro", "old Pro yearly total")
assert.equal(shopifyPlanFor(sub("Plan B", 424, "ANNUAL")), "pro", "old Pro yearly, per month")
assert.equal(shopifyPlanFor(sub("Plan C", 8150, "ANNUAL")), "growth", "old Growth yearly total")
assert.equal(shopifyPlanFor(sub("Plan A", 1010, "ANNUAL")), "starter", "old Starter yearly total")
// No amount is in two tables, so an old price can never read as another plan.
{
  type Row = { monthly: number; annual: number; annualTotal: number }
  const amounts = (t: Record<string, Row>) => (["starter", "pro", "growth"] as const).flatMap((k) => [`m${t[k].monthly}`, `y${t[k].annualTotal}`, `y${t[k].annual * 12}`, `y${t[k].annual}`])
  const sets = [PLAN_PRICES as unknown as Record<string, Row>, ...(LEGACY_PLAN_PRICES as unknown as Record<string, Row>[])]
  const all = sets.flatMap((t) => [...new Set(amounts(t))])
  assert.equal(new Set(all).size, all.length, "a current and an old price collide")
  assert.deepEqual([PLAN_PRICES.starter.monthly, PLAN_PRICES.pro.monthly, PLAN_PRICES.growth.monthly], [29, 79, 199])
  assert.deepEqual([PLAN_PRICES.starter.annualTotal, PLAN_PRICES.pro.annualTotal, PLAN_PRICES.growth.annualTotal], [290, 790, 1990], "two months free")
}
// A Free listing on a store is free, not paid; it never reads as a paid plan.
assert.equal(isFreeShopifySub(sub("Free", 0)), true)
assert.equal(isFreeShopifySub(sub("Starter", 0)), false)
assert.equal(isFreeShopifySub(sub("Alphaa Free", null)), true)
assert.equal(subscriptionCountsAsPaid(sub("Free", 0)), false, "a Free sub is not paid")
assert.equal(subscriptionCountsAsPaid(sub("Starter", 29)), true)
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

// --- a store with no blog still connects; the blog is picked (or made) at the first post ---
{
  assert.equal(pickBlog([]), null, "no blog = nothing picked, and no error")
  assert.equal(pickBlog([{ id: "1", handle: "recipes" }, { id: "2", handle: "news" }])?.id, "2", "Shopify's default blog first")
  assert.equal(pickBlog([{ id: "1", handle: "recipes" }, { id: "3", handle: "blog" }])?.id, "3")
  assert.equal(pickBlog([{ id: "1", handle: "recipes" }])?.id, "1")
  assert.deepEqual(NEW_BLOG, { title: "News" })
  assert.equal(SHOPIFY_API_VERSION, "2026-10")
  assert.ok(readFileSync("shopify-app/shopify.app.toml", "utf8").includes(`api_version = "${SHOPIFY_API_VERSION}"`), "the webhooks use the same API version as the code")
}

// --- shop/redact: erase the store's own data, never what the owner typed, never a plan paid another way ---
{
  const copied = { shop, websiteUrl: "brightsmile.com", businessName: "Bright Smile", city: "Ottawa", businessType: "Teeth whitening kits" }
  const profile = { websiteUrl: "brightsmile.com", businessName: "Bright Smile", city: "Ottawa", businessType: "Teeth whitening kits" }
  const settings = { shopifyShop: shop, shopifyCopied: copied, site: { platform: "shopify", config: { shop, blogId: "" } } }
  const all = redactPlan(shop, profile, settings, { paidElsewhere: false })
  assert.deepEqual(all.settings, ["site", "shopifyShop", "shopifyCopied"])
  assert.deepEqual(all.profile, ["websiteUrl", "businessName", "city", "businessType"])

  // the owner changed the name and city since: those stay
  const edited = redactPlan(shop, { ...profile, businessName: "Bright Smile Dental", city: "Toronto" }, settings, { paidElsewhere: false })
  assert.deepEqual(edited.profile, ["websiteUrl", "businessType"])

  // paid through Stripe (or comped): the connection and markers go, the profile stays
  const paid = redactPlan(shop, profile, settings, { paidElsewhere: true })
  assert.deepEqual(paid.settings, ["site", "shopifyShop", "shopifyCopied"])
  assert.deepEqual(paid.profile, [])

  // a row from before the copies were noted: only the store's own myshopify address goes
  const legacy = redactPlan(shop, { ...profile, websiteUrl: `https://${shop}/` }, { shopifyShop: shop }, { paidElsewhere: false })
  assert.deepEqual(legacy, { settings: ["shopifyShop"], profile: ["websiteUrl"] })
  assert.deepEqual(redactPlan(shop, profile, { shopifyShop: shop }, { paidElsewhere: false }).profile, [], "no note of what was copied = the profile is left alone")

  // another store's request touches nothing here
  const other = "other-store.myshopify.com"
  assert.deepEqual(redactPlan(other, profile, settings, { paidElsewhere: false }), { settings: [], profile: [] })
  assert.equal(holdsShop(other, profile, settings), false)
  assert.equal(holdsShop(shop, profile, settings), true)
  assert.equal(holdsShop(shop, { websiteUrl: shop }, {}), true)
  // a WordPress connection on the same row is not a Shopify connection
  assert.deepEqual(redactPlan(shop, profile, { shopifyShop: shop, site: { platform: "webflow", config: {} } }, { paidElsewhere: false }).settings, ["shopifyShop"])

  // what the install notes
  assert.equal(noteCopied(shop, undefined, {}), null, "nothing copied = nothing noted")
  assert.deepEqual(noteCopied(shop, undefined, { city: "Ottawa" }), { shop, city: "Ottawa" })
  assert.deepEqual(noteCopied(shop, { shop, businessName: "Bright Smile" }, { city: "Ottawa" }), { shop, businessName: "Bright Smile", city: "Ottawa" }, "a second install keeps the first note")
  assert.deepEqual(noteCopied(shop, { shop: other, businessName: "Other" }, { city: "Ottawa" }), { shop, city: "Ottawa" }, "another store's note is not carried over")
}

console.log("shopify install + billing: all checks passed")
