// "Trending in your niche", the pure part (no env, no network, no database; client-safe).
// Gates and wording for what lib/niche-posts.ts collects each week:
//   - Google Trends rising searches for the niche term (DataForSEO keywords_data/google_trends)
//   - forum threads Google shows for the niche (Discussions and forums box, Reddit, Quora…)
//   - YouTube videos judged on views per day since posting (pace), against the same search's median
// Every number shown or handed to a writer comes from these records. Tests: scripts/test-niche-trends.ts.
import type { ForumThread, TrendQuery } from "@/lib/dataforseo-parse"

export const DAY = 86_400_000
/** Google labels a rise above 5,000% "Breakout". */
export const BREAKOUT = 5000
/** A rising search is kept only when searches at least doubled (+100%) over the period. */
export const MIN_RISE = 100
/** Videos newer than this are "this month" (shown first). */
export const RECENT_DAYS = 30
/**
 * Trending means NOW (owner, 2026-12-01: a reel "posted 1 year ago" sat under "Trending in your
 * niche"). A post or video older than this is never shown as trending, however well it did.
 */
export const TREND_MAX_DAYS = 90

/**
 * May this post or video be shown as trending? Its age must be KNOWN (the platform's own "3 weeks
 * ago", else its date) and at most 90 days. Unknown age = can't be called trending = out.
 */
export function isTrendingAge(i: { ageDays?: number | null; postedAt?: string | null }, now = Date.now()): boolean {
  const age = i.ageDays ?? (i.postedAt && Number.isFinite(Date.parse(i.postedAt)) ? (now - Date.parse(i.postedAt)) / DAY : null)
  return age != null && age >= 0 && age <= TREND_MAX_DAYS
}

const UNIT: Record<string, number> = { minute: 1 / 1440, hour: 1 / 24, day: 1, week: 7, month: 30, year: 365 }

/**
 * Age in days from YouTube's / Google's own "3 weeks ago" (preferred: DataForSEO's timestamp for
 * YouTube is derived from that text), else from a timestamp. Null when neither says.
 */
export function ageDays(rel: string | null | undefined, timestamp?: string | null, now = Date.now()): number | null {
  const m = rel?.toLowerCase().match(/(\d+)\s+(minute|hour|day|week|month|year)s?\s+ago/)
  if (m) return Math.max(0, Math.round(Number(m[1]) * UNIT[m[2]] * 10) / 10)
  const t = timestamp ? Date.parse(timestamp.replace(" +00:00", "Z").replace(" ", "T")) : NaN
  if (Number.isFinite(t)) return Math.max(0, Math.round(((now - t) / DAY) * 10) / 10)
  return null
}

/** Views per day since posting (a day minimum, so a 3-hour-old video isn't inflated). */
export function viewsPerDay(views: number | null | undefined, days: number | null | undefined): number | null {
  if (views == null || views <= 0 || days == null) return null
  return views / Math.max(1, days)
}

/** "312,000 views in 3 weeks" style age words for a day count. */
export function agoWords(days: number | null | undefined): string | null {
  if (days == null) return null
  if (days < 1) return "today"
  if (days < 14) return `${Math.round(days)} day${Math.round(days) === 1 ? "" : "s"}`
  if (days < 60) return `${Math.round(days / 7)} weeks`
  if (days < 365) return `${Math.round(days / 30)} months`
  const y = Math.round(days / 365)
  return `${y} year${y === 1 ? "" : "s"}`
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim()

/**
 * Rising searches worth showing: at least +100% (or Breakout), not the term itself, not the
 * business's own name, short enough to be a real search, strongest first. Off-niche ones (another
 * brand, another city) are judged later by the writer's `fits` verdict.
 */
export function risingGate(rising: TrendQuery[], opts: { term: string; ownName?: string | null; max?: number }): TrendQuery[] {
  const term = norm(opts.term)
  const own = opts.ownName ? norm(opts.ownName) : ""
  const seen = new Set<string>()
  return rising
    .filter((q) => {
      const k = norm(q.query)
      if (!k || seen.has(k) || k === term || k.length > 80 || k.split(" ").length > 10) return false
      if (own.length >= 3 && k.includes(own)) return false
      seen.add(k)
      return q.value >= MIN_RISE
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, opts.max ?? 6)
}

export const isBreakout = (value: number) => value >= BREAKOUT
/** Pill text: "Breakout" or "+350%". */
export const riseLabel = (value: number) => (isBreakout(value) ? "Breakout" : `+${Math.round(value).toLocaleString("en-US")}%`)

/** The one line of fact for a rising search (shown, and the only numbers a writer may use). */
export function riseFact(q: { query: string; value: number }, where: string): string {
  return isBreakout(q.value)
    ? `Google searches for “${q.query}” in ${where} jumped more than 5,000% in the last 30 days (Google calls this a breakout).`
    : `Google searches for “${q.query}” in ${where} rose ${Math.round(q.value).toLocaleString("en-US")}% in the last 30 days.`
}

/** Google Trends' own page for a query (what the owner opens to check it). */
export function trendsUrl(query: string, geo: string, range = "today 1-m"): string {
  return `https://trends.google.com/trends/explore?${new URLSearchParams({ q: query, geo: geo.toUpperCase(), date: range, hl: "en" })}`
}

export type GatedThread = ForumThread & { ageDays: number | null }

/**
 * Forum threads people are talking in now: within the last year, with replies (2+), or very new
 * (60 days) when the reply count isn't shown; without any date, 5+ replies. Ranked by replies,
 * discounted by age, max 4.
 */
export function forumGate(threads: ForumThread[], now = Date.now(), max = 4): GatedThread[] {
  const out: (GatedThread & { s: number })[] = []
  for (const t of threads) {
    const age = ageDays(t.ago, t.postedAt, now)
    const r = t.replies
    const keep = age == null ? (r ?? 0) >= 5 : age <= 365 && (r == null ? age <= 60 : r >= 2)
    if (!keep) continue
    const s = ((r ?? 2) + 1) / Math.sqrt((age ?? 180) + 7)
    out.push({ ...t, ageDays: age, s })
  }
  return out.sort((a, b) => b.s - a.s).slice(0, max).map(({ s: _s, ...t }) => { void _s; return t })
}

/** "12 comments · 3 weeks ago" for a thread (only what the page said). */
export function threadLine(t: { replies: number | null; ageDays: number | null; site: string; community?: string | null }): string {
  const parts = [t.community ? `${t.site} · ${t.community}` : t.site]
  if (t.replies != null) parts.push(`${t.replies.toLocaleString("en-US")} ${t.replies === 1 ? "reply" : "replies"}`)
  const a = agoWords(t.ageDays)
  if (a) parts.push(a === "today" ? "today" : `${a} ago`)
  return parts.join(" · ")
}

export function forumFact(t: { title: string; replies: number | null; ageDays: number | null; site: string; community?: string | null }): string {
  return `People are discussing “${t.title}” (${threadLine(t)}).`
}

/** Video pace line: "312,000 views in 3 weeks". */
export function paceLine(views: number | null | undefined, days: number | null | undefined): string | null {
  if (views == null) return null
  const a = agoWords(days)
  return `${Math.round(views).toLocaleString("en-US")} views${a ? (a === "today" ? " today" : ` in ${a}`) : ""}`
}

/** "2026-11-27 – 2026-11-30" → "Fri, Nov 27 to Mon, Nov 30" (dates in a trend's "when"). */
export function niceWhen(s: string | null | undefined): string | null {
  if (!s) return null
  const out = s.replace(/\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?/g, (m) => {
    const d = new Date(m.length === 10 ? `${m}T12:00:00Z` : m)
    return Number.isNaN(d.getTime()) ? m : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })
  })
  return out.replace(/\s+[–—-]\s+/g, " to ").trim()
}

/** Stable id for a timely web trend (lib/trends.ts rows carry none), from its link. */
export function webTrendId(url: string): string {
  let h1 = 5381, h2 = 52711
  for (let i = 0; i < url.length; i++) { const c = url.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c }
  return `w${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`.slice(0, 14)
}
