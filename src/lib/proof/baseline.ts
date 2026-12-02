// The signup baseline: ONE MockActivity row (type "baseline") per brand, written when the plan turns
// on (lib/first-run.ts startFirstRun: Stripe checkout, Shopify, comped first login, catch-up) and
// rebuilt from the earliest data for brands that were here before it existed. `sinceJoined()` is the
// before → now diff every "proof" surface reads (Briefing strip, Reports, monthly recap, day 90).
import { db } from "@/lib/db"
import { cached } from "@/lib/workspace/common"
import { partsAtStart, partsNow } from "./measure"
import { PLAN_PRICES } from "@/lib/constants"
import { isComped } from "@/lib/billing"
import { planKeyOf } from "@/lib/billing-summary"
import { ageDays, diffEngines, diffSince, gateHours, mergeParts, pickStrip, PART_KEYS, SINCE_MIN_DAYS, type Baseline, type Hours, type HoursCtx, type MetricLine, type PartKey, type Parts, type SinceRow } from "./rules"
import { keepRecapLine } from "./recap-rules"

export const BASELINE = "baseline"
/** Parts with no measurement yet are looked for again at most this often… */
const REFILL_EVERY_MS = 20 * 3_600_000
/** …and only while the account is this young (after that, "Not measured at the start" stands). */
const REFILL_DAYS = 45

/**
 * The day the work started: Shopify's ACTIVE notice, else the Stripe subscription's start, else the
 * first-run row, else the account's own date (comped accounts).
 */
export async function planStart(userId: string): Promise<Date | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { createdAt: true, stripeSubscriptionId: true, stripeCustomerId: true } })
  if (!user) return null
  const shopify = await db.mockActivity.findFirst({ where: { userId, type: { in: ["shopify_billing", "wix_billing"] }, metadata: { path: ["status"], equals: "ACTIVE" } }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }) // billed by an app store (Shopify or Wix)
  if (shopify) return shopify.createdAt
  if (user.stripeSubscriptionId && user.stripeCustomerId && process.env.STRIPE_SECRET_KEY) {
    try {
      const { getStripe } = await import("@/lib/stripe")
      const sub = await getStripe().subscriptions.retrieve(user.stripeSubscriptionId)
      if (sub.start_date) return new Date(sub.start_date * 1000)
    } catch (e) {
      console.warn("[baseline] subscription start unreadable", userId, e instanceof Error ? e.message : e)
    }
  }
  const run = await db.mockActivity.findFirst({ where: { userId, type: "first_run" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } })
  return run?.createdAt ?? user.createdAt
}

export async function getBaseline(userId: string): Promise<{ id: string; baseline: Baseline } | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: BASELINE }, orderBy: { createdAt: "asc" }, select: { id: true, metadata: true } })
  const b = row?.metadata as Baseline | null
  return row && b?.parts && b.startedAt ? { id: row.id, baseline: b } : null
}

const inFlight = new Map<string, Promise<Baseline | null>>()

/**
 * Make sure the brand has its baseline, and keep looking for parts that had nothing to measure on
 * day 1 (the first AI scan lands minutes after checkout; Google gets connected days later).
 * A measured part is never overwritten. Safe to call often: one run per brand at a time.
 */
export function ensureBaseline(userId: string, source: Baseline["source"] = "backfill"): Promise<Baseline | null> {
  const going = inFlight.get(userId)
  if (going) return going
  const run = (async (): Promise<Baseline | null> => {
    const have = await getBaseline(userId)
    if (!have) {
      const start = await planStart(userId)
      if (!start) return null
      const parts = await partsAtStart(userId, start)
      const now = new Date().toISOString()
      const baseline: Baseline = { v: 1, startedAt: start.toISOString(), source, takenAt: now, filledAt: now, parts }
      // Two starts at once (webhook + the return page): the earliest row wins on every read.
      await db.mockActivity.create({ data: { userId, type: BASELINE, title: "Where you stood when I started", metadata: baseline as object } })
      return (await getBaseline(userId))?.baseline ?? baseline
    }
    const b = have.baseline
    const missing = PART_KEYS.filter((k) => b.parts[k] == null)
    const young = ageDays(b.startedAt) <= REFILL_DAYS
    const stale = !b.filledAt || Date.now() - Date.parse(b.filledAt) > REFILL_EVERY_MS
    if (!missing.length || !young || !stale) return b
    const found = await partsAtStart(userId, new Date(b.startedAt), missing as PartKey[])
    const { parts } = mergeParts(b.parts, found)
    const next: Baseline = { ...b, parts, filledAt: new Date().toISOString() }
    await db.mockActivity.update({ where: { id: have.id }, data: { metadata: next as object } })
    return next
  })().catch((e) => { console.error("[baseline]", userId, e instanceof Error ? e.message : e); return null }).finally(() => inFlight.delete(userId))
  inFlight.set(userId, run)
  return run
}

/**
 * After a review sync stored Google's own rating: a baseline whose rating was "not measured" (a busy
 * listing used to be) gets its real start value, at any age. A measured rating is never overwritten.
 */
export async function fillBaselineRating(userId: string): Promise<boolean> {
  const have = await getBaseline(userId)
  if (!have || have.baseline.parts.rating != null) return false
  const found = await partsAtStart(userId, new Date(have.baseline.startedAt), ["rating"])
  if (!found.rating) return false
  const next: Baseline = { ...have.baseline, parts: mergeParts(have.baseline.parts, found).parts, filledAt: new Date().toISOString() }
  await db.mockActivity.update({ where: { id: have.id }, data: { metadata: next as object } })
  return true
}

export type SinceJoined = {
  startedAt: string
  days: number
  /** Every row I can say something about (a missing start says "Not measured at the start"). */
  rows: SinceRow[]
  /** The compact strip: up to 4 rows with real numbers on both sides; empty before 2 weeks. */
  strip: SinceRow[]
  engines: ReturnType<typeof diffEngines>
  baseline: Baseline
  now: Parts
}

/** Before → now for one brand. null = no baseline yet (it is created by ensureBaseline). */
export async function sinceJoined(userId: string, opts: { fresh?: boolean } = {}): Promise<SinceJoined | null> {
  const build = async (): Promise<SinceJoined | null> => {
    const have = await getBaseline(userId)
    if (!have) return null
    const now = await partsNow(userId)
    const rows = diffSince(have.baseline, now)
    const days = ageDays(have.baseline.startedAt)
    return { startedAt: have.baseline.startedAt, days, rows, strip: days >= SINCE_MIN_DAYS ? pickStrip(rows) : [], engines: diffEngines(have.baseline, now), baseline: have.baseline, now }
  }
  return opts.fresh ? build() : cached(`proof:since:${userId}`, 10 * 60_000, build)
}

/** Backfill: a baseline for every brand that has none. Returns how many were created. */
export async function backfillBaselines(userIds: string[]): Promise<number> {
  let made = 0
  for (const id of userIds) {
    if (await getBaseline(id)) continue
    if (await ensureBaseline(id, "backfill")) made++
  }
  return made
}

/**
 * What the hours line is judged against (rules.ts gateHours): the customer's own monthly plan price
 * (a comped account counts as the plan it has, Pro when none is set) and how old the account was at
 * `at`. Unknown plan = no price = the dollar line never shows.
 */
export async function hoursCtx(userId: string, at = new Date()): Promise<HoursCtx> {
  const [user, base] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { plan: true, email: true, createdAt: true } }),
    getBaseline(userId).catch(() => null),
  ])
  if (!user) return {}
  const key = planKeyOf(user.plan) ?? (isComped(user.email) ? "pro" : null)
  const started = base?.baseline.startedAt ?? user.createdAt.toISOString()
  return { planPrice: key ? PLAN_PRICES[key].monthly : null, ageDays: ageDays(started, at.getTime()) }
}

/** A stored recap's hours, re-judged with today's rules (rows saved before 2026-12-01 carry the old dollar line),
 *  and its rows re-filtered (rows saved before 2026-12-02 kept "0, Same as October" work counts). */
export async function gateStoredHours<T extends { key: string; hours: Hours; lines?: MetricLine[] }>(userId: string, recap: T): Promise<T> {
  const [y, m] = recap.key.split("-").map(Number)
  const end = Number.isFinite(y) && Number.isFinite(m) ? new Date(Date.UTC(y, m, 1)) : new Date()
  const lines = Array.isArray(recap.lines) ? { lines: recap.lines.filter(keepRecapLine) } : {}
  return { ...recap, ...lines, hours: gateHours(recap.hours, await hoursCtx(userId, end).catch(() => ({}))) }
}
