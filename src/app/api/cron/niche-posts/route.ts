export const dynamic = "force-dynamic"
export const maxDuration = 300

import { cronAllowed } from "@/lib/quotas"
import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { compedEmailWhere } from "@/lib/billing"
import { latestNichePosts, nicheEnabled, refreshNichePosts } from "@/lib/niche-posts"
import { runAsUser } from "@/lib/usage"

// Weekly (Sun 08:00 UTC, hourly catch-up until Monday 12:00): refresh "Trending in your niche"
// for every Pro and Growth brand (+ comped). Sources per brand (lib/niche-posts.ts): one YouTube
// results page, one Google Trends rising-queries list and one Google results page for forums
// (DataForSEO standard mode, about $0.01 a brand), plus Instagram through Meta's own API when the
// brand's account allows it. Per-brand dedupe: a brand with a finished look under 6 days old is
// skipped, so a re-hit after a deploy only finishes the brands that were cut off. Runs in the
// background (one brand at a time) and returns at once; `?dryRun=1` lists who would run.
const MIN_AGE_MS = 6 * 86_400_000
let running = false

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  // Platform AI budget (AI_DAILY_BUDGET_USD) reached today: this cron makes new AI work, so it waits (lib/quotas.ts).
  if (!(await cronAllowed("niche-posts"))) return NextResponse.json({ skipped: "platform AI budget reached for today" })
  if (!nicheEnabled()) return NextResponse.json({ skipped: "no niche source configured (DataForSEO or META_AD_LIBRARY_TOKEN)" })
  const users = await db.user.findMany({
    where: {
      businessType: { not: null },
      OR: [
        { plan: { contains: "growth", mode: "insensitive" }, subscriptionStatus: "active" },
        { plan: { contains: "pro", mode: "insensitive" }, subscriptionStatus: "active" },
        { plan: { contains: "full", mode: "insensitive" }, subscriptionStatus: "active" },
        ...compedEmailWhere(),
      ],
    },
    select: { id: true },
    take: 300,
  })
  // Who is due: no finished look in the last 6 days (a running or recently failed one is left alone by refreshNichePosts).
  const due: string[] = []
  for (const u of users) {
    const cur = await latestNichePosts(u.id).catch(() => null)
    if (cur?.status === "ready" && Date.now() - Date.parse(cur.at) < MIN_AGE_MS) continue
    due.push(u.id)
  }
  if (req.nextUrl.searchParams.get("dryRun") === "1") return NextResponse.json({ brands: users.length, due: due.length })
  if (running) return NextResponse.json({ skipped: "already running" })
  if (!due.length) return NextResponse.json({ started: 0, brands: users.length })
  running = true
  void (async () => {
    let done = 0
    for (const id of due) {
      const r = await runAsUser(id, () => refreshNichePosts(id, { minAgeMs: MIN_AGE_MS })).catch(() => null)
      if (r) done++
    }
    console.log(`[niche] weekly refresh: ${done}/${due.length} due of ${users.length}`)
  })().finally(() => { running = false })
  return NextResponse.json({ started: due.length, brands: users.length })
}
