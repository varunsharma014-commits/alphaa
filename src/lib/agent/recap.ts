// "Your month with Agent Winnie": the monthly recap (email on the 1st, a card on the Briefing in the first
// week of the month, and on Reports). OUTCOMES first: calls, leads, review replies, posts live,
// rating, AI answers that name the business, Google rankings; each against the month before AND
// against day 1 (the signup baseline, lib/proof). Then what I did (counts), about how many hours
// that is, and what is next. Measured numbers only: a number I could not measure is left out or
// says "Not measured at the start"; flat and down months say so.
import { db } from "@/lib/db"
import { getAgentSettings } from "@/lib/agent/settings"
import { ensureBaseline, gateStoredHours, hoursCtx } from "@/lib/proof/baseline"
import { jobCounts, partsOfMonth, postsBetween, repliesBetween, upcomingCounts } from "@/lib/proof/measure"
import { lastMonth, monthKey } from "@/lib/proof/rules"
import { composeRecap, nextLines, recapMetrics, type Recap } from "@/lib/proof/recap-rules"

export { lastMonth }
export type { Recap }
export const MONTH_RECAP = "month_recap"

/** Next Wednesday (the weekly AI question check, lib/cron-scheduler.ts). */
function nextCheckDay(): string {
  return "Wednesday"
}

export async function buildRecap(userId: string, range = lastMonth()): Promise<Recap | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } })
  if (!user) return null
  const { start, end } = range
  const prevRange = lastMonth(start)
  const [base, settings, ctx] = await Promise.all([ensureBaseline(userId), getAgentSettings(userId), hoursCtx(userId, end).catch(() => ({}))])
  // The month before only counts when I was already working for them then.
  const hadPrev = !!base && Date.parse(base.startedAt) < start.getTime()
  const [cur, prev, replies, repliesPrev, posts, postsPrev, counts, wins, up] = await Promise.all([
    partsOfMonth(userId, start, end),
    hadPrev ? partsOfMonth(userId, prevRange.start, prevRange.end) : null,
    repliesBetween(userId, start, end),
    hadPrev ? repliesBetween(userId, prevRange.start, prevRange.end) : null,
    postsBetween(userId, start, end),
    hadPrev ? postsBetween(userId, prevRange.start, prevRange.end) : null,
    jobCounts(userId, start, end),
    db.mockActivity.findMany({ where: { userId, type: "win", createdAt: { gte: start, lt: end } }, orderBy: { createdAt: "asc" }, select: { title: true, metadata: true }, take: 20 }),
    upcomingCounts(userId),
  ])
  const metrics = recapMetrics({ cur, prev, base, replies: { now: replies, prev: repliesPrev }, posts: { now: posts.total, prev: postsPrev?.total ?? null } })
  const milestones = [...new Set(wins.filter((w) => (w.metadata as { kind?: string } | null)?.kind !== "engine_named").map((w) => w.title.replace(/^🎉\s*/u, "")))].slice(0, 4)
  return composeRecap({ start, metrics, counts, rate: settings.proof?.hourlyRate, ...ctx, next: nextLines({ ...up, nextCheckDay: nextCheckDay() }), milestones })
}

/** The stored recap for a month (built once, so the email, the card and Reports show the same numbers). */
export async function monthRecap(userId: string, range = lastMonth(), opts: { build?: boolean } = {}): Promise<Recap | null> {
  const key = monthKey(range.start)
  const row = await db.mockActivity.findFirst({ where: { userId, type: MONTH_RECAP, metadata: { path: ["key"], equals: key } }, select: { metadata: true } })
  if (row) return gateStoredHours(userId, row.metadata as unknown as Recap)
  if (opts.build === false) return null
  const recap = await buildRecap(userId, range)
  if (!recap) return null
  await db.mockActivity.create({ data: { userId, type: MONTH_RECAP, title: `Your ${recap.month} recap`, metadata: recap as unknown as object } })
  return recap
}
