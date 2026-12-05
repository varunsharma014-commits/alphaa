export const dynamic = "force-dynamic"

import { cronAllowed } from "@/lib/quotas"
import { hasPlaceholders } from "@/lib/brackets"
import { asUser } from "@/lib/usage"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { activeUsers, authorized } from "@/lib/cron/users"
import { writePost } from "@/lib/content"
import { blogCoverFor } from "@/lib/blog-cover"
import { getAgentSettings } from "@/lib/agent/settings"
import { publishContent } from "@/lib/connector/publish"
import { originalityGate } from "@/lib/originality"

// Fresh content on the plan's schedule (promises changed 2026-12-04): Starter 4 posts a month
// (1st, 8th, 15th, 22nd), Pro / Growth 8 (1st, 4th, 8th, 11th, 15th, 18th, 22nd, 25th). Each is a
// draft waiting for the owner's approval in "Posts & Pages" — nothing publishes on its own.
const DAYS: Record<string, number[]> = { starter: [1, 8, 15, 22], pro: [1, 4, 8, 11, 15, 18, 22, 25] }

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  // Platform AI budget (AI_DAILY_BUDGET_USD) reached today: this cron makes new AI work, so it waits (lib/quotas.ts).
  if (!(await cronAllowed("content"))) return NextResponse.json({ skipped: "platform AI budget reached for today" })
  const day = new Date().getUTCDate()
  const users = (await activeUsers()).filter((u) => (DAYS[/pro|full|growth/i.test(u.plan) ? "pro" : "starter"]).includes(day))
  void (async () => {
    for (const u of users) {
      asUser(u.id)
      const already = await db.mockActivity.findFirst({ where: { userId: u.id, type: "post_draft", createdAt: { gte: new Date(Date.now() - 2 * 86_400_000) } } }) // 2 days: Pro's slots are 3 days apart
      if (already) continue
      const user = await db.user.findUnique({ where: { id: u.id } })
      if (!user) continue
      try {
        // Pro owners can let posts go live without asking — only when the site is
        // connected and the post has no facts left for the owner to fill in.
        const s = await getAgentSettings(u.id)
        const auto = !!s.autoPublishPosts && /pro|full|growth/i.test(user.plan) && (!!s.wp || !!s.site)
        // Never leave [placeholders]: the owner approves drafts in one tap from the
        // briefing, so the writer leaves out facts it doesn't have.
        const p = await writePost(user, undefined, { noPlaceholders: true })
        const img = await blogCoverFor(u.id, { title: p.title, topic: p.topic })
        const draft = await db.mockActivity.create({ data: { userId: u.id, type: "post_draft", title: `Drafted a post: “${p.title}”`, metadata: { ...p, status: "ready", imageId: img?.id ?? null } } })
        if (auto && !hasPlaceholders(p.markdown)) {
          // Too close to another page (lib/originality.ts): it stays a draft with the reason.
          const gate = await originalityGate(u.id, { draftId: draft.id })
          if (!gate.ok) { console.warn(`[cron/content] held ${u.id}: ${gate.result.reason}`); continue }
          try {
            const r = await publishContent(u.id, { kind: "post", title: p.title, markdown: p.markdown, excerpt: p.excerpt, imageId: img?.id }, `Published “${p.title}” automatically`)
            await db.mockActivity.update({ where: { id: draft.id }, data: { metadata: { ...p, status: "published", auto: true, url: r.url, changeId: r.changeId, imageId: img?.id ?? null } } })
          } catch (err) {
            console.error(`[cron/content] auto-publish ${u.id}`, err instanceof Error ? err.message : err)
          }
        }
      } catch (err) {
        console.error(`[cron/content] ${u.id}`, err instanceof Error ? err.message : err)
      }
    }
  })()
  return NextResponse.json({ due: users.length })
}
