// Data for the Briefing (/dashboard). Every figure is read from the DB or a connected account.
// Missing sources become an honest empty state ("Connect Google to see calls"), never a sample.
import { ratingPart } from "@/lib/proof/measure"
import { teamQueue, type QueueItem } from "@/lib/team/queue"
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { getProfileActions } from "@/lib/gmb"
import { eventDays, type EventDay } from "@/lib/tracking-events"
import { countLeads, getAccess } from "@/lib/metaads/store"
import { aiAnswersNow, latestQuestionScan } from "@/lib/questions"
import { AI_ANSWERS_LABEL, AI_ENGINES_LABEL, answersValue } from "@/lib/ai-measure"
import { getEngineEvidence } from "@/lib/engine-evidence"
import { getAgentSettings } from "@/lib/agent/settings"
import { GOOGLE_LISTING_HREF, GOOGLE_SEARCH_HREF, setupProgress } from "@/lib/agent/setup"
import { GA_SCOPE, LISTING_SCOPE, SEARCH_SCOPE, grantedScopes } from "@/lib/google-scopes"
import { gaScopeAllowed } from "@/lib/google"
import { hasGrowth, hasMarketing, hasPaidPlan, hasPro, isComped } from "@/lib/billing"
import { startWeekRun, WEEK_RUN, type WeekRun } from "@/lib/agent/week"
import { runAsUser } from "@/lib/usage"
import { listPosts, listAccounts } from "@/lib/social/store"
import { PLATFORM_NAME } from "@/lib/social/types"
import { imageUrl } from "@/lib/images"
import { LEDGER_TYPES, ledgerText, ENGINE_NAME, ENGINE_ORDER } from "@/lib/agent/briefing"
import { getSiteAlerts } from "@/lib/seo/site-vitals"
import { REVIEW_DRAFT } from "@/lib/approvals"
import type { Chip } from "@/lib/agent/types"
import { getAiCards, type AiCard } from "./ai-cards"
import { scheduledSitePosts } from "./site-posts"
import { pendingLinkNews } from "@/lib/seo/site-watch"
import { lastReadyNichePosts } from "@/lib/niche-posts"
import { agoWords, isBreakout, RECENT_DAYS, riseLabel } from "@/lib/niche-trends"
import { ART, ago, cached, headlineOf, n, pctChange, short, whenAhead, within } from "./common"
import type { Channel } from "@/components/workspace/ds/channel"

const DAY = 86_400_000

export type Part = { label: string; value: number; prev: number | null }
export type Headline = { total: number; prev: number | null; parts: Part[]; days: number; missing: string[] } | { total: null; missing: string[] }
export type Tile = { key: string; label: string; value: string | null; delta: string | null; empty: string; href?: string }
export type GoingItem = {
  id: string
  kind: "social" | "gbp" | "site"
  lane: string
  big: string
  small: string
  title: string
  text: string
  image: string | null
  at: string
  when: string
  art: string
  /** Where it goes, for the channel marks (social = its platforms). */
  channels: Channel[]
}
/** What a button does: open a page, run an existing agent chip, open a chat thread, or open the autopilot warning. */
export type Act = { label: string; href?: string; chip?: Chip; topic?: string; autopilot?: boolean; primary?: boolean }
export type Question = { id: string; eyebrow: string; title: string; text: string; fallback: string; acts: Act[]; review?: { ai: string; claim: string; truth: string; fix: Chip } | null; /** Setup questions: which step of how many. */ step?: { n: number; total: number } | null }
/**
 * One thing I did. `kind` is the plain label ("Social", "Website"…), `channel` the mark when
 * there is one. `href` = the live thing (external), `open` = where it lives in the app,
 * `draftId` = a website draft that opens in the editor.
 */
export type DoneItem = { id: string; kind: string; channel: Channel | null; text: string; when: string; at: string; href: string | null; open: string | null; draftId: string | null }

export type PlanItem = { kind: "blog" | "google" | "social"; title: string; day: string; status: string; needsOk: boolean; /** Approved, waiting for a connection (lib/needs.ts). */ waiting?: boolean }
export type WeekPlan = { runId: string; running: boolean; items: PlanItem[]; summary: string; needsOk: number } | null

export type ConnectStep = { key: string; label: string; ok: boolean; act: Act }

export type BriefingData = {
  plan: WeekPlan
  /** Website pages written and waiting or scheduled (post_draft ready / scheduled). */
  pagesInProgress: number
  /** Something real happened in the period (a published item or a lead): the recap has content. */
  recapReady: boolean
  /** Connections that feed the numbers, for the compact setup bar. */
  connected: { n: number; total: number; next: Act | null; steps?: ConnectStep[] }
  firstName: string | null
  /** Greeting fallback when there is no first name (email signups are never asked for one). */
  businessName?: string | null
  ai: AiCard[]
  headline: Headline
  tiles: Tile[]
  question: Question | null
  going: GoingItem[]
  waiting: number
  waitingTopic: string
  autopilot: boolean
  done: DoneItem[]
  /** Speed turned poor / structured data now states a wrong fact (lib/seo/site-vitals.ts). */
  siteAlerts?: { text: string; href: string }[]
  /** Teams: sent for review / approved and waiting for a publisher (lib/team/queue.ts). Empty without a team. */
  team?: QueueItem[]
  /** One strong trend from this week's look (Research → Ideas, Trending in your niche), else absent. */
  trending?: TrendTeaser | null
  /** Approved work that waits for a connection (lib/needs.ts): never lost, shown until it's connected. */
  blocked?: import("@/lib/needs").WaitingGroup[]
  /** Asked only when the owner opens "Calls and leads" with nothing counted: what would start the count (lib/needs.ts). */
  countNeeds?: import("@/lib/needs-rules").Need[]
  /** Proof of value (lib/workspace/proof.ts): since-you-joined strip, milestones, last month's recap, the day-90 card. Set by the page. */
  proof?: import("@/lib/workspace/proof").ProofBrief | null
}
export type TrendTeaser = { title: string; meta: string; pill: string; href: string }

/**
 * The Briefing teaser: shown only when this week's look (8 days) found something strong: a Google
 * search rising 300%+ (or a breakout), or a video / Instagram post from the last 30 days getting 3×
 * the usual views or likes a day. Built from the stored numbers only.
 */
export async function getTrendTeaser(userId: string): Promise<TrendTeaser | null> {
  const p = await lastReadyNichePosts(userId)
  if (!p || Date.now() - Date.parse(p.at) > 8 * DAY) return null
  const href = "/dashboard/research?tab=ideas#trending"
  const rise = (p.rising ?? []).filter((r) => r.value >= 300).sort((a, b) => b.value - a.value)[0]
  if (rise) return { title: `More people are searching for “${short(rise.query, 60)}”`, meta: isBreakout(rise.value) ? `Google calls it a breakout in ${rise.where} this month` : `Up ${n(Math.round(rise.value))}% on Google in ${rise.where} this month`, pill: riseLabel(rise.value), href }
  const v = p.items.filter((i) => i.fit !== false && (i.liftKind === "pace" || i.liftKind === "likes") && (i.lift ?? 0) >= 3 && i.ageDays != null && i.ageDays <= RECENT_DAYS).sort((a, b) => (b.lift ?? 0) - (a.lift ?? 0))[0]
  if (v) {
    const lift = v.lift ?? 0
    const what = v.platform === "youtube" ? "video" : "Instagram post"
    return { title: `A ${what} in your niche is catching on`, meta: `${v.liftKind === "pace" ? `${n(v.metrics.views ?? 0)} views` : `${n(v.metrics.likes ?? 0)}${v.metrics.likesAtLeast ? "+" : ""} likes`} in ${agoWords(v.ageDays) ?? "a few days"}. I can make your version.`, pill: `${lift >= 10 ? Math.round(lift) : lift.toFixed(1)}× usual`, href }
  }
  return null
}

/** Calls from the Google listing over [start, end], cached 6h (Google's data lags ~3 days). */
async function googleCalls(userId: string, integ: NonNullable<Awaited<ReturnType<typeof db.integration.findUnique>>>) {
  return cached(`ws:gbp-calls:${userId}`, 6 * 3_600_000, async () => {
    const end = new Date(Date.now() - 3 * DAY)
    const [now, prev] = await within(
      Promise.all([
        getProfileActions(integ, new Date(end.getTime() - 29 * DAY), end),
        getProfileActions(integ, new Date(end.getTime() - 59 * DAY), new Date(end.getTime() - 30 * DAY)),
      ]),
      7000,
      [null, null] as const,
    )
    return now ? { now: now.calls, prev: prev?.calls ?? null } : null
  })
}

const LEAD_KINDS = { phone: "phone", email: "message", form: "message", hubspot: "message", typeform: "message", calendly: "booking" } as const
function splitLeads(days: EventDay[]) {
  const cut = new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10)
  const out = { now: { phone: 0, message: 0, booking: 0 }, prev: { phone: 0, message: 0, booking: 0 }, hasPrev: false }
  for (const d of days) {
    if (d.day < cut) out.hasPrev = true
    const bucket = d.day >= cut ? out.now : out.prev
    for (const [k, g] of Object.entries(LEAD_KINDS)) bucket[g] += d.counts?.[k as keyof typeof LEAD_KINDS] ?? 0
  }
  return out
}

export async function getHeadline(user: User): Promise<Headline> {
  const [integ, settings, meta] = await Promise.all([
    db.integration.findUnique({ where: { userId: user.id } }),
    getAgentSettings(user.id),
    getAccess(user.id).catch(() => null),
  ])
  const parts: Part[] = []
  const missing: string[] = []
  if (integ?.gmbLocationId) {
    const c = await googleCalls(user.id, integ).catch(() => null)
    if (c) parts.push({ label: "Calls from Google", value: c.now, prev: c.prev })
  } else missing.push("Connect your Google listing and I’ll count the calls it brings.")

  if (settings.tracking?.on) {
    const days = await eventDays(user.id, 60).catch(() => [])
    const s = splitLeads(days)
    // No counter rows before the window = tracking wasn't on yet, so there is nothing to compare with.
    const pv = (x: number) => (s.hasPrev ? x : null)
    parts.push({ label: "Calls from your website", value: s.now.phone, prev: pv(s.prev.phone) })
    parts.push({ label: "Messages and forms", value: s.now.message, prev: pv(s.prev.message) })
    if (s.now.booking || s.prev.booking) parts.push({ label: "Bookings", value: s.now.booking, prev: pv(s.prev.booking) })
  } else missing.push("Turn on lead tracking and I’ll count calls, forms and bookings from your website.")

  if (meta) {
    const [now, all] = await Promise.all([countLeads(user.id, 30), countLeads(user.id, 60)]).catch(() => [0, 0])
    if (now || all) parts.push({ label: "Leads from your ads", value: now, prev: all > now ? all - now : null })
  }

  if (!parts.length) return { total: null, missing }
  const total = parts.reduce((a, p) => a + p.value, 0)
  const prev = parts.every((p) => p.prev != null) ? parts.reduce((a, p) => a + (p.prev ?? 0), 0) : null
  return { total, prev, parts, days: 30, missing }
}

export async function getTiles(user: User): Promise<Tile[]> {
  const [answers, snap, integ] = await Promise.all([
    aiAnswersNow(user.id),
    db.analyticsSnapshot.findFirst({ where: { userId: user.id }, orderBy: { date: "desc" } }),
    db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gaPropertyId: true } }),
  ])
  const tiles: Tile[] = []

  // AI answers: the weekly question scan across the four AIs, else the per-AI evidence.
  if (answers) {
    tiles.push({ key: "ai", label: AI_ANSWERS_LABEL, value: answersValue(answers), delta: null, empty: "" })
  } else {
    const ev = await getEngineEvidence({ id: user.id, email: user.email }).catch(() => null)
    const known = ENGINE_ORDER.filter((e) => ev?.[e] && ev[e].state !== "unknown")
    const yes = known.filter((e) => ev![e].state === "found" || ev![e].state === "partial")
    tiles.push(known.length
      ? { key: "ai", label: AI_ENGINES_LABEL, value: `${yes.length} of ${known.length}`, delta: null, empty: "" }
      : { key: "ai", label: AI_ANSWERS_LABEL, value: null, delta: null, empty: "My first check runs this week." })
  }

  // Website visits: Google Analytics, synced as 28-day totals.
  if (snap && Date.now() - snap.date.getTime() < 10 * DAY) {
    const before = await db.analyticsSnapshot.findFirst({
      where: { userId: user.id, date: { gte: new Date(snap.date.getTime() - 35 * DAY), lte: new Date(snap.date.getTime() - 21 * DAY) } },
      orderBy: { date: "desc" },
    })
    const p = pctChange(snap.sessions, before?.sessions)
    tiles.push({ key: "visits", label: "Website visits · 28 days", value: n(snap.sessions), delta: p == null ? null : `${p > 0 ? "+" : ""}${p}%`, empty: "" })
  } else {
    tiles.push({ key: "visits", label: "Website visits", value: null, delta: null, empty: integ?.gaPropertyId ? "I’m reading your visits from Google now." : "Connect Google Analytics and I’ll show your visits.", href: integ?.gaPropertyId ? undefined : "/dashboard/settings/integrations" })
  }

  // Google rating: Google's own average for the listing (lib/proof/measure.ts ratingPart), never
  // my own average of the newest reviews.
  if (integ?.gmbLocationId) {
    const [rating, fresh] = await Promise.all([
      ratingPart(user.id, new Date()).catch(() => null),
      db.gmbReview.count({ where: { userId: user.id, publishedAt: { gte: new Date(Date.now() - 30 * DAY) } } }),
    ])
    tiles.push(rating?.v.avg != null
      ? { key: "rating", label: "Google rating", value: `${rating.v.avg.toFixed(1)} ★`, delta: fresh ? `${fresh} new review${fresh === 1 ? "" : "s"}` : null, empty: "" }
      : { key: "rating", label: "Google rating", value: null, delta: null, empty: "I read your reviews every day. Your rating shows here with the first one." })
  } else {
    tiles.push({ key: "rating", label: "Google rating", value: null, delta: null, empty: "Connect your Google listing and I’ll show your rating.", href: GOOGLE_LISTING_HREF })
  }

  // Social: people reached by the posts I published in the last 30 days (Instagram / Facebook / LinkedIn
  // numbers from the platforms), else followers and their growth from the daily snapshots.
  if (hasMarketing(user)) {
    const t = await socialTile(user.id).catch(() => null)
    if (t) tiles.push(t)
  }

  // Return on ad spend, once ads have spent (lib/roas): tracked only, else how to turn it on.
  if (hasGrowth(user)) {
    const roas = await roasTile(user).catch(() => null)
    if (roas) tiles.unshift(roas)
  }
  return tiles
}

async function socialTile(userId: string): Promise<Tile | null> {
  const [posts, audience] = await Promise.all([listPosts(userId, 60), import("@/lib/social/meta-stats").then((m) => m.audienceOf(userId))])
  const since = Date.now() - 30 * DAY
  let reach = 0, counted = 0
  for (const p of posts) {
    if (!p.publishedAt || Date.parse(p.publishedAt) < since) continue
    for (const r of p.results ?? []) {
      const v = r.ok ? r.stats?.reach ?? null : null
      if (v != null) { reach += v; counted++ }
    }
  }
  const main = audience.find((a) => a.platform === "instagram" && a.followers != null) ?? audience.find((a) => a.followers != null)
  const growth = main?.change != null ? `${main.change > 0 ? "+" : ""}${n(main.change)} ${PLATFORM_NAME[main.platform]} followers` : null
  if (counted) return { key: "social", label: "People reached · 30 days", value: n(reach), delta: growth ?? `${counted} post${counted === 1 ? "" : "s"}`, empty: "", href: "/dashboard/social" }
  if (main) return { key: "social", label: `${PLATFORM_NAME[main.platform]} followers`, value: n(main.followers!), delta: main.change != null ? `${main.change > 0 ? "+" : ""}${n(main.change)} in 30 days` : null, empty: "", href: "/dashboard/social" }
  return null
}

async function roasTile(user: User): Promise<Tile | null> {
  const [meta, gacc] = await Promise.all([getAccess(user.id).catch(() => null), import("@/lib/gads/store").then((m) => m.getGadsAccount(user.id)).catch(() => null)])
  if (!meta && !gacc?.customerId) return null
  const { getRoas } = await import("@/lib/roas/sources")
  const { fmtRoas } = await import("@/lib/roas/rules")
  const r = await within(getRoas(user), 3000, null)
  if (!r) return null
  const w = r.windows[30]
  if (!w.platforms.some((p) => p.spend > 0)) return null
  const o = w.overall
  return o.roas !== null && o.revenue !== null && o.currency
    ? { key: "roas", label: "Tracked ROAS · 30 days", value: fmtRoas(o.roas), delta: `${new Intl.NumberFormat("en-US", { style: "currency", currency: o.currency, maximumFractionDigits: 0 }).format(o.revenue)} in sales`, empty: "", href: "/dashboard/ads" }
    : { key: "roas", label: "Return on ad spend", value: null, delta: null, empty: r.next ?? "Mark a lead as won and I’ll show what your ads earn.", href: "/dashboard/ads" }
}

/** Scheduled social and Google posts: they go out on their own, and Stop holds them. */
export async function getGoing(user: User): Promise<GoingItem[]> {
  const now = Date.now()
  const out: GoingItem[] = []
  if (hasMarketing(user)) {
    const [posts, accounts] = await Promise.all([listPosts(user.id, 40).catch(() => []), listAccounts(user.id).catch(() => [])])
    const byId = new Map(accounts.map((a) => [a.id, a]))
    for (const p of posts) {
      if (p.status !== "scheduled" || !p.scheduledFor || Date.parse(p.scheduledFor) < now - 10 * 60_000) continue
      const accs = p.accountIds.map((id) => byId.get(id)).filter((a): a is NonNullable<typeof a> => !!a)
      const where = Array.from(new Set(accs.map((a) => PLATFORM_NAME[a.platform])))
      const channels = Array.from(new Set(accs.map((a) => a.platform as string).filter((x): x is Channel => x === "facebook" || x === "instagram" || x === "linkedin" || x === "x")))
      out.push({
        id: p.id, kind: "social", lane: where.length ? `Social · ${where.join(" & ")}` : "Social post",
        big: short(p.title || headlineOf(p.text, 40), 40), small: where.length ? `${where.length} account${where.length === 1 ? "" : "s"}` : "",
        title: headlineOf(p.text), text: p.text, image: p.imageId ? imageUrl(p.imageId) : null,
        at: p.scheduledFor, when: whenAhead(p.scheduledFor), art: ART.social, channels,
      })
    }
  }
  const gbp = await db.gbpPost.findMany({ where: { userId: user.id, status: "scheduled", scheduledFor: { gte: new Date(now - 10 * 60_000) } }, orderBy: { scheduledFor: "asc" }, take: 6 })
  for (const g of gbp) {
    out.push({
      id: g.id, kind: "gbp", lane: "Google post", big: short(headlineOf(g.content, 40), 40), small: "On your Google listing",
      title: headlineOf(g.content), text: g.content, image: null, at: g.scheduledFor!.toISOString(), when: whenAhead(g.scheduledFor!.toISOString()), art: ART.google, channels: ["google"],
    })
  }
  for (const p of await scheduledSitePosts(user.id).catch(() => [])) {
    const at = p.m.scheduledFor!
    out.push({
      id: p.id, kind: "site", lane: "Website · new post", big: short(p.m.title ?? "New post", 40), small: "On your website",
      title: p.m.title ?? "New post", text: p.m.excerpt || headlineOf(p.m.markdown ?? "", 200), image: p.m.imageId ? imageUrl(p.m.imageId) : null,
      at, when: whenAhead(at), art: ART.blog, channels: ["web"],
    })
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(0, 9)
}

/** Things written but waiting for the owner's OK (autopilot off, or not covered by it). */
async function waitingCount(user: User): Promise<{ total: number; topic: string }> {
  const integ = await db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gmbAccountId: true } })
  const gmb = !!(integ?.gmbAccountId && integ?.gmbLocationId)
  const [social, gbp, reviews] = await Promise.all([
    hasMarketing(user) ? listPosts(user.id, 30).then((p) => p.filter((x) => x.status === "draft").length).catch(() => 0) : 0,
    gmb ? db.gbpPost.count({ where: { userId: user.id, status: "draft", createdAt: { gte: new Date(Date.now() - 14 * DAY) } } }) : 0,
    gmb ? db.mockActivity.count({ where: { userId: user.id, type: REVIEW_DRAFT, createdAt: { gte: new Date(Date.now() - 14 * DAY) } } }) : 0,
  ])
  const total = social + gbp + reviews
  const topic = social >= gbp && social >= reviews ? "social" : reviews >= gbp ? "reviews" : "content"
  return { total, topic }
}

export async function getQuestion(user: User, waiting: { total: number; topic: string }, autopilot: boolean): Promise<Question | null> {
  const [qs, setup, settings] = await Promise.all([latestQuestionScan(user.id).catch(() => null), setupProgress(user).catch(() => null), getAgentSettings(user.id)])
  // 1. A fact an AI gets wrong: the owner confirms the truth before I publish a correction.
  const fresh = qs && Date.now() - qs.at.getTime() < 14 * DAY ? qs.scan : null
  const high = fresh?.facts.issues.find((i) => i.severity === "high")
  if (high) {
    const ai = ENGINE_NAME[high.engine as keyof typeof ENGINE_NAME] ?? "An AI"
    return {
      id: `fact:${short(high.claim, 40)}`, eyebrow: "AI answers · a fact to check",
      title: `${ai} tells customers “${short(high.claim, 120)}”. Is that wrong?`,
      text: `Your site says: ${short(high.truth, 200)}. The correction is written and ready.`,
      fallback: "Nothing on your site changes until you confirm.",
      acts: [{ label: "See every answer", topic: "answers" }],
      review: { ai, claim: high.claim, truth: high.truth, fix: { label: "Write the correction", action: { type: "draft", topic: `The facts about ${user.businessName ?? "our business"}: ${short(high.truth, 160)}` } } },
    }
  }
  // 2. The weekly site check found new broken links (lib/seo/site-watch.ts): the fix is drafted.
  const links = await pendingLinkNews(user.id).catch(() => null)
  if (links) {
    const n = links.count
    return {
      id: `links:${links.id}`, eyebrow: "Website · links to fix",
      title: `My weekly check found ${n} new broken link${n === 1 ? "" : "s"} on your site.`,
      text: links.drafts
        ? `They’re on ${links.pages} page${links.pages === 1 ? "" : "s"}. The fix is ready in ${links.drafts === 1 ? "a draft" : `${links.drafts} drafts`}. Take a look and publish.`
        : `They’re on ${links.pages} page${links.pages === 1 ? "" : "s"}. These need your web person. Open the list and I’ll show where each one is.`,
      fallback: "Nothing on your site changes until you publish.",
      acts: [{ label: "Fix the links", href: "/dashboard/tracking#links", primary: true }],
    }
  }
  // 3. The essentials, one at a time (lib/agent/setup.ts): voice, brand, then the ONE key
  // connection. Everything else is asked at the moment of need (lib/needs.ts), never here.
  const next = setup?.next
  if (next && !next.optional) {
    const chip = next.chip
    const act: Act = chip?.action.type === "link" ? { label: chip.label, href: chip.action.href, primary: true } : chip?.action.type === "thread" ? { label: chip.label, topic: chip.action.topic, primary: true } : chip ? { label: chip.label, chip, primary: true } : { label: "Set it up", topic: "setup", primary: true }
    return {
      id: `setup:${next.key}`, eyebrow: "Setup", step: { n: next.n, total: setup!.total }, title: next.name, text: next.payoff ? `${next.why} ${next.payoff}` : next.why,
      fallback: "That’s all I need to start. I’ll ask for anything else when I need it.",
      acts: [act],
    }
  }
  // 3. Money: ads never run without a monthly limit the owner set.
  if (hasGrowth(user) && !settings.autopilot?.adBudget) {
    return {
      id: "money:adBudget", eyebrow: "Ads · budget", title: "What’s the most I can spend on ads each month?",
      text: "One limit across Google and Meta together. They bill you directly, and I never mark it up.",
      fallback: "No ad runs until you set it.",
      acts: [{ label: "Set my monthly limit", primary: true, chip: { label: "Set my monthly budget", action: { type: "agent-op", endpoint: "autopilot", body: { op: "budget" }, form: { text: "What’s the most you want to spend on ads each month, across Google and Meta together?", fields: [{ name: "amount", label: "Monthly ad budget", type: "text", placeholder: "500", value: "", required: true }], cta: "Save my budget", fine: "A number in the currency you pay Google and Meta in. I never go over it." } } } }],
    }
  }
  // 4. Autopilot is off and finished work is waiting: one switch instead of a queue. Not on Starter:
  // nothing goes out on its own there, so there is no Autopilot to offer.
  if (!autopilot && waiting.total > 0 && hasPro(user)) {
    return {
      id: `autopilot:${waiting.total}`, eyebrow: "Autopilot",
      title: `${waiting.total} thing${waiting.total === 1 ? " is" : "s are"} ready. Want me to send finished work on my own from now on?`,
      text: "With Autopilot on, finished posts and replies go out on schedule. Each one shows under “Going out soon” first, where you can stop it.",
      fallback: "Your call. Until then, they wait for your OK.",
      acts: [{ label: "Turn on Autopilot", autopilot: true, primary: true }, { label: "Look at them first", topic: waiting.topic }],
    }
  }
  return null
}

/** The plain label, channel mark and in-app home of one ledger entry. */
export function doneKind(type: string, meta: Record<string, unknown>): { kind: string; channel: Channel | null; open: string | null } {
  if (type === "social_published" || (type === "draft_written" && meta.kind === "social")) return { kind: "Social", channel: null, open: "/dashboard/social" }
  if (type === "draft_written") return { kind: meta.kind === "video_script" ? "Video" : "Writing", channel: null, open: null }
  if (type === "post_draft") return { kind: "Website", channel: "web", open: null }
  if (type === "gbp_post" || type === "gbp_post_draft") return { kind: "Google listing", channel: "google", open: "/dashboard/posts" }
  if (/review/.test(type)) return { kind: "Reviews", channel: "google", open: "/dashboard/reviews" }
  if (/email/.test(type)) return { kind: "Email", channel: "email", open: "/dashboard/email" }
  if (/ads/.test(type)) return { kind: "Ads", channel: null, open: "/dashboard/ads" }
  if (/^(question_scan|visibility_scan|citation_scan|win)$/.test(type)) return { kind: "AI answers", channel: null, open: "/dashboard/citations" }
  if (/^(site_change|site_check|site_links|handoff_sent|cwv_check|schema_audit)$/.test(type)) return { kind: "Website", channel: "web", open: "/dashboard/tracking" }
  if (type === "competitors" || type === "content_gaps") return { kind: "Research", channel: null, open: "/dashboard/research?tab=competitors" }
  if (type === "insights") return { kind: "Research", channel: null, open: "/dashboard/research" }
  if (type === "week_run") return { kind: "Plan", channel: null, open: "/dashboard/social/calendar" }
  if (type === "voice_learned") return { kind: "Your voice", channel: null, open: "/dashboard/settings/business" }
  if (type === "guarantee_credit") return { kind: "Billing", channel: null, open: "/dashboard/settings/billing" }
  return { kind: "Team", channel: null, open: null }
}

export async function getDone(userId: string, days = 7): Promise<DoneItem[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: { in: LEDGER_TYPES }, createdAt: { gte: new Date(Date.now() - days * DAY) } }, orderBy: { createdAt: "desc" }, take: 80 })
  const seen = new Set<string>()
  const out: DoneItem[] = []
  for (const w of rows) {
    const meta = (w.metadata ?? {}) as Record<string, unknown>
    const text = ledgerText(w.type, w.title, meta)
    if (!text) continue
    const key = `${w.createdAt.toISOString().slice(0, 10)}|${text}`
    if (seen.has(key)) continue
    seen.add(key)
    const href = typeof meta.url === "string" && /^https?:\/\//.test(meta.url) && !meta.undone ? meta.url : null
    const k = doneKind(w.type, meta)
    out.push({ id: w.id, kind: k.kind, channel: k.channel, text, when: ago(w.createdAt.toISOString()), at: w.createdAt.toISOString(), href, open: k.open, draftId: w.type === "post_draft" && !href ? w.id : null })
    if (out.length >= 14) break
  }
  return out
}

export async function getBriefingData(user: User): Promise<BriefingData> {
  const settings = await getAgentSettings(user.id)
  const autopilot = !!settings.autoApprove
  const [ai, headline, tiles, going, waiting, done] = await Promise.all([
    getAiCards(user).catch(() => []),
    getHeadline(user).catch((): Headline => ({ total: null, missing: [] })),
    getTiles(user).catch(() => []),
    getGoing(user).catch(() => []),
    waitingCount(user).catch(() => ({ total: 0, topic: "content" })),
    getDone(user.id).catch(() => []),
  ])
  const team = await teamQueue(user.id).catch(() => [])
  const question = await getQuestion(user, waiting, autopilot).catch(() => null)
  const [plan, pagesInProgress, published, connected, siteAlerts, trending] = await Promise.all([
    going.length ? Promise.resolve(null) : getPlan(user).catch(() => null),
    db.mockActivity.count({ where: { userId: user.id, type: "post_draft", OR: [{ metadata: { path: ["status"], equals: "ready" } }, { metadata: { path: ["status"], equals: "scheduled" } }] } }),
    db.mockActivity.count({ where: { userId: user.id, type: { in: ["gbp_post", "social_published", "site_change", "review_reply", "email_campaign_handoff"] }, createdAt: { gte: new Date(Date.now() - 30 * DAY) } } }),
    getConnected(user).catch(() => ({ n: 0, total: 0, next: null })),
    getSiteAlerts(user.id).catch(() => []),
    hasPaidPlan(user) || isComped(user.email) ? getTrendTeaser(user.id).catch(() => null) : Promise.resolve(null),
  ])
  const recapReady = published > 0 || (headline.total ?? 0) > 0
  // Moment of need (lib/needs.ts): approvals waiting on a connection, and what would start the count.
  const { connState, waitingView, needsFor } = await import("@/lib/needs")
  const st = await connState(user, { settings }).catch(() => null)
  const blocked = st ? await waitingView(user, st, settings).catch(() => []) : []
  const count = st && headline.total == null ? await needsFor(user, ["leads", "calls"], st).catch(() => null) : null
  const countNeeds = count ? [count.calls, count.leads].filter((n): n is NonNullable<typeof n> => !!n) : []
  return { plan, pagesInProgress, recapReady, connected, firstName: user.fullName?.trim().split(/\s+/)[0] || null, businessName: user.businessName, ai, headline, tiles, question, going, waiting: waiting.total, waitingTopic: waiting.topic, autopilot, done, siteAlerts, team, trending, blocked, countNeeds }
}

const KIND_WORD = { blog: ["page that answers AI questions", "pages that answer AI questions"], google: ["Google post", "Google posts"], social: ["social post", "social posts"] } as const
const planKicked = new Set<string>()

/**
 * Nothing scheduled: show this week's plan from the existing week run (lib/agent/week.ts). If there
 * is no run in the last 7 days, start one in the background (paid plans, once per brand).
 */
export async function getPlan(user: User): Promise<WeekPlan> {
  const row = await db.mockActivity.findFirst({ where: { userId: user.id, type: WEEK_RUN, createdAt: { gte: new Date(Date.now() - 7 * DAY) } }, orderBy: { createdAt: "desc" }, select: { id: true, metadata: true } })
  if (!row) {
    if ((!hasPaidPlan(user) && !isComped(user.email)) || planKicked.has(user.id)) return null
    // The first run after payment writes the first week itself, after its checks (lib/first-run.ts).
    if (await (await import("@/lib/first-run")).weekHeld(user.id).catch(() => false)) return null
    planKicked.add(user.id)
    setTimeout(() => planKicked.delete(user.id), 6 * 3_600_000)
    const id = await runAsUser(user.id, () => startWeekRun(user.id)).catch(() => null)
    return id ? { runId: id, running: true, items: [], summary: "", needsOk: 0 } : null
  }
  const run = row.metadata as WeekRun
  if (run.status === "failed") return null
  // Items the owner approved that wait for a connection don't ask for an OK again (lib/needs.ts).
  const held = new Set(((await getAgentSettings(user.id)).waiting ?? []).map((w) => w.id))
  const items: PlanItem[] = (run.items ?? []).filter((i) => i.status !== "failed").map((i) => {
    const open = (i.kind === "social" && i.socialId && i.socialStatus === "draft") || (i.kind === "google" && i.postId && i.status === "ready") || (i.kind === "blog" && i.draftId && i.status === "ready") ? true : false
    const waiting = open && held.has((i.kind === "social" ? i.socialId : i.kind === "google" ? i.postId : i.draftId) ?? "")
    return { kind: i.kind, title: i.title, day: i.day, status: i.status, needsOk: open && !waiting, waiting }
  })
  const counts = (["social", "blog", "google"] as const).map((k) => [k, items.filter((i) => i.kind === k).length] as const).filter(([, c]) => c)
  const summary = counts.map(([k, c]) => `${c} ${KIND_WORD[k][c === 1 ? 0 : 1]}`).join(" · ")
  return { runId: row.id, running: run.status === "running", items, summary, needsOk: items.filter((i) => i.needsOk).length }
}

/** How many of the connections behind the numbers are on, and the next one to connect. */
async function getConnected(user: User): Promise<BriefingData["connected"]> {
  const [integ, s] = await Promise.all([db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gaPropertyId: true, gscSiteUrl: true } }), getAgentSettings(user.id)])
  const scopes = grantedScopes(s.googleScopes, integ)
  const list: ConnectStep[] = [
    // Each button asks Google only for what its label says (lib/google-scopes.ts), and comes back here.
    { key: "google", label: "Google listing", ok: !!integ?.gmbLocationId, act: { label: "Connect your Google listing", href: scopes.includes(LISTING_SCOPE) ? "/dashboard/settings/integrations" : GOOGLE_LISTING_HREF } },
    { key: "gsc", label: "Google searches", ok: !!integ?.gscSiteUrl, act: { label: "Connect Search Console", href: scopes.includes(SEARCH_SCOPE) ? "/dashboard/settings/integrations" : GOOGLE_SEARCH_HREF } },
    // Analytics only where Google lets me ask for it (GA_SCOPE_ENABLED / founders), or where it is already on.
    ...(integ?.gaPropertyId || gaScopeAllowed(user.email) ? [{ key: "ga", label: "Google Analytics", ok: !!integ?.gaPropertyId, act: { label: scopes.includes(GA_SCOPE) ? "Pick your Analytics property" : "Connect Google Analytics", href: scopes.includes(GA_SCOPE) ? "/dashboard/settings/integrations" : "/api/integrations/google/connect?go=1&want=analytics" } }] : []),
    { key: "site", label: "Your website", ok: !!(s.wp || s.site || s.tagSeen || s.tagCheck?.inHtml), act: { label: "Connect your website", chip: { label: "Connect my website", action: { type: "wp-connect" } } } },
  ]
  if (hasPro(user)) list.push({ key: "tracking", label: "Lead tracking", ok: !!s.tracking?.on, act: { label: "Turn on lead tracking", topic: "tracking" } })
  return { n: list.filter((x) => x.ok).length, total: list.length, next: list.find((x) => !x.ok)?.act ?? null, steps: list }
}
