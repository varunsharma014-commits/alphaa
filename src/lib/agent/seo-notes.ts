// The SEO / AI-answer lines for the weekly note and the Briefing: how last weeks' pages did when I
// re-asked the AIs, searches where two of the owner's pages compete, and the off-site jobs only the
// owner can do. First person, plain, one next step each (docs/voice-guide.md). Real data only.
// Pure core `seoNoteLines` (tests: scripts/test-tree-a.ts); `seoNotes(userId)` reads the data.
import { db } from "@/lib/db"
import { topicRechecks, type TopicRecheck } from "@/lib/seo/topic-recheck"
import { entityTodos, type BizFacts } from "@/lib/agent/entity-todos"
import { latestKeywordMap } from "@/lib/keywords/sync"
import type { Cannibal } from "@/lib/keywords/map"

const path = (u: string) => { try { return new URL(u).pathname || "/" } catch { return u } }

export type SeoNoteInput = { rechecks: TopicRecheck[]; cannibal: Cannibal[]; todos: { title: string; how: string }[] }

/** At most 3 short lines: one re-check, one competing-pages, one owner job. */
export function seoNoteLines(i: SeoNoteInput): string[] {
  const out: string[] = []
  const r = i.rechecks.find((x) => x.line)
  if (r?.line) out.push(r.line)
  const c = i.cannibal[0]
  if (c) out.push(`Two of your pages compete for “${c.query}”. Link ${path(c.others[0].page)} to ${path(c.owner)} and Google has one clear page to show.`)
  const t = i.todos[0]
  if (t) out.push(`One job only you can do: ${t.title.charAt(0).toLowerCase()}${t.title.slice(1)}. ${t.how}`)
  return out
}

export async function seoNotes(userId: string): Promise<string[]> {
  const [user, rechecks, snap, gbp] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { city: true, businessType: true } }),
    topicRechecks(userId).catch(() => []),
    latestKeywordMap(userId).catch(() => null),
    db.integration.findFirst({ where: { userId, gmbLocationId: { not: null } }, select: { id: true } }).catch(() => null),
  ])
  if (!user) return []
  const biz: BizFacts = { local: !!user.city, hasGbp: !!gbp, hasReviews: !!gbp }
  return seoNoteLines({ rechecks, cannibal: snap?.cannibal ?? [], todos: entityTodos(biz, [], 1) })
}
