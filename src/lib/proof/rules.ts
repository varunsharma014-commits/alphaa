// Proof of value: the pure rules (no DB, client-safe). Everything the owner reads as "before → now",
// "about N hours of work", a milestone or the guarantee verdict is decided here from numbers that
// were measured. Nothing is estimated except the hours line, whose minutes per job are the
// documented constants below. Tests: npx tsx scripts/test-proof.ts

export const ENGINES = ["chatgpt", "gemini", "claude", "perplexity"] as const
export type Engine = (typeof ENGINES)[number]
export const ENGINE_LABEL: Record<Engine, string> = { chatgpt: "ChatGPT", gemini: "Gemini", claude: "Claude", perplexity: "Perplexity" }

const DAY = 86_400_000
const int = (x: number) => Math.round(x).toLocaleString("en-US")
const plural = (n: number, one: string, many: string) => `${int(n)} ${n === 1 ? one : many}`
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

// ── The baseline ─────────────────────────────────────────────────────────────

/** AI answers that named the business, out of the answers that came back. */
export type Tally = { named: number; asked: number }
export type AiPart = Tally & { engines: Partial<Record<Engine, Tally>>; from: "questions" | "audit" }
export type RatingPart = { avg: number | null; count: number }
export type GscPart = { clicks: number; impressions: number; position: number | null; page1: number }
export type SitePart = { pass: number; total: number }

/** One measured value and the day it was measured. null = never measured. */
export type Part<T> = { v: T; at: string } | null

export type Parts = {
  /** Weekly question scan (preferred) or the 4-AI visibility check. */
  ai: Part<AiPart>
  /** Google reviews synced from the listing: average and count. */
  rating: Part<RatingPart>
  /** Calls from the Google listing over 30 days. */
  calls: Part<number>
  /** Calls, forms and bookings counted on the website plus ad form leads, over 30 days. */
  leads: Part<number>
  /** Website visits (Google Analytics sessions, 28 days). */
  visits: Part<number>
  /** Search Console, 28 days: clicks, impressions, average position, searches on page 1. */
  gsc: Part<GscPart>
  /** Posts I published (Google updates, social posts, website posts), total so far. */
  posts: Part<number>
  /** The "read your site the way AI does" check: items passing. */
  site: Part<SitePart>
}
export const PART_KEYS = ["ai", "rating", "calls", "leads", "visits", "gsc", "posts", "site"] as const
export type PartKey = (typeof PART_KEYS)[number]

export type Baseline = {
  v: 1
  /** When the plan turned on (the day the work started). */
  startedAt: string
  /** "activation" = stored when the plan turned on; "backfill" = rebuilt from the earliest data. */
  source: "activation" | "backfill"
  takenAt: string
  /** Last time I tried to fill parts that had no measurement yet. */
  filledAt?: string
  parts: Parts
}

/** Measured in the first two weeks = "Day 1". Later = named with its own date. */
export const DAY_ONE_WINDOW_DAYS = 14
/** The "Since you joined" strip shows once the account is this old. */
export const SINCE_MIN_DAYS = 14

export function emptyParts(): Parts {
  return { ai: null, rating: null, calls: null, leads: null, visits: null, gsc: null, posts: null, site: null }
}

/** Fill only the parts that are still missing; a measured part is never overwritten. */
export function mergeParts(have: Parts, found: Partial<Parts>): { parts: Parts; filled: PartKey[] } {
  const parts = { ...have }
  const filled: PartKey[] = []
  for (const k of PART_KEYS) {
    if (parts[k] == null && found[k] != null) {
      ;(parts as Record<PartKey, unknown>)[k] = found[k]
      filled.push(k)
    }
  }
  return { parts, filled }
}

export const NOT_MEASURED = "Not measured at the start"

/** "Day 1", or "First measured Oct 12" when the first measurement came later. */
export function baseNote(startedAt: string, at: string | null | undefined): string {
  if (!at) return NOT_MEASURED
  const late = Date.parse(at) - Date.parse(startedAt) > DAY_ONE_WINDOW_DAYS * DAY
  return late ? `First measured ${shortDate(at)}` : "Day 1"
}

export type SinceRow = {
  key: string
  label: string
  /** The value at the start, as text. null = not measured at the start. */
  before: string | null
  /** "Day 1" | "First measured Oct 12" | "Not measured at the start". */
  beforeNote: string
  /** The value now, as text. null = not measured now. */
  now: string | null
  /** Direction of the change in the owner's favour: up = better. null = can't compare. */
  change: "better" | "worse" | "same" | null
}

// ── Google's own rating ────────────────────────────────────────────────────────────────────────

/** The listing's own numbers, as Google reports them. null = Google sent no value. */
export type ListingRating = {
  /** Google's average over ALL the listing's reviews (not only the page I read). */
  averageRating: number | null
  /** Google's count of ALL the listing's reviews. A listing with none is a real 0. */
  totalReviewCount: number | null
}

/** What Google's reviews.list answer says about the whole listing. */
export function listingRatingOf(res: { averageRating?: unknown; totalReviewCount?: unknown; reviews?: unknown[] } | null | undefined): ListingRating {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null)
  const avg = num(res?.averageRating)
  const total = num(res?.totalReviewCount)
  const seen = res?.reviews?.length ?? 0
  // An answer with no reviews and no totals is a listing with no reviews yet: a real 0.
  const count = total != null && total >= 0 ? Math.round(total) : res && seen === 0 ? 0 : null
  return { averageRating: avg != null && avg >= 1 && avg <= 5 && count !== 0 ? avg : null, totalReviewCount: count }
}

export type RatingInput = {
  /** Google's own numbers from the last sync (Integration.gmbRating / gmbReviewCount). null = never read. */
  google: { avg: number | null; count: number; at: string } | null
  /** The reviews I hold (each sync reads Google's newest 50 and keeps them). */
  synced: { count: number; sum: number; oldest: string | null }
  /** Of those, the ones published after the moment asked about. */
  after: { count: number; sum: number }
  /** True when my very first read came back full: older reviews exist that I never saw. */
  firstReadFull: boolean
}

/**
 * The listing's rating and review count as of `at`.
 *  - Google's own average and total whenever I have them. For a past date (the start, a month end)
 *    I take Google's totals and remove the reviews published since; that is exact as long as I hold
 *    every review since that date (my oldest one is older than it, or I hold them all).
 *  - Before the first sync that stored Google's numbers: my own reviews, unless the first read was
 *    a full page (then the real numbers are unknown).
 * null = Google returned nothing I can stand behind: "Not measured", never a guess.
 */
export function ratingAsOf(i: RatingInput, at: Date): RatingPart | null {
  const g = i.google
  if (g) {
    if (i.after.count === 0) return { avg: g.count > 0 ? g.avg : null, count: g.count }
    const holdAll = i.synced.count >= g.count
    const covered = holdAll || (i.synced.oldest != null && Date.parse(i.synced.oldest) <= at.getTime())
    if (!covered) return null
    const count = g.count - i.after.count
    if (count < 0) return null
    if (count === 0 || g.avg == null) return { avg: null, count }
    const avg = (g.avg * g.count - i.after.sum) / count
    return { avg: Math.min(5, Math.max(1, avg)), count }
  }
  if (!i.synced.count || i.firstReadFull) return null
  const count = i.synced.count - i.after.count
  return { avg: count > 0 ? (i.synced.sum - i.after.sum) / count : null, count }
}

const share = (t: Tally) => (t.asked > 0 ? t.named / t.asked : 0)
const cmp = (now: number, before: number, lowerIsBetter = false): SinceRow["change"] => (now === before ? "same" : now > before !== lowerIsBetter ? "better" : "worse")
const ofText = (t: Tally) => `${int(t.named)} of ${int(t.asked)}`
const ratingText = (r: RatingPart) => (r.avg == null ? null : `${r.avg.toFixed(1)} ★`)

/**
 * The pure diff behind `sinceJoined()`: one row per thing I can measure, each with the value at the
 * start (or the honest "Not measured at the start") and the value now. No row is ever invented:
 * a part missing on both sides gives no row.
 */
export function diffSince(base: Baseline, now: Parts): SinceRow[] {
  const rows: SinceRow[] = []
  const b = base.parts
  const note = (p: Part<unknown>) => baseNote(base.startedAt, p?.at)
  const add = (key: string, label: string, before: string | null, n: string | null, change: SinceRow["change"], p: Part<unknown>) => {
    if (before == null && n == null) return
    rows.push({ key, label, before, beforeNote: before == null ? NOT_MEASURED : note(p), now: n, change: before == null || n == null ? null : change })
  }

  add("ai", "AI answers that name you", b.ai ? ofText(b.ai.v) : null, now.ai ? ofText(now.ai.v) : null, b.ai && now.ai ? cmp(share(now.ai.v), share(b.ai.v)) : null, b.ai)
  add("calls", "Calls from Google · 30 days", b.calls ? int(b.calls.v) : null, now.calls ? int(now.calls.v) : null, b.calls && now.calls ? cmp(now.calls.v, b.calls.v) : null, b.calls)
  add("leads", "Leads I counted · 30 days", b.leads ? int(b.leads.v) : null, now.leads ? int(now.leads.v) : null, b.leads && now.leads ? cmp(now.leads.v, b.leads.v) : null, b.leads)
  {
    const bt = b.rating ? ratingText(b.rating.v) : null, nt = now.rating ? ratingText(now.rating.v) : null
    add("rating", "Google rating", bt, nt, bt && nt ? cmp(Number(now.rating!.v.avg!.toFixed(1)), Number(b.rating!.v.avg!.toFixed(1))) : null, b.rating)
    add("reviews", "Google reviews", b.rating ? int(b.rating.v.count) : null, now.rating ? int(now.rating.v.count) : null, b.rating && now.rating ? cmp(now.rating.v.count, b.rating.v.count) : null, b.rating)
  }
  add("clicks", "Clicks from Google · 28 days", b.gsc ? int(b.gsc.v.clicks) : null, now.gsc ? int(now.gsc.v.clicks) : null, b.gsc && now.gsc ? cmp(now.gsc.v.clicks, b.gsc.v.clicks) : null, b.gsc)
  add("page1", "Searches where you are on page 1", b.gsc ? int(b.gsc.v.page1) : null, now.gsc ? int(now.gsc.v.page1) : null, b.gsc && now.gsc ? cmp(now.gsc.v.page1, b.gsc.v.page1) : null, b.gsc)
  add("visits", "Website visits · 28 days", b.visits ? int(b.visits.v) : null, now.visits ? int(now.visits.v) : null, b.visits && now.visits ? cmp(now.visits.v, b.visits.v) : null, b.visits)
  add("posts", "Posts I published", b.posts ? int(b.posts.v) : null, now.posts ? int(now.posts.v) : null, b.posts && now.posts ? cmp(now.posts.v, b.posts.v) : null, b.posts)
  add("site", "Website checks passing", b.site ? `${b.site.v.pass} of ${b.site.v.total}` : null, now.site ? `${now.site.v.pass} of ${now.site.v.total}` : null, b.site && now.site ? cmp(now.site.v.pass, b.site.v.pass) : null, b.site)
  return rows
}

/** Per-AI before → now, for the day-90 report. Only AIs measured on at least one side. */
export function diffEngines(base: Baseline, now: Parts): { engine: Engine; name: string; before: string | null; now: string | null }[] {
  return ENGINES.map((e) => {
    const b = base.parts.ai?.v.engines[e], n = now.ai?.v.engines[e]
    return { engine: e, name: ENGINE_LABEL[e], before: b && b.asked > 0 ? ofText(b) : null, now: n && n.asked > 0 ? ofText(n) : null }
  }).filter((r) => r.before != null || r.now != null)
}

/**
 * The compact strip (Briefing, Reports): up to `max` rows that have a real number on BOTH sides,
 * rows that moved first, in a fixed order of what an owner cares about. Fewer than 2 = no strip.
 */
export function pickStrip(rows: SinceRow[], max = 4): SinceRow[] {
  const order = ["ai", "calls", "leads", "reviews", "rating", "clicks", "page1", "visits", "posts", "site"]
  const both = rows.filter((r) => r.before != null && r.now != null).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  const moved = both.filter((r) => r.change !== "same"), flat = both.filter((r) => r.change === "same")
  const out = [...moved, ...flat].slice(0, max).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  return out.length >= 2 ? out : []
}

export const ageDays = (startedAt: string, now = Date.now()) => Math.floor((now - Date.parse(startedAt)) / DAY)

// ── The honest hours line ────────────────────────────────────────────────────

/**
 * Minutes a careful person would need for each job I do. Deliberately on the LOW side of what a
 * freelancer or an in-house marketer takes, so the total is never an oversell:
 *   blog 90      research + write + format one 700-1,800 word post (agencies quote 3-4 hours)
 *   social 20    write one post and make its picture
 *   review 5     read a review and write a reply
 *   google 15    write and post one Google listing update
 *   fix 30       one website fix (schema, llms.txt, robots, sitemap, titles, a page refresh)
 *   ai_check 45  ask the four AIs every tracked question once and read the answers (one per week)
 *   report 30    put the week's numbers into a report
 *   email 45     write one customer email
 * Counted from the ledger (real rows only). Never turned into a revenue claim.
 */
export const JOB_MINUTES = { blog: 90, social: 20, review: 5, google: 15, fix: 30, ai_check: 45, report: 30, email: 45 } as const
export type JobKey = keyof typeof JOB_MINUTES
export type JobCounts = Partial<Record<JobKey, number>>
export const JOB_LABEL: Record<JobKey, [one: string, many: string]> = {
  blog: ["blog post written", "blog posts written"],
  social: ["social post written", "social posts written"],
  review: ["review reply written", "review replies written"],
  google: ["Google post written", "Google posts written"],
  fix: ["website fix", "website fixes"],
  ai_check: ["weekly AI check", "weekly AI checks"],
  report: ["Monday report", "Monday reports"],
  email: ["customer email written", "customer emails written"],
}
/** The stated assumption for "at $X an hour". The owner can change it (settings `proof.hourlyRate`). */
export const DEFAULT_HOURLY_RATE = 40
export const RATE_MIN = 10, RATE_MAX = 500

export type Hours = {
  minutes: number
  /** Rounded DOWN to the half hour. */
  hours: number
  /** "About 14 hours of work this month", or null when under 3 hours (HOURS_FLOOR). */
  line: string | null
  /** "At $40 an hour that’s about $560." Only when it is at least the plan price on a 45+ day account (gateHours); else null. */
  valueLine: string | null
  rate: number
  jobs: { key: JobKey; count: number; label: string; minutes: number }[]
}

export function cleanRate(rate: unknown): number {
  const r = typeof rate === "number" && Number.isFinite(rate) ? Math.round(rate) : DEFAULT_HOURLY_RATE
  return Math.min(RATE_MAX, Math.max(RATE_MIN, r))
}

/** Under this many hours there is no hours line at all: a tiny number reads as "not much happened". */
export const HOURS_FLOOR = 3
/** The dollar line waits until the account is this old: a first month is setup, not a full month of work. */
export const VALUE_MIN_AGE_DAYS = 45
/**
 * What decides whether the dollar line may show (owner decision 2026-12-01): only when the account
 * is 45+ days old AND the figure is at least the customer's own monthly plan price. A figure under
 * the plan price makes the plan look overpriced, so it is never shown. Unknown price or age = hours only.
 */
export type HoursCtx = { planPrice?: number | null; ageDays?: number | null }

/** Apply the floor and the dollar rule to an Hours (also to a stored one, e.g. an older recap row). */
export function gateHours(h: Hours, ctx: HoursCtx = {}): Hours {
  if (!h.line || h.hours < HOURS_FLOOR) return { ...h, line: null, valueLine: null }
  const dollars = Math.floor((h.hours * h.rate) / 10) * 10
  const ok = typeof ctx.planPrice === "number" && ctx.planPrice > 0 && typeof ctx.ageDays === "number" && ctx.ageDays >= VALUE_MIN_AGE_DAYS && dollars >= ctx.planPrice
  return { ...h, valueLine: ok ? `At $${int(h.rate)} an hour that’s about $${int(dollars)}.` : null }
}

export function hoursOf(counts: JobCounts, opts: { period?: string; rate?: number } & HoursCtx = {}): Hours {
  const rate = cleanRate(opts.rate)
  const jobs = (Object.keys(JOB_MINUTES) as JobKey[])
    .map((key) => ({ key, count: Math.max(0, Math.floor(counts[key] ?? 0)) }))
    .filter((j) => j.count > 0)
    .map((j) => ({ ...j, label: plural(j.count, JOB_LABEL[j.key][0], JOB_LABEL[j.key][1]), minutes: j.count * JOB_MINUTES[j.key] }))
  const minutes = jobs.reduce((t, j) => t + j.minutes, 0)
  const hours = Math.floor(minutes / 30) / 2
  const period = opts.period ?? "this month"
  const line = hours < HOURS_FLOOR ? null : `About ${hours % 1 ? hours.toFixed(1) : int(hours)} hours of work ${period}`
  return gateHours({ minutes, hours, line, valueLine: null, rate, jobs }, opts)
}

// ── The monthly recap ────────────────────────────────────────────────────────

export type Metric = {
  key: string
  label: string
  /** This month. null = not measured. */
  now: number | null
  /** The month before. null = not measured then. */
  prev: number | null
  /** At the start (the baseline). null = not measured at the start. */
  base: number | null
  /** "Day 1" / "First measured Oct 12". */
  baseNote?: string | null
  /** Text for the three values when a plain number is not enough ("11 of 40", "4.6 ★"). */
  show?: { now?: string | null; prev?: string | null; base?: string | null }
  decimals?: number
  /** Leave the day-1 comparison out (e.g. posts: day 1 is always zero). */
  noBase?: boolean
}

export type MetricLine = {
  key: string
  label: string
  value: string
  /** "Up 3 from October" | "Down 2 from October" | "Same as October" | "October: 8 of 40" | null. */
  vsPrev: string | null
  /** "Up 9 since day 1" | "Day 1: 0 of 40" | "Not measured at the start". */
  vsBase: string | null
  dir: "up" | "down" | "flat" | null
}

const fmt = (x: number, d = 0) => (d ? x.toFixed(d) : int(x))
const gap = (a: number, b: number, d = 0) => fmt(Math.abs(a - b), d)

/** One recap row in plain words. Honest when flat or down; never a number that was not measured. */
export function metricLine(m: Metric, prevMonth: string): MetricLine | null {
  if (m.now == null) return null
  const d = m.decimals ?? 0
  const round = (x: number) => Number(x.toFixed(d))
  const now = round(m.now)
  const value = m.show?.now ?? fmt(now, d)
  let vsPrev: string | null = null, dir: MetricLine["dir"] = null
  if (m.prev != null) {
    const prev = round(m.prev)
    dir = now > prev ? "up" : now < prev ? "down" : "flat"
    vsPrev = m.show?.prev != null ? `${prevMonth}: ${m.show.prev}` : dir === "flat" ? `Same as ${prevMonth}` : `${dir === "up" ? "Up" : "Down"} ${gap(now, prev, d)} from ${prevMonth}`
  }
  let vsBase: string | null = null
  if (!m.noBase) {
    if (m.base == null) vsBase = NOT_MEASURED
    else {
      const base = round(m.base)
      const when = m.baseNote && m.baseNote !== "Day 1" ? m.baseNote.replace(/^First measured /, "").trim() : null
      const since = when ? `since ${when}` : "since day 1"
      vsBase = m.show?.base != null ? `${when ? `On ${when}` : "Day 1"}: ${m.show.base}` : now === base ? `Same as ${when ? when : "day 1"}` : `${now > base ? "Up" : "Down"} ${gap(now, base, d)} ${since}`
    }
  }
  return { key: m.key, label: m.label, value, vsPrev, vsBase, dir }
}

export type RecapText = {
  /** The email subject and the card title. */
  subject: string
  /** One sentence under it. */
  summary: string
  /** Nothing went out and nothing moved: the short version. */
  quiet: boolean
  /** Rows that went down, in words, e.g. "calls from Google are down 2". */
  down: string[]
}

/**
 * The outcome-first headline. Leads with results (calls, leads, AI answers, posts live), never with
 * "jobs done". A quiet month says so. A month that went down says so and points at what changes.
 */
export function recapText(o: { month: string; lines: MetricLine[]; jobs: number }): RecapText {
  const by = (k: string) => o.lines.find((l) => l.key === k)
  const num = (k: string) => Number((by(k)?.value ?? "0").replace(/[^0-9.]/g, "")) || 0
  const bits: string[] = []
  const calls = by("calls") ? num("calls") : null, leads = by("leads") ? num("leads") : null
  if ((calls ?? 0) + (leads ?? 0) > 0) bits.push(calls != null && leads != null ? `${int((calls ?? 0) + (leads ?? 0))} calls and leads` : calls != null ? plural(calls, "call", "calls") : plural(leads!, "lead", "leads"))
  if (by("ai") && !/^0 of/.test(by("ai")!.value)) bits.push(`named in ${by("ai")!.value} AI answers`)
  if (by("posts") && num("posts") > 0) bits.push(`${plural(num("posts"), "post", "posts")} live`)
  if (by("replies") && num("replies") > 0 && bits.length < 2) bits.push(`${plural(num("replies"), "review reply", "review replies")}`)
  const moved = o.lines.some((l) => l.dir === "up" || l.dir === "down")
  const quiet = o.jobs === 0 && bits.length === 0 && !moved
  const down = o.lines.filter((l) => l.dir === "down").map((l) => `${l.label}: ${l.value}, ${l.vsPrev!.replace(/^Down /, "down ")}`)
  const subject = quiet ? `Your ${o.month}: a quiet month, and what I do next` : bits.length ? `Your ${o.month}: ${bits.slice(0, 2).join(", ")}` : `Your ${o.month} with Agent Winnie`
  const summary = quiet
    ? "Nothing new went out and nothing I measure moved. I kept checking the four AIs and your site. Here’s what I do next."
    : down.length
      ? `${down.slice(0, 2).join(". ")}. Here’s what I’m changing.`
      : bits.length ? `${cap(bits.join(", "))}.` : "Here’s where things stand."
  return { subject, summary, quiet, down }
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The calendar month before `now` (UTC). */
export function lastMonth(now = new Date()): { start: Date; end: Date } {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 1, 1))
  return { start, end }
}
export const monthKey = (d: Date) => d.toISOString().slice(0, 7)
export const monthName = (d: Date) => d.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" })

/**
 * When the recap cron should be hit: the 1st from 18:00 UTC, then every hour through the 3rd.
 * A deploy in the 18:00 hour used to mean no recap that month; the route sends once per brand per
 * month (emailKey), so hourly re-hits only finish what a deploy or the email cap held back.
 */
export function recapDue(now: Date): boolean {
  const d = now.getUTCDate(), h = now.getUTCHours()
  return (d === 1 && h >= 18) || d === 2 || d === 3
}

// ── Milestones ───────────────────────────────────────────────────────────────

export type MilestoneKind = "first_lead" | "all_four" | "rating_up" | "replies" | "posts" | "reach" | "rival_dropped" | "page_one" | "months"
export type Milestone = {
  /** Unique per brand: recorded once. */
  key: string
  kind: MilestoneKind
  /** Public share card headline: only the business's own data, never a competitor's name. */
  title: string
  /** Shown to the owner only (Briefing card, email line). May name a competitor. */
  description: string
}
export type MilestoneState = {
  business: string
  startedAt: string
  now: number
  /** Leads ever counted (website beacons + ad form leads). */
  leads: number
  /** AIs that named the business in the newest check (only AIs that answered). */
  namedBy: Engine[]
  /** Review replies posted to Google. */
  replies: number
  /** Posts published. */
  posts: number
  /** Rating at the start and now (one decimal each). null = not measurable on both sides. */
  rating: { base: number; now: number; count: number } | null
  /** A post whose reach is far above the brand's usual (median of its other posts). */
  reach: { postId: string; reach: number; usual: number; others: number } | null
  /** A competitor named in the previous weekly scan for a question and gone from the newest one. */
  rival: { name: string; engine: Engine; question: string; scanAt: string } | null
  /** A search now on page 1; `hadAtStart` = already on page 1 for something when the work began. */
  pageOne: { query: string; position: number; hadAtStart: boolean | null } | null
}
/** What is already recorded: the milestone key and when. */
export type Had = { key: string; at: number }

export const REPLY_STEPS = [10, 50, 100] as const
export const POST_STEPS = [10, 25, 50] as const
export const MONTH_STEPS = [1, 3, 6, 12] as const
/** A post counts as "3x the usual reach" at this multiple, with at least this many other posts measured. */
export const REACH_MULTIPLE = 3, REACH_MIN_OTHERS = 4, REACH_MIN = 100
/** Repeatable milestones (reach, a competitor dropping out) fire at most once per this many days. */
export const REPEAT_COOLDOWN_DAYS = 30
/** An anniversary is celebrated only within this many days of the date (never months late). */
export const ANNIVERSARY_GRACE_DAYS = 10

export function addMonths(iso: string, n: number): number {
  const d = new Date(iso)
  const day = d.getUTCDate()
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1, d.getUTCHours(), d.getUTCMinutes()))
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  t.setUTCDate(Math.min(day, last))
  return t.getTime()
}

/**
 * Which milestones are due now and not yet recorded. In a ladder (10 / 50 / 100 replies) only the
 * HIGHEST step reached is returned, and lower steps are skipped for good, so a long-time customer
 * never gets a burst of old milestones.
 */
export function milestonesDue(s: MilestoneState, had: Had[]): Milestone[] {
  const have = new Set(had.map((h) => h.key))
  const lastOf = (prefix: string) => Math.max(0, ...had.filter((h) => h.key.startsWith(prefix)).map((h) => h.at))
  const cool = (prefix: string) => s.now - lastOf(prefix) >= REPEAT_COOLDOWN_DAYS * DAY
  const out: Milestone[] = []
  const biz = s.business
  const ladder = (prefix: string, steps: readonly number[], value: number, make: (step: number) => Omit<Milestone, "key">) => {
    const reached = steps.filter((x) => value >= x)
    const top = reached[reached.length - 1]
    if (top == null) return
    // Any step at or above `top` already recorded = nothing to say.
    if (steps.some((x) => x >= top && have.has(`${prefix}:${x}`))) return
    out.push({ key: `${prefix}:${top}`, ...make(top) })
  }

  if (s.leads >= 1 && !have.has("first_lead")) out.push({ key: "first_lead", kind: "first_lead", title: "First lead tracked", description: "The first call, form or booking I could count for you came in." })

  if (ENGINES.every((e) => s.namedBy.includes(e)) && !have.has("all_four")) out.push({ key: "all_four", kind: "all_four", title: `All four AIs now name ${biz}`, description: "ChatGPT, Gemini, Claude and Perplexity all named you in my latest check." })

  if (s.rating && s.rating.now > s.rating.base) {
    const to = s.rating.now.toFixed(1)
    const best = Math.max(0, ...had.filter((h) => h.key.startsWith("rating_up:")).map((h) => Number(h.key.split(":")[1]) || 0))
    if (s.rating.now > best) out.push({ key: `rating_up:${to}`, kind: "rating_up", title: `Google rating up to ${to}`, description: `It was ${s.rating.base.toFixed(1)} when I started. It’s ${to} now, across ${plural(s.rating.count, "review", "reviews")}.` })
  }

  ladder("replies", REPLY_STEPS, s.replies, (n) => ({ kind: "replies", title: `${n} review replies posted`, description: `I’ve now posted ${int(s.replies)} replies to your Google reviews.` }))
  ladder("posts", POST_STEPS, s.posts, (n) => ({ kind: "posts", title: `${n} posts published`, description: `${int(s.posts)} of my posts are live for ${biz} now.` }))

  if (s.reach && s.reach.others >= REACH_MIN_OTHERS && s.reach.usual > 0 && s.reach.reach >= REACH_MIN && s.reach.reach >= REACH_MULTIPLE * s.reach.usual && !have.has(`reach:${s.reach.postId}`) && cool("reach:")) {
    const x = Math.floor(s.reach.reach / s.reach.usual)
    out.push({ key: `reach:${s.reach.postId}`, kind: "reach", title: `A post reached ${x} times the usual`, description: `It reached ${int(s.reach.reach)} people. Your posts usually reach about ${int(s.reach.usual)}.` })
  }

  if (s.rival && !have.has(`rival:${s.rival.scanAt}`) && cool("rival:")) {
    out.push({ key: `rival:${s.rival.scanAt}`, kind: "rival_dropped", title: `One fewer competitor in ${ENGINE_LABEL[s.rival.engine]}’s answer`, description: `${s.rival.name} is no longer named when people ask ${ENGINE_LABEL[s.rival.engine]} “${s.rival.question}”.` })
  }

  // "First" page 1 ranking: only when nothing was on page 1 at the start (unknown start = no claim).
  if (s.pageOne && s.pageOne.hadAtStart === false && !have.has("page_one")) {
    out.push({ key: "page_one", kind: "page_one", title: "First page 1 ranking on Google", description: `You now show on page 1 for “${s.pageOne.query}” (position ${Math.max(1, Math.round(s.pageOne.position))}).` })
  }

  {
    const due = MONTH_STEPS.filter((m) => s.now >= addMonths(s.startedAt, m))
    const top = due[due.length - 1]
    if (top != null && !MONTH_STEPS.some((m) => m >= top && have.has(`months:${m}`)) && s.now - addMonths(s.startedAt, top) <= ANNIVERSARY_GRACE_DAYS * DAY) {
      const title = top === 12 ? "1 year together" : top === 1 ? "1 month together" : `${top} months together`
      out.push({ key: `months:${top}`, kind: "months", title, description: `I started working for ${biz} on ${new Date(s.startedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}.` })
    }
  }
  return out
}

/** Median of the other posts' reach (the brand's "usual"). */
export function median(xs: number[]): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/**
 * A competitor that dropped out: named by an AI for a question in the PREVIOUS weekly scan and not
 * named by the same AI for the same question in the NEWEST one, while that AI answered both times.
 * Only competitors named at least twice in the previous scan count (one stray mention is noise).
 */
export function rivalDropped(
  prev: { questions: { q: string; engines: Partial<Record<string, { status?: string; named?: string[] }>> }[]; rivals?: { name: string; count: number }[] },
  cur: { at?: string; questions: { q: string; engines: Partial<Record<string, { status?: string; named?: string[] }>> }[] },
): { name: string; engine: Engine; question: string } | null {
  const answered = (a?: { status?: string }) => a?.status === "appeared" || a?.status === "not_appearing"
  const steady = new Set((prev.rivals ?? []).filter((r) => r.count >= 2).map((r) => r.name.toLowerCase()))
  const stillNamed = new Set<string>()
  for (const q of cur.questions) for (const e of ENGINES) for (const n of q.engines[e]?.named ?? []) stillNamed.add(n.toLowerCase())
  for (const pq of prev.questions) {
    const cq = cur.questions.find((x) => x.q === pq.q)
    if (!cq) continue
    for (const e of ENGINES) {
      const a = pq.engines[e], b = cq.engines[e]
      if (!answered(a) || !answered(b)) continue
      const now = new Set((b!.named ?? []).map((n) => n.toLowerCase()))
      for (const name of a!.named ?? []) {
        const k = name.toLowerCase()
        // Gone from this answer AND from every other answer this week (not just reshuffled).
        if (steady.has(k) && !now.has(k) && !stillNamed.has(k)) return { name, engine: e, question: pq.q }
      }
    }
  }
  return null
}

// ── The guarantee ────────────────────────────────────────────────────────────

export const GUARANTEE_DAYS = 90
/** How long after day 90 the check may still run (a deploy, a paused cron). */
export const GUARANTEE_LATE_DAYS = 60
/** "Fewer than 1 in 10": the credit applies when named × 10 < answers checked. */
export const GUARANTEE_ONE_IN = 10

/**
 * The rule (Terms, Section 5): over every tracked answer in the first 90 days, the business was
 * named in fewer than 1 in 10. Tracked answers = each answer ChatGPT, Gemini, Claude or Perplexity
 * gave to my weekly customer-question checks and my AI visibility checks in that window (an engine
 * that returned no answer is not counted). Exactly 1 in 10 does NOT qualify. No answers recorded at
 * all = the credit applies (I owed the checks).
 */
export function guaranteeRule(t: Tally): { applies: boolean; percent: number | null; line: string } {
  if (t.asked <= 0) return { applies: true, percent: null, line: "I recorded no AI answers for you in your first 90 days." }
  const applies = t.named * GUARANTEE_ONE_IN < t.asked
  const percent = Math.round((t.named / t.asked) * 1000) / 10
  return { applies, percent, line: `AI named you in ${int(t.named)} of the ${int(t.asked)} answers I checked in your first 90 days.` }
}

export function sumTallies(list: Tally[]): Tally {
  return list.reduce((t, x) => ({ named: t.named + Math.max(0, x.named || 0), asked: t.asked + Math.max(0, x.asked || 0) }), { named: 0, asked: 0 })
}

/** Where a day count sits against the 90-day mark. */
export function guaranteeWindow(startedAt: Date, now = Date.now()): "early" | "due" | "late" {
  const age = (now - startedAt.getTime()) / DAY
  return age < GUARANTEE_DAYS ? "early" : age > GUARANTEE_DAYS + GUARANTEE_LATE_DAYS ? "late" : "due"
}
