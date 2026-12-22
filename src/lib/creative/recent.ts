// Which hook triggers won this brand's posts in the last 7 days (social posts + Google listing
// update drafts), for the weekly rotation in ./rotation.ts. Read only; never throws.
import { db } from "@/lib/db"
import { tally, type TriggerCounts } from "./rotation"

type Row = { metadata: unknown }

export async function recentTriggers(userId: string, days = 7): Promise<TriggerCounts> {
  try {
    const since = new Date(Date.now() - days * 86_400_000)
    const rows: Row[] = await db.mockActivity.findMany({ where: { userId, type: { in: ["social_post", "gbp_post_draft"] }, createdAt: { gte: since } }, select: { metadata: true }, orderBy: { createdAt: "desc" }, take: 60 })
    return tally(rows.map((r) => (r.metadata as { creative?: { picked?: { hookType?: string | null } } | null } | null)?.creative?.picked?.hookType ?? null))
  } catch {
    return {}
  }
}

/** The stop-scroll pattern of this brand's newest social post (never used twice in a row). Null when unknown. */
export async function lastPattern(userId: string): Promise<string | null> {
  try {
    const row: Row | null = await db.mockActivity.findFirst({ where: { userId, type: "social_post" }, select: { metadata: true }, orderBy: { createdAt: "desc" } })
    return (row?.metadata as { creative?: { picked?: { visual?: { pattern?: string | null } | null } } | null } | null)?.creative?.picked?.visual?.pattern ?? null
  } catch {
    return null
  }
}
