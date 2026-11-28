// Publishers for calendar times that aren't covered by an existing 10-minute cron:
//   Google listing posts: due GbpPosts (status "scheduled") at their exact time, not only at the
//     13:00 UTC gbp-posts runs. The gbp-posts cron calls the same function (one run at a time).
// Customer emails are not here: the business’s own email platform sends them (2026-11-28).
// Run by /api/cron/due every 10 minutes.
import { db } from "@/lib/db"
import { approveGbpPost } from "@/lib/approvals"

let gbpRun: Promise<{ due: number; posted: number }> | null = null

export function publishDueGbpPosts(): Promise<{ due: number; posted: number }> {
  if (gbpRun) return gbpRun
  gbpRun = (async () => {
    const due = await db.gbpPost.findMany({ where: { status: "scheduled", scheduledFor: { lte: new Date() } }, select: { id: true, userId: true }, take: 200 })
    let posted = 0
    for (const p of due) {
      const r = await approveGbpPost(p.userId, p.id).catch(() => ({ ok: false as const, error: "error" }))
      if (r.ok) posted++
      else await db.gbpPost.updateMany({ where: { id: p.id, status: "scheduled" }, data: { status: "draft" } }).catch(() => null)
    }
    return { due: due.length, posted }
  })().finally(() => { gbpRun = null })
  return gbpRun
}
