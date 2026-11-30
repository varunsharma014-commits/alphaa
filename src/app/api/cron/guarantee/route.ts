export const dynamic = "force-dynamic"
export const maxDuration = 300

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { authorized } from "@/lib/cron/users"
import { compedEmailWhere } from "@/lib/billing"
import { runDay90, type Day90Result } from "@/lib/proof/day90"

// Daily 15:00 UTC (+ hourly catch-up to 20:00): the day-90 report for every customer whose first 90
// days are over, and with it the 90-day AI Visibility Guarantee: named in fewer than 1 in 10 of the
// answers I tracked in those 90 days = next month free, credited automatically (lib/guarantee.ts,
// one credit per customer, idempotent). Either way the customer gets the report (in-app card +
// email, lib/proof/day90.ts). One report per brand, ever; a held email is retried on later hits.
// ?dryRun=1 decides and reports, writes, credits and sends nothing. ?user=<id> = one brand.
let running = false

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (running) return NextResponse.json({ skipped: "already running" })
  running = true
  try {
    const url = new URL(req.url)
    const dryRun = url.searchParams.get("dryRun") === "1"
    const only = url.searchParams.get("user")
    const users = await db.user.findMany({
      where: { onboardingCompleted: true, ...(only ? { id: only } : {}), OR: [{ subscriptionStatus: "active", stripeSubscriptionId: { not: null } }, ...compedEmailWhere()] },
      select: { id: true },
    })
    const results: Day90Result[] = []
    for (const u of users) results.push(await runDay90(u.id, { dryRun }))
    const shown = results.filter((r) => !["early", "late", "none", "done"].includes(r.status))
    return NextResponse.json({ checked: users.length, credited: results.filter((r) => r.credited && r.status !== "done").length, reports: shown.length, results: shown })
  } finally {
    running = false
  }
}
