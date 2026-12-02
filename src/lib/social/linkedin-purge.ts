// The daily LinkedIn storage-limit pass (rules: linkedin-retention.ts), run by /api/cron/social-stats.
// Member profile data is refreshed from LinkedIn before it turns 8 weeks old, or blanked when that
// isn't possible; post numbers older than 6 months are removed. Nothing else is touched.
import { db } from "@/lib/db"
import { api } from "./oauth"
import { dec } from "./store"
import { blankProfile, LI_ACTIVITY_DAYS, profileAction, stripOldLinkedInStats } from "./linkedin-retention"
import type { SocialAccount, SocialPost } from "./types"

type Stored = Omit<SocialAccount, "id">

export async function purgeLinkedIn(now = Date.now()): Promise<{ refreshed: number; blanked: number; stats: number }> {
  let refreshed = 0, blanked = 0, stats = 0

  const accounts = await db.mockActivity.findMany({ where: { type: "social_account", metadata: { path: ["platform"], equals: "linkedin" } }, select: { id: true, metadata: true }, take: 2000 })
  for (const row of accounts) {
    const acc = row.metadata as unknown as Stored
    const todo = profileAction(acc, now)
    if (todo.action === "keep") continue
    let next: Stored | null = null
    if (acc.status === "active") {
      try {
        const me = await api<{ name?: string; picture?: string }>("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: `Bearer ${dec(acc.tokenEnc)}` }, signal: AbortSignal.timeout(15_000) })
        if (me?.name) next = { ...acc, name: me.name, avatar: me.picture ?? null, profileAt: new Date(now).toISOString() }
      } catch {
        next = null // an expired login or LinkedIn being down: handled below
      }
    }
    if (next) refreshed++
    else if (todo.blankIfNotRefreshed) { next = blankProfile(acc); blanked++ }
    if (next) await db.mockActivity.update({ where: { id: row.id }, data: { metadata: next as object, title: `linkedin: ${next.name}` } })
  }

  // Newest first from the cutoff: those are the posts whose numbers just reached the limit.
  const cutoff = new Date(now - LI_ACTIVITY_DAYS * 86_400_000)
  const posts = await db.mockActivity.findMany({
    where: { type: "social_post", createdAt: { lt: cutoff }, metadata: { path: ["results"], array_contains: [{ platform: "linkedin" }] } },
    select: { id: true, metadata: true },
    orderBy: { createdAt: "desc" },
    take: 2000,
  })
  for (const row of posts) {
    const next = stripOldLinkedInStats(row.metadata as unknown as Omit<SocialPost, "id">, now)
    if (!next) continue
    await db.mockActivity.update({ where: { id: row.id }, data: { metadata: next as object } })
    stats++
  }
  return { refreshed, blanked, stats }
}
