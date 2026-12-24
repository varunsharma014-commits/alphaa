// "Start work the moment they pay" (owner decision 2026-11-29). On checkout.session.completed, a
// Shopify plan turning on, or a comped account's first login, I start a first-run job set in the
// background, once per brand:
//   import (the free check, lib/free-check.ts) → brand kit + voice, the customer-question scan NOW,
//   the site check + speed + structured data, competitors → the topic plan → the first week.
// State = ONE MockActivity row per brand (type "first_run", lib/first-run-rules.ts), saved after
// every step, so the screen can poll it and a deploy can't lose it: the in-process scheduler hits
// /api/cron/first-run every 10 minutes (and a minute after boot), which takes over any run whose
// process died (no heartbeat for 4 minutes) and starts runs a webhook missed.
// Every step reuses the weekly job's own function and dedupe, so the Wednesday scan, the Sunday
// site check and the rest see this week as done. Quotas and the AI ceilings apply as everywhere; a
// step that hits one waits for tomorrow (3 tries, then the weekly checks pick it up). Nothing is
// published: the week is written drafts-only and Autopilot stays off until the owner turns it on.
// Contract for the screen: getFirstRun(userId) / GET+POST /api/workspace/first-run.
import { LOCKED_STORE_NOTE } from "@/lib/locked-note"
import { db } from "@/lib/db"
import { madeLiveState } from "@/lib/workspace/first-run-view"
import { runAsUser } from "@/lib/usage"
import { once } from "@/lib/draft-dedupe"
import { hasPaidPlan, hasPro, isComped } from "@/lib/billing"
import { importFreeCheck, importRecord, madeFromRecord, MADE_HREF, pendingRivals, rivalStored } from "@/lib/free-check"
import {
  ACTIVE_MS, ASK_TYPE_DETAIL, NO_FIRST_RUN, asksForType, begin, reopenForType, ended, finish, heldElsewhere, msToTomorrow, newState, publicSteps, recover, runnable, stepOf,
  type FirstRun, type FirstRunMade, type FirstRunState, type StepKey, type StepResult,
} from "@/lib/first-run-rules"

export type { FirstRun } from "@/lib/first-run-rules"
export const FIRST_RUN = "first_run"
const DISMISSED = "first_run_dismissed"
const DAY = 86_400_000
/** This process (a deploy starts a new one). */
const ME = `${process.pid}-${Date.now().toString(36)}`
const running = new Set<string>()

type Row = { id: string; state: FirstRunState }
async function load(userId: string): Promise<Row | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: FIRST_RUN }, orderBy: { createdAt: "asc" }, select: { id: true, metadata: true } })
  const m = row?.metadata as FirstRunState | null
  return row && m?.v === 1 && Array.isArray(m.steps) ? { id: row.id, state: m } : null
}
const store = (id: string, state: FirstRunState) => db.mockActivity.update({ where: { id }, data: { metadata: JSON.parse(JSON.stringify(state)) } })

// ── Start ────────────────────────────────────────────────────────────────────
/**
 * Start the first run for a brand (once: a second call returns the existing one and makes sure it
 * is moving). Returns straight away; the work runs in the background.
 */
export function startFirstRun(userId: string, source: FirstRunState["source"]): Promise<{ started: boolean }> {
  return once(`first-run-start:${userId}`, async () => {
    const have = await load(userId)
    if (!have) await db.mockActivity.create({ data: { userId, type: FIRST_RUN, title: "Started work on your account", metadata: newState(source) as object } })
    // Where they stand on day 1, before my work changes anything (lib/proof/baseline.ts: one row per
    // brand; parts with nothing to measure yet are filled in by the daily proof pass).
    if (!have) void import("@/lib/proof/baseline").then((m) => m.ensureBaseline(userId, "activation")).catch((e) => console.error("[first-run] baseline", userId, e instanceof Error ? e.message : e))
    kick(userId)
    return { started: !have }
  })
}

/** Run it in the background, never throwing into the caller (a webhook, a page load). */
function kick(userId: string): void {
  void runFirstRun(userId).catch((err) => console.error("[first-run]", userId, err instanceof Error ? err.message : err))
}

/**
 * A comped account's first login (no checkout ever fires for them): start once, only for a brand
 * nothing has ever been done for. One cheap read per process per brand.
 */
const looked = new Set<string>()
export async function ensureFirstRunForComped(user: { id: string; email: string; onboardingCompleted: boolean; subscriptionStatus: string; stripeSubscriptionId: string | null }): Promise<void> {
  if (looked.has(user.id) || !user.onboardingCompleted || !isComped(user.email) || hasPaidPlan(user)) return
  looked.add(user.id)
  const done = await db.mockActivity.findFirst({ where: { userId: user.id, type: { in: [FIRST_RUN, "week_run", "question_scan"] } }, select: { id: true } })
  if (!done) await startFirstRun(user.id, "comped")
}

/** While the first run still owes the week, nothing else starts a week run for this brand. */
export async function weekHeld(userId: string): Promise<boolean> {
  const r = await load(userId)
  return !!r && !r.state.finishedAt && !ended(stepOf(r.state, "week").status)
}

// ── The runner ───────────────────────────────────────────────────────────────
export type StepFn = (userId: string, state: FirstRunState) => Promise<StepResult>

/** Run every step that can run until none can. One runner per brand per process; safe to call again. */
export async function runFirstRun(userId: string, steps: Record<StepKey, StepFn> = STEPS): Promise<FirstRunState | null> {
  if (running.has(userId)) return null
  running.add(userId)
  let beat: ReturnType<typeof setInterval> | null = null
  try {
    const row = await load(userId)
    if (!row || row.state.finishedAt) return row?.state ?? null
    if (heldElsewhere(row.state, ME)) return row.state
    // This process isn't running it (the Set above), so anything marked running was cut off.
    let state = recover(row.state, new Date(), true)
    // One writer: every change goes through this chain, in order.
    let chain: Promise<unknown> = Promise.resolve()
    const save = (fn: (s: FirstRunState) => FirstRunState) => {
      state = fn(state)
      const snap = state
      chain = chain.then(() => store(row.id, snap)).catch((err) => console.error("[first-run] save", err instanceof Error ? err.message : err))
      return chain
    }
    await save((s) => (s.finishedAt ? s : { ...s, runner: ME, beat: new Date().toISOString() }))
    beat = setInterval(() => void save((s) => (s.finishedAt ? s : { ...s, beat: new Date().toISOString() })), 30_000)

    const active = new Map<StepKey, Promise<void>>()
    for (;;) {
      for (const key of runnable(state)) {
        if (active.has(key)) continue
        await save((s) => begin(s, key))
        const snapshot = state
        const p = runAsUser(userId, () => steps[key](userId, snapshot))
          .catch((err): StepResult => classify(err))
          .then((r) => save((s) => finish(s, key, r)))
          .then(() => { active.delete(key) })
        active.set(key, p)
      }
      if (!active.size) break
      await Promise.race(active.values())
    }
    await save((s) => (s.finishedAt ? s : { ...s, runner: null, beat: null }))
    await chain
    return state
  } finally {
    if (beat) clearInterval(beat)
    running.delete(userId)
  }
}

/** A thrown error → what the state machine should do with it. Quota and budget = tomorrow. */
function classify(err: unknown): StepResult {
  const msg = err instanceof Error ? err.message : String(err)
  if ((err as { quota?: unknown } | null)?.quota === true) return { status: "retry", note: `quota: ${msg}`.slice(0, 200), afterMs: msToTomorrow() }
  console.error("[first-run] step failed", msg)
  return { status: "failed", note: msg.slice(0, 200) }
}

/** The day's platform AI budget is used up: AI steps wait for tomorrow (lib/quotas.ts cronAllowed). */
async function budgetOpen(): Promise<boolean> {
  const { cronAllowed } = await import("@/lib/quotas")
  return cronAllowed("first-run").catch(() => true)
}
const WAIT_BUDGET = (): StepResult => ({ status: "retry", note: "platform AI budget reached for today", afterMs: msToTomorrow() })
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "")
/** A locked store (a development or review store is always locked) whose owner has not said what it sells: nothing public to learn it from, and I never guess. */
async function typeUnknown(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { businessType: true, websiteUrl: true } })
  if (!user || user.businessType?.trim()) return false
  const { isLockedStorefront } = await import("@/lib/locked-storefront")
  return isLockedStorefront(user.websiteUrl).catch(() => false)
}
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// ── The steps ────────────────────────────────────────────────────────────────
const STEPS: Record<StepKey, StepFn> = {
  // (a) The free check → real items in the account.
  async import(userId) {
    const r = await importFreeCheck(userId, (await budgetOpen()) ? {} : { review: null })
    if (!r.found) return { status: "skipped", detail: "You came straight in without a free AI check, so I’m starting fresh." }
    const by = (k: string) => r.items.filter((i) => i.status === "imported" && i.kind === k).length
    const parts = [by("page") ? "the page I drafted" : "", by("social") ? plural(by("social"), "social post", "social posts") : "", by("google") ? "a Google post" : "", by("idea") ? plural(by("idea"), "page idea", "page ideas") : ""].filter(Boolean)
    if (!parts.length) return { status: "done", detail: r.held ? `I kept ${plural(r.held, "post", "posts")} from your free AI check. Social posts and Google posts open on Pro.` : "I brought over what the AIs said about you." }
    return { status: "done", detail: `I brought over ${list(parts)} from your free AI check.${r.held ? ` ${plural(r.held, "more post waits", "more posts wait")} for the Pro plan.` : ""}` }
  },

  // (e) Brand kit + voice.
  async brand(userId) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { websiteUrl: true } })
    if (!user?.websiteUrl) return { status: "skipped", detail: "Add your website and I’ll read your logo, colours and voice from it." }
    const [{ ensureBrandKit }, { ensureVoice }, { getAgentSettings }] = await Promise.all([import("@/lib/brand-kit"), import("@/lib/voice"), import("@/lib/agent/settings")])
    const s = await getAgentSettings(userId)
    // A kit seeded from the free check has no sample picture yet: read the site again to finish it.
    const brand = await ensureBrandKit(userId, { force: !!s.brand && s.brand.source === "site" && !s.brand.sampleId }).catch(() => s.brand ?? null)
    const voice = s.voice ?? ((await budgetOpen()) ? await ensureVoice(userId) : null)
    if (!brand && !voice) return { status: "retry", note: "site not readable" }
    const look = [brand?.logo ? "your logo" : "", brand?.colors.length ? plural(brand.colors.length, "colour", "colours") : "", brand?.font ? `your ${brand.font} font` : ""].filter(Boolean)
    const sound = voice?.options?.find((o) => o.id === voice.chosen)?.name ?? voice?.options?.[0]?.name ?? null
    return { status: "done", detail: `${look.length ? `I read ${list(look)} from your site.` : "Show me your logo and colours and I’ll match your posts to them."}${sound ? ` Your voice: ${sound}.` : ""}` }
  },

  // (b) The customer-question scan now (counts as this week's: the Wednesday cron skips a brand scanned in 5 days).
  async ai_scan(userId) {
    if (await typeUnknown(userId)) return { status: "skipped", detail: ASK_TYPE_DETAIL }
    const { latestQuestionScan, runQuestionScan } = await import("@/lib/questions")
    const fact = (named: number, answers: number, at?: Date) => `The AIs named you in ${named} of ${answers} answers${at && Date.now() - at.getTime() > DAY ? " this week" : ""}.`
    const recent = await latestQuestionScan(userId)
    if (recent && Date.now() - recent.at.getTime() < 5 * DAY) return { status: "done", detail: fact(recent.scan.named, recent.scan.answers, recent.at) }
    if (!(await budgetOpen())) return WAIT_BUDGET()
    // The four-AI visibility check too, unless the free check or an earlier scan already has this week's.
    const { getEngineEvidence } = await import("@/lib/engine-evidence")
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true } })
    if (user) {
      const ev = Object.values(await getEngineEvidence(user))
      const fresh = ev.some((e) => e.at && Date.now() - e.at.getTime() < 5 * DAY)
      if (!fresh) await (await import("@/lib/visibility-scan")).runVisibilityScan(userId).catch((err) => console.warn("[first-run] visibility scan", err instanceof Error ? err.message : err))
    }
    const scan = await runQuestionScan(userId)
    if (!scan) return { status: "retry", note: "question scan returned nothing (no business name, no questions or no room in the quota)", afterMs: msToTomorrow() }
    return { status: "done", detail: fact(scan.named, scan.answers) }
  },

  // (c) Site check (links) + speed + structured data. No AI.
  async site_check(userId) {
    const user = await db.user.findUnique({ where: { id: userId } })
    if (!user?.websiteUrl) return { status: "skipped", detail: "Add your website and I’ll check it every week." }
    const { weeklySiteCheck } = await import("@/lib/seo/site-watch")
    const r = await weeklySiteCheck(user)
    const { checkedRecently, runSiteVitals } = await import("@/lib/seo/site-vitals")
    if (!(await checkedRecently(userId).catch(() => true))) await runSiteVitals(user, "weekly").catch((err) => console.warn("[first-run] site vitals", err instanceof Error ? err.message : err))
    const crawl = await db.crawlResult.findFirst({ where: { userId }, orderBy: { crawledAt: "desc" }, select: { pagesScanned: true, issues: true, schemaFound: true, metaIssues: true } })
    if (!crawl) return r.status === "timeout" ? { status: "retry", note: "site check timed out" } : { status: "skipped", detail: "I couldn’t read your website this time. I’ll try again in my weekly check." }
    if ((crawl.metaIssues as { lockedStorefront?: boolean } | null)?.lockedStorefront) return { status: "done", detail: LOCKED_STORE_NOTE }
    const issues = Array.isArray(crawl.issues) ? crawl.issues.length : 0
    return { status: "done", detail: `I read ${plural(crawl.pagesScanned, "page", "pages")} of your site and found ${issues ? plural(issues, "thing", "things") : "nothing"} to fix.${crawl.schemaFound.length ? ` Structured data found: ${list(crawl.schemaFound.slice(0, 3))}.` : ""}` }
  },

  // (d) Competitors: the free check's rivals (their site read first), then discovery.
  async competitors(userId) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, businessName: true, businessType: true, city: true, state: true, websiteUrl: true, voiceDescription: true } })
    if (!user) return { status: "failed", note: "no user" }
    if (!(await budgetOpen())) return WAIT_BUDGET()
    const { analyzeCompetitor } = await import("@/lib/competitor-analyzer")
    for (const r of (await pendingRivals(userId)).slice(0, 3)) {
      const has = await db.competitor.findFirst({ where: { userId, url: { contains: r.host } }, select: { id: true } })
      if (has) { await rivalStored(userId, r.host, has.id); continue }
      try {
        const a = await analyzeCompetitor(`https://${r.host}`, "", user.businessType ?? "business", user.city ?? "")
        const row = await db.competitor.create({ data: { userId, url: a.url, name: a.nameFromSite ? a.name : r.name, crawlData: { ...a.crawlData, aiSummary: a.aiSummary, source: "free_check", aiMentions: r.aiMentions, aiChecked: r.checked } as object, analyzedAt: new Date() } })
        await rivalStored(userId, r.host, row.id)
      } catch (err) {
        if ((err as { quota?: unknown } | null)?.quota === true) throw err
        await rivalStored(userId, r.host, null)
      }
    }
    const { dataforseoConfigured } = await import("@/lib/dataforseo")
    const auto = await db.competitor.count({ where: { userId, crawlData: { path: ["source"], equals: "auto_discovered" } } })
    if (!auto && user.businessType && dataforseoConfigured()) {
      const { runAutoDiscovery } = await import("@/lib/discover-competitors")
      // Live: someone is waiting on this screen.
      await runAutoDiscovery(user, { mode: "live" })
    }
    const { relevantCompetitors } = await import("@/lib/competitor-relevance")
    const rows = await db.competitor.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, take: 30, select: { url: true, name: true, crawlData: true } })
    const real = rows.length ? await relevantCompetitors(user, rows).catch(() => rows) : []
    if (!real.length) return { status: "skipped", detail: user.businessType ? "I’m still looking for your closest competitors. I look again every Sunday." : ASK_TYPE_DETAIL }
    const names = real.map((c) => c.name).filter((n): n is string => !!n).slice(0, 3)
    return { status: "done", detail: `I’m watching ${plural(real.length, "competitor", "competitors")}${names.length ? `: ${list(names)}` : ""}.` }
  },

  // (g) The topic plan (pillar topics and the pages around them), from the questions and competitors above.
  async keywords(userId) {
    const { clusterView, buildClusters } = await import("@/lib/clusters")
    const describe = (v: NonNullable<Awaited<ReturnType<typeof clusterView>>>) => {
      const n = v.clusters.length
      const pages = v.clusters.reduce((t, c) => t + 1 + c.articles.length, 0)
      return `Your topic plan has ${plural(n, "topic", "topics")} and ${plural(pages, "page", "pages")} to write.`
    }
    const have = await clusterView(userId)
    if (have) return { status: "done", detail: describe(have) }
    if (await typeUnknown(userId)) return { status: "skipped", detail: ASK_TYPE_DETAIL }
    const user = await db.user.findUnique({ where: { id: userId } })
    if (!user?.websiteUrl) return { status: "skipped", detail: "Add your website and I’ll plan your topics." }
    if (!(await budgetOpen())) return WAIT_BUDGET()
    const r = await buildClusters(user, { reason: "weekly" })
    if (!r.ok) return { status: "skipped", detail: "I don’t have enough to plan your topics from yet. I’ll build the plan after my next weekly check." }
    const view = await clusterView(userId)
    return { status: "done", detail: view ? describe(view) : "Your topic plan is ready." }
  },

  // (f) The first week, written last so it uses everything above. Drafts only.
  async week(userId, state) {
    const { startWeekRun, getWeekRun, WEEK_RUN } = await import("@/lib/agent/week")
    const mine = stepOf(state, "week").ref
    let id = mine ?? null
    let run = id ? await getWeekRun(userId, id) : null
    if (!run) {
      const recent = await db.mockActivity.findFirst({ where: { userId, type: WEEK_RUN, createdAt: { gte: new Date(Date.now() - 7 * DAY) } }, orderBy: { createdAt: "desc" }, select: { id: true } })
      id = recent?.id ?? null
      run = id ? await getWeekRun(userId, id) : null
    }
    // A run left "running" by a process that died never finishes: close it and write the week again.
    if (run && id && run.status === "running" && !weeksHere.has(id)) {
      await db.mockActivity.update({ where: { id }, data: { metadata: { ...run, status: "failed", finishedAt: new Date().toISOString() } as object } })
      run = null
    }
    if (!run || run.status === "failed") {
      if (!(await budgetOpen())) return WAIT_BUDGET()
      id = await startWeekRun(userId, { draftOnly: true })
      weeksHere.add(id)
    }
    // The week writes in the background; this step is "running" until it ends (12 minutes at most).
    for (let i = 0; i < 144; i++) {
      run = await getWeekRun(userId, id!)
      if (run && run.status !== "running") break
      await new Promise((r) => setTimeout(r, 5000))
    }
    weeksHere.delete(id!)
    if (!run || run.status === "running") return { status: "retry", note: "week run still going", ref: id! }
    if (run.status === "failed") return { status: "retry", note: "week run failed", ref: id! }
    const count = (k: string, one: string, many: string) => { const n = run!.items.filter((i) => i.kind === k && i.status !== "failed").length; return n ? plural(n, one, many) : "" }
    const parts = [count("blog", "page", "pages"), count("social", "social post", "social posts"), count("google", "Google post", "Google posts")].filter(Boolean)
    if (!parts.length) return { status: "retry", note: "week run wrote nothing", afterMs: msToTomorrow(), ref: id! }
    return { status: "done", detail: `Your first week is written: ${list(parts)}, ready for your OK.`, ref: id! }
  },
}
/** Week runs this process started (a "running" row from any other process is dead). */
const weeksHere = new Set<string>()

// ── The tick (every 10 minutes, /api/cron/first-run) ─────────────────────────
/** Take over runs a deploy cut off, wake runs whose retry time came, and start runs a webhook missed. */
export async function tickFirstRuns(): Promise<{ resumed: number; started: number; open: number }> {
  const rows = await db.mockActivity.findMany({ where: { type: FIRST_RUN, createdAt: { gte: new Date(Date.now() - 5 * DAY) } }, select: { id: true, userId: true, metadata: true }, take: 500 })
  let resumed = 0
  let open = 0
  for (const r of rows) {
    const s = r.metadata as FirstRunState | null
    if (!s || s.v !== 1 || s.finishedAt) continue
    open++
    if (running.has(r.userId) || heldElsewhere(s, ME)) continue
    const next = recover(s)
    if (next.finishedAt) { await store(r.id, next); continue }
    if (!runnable(next).length && !next.steps.some((x) => x.status === "running")) continue // waiting for a retry time
    resumed++
    kick(r.userId)
  }
  // Safety net: a paid brand from the last 14 days that no webhook started (Stripe retry lost, Shopify).
  const have = new Set(rows.map((r) => r.userId))
  const fresh = await db.user.findMany({
    where: { onboardingCompleted: true, createdAt: { gte: new Date(Date.now() - 14 * DAY) }, subscriptionStatus: { in: ["active", "trialing"] }, stripeSubscriptionId: { not: null }, plan: { not: "none" } },
    select: { id: true },
    take: 200,
  })
  let started = 0
  for (const u of fresh) {
    if (have.has(u.id)) continue
    const done = await db.mockActivity.findFirst({ where: { userId: u.id, type: { in: [FIRST_RUN, "week_run"] } }, select: { id: true } })
    if (done) continue
    await startFirstRun(u.id, "catchup")
    started++
  }
  return { resumed, started, open }
}

/** A Starter account moved to Pro: the posts kept from the free check become real drafts now. */
export async function revealHeldImports(userId: string): Promise<void> {
  const [{ hasHeldImports }, user] = await Promise.all([import("@/lib/free-check"), db.user.findUnique({ where: { id: userId }, select: { plan: true, email: true } })])
  if (!user || !hasPro(user) || !(await hasHeldImports(userId))) return
  await runAsUser(userId, () => importFreeCheck(userId))
}

/**
 * The owner said what they sell (the one question on the first-run screen). Saved as the business
 * type, the steps that were waiting on it go back to waiting, and the run moves again. The first
 * week is not written twice: it was already drafted from the shop name alone.
 */
export async function answerBusinessType(userId: string, answer: string): Promise<boolean> {
  const type = answer.replace(/\s+/g, " ").trim().slice(0, 80)
  if (type.length < 3) return false
  const row = await load(userId)
  if (!row || !asksForType(row.state)) return false
  await db.user.update({ where: { id: userId }, data: { businessType: type } })
  await store(row.id, reopenForType(row.state))
  kick(userId)
  return true
}

// ── What the screen reads ────────────────────────────────────────────────────
export async function dismissFirstRun(userId: string): Promise<string> {
  const have = await db.mockActivity.findFirst({ where: { userId, type: DISMISSED }, select: { createdAt: true } })
  if (have) return have.createdAt.toISOString()
  return (await db.mockActivity.create({ data: { userId, type: DISMISSED, title: "Closed the first-run screen" } })).createdAt.toISOString()
}

/** Reads each made item's real status (the calendar's rules, lib/workspace/first-run-view.ts madeLiveState). */
async function addLiveState(userId: string, made: FirstRunMade[]): Promise<void> {
  const ids = (kind: FirstRunMade["kind"]) => made.filter((m) => m.kind === kind).map((m) => m.id)
  const [pages, socials, gbps] = await Promise.all([
    ids("page").length ? db.mockActivity.findMany({ where: { userId, type: "post_draft", id: { in: ids("page") } }, select: { id: true, metadata: true } }) : [],
    ids("social").length ? db.mockActivity.findMany({ where: { userId, type: "social_post", id: { in: ids("social") } }, select: { id: true, metadata: true } }) : [],
    ids("google").length ? db.gbpPost.findMany({ where: { userId, id: { in: ids("google") } }, select: { id: true, status: true } }) : [],
  ]).catch(() => [[], [], []] as [never[], never[], never[]])
  const rows = new Map<string, Parameters<typeof madeLiveState>[1]>()
  for (const r of pages) rows.set(`page:${r.id}`, r.metadata as never)
  for (const r of socials) rows.set(`social:${r.id}`, r.metadata as never)
  for (const r of gbps) rows.set(`google:${r.id}`, { status: r.status })
  for (const m of made) { const l = madeLiveState(m.kind, rows.get(`${m.kind}:${m.id}`)); m.live = l.live; m.url = l.url }
}

/** The first run for a brand, in the exact shape the screen (and GET /api/workspace/first-run) uses. */
export async function getFirstRun(userId: string): Promise<FirstRun> {
  const [row, dismissed, imp] = await Promise.all([
    load(userId),
    db.mockActivity.findFirst({ where: { userId, type: DISMISSED }, select: { createdAt: true } }),
    importRecord(userId),
  ])
  if (!row) return NO_FIRST_RUN
  const s = row.state
  const dismissedAt = dismissed?.createdAt.toISOString() ?? null
  const made: FirstRunMade[] = madeFromRecord(imp?.record)
  const weekId = stepOf(s, "week").ref
  if (weekId) {
    const { getWeekRun } = await import("@/lib/agent/week")
    const run = await getWeekRun(userId, weekId).catch(() => null)
    const seen = new Set(made.map((m) => `${m.kind}:${m.id}`))
    for (const it of run?.items ?? []) {
      if (it.status === "failed" || it.status === "writing") continue
      const kind = it.kind === "blog" ? "page" : it.kind
      const id = it.kind === "blog" ? it.draftId : it.kind === "google" ? it.postId : it.socialId
      // A social post with no account to queue on has no queue row: nothing to open, so it isn't listed.
      if (!id || seen.has(`${kind}:${id}`)) continue
      seen.add(`${kind}:${id}`)
      made.push({ kind, id, title: it.title, ...(it.image ? { thumb: it.image } : {}), href: MADE_HREF[kind], fromFreeCheck: false })
    }
  }
  await addLiveState(userId, made)
  return {
    active: !dismissedAt && Date.now() - Date.parse(s.startedAt) < ACTIVE_MS,
    startedAt: s.startedAt,
    finishedAt: s.finishedAt,
    steps: publicSteps(s),
    made,
    dismissedAt,
    askType: asksForType(s),
  }
}
