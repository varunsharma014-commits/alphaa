import type Stripe from "stripe"
import { stripe, STRIPE_PRICE_IDS, EXTRA_AD_ACCOUNT_PRICE_IDS, isAdAccountAddon, planFromPrice } from "@/lib/stripe"
import { PLAN_PRICES } from "@/lib/constants"
import { STAY_COUPON, STAY_MONTHS, STAY_PERCENT } from "./rules"
import { discountParams, hasStayDiscount, intervalOf, pauseParams, periodEndOf, planItemOf, switchItems, type SubItem, type SubLike } from "./stripe-params"

// The Stripe side of the cancel flow: every call here changes the customer's OWN subscription
// because they tapped a button (or reads it). Railway holds a LIVE restricted key, so nothing in
// here is ever run from a test (tests cover ./stripe-params.ts with mocked subscriptions).

const addon = (i: SubItem) => isAdAccountAddon(i.price)

export type SubFacts = {
  id: string
  status: string
  plan: "starter" | "pro" | "growth" | null
  interval: "month" | "year" | null
  periodEnd: number | null
  cancelAtPeriodEnd: boolean
  endsAt: number | null
  pausedUntil: number | null
  stayDiscountOn: boolean
  card: { brand: string; last4: string; expMonth: number; expYear: number } | null
}

async function load(subId: string): Promise<Stripe.Subscription> {
  return stripe.subscriptions.retrieve(subId, { expand: ["discounts", "default_payment_method", "customer.invoice_settings.default_payment_method"] })
}

export function factsOf(sub: Stripe.Subscription): SubFacts {
  const like = sub as unknown as SubLike
  const item = planItemOf(like, addon)
  const p = item ? planFromPrice(item.price as never) : null
  const pm = (sub.default_payment_method && typeof sub.default_payment_method === "object" ? sub.default_payment_method
    : typeof sub.customer === "object" && !("deleted" in sub.customer && sub.customer.deleted) ? (sub.customer as Stripe.Customer).invoice_settings?.default_payment_method : null) as Stripe.PaymentMethod | string | null
  const end = periodEndOf(like)
  return {
    id: sub.id,
    status: sub.status,
    plan: p === "fullservice" ? "pro" : p,
    interval: intervalOf(like),
    periodEnd: end,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end || !!sub.cancel_at,
    endsAt: sub.cancel_at ? sub.cancel_at * 1000 : sub.cancel_at_period_end ? end : null,
    pausedUntil: sub.pause_collection?.resumes_at ? sub.pause_collection.resumes_at * 1000 : null,
    stayDiscountOn: hasStayDiscount(like),
    card: pm && typeof pm === "object" && pm.card ? { brand: pm.card.brand, last4: pm.card.last4, expMonth: pm.card.exp_month, expYear: pm.card.exp_year } : null,
  }
}

/** Read-only facts about a subscription, or null when Stripe can't be read. */
export async function subFacts(subId: string | null | undefined): Promise<SubFacts | null> {
  if (!subId?.startsWith("sub_") || !process.env.STRIPE_SECRET_KEY) return null
  try {
    return factsOf(await load(subId))
  } catch (e) {
    console.error("[retention] subscription read", e instanceof Error ? e.message : e)
    return null
  }
}

// The coupon is made by code the first time it is needed (same pattern as EXTRA_BRAND_50).
let couponReady = false
async function ensureStayCoupon(): Promise<boolean> {
  if (couponReady) return true
  try {
    const c = await stripe.coupons.retrieve(STAY_COUPON)
    if (c.percent_off !== STAY_PERCENT || c.duration !== "repeating" || c.duration_in_months !== STAY_MONTHS || !c.valid) {
      console.error("[retention] coupon", STAY_COUPON, "exists but is not 50% for 3 months; not using it")
      return false
    }
  } catch (e) {
    if ((e as { code?: string }).code !== "resource_missing") { console.error("[retention] coupon lookup", e); return false }
    try {
      await stripe.coupons.create({ id: STAY_COUPON, percent_off: STAY_PERCENT, duration: "repeating", duration_in_months: STAY_MONTHS, name: `Stay with Agent Winnie: ${STAY_PERCENT}% off ${STAY_MONTHS} months` })
    } catch (err) { console.error("[retention] coupon create", err); return false }
  }
  couponReady = true
  return true
}

export type Done<T = object> = ({ ok: true } & T) | { ok: false; error: string }
const FAILED = "That didn't go through, and nothing changed. Try again in a minute, or email hi@agentwinnie.ai."

/** 50% off the next 3 monthly charges. */
export async function applyStayDiscount(subId: string): Promise<Done> {
  try {
    const sub = await load(subId)
    const like = sub as unknown as SubLike
    if (intervalOf(like) !== "month") return { ok: false, error: "This offer is for monthly plans." }
    if (hasStayDiscount(like)) return { ok: true }
    if (!(await ensureStayCoupon())) return { ok: false, error: FAILED }
    await stripe.subscriptions.update(subId, { ...discountParams(like), metadata: { ...(sub.metadata ?? {}), stay_offer: "discount" } })
    return { ok: true }
  } catch (e) {
    console.error("[retention] discount", e instanceof Error ? e.message : e)
    return { ok: false, error: FAILED }
  }
}

/** Skip the next 1 or 2 monthly charges; Stripe starts again by itself. */
export async function pauseSubscription(subId: string, months: number): Promise<Done<{ startsAt: number; resumesAt: number }>> {
  try {
    const sub = await load(subId)
    const p = pauseParams(sub as unknown as SubLike, months)
    if (!p) return { ok: false, error: "A pause is for monthly plans, for 1 or 2 months." }
    await stripe.subscriptions.update(subId, { pause_collection: p.pause_collection, metadata: { ...(sub.metadata ?? {}), stay_offer: `pause_${months}` } })
    return { ok: true, ...p.window }
  } catch (e) {
    console.error("[retention] pause", e instanceof Error ? e.message : e)
    return { ok: false, error: FAILED }
  }
}

export async function resumeSubscription(subId: string): Promise<Done> {
  try {
    await stripe.subscriptions.update(subId, { pause_collection: "" })
    return { ok: true }
  } catch (e) {
    console.error("[retention] resume", e instanceof Error ? e.message : e)
    return { ok: false, error: FAILED }
  }
}

// A price is used only when Stripe's amount and interval match the site's (as checkout does).
const verified = new Map<string, boolean>()
async function verifiedPlanPrice(plan: "starter" | "pro" | "growth", annual: boolean): Promise<string | null> {
  const id = STRIPE_PRICE_IDS[plan][annual ? "annual" : "monthly"]
  if (!id) return null
  if (!verified.has(id)) {
    const p = await stripe.prices.retrieve(id)
    const want = (annual ? PLAN_PRICES[plan].annualTotal : PLAN_PRICES[plan].monthly) * 100
    verified.set(id, p.active && p.currency === "usd" && p.unit_amount === want && p.recurring?.interval === (annual ? "year" : "month"))
  }
  return verified.get(id) ? id : null
}

/** Pro / Growth → Starter on the same billing period. The unused part of what was paid becomes a credit. */
export async function downgradeToStarter(subId: string): Promise<Done> {
  try {
    const sub = await load(subId)
    const like = sub as unknown as SubLike
    const target = await verifiedPlanPrice("starter", intervalOf(like) === "year")
    if (!target) return { ok: false, error: FAILED }
    const items = switchItems(like, target, null)
    if (items.length) await stripe.subscriptions.update(subId, { items, proration_behavior: "create_prorations", metadata: { ...(sub.metadata ?? {}), stay_offer: "downgrade" } })
    return { ok: true }
  } catch (e) {
    console.error("[retention] downgrade", e instanceof Error ? e.message : e)
    return { ok: false, error: FAILED }
  }
}

/** Monthly → yearly on the same plan (15% off). Stripe charges the year now, less the unused month. */
export async function switchToAnnual(subId: string): Promise<Done> {
  try {
    const sub = await load(subId)
    const f = factsOf(sub)
    if (!f.plan || f.interval !== "month") return { ok: false, error: "Your plan is already billed yearly." }
    const target = await verifiedPlanPrice(f.plan, true)
    if (!target) return { ok: false, error: FAILED }
    const hasAddon = sub.items.data.some((i) => isAdAccountAddon(i.price))
    if (hasAddon && !EXTRA_AD_ACCOUNT_PRICE_IDS.annual) return { ok: false, error: FAILED }
    const items = switchItems(sub as unknown as SubLike, target, hasAddon ? EXTRA_AD_ACCOUNT_PRICE_IDS.annual : null)
    await stripe.subscriptions.update(subId, { items, proration_behavior: "always_invoice", metadata: { ...(sub.metadata ?? {}), switched_to: "annual" } })
    return { ok: true }
  } catch (e) {
    console.error("[retention] annual", e instanceof Error ? e.message : e)
    return { ok: false, error: e instanceof Error && /card|declin|payment/i.test(e.message) ? "Your card didn't accept the charge, so nothing changed. Update the card and try again." : FAILED }
  }
}

/** Cancel at the end of the period already paid for. */
export async function cancelAtPeriodEnd(subId: string, reason: string | null): Promise<Done<{ endsAt: number | null }>> {
  try {
    const sub = await stripe.subscriptions.update(subId, { cancel_at_period_end: true, ...(reason ? { metadata: { cancel_reason: reason } } : {}) })
    return { ok: true, endsAt: factsOf(sub).endsAt }
  } catch (e) {
    console.error("[retention] cancel", e instanceof Error ? e.message : e)
    return { ok: false, error: FAILED }
  }
}

/** "Changed my mind": the plan carries on as before. */
export async function undoCancel(subId: string): Promise<Done> {
  try {
    await stripe.subscriptions.update(subId, { cancel_at_period_end: false })
    return { ok: true }
  } catch (e) {
    console.error("[retention] undo cancel", e instanceof Error ? e.message : e)
    return { ok: false, error: FAILED }
  }
}
