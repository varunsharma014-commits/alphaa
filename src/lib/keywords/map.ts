// Keyword-to-page map and cannibalisation (SEO tree "Keyword mapping"). From Search Console
// query+page rows: which ONE page should own each search, and which searches are split across two
// or more of the owner's pages so they compete with each other. Pure; the rows come from
// lib/gsc.ts getQueryPageRows.
import type { QueryPageRow } from "@/lib/gsc"

export type MapEntry = { query: string; page: string; clicks: number; impressions: number; position: number }
export type Cannibal = {
  query: string
  /** Total impressions across the competing pages. */
  impressions: number
  /** The page that should own it: most clicks, then best position. */
  owner: string
  /** The others, which should link to the owner or be merged into it. */
  others: { page: string; clicks: number; impressions: number; position: number }[]
  fix: string
}

const norm = (u: string) => u.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase()
const q = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()

/** The best page per query (most clicks, then most impressions, then best position). */
export function keywordMap(rows: QueryPageRow[], minImpressions = 5): MapEntry[] {
  const best = new Map<string, MapEntry>()
  for (const r of rows) {
    if (r.impressions < minImpressions) continue
    const k = q(r.query)
    const cur = best.get(k)
    const better = !cur || r.clicks > cur.clicks || (r.clicks === cur.clicks && (r.impressions > cur.impressions || (r.impressions === cur.impressions && r.position < cur.position)))
    if (better) best.set(k, { query: k, page: norm(r.page), clicks: r.clicks, impressions: r.impressions, position: r.position })
  }
  return [...best.values()].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
}

/**
 * Searches where two or more pages of the site each get a real share (each at least `minShare` of
 * the query's impressions and `minImpressions` themselves). Most impressions first.
 */
export function cannibalised(rows: QueryPageRow[], o: { minImpressions?: number; minShare?: number } = {}): Cannibal[] {
  const minImp = o.minImpressions ?? 20
  const minShare = o.minShare ?? 0.2
  const by = new Map<string, Map<string, QueryPageRow>>()
  for (const r of rows) {
    const m = by.get(q(r.query)) ?? new Map<string, QueryPageRow>()
    const key = norm(r.page)
    const prev = m.get(key)
    m.set(key, prev ? { ...prev, clicks: prev.clicks + r.clicks, impressions: prev.impressions + r.impressions, position: Math.min(prev.position, r.position) } : { ...r, page: key })
    by.set(q(r.query), m)
  }
  const out: Cannibal[] = []
  for (const [query, pages] of by) {
    const list = [...pages.values()]
    const total = list.reduce((n, p) => n + p.impressions, 0)
    const real = list.filter((p) => p.impressions >= minImp && p.impressions / total >= minShare)
    if (real.length < 2) continue
    real.sort((a, b) => b.clicks - a.clicks || a.position - b.position)
    const [owner, ...others] = real
    out.push({
      query,
      impressions: total,
      owner: owner.page,
      others: others.map((p) => ({ page: p.page, clicks: p.clicks, impressions: p.impressions, position: p.position })),
      fix: `${others.length + 1} of your pages compete for “${query}”. Keep ${owner.page} as the one page for it: link the other${others.length > 1 ? "s" : ""} to it, or fold ${others.length > 1 ? "them" : "it"} in.`,
    })
  }
  return out.sort((a, b) => b.impressions - a.impressions)
}
