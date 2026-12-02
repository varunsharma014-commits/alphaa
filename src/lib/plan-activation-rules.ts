// Pure rules for turning a Stripe Checkout session into an active plan (lib/plan-activation.ts
// does the Stripe + DB work). Used by the Stripe webhook AND by the return from checkout
// (/onboarding?paid=1&session_id=…), so a slow webhook never shows a paid customer the pay button.

export type SessionLike = {
  id: string
  mode?: string | null
  status?: string | null
  payment_status?: string | null
  customer?: string | { id: string } | null
  subscription?: string | { id: string } | null
  client_reference_id?: string | null
  amount_total?: number | null
  currency?: string | null
}

export const idOf = (v: string | { id: string } | null | undefined): string | null => (typeof v === "string" ? v : v?.id ?? null)

/**
 * Why this session does NOT prove that this account paid, or null when it does.
 * "pending" = it may still complete (keep waiting); anything else is final.
 */
export function sessionProblem(session: SessionLike | null | undefined, user: { id: string; stripeCustomerId: string | null }): null | "missing" | "not_subscription" | "wrong_account" | "pending" | "unpaid" {
  if (!session) return "missing"
  if (session.mode !== "subscription") return "not_subscription"
  // The session must belong to this account: its Stripe customer, and the brand that opened checkout.
  const customer = idOf(session.customer)
  if (!customer || !user.stripeCustomerId || customer !== user.stripeCustomerId) return "wrong_account"
  if (session.client_reference_id && session.client_reference_id !== user.id) return "wrong_account"
  if (session.status === "open") return "pending"
  if (session.status !== "complete") return "unpaid"
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return "pending"
  if (!idOf(session.subscription)) return "pending"
  return null
}

export type Purchase = {
  /** The Checkout session id: the purchase event's transaction id, fired once. */
  sessionId: string
  plan: string
  interval: "month" | "year"
  /** What was actually charged at checkout, in major units (a discount or local currency included). */
  value: number
  currency: string
}

/** Currencies Stripe counts in whole units (no cents). */
const ZERO_DECIMAL = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"])

export function purchaseOf(session: SessionLike, plan: string, interval: string | null | undefined, listPrice: number): Purchase {
  const currency = (session.currency || "usd").toLowerCase()
  const total = typeof session.amount_total === "number" ? session.amount_total : null
  const value = total === null ? listPrice : ZERO_DECIMAL.has(currency) ? total : Math.round(total) / 100
  return { sessionId: session.id, plan, interval: interval === "year" ? "year" : "month", value, currency: currency.toUpperCase() }
}

/** Stored JSON → a purchase, or null. */
export function cleanPurchase(v: unknown): Purchase | null {
  if (!v || typeof v !== "object") return null
  const o = v as Record<string, unknown>
  if (typeof o.sessionId !== "string" || !o.sessionId || typeof o.plan !== "string") return null
  if (typeof o.value !== "number" || !Number.isFinite(o.value) || o.value < 0) return null
  if (typeof o.currency !== "string" || !/^[A-Z]{3}$/.test(o.currency)) return null
  return { sessionId: o.sessionId, plan: o.plan, interval: o.interval === "year" ? "year" : "month", value: o.value, currency: o.currency }
}

// ── Who gets which account email ─────────────────────────────────────────────

type Acct = { subscriptionStatus: string; stripeSubscriptionId: string | null }
const paid = (u: Acct) => !!u.stripeSubscriptionId && ["active", "trialing"].includes(u.subscriptionStatus)

/**
 * Setup reminders ("connect your Google… my autopilot is paused") and the week-one recap are for
 * people I work for: a live plan, or a comped account. Never an account that has not paid.
 */
export function lifecycleEligible(u: Acct, comped: boolean): boolean {
  return paid(u) || comped
}

/**
 * Starter's ONE connect reminder (owner decision 2026-12-01): a gentle "connect Search Console"
 * email, once, 3 to 5 days after paying, only while Search Console isn't connected. Pro and up get
 * the Google listing reminders instead; Starter gets no other connect reminder.
 */
export const SEARCH_REMINDER_DAYS = { from: 3, until: 6 } as const
export function searchReminderDue(o: { pro: boolean; searchConnected: boolean; paidAt: Date; now?: number }): boolean {
  if (o.pro || o.searchConnected) return false
  const days = ((o.now ?? Date.now()) - o.paidAt.getTime()) / 86_400_000
  return days >= SEARCH_REMINDER_DAYS.from && days < SEARCH_REMINDER_DAYS.until
}

/** The "signed up, hasn't paid" emails: the opposite set (and never an existing customer's extra website). */
export function convertEligible(u: Acct & { email: string; clerkId?: string }, comped: boolean): boolean {
  return u.email.includes("@") && !paid(u) && !comped && !(u.clerkId ?? "").startsWith("site:")
}

/** The welcome email goes out when a plan turns on, once per account. Comped: only a new account. */
export function welcomeDue(o: { alreadySent: boolean; via: "stripe" | "shopify" | "wix" | "comped"; createdAt: Date; now?: Date }): boolean {
  if (o.alreadySent) return false
  if (o.via !== "comped") return true
  return (o.now ?? new Date()).getTime() - o.createdAt.getTime() < 7 * 24 * 60 * 60 * 1000
}
