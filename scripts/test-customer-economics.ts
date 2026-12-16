// Cost per customer, lifetime value, payback, and the promotion calendar's margin rules. Pure, offline.
//   npx tsx scripts/test-customer-economics.ts
import assert from "node:assert/strict"
import { customerEconomics, economicsLines } from "../src/lib/customer-value-rules"
import { maxDiscountPct, checkDiscount, promoPlan, promoLines } from "../src/lib/calendar/promos"

let n = 0
const t = (name: string, fn: () => void) => { fn(); n++; console.log("ok", name) }
const none = { adSpend: null, newCustomers: null, customerValue: null, monthlyRevenue: null, marginPct: null, monthlyChurnPct: null }

t("nothing given: every number null, I need lines", () => {
  const e = customerEconomics(none)
  assert.equal(e.cac, null); assert.equal(e.ltv, null); assert.equal(e.paybackMonths, null)
  assert.ok(e.need.length >= 3)
  assert.match(economicsLines(e).join(" "), /I need/)
})
t("cac = spend / customers", () => assert.equal(customerEconomics({ ...none, adSpend: 1000, newCustomers: 20 }).cac, 50))
t("recurring ltv = revenue x margin x months", () => {
  const e = customerEconomics({ ...none, adSpend: 1000, newCustomers: 10, monthlyRevenue: 100, marginPct: 50, monthlyChurnPct: 5 })
  assert.equal(e.cac, 100); assert.equal(e.ltv, 1000); assert.equal(e.ltvToCac, 10); assert.equal(e.ltvBasis, "recurring")
  assert.equal(e.paybackMonths, 2)
})
t("recurring without churn asks for churn, no ltv", () => {
  const e = customerEconomics({ ...none, monthlyRevenue: 100, marginPct: 50 })
  assert.equal(e.ltv, null); assert.ok(e.need.some((x) => /leave each month/.test(x)))
})
t("one-off: margin on first sale, payback 0 when covered", () => {
  const e = customerEconomics({ ...none, adSpend: 500, newCustomers: 10, customerValue: 400, marginPct: 50 })
  assert.equal(e.ltv, 200); assert.equal(e.firstSaleCovers, true); assert.equal(e.paybackMonths, 0)
})
t("one-off not covered says so", () => {
  const e = customerEconomics({ ...none, adSpend: 5000, newCustomers: 10, customerValue: 400, marginPct: 50 })
  assert.equal(e.firstSaleCovers, false)
  assert.match(economicsLines(e).join(" "), /does not cover/)
})
t("margin over 100 is not used", () => assert.equal(customerEconomics({ ...none, customerValue: 100, marginPct: 150 }).ltv, null))

t("max discount keeps the floor", () => {
  assert.equal(maxDiscountPct(50, 30), 28.5)
  assert.equal(maxDiscountPct(30, 30), 0)
  assert.equal(maxDiscountPct(20, 30), 0)
  assert.equal(maxDiscountPct(null, 30), null)
  assert.equal(maxDiscountPct(50, null), null)
})
t("checkDiscount refuses below the floor and asks for missing numbers", () => {
  assert.equal(checkDiscount(40, 50, 30).ok, false)
  assert.equal(checkDiscount(20, 50, 30).ok, true)
  assert.match(checkDiscount(10, null, 30).reason, /I need/)
  assert.match(checkDiscount(10, 50, null).reason, /I need/)
})
t("promo plan: dated, ceilings only with both numbers", () => {
  const now = new Date("2026-11-01T12:00:00Z")
  const a = promoPlan({ country: "us", businessType: "clothing store", now, lead: 60, marginPct: 50, floorPct: 30 })
  assert.ok(a.slots.length > 0)
  for (const s of a.slots) { assert.equal(s.maxDiscountPct, 28.5); assert.ok(s.days >= 7) }
  const b = promoPlan({ country: "us", businessType: "clothing store", now, lead: 60, marginPct: null, floorPct: null })
  assert.ok(b.slots.every((s) => s.maxDiscountPct === null)); assert.ok(b.need.length === 2)
  assert.match(promoLines(b).join(" "), /I need/)
})
t("owner key dates appear", () => {
  const now = new Date("2026-11-01T12:00:00Z")
  const p = promoPlan({ country: "ca", businessType: "plumber", now, lead: 60, marginPct: 40, floorPct: 20, ownerDates: [{ id: "a", label: "Our anniversary sale", month: 12, day: 10, at: now.toISOString() }] })
  assert.ok(p.slots.some((s) => s.name.includes("anniversary") && s.kind === "owner"))
})
console.log(`${n} passed`)
