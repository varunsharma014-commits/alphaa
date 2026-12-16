// Weekly keyword map from Search Console (query + page rows). One "keyword_map" MockActivity row per
// window end, read by lib/agent/seo-notes.ts. Called from the integrations sync where GSC is connected.
import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { getQueryPageRows, gscWindows } from "@/lib/gsc"
import type { StoredIntegration } from "@/lib/google"
import { cannibalised, keywordMap, type Cannibal, type MapEntry } from "@/lib/keywords/map"

export const KEYWORD_MAP = "keyword_map"
export type KeywordMapSnap = { at: string; site: string; end: string; map: MapEntry[]; cannibal: Cannibal[] }

export async function syncKeywordMap(userId: string, integ: StoredIntegration & { gscSiteUrl: string }): Promise<number> {
  const { cur } = gscWindows()
  const rows = await getQueryPageRows(integ, cur, 1000)
  const snap: KeywordMapSnap = { at: new Date().toISOString(), site: integ.gscSiteUrl, end: cur.end, map: keywordMap(rows).slice(0, 40), cannibal: cannibalised(rows).slice(0, 10) }
  const metadata = snap as unknown as Prisma.InputJsonValue
  const existing = await db.mockActivity.findFirst({ where: { userId, type: KEYWORD_MAP, metadata: { path: ["end"], equals: cur.end } }, select: { id: true } })
  if (existing) await db.mockActivity.update({ where: { id: existing.id }, data: { metadata } })
  else await db.mockActivity.create({ data: { userId, type: KEYWORD_MAP, title: "Mapped each search to the page Google shows for it", metadata } })
  return snap.map.length
}

export async function latestKeywordMap(userId: string, maxAgeDays = 14): Promise<KeywordMapSnap | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: KEYWORD_MAP, createdAt: { gte: new Date(Date.now() - maxAgeDays * 86_400_000) } }, orderBy: { createdAt: "desc" }, select: { metadata: true } })
  return (row?.metadata as unknown as KeywordMapSnap | null) ?? null
}
