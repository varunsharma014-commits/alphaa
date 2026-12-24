export const dynamic = "force-dynamic"
export const maxDuration = 300

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { authorized, freeUsers } from "@/lib/cron/users"
import { asUser } from "@/lib/usage"
import { safeFetch } from "@/lib/safe-fetch"
import { checkClientTech } from "@/lib/site-os/client"
import { buildSiteSummary, monthKey, type SiteSummary } from "@/lib/free-site-summary"
import type { SiteCheck } from "@/lib/site-check"

// Free plan: a short summary of the site check once a month (top 3 findings, what fixing each would do).
// No AI. Uses the newest stored site check when it is under 35 days old, else one technical read of the
// public pages. Stored as MockActivity "site_summary" (one per brand per month); the dashboard Reports page
// shows it. Nothing on the site is changed. The scheduler hits this on the 2nd (lib/cron-scheduler.ts).
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const month = monthKey()
  const users = await freeUsers()
  let made = 0
  for (const u of users) {
    if (!u.websiteUrl) continue
    asUser(u.id)
    try {
      const done = await db.mockActivity.findFirst({ where: { userId: u.id, type: "site_summary", metadata: { path: ["month"], equals: month } } })
      if (done) continue
      const stored = await db.mockActivity.findFirst({ where: { userId: u.id, type: "site_check", createdAt: { gte: new Date(Date.now() - 35 * 86_400_000) } }, orderBy: { createdAt: "desc" } })
      const check = (stored?.metadata as unknown as SiteCheck | null) ?? null
      const tech = check?.tech ?? (await checkClientTech(u.websiteUrl, (url, init) => safeFetch(url, init)))
      if (!check && !tech) continue
      const summary: SiteSummary = buildSiteSummary({ month, checks: check?.checks ?? [], tech })
      await db.mockActivity.create({ data: { userId: u.id, type: "site_summary", title: summary.items.length ? `Your site check for ${month}: ${summary.items.length} thing${summary.items.length === 1 ? "" : "s"} to fix` : `Your site check for ${month}: nothing to fix`, metadata: summary as unknown as object } })
      made++
    } catch (err) {
      console.error(`[cron/free-site-summary] ${u.id}`, err instanceof Error ? err.message : err)
    }
  }
  return NextResponse.json({ free: users.length, made })
}
