// Pure parts of the monthly recap (no DB): the outcome rows, "what is next" and the composed recap.
// The DB part is lib/agent/recap.ts. Tests: npx tsx scripts/test-proof.ts
import { baseNote, hoursOf, lastMonth, metricLine, monthKey, monthName, recapText, type Baseline, type Hours, type Metric, type MetricLine, type Parts } from "./rules"

export type Recap = {
  /** "2026-11" */
  key: string
  /** "November" */
  month: string
  prevMonth: string
  subject: string
  summary: string
  /** Nothing went out and nothing moved: the short version. */
  quiet: boolean
  /** The outcome rows (only what was measured this month). */
  lines: MetricLine[]
  /** Something went down: the "next" list is headed "What I’m changing". */
  changing: boolean
  /** What I did, as counts, and about how many hours that is. */
  hours: Hours
  jobs: number
  /** What’s next: real scheduled and waiting items, and the next check. */
  next: string[]
  /** Milestones reached that month. */
  milestones: string[]
}

const share = (p: Parts["ai"]) => (p && p.v.asked > 0 ? (p.v.named / p.v.asked) * 100 : null)
const of = (p: Parts["ai"]) => (p ? `${p.v.named} of ${p.v.asked}` : null)

/** Pure: the recap's outcome rows from this month, the month before and the baseline. */
export function recapMetrics(o: { cur: Parts; prev: Parts | null; base: Baseline | null; replies: { now: number; prev: number | null }; posts: { now: number; prev: number | null } }): Metric[] {
  const { cur, prev, base } = o
  const b = base?.parts ?? null
  const note = (k: keyof Parts) => (base && b?.[k] ? baseNote(base.startedAt, b[k]!.at) : null)
  return [
    { key: "calls", label: "Calls from Google", now: cur.calls?.v ?? null, prev: prev?.calls?.v ?? null, base: b?.calls?.v ?? null, baseNote: note("calls") },
    { key: "leads", label: "Leads I counted", now: cur.leads?.v ?? null, prev: prev?.leads?.v ?? null, base: b?.leads?.v ?? null, baseNote: note("leads") },
    { key: "replies", label: "Review replies posted", now: o.replies.now, prev: o.replies.prev, base: null, noBase: true },
    { key: "posts", label: "Posts live", now: o.posts.now, prev: o.posts.prev, base: null, noBase: true },
    { key: "rating", label: "Google rating", decimals: 1, now: cur.rating?.v.avg ?? null, prev: prev?.rating?.v.avg ?? null, base: b?.rating?.v.avg ?? null, baseNote: note("rating") },
    { key: "reviews", label: "Google reviews", now: cur.rating ? cur.rating.v.count : null, prev: prev?.rating ? prev.rating.v.count : null, base: b?.rating ? b.rating.v.count : null, baseNote: note("rating") },
    { key: "ai", label: "AI answers that name you", now: share(cur.ai), prev: share(prev?.ai ?? null), base: share(b?.ai ?? null), baseNote: note("ai"), show: { now: of(cur.ai), prev: of(prev?.ai ?? null), base: of(b?.ai ?? null) } },
    { key: "page1", label: "Searches on page 1 of Google", now: cur.gsc?.v.page1 ?? null, prev: prev?.gsc?.v.page1 ?? null, base: b?.gsc?.v.page1 ?? null, baseNote: note("gsc") },
    { key: "clicks", label: "Clicks from Google", now: cur.gsc?.v.clicks ?? null, prev: prev?.gsc?.v.clicks ?? null, base: b?.gsc?.v.clicks ?? null, baseNote: note("gsc") },
  ]
}

/** Pure: "what is next" from real counts. */
export function nextLines(o: { scheduled: number; waiting: number; nextCheckDay: string | null }): string[] {
  const out: string[] = []
  if (o.scheduled > 0) out.push(`${o.scheduled} ${o.scheduled === 1 ? "post is" : "posts are"} scheduled to go out.`)
  if (o.waiting > 0) out.push(`${o.waiting} ${o.waiting === 1 ? "draft is" : "drafts are"} waiting for your OK. Approving ${o.waiting === 1 ? "it" : "them"} is the fastest way to move these numbers.`)
  if (!o.scheduled && !o.waiting) out.push("Nothing is scheduled yet. Ask me to run your marketing for the week and I’ll plan it.")
  if (o.nextCheckDay) out.push(`I ask the four AIs your customers’ questions again on ${o.nextCheckDay}.`)
  return out
}

/** Pure: a zero work count with nothing to compare against, or the same zero as last month
 *  ("Review replies posted 0, Same as October"), says nothing: leave it out (voice guide: no bare zeros). */
export const keepRecapLine = (l: Pick<MetricLine, "key" | "value" | "dir">) =>
  !(l.value === "0" && (l.dir == null || l.dir === "flat") && ["replies", "posts"].includes(l.key))

/** Pure: the recap from measured inputs (the DB part is buildRecap). */
export function composeRecap(o: { start: Date; metrics: Metric[]; counts: Parameters<typeof hoursOf>[0]; rate?: number; planPrice?: number | null; ageDays?: number | null; next: string[]; milestones?: string[] }): Recap {
  const month = monthName(o.start), prevMonth = monthName(lastMonth(o.start).start)
  const lines = o.metrics.map((m) => metricLine(m, prevMonth)).filter((l): l is MetricLine => !!l && keepRecapLine(l))
  const hours = hoursOf(o.counts, { period: `in ${month}`, rate: o.rate, planPrice: o.planPrice, ageDays: o.ageDays })
  const jobs = hours.jobs.reduce((t, j) => t + j.count, 0)
  const text = recapText({ month, lines, jobs })
  return { key: monthKey(o.start), month, prevMonth, subject: text.subject, summary: text.summary, quiet: text.quiet, lines, changing: text.down.length > 0, hours, jobs, next: o.next, milestones: o.milestones ?? [] }
}
