import { db } from "@/lib/db"
import type { User } from "@prisma/client"
import { isComped, storeBilled, wixBilledInstance } from "@/lib/billing"
import { storeBilledNow, type StoreName } from "@/lib/connector/store-billing"
import { PLAN_PRICES } from "@/lib/constants"
import { track } from "@/lib/track"
import { planKeyOf } from "@/lib/billing-summary"
import { getRetention, updateRetention } from "./store"
import { applyStayDiscount, cancelAtPeriodEnd, downgradeToStarter, pauseSubscription, resumeSubscription, subFacts, switchToAnnual, undoCancel, type SubFacts } from "./stripe"
import { answerTrend, lossFor, lossLines, trendLine, type Loss } from "./loss"
import { billingUrl, founderNote, sendNotice } from "./emails"
import { cancelConfirmCopy } from "./copy"
import {
  annualOfferDue, cancelScheduled, dunningOpen, isOffer, offerBlocker, offersFor, pauseLive, pauseState, DATA_KEPT_DAYS, STAY_MONTHS, STAY_PERCENT,
  type OfferCtx, type OfferKey, type ReasonKey, type RetentionState,
} from "./rules"

// The cancel flow and its save offers (owner decisions 2026-11-30), behind POST /api/billing/retention.
// Step 1 what they'd lose → step 2 one-tap reason → step 3 one offer screen → step 4 cancel at
// period end with undo. Every Stripe change here is the customer's own tap on their own plan.

type Source = OfferCtx["source"]
export const STRIPE_LIVE = ["active", "trialing", "past_due", "paused"]
/** Where a Wix site owner cancels an app's plan (Wix account → Billing → Subscriptions). */
export const WIX_SUBSCRIPTIONS_URL = "https://manage.wix.com/account/subscriptions"

export function sourceOf(u: Pick<User, "email" | "stripeSubscriptionId" | "subscriptionStatus">): Source {
  if (isComped(u.email)) return "comped"
  // "shopify" here = billed by an app store (Shopify or Wix): the plan is changed and cancelled on the store's side.
  if (storeBilled(u)) return u.subscriptionStatus === "active" || u.subscriptionStatus === "trialing" ? "shopify" : "none"
  return u.stripeSubscriptionId?.startsWith("sub_") && STRIPE_LIVE.includes(u.subscriptionStatus) ? "stripe" : "none"
}

const price = (plan: string | null, interval: "month" | "year" | null) => {
  const k = planKeyOf(plan ?? "")
  return k ? (interval === "year" ? PLAN_PRICES[k].annualTotal : PLAN_PRICES[k].monthly) : null
}

export type OfferView =
  | { key: "discount"; title: string; text: string; cta: string; trend: string | null; was: number | null; now: number | null }
  | { key: "pause"; title: string; text: string; cta: string; months: number[] }
  | { key: "downgrade"; title: string; text: string; cta: string; price: number; url: string | null }

function offerView(key: OfferKey, reason: ReasonKey, o: { plan: string | null; interval: "month" | "year" | null; trend: string | null; shopifyUrl: string | null; store?: StoreName | null }): OfferView {
  const was = price(o.plan, "month")
  if (key === "discount") {
    const slow = reason === "no_results"
    return {
      key,
      title: slow ? "Results take time. Give it a fair run at half price." : `${STAY_PERCENT}% off your next ${STAY_MONTHS} months`,
      text: slow
        ? `AI answers and search change slowly, and I can't promise a date. What I can do is keep working and take ${STAY_PERCENT}% off your next ${STAY_MONTHS} months, so you can judge me on a fair run.`
        : `Stay, and your next ${STAY_MONTHS} monthly charges are ${STAY_PERCENT}% off. After that the price goes back to normal, and you can still cancel any time.`,
      cta: `Take ${STAY_PERCENT}% off for ${STAY_MONTHS} months`,
      trend: slow ? o.trend : null,
      was,
      now: was ? Math.round((was * (100 - STAY_PERCENT)) / 100) : null,
    }
  }
  if (key === "pause") {
    return { key, title: "Pause for 1 or 2 months", text: "I stop the work and you skip those charges. Your voice, drafts and AI check history stay saved. I start again by myself and email you 3 days before.", cta: "Pause my plan", months: [1, 2] }
  }
  return {
    key,
    title: "Move down to Starter",
    text: o.shopifyUrl
      ? `Starter is $${PLAN_PRICES.starter.monthly} a month: the weekly AI checks, website fixes and 4 blog posts a month. You switch plans in ${o.store ?? "Shopify"}.`
      : `Starter is $${PLAN_PRICES.starter.monthly} a month: the weekly AI checks, website fixes and 4 blog posts a month. Social posts, Google posts, review replies and customer emails stop. The unused part of what you paid comes off your next bills.`,
    cta: o.shopifyUrl ? `Change plan in ${o.store ?? "Shopify"}` : "Move to Starter",
    price: PLAN_PRICES.starter.monthly,
    url: o.shopifyUrl,
  }
}

export type FlowCtx = { source: Source; plan: ReturnType<typeof planKeyOf>; interval: "month" | "year" | null; facts: SubFacts | null; state: RetentionState; shopifyUrl: string | null; store: StoreName | null }

export async function flowCtx(user: User): Promise<FlowCtx> {
  const source = sourceOf(user)
  const shop = storeBilledNow(user)
  // Wix has no cancel button on its plan page: a Wix plan is cancelled under Subscriptions in the owner's Wix account.
  const url = shop ? (wixBilledInstance(user) ? WIX_SUBSCRIPTIONS_URL : shop.url) : null
  const [facts, state] = await Promise.all([source === "stripe" ? subFacts(user.stripeSubscriptionId) : Promise.resolve(null), getRetention(user.id)])
  return { source, plan: facts?.plan ?? planKeyOf(user.plan), interval: facts?.interval ?? null, facts, state, shopifyUrl: url, store: shop?.store ?? null }
}

const offerCtx = (c: FlowCtx, now: number): OfferCtx => ({
  source: c.source, plan: c.plan, interval: c.interval, accepted: c.state.accepted ?? [], now,
  paused: pauseLive(c.state.pause, now) || !!c.facts?.pausedUntil,
  stayDiscountOn: c.facts?.stayDiscountOn,
})

// ── Step 1: what they'd lose ─────────────────────────────────────────────────

export type StartView = { ok: true; source: Source; store?: StoreName | null; plan: string | null; lines: string[]; kept: string[]; endsAt: string | null; loss: Loss } | { ok: false; error: string }

export async function startCancel(user: User): Promise<StartView> {
  const c = await flowCtx(user)
  if (c.source !== "stripe" && c.source !== "shopify") return { ok: false, error: "There is no paid plan on this account to cancel." }
  const loss = await lossFor(user)
  void track(user.id, "cancel_started", { plan: c.plan, source: c.source })
  const kept = ["How your business sounds, learned from your own words", "Your brand colours, logo and rules", "Every week of AI check history"].filter((_, i) => (i === 0 ? loss.voice : i === 2 ? loss.aiChecks > 0 : true))
  return { ok: true, source: c.source, store: c.store, plan: c.plan, lines: lossLines(loss), kept, endsAt: c.facts?.periodEnd ? new Date(c.facts.periodEnd).toISOString() : null, loss }
}

// ── Step 2: the reason → step 3: the offers ──────────────────────────────────

export async function saveReason(user: User, reason: ReasonKey, note: string | null): Promise<{ ok: true; offers: OfferView[] }> {
  const clean = note?.trim().slice(0, 500) || null
  await updateRetention(user.id, (s) => { s.reasons = [...(s.reasons ?? []), { reason, note: clean, at: new Date().toISOString(), outcome: null }].slice(-20) })
  void track(user.id, "cancel_reason", { reason, note: !!clean })
  const c = await flowCtx(user)
  // Wix's plan page takes upgrades only (App Market guideline: no downgrade through the pricing page), so a Wix-billed owner gets no "move down" offer.
  const keys = c.store === "Wix" ? [] : offersFor(reason, offerCtx(c, Date.now()))
  const trend = keys.includes("discount") && reason === "no_results" ? trendLine(await answerTrend(user.id).catch(() => null)) : null
  const offers = keys.map((k) => offerView(k, reason, { plan: c.plan, interval: c.interval, trend, shopifyUrl: c.shopifyUrl, store: c.store }))
  if (offers.length) void track(user.id, "cancel_offer_shown", { reason, offers: keys })
  void founderNote(user.id, "reason", { reason, note: clean, withSummary: true })
  return { ok: true, offers }
}

const lastReason = (s: RetentionState) => { const r = s.reasons?.[s.reasons.length - 1]; return r && Date.now() - Date.parse(r.at) < 6 * 3_600_000 ? r : null }

function setOutcome(s: RetentionState, outcome: "stayed" | "cancelled" | OfferKey) {
  const r = s.reasons?.[s.reasons.length - 1]
  if (r && !r.outcome && Date.now() - Date.parse(r.at) < 6 * 3_600_000) r.outcome = outcome
}

export type AcceptResult = { ok: true; offer: OfferKey; message: string; url?: string } | { ok: false; error: string }

export async function acceptOffer(user: User, offer: unknown, monthsRaw?: unknown): Promise<AcceptResult> {
  if (!isOffer(offer)) return { ok: false, error: "That offer isn't here any more." }
  const c = await flowCtx(user)
  const now = Date.now()
  const blocked = offerBlocker(offer, offerCtx(c, now))
  if (blocked) return { ok: false, error: blocked === "used in the last 12 months" ? "You’ve already used this offer in the last 12 months." : "That offer isn't available on your plan." }
  const reason = lastReason(c.state)?.reason ?? null
  const months = monthsRaw === 2 || monthsRaw === "2" ? 2 : 1

  // Shopify bills its own merchants: the plan is changed on Shopify's page.
  if (c.source === "shopify") {
    await updateRetention(user.id, (s) => { setOutcome(s, offer) })
    void track(user.id, "offer_accepted", { offer, reason, via: c.store === "Wix" ? "wix" : "shopify" })
    return { ok: true, offer, message: `Opening ${c.store ?? "Shopify"}'s plan page.`, url: c.shopifyUrl ?? undefined }
  }
  const subId = user.stripeSubscriptionId!
  let message = ""
  let pause: RetentionState["pause"] = null
  if (offer === "discount") {
    const r = await applyStayDiscount(subId)
    if (!r.ok) return r
    message = `Done. Your next ${STAY_MONTHS} monthly charges are ${STAY_PERCENT}% off. I keep working as usual.`
  } else if (offer === "pause") {
    const r = await pauseSubscription(subId, months)
    if (!r.ok) return r
    pause = { months, requestedAt: new Date(now).toISOString(), startsAt: new Date(r.startsAt).toISOString(), resumesAt: new Date(r.resumesAt).toISOString() }
    message = `Paused. I keep working until ${day(r.startsAt)}, then stop. I start again on ${day(r.resumesAt)} and email you 3 days before.`
  } else {
    const r = await downgradeToStarter(subId)
    if (!r.ok) return r
    await db.user.update({ where: { id: user.id }, data: { plan: "starter" } })
    message = `Done. You’re on Starter at $${PLAN_PRICES.starter.monthly} a month. The unused part of what you paid comes off your next bills.`
  }
  await updateRetention(user.id, (s) => {
    s.accepted = [...(s.accepted ?? []), { offer, at: new Date(now).toISOString(), reason, ...(offer === "pause" ? { months } : {}) }]
    if (pause) s.pause = pause
    setOutcome(s, offer)
  })
  void track(user.id, "offer_accepted", { offer, reason, ...(offer === "pause" ? { months } : {}) })
  void founderNote(user.id, "offer", { reason, offer, months: offer === "pause" ? months : undefined })
  return { ok: true, offer, message }
}

const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })

// ── Step 4: cancel at period end, undo ───────────────────────────────────────

export type CancelResult = { ok: true; endsAt: string | null; url?: string; store?: StoreName | null; keptDays: number } | { ok: false; error: string }

export async function confirmCancel(user: User): Promise<CancelResult> {
  const c = await flowCtx(user)
  const r = lastReason(c.state)
  if (c.source === "shopify") {
    await updateRetention(user.id, (s) => { setOutcome(s, "cancelled") })
    void track(user.id, "cancel_confirmed", { reason: r?.reason ?? null, via: c.store === "Wix" ? "wix" : "shopify" })
    void founderNote(user.id, "cancel", { reason: r?.reason, note: r?.note, withSummary: true })
    return { ok: true, endsAt: null, url: c.shopifyUrl ?? undefined, store: c.store, keptDays: DATA_KEPT_DAYS }
  }
  if (c.source !== "stripe") return { ok: false, error: "There is no paid plan on this account to cancel." }
  const done = await cancelAtPeriodEnd(user.stripeSubscriptionId!, r?.reason ?? null)
  if (!done.ok) return done
  const endsAt = done.endsAt ? new Date(done.endsAt).toISOString() : null
  await updateRetention(user.id, (s) => {
    s.cancel = { at: new Date().toISOString(), endsAt, reason: r?.reason ?? null, note: r?.note ?? null, via: "app" }
    setOutcome(s, "cancelled")
  })
  void track(user.id, "cancel_confirmed", { reason: r?.reason ?? null })
  void founderNote(user.id, "cancel", { reason: r?.reason, note: r?.note, endsAt: done.endsAt, withSummary: true })
  void sendNotice(user, "billing_notice", cancelConfirmCopy({ business: user.businessName, endsAt: done.endsAt, billingUrl: billingUrl() })).catch(() => false)
  return { ok: true, endsAt, keptDays: DATA_KEPT_DAYS }
}

export async function undoCancelFor(user: User): Promise<{ ok: true } | { ok: false; error: string }> {
  if (sourceOf(user) !== "stripe") return { ok: false, error: "There is nothing to undo on this account." }
  const r = await undoCancel(user.stripeSubscriptionId!)
  if (!r.ok) return r
  await updateRetention(user.id, (s) => { if (s.cancel && !s.cancel.undoneAt) s.cancel.undoneAt = new Date().toISOString() })
  void track(user.id, "cancel_undone")
  void founderNote(user.id, "undo")
  return { ok: true }
}

/** They closed the flow without cancelling or taking an offer. */
export async function keptPlan(user: User): Promise<void> {
  await updateRetention(user.id, (s) => { setOutcome(s, "stayed") })
  void track(user.id, "cancel_kept")
}

/** End a pause early: work and billing carry on from now. */
export async function resumeNow(user: User): Promise<{ ok: true } | { ok: false; error: string }> {
  if (sourceOf(user) !== "stripe") return { ok: false, error: "There is no paused plan on this account." }
  const r = await resumeSubscription(user.stripeSubscriptionId!)
  if (!r.ok) return r
  await updateRetention(user.id, (s) => { if (s.pause && !s.pause.endedAt) { s.pause.endedAt = new Date().toISOString(); s.pause.endedBy = "owner" } })
  await db.user.updateMany({ where: { id: user.id, subscriptionStatus: "paused" }, data: { subscriptionStatus: "active" } })
  void track(user.id, "pause_resumed", { by: "owner" })
  return { ok: true }
}

// ── The yearly offer (day 60) ────────────────────────────────────────────────

export type AnnualOffer = { plan: "starter" | "pro" | "growth"; monthly: number; yearly: number; perMonth: number; save: number }

function annualNumbers(plan: "starter" | "pro" | "growth"): AnnualOffer {
  const p = PLAN_PRICES[plan]
  return { plan, monthly: p.monthly, yearly: p.annualTotal, perMonth: p.annual, save: p.monthly * 12 - p.annualTotal }
}

async function paidSince(userId: string): Promise<number | null> {
  const first = await db.mockActivity.findFirst({ where: { userId, type: "plan_purchase" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } })
  return first ? first.createdAt.getTime() : null
}

/** The yearly offer for this account right now, or null. `interval` known (Billing page) = no Stripe read. */
export async function annualOfferFor(user: User, known?: { interval: "month" | "year" | null; state?: RetentionState }): Promise<AnnualOffer | null> {
  if (sourceOf(user) !== "stripe" || user.subscriptionStatus !== "active") return null
  const plan = planKeyOf(user.plan)
  if (!plan) return null
  const state = known?.state ?? (await getRetention(user.id))
  const now = Date.now()
  const since = await paidSince(user.id)
  const base = { source: "stripe", paidSince: since, cancelScheduled: cancelScheduled(state.cancel, now), paused: pauseLive(state.pause, now), dunning: dunningOpen(state.dunning), dismissedAt: state.annual?.dismissedAt ?? state.annual?.acceptedAt, now }
  // Everything the database knows first; Stripe is read only for an account that passes.
  if (!annualOfferDue({ ...base, interval: "month" })) return null
  const interval = known ? known.interval : (await subFacts(user.stripeSubscriptionId))?.interval ?? null
  return annualOfferDue({ ...base, interval }) ? annualNumbers(plan) : null
}

export async function acceptAnnual(user: User): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  if (!(await annualOfferFor(user))) return { ok: false, error: "That offer isn't available on your plan." }
  const r = await switchToAnnual(user.stripeSubscriptionId!)
  if (!r.ok) return r
  await updateRetention(user.id, (s) => { s.annual = { ...(s.annual ?? {}), acceptedAt: new Date().toISOString() } })
  void track(user.id, "offer_accepted", { offer: "annual" })
  void founderNote(user.id, "offer", { offer: "annual" })
  return { ok: true, message: "Done. You’re on yearly billing now, 15% less than paying monthly." }
}

// ── What the Briefing and the Billing page show ──────────────────────────────

export type Banner = {
  dunning: { amount: string | null; since: string } | null
  pause: { state: "scheduled" | "paused"; startsAt: string; resumesAt: string } | null
  cancel: { endsAt: string | null } | null
  annual: AnnualOffer | null
}

export async function bannerFor(user: User, o: { forBriefing?: boolean; interval?: "month" | "year" | null } = {}): Promise<Banner> {
  const empty: Banner = { dunning: null, pause: null, cancel: null, annual: null }
  if (sourceOf(user) !== "stripe") return empty
  const state = await getRetention(user.id)
  const now = Date.now()
  const ps = pauseState(state.pause, now)
  const failing = user.subscriptionStatus === "past_due" || user.subscriptionStatus === "unpaid"
  const out: Banner = {
    dunning: dunningOpen(state.dunning) && failing ? { amount: state.dunning!.amount ?? null, since: state.dunning!.failedAt } : failing ? { amount: null, since: new Date().toISOString() } : null,
    pause: state.pause && (ps === "scheduled" || ps === "paused") ? { state: ps, startsAt: state.pause.startsAt, resumesAt: state.pause.resumesAt } : null,
    cancel: cancelScheduled(state.cancel, now) ? { endsAt: state.cancel!.endsAt } : null,
    annual: null,
  }
  // The Briefing shows the yearly offer once; Plan & billing shows it until it is taken or dismissed.
  if (!(o.forBriefing && state.annual?.shownAt)) out.annual = await annualOfferFor(user, o.interval !== undefined ? { interval: o.interval, state } : undefined).catch(() => null)
  return out
}

export async function annualSeen(userId: string, dismiss: boolean): Promise<void> {
  await updateRetention(userId, (s) => { s.annual = { ...(s.annual ?? {}), shownAt: s.annual?.shownAt ?? new Date().toISOString(), ...(dismiss ? { dismissedAt: new Date().toISOString() } : {}) } })
}
