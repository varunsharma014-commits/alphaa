// Competitor ad rows for the ad plan, the pure part (lib/ad-strategy/competitor-ads.ts fetches).
import type { TransparencyAd } from "@/lib/dataforseo-parse"

const DAY = 86_400_000

export type CompetitorAd = {
  page: string
  /** The ad's own words read from Google's picture of it; "" when they couldn't be read (video, image ads). */
  text: string
  title: string | null
  format: "text" | "video" | "image" | "carousel" | "other"
  since: string | null
  daysRunning: number | null
  url: string
  /** Where it runs. Older plans (before 2026-11-28) only had Meta ads and no platform. */
  platform?: "google" | "meta" | "linkedin"
  /** Meta / LinkedIn (ScrapeCreators, lib/competitor-intel.ts): MY one-line paraphrase of the angle; `text` stays "". */
  angle?: string
  /** Ran 30+ days: probably working. */
  working?: boolean
  /** The advertiser's verified name on Google. */
  advertiser?: string | null
  lastShown?: string | null
}

/** Why the plan has no Meta ads of competitors (shown with the plan when ScrapeCreators isn't on). */
export const META_ADS_NOTE = "I can’t see your competitors’ Facebook and Instagram ads: Meta only shares political ads in the US and Canada. Your Meta ads use the hook types that work best in your industry instead."


/** Still running = Google showed it in the last 30 days. Newest first. */
export function activeAds(ads: TransparencyAd[], now = Date.now()): TransparencyAd[] {
  return ads
    .filter((a) => a.lastShown && now - Date.parse(a.lastShown) < 30 * DAY)
    .sort((a, b) => Date.parse(b.firstShown ?? "0") - Date.parse(a.firstShown ?? "0"))
}

/** A stored ScrapeCreators ad (lib/competitor-intel-rows SocialAd) as a plan row: facts + my paraphrase only. */
export function fromSocialAd(a: { competitor: string; advertiser: string; platform: "meta" | "linkedin"; since: string | null; daysRunning: number | null; format: string; url: string; angle: string; working: boolean }): CompetitorAd {
  const format = (["text", "video", "image", "carousel"].includes(a.format) ? a.format : "other") as CompetitorAd["format"]
  return { page: a.competitor, text: "", title: null, format, since: a.since, daysRunning: a.daysRunning, url: a.url, platform: a.platform, advertiser: a.advertiser || null, angle: a.angle, working: a.working }
}

export function toCompetitorAd(a: TransparencyAd, page: string, text: string): CompetitorAd {
  const start = a.firstShown ? Date.parse(a.firstShown) : NaN
  const end = a.lastShown ? Date.parse(a.lastShown) : NaN
  return {
    page, text: text.replace(/\s+/g, " ").trim().slice(0, 400), title: null, format: a.format,
    since: Number.isFinite(start) ? new Date(start).toISOString().slice(0, 10) : null,
    daysRunning: Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.floor((end - start) / DAY)) : null,
    url: a.url, platform: "google", advertiser: a.advertiser, lastShown: a.lastShown,
  }
}
