// Pure retention rules (no DB, no Stripe, client-safe). Owner decisions 2026-11-30 ("We need to
// keep the customers"): our own cancel flow with a reason, one save offer matched to the reason,
// pause, downgrade, cancel at period end with undo; dunning; win-back; the founder health digest.
// State lives in ONE MockActivity "retention" row per brand (lib/retention/store.ts).
// Tests: npx tsx scripts/test-retention.ts

export const DAY = 86_400_000
export const HOUR = 3_600_000

// ── Reasons ──────────────────────────────────────────────────────────────────

export const REASONS = [
  { key: "too_expensive", label: "It costs too much" },
  { key: "no_results", label: "I'm not seeing results yet" },
  { key: "not_using", label: "I'm not using it" },
  { key: "missing_feature", label: "It's missing something I need" },
  { key: "switching", label: "I'm switching to something else" },
  { key: "closing", label: "I'm closing the business" },
  { key: "other", label: "Something else" },
] as const
export type ReasonKey = (typeof REASONS)[number]["key"]
export const isReason = (k: unknown): k is ReasonKey => typeof k === "string" && REASONS.some((r) => r.key === k)
export const reasonLabel = (k: string | null | undefined) => REASONS.find((r) => r.key === k)?.label ?? "No reason given"

// ── Offers ───────────────────────────────────────────────────────────────────

export type OfferKey = "discount" | "pause" | "downgrade"
export const OFFER_KEYS: OfferKey[] = ["discount", "pause", "downgrade"]
export const isOffer = (k: unknown): k is OfferKey => typeof k === "string" && (OFFER_KEYS as string[]).includes(k)

export const STAY_COUPON = "STAY_50_3MO"
export const STAY_PERCENT = 50
export const STAY_MONTHS = 3
export const PAUSE_MONTHS = [1, 2] as const
/** Each offer can be accepted once per customer per this long. */
export const OFFER_COOLDOWN_MS = 365 * DAY
/** What I say about data after a plan ends. */
export const DATA_KEPT_DAYS = 90

/** Best match first for each reason (owner's order: results/price → 50% off, then pause, then Starter). */
const ORDER: Record<ReasonKey, OfferKey[]> = {
  no_results: ["discount", "pause", "downgrade"],
  too_expensive: ["discount", "downgrade", "pause"],
  not_using: ["pause", "downgrade", "discount"],
  missing_feature: ["pause", "discount", "downgrade"],
  switching: ["discount", "pause", "downgrade"],
  // Someone closing their business gets no sales pitch.
  closing: [],
  other: ["discount", "pause", "downgrade"],
}

export type Accepted = { offer: OfferKey; at: string; reason?: string | null; months?: number }

export type OfferCtx = {
  /** Who bills this brand. */
  source: "stripe" | "shopify" | "comped" | "none"
  plan: "starter" | "pro" | "growth" | null
  interval: "month" | "year" | null
  /** Offers taken before (any age). */
  accepted: Accepted[]
  /** A pause is scheduled or running. */
  paused: boolean
  /** A coupon of ours is already on the subscription. */
  stayDiscountOn?: boolean
  now: number
}

/** When this offer was last accepted inside the cooldown, or null. */
export function lastAccepted(accepted: Accepted[], offer: OfferKey, now: number): number | null {
  let last: number | null = null
  for (const a of accepted) {
    if (a.offer !== offer) continue
    const at = Date.parse(a.at)
    if (Number.isFinite(at) && now - at < OFFER_COOLDOWN_MS && (last === null || at > last)) last = at
  }
  return last
}

/** Why an offer can't be made, or null when it can. */
export function offerBlocker(offer: OfferKey, c: OfferCtx): string | null {
  if (c.source !== "stripe" && c.source !== "shopify") return "no paid plan"
  if (lastAccepted(c.accepted, offer, c.now) !== null) return "used in the last 12 months"
  if (offer === "downgrade") return c.plan === "pro" || c.plan === "growth" ? null : "already on Starter"
  // Money offers change the Stripe subscription itself: Shopify bills its own merchants.
  if (c.source !== "stripe") return "billed by Shopify"
  // On yearly billing a 3-month coupon or a skipped invoice would hit the whole year's charge.
  if (c.interval !== "month") return "yearly billing"
  if (c.paused) return "paused"
  if (offer === "discount" && c.stayDiscountOn) return "discount already on"
  return null
}

/** The offers to show for this reason, best match first. Empty = go straight to the confirmation. */
export function offersFor(reason: ReasonKey, c: OfferCtx): OfferKey[] {
  return ORDER[reason].filter((o) => offerBlocker(o, c) === null)
}

// ── Pause ────────────────────────────────────────────────────────────────────

export type Pause = {
  months: number
  requestedAt: string
  /** The end of the period already paid for: work continues until then. */
  startsAt: string
  /** Stripe starts charging again after this (set just before the next invoice). */
  resumesAt: string
  remindedAt?: string | null
  endedAt?: string | null
  endedBy?: "schedule" | "owner" | "cancelled" | null
}

/** Same day N calendar months later (UTC), clamped to the month's last day. */
export function addMonths(ms: number, months: number): number {
  const d = new Date(ms)
  const day = d.getUTCDate()
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()))
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  t.setUTCDate(Math.min(day, last))
  return t.getTime()
}

/** How close before the next invoice Stripe is told to collect again. */
export const RESUME_LEAD_MS = 12 * HOUR
export const PAUSE_REMINDER_MS = 3 * DAY

/**
 * A pause of N months skips the next N monthly invoices. It starts when the paid period ends and
 * collection resumes 12 hours before the invoice after those, so that one is charged as usual.
 */
export function pauseWindow(periodEndMs: number, months: number): { startsAt: number; resumesAt: number } {
  return { startsAt: periodEndMs, resumesAt: addMonths(periodEndMs, months) - RESUME_LEAD_MS }
}

export type PauseState = "none" | "scheduled" | "paused" | "over"
export function pauseState(p: Pause | null | undefined, now: number): PauseState {
  if (!p) return "none"
  if (p.endedAt) return "over"
  if (now < Date.parse(p.startsAt)) return "scheduled"
  if (now < Date.parse(p.resumesAt)) return "paused"
  return "over"
}
/** A pause that is scheduled or running (not ended, not over). */
export const pauseLive = (p: Pause | null | undefined, now: number) => ["scheduled", "paused"].includes(pauseState(p, now))

/** What the daily tick has to do for a pause. `status` = what User.subscriptionStatus should read. */
export function pauseTick(p: Pause | null | undefined, now: number): { status: "active" | "paused" | null; remind: boolean; end: boolean } {
  if (!p || p.endedAt) return { status: null, remind: false, end: false }
  const s = pauseState(p, now)
  const remind = !p.remindedAt && s !== "over" && now >= Date.parse(p.resumesAt) - PAUSE_REMINDER_MS
  if (s === "scheduled") return { status: "active", remind, end: false }
  if (s === "paused") return { status: "paused", remind, end: false }
  return { status: "active", remind: false, end: true }
}

// ── Cancel ───────────────────────────────────────────────────────────────────

export type Cancel = { at: string; endsAt: string | null; reason: ReasonKey | null; note?: string | null; via: "app" | "stripe" | "shopify"; undoneAt?: string | null }
export const cancelScheduled = (c: Cancel | null | undefined, now: number) => !!c && !c.undoneAt && (!c.endsAt || Date.parse(c.endsAt) > now)

// ── Dunning (failed payment) ─────────────────────────────────────────────────

export const DUNNING_DAYS = [0, 3, 7] as const
export const DUNNING_FOUNDER_DAY = 7
export type Dunning = { failedAt: string; invoiceId?: string | null; amount?: string | null; sent: number[]; founderAt?: string | null; resolvedAt?: string | null }

export const dunningOpen = (d: Dunning | null | undefined) => !!d && !d.resolvedAt

/** The email step (0, 3 or 7) due now, or null. Never more than one per call; never one twice. */
export function dunningDue(d: Dunning | null | undefined, now: number): { step: number; founder: boolean } | null {
  if (!d || d.resolvedAt) return null
  const days = (now - Date.parse(d.failedAt)) / DAY
  if (days < 0) return null
  // The latest step that is due and not sent; earlier unsent steps are skipped, not stacked.
  const due = [...DUNNING_DAYS].reverse().find((s) => days >= s)
  if (due === undefined || d.sent.some((s) => s >= due)) return null
  return { step: due, founder: due >= DUNNING_FOUNDER_DAY && !d.founderAt }
}

/** Does this card stop working this month or next? `expMonth` is 1 to 12. */
export function cardExpiringSoon(expMonth: number, expYear: number, now: number): boolean {
  const d = new Date(now)
  const cur = d.getUTCFullYear() * 12 + d.getUTCMonth()
  const exp = expYear * 12 + (expMonth - 1)
  return exp === cur || exp === cur + 1
}
export const cardKey = (c: { last4: string; expMonth: number; expYear: number }) => `${c.last4}-${c.expYear}-${String(c.expMonth).padStart(2, "0")}`

// ── Win-back (after the plan ended) ──────────────────────────────────────────

export const WINBACK_DAYS = [30, 60, 90] as const
/** A step this many days overdue is dropped, so a late run never sends two close together. */
export const WINBACK_LATE_DAYS = 10
export type Churn = { at: string; plan?: string | null; reason?: ReasonKey | null; sent: number[]; reactivatedAt?: string | null; stoppedAt?: string | null }

export function winbackDue(c: Churn | null | undefined, now: number, o: { unsubscribed?: boolean; paying?: boolean } = {}): number | null {
  if (!c || c.reactivatedAt || c.stoppedAt || o.unsubscribed || o.paying) return null
  const days = (now - Date.parse(c.at)) / DAY
  for (const step of WINBACK_DAYS) {
    if (c.sent.includes(step)) continue
    if (days >= step && days < step + WINBACK_LATE_DAYS) return step
  }
  return null
}

// ── Annual offer (day 60, monthly Stripe plans) ──────────────────────────────

export const ANNUAL_OFFER_DAY = 60
export function annualOfferDue(o: { source: string; interval: "month" | "year" | null; paidSince: number | null; cancelScheduled: boolean; paused: boolean; dunning: boolean; dismissedAt?: string | null; now: number }): boolean {
  if (o.source !== "stripe" || o.interval !== "month" || o.paidSince === null) return false
  if (o.cancelScheduled || o.paused || o.dunning || o.dismissedAt) return false
  return o.now - o.paidSince >= ANNUAL_OFFER_DAY * DAY
}

// ── At risk (founder health digest) ──────────────────────────────────────────

export type HealthInput = {
  daysSinceSignup: number
  connections: number
  lastApprovalAt: number | null
  lastPublishAt: number | null
  /** Autopilot publishes without an approval, so a recent publish counts as the owner's OK. */
  autopilot: boolean
  paymentFailed: boolean
  cancelScheduled: boolean
  paused: boolean
  /** Newest first: what the owner did with the last drafts ("approved" | "edited" | "deleted"). */
  recentDecisions: string[]
  now: number
}
export type Risk = { key: "no_approval" | "nothing_connected" | "payment_failed" | "cancel_scheduled" | "rejected_drafts"; text: string }

export function rejectedStreak(decisions: string[]): number {
  let n = 0
  for (const d of decisions) { if (d === "deleted") n++; else break }
  return n
}

export function risksOf(h: HealthInput): Risk[] {
  const out: Risk[] = []
  if (h.paymentFailed) out.push({ key: "payment_failed", text: "Payment failed" })
  if (h.cancelScheduled) out.push({ key: "cancel_scheduled", text: "Cancel scheduled" })
  if (h.paused) return out // a paused brand does no work on purpose
  const quietSince = Math.max(h.lastApprovalAt ?? 0, h.autopilot ? h.lastPublishAt ?? 0 : 0)
  if (h.daysSinceSignup >= 14 && h.now - quietSince > 14 * DAY) out.push({ key: "no_approval", text: h.lastApprovalAt ? `No approval in ${Math.floor((h.now - h.lastApprovalAt) / DAY)} days` : "Never approved anything" })
  if (h.daysSinceSignup >= 7 && h.connections === 0) out.push({ key: "nothing_connected", text: `Nothing connected after ${Math.floor(h.daysSinceSignup)} days` })
  const streak = rejectedStreak(h.recentDecisions)
  if (streak >= 3) out.push({ key: "rejected_drafts", text: `${streak} drafts deleted in a row` })
  return out
}

// ── The stored state ─────────────────────────────────────────────────────────

export type RetentionState = {
  /** Every offer ever accepted (the 12-month rule reads this). */
  accepted?: Accepted[]
  /** Every reason given in the cancel flow, newest last (kept even when they stay). */
  reasons?: { reason: ReasonKey; note?: string | null; at: string; outcome?: "stayed" | "cancelled" | OfferKey | null }[]
  cancel?: Cancel | null
  pause?: Pause | null
  dunning?: Dunning | null
  churn?: Churn | null
  /** Card heads-up already sent for these cards (cardKey). */
  cardNotices?: string[]
  cardCheckedAt?: string | null
  annual?: { shownAt?: string | null; dismissedAt?: string | null; acceptedAt?: string | null }
}
