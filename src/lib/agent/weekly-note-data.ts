// Real counts for the quiet-week note (lib/agent/weekly-note.ts): finished work waiting for an OK,
// approvals a missing connection holds back, and what is connected. DB reads only, no AI.
import { db } from "@/lib/db"
import { hasMarketing } from "@/lib/billing"
import { connState, waitingView } from "@/lib/needs"
import type { QuietFacts } from "./weekly-note"

const DAY = 86_400_000

export async function quietFacts(userId: string, week: { out: number; checked: boolean; named: string[] }): Promise<QuietFacts | null> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return null
  const now = Date.now()
  const [st, gbp, social, site] = await Promise.all([
    connState(user, { canConnect: true }),
    db.gbpPost.count({ where: { userId, status: "draft", createdAt: { gte: new Date(now - 14 * DAY) } } }),
    db.mockActivity.findMany({ where: { userId, type: "social_post", createdAt: { gte: new Date(now - 45 * DAY) } }, select: { metadata: true }, take: 200 }),
    db.mockActivity.findMany({ where: { userId, type: "post_draft", createdAt: { gte: new Date(now - 60 * DAY) } }, select: { metadata: true }, take: 200 }),
  ])
  const status = (r: { metadata: unknown }) => (r.metadata as { status?: string } | null)?.status
  const groups = await waitingView(user, st).catch(() => [])
  const top = [...groups].sort((a, b) => b.items.length - a.items.length)[0] ?? null
  return {
    ...week,
    // Social and Google posts are on every paid plan (2026-12-24): Free never asks to approve or connect them.
    posts: hasMarketing(user) ? gbp + social.filter((r) => status(r) === "draft").length : 0,
    pages: site.filter((r) => status(r) === "ready").length,
    held: top?.items.length ?? 0,
    heldThing: top?.need.thing ?? null,
    site: st.site,
    posting: st.social || st.google,
  }
}
