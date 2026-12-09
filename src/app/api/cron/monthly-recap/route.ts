export const dynamic = "force-dynamic"
export const maxDuration = 300

import React from "react"
import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { footerAddress, sendMarketingEmail } from "@/lib/marketing-email"
import { isEmailSuppressed, unsubscribeLinks } from "@/lib/unsubscribe"
import { logActivity } from "@/lib/activity"
import { buildRecap, lastMonth, monthRecap } from "@/lib/agent/recap"
import { getBaseline } from "@/lib/proof/baseline"
import { compedEmailWhere } from "@/lib/billing"
import { brandLabel } from "@/lib/email-rules"
import MonthlyRecapEmail from "@/emails/MonthlyRecapEmail"
import { canEmail, EmailSkipped } from "@/lib/email-gate"

// "Your October": the outcome-first monthly recap (lib/agent/recap.ts) to every paying or comped
// brand, quiet months included (the short version). Deploy-safe: the scheduler hits this on the 1st
// from 18:00 UTC and every hour through the 3rd (lib/proof/rules.ts recapDue); it sends once per
// brand per month (MockActivity email_sent, emailKey "recap-YYYY-MM"), refuses to overlap, and a
// brand the shared email gate held (one email per inbox per 20h) is picked up by a later hit.
// ?dryRun=1 builds each recap and reports its subject; nothing is stored or sent. ?user=<id> limits it to one brand.
let running = false

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (running) return NextResponse.json({ skipped: "already running" })
  running = true
  try {
    const dryRun = req.nextUrl.searchParams.get("dryRun") === "1"
    const only = req.nextUrl.searchParams.get("user")
    const range = lastMonth()
    const key = `recap-${range.start.toISOString().slice(0, 7)}`
    const users = await db.user.findMany({
      where: {
        onboardingCompleted: true,
        email: { not: "" },
        ...(only ? { id: only } : {}),
        OR: [{ subscriptionStatus: { in: ["active", "trialing"] }, stripeSubscriptionId: { not: null } }, ...compedEmailWhere()],
      },
      select: { id: true, email: true, fullName: true, businessName: true, websiteUrl: true },
    })
    const base = process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"
    const out: { userId: string; sent: boolean; reason?: string; subject?: string }[] = []
    for (const u of users) {
      try {
        const done = await db.mockActivity.findFirst({ where: { userId: u.id, type: "email_sent", metadata: { path: ["emailKey"], equals: key } } })
        if (done) { out.push({ userId: u.id, sent: false, reason: "already sent" }); continue }
        // Built (once, stored) for every brand, emailed or not: the Briefing card and Reports read it.
        const recap = dryRun ? await buildRecap(u.id, range) : await monthRecap(u.id, range)
        if (!recap) { out.push({ userId: u.id, sent: false, reason: "no recap" }); continue }
        if (await isEmailSuppressed(u.email)) { out.push({ userId: u.id, sent: false, reason: "unsubscribed" }); continue }
        // The shared gate (lib/email-gate.ts): no reviewer/test accounts or test brands, one email
        // per inbox per 20h. Held now = sent by a later hit.
        const gate = await canEmail(u.email, "monthly_recap", { userId: u.id })
        if (!gate.ok) { out.push({ userId: u.id, sent: false, reason: gate.reason, subject: recap.subject }); continue }
        // Joined in the last week of that month: there is no month to recap yet.
        const started = (await getBaseline(u.id))?.baseline.startedAt
        if (started && Date.parse(started) > range.end.getTime() - 7 * 86_400_000) { out.push({ userId: u.id, sent: false, reason: "joined too recently" }); continue }
        const unsub = unsubscribeLinks(`u_${u.id}`, u.email)
        if (!unsub) { out.push({ userId: u.id, sent: false, reason: "no signing key" }); continue }
        if (dryRun) { out.push({ userId: u.id, sent: false, reason: recap.quiet ? "dry run (quiet month)" : "dry run", subject: recap.subject }); continue }
        const react = React.createElement(MonthlyRecapEmail, {
          firstName: u.fullName?.trim().split(/\s+/)[0] || null,
          brand: brandLabel(u.businessName, u.websiteUrl),
          recap,
          dashboardUrl: `${base}/dashboard/reports`,
          footer: { address: footerAddress(), unsubscribeUrl: unsub.pageUrl },
        })
        await sendMarketingEmail({ kind: "monthly_recap", userId: u.id, to: u.email, subject: recap.subject, react, unsub, meta: { month: recap.key, quiet: recap.quiet } })
        await logActivity(u.id, "email_sent", `I emailed your ${recap.month} recap`, undefined, { emailKey: key })
        out.push({ userId: u.id, sent: true, subject: recap.subject })
      } catch (err) {
        out.push({ userId: u.id, sent: false, reason: err instanceof EmailSkipped ? err.reason : err instanceof Error ? err.message : String(err) })
      }
    }
    return NextResponse.json({ month: key, sent: out.filter((o) => o.sent).length, results: out })
  } finally {
    running = false
  }
}
