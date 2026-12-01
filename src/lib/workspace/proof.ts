// Proof of value for the workspace pages (lib/proof): the Briefing gets the compact "Since you
// joined" strip, fresh milestones, last month's recap in the first week of a month and the day-90
// card; Reports gets all of it in full plus the hours line. Real rows only; anything slow answers
// from its cache or is left out of this page load (never guessed).
import { db } from "@/lib/db"
import { getAgentSettings } from "@/lib/agent/settings"
import { MONTH_RECAP, lastMonth, monthRecap } from "@/lib/agent/recap"
import { ensureBaseline, gateStoredHours, hoursCtx, sinceJoined } from "@/lib/proof/baseline"
import { getDay90 } from "@/lib/proof/day90"
import { jobCounts } from "@/lib/proof/measure"
import { hoursOf, type Hours, type SinceRow } from "@/lib/proof/rules"
import type { Day90 } from "@/lib/proof/day90-rules"
import type { Recap } from "@/lib/proof/recap-rules"
import { recentMilestones, type MilestoneCard } from "@/lib/wins"
import { within } from "./common"

const DAY = 86_400_000

export type SinceView = { startedAt: string; days: number; rows: SinceRow[] }

export type ProofBrief = {
  /** Up to 4 before → now numbers, once the account is 2 weeks old. */
  since: SinceView | null
  milestones: MilestoneCard[]
  /** Last month's recap, shown in the first week of the month. */
  recap: Recap | null
  /** The day-90 report, shown for 30 days after it is made. */
  day90: Day90 | null
}

export type ProofReport = {
  since: SinceView | null
  /** The last 30 days of work, in hours. */
  hours: Hours
  recap: Recap | null
  day90: Day90 | null
  milestones: MilestoneCard[]
}

const building = new Set<string>()

export async function getProofBrief(userId: string): Promise<ProofBrief> {
  const now = new Date()
  const firstWeek = now.getUTCDate() <= 7
  const [since, milestones, recap, day90] = await Promise.all([
    // The first read after a restart may wait on Google's calls report: give it 2.5s, then show the
    // strip on the next load (the read keeps going and fills the cache).
    within(sinceJoined(userId), 2500, null).catch(() => null),
    recentMilestones(userId, 14, 2).catch(() => []),
    firstWeek ? monthRecap(userId, lastMonth(now), { build: false }).catch(() => null) : null,
    getDay90(userId).catch(() => null),
  ])
  // No baseline yet (an account from before this existed): make it in the background.
  if (!since) void ensureBaseline(userId).catch(() => null)
  // First week and the cron has not stored the recap yet: build it in the background, once.
  if (firstWeek && !recap && !building.has(userId)) {
    building.add(userId)
    void monthRecap(userId, lastMonth(now)).catch(() => null).finally(() => building.delete(userId))
  }
  return {
    since: since && since.strip.length ? { startedAt: since.startedAt, days: since.days, rows: since.strip } : null,
    milestones,
    recap,
    day90: day90 && now.getTime() - Date.parse(day90.report.at) < 30 * DAY ? day90.report : null,
  }
}

export async function getProofReport(userId: string): Promise<ProofReport> {
  const now = new Date()
  await ensureBaseline(userId).catch(() => null)
  const [since, settings, counts, recapRow, day90, milestones, ctx] = await Promise.all([
    within(sinceJoined(userId), 9000, null).catch(() => null),
    getAgentSettings(userId),
    jobCounts(userId, new Date(now.getTime() - 30 * DAY), now),
    db.mockActivity.findFirst({ where: { userId, type: MONTH_RECAP }, orderBy: { createdAt: "desc" }, select: { metadata: true } }),
    getDay90(userId).catch(() => null),
    recentMilestones(userId, 365, 12).catch(() => []),
    hoursCtx(userId, now).catch(() => ({})),
  ])
  const stored = (recapRow?.metadata as unknown as Recap | null) ?? null
  return {
    since: since && since.rows.length ? { startedAt: since.startedAt, days: since.days, rows: since.rows } : null,
    hours: hoursOf(counts, { period: "in the last 30 days", rate: settings.proof?.hourlyRate, ...ctx }),
    recap: stored?.key && stored.hours ? await gateStoredHours(userId, stored) : stored,
    day90: day90?.report ?? null,
    milestones,
  }
}
