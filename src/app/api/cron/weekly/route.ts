// Legacy key: the "claude" engine is stored as google_ai.
const ENGINE_NAMES: Record<string, string> = { chatgpt: "ChatGPT", gemini: "Gemini", perplexity: "Perplexity", google_ai: "Claude", claude: "Claude" }

export const dynamic = "force-dynamic"
export const maxDuration = 300

import { isQuietWeek, quietWeekNote } from "@/lib/agent/weekly-note"
import { quietFacts } from "@/lib/agent/weekly-note-data"
import { asUser } from "@/lib/usage"
import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { logActivity } from "@/lib/activity"
import { compedEmailWhere } from "@/lib/billing"
import { sendWeeklyBriefings } from "@/lib/agent/briefing-send"

const anthropic = claudeFor("weekly-briefing")

type AiSearchStatus = {
  chatgpt?: string
  perplexity?: string
  google_ai?: string
  gemini?: string
}

type VisibilityDelta = Record<string, number>

type KeywordMover = {
  query: string
  positionBefore: number
  positionAfter: number
  change: number
}

function statusToScore(status: string): number {
  if (status === "frequently") return 2
  if (status === "occasionally") return 1
  return 0
}

function computeVisibilityDelta(
  older: AiSearchStatus | null,
  newer: AiSearchStatus | null
): VisibilityDelta {
  const engines = ["chatgpt", "perplexity", "google_ai", "gemini"] as const
  const delta: VisibilityDelta = {}
  for (const engine of engines) {
    const before = statusToScore((older as Record<string, string>)?.[engine] ?? "not_appearing")
    const after = statusToScore((newer as Record<string, string>)?.[engine] ?? "not_appearing")
    delta[engine] = after - before
  }
  return delta
}

async function processUser(
  user: { id: string; email: string; businessName: string | null; city: string | null; fullName: string | null }
): Promise<void> {
  asUser(user.id)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  // 1. Last two audits for visibility delta
  const audits = await db.audit.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 2,
    select: { aiSearchStatus: true, createdAt: true },
  })

  const newerAudit = audits[0] ?? null
  const olderAudit = audits[1] ?? null

  const visibilityDelta = computeVisibilityDelta(
    olderAudit?.aiSearchStatus as AiSearchStatus | null,
    newerAudit?.aiSearchStatus as AiSearchStatus | null
  )

  // 2. GBP posts published last 7 days
  const postsPublished = await db.gbpPost.count({
    where: {
      userId: user.id,
      status: "posted",
      postedAt: { gte: sevenDaysAgo },
    },
  })

  // 3. New reviews last 7 days
  const reviewsNew = await db.gmbReview.count({
    where: {
      userId: user.id,
      publishedAt: { gte: sevenDaysAgo },
    },
  })

  // 4. Keyword movers — compare last 2 rankings per query
  const allRankings = await db.keywordRanking.findMany({
    where: { userId: user.id },
    orderBy: { date: "desc" },
    select: { query: true, position: true, date: true },
  })

  // Group by query, keep last 2 per query
  const byQuery = new Map<string, { position: number; date: Date }[]>()
  for (const r of allRankings) {
    if (!byQuery.has(r.query)) byQuery.set(r.query, [])
    const arr = byQuery.get(r.query)!
    if (arr.length < 2) arr.push({ position: r.position, date: r.date })
  }

  const movers: KeywordMover[] = []
  for (const [query, records] of byQuery.entries()) {
    if (records.length < 2) continue
    const positionBefore = records[1].position
    const positionAfter = records[0].position
    // Lower position = better ranking, so improvement = negative change
    // Round to 1 decimal — GSC positions are long floats and the raw delta
    // (-2.214285714285708) was rendered straight into the customer report.
    const change = Math.round((positionBefore - positionAfter) * 10) / 10
    movers.push({ query, positionBefore, positionAfter, change })
  }

  // Sort by absolute movement, pick top 5
  movers.sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
  const keywordMovers = movers.slice(0, 5)

  // 4b. What the agent actually did / is waiting on (real rows only) — feeds
  // the "I asked ChatGPT about you this week. I did X. Y needs your OK." tone.
  // Every channel, not only Google: social posts, review replies, customer emails and ad changes
  // the agent logged this week (activity ledger rows; real rows only).
  const ledger = (type: string) => db.mockActivity.count({ where: { userId: user.id, type, createdAt: { gte: sevenDaysAgo } } })
  const [socialPosted, repliesPosted, emailsSent, adChanges] = await Promise.all([
    ledger("social_published"), ledger("review_reply"), ledger("email_campaign_handoff"), ledger("ads_change"),
  ])

  const [checksThisWeek, latestAuditEngines, draftsWaiting, reviewsUnanswered] = await Promise.all([
    db.audit.count({ where: { userId: user.id, createdAt: { gte: sevenDaysAgo } } }),
    newerAudit
      ? db.audit.findFirst({
          where: { userId: user.id, createdAt: { gte: sevenDaysAgo } },
          orderBy: { createdAt: "desc" },
          select: { aiEngineResults: { select: { engine: true, appeared: true } } },
        })
      : Promise.resolve(null),
    db.gbpPost.count({ where: { userId: user.id, status: "draft" } }),
    db.gmbReview.count({ where: { userId: user.id, reply: null, publishedAt: { gte: sevenDaysAgo } } }),
  ])
  const engineLabel = (e: string) => ENGINE_NAMES[e] ?? e
  const namedThisWeek = latestAuditEngines
    ? [...new Set(latestAuditEngines.aiEngineResults.filter((r) => r.appeared).map((r) => engineLabel(r.engine)))]
    : []
  const askedThisWeek = latestAuditEngines
    ? [...new Set(latestAuditEngines.aiEngineResults.map((r) => engineLabel(r.engine)))]
    : []

  // 5. Generate the weekly note (factual, first person — see rules in the prompt)
  const businessName = user.businessName ?? "your business"
  const city = user.city ?? ""

  let summary = ""
  // Nothing went out this week: the note is written in code from real counts (why, plus the one
  // action that moves it), never "nothing happened" (lib/agent/weekly-note.ts, owner 2026-12-01).
  const out = postsPublished + socialPosted + repliesPosted + emailsSent + adChanges
  const quiet = isQuietWeek({ out }) ? await quietFacts(user.id, { out, checked: checksThisWeek > 0, named: namedThisWeek }).catch(() => null) : null
  if (quiet) summary = quietWeekNote(quiet)
  else try {
    const msg = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 200,
      messages: [
        {
          role: "user",
          content: `You are Winnie, an AI agent working for ${businessName}${city ? ` in ${city}` : ""}. Write the owner's weekly note: 2-3 short sentences, first person ("I"), plain English.
Data (the only facts you may use):
- Google posts I published this week: ${postsPublished}
- Social posts I published this week: ${socialPosted}
- Review replies I posted this week: ${repliesPosted}
- Customer emails I put in their email platform this week: ${emailsSent}
- Ad changes I made this week: ${adChanges}
- New Google reviews this week: ${reviewsNew}
- Google search movers: ${keywordMovers.slice(0, 3).filter(k => k.change !== 0).map(k => { const n = Math.max(1, Math.round(Math.abs(k.change))); return `"${k.query}" moved ${k.change > 0 ? "up" : "down"} ${n} ${n === 1 ? "spot" : "spots"}` }).join(", ") || "none"}
- AI checks I ran this week: ${checksThisWeek > 0 ? `${checksThisWeek} (asked ${askedThisWeek.join(", ") || "the AIs"}; named the business: ${namedThisWeek.join(", ") || "none"})` : "none this week"}
- Google post drafts waiting for the owner's OK: ${draftsWaiting}
- New reviews this week without a reply yet: ${reviewsUnanswered}
- Change in AI assistants naming the business: ${Object.entries(visibilityDelta).map(([e, d]) => `${ENGINE_NAMES[e] ?? e}: ${d > 0 ? "started naming it" : d < 0 ? "stopped naming it" : "no change"}`).join(", ")}

Shape: what you checked, then what you did, then what needs the owner's OK. Example of the tone (do not copy its facts): "I asked ChatGPT about you this week. I published two Google posts. One draft needs your OK." Only say you asked an AI if "AI checks I ran this week" is not "none". Only mention drafts or reviews waiting if their count is above 0.
Rules: state only what the data shows. If little changed, say what is ready next and the one thing the owner can do to move it. Never write "nothing went out" or that you will "aim" or "try" to do something. Never describe results as "steady", "strong" or "holding firm" and never imply the business is being recommended unless the data says an AI started naming it. Name engines only as ChatGPT, Gemini, Claude or Perplexity. No hype, no exclamation marks, no lists, no em-dashes.`,
        },
      ],
    })
    const block = msg.content[0]
    summary = block.type === "text" ? block.text : ""
  } catch (err) {
    console.error(`[weekly-cron] Claude error for user ${user.id}:`, err)
    summary = `This week I published ${postsPublished} Google post${postsPublished !== 1 ? "s" : ""} for ${businessName}, and ${reviewsNew} new review${reviewsNew !== 1 ? "s" : ""} came in.`
  }

  // Re-check results, competing pages and the owner's off-site jobs (lib/agent/seo-notes.ts), two lines at most.
  const seoLines = await import("@/lib/agent/seo-notes").then((m) => m.seoNotes(user.id)).catch(() => [] as string[])
  if (seoLines.length) summary = `${summary} ${seoLines.slice(0, 2).join(" ")}`.trim()

  // 6. Save WeeklyReport
  await db.weeklyReport.create({
    data: {
      userId: user.id,
      postsPublished,
      reviewsNew,
      visibilityDelta,
      keywordMovers,
      summary,
      emailSent: false,
    },
  })

  await logActivity(
    user.id,
    "weekly_report",
    "Your Monday report is ready",
    summary ? `${summary.slice(0, 120)}${summary.length > 120 ? "…" : ""}` : undefined
  )

  // 7. The email is NOT sent here. One brand = one report row, but one PERSON = one email a week:
  // lib/agent/briefing-send.ts groups the week's unsent reports by inbox after every brand is done
  // (2026-11-30: this step used to email every brand row, so one owner with 3 brands got 3 emails,
  // and reviewer + test brands got one each).
}

// One run at a time in this process (the scheduler re-hits this route hourly as a catch-up).
let running = false

export async function GET(req: NextRequest): Promise<NextResponse> {
  const authHeader = req.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // ?dryRun=1: who would get which briefing email now (no report written, nothing sent).
  // &all=1: the whole week, including brands already emailed ("who would have got what").
  if (req.nextUrl.searchParams.get("dryRun") === "1") {
    return NextResponse.json({ dryRun: true, ...(await sendWeeklyBriefings({ dryRun: true, all: req.nextUrl.searchParams.get("all") === "1" })) })
  }

  if (running) return NextResponse.json({ skipped: "already running" })
  running = true
  try {
    // Paying brands plus comped ones (founder accounts and their extra websites). Comped brands have
    // no Stripe subscription, so the old filter skipped them: no report after the week of Sep 28.
    const users = await db.user.findMany({
      // No email filter: the report row is the record of the week and is saved for every brand;
      // only the email step needs an address (processUser skips sending without one).
      where: {
        OR: [
          { subscriptionStatus: { in: ["active", "trialing"] }, stripeSubscriptionId: { not: null } },
          { AND: [{ onboardingCompleted: true }, { OR: compedEmailWhere() }] },
        ],
      },
      select: { id: true, email: true, businessName: true, city: true, fullName: true },
    })

    // Per-brand dedupe: a brand with a report from the last 5 days is done for this week. This is what
    // makes the hourly catch-up safe (a deploy kills the in-process scheduler, so Monday 13:00 UTC
    // alone missed whole weeks); without it a re-hit would email the briefing twice.
    const done = new Set(
      (await db.weeklyReport.findMany({
        where: { userId: { in: users.map((u) => u.id) }, createdAt: { gte: new Date(Date.now() - 5 * 86_400_000) } },
        select: { userId: true },
      })).map((r) => r.userId)
    )

    let processed = 0
    let skipped = 0
    const errors: { userId: string; error: string }[] = []

    for (const user of users) {
      if (done.has(user.id)) { skipped++; continue }
      try {
        await processUser(user)
        processed++
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error(`[weekly-cron] Failed for user ${user.id}:`, message)
        errors.push({ userId: user.id, error: message })
      }
    }

    // Reports first, then the email: at most ONE per person, whatever number of brands they have.
    // Runs on every hit (also when every report already exists), so a run cut off between the two
    // steps still sends; reports already emailed and the gate's history make a re-hit a no-op.
    const briefings = await sendWeeklyBriefings().catch((err) => {
      console.error("[weekly-cron] briefing emails failed:", err)
      return null
    })
    const emails = briefings ? { sent: briefings.people.filter((p) => p.sent).length, held: briefings.people.filter((p) => !p.sent).length, brandsWithoutEmail: briefings.brandsSkipped.length } : null

    return NextResponse.json({ processed, skipped, errors, emails })
  } finally {
    running = false
  }
}
