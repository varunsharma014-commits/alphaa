import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { logActivity } from "@/lib/activity"
import { sendConnectGoogleNudgeEmail, sendWeekOneRecapEmail } from "@/lib/email"
import { isComped, hasMarketing } from "@/lib/billing"
import { lifecycleEligible, searchReminderDue } from "@/lib/plan-activation-rules"
import { BASELINE } from "@/lib/proof/baseline"
import { canEmail, EmailSkipped } from "@/lib/email-gate"

// Lifecycle / activation emails, fired daily by src/lib/cron-scheduler.ts.
//
// Four sends, all deduped via the MockActivity ledger (type "email_sent",
// metadata.emailKey identifies which email):
// Only for accounts with a live plan or comped access (lifecycleEligible): never an unpaid signup.
//   connect-nudge-1  any paid plan, Google listing not connected, signed up 1-3 days ago
//   connect-nudge-2  still not connected at 4-6 days, AND Google posts I wrote are waiting for it
//   week-one-recap   every eligible account, signed up 7-10 days ago (real activity recap)
//   connect-search-console  now only a paid plan with no Google posts (none since 2026-12-24), ONCE, 3-5 days after paying, Search Console not connected
// Since 2026-12-24 every paid plan writes Google posts and review replies, so every paid plan gets the listing
// reminders and the Search Console email is no longer sent on its own.
// Every one carries the postal address and a signed unsubscribe link (lib/email.ts legalFor);
// someone who unsubscribed gets none of them.
//
// Eligibility windows are bounded on both sides so old users are never
// backfilled. Per-user try/catch: one failure never aborts the loop.

export const dynamic = "force-dynamic"
export const maxDuration = 300

const DAY = 24 * 60 * 60 * 1000

type EmailKey = "connect-nudge-1" | "connect-nudge-2" | "connect-search-console" | "week-one-recap"

export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization")
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const now = Date.now()

  // One query covers every window: onboarded users created 1-10 days ago.
  const users = await db.user.findMany({
    where: {
      onboardingCompleted: true,
      createdAt: { gte: new Date(now - 10 * DAY), lte: new Date(now - 1 * DAY) },
    },
    include: { integration: true },
  })

  // Send-log lookup: every prior lifecycle send for these users, keyed by
  // "<userId>:<emailKey>" from the activity ledger.
  const userIds = users.map((u) => u.id)
  const priorSends = userIds.length
    ? await db.mockActivity.findMany({
        where: { userId: { in: userIds }, type: "email_sent" },
        select: { userId: true, metadata: true, createdAt: true },
      })
    : []
  // Never two emails within 20h to one account (the convert cron logs to the same ledger).
  const recentlyEmailed = new Set(
    priorSends.filter((r) => now - r.createdAt.getTime() < 20 * 60 * 60 * 1000).map((r) => r.userId),
  )
  const alreadySent = new Set(
    priorSends.map((row) => {
      const key = (row.metadata as { emailKey?: string } | null)?.emailKey ?? ""
      return `${row.userId}:${key}`
    }),
  )

  // When each account started paying (the baseline's start = the subscription's start); an
  // account without one yet falls back to the day it was created.
  const baselines = userIds.length
    ? await db.mockActivity.findMany({ where: { userId: { in: userIds }, type: BASELINE }, orderBy: { createdAt: "desc" }, select: { userId: true, metadata: true } })
    : []
  const paidAt = new Map<string, Date>()
  for (const b of baselines) {
    const t = Date.parse((b.metadata as { startedAt?: string } | null)?.startedAt ?? "")
    if (Number.isFinite(t)) paidAt.set(b.userId, new Date(t))
  }

  let sent = 0
  let skipped = 0
  let failed = 0

  for (const user of users) {
    try {
      // Setup reminders and the week-one recap are for people I work for: a live plan, or a
      // comped account. Someone who has not paid is followed up by /api/cron/convert instead.
      if (!lifecycleEligible(user, isComped(user.email))) {
        skipped++
        continue
      }
      const ageDays = (now - user.createdAt.getTime()) / DAY
      // The Google listing (posts + review replies) is part of every paid plan (2026-12-24). Nothing else waits on Google.
      const listingOn = Boolean(user.integration?.gmbLocationId)
      const needsListing = hasMarketing(user) && !listingOn

      // Pick at most one email for this user today.
      let emailKey: EmailKey | null = null
      if (needsListing && ageDays >= 1 && ageDays < 3) emailKey = "connect-nudge-1"
      else if (needsListing && ageDays >= 4 && ageDays < 6) emailKey = "connect-nudge-2"
      else if (searchReminderDue({ pro: hasMarketing(user), searchConnected: Boolean(user.integration?.gscSiteUrl), paidAt: paidAt.get(user.id) ?? user.createdAt, now })) emailKey = "connect-search-console"
      else if (ageDays >= 7 && ageDays < 10) emailKey = "week-one-recap"

      if (!emailKey || alreadySent.has(`${user.id}:${emailKey}`) || recentlyEmailed.has(user.id)) {
        skipped++
        continue
      }

      // The shared gate (lib/email-gate.ts): reviewer/test accounts, test brands, and the one-email-
      // per-inbox-per-20h cap across every kind of email. Held today = tried again tomorrow.
      const gate = await canEmail(user.email, "lifecycle", { userId: user.id })
      if (!gate.ok) {
        console.log(`[lifecycle] held ${emailKey} for ${user.id}: ${gate.reason}`)
        skipped++
        continue
      }

      if (!process.env.RESEND_API_KEY) {
        console.log(`[lifecycle] RESEND_API_KEY unset: skipping ${emailKey} for ${user.id}`)
        skipped++
        continue
      }

      const firstName = user.fullName?.trim().split(/\s+/)[0] || null
      // Null falls back to "your business" inside the template.
      const businessName = user.businessName?.trim() || null

      if (emailKey === "week-one-recap") {
        // Real numbers from the activity ledger (last 7 days) + latest audit.
        const since = new Date(now - 7 * DAY)
        const grouped = await db.mockActivity.groupBy({
          by: ["type"],
          where: { userId: user.id, createdAt: { gte: since } },
          _count: { type: true },
        })
        const countOf = (type: string) =>
          grouped.find((g) => g.type === type)?._count.type ?? 0

        await sendWeekOneRecapEmail(user.email, {
          firstName,
          businessName,
          aiChecks: countOf("question_scan") + countOf("visibility_scan"),
          siteChecks: countOf("site_check"),
          postsPublished: countOf("gbp_post"),
          competitorRuns: countOf("competitors"),
          contentGapRuns: countOf("content_gaps"),
          newReviewAlerts: countOf("reviews"),
          // Google posts are Pro and up, and only with the listing connected.
          gbpConnected: hasMarketing(user) && listingOn,
          // Everyone here has a live plan or comped access, so the Monday report is on.
          weeklyReportOn: true,
        }, { userId: user.id })
        await logActivity(
          user.id,
          "email_sent",
          "I emailed your week-one recap",
          "A summary of what I did in your first week",
          { emailKey },
        )
      } else if (emailKey === "connect-search-console") {
        await sendConnectGoogleNudgeEmail(user.email, { firstName, businessName, listing: false }, { userId: user.id })
        await logActivity(
          user.id,
          "email_sent",
          "I sent you one note about Search Console",
          "Connect it and I’ll show which searches you almost rank for",
          { emailKey },
        )
      } else {
        // The second reminder only goes when it has something real to say: Google posts I wrote
        // that are waiting for the listing.
        const second = emailKey === "connect-nudge-2"
        const postsWaiting = second ? await db.gbpPost.count({ where: { userId: user.id, status: "draft" } }) : 0
        if (second && postsWaiting === 0) {
          skipped++
          continue
        }
        await sendConnectGoogleNudgeEmail(user.email, { firstName, businessName, isSecondNudge: second, listing: true, postsWaiting }, { userId: user.id })
        await logActivity(
          user.id,
          "email_sent",
          "I sent you a reminder about your Google listing",
          "Connect it and I can post for you and draft replies to your reviews",
          { emailKey },
        )
      }

      sent++
      console.log(`[lifecycle] sent ${emailKey} to ${user.id}`)
    } catch (err) {
      if (err instanceof EmailSkipped) { skipped++; continue }
      failed++
      console.error(`[lifecycle] failed for user ${user.id}:`, err)
    }
  }

  console.log(`[lifecycle] done: ${sent} sent, ${skipped} skipped, ${failed} failed, ${users.length} candidates`)
  return NextResponse.json({ success: true, candidates: users.length, sent, skipped, failed })
}
