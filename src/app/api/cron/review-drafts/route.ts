export const dynamic = "force-dynamic"
export const maxDuration = 300

import { cronAllowed } from "@/lib/quotas"
import { hasMarketing } from "@/lib/billing"
import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { approveReviewReply, draftReviewReply, REVIEW_DRAFT } from "@/lib/approvals"
import { getAgentSettings } from "@/lib/agent/settings"
import { asUser } from "@/lib/usage"
import { containsPlaceholders } from "@/lib/gbp-poster"
import { GuardrailError } from "@/lib/guardrails"
import { autoReplyAllowed, gateSavedData } from "@/lib/local-os/client"

const REVIEW_BLOCKED = "review_blocked"

// Overnight: write a reply for every new Google review that doesn't have one,
// so the briefing shows the finished reply and approving it is one tap.
// Nothing is posted here unless the owner chose "post replies without asking" (autopilot.reviews:
// "positive" = 4-5 stars only, "all" = every reply). Reviews sync daily at 05:00 UTC (seo-sync); this
// runs at 06:00. At most 5 drafts per account per night.
// LOCAL-OS: "all" now means every 4 and 5 star reply. A 1 to 3 star reply is never posted here, whatever the setting (lib/local-os/client.ts autoReplyAllowed).
// Saved Google data older than 30 days is not used to write replies until it is refreshed.

const PER_USER = 5

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  // Platform AI budget (AI_DAILY_BUDGET_USD) reached today: this cron makes new AI work, so it waits (lib/quotas.ts).
  if (!(await cronAllowed("review-drafts"))) return NextResponse.json({ skipped: "platform AI budget reached for today" })
  const since = new Date(Date.now() - 60 * 86_400_000)
  const reviews = await db.gmbReview.findMany({
    where: { reply: null, publishedAt: { gte: since }, user: { integration: { gmbLocationId: { not: null } } } },
    orderBy: { publishedAt: "desc" },
    select: { id: true, userId: true, rating: true },
    take: 500,
  })
  // Review replies are Starter and up since 2026-12-24 (they were Pro and up from 2026-11-26).
  const owners = await db.user.findMany({ where: { id: { in: [...new Set(reviews.map((r) => r.userId))] } }, select: { id: true, plan: true, email: true } })
  const proIds = new Set(owners.filter(hasMarketing).map((u) => u.id))
  // A review whose reply couldn't follow the brand rules (review_blocked) isn't retried every night.
  const drafted = await db.mockActivity.findMany({ where: { type: { in: [REVIEW_DRAFT, REVIEW_BLOCKED] }, userId: { in: [...new Set(reviews.map((r) => r.userId))] } }, select: { metadata: true } })
  const have = new Set(drafted.map((d) => (d.metadata as { reviewId?: string } | null)?.reviewId).filter(Boolean))

  const perUser = new Map<string, number>()
  const mode = new Map<string, string>()
  const stale = new Map<string, boolean>()
  let written = 0
  let posted = 0
  const errors: string[] = []
  for (const r of reviews) {
    asUser(r.userId)
    if (!proIds.has(r.userId) || have.has(r.id) || (perUser.get(r.userId) ?? 0) >= PER_USER) continue
    if (!stale.has(r.userId)) stale.set(r.userId, !!(await gateSavedData(r.userId))?.block)
    if (stale.get(r.userId)) continue
    try {
      const text = await draftReviewReply(r.userId, r.id)
      if (text) {
        written++
        perUser.set(r.userId, (perUser.get(r.userId) ?? 0) + 1)
        if (!mode.has(r.userId)) mode.set(r.userId, (await getAgentSettings(r.userId)).autopilot?.reviews ?? "ask")
        const m = mode.get(r.userId)
        if ((m === "all" || m === "positive") && autoReplyAllowed(r.rating) && !containsPlaceholders(text)) {
          const res = await approveReviewReply(r.userId, r.id, text, { auto: true })
          if (res.ok) posted++
          else errors.push(`${r.id}: auto-post ${res.error}`)
        }
      }
    } catch (err) {
      // Brand rules: written twice with a banned word = nothing saved; the owner sees why in the ledger.
      if (err instanceof GuardrailError) {
        await db.mockActivity.create({ data: { userId: r.userId, type: REVIEW_BLOCKED, title: `I didn’t write a reply to a ${r.rating}-star review: it kept needing “${err.word}”, which is on your list of words I never use. Reply to it yourself, or change the rule.`, metadata: { reviewId: r.id, word: err.word } } }).catch(() => null)
      }
      errors.push(`${r.id}: ${err instanceof Error ? err.message : err}`)
    }
  }
  return NextResponse.json({ candidates: reviews.length, written, posted, errors })
}
