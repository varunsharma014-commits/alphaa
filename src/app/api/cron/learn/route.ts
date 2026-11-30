export const dynamic = "force-dynamic"
export const maxDuration = 300

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { activeUsers, authorized } from "@/lib/cron/users"
import { asUser } from "@/lib/usage"
import { cronAllowed } from "@/lib/quotas"
import { distillRules } from "@/lib/learning/distill"
import { seedFacts } from "@/lib/learning/facts"
import { refreshThemes } from "@/lib/learning/reviews"

// Weekly, per brand ("the app learns", lib/learning): (1) style rules from the owner's edits and
// feedback, (2) what customers praise in their reviews (Pro and up), (3) a fresh read of the
// facts on their own website (every 25 days). Each step dedupes itself per brand (6 days / 6 days
// / 25 days), so the scheduler's hourly catch-up only finishes brands a deploy cut off. Nothing is
// published or emailed. Non-essential: skipped when the platform AI budget is spent.
let running = false

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (running) return NextResponse.json({ skipped: "already running" })
  if (!(await cronAllowed("learn"))) return NextResponse.json({ skipped: "ai budget" })
  running = true
  const users = await activeUsers().catch((e) => { running = false; throw e })
  void (async () => {
    try {
      for (const u of users) {
        asUser(u.id)
        const user = await db.user.findUnique({ where: { id: u.id } })
        if (!user) continue
        await distillRules(user.id).catch((err) => console.error("[cron/learn] rules", user.id, err instanceof Error ? err.message : err))
        await refreshThemes(user).catch((err) => console.error("[cron/learn] themes", user.id, err instanceof Error ? err.message : err))
        await seedFacts(user).catch((err) => console.error("[cron/learn] facts", user.id, err instanceof Error ? err.message : err))
      }
    } finally {
      running = false
    }
  })()
  return NextResponse.json({ started: users.length })
}
