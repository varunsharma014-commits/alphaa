// "What's working / trending in your niche": the pure part (types, metric lines, the engagement
// gate). No env, no network, no database, so scripts/test-niche-trends.ts can run it. The data
// collection lives in lib/niche-posts.ts, which re-exports all of this.
import { agoWords, isTrendingAge, RECENT_DAYS, TREND_MAX_DAYS, viewsPerDay } from "@/lib/niche-trends"

const DAY = 86_400_000
const n = (x: number) => Math.round(x).toLocaleString("en-US")

/** tiktok and facebook only appear in rows saved before 2026-11-28. */
export type NichePlatform = "instagram" | "youtube" | "tiktok" | "facebook" | "meta_ad"
/** google = an Instagram post found in Google's results (site:instagram.com), no Meta access needed. */
export type NicheSource = "hashtag" | "keyword" | "rival" | "ad" | "google"
export type NicheMetrics = { likes?: number; comments?: number; shares?: number; views?: number; followers?: number; daysRunning?: number; /** Google prints "1.8K+ likes": the count is a floor. */ likesAtLeast?: boolean }
export type NicheItem = {
  id: string
  url: string
  platform: NichePlatform
  source: NicheSource
  handle: string | null
  /** The hashtag / keyword / rival name that found it. */
  via: string | null
  metrics: NicheMetrics
  postedAt: string | null
  /** One sentence, our words: what the post is. Never the caption. */
  about: string
  why: string
  angle: string
  /** Cover image URL from the platform (private reference view only, never reused). Expires. */
  thumb?: string | null
  /** Video length in seconds, when the platform says. */
  duration?: number | null
  /** The post's own opening line (≤140 chars, hashtags/links removed), shown in quotes with the source. */
  hook?: string | null
  /** 1-2 word format tag read from the post itself (Reel, Carousel, POV, Tutorial…). */
  format?: string | null
  /** Interactions per view (or per follower), and how many times the scrape's median that is. */
  rate?: number | null
  lift?: number | null
  /** The writer's verdict: does this post really belong to the owner's niche? */
  fit?: boolean
  /** "pace" = views per day since posting against the pull's median (YouTube, since 2026-11-28); "views" = older YouTube rows; else engagement. */
  liftKind?: "views" | "engagement" | "pace" | "likes"
  /** Instagram via Google: the post's place in Google's results for the query. */
  googleRank?: number | null
  /** Days since posting, from the platform's own "3 weeks ago" (YouTube). */
  ageDays?: number | null
}
/** A Google search rising in the niche (Google Trends, last 30 days, the business's country). */
export type RisingItem = { id: string; query: string; value: number; breakout: boolean; geo: string; where: string; url: string; fact: string; angle: string; fit?: boolean }
/** A forum thread Google shows for the niche (title + link + counts only, never the posts). */
export type ForumItem = { id: string; url: string; title: string; site: string; community: string | null; replies: number | null; ageDays: number | null; line: string; fact: string; angle: string; fit?: boolean }
export const PLATFORM_LABEL: Record<NichePlatform, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", facebook: "Facebook", meta_ad: "Facebook & Instagram ad" }

const humanDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

/** The metrics as one plain line (also the only numbers the writer may use). */
export function metricLine(i: Pick<NicheItem, "metrics" | "postedAt" | "platform"> & { ageDays?: number | null }): string {
  const m = i.metrics
  const parts: string[] = []
  if (m.daysRunning != null) parts.push(`running for ${n(m.daysRunning)} days`)
  if (m.views != null && m.views > 0) parts.push(`${n(m.views)} views`)
  if (m.likes != null) parts.push(`${n(m.likes)}${m.likesAtLeast ? "+" : ""} likes`)
  if ((i.platform === "youtube" || i.platform === "instagram") && i.ageDays != null) { const a = agoWords(i.ageDays); if (a) parts.push(a === "today" ? "posted today" : `posted ${a} ago`) }
  if (m.comments != null) parts.push(`${n(m.comments)} comments`)
  if (m.shares != null && m.shares > 0) parts.push(`${n(m.shares)} shares`)
  if (m.followers != null && m.followers > 0) parts.push(`${n(m.followers)} followers`)
  if (i.postedAt && i.platform !== "meta_ad") parts.push(`posted ${humanDay(i.postedAt)}`)
  if (i.postedAt && i.platform === "meta_ad") parts.push(`since ${humanDay(i.postedAt)}`)
  return parts.join(" · ")
}

export type Raw = Omit<NicheItem, "id" | "about" | "why" | "angle"> & { caption: string; kind?: string | null; /** Rough age (YouTube says "2 years ago"): for the freshness filter only, never shown. */ ageAt?: string | null }

/** The post's own opening line: first line, no hashtags, mentions or links, at most 140 characters. */
export function hookOf(caption: string): string | null {
  const line = caption.split(/\n+/).map((l) => l.replace(/https?:\/\/\S+/g, "").replace(/[#@][\p{L}\p{N}_.]+/gu, "").replace(/\s+/g, " ").trim()).find((l) => l.length >= 12)
  if (!line) return null
  if (line.length <= 140) return line
  const cut = line.slice(0, 140)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 60)).trim()}…`
}

/** A 1-2 word format tag, read from the post type and its own words. */
export function formatOf(caption: string, kind: string | null | undefined, platform: NichePlatform): string | null {
  const c = caption.toLowerCase()
  if (platform === "meta_ad") return "Long-running ad"
  if (/\bpov\b/.test(c)) return "POV"
  if (/\b(how to|tutorial|step[- ]by[- ]step|here'?s how|tips?)\b/.test(c)) return "Tutorial"
  if (/\b(before (and|&) after|transformation)\b/.test(c)) return "Before & after"
  if (/\b(behind the scenes|bts|day in the life)\b/.test(c)) return "Behind the scenes"
  if (/^\s*\d+\s+(ways|tips|things|mistakes|reasons)\b/.test(c)) return "List"
  if (/\b(founder|ceo|i started|i built|my business)\b/.test(c)) return "Founder story"
  if (/\b(review|testimonial|customer said)\b/.test(c)) return "Testimonial"
  if (/\?\s*$/.test(c.split("\n")[0] ?? "")) return "Question hook"
  if (platform === "youtube") return kind === "shorts" ? "Short video" : "Video"
  if (kind === "Sidecar" || kind === "CAROUSEL_ALBUM") return "Carousel"
  if (kind === "Video" || kind === "clips" || kind === "VIDEO" || kind === "REELS" || platform === "tiktok") return platform === "tiktok" ? "Short video" : "Reel"
  if (kind === "Image" || kind === "IMAGE") return "Photo"
  return null
}

/** Interactions per view, or per follower when views aren't reported. Null when there's no base. */
export function engagementRate(m: NicheMetrics): number | null {
  const inter = (m.likes ?? 0) + (m.comments ?? 0) + (m.shares ?? 0)
  const base = m.views && m.views > 0 ? m.views : m.followers && m.followers > 0 ? m.followers : null
  return base ? inter / base : null
}
export function median(xs: number[]): number | null {
  if (!xs.length) return null
  const a = [...xs].sort((x, y) => x - y)
  const k = Math.floor(a.length / 2)
  return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2
}


// ── Ranking ──────────────────────────────────────────────────────────────────

function engagement(m: NicheMetrics): number {
  return (m.likes ?? 0) + 2 * (m.comments ?? 0) + 3 * (m.shares ?? 0) + (m.views ?? 0) / 50
}

const interactions = (m: NicheMetrics) => (m.likes ?? 0) + (m.comments ?? 0) + (m.shares ?? 0)

/**
 * What a post is judged on, and the group it's judged within: YouTube by views, posts with a
 * follower or view count by engagement rate, hashtag posts (Meta gives no follower count for
 * them) by interactions against the other top posts of that hashtag.
 */
function measureOf(r: Raw): { group: string; value: number | null; kind: "views" | "engagement" | "pace" | "likes" } {
  // YouTube: views per day since posting (pace), so a new video catching on beats an old classic.
  if (r.platform === "youtube") return { group: "youtube", value: viewsPerDay(r.metrics.views, r.ageDays), kind: "pace" }
  // Instagram via Google: likes per day since posting (Google gives likes and age, nothing else).
  if (r.source === "google") return { group: "instagram:google", value: viewsPerDay(r.metrics.likes, r.ageDays), kind: "likes" }
  const rate = engagementRate(r.metrics)
  if (rate != null) return { group: `${r.platform}:${r.source}:rate`, value: rate, kind: "engagement" }
  if (r.source === "hashtag") return { group: `${r.platform}:hashtag:${r.via ?? ""}`, value: interactions(r.metrics), kind: "engagement" }
  return { group: "none", value: null, kind: "engagement" }
}

/** Best first within each source group, then taken in turn so one platform doesn't fill the list. */
export function rankNiche(raw: Raw[], ownHandles: Set<string>): Raw[] {
  // Trending = the last 90 days at most (TREND_MAX_DAYS), last 30 days first. An older post never shows.
  const cutoff = Date.now() - TREND_MAX_DAYS * DAY
  const seen = new Set<string>()
  const ok = raw.filter((r) => {
    if (seen.has(r.url)) return false
    seen.add(r.url)
    if (r.handle && ownHandles.has(r.handle.toLowerCase().replace(/^@/, ""))) return false
    if (r.platform === "meta_ad") return true
    // Google's Instagram results and YouTube only say "3 weeks ago": the age must be shown and
    // within 90 days ("1 year ago", or no age at all, is never trending); counts are judged below.
    if (r.source === "google") return isTrendingAge(r)
    if (r.platform === "youtube") return isTrendingAge({ ageDays: r.ageDays, postedAt: r.postedAt ?? r.ageAt }) && engagement(r.metrics) >= 10
    if (r.postedAt && Date.parse(r.postedAt) < cutoff) return false
    return engagement(r.metrics) >= 10
  })
  // Engagement gate: only posts that beat the median of their own group in this same pull (ads are
  // judged by how long they've run instead). A post with nothing to compare can't be judged and is left out.
  const groups0 = new Map<string, { r: Raw; v: number }[]>()
  for (const r of ok) {
    if (r.platform === "meta_ad") continue
    const m = measureOf(r)
    r.liftKind = m.kind
    if (m.value == null) continue
    groups0.set(m.group, [...(groups0.get(m.group) ?? []), { r, v: m.value }])
  }
  const passes = new Set<Raw>()
  for (const list of groups0.values()) {
    const mid = median(list.map((x) => x.v))
    for (const x of list) {
      x.r.rate = x.v
      x.r.lift = mid ? x.v / mid : null
      if (mid != null && x.v > mid) passes.add(x.r)
    }
  }
  // Google showed no like counts at all: keep its top 3 Instagram posts by position, with no badge
  // (labelled "Top on Google", never as doing well).
  if (!groups0.has("instagram:google")) {
    const g = ok.filter((r) => r.source === "google").sort((a, b) => (a.googleRank ?? 99) - (b.googleRank ?? 99)).slice(0, 3)
    for (const r of g) { r.lift = null; r.liftKind = undefined; passes.add(r) }
  }
  for (let i = ok.length - 1; i >= 0; i--) if (ok[i].platform !== "meta_ad" && !passes.has(ok[i])) ok.splice(i, 1)
  // Videos from the last 30 days go first (trending now), then by how far they beat the median.
  const score = (r: Raw) => (r.platform === "meta_ad" ? r.metrics.daysRunning ?? 0 : (r.lift ?? 0) + ((r.platform === "youtube" || r.source === "google") && r.ageDays != null && r.ageDays <= RECENT_DAYS ? 1000 : 0) - (r.lift == null ? (r.googleRank ?? 0) / 100 : 0))
  const groups = new Map<string, Raw[]>()
  for (const r of ok) {
    const k = r.platform === "meta_ad" ? "ad" : r.source === "rival" ? `rival:${r.platform}` : r.platform
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  for (const g of groups.values()) g.sort((a, b) => score(b) - score(a))
  const order = ["ad", "rival:instagram", "instagram", "youtube"].filter((k) => groups.has(k))
  const out: Raw[] = []
  for (let i = 0; out.length < 8 && order.some((k) => (groups.get(k)?.length ?? 0) > i); i++) {
    for (const k of order) {
      const r = groups.get(k)?.[i]
      if (r && out.length < 8) out.push(r)
    }
  }
  return out
}

/**
 * A stored look, read later: only what may still be called trending today (lib/niche-trends.ts
 * TREND_MAX_DAYS). A stored age is as of the look, so the days since the look are added. Covers
 * looks saved before the 90-day rule (2026-12-01) and a look that has aged. Ads are judged by how
 * long they have run, not by a post date. YouTube and Instagram-via-Google need a known age.
 */
export function stillTrending<T extends Pick<NicheItem, "platform" | "source" | "postedAt"> & { ageDays?: number | null }>(items: T[], lookAt: string | null | undefined, now = Date.now()): T[] {
  const since = lookAt && Number.isFinite(Date.parse(lookAt)) ? Math.max(0, (now - Date.parse(lookAt)) / DAY) : 0
  return items.filter((i) => {
    if (i.platform === "meta_ad") return true
    const needsAge = i.platform === "youtube" || i.source === "google"
    if (i.ageDays != null) return isTrendingAge({ ageDays: i.ageDays + since }, now)
    if (i.postedAt) return isTrendingAge({ postedAt: i.postedAt }, now)
    return !needsAge
  })
}
