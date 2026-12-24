// Pure tests for the 2026-12-24 price list and the one plan-limits table (lib/plan-limits.ts),
// model routing (lib/model-route.ts) and which Stripe price a purchase may use (lib/stripe.ts).
// No database, no network, nothing is sent to Stripe.
//   npx tsx scripts/test-plan-limits.ts
import assert from "node:assert/strict"
import { ANNUAL_MONTHS_FREE, ANNUAL_MONTHS_PAID, LEGACY_PLAN_PRICES, PLAN_PRICES } from "../src/lib/constants"
import { EXTRA_AD_ACCOUNT_PRICE } from "../src/lib/constants"
import { allowanceFor } from "../src/lib/ad-account-rules"
import { ROWS } from "./stripe-create-prices-dec24"
import { COST_TARGET_USD, PLAN_LIMITS, planKey, promiseFor, typicalMonthUsd, worstMonthUsd, type PlanKey } from "../src/lib/plan-limits"
import { BASE_QUOTAS, decide, limitsFor, type QuotaKind } from "../src/lib/quota-rules"
import { freePieceDecision } from "../src/lib/quota-rules"
import { buildSiteSummary } from "../src/lib/free-site-summary"
import { CHEAP_MODEL, routeModel } from "../src/lib/model-route"
import { addonPriceLookupKey, planPriceLookupKey, priceMatchesPlan } from "../src/lib/stripe"

let passed = 0
function test(name: string, fn: () => void) {
  fn()
  passed++
  console.log(`ok  ${name}`)
}

const PAID = ["starter", "pro", "growth"] as const
const FOUR = ["free", "starter", "pro", "growth"] as const

test("prices: $29 / $79 / $199, yearly = two months free", () => {
  assert.deepEqual(PAID.map((k) => PLAN_PRICES[k].monthly), [29, 79, 199])
  assert.deepEqual(PAID.map((k) => PLAN_PRICES[k].annualTotal), [290, 790, 1990])
  assert.deepEqual(PAID.map((k) => PLAN_PRICES[k].annual), [24, 66, 166])
  assert.equal(PLAN_PRICES.free.monthly, 0)
  assert.equal(ANNUAL_MONTHS_PAID + ANNUAL_MONTHS_FREE, 12)
  for (const k of PAID) assert.equal(PLAN_PRICES[k].annualTotal, PLAN_PRICES[k].monthly * ANNUAL_MONTHS_PAID)
})

test("old price lists are kept so existing subscribers still map to their plan", () => {
  assert.equal(LEGACY_PLAN_PRICES.length, 2)
  assert.deepEqual(PAID.map((k) => LEGACY_PLAN_PRICES[0][k].monthly), [299, 599, 999])
  assert.deepEqual(PAID.map((k) => LEGACY_PLAN_PRICES[1][k].monthly), [99, 499, 799])
})

test("planKey: free is its own plan, nothing else is read as free", () => {
  assert.equal(planKey("free"), "free")
  assert.equal(planKey("Free"), "free")
  assert.equal(planKey("starter"), "starter")
  assert.equal(planKey("growth"), "growth")
  assert.equal(planKey("fullservice"), "pro")
  assert.equal(planKey(null), "none")
  assert.equal(planKey(undefined), "none")
  assert.equal(planKey("none"), "none")
})

test("promises: counts per plan", () => {
  assert.deepEqual(FOUR.map((k) => promiseFor(k).questions), [1, 10, 20, 20]) // Free: the weekly check asks 1 question (cron/visibility-scan), so the card says one
  assert.deepEqual(FOUR.map((k) => promiseFor(k).blogsPerMonth), [1, 4, 8, 8])
  assert.deepEqual(FOUR.map((k) => promiseFor(k).locations), [1, 1, 3, 5])
  assert.deepEqual(FOUR.map((k) => promiseFor(k).adAccounts), [0, 0, 0, 2])
  assert.deepEqual(FOUR.map((k) => promiseFor(k).socialPerWeek), [0, 1, 3, 3])
  assert.deepEqual(FOUR.map((k) => promiseFor(k).gbpPerWeek), [0, 1, 2, 2])
  assert.deepEqual(FOUR.map((k) => promiseFor(k).reviewReplies), [false, true, true, true])
  for (const k of FOUR) assert.equal(promiseFor(k).blogDays.length, promiseFor(k).blogsPerMonth, `${k}: one blog day per post`)
})

test("one table: quota-rules reads exactly PLAN_LIMITS", () => {
  for (const k of Object.keys(PLAN_LIMITS) as PlanKey[]) assert.equal(BASE_QUOTAS[k], PLAN_LIMITS[k].quotas)
})

test("starter writes social, Google posts and review replies; customer emails stay on Pro", () => {
  const ctx = { plan: "starter", comped: false }
  for (const kind of ["content_piece:social", "content_piece:gbp", "content_piece:review", "publish:social", "publish:gbp"] as QuotaKind[]) {
    assert.equal(decide(kind, limitsFor("starter", kind), {}, 1, ctx).allowed, true, `starter ${kind} must be allowed`)
  }
  assert.equal(limitsFor("starter", "content_piece:email").month, 2)
})

test("free: nothing outside the promise is allowed", () => {
  const blocked: QuotaKind[] = ["content_piece:gbp", "content_piece:email", "content_piece:review", "content_piece:draft", "sandbox_question", "publish:social", "publish:gbp", "ad_plan", "ad_change", "week_run", "team_seat"]
  for (const kind of blocked) {
    const l = limitsFor("free", kind)
    assert.ok(Object.values(l).some((v) => v === 0), `free ${kind} should be 0, got ${JSON.stringify(l)}`)
    const d = decide(kind, l, {}, 1, { plan: "free", comped: false })
    assert.equal(d.allowed, false, `free ${kind} must be refused`)
  }
})

test("free: the one finished piece is a blog post OR a social post, never both", () => {
  const free = { plan: "free", comped: false }
  assert.equal(limitsFor("free", "content_piece:social").month, 1)
  assert.equal(limitsFor("free", "publish:social").month, 0, "the social piece is copy-only: no direct posting on Free")
  assert.equal(freePieceDecision("free", false, "content_piece:blog", 0), null, "nothing made yet: the blog post is allowed")
  assert.equal(freePieceDecision("free", false, "content_piece:social", 0), null, "nothing made yet: the social post is allowed")
  const a = freePieceDecision("free", false, "content_piece:blog", 1)
  assert.equal(a?.allowed, false)
  assert.match(a?.message ?? "", /1 finished piece for this month: a social post/)
  assert.equal(freePieceDecision("free", false, "content_piece:social", 1)?.allowed, false, "a blog post was made: no social post")
  assert.equal(freePieceDecision("free", false, "content_piece:gbp", 1), null, "other kinds are untouched")
  assert.equal(freePieceDecision("starter", false, "content_piece:blog", 1), null, "Starter is not held to one")
  assert.equal(freePieceDecision("free", true, "content_piece:blog", 1), null, "comped accounts are never held")
  assert.ok(!/[—–!]/.test(a?.message ?? ""))
  void free
})

test("free: the monthly site summary is the top 3 findings, plain words, a gain for each, no AI", () => {
  const checks = (["aibots", "meta", "local", "about", "faq", "reviews"] as const).map((key) => ({ key, ok: false as boolean | null }))
  const s = buildSiteSummary({ month: "2026-12", checks: [...checks, { key: "https", ok: true }, { key: "speed", ok: null }] })
  assert.equal(s.items.length, 3)
  assert.equal(s.more, 3)
  assert.match(s.items[0].text, /turns AI away/, "worst problem (impact 3) first")
  for (const i of s.items) { assert.match(i.gain, /^Fixing it/); assert.ok(!/[—–!]/.test(i.text + i.gain)) }
  assert.equal(s.passed, 1)
  assert.equal(s.total, 7, "a check that could not run is not counted")
  const clean = buildSiteSummary({ month: "2026-12", checks: [{ key: "https", ok: true }] })
  assert.deepEqual(clean.items, [])
})

test("free: one blog post and one site publish a month, a hard AI dollar cap", () => {
  assert.equal(limitsFor("free", "content_piece:blog").month, 1)
  assert.equal(decide("content_piece:blog", limitsFor("free", "content_piece:blog"), { month: 1 }, 1, { plan: "free", comped: false }).allowed, false)
  assert.equal(decide("content_piece:blog", limitsFor("free", "content_piece:blog"), { month: 0 }, 1, { plan: "free", comped: false }).allowed, true)
  assert.equal(limitsFor("free", "ai_cost_usd").month, 0.5)
  assert.equal(decide("ai_cost_usd", limitsFor("free", "ai_cost_usd"), { month: 0.5 }, 0.01, { plan: "free", comped: false }).allowed, false)
})

test("limits only go up with the plan", () => {
  const kinds: QuotaKind[] = ["ai_cost_usd", "engine_check", "data_usd", "image_gen", "search"]
  for (const kind of kinds) {
    const m = FOUR.map((k) => limitsFor(k, kind).month ?? 0)
    for (let i = 1; i < m.length; i++) assert.ok(m[i] >= m[i - 1], `${kind}: ${FOUR[i]} (${m[i]}) is below ${FOUR[i - 1]} (${m[i - 1]})`)
  }
})

test("cost: the normal month is on target; the worst month is capped", () => {
  const out: string[] = []
  for (const k of FOUR) {
    const typical = typicalMonthUsd(k)
    const worst = worstMonthUsd(k)
    out.push(`${k}: typical $${typical.toFixed(2)} worst $${worst.toFixed(2)} target $${COST_TARGET_USD[k]}`)
    // A rounding allowance of 1% over the owner's target.
    assert.ok(typical <= COST_TARGET_USD[k] * 1.01, `${k} typical $${typical.toFixed(2)} is over target $${COST_TARGET_USD[k]}`)
    assert.ok(worst >= typical, `${k} worst case is below the normal month`)
  }
  assert.ok(worstMonthUsd("free") <= 1.25, `free worst case $${worstMonthUsd("free").toFixed(2)} is too high for a free plan`)
  console.log("    " + out.join("\n    "))
})

test("cost: ceilings are Free $1, Starter $10, Pro $24, Growth $45", () => {
  assert.deepEqual(FOUR.map((k) => COST_TARGET_USD[k]), [1, 10, 24, 45])
})

test("cost: even the capped worst month stays under what the plan sells for", () => {
  for (const k of PAID) assert.ok(worstMonthUsd(k) < PLAN_PRICES[k].monthly, `${k} worst case $${worstMonthUsd(k).toFixed(2)} is not under $${PLAN_PRICES[k].monthly}`)
})

test("add-on: extra ad account is $49 a month, $490 a year; Growth includes 2", () => {
  assert.equal(EXTRA_AD_ACCOUNT_PRICE.monthly, 49)
  assert.equal(EXTRA_AD_ACCOUNT_PRICE.annualTotal, 490)
  assert.equal(EXTRA_AD_ACCOUNT_PRICE.annual, 41)
  assert.equal(allowanceFor("growth", false, 0), 2)
  assert.equal(allowanceFor("growth", false, 3), 5)
  assert.equal(allowanceFor("pro", false, 3), 0)
})

test("stripe script: rows match the site and the keys the code looks up (nothing is run or sent)", () => {
  const byKey = new Map(ROWS.map((r) => [r.key, r]))
  assert.equal(ROWS.length, 8)
  for (const k of PAID) {
    assert.equal(byKey.get(planPriceLookupKey(k, false))?.usd, PLAN_PRICES[k].monthly)
    assert.equal(byKey.get(planPriceLookupKey(k, true))?.usd, PLAN_PRICES[k].annualTotal)
    assert.equal(byKey.get(planPriceLookupKey(k, false))?.interval, "month")
    assert.equal(byKey.get(planPriceLookupKey(k, true))?.interval, "year")
  }
  assert.equal(byKey.get(addonPriceLookupKey(false))?.usd, EXTRA_AD_ACCOUNT_PRICE.monthly)
  assert.equal(byKey.get(addonPriceLookupKey(true))?.usd, EXTRA_AD_ACCOUNT_PRICE.annualTotal)
  assert.equal(addonPriceLookupKey(false), "alphaa_extra_ad_account_monthly_2026_12_24")
  assert.ok(!ROWS.some((r) => /free/i.test(r.key)), "Free has no Stripe price")
})

test("paid plans never sell below their cost", () => {
  for (const k of PAID) assert.ok(typicalMonthUsd(k) < PLAN_PRICES[k].monthly, `${k} costs more than it sells for`)
})

test("model routing: free is always on the cheapest model, routine paid work too", () => {
  assert.equal(routeModel("free", "blog", "claude-sonnet-5-5", undefined), CHEAP_MODEL)
  assert.equal(routeModel("free", undefined, "claude-sonnet-4-6", undefined), CHEAP_MODEL)
  assert.equal(routeModel("starter", "weekly-briefing", "claude-sonnet-5-5", undefined), CHEAP_MODEL)
  assert.equal(routeModel("pro", "blog", "claude-sonnet-5-5", undefined), "claude-sonnet-5-5", "a blog post on a paid plan keeps its model")
  assert.equal(routeModel("starter", "weekly-briefing", CHEAP_MODEL, undefined), CHEAP_MODEL)
  assert.equal(routeModel("free", "blog", "claude-sonnet-5-5", "off"), "claude-sonnet-5-5", "MODEL_ROUTING=off turns it off")
  assert.equal(routeModel("pro", "blog", undefined, undefined), undefined)
})

test("stripe: a purchase uses only a price that matches the site", () => {
  const p = (cents: number, interval: string, extra: object = {}) => ({ active: true, currency: "usd", unit_amount: cents, recurring: { interval }, ...extra })
  for (const k of PAID) {
    assert.equal(priceMatchesPlan(p(PLAN_PRICES[k].monthly * 100, "month"), k, false), true)
    assert.equal(priceMatchesPlan(p(PLAN_PRICES[k].annualTotal * 100, "year"), k, true), true)
    assert.equal(priceMatchesPlan(p(PLAN_PRICES[k].monthly * 100, "year"), k, true), false, "monthly amount on a yearly price")
    assert.equal(priceMatchesPlan(p(PLAN_PRICES[k].monthly * 100, "month", { active: false }), k, false), false, "archived price")
    assert.equal(priceMatchesPlan(p(PLAN_PRICES[k].monthly * 100, "month", { currency: "eur" }), k, false), false)
  }
  // The old $299 / $599 / $999 prices are never sold again.
  assert.equal(priceMatchesPlan(p(29900, "month"), "starter", false), false)
  assert.equal(priceMatchesPlan(p(59900, "month"), "pro", false), false)
  assert.equal(priceMatchesPlan(p(99900, "month"), "growth", false), false)
  assert.equal(priceMatchesPlan(null, "pro", false), false)
  assert.equal(priceMatchesPlan(undefined, "pro", true), false)
})

test("stripe: lookup keys carry the 2026-12-24 stamp", () => {
  assert.equal(planPriceLookupKey("starter", false), "alphaa_starter_monthly_2026_12_24")
  assert.equal(planPriceLookupKey("pro", true), "alphaa_pro_yearly_2026_12_24")
  assert.equal(planPriceLookupKey("growth", false), "alphaa_growth_monthly_2026_12_24")
})

console.log(`\nplan limits: ${passed} tests passed`)
