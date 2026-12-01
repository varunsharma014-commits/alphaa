// Proof of value: reading the measured numbers out of the DB (and Google's calls report). Each
// function returns a Part ({ v, at }) or null when there is nothing measured: null is shown as
// "Not measured", never as 0. Used for the baseline (first measurement), "now" and a month.
import { db } from "@/lib/db"
import { getProfileActions } from "@/lib/gmb"
import { within } from "@/lib/workspace/common"
import { ENGINES, emptyParts, ratingAsOf, type AiPart, type Engine, type GscPart, type JobCounts, type Part, type Parts, type RatingPart, type SitePart, type Tally } from "./rules"

const DAY = 86_400_000
/** Google returns at most this many reviews per read (lib/gmb.ts reads one page). */
const REVIEW_PAGE = 50
const LEAD_KINDS = ["phone", "email", "form", "hubspot", "typeform", "calendly"] as const

type Answer = { status?: string; appeared?: boolean }
type ScanMeta = { named?: number; answers?: number; questions?: { engines?: Partial<Record<string, Answer>> }[] }

/** One weekly question scan → totals + per AI. An engine that returned no answer is not counted. */
export function tallyScan(meta: unknown): AiPart | null {
  const m = (meta ?? {}) as ScanMeta
  const engines: Partial<Record<Engine, Tally>> = {}
  for (const q of m.questions ?? []) {
    for (const e of ENGINES) {
      const a = q.engines?.[e]
      if (!a || (a.status !== "appeared" && a.status !== "not_appearing")) continue
      const t = (engines[e] ??= { named: 0, asked: 0 })
      t.asked++
      if (a.appeared || a.status === "appeared") t.named++
    }
  }
  const sum = Object.values(engines).reduce((t, x) => ({ named: t.named + x!.named, asked: t.asked + x!.asked }), { named: 0, asked: 0 })
  // Older rows only carry the totals.
  const named = sum.asked ? sum.named : Math.max(0, m.named ?? 0)
  const asked = sum.asked ? sum.asked : Math.max(0, m.answers ?? 0)
  return asked > 0 ? { named, asked, engines, from: "questions" } : null
}

/** One 4-AI visibility check (Audit) → totals + per AI. A result with no answer text is not counted. */
export function tallyAudit(results: { engine: string; appeared: boolean; response: string | null }[]): AiPart | null {
  const engines: Partial<Record<Engine, Tally>> = {}
  for (const r of results) {
    if (!(ENGINES as readonly string[]).includes(r.engine)) continue
    if (!r.appeared && !r.response?.trim()) continue
    const t = (engines[r.engine as Engine] ??= { named: 0, asked: 0 })
    t.asked++
    if (r.appeared) t.named++
  }
  const sum = Object.values(engines).reduce((t, x) => ({ named: t.named + x!.named, asked: t.asked + x!.asked }), { named: 0, asked: 0 })
  return sum.asked > 0 ? { ...sum, engines, from: "audit" } : null
}

type Pick = { mode: "first"; from: Date } | { mode: "last"; to?: Date; from?: Date }
const range = (p: Pick) => (p.mode === "first" ? { gte: p.from } : { ...(p.to ? { lt: p.to } : {}), ...(p.from ? { gte: p.from } : {}) })
const order = (p: Pick) => (p.mode === "first" ? "asc" : "desc") as "asc" | "desc"

export async function aiPart(userId: string, p: Pick): Promise<Part<AiPart>> {
  const scans = await db.mockActivity.findMany({ where: { userId, type: "question_scan", createdAt: range(p) }, orderBy: { createdAt: order(p) }, take: 4, select: { metadata: true, createdAt: true } })
  for (const s of scans) {
    const v = tallyScan(s.metadata)
    if (v) return { v, at: s.createdAt.toISOString() }
  }
  const audits = await db.audit.findMany({ where: { userId, createdAt: range(p) }, orderBy: { createdAt: order(p) }, take: 4, select: { createdAt: true, aiEngineResults: { select: { engine: true, appeared: true, response: true } } } })
  for (const a of audits) {
    const v = tallyAudit(a.aiEngineResults)
    if (v) return { v, at: a.createdAt.toISOString() }
  }
  return null
}

/** Every tracked answer between two dates (the guarantee's count): weekly question scans + visibility checks. */
export async function answersBetween(userId: string, start: Date, end: Date): Promise<Tally & { scans: number; checks: number }> {
  const [scans, audits] = await Promise.all([
    db.mockActivity.findMany({ where: { userId, type: "question_scan", createdAt: { gte: start, lte: end } }, select: { metadata: true } }),
    db.audit.findMany({ where: { userId, createdAt: { gte: start, lte: end } }, select: { aiEngineResults: { select: { engine: true, appeared: true, response: true } } } }),
  ])
  let named = 0, asked = 0
  for (const s of scans) { const t = tallyScan(s.metadata); if (t) { named += t.named; asked += t.asked } }
  for (const a of audits) { const t = tallyAudit(a.aiEngineResults); if (t) { named += t.named; asked += t.asked } }
  return { named, asked, scans: scans.length, checks: audits.length }
}

/**
 * Google rating and review count as of `at`: Google's OWN average and total for the listing (stored
 * on every sync, Integration.gmbRating / gmbReviewCount), never the newest 50 averaged. The rule is
 * `ratingAsOf` (lib/proof/rules.ts). null = Google returned nothing: "Not measured".
 */
export async function ratingPart(userId: string, at: Date): Promise<Part<RatingPart>> {
  const [integ, all, after, oldest, first] = await Promise.all([
    db.integration.findUnique({ where: { userId }, select: { gmbLocationId: true, gmbRating: true, gmbReviewCount: true, gmbRatingAt: true } }),
    db.gmbReview.aggregate({ where: { userId }, _sum: { rating: true }, _count: true }),
    db.gmbReview.aggregate({ where: { userId, publishedAt: { gt: at } }, _sum: { rating: true }, _count: true }),
    db.gmbReview.findFirst({ where: { userId }, orderBy: { publishedAt: "asc" }, select: { publishedAt: true } }),
    db.gmbReview.findFirst({ where: { userId }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
  ])
  const google = integ?.gmbLocationId && integ.gmbRatingAt && integ.gmbReviewCount != null ? { avg: integ.gmbRating, count: integ.gmbReviewCount, at: integ.gmbRatingAt.toISOString() } : null
  // Only needed until the first sync that stores Google's numbers: was my very first read a full page?
  const firstReadFull = !google && first ? (await db.gmbReview.count({ where: { userId, createdAt: { lte: new Date(first.createdAt.getTime() + 3_600_000) } } })) >= REVIEW_PAGE : false
  const v = ratingAsOf({ google, synced: { count: all._count, sum: all._sum.rating ?? 0, oldest: oldest?.publishedAt?.toISOString() ?? null }, after: { count: after._count, sum: after._sum.rating ?? 0 }, firstReadFull }, at)
  return v ? { v, at: at.toISOString() } : null
}

/** Calls from the Google listing between two dates (Google's own report; it lags about 3 days). */
export async function callsPart(userId: string, start: Date, end: Date): Promise<Part<number>> {
  const integ = await db.integration.findUnique({ where: { userId } })
  if (!integ?.gmbLocationId) return null
  const r = await within(getProfileActions(integ, start, end).catch(() => null), 8000, null)
  return r ? { v: r.calls, at: end.toISOString() } : null
}

/**
 * Leads between two dates: calls, forms and bookings my tag counted on the website, plus ad form
 * leads. null when nothing was counting yet (no counter row on or before the window's end and no
 * ad lead ever): that is "not measured", not zero.
 */
export async function leadsPart(userId: string, start: Date, end: Date): Promise<Part<number>> {
  const [days, earliest, adLeads, anyAd] = await Promise.all([
    db.mockActivity.findMany({ where: { userId, type: "tracking_event", createdAt: { gte: new Date(start.getTime() - DAY), lt: new Date(end.getTime() + DAY) } }, select: { metadata: true } }),
    db.mockActivity.findFirst({ where: { userId, type: "tracking_event", createdAt: { lt: end } }, select: { id: true } }),
    db.mockActivity.count({ where: { userId, type: "meta_ads_lead", createdAt: { gte: start, lt: end } } }),
    db.mockActivity.findFirst({ where: { userId, type: "meta_ads_lead", createdAt: { lt: end } }, select: { id: true } }),
  ])
  if (!earliest && !anyAd) return null
  const from = start.toISOString().slice(0, 10), to = end.toISOString().slice(0, 10)
  let site = 0
  for (const d of days) {
    const m = d.metadata as { day?: string; counts?: Record<string, number> } | null
    if (!m?.day || m.day < from || m.day >= to) continue
    for (const k of LEAD_KINDS) site += m.counts?.[k] ?? 0
  }
  return { v: site + adLeads, at: end.toISOString() }
}

/** Leads ever counted (for the "first lead" milestone). */
export async function leadsEver(userId: string): Promise<number> {
  const [days, ads] = await Promise.all([
    db.mockActivity.findMany({ where: { userId, type: "tracking_event" }, select: { metadata: true }, take: 400, orderBy: { createdAt: "desc" } }),
    db.mockActivity.count({ where: { userId, type: "meta_ads_lead" } }),
  ])
  let site = 0
  for (const d of days) for (const k of LEAD_KINDS) site += (d.metadata as { counts?: Record<string, number> } | null)?.counts?.[k] ?? 0
  return site + ads
}

/** Website visits: one Google Analytics snapshot (28-day sessions). */
export async function visitsPart(userId: string, p: Pick): Promise<Part<number>> {
  const where = p.mode === "first" ? { gte: p.from } : { ...(p.to ? { lt: p.to } : {}), gte: new Date((p.to?.getTime() ?? Date.now()) - 10 * DAY) }
  const s = await db.analyticsSnapshot.findFirst({ where: { userId, date: where }, orderBy: { date: order(p) }, select: { sessions: true, date: true } })
  return s ? { v: s.sessions, at: s.date.toISOString() } : null
}

/** Search Console: one day's sync (28-day totals per search). Position is weighted by impressions. */
export async function gscPart(userId: string, p: Pick): Promise<Part<GscPart>> {
  const where = p.mode === "first" ? { gte: p.from } : { ...(p.to ? { lt: p.to } : {}), gte: new Date((p.to?.getTime() ?? Date.now()) - 10 * DAY) }
  const one = await db.keywordRanking.findFirst({ where: { userId, date: where }, orderBy: { date: order(p) }, select: { date: true } })
  if (!one) return null
  const rows = await db.keywordRanking.findMany({ where: { userId, date: one.date }, select: { clicks: true, impressions: true, position: true } })
  let clicks = 0, impressions = 0, weighted = 0, page1 = 0
  for (const r of rows) {
    clicks += r.clicks
    impressions += r.impressions
    weighted += r.position * r.impressions
    if (r.impressions > 0 && r.position > 0 && r.position <= 10) page1++
  }
  return { v: { clicks, impressions, position: impressions ? Math.round((weighted / impressions) * 10) / 10 : null, page1 }, at: one.date.toISOString() }
}

/** The best page-1 search on the newest sync (for the "first page 1 ranking" milestone). */
export async function bestPageOne(userId: string): Promise<{ query: string; position: number } | null> {
  const one = await db.keywordRanking.findFirst({ where: { userId, date: { gte: new Date(Date.now() - 10 * DAY) } }, orderBy: { date: "desc" }, select: { date: true } })
  if (!one) return null
  const r = await db.keywordRanking.findFirst({ where: { userId, date: one.date, position: { gt: 0, lte: 10 }, impressions: { gte: 10 } }, orderBy: { impressions: "desc" }, select: { query: true, position: true } })
  return r ? { query: r.query, position: r.position } : null
}

/** Posts I published between two dates: Google updates, social posts, website posts and pages. */
export async function postsBetween(userId: string, start: Date | null, end: Date): Promise<{ google: number; social: number; site: number; total: number }> {
  const at = { ...(start ? { gte: start } : {}), lt: end }
  const [google, social, siteRows] = await Promise.all([
    db.gbpPost.count({ where: { userId, status: "posted", postedAt: at } }),
    db.mockActivity.count({ where: { userId, type: "social_published", createdAt: at } }),
    db.mockActivity.findMany({ where: { userId, type: "site_change", createdAt: at }, select: { metadata: true }, take: 2000 }),
  ])
  const site = siteRows.filter((r) => { const m = r.metadata as { op?: string; undone?: boolean } | null; return !m?.undone && (m?.op === "post" || m?.op === "page") }).length
  return { google, social, site, total: google + social + site }
}

export async function postsPart(userId: string, at: Date): Promise<Part<number>> {
  return { v: (await postsBetween(userId, null, at)).total, at: at.toISOString() }
}

export async function sitePart(userId: string, p: Pick): Promise<Part<SitePart>> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: "site_check", createdAt: range(p) }, orderBy: { createdAt: order(p) }, select: { metadata: true, createdAt: true } })
  const m = row?.metadata as { passed?: number; total?: number } | null
  return row && typeof m?.passed === "number" && typeof m.total === "number" && m.total > 0 ? { v: { pass: m.passed, total: m.total }, at: row.createdAt.toISOString() } : null
}

const safe = <T>(p: Promise<T>): Promise<T | null> => p.catch((e) => { console.warn("[proof] measure", e instanceof Error ? e.message : e); return null })

/**
 * Where the business stood when the work started (`start`). Flow numbers (calls, leads) are the 30
 * days BEFORE the start; state numbers (rating, posts) are as of the start; the rest is the first
 * measurement on or after it, each with its own date.
 */
export async function partsAtStart(userId: string, start: Date, only?: (keyof Parts)[]): Promise<Parts> {
  const want = (k: keyof Parts) => !only || only.includes(k)
  const before = new Date(start.getTime() - 30 * DAY)
  const near = new Date(start.getTime() - DAY)
  const [ai, rating, calls, leads, visits, gsc, posts, site] = await Promise.all([
    want("ai") ? safe(aiPart(userId, { mode: "first", from: near })) : null,
    want("rating") ? safe(ratingPart(userId, start)) : null,
    want("calls") ? safe(callsPart(userId, before, start)) : null,
    want("leads") ? safe(leadsPart(userId, before, start)) : null,
    want("visits") ? safe(visitsPart(userId, { mode: "first", from: new Date(start.getTime() - 7 * DAY) })) : null,
    want("gsc") ? safe(gscPart(userId, { mode: "first", from: new Date(start.getTime() - 7 * DAY) })) : null,
    want("posts") ? safe(postsPart(userId, start)) : null,
    want("site") ? safe(sitePart(userId, { mode: "first", from: before })) : null,
  ])
  return { ...emptyParts(), ai, rating, calls, leads, visits, gsc, posts, site }
}

/** Where the business stands today, on the same measures. */
export async function partsNow(userId: string, now = new Date()): Promise<Parts> {
  // Google's calls report lags about 3 days: end the window there, like the Briefing headline.
  const callsEnd = new Date(now.getTime() - 3 * DAY)
  const [ai, rating, calls, leads, visits, gsc, posts, site] = await Promise.all([
    safe(aiPart(userId, { mode: "last", from: new Date(now.getTime() - 21 * DAY) })),
    safe(ratingPart(userId, now)),
    safe(callsPart(userId, new Date(callsEnd.getTime() - 30 * DAY), callsEnd)),
    safe(leadsPart(userId, new Date(now.getTime() - 30 * DAY), now)),
    safe(visitsPart(userId, { mode: "last" })),
    safe(gscPart(userId, { mode: "last" })),
    safe(postsPart(userId, now)),
    safe(sitePart(userId, { mode: "last", from: new Date(now.getTime() - 45 * DAY) })),
  ])
  return { ...emptyParts(), ai, rating, calls, leads, visits, gsc, posts, site }
}

/** One calendar month on the same measures (flows = inside the month, states = as of its end). */
export async function partsOfMonth(userId: string, start: Date, end: Date): Promise<Parts> {
  const [ai, rating, calls, leads, visits, gsc, posts, site] = await Promise.all([
    safe(aiPart(userId, { mode: "last", from: start, to: end })),
    safe(ratingPart(userId, end)),
    safe(callsPart(userId, start, new Date(end.getTime() - DAY))),
    safe(leadsPart(userId, start, end)),
    safe(visitsPart(userId, { mode: "last", to: end })),
    safe(gscPart(userId, { mode: "last", to: end })),
    safe(postsBetween(userId, start, end).then((p) => ({ v: p.total, at: end.toISOString() }))),
    safe(sitePart(userId, { mode: "last", from: start, to: end })),
  ])
  return { ...emptyParts(), ai, rating, calls, leads, visits, gsc, posts, site }
}

/** Review replies posted to Google between two dates. */
export const repliesBetween = (userId: string, start: Date | null, end: Date) =>
  db.mockActivity.count({ where: { userId, type: "review_reply", createdAt: { ...(start ? { gte: start } : {}), lt: end } } })

/**
 * The jobs I did between two dates, from the ledger, for the hours line (lib/proof/rules.ts
 * JOB_MINUTES). Counted conservatively: a review reply counts once whether it was only written or
 * also posted; the AI check counts once per week however many scans ran.
 */
export async function jobCounts(userId: string, start: Date, end: Date): Promise<JobCounts> {
  const at = { gte: start, lt: end }
  const [blog, social, drafts, posted, google, siteRows, scans, report, email] = await Promise.all([
    db.mockActivity.count({ where: { userId, type: "post_draft", createdAt: at } }),
    db.mockActivity.count({ where: { userId, type: "social_post", createdAt: at } }),
    db.mockActivity.count({ where: { userId, type: "review_draft", createdAt: at } }),
    db.mockActivity.count({ where: { userId, type: "review_reply", createdAt: at } }),
    db.gbpPost.count({ where: { userId, createdAt: at } }),
    db.mockActivity.findMany({ where: { userId, type: "site_change", createdAt: at }, select: { metadata: true }, take: 2000 }),
    db.mockActivity.findMany({ where: { userId, type: { in: ["question_scan", "visibility_scan"] }, createdAt: at }, select: { createdAt: true }, take: 500 }),
    db.weeklyReport.count({ where: { userId, createdAt: at } }),
    Promise.all(["email_campaign_draft", "email_campaign_handoff"].map((type) => db.mockActivity.count({ where: { userId, type, createdAt: at } }))).then((x) => Math.max(...x)),
  ])
  // Website fixes: schema, llms.txt, robots, sitemap, titles, a refreshed page. Publishing a post is
  // part of writing it, and tracking set-up rows are not a fix for the owner.
  const fix = siteRows.filter((r) => { const m = r.metadata as { op?: string; undone?: boolean } | null; return !m?.undone && !!m?.op && !["post", "page", "tracking"].includes(m.op) }).length
  const weeks = new Set(scans.map((s) => Math.floor((s.createdAt.getTime() - 4 * DAY) / (7 * DAY)))) // Monday-based weeks
  return { blog, social, review: Math.max(drafts, posted), google, fix, ai_check: weeks.size, report, email }
}

/** What is already lined up: posts scheduled to go out, and drafts waiting for the owner's OK. */
export async function upcomingCounts(userId: string): Promise<{ scheduled: number; waiting: number }> {
  const now = new Date()
  const [gs, gd, social, site] = await Promise.all([
    db.gbpPost.count({ where: { userId, status: "scheduled", scheduledFor: { gt: now } } }),
    db.gbpPost.count({ where: { userId, status: "draft", createdAt: { gte: new Date(now.getTime() - 14 * DAY) } } }),
    db.mockActivity.findMany({ where: { userId, type: "social_post", createdAt: { gte: new Date(now.getTime() - 45 * DAY) } }, select: { metadata: true }, take: 200 }),
    db.mockActivity.findMany({ where: { userId, type: "post_draft", createdAt: { gte: new Date(now.getTime() - 60 * DAY) } }, select: { metadata: true }, take: 200 }),
  ])
  const st = (r: { metadata: unknown }) => (r.metadata as { status?: string } | null)?.status
  return { scheduled: gs + social.filter((r) => st(r) === "scheduled").length + site.filter((r) => st(r) === "scheduled").length, waiting: gd + social.filter((r) => st(r) === "draft").length + site.filter((r) => st(r) === "ready").length }
}
