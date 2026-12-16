// Measurement cuts (by campaign, audience, creative, placement, device, day) and waste detection from
// rows the platforms already returned. Pure: pass rows in, get cuts and findings out. ROAS is first.
export type Row = {
  platform: "meta" | "google" | "linkedin"
  campaign: string
  audience?: string; creative?: string; placement?: string; device?: string; day?: string // YYYY-MM-DD
  spend: number; impressions: number; clicks: number; conversions: number; revenue: number | null
}
export type Dim = "campaign" | "audience" | "creative" | "placement" | "device" | "day" | "platform"
export type Cut = { key: string; spend: number; impressions: number; clicks: number; conversions: number; revenue: number | null; roas: number | null; ctr: number | null; cpc: number | null; cpa: number | null }

const r2 = (n: number) => Math.round(n * 100) / 100
export function cutBy(rows: Row[], dim: Dim): Cut[] {
  const m = new Map<string, { s: number; i: number; c: number; v: number; rev: number | null }>()
  for (const r of rows) {
    const k = String(r[dim] ?? "unknown")
    const a = m.get(k) ?? { s: 0, i: 0, c: 0, v: 0, rev: null }
    a.s += r.spend; a.i += r.impressions; a.c += r.clicks; a.v += r.conversions
    if (r.revenue !== null) a.rev = (a.rev ?? 0) + r.revenue
    m.set(k, a)
  }
  return [...m.entries()].map(([key, a]) => ({
    key, spend: r2(a.s), impressions: a.i, clicks: a.c, conversions: a.v, revenue: a.rev === null ? null : r2(a.rev),
    roas: a.rev !== null && a.s > 0 ? r2(a.rev / a.s) : null, ctr: a.i > 0 ? r2((a.c / a.i) * 100) : null, cpc: a.c > 0 ? r2(a.s / a.c) : null, cpa: a.v > 0 ? r2(a.s / a.v) : null,
  })).sort((x, y) => (y.roas ?? -1) - (x.roas ?? -1) || y.spend - x.spend)
}

export type WasteFinding = { kind: "no_conversions" | "bad_placement" | "overlap" | "low_roas"; key: string; spend: number; detail: string }
export type WasteOpts = { judgeSpend: number; killRoas?: number; overlapShare?: number }

/**
 * Waste: a creative / audience / placement that spent over `judgeSpend` with zero conversions, a
 * placement far worse than the account average, audiences that mostly overlap (shared_pct supplied
 * by the platform), and anything under the kill ROAS. Only spend ABOVE the judge amount is flagged.
 */
export function wasteFindings(rows: Row[], o: WasteOpts, overlaps: { a: string; b: string; sharedPct: number }[] = []): WasteFinding[] {
  const out: WasteFinding[] = []
  const total = rows.reduce((s, r) => s + r.spend, 0)
  const totalConv = rows.reduce((s, r) => s + r.conversions, 0)
  const avgCpa = totalConv > 0 ? total / totalConv : null
  for (const dim of ["creative", "audience", "placement"] as const) {
    for (const c of cutBy(rows.filter((r) => r[dim]), dim)) {
      if (c.spend >= o.judgeSpend && c.conversions === 0) out.push({ kind: dim === "placement" ? "bad_placement" : "no_conversions", key: `${dim}:${c.key}`, spend: c.spend, detail: `${c.spend} spent on ${dim} “${c.key}” with no conversions.` })
      else if (dim === "placement" && avgCpa && c.cpa && c.spend >= o.judgeSpend && c.cpa > avgCpa * 2) out.push({ kind: "bad_placement", key: `placement:${c.key}`, spend: c.spend, detail: `Placement “${c.key}” costs ${c.cpa} per result, over twice the average (${r2(avgCpa)}).` })
      else if (o.killRoas && c.roas !== null && c.spend >= o.judgeSpend && c.roas < o.killRoas) out.push({ kind: "low_roas", key: `${dim}:${c.key}`, spend: c.spend, detail: `${dim} “${c.key}” returns ${c.roas}x, under ${o.killRoas}x.` })
    }
  }
  for (const v of overlaps) if (v.sharedPct >= (o.overlapShare ?? 30)) out.push({ kind: "overlap", key: `${v.a} / ${v.b}`, spend: 0, detail: `“${v.a}” and “${v.b}” share ${v.sharedPct}% of their people, so you bid against yourself. Merge them or exclude one from the other.` })
  return out
}

// ── Incrementality ─────────────────────────────────────────────────────────
/** Pause test: compare conversions per day with ads on vs the same number of days with ads paused. */
export function pauseTestLift(on: { days: number; conversions: number }, off: { days: number; conversions: number }) {
  if (on.days < 7 || off.days < 7) return { verdict: "needs_more_days" as const, liftPct: null }
  const a = on.conversions / on.days, b = off.conversions / off.days
  if (a <= 0) return { verdict: "no_conversions" as const, liftPct: null }
  const lift = r2(((a - b) / a) * 100)
  return { verdict: lift >= 20 ? ("ads_drive_results" as const) : ("ads_may_be_wasted" as const), liftPct: lift }
}
/** Geo holdout design: hold back one comparable area; refuse when the areas differ by more than 30% in baseline. */
export function geoHoldoutPlan(areas: { name: string; baselineLeadsPerWeek: number }[]): { test: string; holdout: string; weeks: number } | { error: string } {
  if (areas.length < 2) return { error: "Need at least two similar areas." }
  const s = [...areas].sort((x, y) => y.baselineLeadsPerWeek - x.baselineLeadsPerWeek)
  for (let i = 0; i < s.length - 1; i++) {
    const hi = s[i].baselineLeadsPerWeek, lo = s[i + 1].baselineLeadsPerWeek
    if (hi > 0 && (hi - lo) / hi <= 0.3) return { test: s[i].name, holdout: s[i + 1].name, weeks: 4 }
  }
  return { error: "No two areas are close enough in size to compare." }
}
