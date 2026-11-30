export const dynamic = "force-dynamic"
export const maxDuration = 300

import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { authorized } from "@/lib/cron/users"
import { retentionTick } from "@/lib/retention/run"
import { digestCopy, healthRows } from "@/lib/retention/health"
import { notifyFounders } from "@/lib/retention/emails"

// Hourly (lib/cron-scheduler.ts): pauses that start or end + the reminder 3 days before, failed
// payment reminders on day 3 and 7 (day 0 goes out with Stripe's webhook), the card heads-up,
// win-back emails on day 30 / 60 / 90, and once a day (from 12:00 UTC) the founders' customer
// health digest. Every step is recorded per brand before the next can run, so a re-hit or a
// deploy in the middle sends nothing twice. `?dryRun=1` = what would happen, nothing sent or
// written. `?digest=1` with dryRun shows the digest text.
let running = false
const DIGEST_SUBJECT = "Customer health:"

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1"
  if (running && !dryRun) return NextResponse.json({ skipped: "already running" })
  if (!dryRun) running = true
  try {
    const tick = await retentionTick({ dryRun })

    let digest: string | { subject: string; lines: string[] } = "not due"
    const now = new Date()
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const wantDigest = now.getUTCHours() >= 12 || req.nextUrl.searchParams.get("digest") === "1"
    if (wantDigest) {
      const sentToday = await db.emailLog.findFirst({ where: { kind: "internal", status: "sent", subject: { startsWith: DIGEST_SUBJECT }, createdAt: { gte: today } }, select: { id: true } })
      if (sentToday && !dryRun) digest = "already sent today"
      else {
        const rows = await healthRows()
        const copy = digestCopy(rows)
        if (dryRun) digest = copy
        else if (!rows.length) digest = "no brands"
        else { await notifyFounders(copy); digest = "sent" }
      }
    }
    return NextResponse.json({ dryRun, tick, digest })
  } finally {
    if (!dryRun) running = false
  }
}
