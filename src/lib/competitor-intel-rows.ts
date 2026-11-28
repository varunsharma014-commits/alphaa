// Competitor intel, the pure part (lib/competitor-intel.ts fetches and stores): ScrapeCreators ad
// library parsers, page matching, "probably working" flags and the refresh rules. No network.
import type { PaidKeyword } from "@/lib/dataforseo-parse"

const DAY = 86_400_000
export const COMPETITOR_INTEL = "competitor_intel"
/** Runs for 30+ days = the advertiser keeps paying for it, so it's probably working. */
export const WORKING_DAYS = 30

export type SocialPlatform = "meta" | "linkedin"

/** One competitor ad as stored: facts + OUR one-line paraphrase. Never their images, video or copy. */
export type SocialAd = {
  id: string
  competitor: string
  advertiser: string
  platform: SocialPlatform
  /** Where Meta shows it: ["facebook","instagram",…]; ["linkedin"] for LinkedIn. */
  where: string[]
  since: string | null
  daysRunning: number | null
  format: "video" | "image" | "carousel" | "text" | "other"
  /** The public ad library entry. */
  url: string
  /** My paraphrase of the angle/hook, written from the ad text (never the text itself). */
  angle: string
  working: boolean
}

/** Parsed ad before the paraphrase: `text` lives only in memory for the Haiku call. */
export type RawSocialAd = Omit<SocialAd, "angle" | "competitor"> & { text: string }

export type CompetitorKeywords = { competitor: string; host: string; total: number; keywords: PaidKeyword[]; estSpend: number | null; estClicks: number | null }

export type CompetitorIntel = {
  v: 1
  at: string
  status: "running" | "ready"
  /** Labs paid keywords per competitor (null = not checked: DataForSEO off). */
  keywords: CompetitorKeywords[] | null
  /** Meta + LinkedIn ads via ScrapeCreators (null = not checked: no key). */
  social: SocialAd[] | null
  /** Meta page ids found per competitor host (reused next month, saves a credit each). */
  pages?: Record<string, string>
  costUsd: number
  /** Endpoints that don't exist or failed, said plainly. */
  notes?: string[]
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

/** Unix seconds, unix ms, or a date string → ms. */
export function toMs(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v) && v > 0) return v < 1e11 ? v * 1000 : v
  if (typeof v === "string" && v.trim()) {
    if (/^\d+$/.test(v.trim())) return toMs(Number(v.trim()))
    const t = Date.parse(v)
    return Number.isFinite(t) ? t : null
  }
  return null
}

function span(start: number | null, end: number | null, active: boolean, now: number): { since: string | null; days: number | null } {
  if (start === null) return { since: null, days: null }
  const stop = active || end === null ? now : Math.min(end, now)
  return { since: new Date(start).toISOString().slice(0, 10), days: Math.max(0, Math.floor((stop - start) / DAY)) }
}

const fmt = (s: string | null): SocialAd["format"] => {
  const f = (s ?? "").toLowerCase()
  if (/video/.test(f)) return "video"
  if (/carousel|dco|multi/.test(f)) return "carousel"
  if (/image|photo|single/.test(f)) return "image"
  if (/text|message|conversation/.test(f)) return "text"
  return "other"
}

/** ScrapeCreators /v1/facebook/adLibrary/company/ads (`results`) or /search/ads (`searchResults`). */
export function parseFbAds(body: unknown, now = Date.now()): RawSocialAd[] {
  if (!isObj(body)) return []
  const list = arr(body.results).length ? arr(body.results) : arr(body.searchResults)
  const out: RawSocialAd[] = []
  for (const a of list) {
    if (!isObj(a)) continue
    const id = str(a.ad_archive_id) ?? str(a.adArchiveID)
    if (!id) continue
    const snap = isObj(a.snapshot) ? a.snapshot : {}
    const body0 = isObj(snap.body) ? str(snap.body.text) : str(snap.body)
    const cards = arr(snap.cards).filter(isObj)
    const text = [str(snap.title), body0, ...cards.slice(0, 2).map((c) => str(c.body) ?? str(c.title))].filter(Boolean).join(" · ")
    const active = a.is_active === true || a.isActive === true
    const { since, days } = span(toMs(a.start_date ?? a.startDate), toMs(a.end_date ?? a.endDate), active, now)
    const where = arr(a.publisher_platform ?? a.publisherPlatform).map((p) => String(p).toLowerCase()).filter(Boolean)
    out.push({
      id: `meta:${id}`, advertiser: (str(a.page_name) ?? str(a.pageName) ?? str(snap.page_name) ?? "").slice(0, 80), platform: "meta",
      where: where.length ? where : ["facebook"], since, daysRunning: days,
      format: cards.length > 1 ? "carousel" : fmt(str(snap.display_format)),
      url: `https://www.facebook.com/ads/library/?id=${encodeURIComponent(id)}`,
      text: text.replace(/\s+/g, " ").slice(0, 600), working: (days ?? 0) >= WORKING_DAYS,
    })
  }
  return out
}

/** ScrapeCreators /v1/linkedin/ads/search (`ads`). */
export function parseLinkedinAds(body: unknown, now = Date.now()): RawSocialAd[] {
  if (!isObj(body)) return []
  const out: RawSocialAd[] = []
  for (const a of arr(body.ads)) {
    if (!isObj(a)) continue
    const id = str(a.id)
    const url = str(a.url)
    if (!id && !url) continue
    const link = url && /^https:\/\/(www\.)?linkedin\.com\//.test(url) ? url : `https://www.linkedin.com/ad-library/detail/${encodeURIComponent(id ?? "")}`
    const start = toMs(a.startDate)
    const end = toMs(a.endDate)
    // LinkedIn gives no active flag: an ad with no end date (or one in the future) is treated as running.
    const active = end === null || end > now
    const { since, days } = span(start, end, active, now)
    const text = [str(a.headline), str(a.description)].filter(Boolean).join(" · ")
    out.push({
      id: `linkedin:${id ?? link}`, advertiser: (str(a.advertiser) ?? str(a.poster) ?? "").slice(0, 80), platform: "linkedin", where: ["linkedin"],
      since, daysRunning: days, format: fmt(str(a.adType) ?? str(a.creativeType)), url: link,
      text: text.replace(/\s+/g, " ").slice(0, 600), working: (days ?? 0) >= WORKING_DAYS,
    })
  }
  return out
}

export const nameKey = (x: string) => x.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "")
const stemOf = (host: string) => nameKey(host.replace(/^www\./, "").split(".")[0] ?? "")

/** True when an advertiser name belongs to this competitor (its name or its domain's first part). */
export function sameAdvertiser(advertiser: string, competitor: { name: string; host: string }): boolean {
  const a = nameKey(advertiser)
  if (a.length < 3) return false
  return [nameKey(competitor.name), stemOf(competitor.host)].filter((k) => k.length >= 3).some((k) => a === k || a.includes(k) || k.includes(a))
}

/** The Meta page for a competitor from /search/companies, only when the name clearly matches. */
export function pickFbPage(body: unknown, competitor: { name: string; host: string }): string | null {
  if (!isObj(body)) return null
  const rows = arr(body.searchResults).filter(isObj).filter((r) => r.page_is_deleted !== true)
  const hit = rows.find((r) => [str(r.name), str(r.page_alias), str(r.ig_username)].some((n) => n && sameAdvertiser(n, competitor)))
  return hit ? str(hit.page_id) : null
}

/** Monthly refresh, or "Look again" at most once a day. */
export function refreshDue(lastAt: string | null | undefined, force: boolean, now = Date.now()): boolean {
  const t = lastAt ? Date.parse(lastAt) : NaN
  if (!Number.isFinite(t)) return true
  return now - t >= (force ? 1 : 30) * DAY
}

/** Keywords for the ad plan: across competitors, deduped, minus anyone's brand name, biggest first. */
export function planKeywords(rows: CompetitorKeywords[], max = 15): (PaidKeyword & { competitors: string[] })[] {
  const stems = rows.flatMap((r) => [nameKey(r.competitor), stemOf(r.host)]).filter((k) => k.length >= 4)
  const by = new Map<string, PaidKeyword & { competitors: string[] }>()
  for (const r of rows) for (const k of r.keywords) {
    const flat = nameKey(k.keyword)
    if (stems.some((s) => flat.includes(s))) continue
    const prev = by.get(k.keyword)
    if (prev) { if (!prev.competitors.includes(r.competitor)) prev.competitors.push(r.competitor) } else by.set(k.keyword, { ...k, competitors: [r.competitor] })
  }
  return Array.from(by.values()).sort((a, b) => b.competitors.length - a.competitors.length || (b.volume ?? 0) - (a.volume ?? 0)).slice(0, max)
}
