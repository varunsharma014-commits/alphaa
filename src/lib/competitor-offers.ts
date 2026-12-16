// Competitor offer and price changes (docs/marketing-tree/08 §3.2: price, offer). Reads each
// competitor's home page and its pricing or offers page with a plain fetch (no paid search call,
// so nothing here changes between Standard and Live), keeps the last read per site, and reports
// only what changed on the page. The first read is the baseline: it reports nothing as "new".
import { db } from "@/lib/db"
import { safeFetch } from "@/lib/safe-fetch"
import { relevantCompetitors, hostOf } from "@/lib/competitor-relevance"
import { diffOffers, mergeOffers, offersYouLack, readOffers, type OfferSnapshot } from "@/lib/competitor-offers-rules"

export const OFFERS_TYPE = "competitor_offers"
const EXTRA = ["/pricing", "/plans", "/offers", "/specials", "/services"]
const WEEK = 6 * 86_400_000

async function page(url: string): Promise<string> {
  try {
    const r = await safeFetch(url, { headers: { "user-agent": "AgentWinnieBot/1.0 (+https://agentwinnie.ai)" }, signal: AbortSignal.timeout(6000) })
    return r.ok ? (await r.text()).slice(0, 1_500_000) : ""
  } catch { return "" }
}

async function read(url: string): Promise<OfferSnapshot | null> {
  const base = url.startsWith("http") ? url : `https://${url}`
  let origin: string
  try { origin = new URL(base).origin } catch { return null }
  const urls = [base, ...EXTRA.map((p) => origin + p)]
  const htmls = await Promise.all(urls.map(page))
  const parts = htmls.map((h, i) => (h ? readOffers(h, urls[i]) : null)).filter((x): x is OfferSnapshot => !!x)
  return parts.length ? mergeOffers(parts) : null
}

export type OfferReport = { competitor: string; host: string; changes: string[]; lacking: string[]; at: string }

/** Read up to 5 competitors (each at most once a week), save the read, and return what changed. */
export async function refreshCompetitorOffers(userId: string, o: { force?: boolean } = {}): Promise<OfferReport[]> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, businessName: true, businessType: true, city: true, state: true, websiteUrl: true } })
  if (!user) return []
  const rows = await db.competitor.findMany({ where: { userId }, select: { url: true, name: true, crawlData: true }, take: 30 })
  const real = (await relevantCompetitors(user, rows).catch(() => [])).slice(0, 5)
  if (!real.length) return []
  const last = await db.mockActivity.findMany({ where: { userId, type: OFFERS_TYPE }, orderBy: { createdAt: "desc" }, take: 60, select: { metadata: true, createdAt: true } })
  const byHost = new Map<string, { snap: OfferSnapshot; at: number }>()
  for (const l of last) { const m = l.metadata as { host?: string; snap?: OfferSnapshot } | null; if (m?.host && m.snap && !byHost.has(m.host)) byHost.set(m.host, { snap: m.snap, at: l.createdAt.getTime() }) }
  const own = user.websiteUrl ? await read(user.websiteUrl).catch(() => null) : null
  const out: OfferReport[] = []
  for (const c of real) {
    const host = hostOf(c.url)
    if (!host) continue
    const prev = byHost.get(host)
    if (prev && !o.force && Date.now() - prev.at < WEEK) continue
    const snap = await read(c.url)
    if (!snap) continue
    const name = c.name?.trim() || host
    await db.mockActivity.create({ data: { userId, type: OFFERS_TYPE, title: `Read ${name}’s price and offers`, metadata: { host, name, snap } as object } })
    const changes = diffOffers(name, prev?.snap ?? null, snap).map((x) => x.text)
    const lacking = offersYouLack(name, own, snap)
    if (changes.length || lacking.length) out.push({ competitor: name, host, changes: changes.slice(0, 4), lacking, at: snap.at })
  }
  return out
}

/** The last stored changes without fetching anything (for chat and the page). */
export async function lastOfferChanges(userId: string): Promise<{ competitor: string; prices: number; offers: string[]; at: string }[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: OFFERS_TYPE }, orderBy: { createdAt: "desc" }, take: 30, select: { metadata: true } })
  const seen = new Set<string>()
  const out: { competitor: string; prices: number; offers: string[]; at: string }[] = []
  for (const r of rows) {
    const m = r.metadata as { host?: string; name?: string; snap?: OfferSnapshot } | null
    if (!m?.host || !m.snap || seen.has(m.host)) continue
    seen.add(m.host)
    out.push({ competitor: m.name ?? m.host, prices: m.snap.prices.length, offers: m.snap.offers.slice(0, 5), at: m.snap.at })
  }
  return out
}
