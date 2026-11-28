// What the owner's top 3 real competitors pay for, refreshed monthly per brand ("Look again" at most
// once a day), stored as one MockActivity row (type competitor_intel):
//   1. Google searches they bid on: DataForSEO Labs ranked_keywords (paid), 20 rows each, ~$0.012
//      per competitor (lib/dataforseo.ts paidKeywordsForDomain).
//   2. Their Meta (Facebook / Instagram) and LinkedIn ads: ScrapeCreators ad libraries
//      (lib/scrapecreators.ts), only when SCRAPECREATORS_API_KEY is set. Meta: page search (skipped
//      when last month's page id is known) + active ads = 1-2 credits; LinkedIn: 1 credit.
//      Per ad I keep facts only (advertiser, platforms, start date, days running, format, library
//      link) plus MY one-line paraphrase of the angle (Haiku 4.5, one call). Never their images,
//      video or ad copy.
// Both count on data_usd. Shared by Research → Competitors, the ad plan and the Ads page.
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { relevantCompetitors } from "@/lib/competitor-relevance"
import { dataforseoConfigured, paidKeywordsForDomain } from "@/lib/dataforseo"
import { fbCompanyAds, fbSearchCompanies, linkedinAdsSearch, scrapecreatorsConfigured, usdPerCredit } from "@/lib/scrapecreators"
import { countryOf } from "@/lib/metaads/rules"
import { runAsUser } from "@/lib/usage"
import {
  COMPETITOR_INTEL, parseFbAds, parseLinkedinAds, pickFbPage, refreshDue, sameAdvertiser,
  type CompetitorIntel, type CompetitorKeywords, type RawSocialAd, type SocialAd,
} from "./competitor-intel-rows"

export * from "./competitor-intel-rows"

const anthropic = claudeFor("competitor-intel")
const TOP = 3
const KW_ROWS = 20
const ADS_PER = 6

const hostOf = (u: string) => { try { return new URL(u.startsWith("http") ? u : `https://${u}`).hostname.replace(/^www\./, "").toLowerCase() } catch { return u.toLowerCase() } }
const nameOf = (c: { name: string | null; url: string }) => (c.name?.trim() || hostOf(c.url).split(".")[0]).slice(0, 80)

export async function latestIntel(userId: string): Promise<CompetitorIntel | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: COMPETITOR_INTEL }, orderBy: { createdAt: "desc" }, select: { metadata: true } })
  return (row?.metadata as CompetitorIntel | null) ?? null
}
/** The newest finished pull (a running one keeps showing the last). */
export async function readyIntel(userId: string): Promise<CompetitorIntel | null> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: COMPETITOR_INTEL }, orderBy: { createdAt: "desc" }, take: 3, select: { metadata: true } })
  return (rows.map((r) => r.metadata as CompetitorIntel | null).find((m) => m?.status === "ready")) ?? null
}

const inFlight = new Set<string>()
export const intelRunning = (userId: string) => inFlight.has(userId)

/** Turned on at all: DataForSEO or ScrapeCreators is configured. */
export const intelConfigured = () => dataforseoConfigured() || scrapecreatorsConfigured()

/**
 * Starts a refresh in the background when due (monthly; `force` = "Look again", at most once a
 * day). Returns false when not due, already running or nothing is configured.
 */
export async function startIntel(userId: string, opts: { force?: boolean } = {}): Promise<boolean> {
  if (!intelConfigured() || inFlight.has(userId)) return false
  const last = await latestIntel(userId).catch(() => null)
  if (last && !refreshDue(last.at, !!opts.force)) return false
  inFlight.add(userId)
  void runAsUser(userId, () => refresh(userId, last))
    .catch((err) => console.error("[competitor-intel]", err instanceof Error ? err.message : err))
    .finally(() => inFlight.delete(userId))
  return true
}

/** One-line paraphrases of each ad's angle, in my words. Index → line ("" = skip). */
async function paraphrase(ads: RawSocialAd[]): Promise<string[]> {
  const withText = ads.map((a, i) => ({ a, i })).filter((x) => x.a.text.length >= 12)
  if (!withText.length) return ads.map(() => "")
  try {
    const res = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 1200,
      messages: [{ role: "user", content: `Below are competitors' ads. For each, write ONE short line (under 110 characters) naming the angle or hook it uses, in your own plain words, e.g. "Leads with a first-visit discount" or "Shows the owner talking to camera about wait times". Never quote or copy their wording, never include prices, names or claims from the ad as facts. No dashes. Return ONLY JSON: {"lines": ["…", …]} with ${withText.length} strings in order.

${withText.map((x, k) => `Ad ${k + 1} (${x.a.platform === "meta" ? "Facebook/Instagram" : "LinkedIn"}, ${x.a.format}): ${x.a.text}`).join("\n")}` }],
    })
    const raw = res.content.find((c) => c.type === "text")
    const txt = raw && raw.type === "text" ? raw.text : ""
    const parsed = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1)) as { lines?: unknown[] }
    const out = ads.map(() => "")
    withText.forEach(({ i }, k) => { const l = parsed.lines?.[k]; out[i] = typeof l === "string" ? l.replace(/\s+[-–—]\s+/g, ", ").replace(/["“”]/g, "").trim().slice(0, 140) : "" })
    return out
  } catch (err) {
    console.error("[competitor-intel] paraphrase", err instanceof Error ? err.message : err)
    return ads.map(() => "")
  }
}

async function refresh(userId: string, last: CompetitorIntel | null): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, state: true } })
  if (!user) return
  const all = await db.competitor.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, take: 30, select: { name: true, url: true, crawlData: true } })
  const comps = (await relevantCompetitors(userId, all)).slice(0, TOP).map((c) => ({ name: nameOf(c), host: hostOf(c.url) }))
  const start: CompetitorIntel = { v: 1, at: new Date().toISOString(), status: "running", keywords: last?.keywords ?? null, social: last?.social ?? null, pages: last?.pages, costUsd: 0 }
  const row = await db.mockActivity.create({ data: { userId, type: COMPETITOR_INTEL, title: "Checked what your competitors pay for", metadata: start as object } })
  try {
    await pull(userId, row.id, comps, countryOf(user.state) ?? "US", last)
  } catch (err) {
    // Keep last month's data visible and let "Look again" retry tomorrow.
    console.error("[competitor-intel] refresh", err instanceof Error ? err.message : err)
    await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...start, status: "ready" } as object } }).catch(() => null)
  }
}

async function pull(userId: string, rowId: string, comps: { name: string; host: string }[], country: string, last: CompetitorIntel | null): Promise<void> {
  let cost = 0
  const notes: string[] = []

  // 1. Paid Google keywords (Labs). A failed lookup keeps last month's row for that competitor.
  let keywords: CompetitorKeywords[] | null = null
  if (dataforseoConfigured() && comps.length) {
    keywords = []
    for (const c of comps) {
      const r = await paidKeywordsForDomain(c.host, { country: country.toLowerCase(), limit: KW_ROWS })
      if (r) { cost += 0.01 + r.keywords.length * 0.0001; keywords.push({ competitor: c.name, host: c.host, ...r }) }
      else { const prev = last?.keywords?.find((k) => k.host === c.host); if (prev) keywords.push(prev) }
    }
  }

  // 2. Meta + LinkedIn ads (ScrapeCreators).
  let social: SocialAd[] | null = null
  const pages: Record<string, string> = { ...(last?.pages ?? {}) }
  if (scrapecreatorsConfigured() && comps.length) {
    const raw: (RawSocialAd & { competitor: string })[] = []
    for (const c of comps) {
      let pageId: string | null = pages[c.host] ?? null
      if (!pageId) {
        const s = await fbSearchCompanies(c.name)
        cost += s.credits * usdPerCredit()
        pageId = pickFbPage(s.data, c)
        if (pageId) pages[c.host] = pageId
      }
      if (pageId) {
        const r = await fbCompanyAds(pageId, { country })
        cost += r.credits * usdPerCredit()
        raw.push(...parseFbAds(r.data).sort((a, b) => (b.daysRunning ?? 0) - (a.daysRunning ?? 0)).slice(0, ADS_PER).map((a) => ({ ...a, competitor: c.name })))
      }
      const li = await linkedinAdsSearch(c.name, { countries: country })
      cost += li.credits * usdPerCredit()
      // The search is by name: keep only ads whose advertiser is this competitor.
      raw.push(...parseLinkedinAds(li.data).filter((a) => sameAdvertiser(a.advertiser, c)).sort((a, b) => (b.daysRunning ?? 0) - (a.daysRunning ?? 0)).slice(0, ADS_PER).map((a) => ({ ...a, competitor: c.name })))
    }
    const lines = await paraphrase(raw)
    // Their copy (`text`) is dropped here: only the paraphrase is stored.
    social = raw.map(({ text: _text, ...a }, i) => ({ ...a, angle: lines[i] ?? "" }))
  }

  const out: CompetitorIntel = { v: 1, at: new Date().toISOString(), status: "ready", keywords, social, pages, costUsd: Math.round(cost * 10000) / 10000, ...(notes.length ? { notes } : {}) }
  await db.mockActivity.update({ where: { id: rowId }, data: { metadata: out as object } })
}
