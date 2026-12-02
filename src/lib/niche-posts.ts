// "What's working in your niche": real posts, videos and long-running ads from this business's
// vertical and area, so the owner can see what earns attention and make their own version.
//
//   1. Terms: 3-6 hashtags / keywords from the business type + city (Haiku, structured), plus
//      the known rivals (scan dossier + Competitor rows) and their homepage Instagram links.
//   2. Sources (each optional):
//      - Instagram hashtag top posts  Meta's own API (ig_hashtag_search + top_media), only when the
//        brand's connected Instagram account allows it (lib/social/meta-insights.ts)
//      - Rivals' Instagram posts      Meta Business Discovery, same condition
//      - YouTube videos for a phrase  DataForSEO YouTube results (standard mode, $0.0006), with
//        YouTube's own view counts
//      - Meta Ad Library (graph.facebook.com/<META_ADS_GRAPH_VERSION>/ads_archive), only with META_AD_LIBRARY_TOKEN:
//        active ads that started more than 30 days ago (an ad that keeps running is paying off).
//      TikTok and rivals' Facebook posts are not read (no source we can use).
//   3. Rank by engagement against the same pull's median (per follower when the source gives
//      followers, per view for YouTube, interactions within one hashtag), keep 5-8.
//      Sonnet writes a one-sentence paraphrase, "why it works" and "your version" from the real
//      fields only. Other accounts' captions are never requested; a YouTube title is quoted as
//      the video's own opening line, with its link.
// Saved weekly per brand as MockActivity "niche_posts".
import { relevantCompetitors } from "@/lib/competitor-relevance"
import { createHash } from "crypto"
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { dataforseoConfigured, forumSearch, googleTrendsQueries, instagramSearch, youtubeSearch } from "@/lib/dataforseo"
import { countryFor, COUNTRY_NAME, type IgSerpPost } from "@/lib/dataforseo-parse"
import { ageDays, forumFact, forumGate, isBreakout, riseFact, risingGate, threadLine, trendsUrl } from "@/lib/niche-trends"
import { engagementRate, formatOf, hookOf, median, metricLine, PLATFORM_LABEL, rankNiche, stillTrending, type ForumItem, type NicheItem, type NicheMetrics, type NichePlatform, type NicheSource, type Raw, type RisingItem } from "@/lib/niche-rank"
export { engagementRate, formatOf, hookOf, median, metricLine, PLATFORM_LABEL, rankNiche }
export type { ForumItem, NicheItem, NicheMetrics, NichePlatform, NicheSource, RisingItem }
import { businessDiscovery, hashtagTopMedia, igAccess, type IgMedia, type IgState } from "@/lib/social/meta-insights"
import { buildAccountDossier, socialLinks } from "@/lib/personal/research"
import { safeFetch } from "@/lib/safe-fetch"
import { META_ADS_GRAPH } from "@/lib/social/graph-version"
import { runAsUser } from "@/lib/usage"
import { numbers } from "@/lib/insights"

const anthropic = claudeFor("niche")

export const NICHE = "niche_posts"
const DAY = 86_400_000
const FRESH_MS = 7 * DAY
const RUN_STALE_MS = 20 * 60_000
const HAIKU = "claude-haiku-4-5"
const SONNET = "claude-sonnet-5-5"

export type NichePosts = {
  v: 1
  status: "running" | "ready" | "failed"
  at: string
  terms: string[]
  sources: string[]
  items: NicheItem[]
  /** Instagram at the time of this look: on, waiting on Meta's approval, or not connected. */
  instagram?: InstagramState
  /** Competitors' Instagram accounts read through Business Discovery: counts and links only, never captions or images. */
  rivalsIg?: RivalIg[]
  /** Trending in your niche (2026-11-28): rising Google searches and active forum threads. */
  rising?: RisingItem[]
  forums?: ForumItem[]
  /** The Google Trends term and the forum search this look used. */
  trendTerm?: string | null
  forumQuery?: string | null
  /** DataForSEO spend for this look, USD (each task's own cost). */
  cost?: number
}
export type RivalIg = { name: string; username: string; followers: number | null; mediaCount: number | null; at: string; posts: { url: string; type: string | null; likes: number | null; comments: number | null; views: number | null; postedAt: string | null }[] }
export type InstagramState = "on" | "pending" | "connect"
const igState = (st: IgState): InstagramState => (st.state === "on" ? "on" : st.state === "pending" ? "pending" : "connect")

export const nicheEnabled = () => dataforseoConfigured() || !!process.env.META_AD_LIBRARY_TOKEN
export const adLibraryEnabled = () => !!process.env.META_AD_LIBRARY_TOKEN


const n = (x: number) => Math.round(x).toLocaleString("en-US")
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null)
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 10)
const dateOnly = (v: unknown): string | null => {
  if (typeof v === "number" && v > 1e9) return new Date(v < 1e12 ? v * 1000 : v).toISOString().slice(0, 10)
  const s = str(v)
  if (!s) return null
  const t = Date.parse(s)
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null
}
/** One Instagram post from Meta's API (counts, link, type, date; never the caption). */
function fromIgMedia(m: IgMedia, source: NicheSource, via: string, handle: string | null, followers: number | null): Raw | null {
  if (!m.url) return null
  return {
    url: m.url, platform: "instagram", source, via, handle,
    metrics: { likes: m.likes ?? undefined, comments: m.comments ?? undefined, views: m.views ?? undefined, followers: followers ?? undefined },
    postedAt: dateOnly(m.postedAt),
    caption: "",
    kind: m.product === "REELS" ? "REELS" : m.type,
  }
}

/** One YouTube video from DataForSEO's YouTube results (views from YouTube). */
function fromYoutube(v: { url: string; title: string; channel: string | null; views: number | null; timestamp: string | null; seconds: number | null; shorts: boolean; thumb: string | null; published?: string | null }, via: string): Raw | null {
  if (!v.url || v.views == null) return null
  const age = ageDays(v.published, v.timestamp)
  return {
    url: v.url, platform: "youtube", source: "keyword", via, handle: v.channel,
    metrics: { views: v.views },
    // YouTube only says "2 years ago"; the exact day isn't known, so no date is shown.
    postedAt: null,
    caption: v.title,
    thumb: v.thumb,
    duration: v.seconds,
    kind: v.shorts ? "shorts" : "video",
    ageAt: v.timestamp,
    ageDays: age,
  }
}

/** One Instagram post from Google's results (link, handle, Google's like count and age; the caption only for the writer). */
function fromIgSerp(p: IgSerpPost, via: string): Raw {
  return {
    url: p.url, platform: "instagram", source: "google", via, handle: p.handle,
    metrics: p.likes != null ? { likes: p.likes, ...(p.likesPlus ? { likesAtLeast: true } : {}) } : {},
    postedAt: null,
    caption: p.caption,
    kind: /\/reel\//.test(p.url) ? "REELS" : null,
    ageDays: ageDays(p.ago),
    googleRank: p.rank,
  }
}

// ── Meta Ad Library ──────────────────────────────────────────────────────────
// Outside the EU/UK, Meta only returns ads about social issues, elections or politics, so for
// most US/Canadian businesses this finds little. It's free, so it runs whenever the token is set.

const CA = /^(ab|bc|mb|nb|nl|ns|nt|nu|on|pe|qc|sk|yt|alberta|british columbia|manitoba|new brunswick|newfoundland|nova scotia|ontario|prince edward island|quebec|québec|saskatchewan|yukon)$/i

async function metaAds(terms: string[], country: string): Promise<Raw[]> {
  const token = process.env.META_AD_LIBRARY_TOKEN
  if (!token) return []
  const out: Raw[] = []
  for (const term of terms.slice(0, 3)) {
    const qs = new URLSearchParams({
      access_token: token,
      search_terms: term.slice(0, 100),
      ad_reached_countries: JSON.stringify([country]),
      ad_active_status: "ACTIVE",
      ad_type: "ALL",
      fields: "id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_delivery_start_time,publisher_platforms",
      limit: "15",
    })
    try {
      const r = await fetch(`${META_ADS_GRAPH}/ads_archive?${qs}`, { signal: AbortSignal.timeout(20_000) })
      if (!r.ok) {
        console.error(`[niche] ads_archive ${r.status}`) // never log the URL: it carries the token
        continue
      }
      const j = (await r.json()) as { data?: Record<string, unknown>[] }
      for (const a of j.data ?? []) {
        const id = str(a.id)
        const start = dateOnly(a.ad_delivery_start_time)
        if (!id || !start) continue
        const days = Math.floor((Date.now() - Date.parse(`${start}T00:00:00Z`)) / DAY)
        if (days < 30) continue // only ads that have kept running a month or more
        const body = Array.isArray(a.ad_creative_bodies) ? a.ad_creative_bodies.filter((x): x is string => typeof x === "string").join(" ") : ""
        const title = Array.isArray(a.ad_creative_link_titles) ? a.ad_creative_link_titles.filter((x): x is string => typeof x === "string").join(" ") : ""
        // The public Ad Library page, never ad_snapshot_url (that one carries our token).
        out.push({ url: `https://www.facebook.com/ads/library/?id=${encodeURIComponent(id)}`, platform: "meta_ad", source: "ad", via: term, handle: str(a.page_name), metrics: { daysRunning: days }, postedAt: start, caption: `${title} ${body}`.trim() })
      }
    } catch (err) {
      console.error("[niche] ads_archive", err instanceof Error ? err.message : err)
    }
  }
  return out
}

// ── Terms ────────────────────────────────────────────────────────────────────

const TermSchema = z.object({
  hashtags: z.array(z.string()).describe("3 to 4 Instagram hashtags without #, lowercase, no spaces, that people in this niche and area actually use"),
  keywords: z.array(z.string()).describe("1 or 2 short search phrases (2-4 words) customers of this business would search on YouTube"),
  trend: z.string().describe("ONE short head term (1-3 words) for Google Trends: the main service customers search for, no city, no brand (e.g. teeth whitening, roof repair, local seo)"),
  forum: z.string().describe("ONE search (3-7 words) that finds forum threads (Reddit, Quora, local groups) where this business's customers discuss the service; may include the city"),
})

type Biz = { businessName: string | null; businessType: string | null; city: string | null; state: string | null }

async function pickTerms(u: Biz): Promise<{ hashtags: string[]; keywords: string[]; trend: string | null; forum: string | null }> {
  const type = u.businessType?.trim()
  const city = u.city?.trim()
  const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "")
  const fallback = {
    hashtags: [type && city ? slug(`${city}${type}`) : null, type ? slug(type) : null].filter((x): x is string => !!x && x.length >= 3 && x.length <= 40),
    keywords: type ? [`${type}${city ? ` ${city}` : ""}`.toLowerCase()] : [],
    trend: type ? type.toLowerCase().split(/[,/(]/)[0].trim().split(/\s+/).slice(0, 3).join(" ") || null : null,
    forum: type ? `${type}${city ? ` ${city}` : ""} reddit`.toLowerCase() : null,
  }
  if (!type) return fallback
  try {
    const msg = await anthropic.messages.parse({
      model: HAIKU,
      max_tokens: 400,
      output_config: { format: zodOutputFormat(TermSchema) },
      messages: [{ role: "user", content: `A ${type}${city ? ` in ${city}${u.state ? `, ${u.state}` : ""}` : ""} wants to see the social posts doing well in its niche.
Give hashtags and search phrases that real posts in this niche use. Mix one or two local ones (city + service) with broader niche ones. Don't use the business's own name${u.businessName ? ` (${u.businessName})` : ""}. No generic tags like fyp, love, instagood.
Never use a tag whose main word also means something else in another language or community (for example #saaslife: "saas" means mother-in-law in Hindi and Urdu, so it is mostly family comedy). Prefer specific two-word tags that only this niche uses (e.g. #saasmarketing, #localseo).` }],
    })
    const out = msg.parsed_output
    const hashtags = Array.from(new Set((out?.hashtags ?? []).map((h) => slug(h.replace(/^#/, ""))).filter((h) => h.length >= 3 && h.length <= 40 && !/^(fyp|foryou|love|instagood|viral)$/.test(h)))).slice(0, 4)
    const keywords = Array.from(new Set((out?.keywords ?? []).map((k) => k.trim().toLowerCase()).filter((k) => k.length >= 3 && k.length <= 60))).slice(0, 2)
    const one = (v: string | undefined, max: number) => { const t = (v ?? "").replace(/[#"]/g, "").replace(/\s+/g, " ").trim().toLowerCase(); return t.length >= 3 && t.length <= max ? t : null }
    return { hashtags: hashtags.length ? hashtags : fallback.hashtags, keywords: keywords.length ? keywords : fallback.keywords, trend: one(out?.trend, 40) ?? fallback.trend, forum: one(out?.forum, 80) ?? fallback.forum }
  } catch (err) {
    console.error("[niche] terms", err instanceof Error ? err.message : err)
    return fallback
  }
}

/** Rivals with a website, and the Instagram account their homepage links to. */
async function rivalSocials(userId: string): Promise<{ name: string; instagram?: string }[]> {
  const dossier = await buildAccountDossier(userId, { offline: true }).catch(() => null)
  // Only real competitors (shared gate: lib/competitor-relevance.ts).
  const comps = (await relevantCompetitors(userId, await db.competitor.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30, select: { url: true, name: true, crawlData: true } }))).slice(0, 5)
  const seen = new Set<string>()
  const list: { name: string; domain: string }[] = []
  const add = (name: string, raw: string | null) => {
    const domain = raw?.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].toLowerCase()
    if (!domain || seen.has(domain)) return
    seen.add(domain)
    list.push({ name, domain })
  }
  for (const r of dossier?.rivals ?? []) add(r.name, r.domain)
  for (const c of comps) add(c.name ?? c.url, c.url)
  const out: { name: string; instagram?: string }[] = []
  for (const r of list.slice(0, 3)) {
    try {
      const res = await safeFetch(`https://${r.domain}/`, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36" }, signal: AbortSignal.timeout(8000) })
      const html = res.ok ? (await res.text()).slice(0, 800_000) : ""
      const links = socialLinks(html)
      if (links.instagram) out.push({ name: r.name, instagram: links.instagram })
    } catch {
      // unreadable homepage: skip this rival
    }
    if (out.length >= 2) break
  }
  return out
}

// ── Writing: paraphrase, why it works, your version ──────────────────────────

const WriteSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    about: z.string().describe("One sentence in your own words: what the post or ad is (format and subject). Never quote it."),
    why: z.string().describe("One sentence: why it gets attention, from the format, hook, subject and the real metrics"),
    angle: z.string().describe("One complete sentence to the owner: the post they could make in the same spirit, about their own business"),
    fits: z.boolean().describe("true only if this post is really about this business's niche; false if it is about something else (for example a hashtag word that means something different in another language or community)"),
  })),
})

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean)
function copies(text: string, caption: string, k = 8): boolean {
  const c = words(caption)
  if (c.length < k) return false
  const grams = new Set<string>()
  for (let i = 0; i + k <= c.length; i++) grams.add(c.slice(i, i + k).join(" "))
  const t = words(text)
  for (let i = 0; i + k <= t.length; i++) if (grams.has(t.slice(i, i + k).join(" "))) return true
  return false
}

async function describe(items: (Raw & { id: string })[], u: Biz): Promise<NicheItem[]> {
  const fallback = (r: Raw & { id: string }): NicheItem => ({
    ...strip(r),
    // Google's Instagram results: the caption is for understanding only, never stored or quoted.
    hook: r.source === "google" ? null : hookOf(r.caption),
    format: formatOf(r.caption, r.kind, r.platform),
    about: r.platform === "meta_ad" ? `An ad from ${r.handle ?? "a business in your niche"} that is still running.` : r.platform === "youtube" ? `A YouTube video from ${r.handle ?? "a channel in your niche"}${r.via ? ` found for “${r.via}”` : ""}.` : `A ${PLATFORM_LABEL[r.platform]} post from ${r.handle ? `@${r.handle.replace(/^@/, "")}` : "an account in your niche"}${r.via && r.source !== "rival" ? ` found under ${r.source === "hashtag" ? `#${r.via}` : `“${r.via}”`}` : ""}.`,
    why: "",
    angle: "",
  })
  if (!items.length) return []
  try {
    const msg = await anthropic.messages.parse({
      model: SONNET,
      max_tokens: 4000,
      output_config: { format: zodOutputFormat(WriteSchema) },
      messages: [{ role: "user", content: `You help a ${u.businessType ?? "small business"}${u.city ? ` in ${u.city}` : ""} learn from posts and ads doing well in its niche.
For each item: "about" says in your own words what it is (format and subject, at most 20 words, never quote the caption). "why" says why it gets attention. "angle" suggests the owner's own version, about their business, in the same spirit (not a copy).
Rules: use only the facts given. The only numbers you may use are the ones in each item's METRICS. Don't guess at results you can't see (sales, bookings). Never say "best", "#1", "leading" or "viral". Plain English, short.

${items.map((r) => `ID: ${r.id}
PLATFORM: ${PLATFORM_LABEL[r.platform]}${r.source === "rival" ? " (a competitor's own account)" : r.source === "ad" ? " (a paid ad)" : ` (found under ${r.source === "hashtag" ? `#${r.via}` : `“${r.via}”`})`}
AUTHOR: ${r.handle ?? "unknown"}
METRICS: ${metricLine(r) || "none"}
${r.platform === "youtube" ? "VIDEO TITLE" : "CAPTION"} (for your understanding only, do not quote): ${r.caption.replace(/\s+/g, " ").slice(0, 400) || "(none: judge from the format and metrics only)"}`).join("\n\n")}` }],
    })
    const byId = new Map((msg.parsed_output?.items ?? []).map((x) => [x.id, x]))
    return items.map((r) => {
      const w = byId.get(r.id)
      if (!w) return fallback(r)
      const allowed = new Set(numbers(metricLine(r)))
      const clean = (s: string) => {
        const t = s.trim().replace(/\s+/g, " ").slice(0, 280)
        if (!t || copies(t, r.caption) || /\b(best|#1|leading|viral)\b/i.test(t) || numbers(t).some((x) => !allowed.has(x))) return ""
        return t
      }
      const fb = fallback(r)
      return { ...fb, about: clean(w.about) || fb.about, why: clean(w.why), angle: clean(w.angle), fit: w.fits }
    })
  } catch (err) {
    console.error("[niche] describe", err instanceof Error ? err.message : err)
    return items.map(fallback)
  }
}

function strip(r: Raw & { id: string }): Omit<NicheItem, "about" | "why" | "angle"> {
  const { caption: _c, kind: _k, ageAt: _a, ...rest } = r
  void _c
  void _k
  void _a
  return rest
}

// ── Build, store, read ───────────────────────────────────────────────────────

async function build(userId: string): Promise<Omit<NichePosts, "v" | "status" | "at">> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true, city: true, state: true, websiteUrl: true } })
  if (!user) return { terms: [], sources: [], items: [] }
  const [terms, rivals, st] = await Promise.all([pickTerms(user), rivalSocials(userId).catch(() => []), igAccess(userId)])
  const sources = new Set<string>()
  const igUser = (u?: string) => u?.match(/instagram\.com\/([A-Za-z0-9_.]+)/i)?.[1]
  const rivalIg = rivals.map((r) => ({ name: r.name, user: igUser(r.instagram) })).filter((r): r is { name: string; user: string } => !!r.user)
  const tags = terms.hashtags.slice(0, 2)
  const country = user.state && CA.test(user.state.trim()) ? "CA" : "US"
  const phrase = terms.keywords[0] ?? (user.businessType ? `${user.businessType} tips` : null)
  // Trends + forums use the shared country rules (state, city markers, .ca/.co.uk/.com.au).
  const cc = countryFor({ city: user.city, state: user.state, websiteUrl: user.websiteUrl })
  let cost = 0
  const onCost = (usd: number) => { if (usd > 0) cost += usd }

  // Instagram without Meta: the posts Google shows for the niche (until hashtag search is approved).
  const igQuery = !st.can.hashtags && (terms.trend || phrase) ? `${terms.trend ?? phrase} reel` : null
  const [ig, rIg, yt, ads, tq, threads, igGoogle] = await Promise.all([
    // Instagram through Meta's own API, only when the connected account allows it.
    (async () => { const out: { m: IgMedia; tag: string }[] = []; for (const t of tags) for (const m of await hashtagTopMedia(userId, st, t)) out.push({ m, tag: t }); return out })(),
    Promise.all(rivalIg.slice(0, 2).map(async (r) => ({ r, d: await businessDiscovery(st, r.user, 12) }))),
    phrase ? youtubeSearch(phrase, { country: country.toLowerCase(), mode: "standard", max: 20, onCost }) : Promise.resolve([]),
    metaAds([...rivals.map((r) => r.name), ...terms.keywords].filter(Boolean), country),
    terms.trend ? googleTrendsQueries(terms.trend, { country: cc, mode: "standard", onCost }) : Promise.resolve(null),
    terms.forum ? forumSearch(terms.forum, { city: user.city, state: user.state, websiteUrl: user.websiteUrl, mode: "standard", onCost }) : Promise.resolve(null),
    igQuery ? instagramSearch(igQuery, { country: cc, mode: "standard", onCost }) : Promise.resolve(null),
  ])
  const raw: Raw[] = []
  for (const { m, tag } of ig) { const r = fromIgMedia(m, "hashtag", tag, null, null); if (r) raw.push(r) }
  for (const { r: rival, d } of rIg) {
    if (!d) continue
    for (const m of d.media) { const r = fromIgMedia(m, "rival", rival.name, d.username, d.followers); if (r) raw.push(r) }
  }
  for (const v of yt) { const r = fromYoutube(v, phrase ?? ""); if (r) raw.push(r) }
  for (const p of igGoogle ?? []) raw.push(fromIgSerp(p, igQuery ?? ""))
  raw.push(...ads)
  if (ig.length) sources.add("Instagram")
  if (igGoogle?.length) sources.add("Instagram (from Google)")
  if (rIg.some((x) => x.d?.media.length)) sources.add("your competitors’ Instagram")
  if (yt.length) sources.add("YouTube")
  if (ads.length) sources.add("the Meta Ad Library")
  if (tq?.rising.length) sources.add("Google Trends")
  if (threads?.length) sources.add("forums")

  // The owner's own handles never count as "your niche".
  const s = await db.user.findUnique({ where: { id: userId }, select: { websiteUrl: true } })
  const own = new Set<string>()
  if (s?.websiteUrl) {
    try {
      const r = await safeFetch(`https://${s.websiteUrl.replace(/^https?:\/\//, "")}`, { signal: AbortSignal.timeout(8000) })
      const links = r.ok ? socialLinks((await r.text()).slice(0, 800_000)) : {}
      for (const u of Object.values(links)) { const h = u.match(/\.com\/@?([A-Za-z0-9_.\-]+)/)?.[1]; if (h) own.add(h.toLowerCase()) }
    } catch { /* fine */ }
  }
  const top = rankNiche(raw, own).map((r) => ({ ...r, id: hash(r.url) }))
  // Off-niche posts (the writer says they're about something else) never get stored.
  const items = (await describe(top, user)).filter((i) => i.fit !== false)
  const at = new Date().toISOString()
  const rivalsIg: RivalIg[] = rIg.flatMap(({ r: rival, d }) => d ? [{
    name: rival.name, username: d.username, followers: d.followers, mediaCount: d.mediaCount, at,
    posts: d.media.slice(0, 12).map((m) => ({ url: m.url, type: m.product ?? m.type, likes: m.likes, comments: m.comments, views: m.views, postedAt: m.postedAt })),
  }] : [])
  // Trending: rising Google searches + active forum threads, gated in code, then one cheap writer
  // pass for the niche verdict and the owner's angle (numbers checked against each fact).
  const where = COUNTRY_NAME[cc]
  const risingRaw = terms.trend && tq ? risingGate(tq.rising, { term: terms.trend, ownName: user.businessName }) : []
  const rising0: RisingItem[] = risingRaw.map((q) => ({ id: hash(`rise:${cc}:${q.query.toLowerCase()}`), query: q.query, value: q.value, breakout: isBreakout(q.value), geo: cc, where, url: trendsUrl(q.query, cc), fact: riseFact(q, where), angle: "" }))
  const forums0: ForumItem[] = forumGate(threads ?? []).map((t) => ({ id: hash(`forum:${t.url}`), url: t.url, title: t.title, site: t.site, community: t.community, replies: t.replies, ageDays: t.ageDays, line: threadLine(t), fact: forumFact(t), angle: "" }))
  const verdicts = await describeTrends([...rising0.map((r) => ({ id: r.id, kind: "search" as const, fact: r.fact })), ...forums0.map((f) => ({ id: f.id, kind: "forum" as const, fact: f.fact }))], user)
  const withVerdict = <T extends { id: string; fact: string; angle: string; fit?: boolean }>(x: T): T => { const v = verdicts.get(x.id); return v ? { ...x, fit: v.fits, angle: v.angle } : x }
  const rising = rising0.map(withVerdict).filter((r) => r.fit !== false).slice(0, 5)
  const forums = forums0.map(withVerdict).filter((f) => f.fit !== false).slice(0, 4)

  return {
    terms: [...(st.can.hashtags ? terms.hashtags.map((h) => `#${h}`) : []), ...terms.keywords], sources: [...sources], items, instagram: igState(st), rivalsIg,
    rising, forums, trendTerm: terms.trend, forumQuery: terms.forum, cost: Math.round(cost * 100000) / 100000,
  }
}

const TrendSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    fits: z.boolean().describe("true only if this search or thread is about this business's own service and customers; false for another company's product or brand name, a far away city, or an unrelated meaning"),
    angle: z.string().describe("One sentence to the owner: the post they could make about their own business that answers this. Never copy the thread title."),
  })),
})

/** Haiku: niche verdict + the owner's angle per rising search / thread. An angle with a number not in its fact is dropped. */
async function describeTrends(list: { id: string; kind: "search" | "forum"; fact: string }[], u: Biz): Promise<Map<string, { fits: boolean; angle: string }>> {
  const out = new Map<string, { fits: boolean; angle: string }>()
  if (!list.length) return out
  try {
    const msg = await anthropic.messages.parse({
      model: HAIKU,
      max_tokens: 1500,
      output_config: { format: zodOutputFormat(TrendSchema) },
      messages: [{ role: "user", content: `A ${u.businessType ?? "small business"}${u.city ? ` in ${u.city}${u.state ? `, ${u.state}` : ""}` : ""}${u.businessName ? ` (${u.businessName})` : ""} wants to post about what is trending in its niche.
For each item say whether it really fits this business ("fits"), and write "angle": one plain sentence to the owner, using "you", for a post about their own business that answers it. Use no numbers except ones in that item's FACT. Never say "best", "#1", "leading" or "viral". No dashes.

${list.map((x) => `ID: ${x.id}\nKIND: ${x.kind === "search" ? "a Google search that is rising" : "a forum thread people are replying to"}\nFACT: ${x.fact}`).join("\n\n")}` }],
    })
    const byId = new Map(list.map((x) => [x.id, x]))
    for (const v of msg.parsed_output?.items ?? []) {
      const src = byId.get(v.id)
      if (!src) continue
      const allowed = new Set(numbers(src.fact))
      const a = v.angle.trim().replace(/\s+/g, " ").slice(0, 240)
      const okAngle = a && !numbers(a).some((x) => !allowed.has(x)) && !/\b(best|#1|leading|viral)\b/i.test(a) && !/[—–]/.test(a)
      out.set(v.id, { fits: v.fits, angle: okAngle ? a : "" })
    }
  } catch (err) {
    console.error("[niche] trends describe", err instanceof Error ? err.message : err)
  }
  return out
}

export async function latestNichePosts(userId: string): Promise<(NichePosts & { rowId: string }) | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: NICHE }, orderBy: { createdAt: "desc" }, select: { id: true, metadata: true } })
  const m = row?.metadata as NichePosts | null
  if (!row || !m || m.v !== 1) return null
  // A run that never finished (deploy, crash) counts as failed.
  if (m.status === "running" && Date.now() - Date.parse(m.at) > RUN_STALE_MS) return { ...m, status: "failed", rowId: row.id }
  return { ...m, rowId: row.id }
}

/** The last finished result (a newer run may still be going). */
export async function lastReadyNichePosts(userId: string): Promise<NichePosts | null> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: NICHE }, orderBy: { createdAt: "desc" }, take: 3, select: { metadata: true } })
  const found = rows.map((r) => r.metadata as NichePosts | null).find((m) => m?.v === 1 && m.status === "ready") ?? null
  // Every reader (Research, the Briefing teaser, the chat, "Make my version") gets the same list:
  // nothing older than 90 days is ever shown as trending, whatever an older look stored.
  return found ? { ...found, items: stillTrending(found.items ?? [], found.at) } : null
}

export const nicheFresh = (p: Pick<NichePosts, "at" | "status"> | null) => !!p && p.status === "ready" && Date.now() - Date.parse(p.at) < FRESH_MS

const inFlight = new Set<string>()

/**
 * Refresh this brand's niche posts unless they're fresh (or a run is going).
 * `minAgeMs` lets the owner's "Refresh" re-run sooner than weekly, but never more than once a day.
 */
export async function refreshNichePosts(userId: string, opts: { minAgeMs?: number } = {}): Promise<NichePosts | null> {
  if (inFlight.has(userId)) return null
  if (!nicheEnabled() && (await igAccess(userId)).state !== "on") return null
  const cur = await latestNichePosts(userId)
  if (cur?.status === "running") return null
  // A failed run (actor down, no results) isn't retried on every thread open.
  if (cur?.status === "failed" && Date.now() - Date.parse(cur.at) < 6 * 3_600_000) return null
  const minAge = Math.max(opts.minAgeMs ?? FRESH_MS, DAY)
  if (cur && cur.status === "ready" && Date.now() - Date.parse(cur.at) < minAge) return cur
  inFlight.add(userId)
  const start: NichePosts = { v: 1, status: "running", at: new Date().toISOString(), terms: [], sources: [], items: [] }
  const row = await db.mockActivity.create({ data: { userId, type: NICHE, title: "Looked at what’s working in your niche", metadata: start as object } })
  try {
    const out: NichePosts = { ...start, status: "ready", at: new Date().toISOString(), ...(await build(userId)) }
    await db.mockActivity.update({ where: { id: row.id }, data: { metadata: out as object } })
    return out
  } catch (err) {
    console.error("[niche] build failed", err instanceof Error ? err.message : err)
    await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...start, status: "failed" } as object } }).catch(() => null)
    return null
  } finally {
    inFlight.delete(userId)
  }
}

/** Fire-and-forget refresh (thread open, Refresh chip). Usage is counted for this brand. */
export function startNicheRefresh(userId: string, opts: { minAgeMs?: number } = {}): void {
  if (inFlight.has(userId)) return
  void runAsUser(userId, () => refreshNichePosts(userId, opts)).catch((err) => console.error("[niche] refresh", err))
}

export const nicheRunning = (userId: string) => inFlight.has(userId)

/**
 * Compact facts for the weekly plan (lib/agent/week.ts): one line per item, built only from the
 * stored metrics, so the plan's number check applies to them like any other fact.
 */
export async function nicheFacts(userId: string): Promise<{ key: string; text: string }[]> {
  const p = await lastReadyNichePosts(userId)
  if (!p || Date.now() - Date.parse(p.at) > 14 * DAY) return []
  return p.items.slice(0, 5).map((i) => ({
    key: `niche:${i.id}`,
    text: `${i.platform === "meta_ad" ? "An ad" : i.platform === "youtube" ? "A YouTube video" : `A ${PLATFORM_LABEL[i.platform]} post`}${i.handle ? ` by ${i.handle}` : ""} in your niche (${metricLine(i)}): ${i.about}${i.why ? ` Why it works: ${i.why}` : ""}`,
  }))
}

/**
 * Rising Google searches and active forum threads as facts (week plan, insights ideas, ad plans):
 * `trend:rise:<id>` / `trend:forum:<id>`. The text carries the only numbers a writer may use, so
 * the usual number check applies. Only from a look in the last 14 days.
 */
export async function trendFacts(userId: string): Promise<{ key: string; text: string }[]> {
  const p = await lastReadyNichePosts(userId)
  if (!p || Date.now() - Date.parse(p.at) > 14 * DAY) return []
  return [
    ...(p.rising ?? []).slice(0, 3).map((r) => ({ key: `trend:rise:${r.id}`, text: r.fact })),
    ...(p.forums ?? []).slice(0, 2).map((f) => ({ key: `trend:forum:${f.id}`, text: f.fact })),
  ]
}

/** What the thread shows. `kick` starts a background refresh when the last one is over a week old. */
export async function nicheView(userId: string, opts: { kick?: boolean } = {}): Promise<{ enabled: boolean; latest: NichePosts | null; ready: NichePosts | null; running: boolean; instagram: InstagramState }> {
  const instagram = igState(await igAccess(userId))
  if (!nicheEnabled() && instagram !== "on") return { enabled: false, latest: null, ready: null, running: false, instagram }
  const latest = await latestNichePosts(userId)
  const ready = latest?.status === "ready" ? latest : await lastReadyNichePosts(userId)
  let running = inFlight.has(userId) || latest?.status === "running"
  const failedRecently = latest?.status === "failed" && Date.now() - Date.parse(latest.at) < 6 * 3_600_000
  if (opts.kick && !running && !failedRecently && !nicheFresh(ready)) {
    startNicheRefresh(userId)
    running = true
  }
  return { enabled: true, latest, ready, running, instagram }
}
