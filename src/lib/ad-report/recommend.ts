// Recommendations for the owner from the numbers the ad report already read. Pure: rows in,
// proposals out. Nothing here changes an ad or a budget. Every item is a proposal the owner approves
// (a "scale" or "shift" is never applied automatically; lib/ad-rules/run.ts is the only thing that acts,
// and only on rules the owner wrote).
import { cutBy, wasteFindings, type Row } from "./cuts"
import { monthlyShift, ROAS_MARKS, weeklyReview, type Action } from "@/lib/ad-strategy/run-rules"
import { breakEvenRoas, targetCostPerLead, type Economics } from "@/lib/ad-strategy/economics"
import type { ReportRow } from "./summary"

export type Recommendation = Action & { platform: Row["platform"] | "all"; needsApproval: true }
type Ad = { platform: ReportRow["platform"]; campaign: string; label: string; spend: number; impressions: number; clicks: number; conversions: number }

const PLAT: Record<ReportRow["platform"], Row["platform"]> = { "Facebook & Instagram": "meta", Google: "google", LinkedIn: "linkedin" }
/** Spend before an ad may be judged when the owner has no cost-per-lead target: a plain floor, in the account currency. */
const DEFAULT_JUDGE_SPEND = 50
export const judgeSpendFor = (e: Partial<Economics> | undefined): number => {
  const cpl = e ? targetCostPerLead({ customerValue: e.customerValue ?? null, marginPct: e.marginPct ?? null, closeRatePct: e.closeRatePct ?? null, monthsKept: e.monthsKept ?? null }) : null
  return cpl && cpl > 0 ? Math.max(Math.round(cpl * 3), 10) : DEFAULT_JUDGE_SPEND
}

export function reportCuts(rows: ReportRow[], ads: Ad[]): Row[] {
  const camp: Row[] = rows.map((r) => ({ platform: PLAT[r.platform], campaign: r.name, spend: r.spend, impressions: r.impressions, clicks: r.clicks, conversions: r.conversions, revenue: r.revenue }))
  const creative: Row[] = ads.map((a) => ({ platform: PLAT[a.platform], campaign: a.campaign, creative: a.label, spend: a.spend, impressions: a.impressions, clicks: a.clicks, conversions: a.conversions, revenue: null }))
  return [...camp, ...creative]
}

/**
 * `days` = how long the report window is; a creative is only judged when the window is at least a week.
 * Rows in one currency only (the caller skips mixed currencies).
 */
export function recommend(o: { rows: ReportRow[]; ads: Ad[]; days: number; economics?: Partial<Economics> }): Recommendation[] {
  const paid = o.rows.filter((r) => r.spend > 0)
  if (!paid.length) return []
  const judgeSpend = judgeSpendFor(o.economics)
  const cuts = reportCuts(paid, o.ads)
  const days: Record<string, number> = {}
  for (const a of o.ads) days[a.label] = o.days
  const out: Recommendation[] = []
  // Weekly review only reads a window of a week or more: a shorter one is too thin to judge.
  if (o.days >= 7) {
    const campaignRows = cuts.filter((r) => !r.creative)
    const adRows = cuts.filter((r) => r.creative)
    const weekly = weeklyReview({ rows: [...campaignRows.map((r) => ({ ...r, creative: undefined })), ...adRows], judgeSpend, daysRunning: days })
    for (const a of weekly) out.push({ ...a, platform: "all", needsApproval: true })
  }
  // Whole campaigns: spent past the judge amount with nothing to show, or returning well. Proposals only.
  const be = breakEvenRoas(o.economics?.marginPct ?? null)
  for (const c of cutBy(cuts.filter((r) => !r.creative), "campaign")) {
    if (c.spend >= judgeSpend && c.conversions === 0 && !c.revenue) out.push({ kind: "pause", target: `campaign:${c.key}`, why: `${c.spend} spent on “${c.key}” with no results. Pause it or change the offer.`, platform: "all", needsApproval: true })
    else if (c.roas !== null && c.spend >= judgeSpend && c.roas >= Math.max(ROAS_MARKS.scaleRoas, be ?? 0)) out.push({ kind: "scale", target: `campaign:${c.key}`, pct: 20, why: `“${c.key}” returns ${c.roas}x${be ? `, above the ${be}x it needs to break even` : ""}. I would raise its budget by 20% if you approve. I won’t change it myself.`, platform: "all", needsApproval: true })
  }
  // Monthly: platform split, only from tracked revenue.
  const byPlat = cutBy(cuts.filter((r) => !r.creative), "platform").map((c) => ({ platform: c.key as Row["platform"], spend: c.spend, revenue: c.revenue, conversions: c.conversions }))
  if (byPlat.length >= 2 && o.days >= 28) for (const a of monthlyShift(byPlat)) if (a.kind === "shift") out.push({ ...a, platform: "all", needsApproval: true })
  return out
}
