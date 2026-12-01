export const dynamic = "force-dynamic"
export const maxDuration = 300

import { isNeedsOwnerNote } from "@/lib/email-campaigns/facts-rules"
import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { compedEmailWhere } from "@/lib/billing"
import { runAsUser } from "@/lib/usage"
import { logActivity } from "@/lib/activity"
import { getAgentSettings } from "@/lib/agent/settings"
import { consentCurrent } from "@/lib/auto-approve-text"
import { createCampaign, listCampaigns } from "@/lib/email-campaigns/store"
import { writeCampaign } from "@/lib/email-campaigns/write"
import { pushCampaign, readyPlatform } from "@/lib/email-integrations/client"
import { PROVIDER_NAME } from "@/lib/email-integrations/types"

// Daily (15:00 UTC): once every 4 weeks writes the month's customer email for each Pro+ brand that
// has a mailing address. I never send it (owner decision 2026-11-28): with Autopilot email "auto"
// (and the current consent) it goes into their connected email platform as a DRAFT, never
// scheduled or sent; otherwise it waits for the owner on Email & Flows. `?dryRun=1` lists who is due.
const EVERY_DAYS = 28
let running = false

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const users = await db.user.findMany({
    // Email is Pro and up since 2026-11-26 (was Growth).
    where: { OR: [...["pro", "full", "growth"].map((p) => ({ plan: { contains: p, mode: "insensitive" as const }, subscriptionStatus: "active" })), ...compedEmailWhere()] },
    select: { id: true },
    take: 2000,
  })
  const due: { id: string; auto: boolean }[] = []
  for (const u of users) {
    const [s, recent] = await Promise.all([getAgentSettings(u.id), listCampaigns(u.id, 5)])
    if (!s.emailOutreach?.address) continue
    if (recent.some((r) => Date.now() - r.createdAt.getTime() < EVERY_DAYS * 86_400_000)) continue
    due.push({ id: u.id, auto: s.autopilot?.email === "auto" && consentCurrent(s) })
  }
  if (req.nextUrl.searchParams.get("dryRun") === "1") return NextResponse.json({ due })
  if (running) return NextResponse.json({ skipped: "already running" })
  running = true
  void (async () => {
    for (const u of due) {
      await runAsUser(u.id, async () => {
        const avoid = (await listCampaigns(u.id, 6)).filter((r) => r.c.status === "handed").map((r) => r.c.subject)
        const c = await writeCampaign(u.id, { avoid })
        const row = await createCampaign(u.id, { v: 1, status: "draft", auto: true, ...c })
        const p = u.auto ? await readyPlatform(u.id) : null
        // Autopilot: a draft in their platform, no time. Their platform sends it only when they do.
        const pushed = p ? await pushCampaign(u.id, p, row.id) : null
        if (pushed?.ok) return
        await logActivity(u.id, "email_campaign_draft", `Wrote this month’s email to your customers: “${c.subject}”`, pushed && !pushed.ok && p ? `I couldn’t put it in ${PROVIDER_NAME[p]}: ${pushed.error}` : "", { campaignId: row.id })
      }).catch((e) => {
        // Not enough real facts for an email worth opening: nothing is written, and Email & Flows asks the owner one question.
        if (isNeedsOwnerNote(e)) { console.log("[email-campaigns] waiting for the owner's note", u.id); return }
        console.error("[email-campaigns] brand", u.id, e instanceof Error ? e.message : e)
      })
    }
  })().finally(() => { running = false })
  return NextResponse.json({ started: due.length })
}
