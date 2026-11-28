// The plan someone picked, carried through every path to payment (pure + client-safe).
//
// A plan is chosen on /pricing, the homepage or /start ("pro_annual", "starter_monthly"…). It
// rides the URL (/signup?plan= → /onboarding?plan=&billing=) and is saved on the account
// (agent settings `intent`, lib/plan-intent-store.ts) so any later link restores it: a Stripe
// cancel, the abandoned-checkout email, the convert emails, a bare /onboarding. With no intent
// at all the plan is Pro monthly (the Recommended plan), never Starter by accident.
import { PLAN_PRICES } from "@/lib/constants"

export type SellPlan = "starter" | "pro" | "growth"
export const SELL_PLANS: SellPlan[] = ["starter", "pro", "growth"]

export type PlanChoice = { plan: SellPlan; annual: boolean }
/** Saved on the account (agent settings `intent`). `scan` = the /start or onboarding scan to finish setup from. */
export type PlanIntent = { plan?: SellPlan; annual?: boolean; scan?: string; at: string }

export const DEFAULT_CHOICE: PlanChoice = { plan: "pro", annual: false }

const SCAN_RE = /^[a-z0-9]{10,64}$/i
export const validScanId = (v: unknown): v is string => typeof v === "string" && SCAN_RE.test(v)

/** "pro_annual" / "growth_monthly" / "starter" → plan + period, or null. */
export function parsePlanKey(v: unknown): PlanChoice | null {
  if (typeof v !== "string") return null
  const m = /^(starter|pro|growth)(?:_(monthly|annual|yearly))?$/i.exec(v.trim())
  return m ? { plan: m[1].toLowerCase() as SellPlan, annual: /annual|yearly/i.test(m[2] ?? "") } : null
}

/** "pro_annual": the key /signup?plan= and the pricing page use. */
export const planKey = (c: PlanChoice) => `${c.plan}_${c.annual ? "annual" : "monthly"}`

/** What the URL says: ?plan= (either form) and ?billing=annual. Null when it names no plan. */
export function choiceFromParams(p: { plan?: string | null; billing?: string | null }): PlanChoice | null {
  const c = parsePlanKey(p.plan)
  if (!c) return null
  return { plan: c.plan, annual: c.annual || p.billing === "annual" }
}

/** Stored JSON → a clean intent, or null (never trust the shape: Clerk unsafe metadata is user-writable). */
export function cleanIntent(v: unknown): PlanIntent | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const plan = typeof o.plan === "string" && (SELL_PLANS as string[]).includes(o.plan) ? (o.plan as SellPlan) : undefined
  const scan = validScanId(o.scan) ? o.scan : undefined
  if (!plan && !scan) return null
  const at = typeof o.at === "string" && !Number.isNaN(Date.parse(o.at)) ? o.at : new Date(0).toISOString()
  return { ...(plan ? { plan, annual: o.annual === true } : {}), ...(scan ? { scan } : {}), at }
}

/** The plan to sell: the URL wins, then what the account saved, then Pro monthly. */
export function resolveChoice(fromUrl: PlanChoice | null, stored: PlanIntent | null | undefined): PlanChoice {
  if (fromUrl) return fromUrl
  if (stored?.plan) return { plan: stored.plan, annual: stored.annual === true }
  return DEFAULT_CHOICE
}

/** What to save after this visit: a new choice replaces the plan, a new scan replaces the scan; null = nothing changed. */
export function mergeIntent(stored: PlanIntent | null | undefined, patch: { choice?: PlanChoice | null; scan?: string | null }, now = new Date()): PlanIntent | null {
  const plan = patch.choice?.plan ?? stored?.plan
  const annual = patch.choice ? patch.choice.annual : stored?.annual === true
  const scan = validScanId(patch.scan) ? patch.scan : stored?.scan
  if (!plan && !scan) return null
  const same = plan === stored?.plan && (!plan || annual === (stored?.annual === true)) && scan === stored?.scan
  if (same && stored) return null
  return { ...(plan ? { plan, annual } : {}), ...(scan ? { scan } : {}), at: now.toISOString() }
}

function query(parts: Record<string, string | undefined>, extra?: string): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(parts)) if (v) q.set(k, v)
  const s = [q.toString(), extra?.replace(/^[?&]+/, "")].filter(Boolean).join("&")
  return s ? `?${s}` : ""
}

/**
 * /onboarding with the plan in the URL. `scan` finishes setup from that scan AND opens checkout
 * by itself (autoCheckout), so only pass it on the way in from signup, never on a cancel or in an email.
 */
export function onboardingPath(c: PlanChoice, o: { scan?: string | null; canceled?: boolean; extra?: string } = {}): string {
  return `/onboarding${query({ plan: c.plan, billing: c.annual ? "annual" : undefined, scan: validScanId(o.scan) ? o.scan : undefined, canceled: o.canceled ? "1" : undefined }, o.extra)}`
}

/** /signup with the plan (and the scan to carry over). */
export function signupPath(c: PlanChoice, o: { scan?: string | null; extra?: string } = {}): string {
  return `/signup${query({ plan: planKey(c), scan: validScanId(o.scan) ? o.scan : undefined }, o.extra)}`
}

/** List price in USD for one billing period (a month, or the year when billed yearly). */
export function listPrice(c: PlanChoice): number {
  return c.annual ? PLAN_PRICES[c.plan].annualTotal : PLAN_PRICES[c.plan].monthly
}

export const PLAN_LABEL: Record<SellPlan, string> = { starter: "Starter", pro: "Pro", growth: "Growth" }

/**
 * Growth while it is an early-access waitlist: nobody can check out, so the plan sold is Pro
 * (same period) and the page says so. `waitlist` = they asked for Growth.
 */
export function sellable(c: PlanChoice, growthOnSale: boolean): { choice: PlanChoice; waitlist: boolean } {
  if (c.plan === "growth" && !growthOnSale) return { choice: { plan: "pro", annual: c.annual }, waitlist: true }
  return { choice: c, waitlist: false }
}
