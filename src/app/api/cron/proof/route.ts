export const dynamic = "force-dynamic"
export const maxDuration = 300

import { NextResponse } from "next/server"
import { activeUsers, authorized } from "@/lib/cron/users"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { ensureBaseline, getBaseline } from "@/lib/proof/baseline"
import { processMilestones } from "@/lib/wins"

// Daily 12:00 UTC (+ hourly catch-up to 20:00): the proof-of-value pass for every active brand.
//   1. Baseline: create it for a brand that has none (backfill from its earliest data), and keep
//      looking for parts that had nothing to measure on day 1 (lib/proof/baseline.ts).
//   2. Milestones: detect and record new ones (lib/wins.ts processMilestones).
// No AI and no email. Deploy-safe: one pass per brand per 20h (settings proof.ranAt), one brand at
// a time, refuses to overlap. ?user=<id> runs one brand now. ?dryRun=1 lists who is due.
let running = false

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (running) return NextResponse.json({ skipped: "already running" })
  running = true
  try {
    const url = new URL(req.url)
    const only = url.searchParams.get("user")
    const dryRun = url.searchParams.get("dryRun") === "1"
    const users = (await activeUsers()).filter((u) => !only || u.id === only)
    let baselines = 0, milestones = 0, ran = 0
    const due: string[] = []
    for (const u of users) {
      try {
        const s = await getAgentSettings(u.id)
        if (!only && s.proof?.ranAt && Date.now() - Date.parse(s.proof.ranAt) < 20 * 3_600_000) continue
        if (dryRun) { due.push(u.id); continue }
        const had = !!(await getBaseline(u.id))
        const b = await ensureBaseline(u.id, "backfill")
        if (b && !had) baselines++
        milestones += (await processMilestones(u.id)).length
        await saveAgentSettings(u.id, { proof: { ...(s.proof ?? {}), ranAt: new Date().toISOString() } })
        ran++
      } catch (e) {
        console.error("[cron/proof]", u.id, e instanceof Error ? e.message : e)
      }
    }
    return NextResponse.json(dryRun ? { due: due.length, ids: due } : { brands: users.length, ran, baselines, milestones })
  } finally {
    running = false
  }
}
