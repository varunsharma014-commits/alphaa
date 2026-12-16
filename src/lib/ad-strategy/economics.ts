// Ad economics and offer structure. Pure maths on numbers the OWNER gave (margin, customer value,
// close rate). Nothing here invents a number: a missing input returns null, never a guess.
export type Economics = { customerValue: number | null; marginPct: number | null; closeRatePct: number | null; monthsKept: number | null }

const pos = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0
const r2 = (n: number) => Math.round(n * 100) / 100

/** Revenue per ad dollar at which a sale pays for itself: 1 / margin. 40% margin = 2.5x. */
export function breakEvenRoas(marginPct: number | null): number | null {
  return pos(marginPct) && marginPct <= 100 ? r2(100 / marginPct) : null
}
/** Most the owner can pay for one customer and still break even on the first order: customer value x margin. */
export function targetCostPerCustomer(e: Economics): number | null {
  return pos(e.customerValue) && pos(e.marginPct) ? r2(e.customerValue * (e.marginPct / 100)) : null
}
/** Most a lead may cost: target cost per customer x the share of leads that become customers. */
export function targetCostPerLead(e: Economics): number | null {
  const c = targetCostPerCustomer(e)
  return c !== null && pos(e.closeRatePct) && e.closeRatePct <= 100 ? r2(c * (e.closeRatePct / 100)) : null
}
/** The value to report on a lead event: customer value x close rate (the expected value of one lead). */
export function leadEventValue(e: Pick<Economics, "customerValue" | "closeRatePct">): number | null {
  return pos(e.customerValue) && pos(e.closeRatePct) && e.closeRatePct <= 100 ? r2(e.customerValue * (e.closeRatePct / 100)) : null
}
/** Months of gross margin to win back what one customer cost. Null when margin or value is unknown. */
export function paybackMonths(costPerCustomer: number, monthlyRevenuePerCustomer: number | null, marginPct: number | null): number | null {
  if (!pos(costPerCustomer) || !pos(monthlyRevenuePerCustomer) || !pos(marginPct)) return null
  return r2(costPerCustomer / (monthlyRevenuePerCustomer * (marginPct / 100)))
}
/** Daily budget that gives the platform enough conversions to learn (about 50 a week for Meta). */
export function learningBudget(costPerResult: number | null, perWeek = 50): number | null {
  return pos(costPerResult) ? r2((costPerResult * perWeek) / 7) : null
}

// ── Offer ──────────────────────────────────────────────────────────────────
export type Offer = {
  what: string
  price?: string
  deadline?: string // a real date the owner gave
  guarantee?: string // the owner's own, never ours
  bonus?: string
  forWho: string
}
export type OfferCheck = { ok: boolean; missing: string[]; warnings: string[] }

const URGENCY = /\b(last chance|hurry|only \d+ left|today only|ends tonight|limited spots?)\b/i
/**
 * An offer is usable when it names what it is and who it is for. Price, deadline, guarantee and
 * bonus stay the owner's: we only warn about fake urgency (a deadline words with no date) and
 * never fill a blank in.
 */
export function checkOffer(o: Partial<Offer>, now = Date.now()): OfferCheck {
  const missing: string[] = []
  const warnings: string[] = []
  if (!o.what?.trim()) missing.push("what the offer is")
  if (!o.forWho?.trim()) missing.push("who it is for")
  const text = [o.what, o.bonus, o.guarantee, o.deadline].filter(Boolean).join(" ")
  if (URGENCY.test(text) && !o.deadline) warnings.push("The offer sounds urgent but has no real end date. Add the date or take the urgency out.")
  if (o.deadline) {
    const t = Date.parse(o.deadline)
    if (!Number.isFinite(t)) warnings.push("The deadline isn’t a date I can read.")
    else if (t < now) warnings.push("The deadline has passed.")
  }
  return { ok: missing.length === 0, missing, warnings }
}

/** One path per campaign: ad -> one landing page -> one action. Returns what breaks the rule. */
export function checkFunnel(f: { ads: { landingUrl: string; cta: string }[] }): string[] {
  const out: string[] = []
  const urls = new Set(f.ads.map((a) => { try { const u = new URL(a.landingUrl); return `${u.host}${u.pathname}` } catch { return a.landingUrl } }))
  if (urls.size > 1) out.push("The ads in one campaign point to different pages. One campaign, one landing page.")
  if (new Set(f.ads.map((a) => a.cta.trim().toLowerCase())).size > 1) out.push("The ads use different calls to action. Use one action per campaign.")
  return out
}
