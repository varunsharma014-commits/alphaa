// Daily / weekly / monthly run rules for paid ads, as pure decisions. The crons (ad-rules, ads-tune,
// ad-report) call these with rows they already read; nothing here spends or edits anything. Every
// result is a PROPOSAL: raising spend always needs the owner (never raised by me).
import { cutBy, wasteFindings, type Cut, type Row, type WasteFinding } from "@/lib/ad-report/cuts"
import { FREQUENCY_LIMIT } from "./audiences"

// ROAS marks from the playbook's THRESHOLDS table (kill under 1x, scale 2x or more; owner margin can move them).
export const ROAS_MARKS = { killRoas: 1, scaleRoas: 2 } as const
const THRESHOLDS = ROAS_MARKS

export type Action = { kind: "pause" | "scale" | "shift" | "refresh_creative" | "add_negative" | "fix" | "note"; target: string; why: string; pct?: number }

// ── Daily ────────────────────────────────────────────────────────────────
export type DailyInput = {
  adStatuses: { id: string; name: string; status: string; reason?: string }[] // Meta effective_status / Google approval_status
  links: { url: string; status: number | null }[]
  spendToday: number; dailyBudget: number
  commentsUnanswered?: number
}
export function dailyChecks(i: DailyInput): Action[] {
  const out: Action[] = []
  for (const a of i.adStatuses) if (/DISAPPROVED|WITH_ISSUES|REJECTED/i.test(a.status)) out.push({ kind: "fix", target: a.name, why: `Ad ${a.status.toLowerCase().replace(/_/g, " ")}${a.reason ? `: ${a.reason}` : ""}. Fix the text or the page, then resubmit.` })
  for (const l of i.links) if (l.status === null || l.status >= 400) out.push({ kind: "fix", target: l.url, why: `The ad’s link ${l.status === null ? "didn’t answer" : `returns ${l.status}`}. Pause the ad until the page works.` })
  if (i.dailyBudget > 0 && i.spendToday > i.dailyBudget * 2) out.push({ kind: "pause", target: "campaign", why: "Spent more than twice the daily budget today." })
  if ((i.commentsUnanswered ?? 0) > 0) out.push({ kind: "note", target: "comments", why: `${i.commentsUnanswered} ad comments wait for a reply. Hide spam, answer real questions.` })
  return out
}

// ── Weekly ───────────────────────────────────────────────────────────────
export type WeeklyInput = {
  rows: Row[]
  judgeSpend: number // spend before a creative may be judged (playbook testing plan)
  daysRunning: Record<string, number> // creative -> days live; never stop one before 7
  frequency?: Record<string, number> // audience -> frequency
  searchTerms?: { term: string; clicks: number; conversions: number; spend: number }[]
}
const MIN_DAYS = 7
export function weeklyReview(i: WeeklyInput): Action[] {
  const out: Action[] = []
  const waste = wasteFindings(i.rows, { judgeSpend: i.judgeSpend, killRoas: THRESHOLDS.killRoas })
  for (const w of waste) {
    if (w.kind === "overlap") { out.push({ kind: "fix", target: w.key, why: w.detail }); continue }
    const name = w.key.split(":").slice(1).join(":")
    if ((i.daysRunning[name] ?? MIN_DAYS) < MIN_DAYS) continue // give it a week
    out.push({ kind: w.kind === "bad_placement" ? "fix" : "pause", target: w.key, why: w.detail })
  }
  for (const c of cutBy(i.rows.filter((r) => r.creative), "creative")) {
    if (c.roas !== null && c.roas >= THRESHOLDS.scaleRoas && c.spend >= i.judgeSpend) out.push({ kind: "scale", target: `creative:${c.key}`, pct: 20, why: `Returns ${c.roas}x. Propose a 20% budget step; the owner approves.` })
  }
  for (const [aud, f] of Object.entries(i.frequency ?? {})) {
    const lim = /warm|hot|retarget/i.test(aud) ? FREQUENCY_LIMIT.warm : FREQUENCY_LIMIT.cold
    if (f > lim) out.push({ kind: "refresh_creative", target: `audience:${aud}`, why: `Frequency ${f} is above ${lim}. Add new creative or widen the audience.` })
  }
  for (const t of i.searchTerms ?? []) {
    if (t.conversions === 0 && t.spend >= i.judgeSpend / 2) out.push({ kind: "add_negative", target: t.term, why: `${t.spend} spent on “${t.term}” with no conversions.` })
    else if (t.conversions >= 2) out.push({ kind: "note", target: t.term, why: `“${t.term}” converted ${t.conversions} times. Add it as an exact-match keyword.` })
  }
  return out
}

// ── Monthly ──────────────────────────────────────────────────────────────
export type PlatformMonth = { platform: Row["platform"]; spend: number; revenue: number | null; conversions: number }
/**
 * Budget shift across platforms: move at most 20% of the weakest platform's budget to the strongest,
 * only when both have ROAS and the gap is at least 1.5x. Total spend stays the same.
 */
export function monthlyShift(p: PlatformMonth[]): Action[] {
  const withRoas = p.filter((x) => x.spend > 0 && x.revenue !== null).map((x) => ({ ...x, roas: (x.revenue as number) / x.spend })).sort((a, b) => b.roas - a.roas)
  if (withRoas.length < 2) return [{ kind: "note", target: "budget", why: "Not enough tracked revenue on two platforms to compare. Keep the split." }]
  const best = withRoas[0], worst = withRoas[withRoas.length - 1]
  if (best.roas < worst.roas * 1.5) return [{ kind: "note", target: "budget", why: "Platforms return within 1.5x of each other. Keep the split." }]
  const move = Math.round(worst.spend * 0.2 * 100) / 100
  return [{ kind: "shift", target: `${worst.platform} -> ${best.platform}`, pct: 20, why: `${best.platform} returns ${best.roas.toFixed(2)}x, ${worst.platform} ${worst.roas.toFixed(2)}x. Move ${move} of next month’s budget; total unchanged.` }]
}
/** Monthly refresh list: audiences older than 30 days to rebuild, one offer test to start. */
export function monthlyRefresh(o: { audiencesBuiltDaysAgo: Record<string, number>; lastOfferTestDaysAgo: number | null }): Action[] {
  const out: Action[] = Object.entries(o.audiencesBuiltDaysAgo).filter(([, d]) => d > 30).map(([a, d]) => ({ kind: "fix" as const, target: `audience:${a}`, why: `Built ${d} days ago. Rebuild so it matches who visited and bought lately.` }))
  if (o.lastOfferTestDaysAgo === null || o.lastOfferTestDaysAgo > 60) out.push({ kind: "note", target: "offer", why: "Test one new offer this month (change only the offer, keep the ad)." })
  return out
}

/** Write a judged ad's lesson back (winner or loser hook) so the next batch learns from it. */
export type Lesson = { hook: string; concept: string; verdict: "winner" | "loser"; roas: number | null; spend: number; at: string }
export function lessonFrom(c: Cut, meta: { hook: string; concept: string }, judgeSpend: number, now = new Date()): Lesson | null {
  if (c.spend < judgeSpend) return null
  const win = c.roas !== null ? c.roas >= THRESHOLDS.scaleRoas : c.conversions > 0
  const lose = c.roas !== null ? c.roas < THRESHOLDS.killRoas : c.conversions === 0
  if (!win && !lose) return null
  return { hook: meta.hook, concept: meta.concept, verdict: win ? "winner" : "loser", roas: c.roas, spend: c.spend, at: now.toISOString() }
}
export type { WasteFinding }
