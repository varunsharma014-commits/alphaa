// Retention rules (lib/retention): offer selection per reason, once per 12 months, the pause
// state machine, the dunning and win-back schedules, at-risk rules, the Stripe request builders
// against MOCKED subscription objects, Resend event parsing + suppression, and the email copy.
// Pure: no database, no Stripe, nothing charged, cancelled or emailed.
//   npx tsx scripts/test-retention.ts
import assert from "node:assert/strict"
import {
  addMonths, annualOfferDue, cancelScheduled, cardExpiringSoon, cardKey, dunningDue, lastAccepted, offerBlocker, offersFor, pauseState, pauseTick, pauseWindow,
  rejectedStreak, risksOf, winbackDue, DAY, HOUR, OFFER_COOLDOWN_MS, REASONS, STAY_COUPON, type Accepted, type Churn, type Dunning, type HealthInput, type OfferCtx, type Pause,
} from "../src/lib/retention/rules"
import { discountParams, hasStayDiscount, intervalOf, pauseParams, periodEndOf, switchItems, type SubLike } from "../src/lib/retention/stripe-params"
import { parseResendEvent, suppressedReason } from "../src/lib/retention/resend-events"
import { cancelConfirmCopy, cardCopy, dunningCopy, founderCopy, pauseReminderCopy, winbackCopy } from "../src/lib/retention/copy"
import { changesSince, PRODUCT_CHANGES } from "../src/lib/product-changes"
import { memberRequestAllowed, routePolicy } from "../src/lib/team/routes"
import { gateDecision, isTransactional } from "../src/lib/email-rules"

let passed = 0
function test(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok  ${name}`) } catch (e) { console.error(`FAIL  ${name}`); throw e }
}

const NOW = Date.parse("2026-11-30T13:00:00Z")
const iso = (ms: number) => new Date(ms).toISOString()
const ctx = (o: Partial<OfferCtx> = {}): OfferCtx => ({ source: "stripe", plan: "pro", interval: "month", accepted: [], paused: false, now: NOW, ...o })

// ── Offers ───────────────────────────────────────────────────────────────────
test("offers: best match first for each reason", () => {
  assert.deepEqual(offersFor("no_results", ctx()), ["discount", "pause", "downgrade"])
  assert.deepEqual(offersFor("too_expensive", ctx()), ["discount", "downgrade", "pause"])
  assert.deepEqual(offersFor("not_using", ctx()), ["pause", "downgrade", "discount"])
  assert.deepEqual(offersFor("missing_feature", ctx()), ["pause", "discount", "downgrade"])
  assert.deepEqual(offersFor("switching", ctx()), ["discount", "pause", "downgrade"])
  assert.deepEqual(offersFor("other", ctx()), ["discount", "pause", "downgrade"])
  assert.deepEqual(offersFor("closing", ctx()), [], "someone closing their business gets no pitch")
  assert.equal(REASONS.length, 7)
})
test("offers: Starter has no downgrade; yearly billing gets no coupon or pause", () => {
  assert.deepEqual(offersFor("too_expensive", ctx({ plan: "starter" })), ["discount", "pause"])
  assert.deepEqual(offersFor("too_expensive", ctx({ interval: "year" })), ["downgrade"])
  assert.deepEqual(offersFor("too_expensive", ctx({ interval: "year", plan: "starter" })), [])
  assert.equal(offerBlocker("discount", ctx({ interval: "year" })), "yearly billing")
})
test("offers: Shopify merchants only get the plan change (on Shopify's page); comped and unpaid get nothing", () => {
  assert.deepEqual(offersFor("too_expensive", ctx({ source: "shopify", interval: null })), ["downgrade"])
  assert.deepEqual(offersFor("too_expensive", ctx({ source: "shopify", interval: null, plan: "starter" })), [])
  assert.deepEqual(offersFor("no_results", ctx({ source: "comped" })), [])
  assert.deepEqual(offersFor("no_results", ctx({ source: "none" })), [])
})
test("offers: each one once per 12 months", () => {
  const took = (offer: Accepted["offer"], daysAgo: number): Accepted => ({ offer, at: iso(NOW - daysAgo * DAY) })
  assert.deepEqual(offersFor("no_results", ctx({ accepted: [took("discount", 30)] })), ["pause", "downgrade"])
  assert.deepEqual(offersFor("no_results", ctx({ accepted: [took("discount", 364)] })), ["pause", "downgrade"])
  assert.deepEqual(offersFor("no_results", ctx({ accepted: [took("discount", 366)] })), ["discount", "pause", "downgrade"], "free again after a year")
  assert.deepEqual(offersFor("no_results", ctx({ accepted: [took("discount", 10), took("pause", 10), took("downgrade", 10)] })), [])
  assert.equal(lastAccepted([took("pause", 400), took("pause", 20)], "pause", NOW), NOW - 20 * DAY)
  assert.equal(lastAccepted([took("pause", 400)], "pause", NOW), null)
  assert.equal(OFFER_COOLDOWN_MS, 365 * DAY)
})
test("offers: no second coupon, nothing money-related while paused", () => {
  assert.deepEqual(offersFor("too_expensive", ctx({ stayDiscountOn: true })), ["downgrade", "pause"])
  assert.deepEqual(offersFor("too_expensive", ctx({ paused: true })), ["downgrade"])
})

// ── Pause ────────────────────────────────────────────────────────────────────
const END = Date.parse("2026-12-15T10:00:00Z")
test("pause: starts at the end of the paid period, collects again 12h before the invoice after the skipped ones", () => {
  const one = pauseWindow(END, 1)
  assert.equal(one.startsAt, END)
  assert.equal(iso(one.resumesAt), "2027-01-14T22:00:00.000Z")
  assert.equal(iso(pauseWindow(END, 2).resumesAt), "2027-02-14T22:00:00.000Z")
  assert.equal(iso(addMonths(Date.parse("2027-01-31T08:00:00Z"), 1)), "2027-02-28T08:00:00.000Z", "month ends are clamped")
})
test("pause: scheduled → paused → over, with one reminder 3 days before", () => {
  const w = pauseWindow(END, 1)
  const p: Pause = { months: 1, requestedAt: iso(NOW), startsAt: iso(w.startsAt), resumesAt: iso(w.resumesAt) }
  assert.equal(pauseState(null, NOW), "none")
  assert.equal(pauseState(p, NOW), "scheduled")
  assert.deepEqual(pauseTick(p, NOW), { status: "active", remind: false, end: false }, "work continues until the paid period ends")
  assert.equal(pauseState(p, END + HOUR), "paused")
  assert.deepEqual(pauseTick(p, END + HOUR), { status: "paused", remind: false, end: false })
  assert.deepEqual(pauseTick(p, w.resumesAt - 3 * DAY + HOUR), { status: "paused", remind: true, end: false })
  assert.equal(pauseTick({ ...p, remindedAt: iso(w.resumesAt - 2 * DAY) }, w.resumesAt - DAY).remind, false, "reminded once")
  assert.deepEqual(pauseTick(p, w.resumesAt + HOUR), { status: "active", remind: false, end: true })
  assert.equal(pauseState({ ...p, endedAt: iso(NOW), endedBy: "owner" }, END + HOUR), "over", "resumed early")
  assert.deepEqual(pauseTick({ ...p, endedAt: iso(NOW) }, END + HOUR), { status: null, remind: false, end: false })
})
test("cancel: scheduled until undone or the end date passes", () => {
  assert.equal(cancelScheduled({ at: iso(NOW), endsAt: iso(END), reason: "other", via: "app" }, NOW), true)
  assert.equal(cancelScheduled({ at: iso(NOW), endsAt: iso(END), reason: "other", via: "app", undoneAt: iso(NOW) }, NOW), false)
  assert.equal(cancelScheduled({ at: iso(NOW), endsAt: iso(END), reason: null, via: "stripe" }, END + DAY), false)
  assert.equal(cancelScheduled(null, NOW), false)
})

// ── Stripe request builders (mocked subscriptions, nothing sent) ─────────────
const sub = (o: Partial<SubLike> = {}): SubLike => ({
  id: "sub_mock", status: "active",
  items: { data: [{ id: "si_plan", quantity: 1, current_period_end: END / 1000, price: { id: "price_pro_m", recurring: { interval: "month" }, metadata: { alphaa_plan: "pro" } } }] },
  ...o,
})
test("stripe: the stay coupon is added and existing discounts are kept", () => {
  assert.deepEqual(discountParams(sub()), { discounts: [{ coupon: STAY_COUPON }] })
  const extra = sub({ discounts: [{ id: "di_extra", coupon: { id: "EXTRA_BRAND_50" } }] })
  assert.deepEqual(discountParams(extra), { discounts: [{ discount: "di_extra" }, { coupon: "STAY_50_3MO" }] })
  assert.equal(hasStayDiscount(extra), false)
  assert.equal(hasStayDiscount(sub({ discounts: [{ id: "di_1", coupon: { id: STAY_COUPON } }] })), true)
  assert.equal(hasStayDiscount(sub({ discounts: [{ id: "di_1", source: { coupon: STAY_COUPON } }] })), true, "newer API shape")
})
test("stripe: pause voids the next 1 or 2 invoices and never touches a yearly plan", () => {
  const p = pauseParams(sub(), 2)!
  assert.deepEqual(p.pause_collection, { behavior: "void", resumes_at: Date.parse("2027-02-14T22:00:00Z") / 1000 })
  assert.equal(p.window.startsAt, END)
  assert.equal(pauseParams(sub(), 3), null)
  const yearly = sub({ items: { data: [{ id: "si", current_period_end: END / 1000, price: { id: "price_pro_y", recurring: { interval: "year" } } }] } })
  assert.equal(pauseParams(yearly, 1), null)
  assert.equal(intervalOf(yearly), "year")
  assert.equal(periodEndOf(sub()), END)
})
test("stripe: the plan item is found whatever the order; a move to Starter drops add-ons, yearly keeps them", () => {
  const withAddon = sub({ items: { data: [
    { id: "si_addon", quantity: 2, price: { id: "price_addon_m", recurring: { interval: "month" }, metadata: { alphaa_addon: "extra_ad_account" } } },
    { id: "si_plan", quantity: 1, current_period_end: END / 1000, price: { id: "price_growth_m", recurring: { interval: "month" } } },
  ] } })
  assert.deepEqual(switchItems(withAddon, "price_starter_m", null), [{ id: "si_plan", price: "price_starter_m" }, { id: "si_addon", deleted: true }])
  assert.deepEqual(switchItems(withAddon, "price_growth_y", "price_addon_y"), [{ id: "si_plan", price: "price_growth_y" }, { id: "si_addon", price: "price_addon_y", quantity: 2 }])
  assert.deepEqual(switchItems(sub(), "price_pro_m", null), [], "already on that price")
  assert.equal(periodEndOf(withAddon), END)
})

// ── Dunning ──────────────────────────────────────────────────────────────────
test("dunning: day 0, 3, 7, each once, founders on day 7", () => {
  const d = (sent: number[], extra: Partial<Dunning> = {}): Dunning => ({ failedAt: iso(NOW), sent, ...extra })
  assert.deepEqual(dunningDue(d([]), NOW), { step: 0, founder: false })
  assert.equal(dunningDue(d([0]), NOW + 2 * DAY), null)
  assert.deepEqual(dunningDue(d([0]), NOW + 3 * DAY), { step: 3, founder: false })
  assert.equal(dunningDue(d([0, 3]), NOW + 6 * DAY), null)
  assert.deepEqual(dunningDue(d([0, 3]), NOW + 7 * DAY + HOUR), { step: 7, founder: true })
  assert.equal(dunningDue(d([0, 3, 7], { founderAt: iso(NOW) }), NOW + 30 * DAY), null, "nothing after day 7")
  assert.deepEqual(dunningDue(d([0]), NOW + 8 * DAY), { step: 7, founder: true }, "a missed day 3 is skipped, not stacked")
  assert.equal(dunningDue(d([0], { resolvedAt: iso(NOW + DAY) }), NOW + 4 * DAY), null, "paid = reminders stop")
  assert.equal(dunningDue(null, NOW), null)
})
test("card heads-up: this month or next only, once per card", () => {
  assert.equal(cardExpiringSoon(12, 2026, NOW), true)
  assert.equal(cardExpiringSoon(11, 2026, NOW), true)
  assert.equal(cardExpiringSoon(1, 2027, NOW), false)
  assert.equal(cardExpiringSoon(10, 2026, NOW), false)
  assert.equal(cardExpiringSoon(1, 2027, Date.parse("2026-12-05T00:00:00Z")), true, "across the year end")
  assert.equal(cardKey({ last4: "4242", expMonth: 3, expYear: 2027 }), "4242-2027-03")
})

// ── Win-back ─────────────────────────────────────────────────────────────────
test("win-back: day 30, 60, 90; stops on reactivation, unsubscribe or a live plan", () => {
  const c = (sent: number[], extra: Partial<Churn> = {}): Churn => ({ at: iso(NOW), sent, ...extra })
  assert.equal(winbackDue(c([]), NOW + 29 * DAY), null)
  assert.equal(winbackDue(c([]), NOW + 30 * DAY), 30)
  assert.equal(winbackDue(c([30]), NOW + 31 * DAY), null)
  assert.equal(winbackDue(c([30]), NOW + 60 * DAY), 60)
  assert.equal(winbackDue(c([30, 60]), NOW + 95 * DAY), 90)
  assert.equal(winbackDue(c([30, 60, 90]), NOW + 200 * DAY), null)
  assert.equal(winbackDue(c([]), NOW + 45 * DAY), null, "day 30 is dropped once it is 10 days late")
  assert.equal(winbackDue(c([]), NOW + 61 * DAY), 60)
  assert.equal(winbackDue(c([], { reactivatedAt: iso(NOW + 10 * DAY) }), NOW + 30 * DAY), null)
  assert.equal(winbackDue(c([], { stoppedAt: iso(NOW + 10 * DAY) }), NOW + 30 * DAY), null)
  assert.equal(winbackDue(c([]), NOW + 30 * DAY, { unsubscribed: true }), null)
  assert.equal(winbackDue(c([]), NOW + 30 * DAY, { paying: true }), null)
})
test("win-back: the changes list is real, dated and filtered by when they left", () => {
  assert.ok(PRODUCT_CHANGES.length >= 5)
  for (const c of PRODUCT_CHANGES) { assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/); assert.doesNotMatch(c.text, /[—–]/, "no dashes") }
  assert.deepEqual(changesSince(Date.parse("2030-01-01T00:00:00Z"), "pro"), [])
  const starter = changesSince(Date.parse("2026-11-01T00:00:00Z"), "starter", 50)
  assert.ok(starter.some((t) => t.endsWith("(on Pro).")), "Pro items are labelled for a former Starter customer")
  assert.ok(!changesSince(Date.parse("2026-11-01T00:00:00Z"), "pro", 50).some((t) => t.includes("(on Pro)")))
  assert.equal(changesSince(0, "pro", 3).length, 3)
})

// ── Yearly offer ─────────────────────────────────────────────────────────────
test("yearly offer: monthly Stripe plans from day 60, never while cancelling, paused or failing", () => {
  const base = { source: "stripe", interval: "month" as const, paidSince: NOW - 60 * DAY, cancelScheduled: false, paused: false, dunning: false, now: NOW }
  assert.equal(annualOfferDue(base), true)
  assert.equal(annualOfferDue({ ...base, paidSince: NOW - 59 * DAY }), false)
  assert.equal(annualOfferDue({ ...base, interval: "year" }), false)
  assert.equal(annualOfferDue({ ...base, source: "shopify" }), false)
  assert.equal(annualOfferDue({ ...base, cancelScheduled: true }), false)
  assert.equal(annualOfferDue({ ...base, paused: true }), false)
  assert.equal(annualOfferDue({ ...base, dunning: true }), false)
  assert.equal(annualOfferDue({ ...base, dismissedAt: iso(NOW) }), false)
  assert.equal(annualOfferDue({ ...base, paidSince: null }), false)
})

// ── At risk ──────────────────────────────────────────────────────────────────
const h = (o: Partial<HealthInput> = {}): HealthInput => ({ daysSinceSignup: 40, connections: 2, lastApprovalAt: NOW - 2 * DAY, lastPublishAt: NOW - DAY, autopilot: false, paymentFailed: false, cancelScheduled: false, paused: false, recentDecisions: ["approved"], now: NOW, ...o })
const keys = (o: Partial<HealthInput>) => risksOf(h(o)).map((r) => r.key)
test("at risk: the five rules", () => {
  assert.deepEqual(keys({}), [])
  assert.deepEqual(keys({ lastApprovalAt: NOW - 15 * DAY }), ["no_approval"])
  assert.deepEqual(keys({ lastApprovalAt: null }), ["no_approval"])
  assert.deepEqual(keys({ lastApprovalAt: null, daysSinceSignup: 10 }), [], "not in the first 14 days")
  assert.deepEqual(keys({ lastApprovalAt: NOW - 15 * DAY, autopilot: true }), [], "Autopilot published yesterday")
  assert.deepEqual(keys({ lastApprovalAt: NOW - 15 * DAY, autopilot: true, lastPublishAt: NOW - 20 * DAY }), ["no_approval"])
  assert.deepEqual(keys({ connections: 0 }), ["nothing_connected"])
  assert.deepEqual(keys({ connections: 0, daysSinceSignup: 5, lastApprovalAt: null }), [], "not in the first 7 days")
  assert.deepEqual(keys({ paymentFailed: true }), ["payment_failed"])
  assert.deepEqual(keys({ cancelScheduled: true }), ["cancel_scheduled"])
  assert.deepEqual(keys({ recentDecisions: ["deleted", "deleted", "deleted", "approved"] }), ["rejected_drafts"])
  assert.deepEqual(keys({ recentDecisions: ["deleted", "deleted", "approved", "deleted"] }), [])
  assert.equal(rejectedStreak(["deleted", "deleted", "edited"]), 2)
  assert.deepEqual(keys({ paused: true, lastApprovalAt: null, connections: 0 }), [], "a paused brand is quiet on purpose")
  assert.match(risksOf(h({ lastApprovalAt: NOW - 20 * DAY }))[0].text, /No approval in 20 days/)
})

// ── Resend events + suppression ──────────────────────────────────────────────
test("resend: events are parsed; only a permanent bounce or a complaint suppresses", () => {
  const ev = (type: string, data: Record<string, unknown> = {}) => parseResendEvent({ type, created_at: "2026-11-30T12:00:00Z", data: { email_id: "e_1", to: ["Owner@Example.com"], subject: "Hello", ...data } })
  assert.equal(ev("email.delivered")?.status, "delivered")
  assert.equal(ev("email.opened")?.status, "opened")
  assert.equal(ev("email.clicked", { click: { link: "https://alphaa.app/x" } })?.detail, "https://alphaa.app/x")
  assert.equal(ev("email.bounced", { bounce: { type: "Permanent", subType: "General", message: "no such user" } })?.status, "bounced")
  assert.equal(ev("email.bounced", { bounce: { type: "Transient", message: "mailbox full" } })?.status, "soft_bounced")
  assert.equal(ev("email.complained")?.status, "complained")
  assert.equal(ev("email.sent"), null)
  assert.equal(ev("email.delivery_delayed"), null)
  assert.equal(parseResendEvent({ type: "email.opened", data: { to: ["a@b.co"] } }), null, "no email id")
  assert.equal(parseResendEvent(null), null)
  assert.match(suppressedReason("bounced", true)!, /bounced/)
  assert.match(suppressedReason("bounced", false)!, /bounced/)
  assert.equal(suppressedReason("complained", true), null, "billing and security mail still goes out")
  assert.match(suppressedReason("complained", false)!, /spam/)
  assert.equal(suppressedReason("soft_bounced", false), null)
  assert.equal(suppressedReason(null, false), null)
})

// ── Email kinds + copy ───────────────────────────────────────────────────────
test("emails: win-back is capped marketing mail, billing notices are transactional", () => {
  assert.equal(isTransactional("winback"), false)
  assert.equal(isTransactional("payment"), true)
  assert.equal(isTransactional("billing_notice"), true)
  assert.equal(gateDecision({ to: "owner@realco.com", kind: "winback", now: NOW, history: [{ kind: "briefing", at: NOW - HOUR }] }).ok, false, "shares the 20h cap")
  assert.equal(gateDecision({ to: "meta-review@realco.com", kind: "winback", now: NOW, history: [] }).ok, false, "never to reviewer logins")
  assert.equal(gateDecision({ to: "owner@realco.com", kind: "winback", now: NOW, history: [], brand: { name: "alphaa-test" } }).ok, false, "never to test brands")
})
test("copy: first person, no dashes, real numbers only", () => {
  const all: string[] = []
  const push = (n: { subject: string; preview: string; paragraphs?: string[]; lines?: string[] }) => all.push(n.subject, n.preview ?? "", ...(n.paragraphs ?? []))
  for (const step of [3, 7]) push(dunningCopy(step, { business: "CoolAir Pro", amount: "$599.00", updateUrl: "https://alphaa.app/dashboard/settings/billing" }))
  push(cardCopy({ business: "CoolAir Pro", brand: "visa", last4: "4242", expMonth: 12, expYear: 2026, updateUrl: "u" }))
  push(pauseReminderCopy({ business: "CoolAir Pro", resumesAt: END, billingUrl: "u" }))
  push(cancelConfirmCopy({ business: "CoolAir Pro", endsAt: END, billingUrl: "u" }))
  for (const step of [30, 60, 90]) {
    const w = winbackCopy(step, { business: "CoolAir Pro", plan: "pro", changes: ["A content calendar where you see and move every post by day."], saved: ["12 posts written for you"], backUrl: "u" })
    all.push(w.subject, w.preview, ...w.blocks.flatMap((b) => (b.kind === "p" ? [b.text] : b.items)))
  }
  for (const t of all) { assert.doesNotMatch(t, /[—–]/, `dash in: ${t}`); assert.doesNotMatch(t, /\b(we|We|our)\b/, `not first person: ${t}`) }
  assert.match(dunningCopy(7, { updateUrl: "u" }).paragraphs.join(" "), /your business/, "no business name = a plain fallback")
  assert.match(cancelConfirmCopy({ endsAt: END, billingUrl: "u" }).paragraphs.join(" "), /90 days/)
  assert.match(cancelConfirmCopy({ endsAt: END, billingUrl: "u" }).subject, /December 15, 2026/)
  const bare = winbackCopy(30, { changes: [], saved: [], backUrl: "u" })
  assert.equal(bare.blocks.some((b) => b.kind === "bullets"), false, "nothing to list = no list")
  assert.equal(bare.subject, "Your work is still here.")
  assert.match(winbackCopy(90, { changes: [], saved: [], backUrl: "u" }).subject, /last note/)
  const f = founderCopy("cancel", { business: "CoolAir Pro", email: "o@coolair.com", plan: "pro", daysIn: 44 }, { reason: "too_expensive", note: "tight month", endsAt: END, summary: ["12 posts written for you"] })
  assert.match(f.subject, /Cancelled: CoolAir Pro \(ends December 15, 2026\)/)
  assert.ok(f.lines.some((l) => l.includes("It costs too much") && l.includes("tight month")))
  assert.ok(f.lines.includes("- 12 posts written for you"))
})

// ── Teams: billing routes are the owner's ────────────────────────────────────
test("teams: the cancel flow is owner only; the Resend webhook needs no session", () => {
  assert.equal(routePolicy("POST", "/api/billing/retention"), "billing")
  for (const role of ["admin", "publisher", "reviewer", "creator"] as const) assert.equal(memberRequestAllowed(role, "POST", "/api/billing/retention").ok, false, role)
  assert.equal(memberRequestAllowed("admin", "GET", "/api/billing/retention").ok, true, "reads are allowed; the route answers with nothing for members")
  assert.equal(routePolicy("POST", "/api/webhooks/resend"), "create")
})

console.log(`\n${passed} retention tests passed.`)
