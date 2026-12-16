// Tracking & Setup: every connection the agent relies on, read from real state. Connections tab
// (owner decision 2026-11-29, one card at a time): ONE "Next step" (the most valuable missing
// connection for what they've already done, lib/needs-rules.ts pickNextStep, with its payoff and
// "Skip for now"), "Connected" as a compact row, and everything else folded under "When you're
// ready". Each working row says when it was last verified or last used, from stored data only.
// Ad accounts are never a next step: ads access is asked on the Ads page, per chosen platform.
// Onboarding steps that aren't connections (voice, brand, autopilot) live in Your rules / setup.
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { getAgentSettings } from "@/lib/agent/settings"
import { healthItems, type HealthItem } from "@/lib/tracking-health"
import { eventDays, EVENT_KINDS } from "@/lib/tracking-events"
import { listAccounts, listPosts } from "@/lib/social/store"
import { PLATFORM_NAME } from "@/lib/social/types"
import { getAccess, listCampaigns as metaCampaigns, listLeads } from "@/lib/metaads/store"
import { getGadsAccount, getLinkRequest } from "@/lib/gads/store"
import { gadsManagerConfigured } from "@/lib/gads/oauth"
import { hasGrowth, hasPro } from "@/lib/billing"
import type { Chip } from "@/lib/agent/types"
import { ago, within } from "./common"
import { displayName } from "@/lib/display-name"
import { issueText } from "@/lib/humanize"
import { scriptState } from "@/lib/connector/script"
import { GA_SCOPE, LISTING_SCOPE, SEARCH_SCOPE, grantedScopes } from "@/lib/google-scopes"
import { gaScopeAllowed } from "@/lib/google"
import { GOOGLE_LISTING_HREF, GOOGLE_SEARCH_HREF, isLocal } from "@/lib/agent/setup"
import { adsView, blockingCount, pickNextStep, type StepCand } from "@/lib/needs-rules"
import type { ConnectStep } from "@/lib/connect-handoff"

export type Act = { label: string; href?: string; topic?: string; chip?: Chip }
export type Conn = {
  key: string
  name: string
  sum: string
  /** "ok" working · "needs" broken or not connected · "optional" not used and not needed. */
  state: "ok" | "needs" | "optional"
  /** Amber parent: e.g. "1 needs attention" when a sub-connection is broken. */
  warn?: string | null
  act?: Act
  /** Real last-verified / last-used time, ISO, with its verb ("Checked", "Synced", "Last posted"). */
  verified?: { verb: string; at: string } | null
  detail: string
}
export type Signal = { src: string; ev: string; t: string; at: string; tone: "g" | "b" | "p" | "a" }
export type TrackingData = {
  conns: Conn[]
  health: HealthItem[]
  /** The last home page check (lib/checks/run.ts cro): what to fix first. null = not run yet. */
  cro?: { fixes: string[]; tips: string[]; questions: string[]; at: string } | null
  trackingOn: boolean
  signals: Signal[]
  growth: boolean
  /** Lead tracking is off and a website is connected: the one action inside the signals box. */
  turnOn: { platform: string; auto: boolean } | null
  /** Only what blocks approved work (the sidebar badge; lib/needs-rules.ts blockingCount). */
  needs: number
  /** The one card on top: null = nothing left to offer (or every one was skipped). */
  next: { key: string; payoff: string | null; waiting: number; waitingTitles: string[]; handoff: ConnectStep | null } | null
  /** Connection keys the owner skipped on the next-step card. */
  skipped: string[]
  /** Team: may this person connect accounts. */
  canConnect: boolean
}

const KIND_TEXT: Record<string, string> = { phone: "Phone tap", email: "Email tap", form: "Form sent", hubspot: "HubSpot form sent", typeform: "Typeform sent", calendly: "Calendly booking", test: "Test lead (self-check)" }
const PLATFORM_LABEL: Record<string, string> = { wordpress: "WordPress", webflow: "Webflow", shopify: "Shopify", wix: "Wix" }

async function croCard(userId: string): Promise<TrackingData["cro"]> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: "check_cro" }, orderBy: { createdAt: "desc" }, select: { metadata: true } }).catch(() => null)
  const r = row?.metadata as unknown as import("@/lib/checks/run").CroResult | null | undefined
  if (!r?.issues) return null
  return { fixes: r.issues.filter((i) => i.level === "fix").map((i) => i.text).slice(0, 4), tips: r.issues.filter((i) => i.level === "tip").map((i) => i.text).slice(0, 4), questions: (r.questions ?? []).slice(0, 5), at: r.at }
}

export async function getTrackingData(user: User, opts: { wait?: boolean } = {}): Promise<TrackingData> {
  // Lead tracking is Pro and up (2026-11-26); the ad accounts stay Growth.
  const growth = hasGrowth(user)
  const pro = hasPro(user)
  const [s, integ, accounts, meta, gacc, days, visits, leads, snap, rank, review, posts, mCamps, emails, gbpDrafts, pageDrafts, canConnect] = await Promise.all([
    getAgentSettings(user.id),
    db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gaPropertyId: true, gscSiteUrl: true } }),
    pro ? listAccounts(user.id).catch(() => []) : Promise.resolve([]),
    getAccess(user.id).catch(() => null),
    getGadsAccount(user.id).catch(() => null),
    eventDays(user.id, 14).catch(() => []),
    db.mockActivity.findMany({ where: { userId: user.id, type: "ai_visit", createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) } }, orderBy: { createdAt: "desc" }, take: 10, select: { metadata: true, createdAt: true } }),
    listLeads(user.id, { take: 5, sinceDays: 14 }).catch(() => []),
    db.analyticsSnapshot.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    db.keywordRanking.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    db.gmbReview.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    pro ? listPosts(user.id, 30).catch(() => []) : Promise.resolve([]),
    growth ? metaCampaigns(user.id, 10).catch(() => []) : Promise.resolve([]),
    pro ? import("@/lib/email-integrations/store").then((m) => m.listIntegrations(user.id)).catch(() => []) : Promise.resolve([]),
    pro ? db.gbpPost.count({ where: { userId: user.id, status: "draft" } }).catch(() => 0) : Promise.resolve(0),
    db.mockActivity.count({ where: { userId: user.id, type: "post_draft", metadata: { path: ["status"], equals: "ready" } } }).catch(() => 0),
    import("@/lib/needs").then((m) => m.mayConnect()).catch(() => true),
  ])
  // Each button asks Google only for what it names (lib/google-scopes.ts); a permission that is
  // already granted but matched nothing goes to the picker instead of another consent screen.
  const scopes = grantedScopes(s.googleScopes, integ)
  const pick = "/dashboard/settings/integrations"
  const gaOpen = gaScopeAllowed(user.email)
  const site = !!(s.wp || s.site?.platform)
  const platform = s.wp ? "wordpress" : s.site?.platform ?? null
  const conns: Conn[] = []

  conns.push({
    key: "gbp", name: "Google listing", state: integ?.gmbLocationId ? "ok" : "needs",
    sum: integ?.gmbLocationId ? "Calls, direction requests and reviews come in from here." : "Connect it and I’ll count calls from Google and reply to your reviews.",
    act: integ?.gmbLocationId ? undefined : scopes.includes(LISTING_SCOPE) ? { label: "Pick your listing", href: pick } : { label: "Connect your listing", href: GOOGLE_LISTING_HREF },
    verified: integ?.gmbLocationId && review ? { verb: "Reviews synced", at: review.createdAt.toISOString() } : null,
    detail: "Your Google listing: I post updates, reply to reviews and read the calls and direction requests Google reports.",
  })
  conns.push({
    key: "ga", name: "Google Analytics", state: integ?.gaPropertyId ? "ok" : gaOpen ? "needs" : "optional",
    sum: integ?.gaPropertyId ? "Website visits, and visits sent by AI assistants." : gaOpen ? "Connect it and I’ll show your website visits." : "Opening soon. Google is still reviewing my request to read Analytics, so there’s nothing for you to do yet.",
    act: integ?.gaPropertyId || !gaOpen ? undefined : scopes.includes(GA_SCOPE) ? { label: "Pick your property", href: pick } : { label: "Connect Analytics", href: "/api/integrations/google/connect?go=1&want=analytics" },
    verified: integ?.gaPropertyId && snap ? { verb: "Synced", at: snap.createdAt.toISOString() } : null,
    detail: "Google Analytics tells me how many people visit your site and where they came from. I sync it every morning.",
  })
  conns.push({
    key: "gsc", name: "Google Search Console", state: integ?.gscSiteUrl ? "ok" : "needs",
    sum: integ?.gscSiteUrl ? "What people search on Google to find you." : "Connect it and I’ll show what people search on Google to find you.",
    act: integ?.gscSiteUrl ? undefined : scopes.includes(SEARCH_SCOPE) ? { label: "Pick your site", href: pick } : { label: "Connect Search Console", href: GOOGLE_SEARCH_HREF },
    verified: integ?.gscSiteUrl && rank ? { verb: "Synced", at: rank.createdAt.toISOString() } : null,
    detail: "Search Console shows the searches you appear for and how often people click. I sync it every morning.",
  })
  // A custom site with the Agent Winnie script live counts as connected (Settings → Your website).
  const script = !site ? scriptState(user.id, s) : null
  conns.push({
    key: "site", name: "Your website", state: site || script?.live ? "ok" : "needs",
    sum: site
      ? `Connected${platform ? ` (${PLATFORM_LABEL[platform] ?? platform})` : ""}. I publish what you approve, and every change has an Undo.`
      : script?.live
        ? "Connected with my script. I keep your business details current on every page. Connect your site builder too and I’ll publish approved pages for you."
        : "Connect your website and I’ll publish approved pages for you.",
    act: site || script?.live ? undefined : { label: "Connect my website", href: "/dashboard/settings/website" },
    verified: s.wp?.lastSeenAt ? { verb: "Plugin checked in", at: s.wp.lastSeenAt } : script?.seenAt ? { verb: "Script seen", at: script.seenAt } : script?.checkedAt && script.inHtml ? { verb: "Checked", at: script.checkedAt } : null,
    detail: script?.live
      ? "My script keeps your business details current on every page and runs lead tracking. Connect your site builder too and I’ll publish posts and fixes for you."
      : "Once your website is connected, I publish the posts and fixes you approve, and every change has an Undo. Prefer your web person to do it? Send them the steps.",
  })
  const health = pro ? healthItems(s, s.tracking?.check, days) : []
  if (pro) {
    const on = !!s.tracking?.on
    const broken = health.filter((h) => !h.ok && !h.soft).length
    conns.push({
      key: "leads", name: "Lead tracking on your site", state: on && !broken ? "ok" : "needs",
      warn: on && broken ? `${broken} check${broken === 1 ? "" : "s"} need${broken === 1 ? "s" : ""} attention` : null,
      sum: on ? "Phone taps, email taps and form sends are counted." : "Turn it on and I’ll count every call, form and booking from your website.",
      act: { label: on ? (broken ? "Fix it" : "Check it now") : "Turn it on", topic: "tracking" },
      verified: on && s.tracking?.check?.at ? { verb: "Checked", at: s.tracking.check.at } : null,
      detail: "I add Google Analytics and the Meta Pixel to your site, count every phone tap, email tap and form send, and test it myself every morning.",
    })
  }
  if (pro) {
    const bad = accounts.filter((a) => a.status === "expired" || (!!a.expiresAt && Date.parse(a.expiresAt) < Date.now() && !a.refreshEnc))
    const provider = (p: string) => (p === "facebook" || p === "instagram" ? "meta" : p)
    const lastPosted = posts.map((p) => p.publishedAt).filter((x): x is string => !!x).sort().pop() ?? null
    conns.push({
      key: "social", name: "Social accounts",
      state: !accounts.length ? "needs" : bad.length ? "needs" : "ok",
      warn: bad.length ? `${bad.length} need${bad.length === 1 ? "s" : ""} attention` : null,
      sum: accounts.length ? accounts.map((a) => `${PLATFORM_NAME[a.platform]}: ${displayName(a.name)}${bad.includes(a) ? " (sign-in expired)" : ""}`).join(" · ") : "Connect an account once you’re happy with your posts, and I’ll publish them for you.",
      act: bad.length ? { label: `Reconnect ${PLATFORM_NAME[bad[0].platform]}`, href: `/api/social/connect/${provider(bad[0].platform)}` } : accounts.length ? undefined : { label: "Connect an account", topic: "social" },
      verified: !bad.length && lastPosted ? { verb: "Last posted", at: lastPosted } : null,
      detail: "Facebook, Instagram and LinkedIn accounts I post to. I read each account’s login state before every post.",
    })
  }
  if (pro) {
    const tool = emails[0] ?? null
    conns.push({
      key: "email", name: "Email platform", state: tool ? "ok" : "optional",
      sum: tool ? `Connected${tool.list ? `: “${tool.list.name}”` : ". Pick the list I should use."}` : "Pick your email platform and each approved email lands there as a draft, ready for you to send.",
      act: tool ? undefined : { label: "Pick my email platform", href: "/dashboard/email?tab=flow&from=%2Fdashboard%2Ftracking#platform" },
      verified: null,
      detail: "Mailchimp, Klaviyo and five others. I put each approved email in your platform as a draft. You press send there, never me.",
    })
  }
  if (growth) {
    const metaUsed = mCamps.some((c) => c.status !== "dismissed")
    const lastPoll = mCamps.map((c) => c.lastLeadPollAt).filter((x): x is string => !!x).sort().pop() ?? null
    // Ads stay separate and per platform: only the platform(s) they chose on the Ads page show here.
    const ads = adsView({ choice: s.adsPlatforms?.choice, connected: { meta: !!meta, google: !!gacc?.customerId }, allowed: 1 })
    if (ads.ask) conns.push({ key: "ads", name: "Ad account", state: "optional", sum: "When your ad plan is ready, tell me where to run your ads: Facebook & Instagram, Google or both.", act: { label: "Open Ads", href: "/dashboard/ads" }, verified: null, detail: "I ask for ads access on the Ads page, and only for the platform you choose." })
    if (ads.show.includes("meta")) conns.push({
      key: "meta", name: "Meta ads account", state: meta ? "ok" : metaUsed ? "needs" : "optional",
      sum: meta ? "Connected. I read results and leads from the campaigns I build." : "Connect it when you run ads on Facebook & Instagram, and I’ll read results and leads for you.",
      act: meta ? undefined : { label: "Connect Meta ads", href: "/dashboard/ads?connect=meta" },
      verified: meta && lastPoll ? { verb: "Leads checked", at: lastPoll } : null,
      detail: "Your Facebook & Instagram ad account, for the campaigns I build and their results.",
    })
    const gLink = gacc?.customerId ? null : await getLinkRequest(user.id).catch(() => null)
    if (ads.show.includes("google")) conns.push({
      key: "gads", name: "Google Ads account", state: gacc?.customerId ? "ok" : gacc || gLink ? "needs" : "optional",
      sum: gacc?.customerId ? `${gacc.kind === "manager" ? "Linked to my manager account" : "Connected"}${gacc.customerName ? `: ${gacc.customerName}` : ""}.` : gacc ? "You’re signed in. Pick the ad account and I’ll take it from there." : gLink ? "One step left: accept my request in Google Ads." : "Connect it when you run ads on Google, and I’ll read spend, clicks and conversions for you.",
      act: gacc?.customerId ? undefined : gacc ? { label: "Pick the account", topic: "ads" } : gadsManagerConfigured() ? { label: gLink ? "Finish linking" : "Connect Google Ads", href: "/dashboard/ads?connect=google" } : { label: "Connect Google Ads", topic: "ads" },
      verified: null,
      detail: "Your Google Ads account: spend, clicks and conversions, and the search campaign I build.",
    })
    conns.push(await salesRow(user, !!meta || !!gacc?.customerId, !!opts.wait))
  }

  // Signals that actually arrived: lead counters per day, AI visits (time, source, page) and ad leads.
  const signals: Signal[] = []
  for (const d of days.slice(0, 7)) {
    for (const k of EVENT_KINDS) {
      const c = d.counts?.[k]
      if (!c) continue
      const at = `${d.day}T12:00:00.000Z`
      signals.push({ src: "Website", ev: `${KIND_TEXT[k] ?? k} × ${c}`, t: d.day === new Date().toISOString().slice(0, 10) ? "today" : new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), at, tone: k === "test" ? "b" : "g" })
    }
  }
  for (const v of visits) {
    const m = (v.metadata ?? {}) as { source?: string; path?: string }
    signals.push({ src: "AI answers", ev: `Visit${m.path ? ` on ${m.path}` : ""} · from ${m.source ?? "an AI assistant"}`, t: ago(v.createdAt.toISOString()), at: v.createdAt.toISOString(), tone: "b" })
  }
  for (const l of leads) signals.push({ src: "Meta ad", ev: "New lead from your ad form", t: ago(l.createdTime), at: l.createdTime, tone: "p" })
  signals.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))

  const trackingOn = !!s.tracking?.on
  // ── The one "Next step": the most valuable missing connection for what they've already done ──
  const waiting = s.waiting ?? []
  const waitFor = (kind: string) => waiting.filter((w) => w.kind === kind)
  const socialDrafts = posts.filter((p) => p.status === "draft").length
  const essential = isLocal(user) ? "gbp" : "site"
  const meta_: Record<string, { waiting?: number; made?: number; later?: boolean }> = {
    gbp: { waiting: waitFor("gbp").length + waitFor("review").length, made: gbpDrafts },
    email: { waiting: waitFor("email").length },
    // The custom script counts as connected, but pages still wait for a site I can publish to.
    site: { waiting: site ? 0 : waitFor("site").length, made: site ? 0 : pageDrafts },
    social: { waiting: waitFor("social").length, made: socialDrafts },
    meta: { later: true }, gads: { later: true }, ads: { later: true }, sales: { later: true },
  }
  const cands: StepCand[] = conns.map((c) => ({
    key: c.key,
    missing: c.state !== "ok" || !!c.warn || (c.key === "site" && !site && (meta_.site.waiting ?? 0) > 0),
    broken: !!c.warn,
    essential: c.key === essential,
    // Analytics isn't offered until Google lets me ask for it.
    later: meta_[c.key]?.later || (c.key === "ga" && !c.act),
    waiting: meta_[c.key]?.waiting,
    made: meta_[c.key]?.made,
  }))
  const skipped = s.connectSkipped ?? []
  const nextKey = pickNextStep(cands, skipped)
  const PROMISE: Record<string, "google" | "gsc" | "site" | "social" | "email"> = { gbp: "google", gsc: "gsc", site: "site", social: "social", email: "email" }
  const HANDOFF: Record<string, ConnectStep> = { site: "site", leads: "tracking", gsc: "search" }
  let next: TrackingData["next"] = null
  if (nextKey) {
    const kind = nextKey === "gbp" ? "gbp" : nextKey
    const w = waitFor(kind)
    const payoff = nextKey === "leads" ? "The moment it’s on, I count every phone tap, email tap and form send, and test it myself every morning."
      : nextKey === "ga" ? "The moment it’s connected, I show your website visits, and the ones AI assistants sent."
        : PROMISE[nextKey] ? await import("@/lib/agent/payoff").then((m) => m.promise(user, PROMISE[nextKey])).catch(() => null) : null
    next = { key: nextKey, payoff, waiting: w.length, waitingTitles: w.map((x) => x.title ?? "An approved item"), handoff: HANDOFF[nextKey] ?? null }
  }
  const brokenSocial = accounts.some((a) => a.status === "expired" || (!!a.expiresAt && Date.parse(a.expiresAt) < Date.now() && !a.refreshEnc))
  const scheduledSocial = posts.some((p) => p.status === "scheduled")
  return {
    conns,
    health,
    cro: await croCard(user.id),
    trackingOn,
    signals: signals.slice(0, 12),
    // `growth` here = lead tracking is on the plan (Pro and up since 2026-11-26).
    growth: pro,
    // WordPress (plugin 1.3.0+) installs it itself; other builders need the Agent Winnie tag pasted once.
    turnOn: pro && !trackingOn && site ? { platform: PLATFORM_LABEL[platform ?? ""] ?? "your website", auto: platform === "wordpress" } : null,
    needs: blockingCount({ waiting: cands.reduce((n, c) => n + (c.missing ? c.waiting ?? 0 : 0), 0), brokenWithScheduled: brokenSocial && scheduledSocial ? 1 : 0 }),
    next,
    skipped,
    canConnect,
  }
}

/** "Track sales from your ads": which revenue sources feed ROAS (lib/roas/sources.ts) and the one next step. */
async function salesRow(user: User, adsConnected: boolean, wait: boolean): Promise<Conn> {
  const base = { key: "sales", name: "Track sales from your ads", detail: "Return on ad spend needs real sales: purchase values from your Meta Pixel or Google Ads tags, purchases in Google Analytics, WooCommerce orders through the plugin, or leads you mark as won on the Ads page. I use one source per ad platform so a sale is never counted twice, and I label my estimate from your customer value apart from real sales." }
  if (!adsConnected) return { ...base, state: "optional", sum: "Once you run ads, I show what each dollar brings back.", verified: null }
  const { getRoas, peekRoas } = await import("@/lib/roas/sources")
  // The sidebar badge (shell) never waits on ad platforms: it uses what's cached and warms it.
  const r = wait ? await within(getRoas(user), 7000, null) : await peekRoas(user)
  if (!r && !wait) return { ...base, state: "optional", sum: "Checking your sales sources.", verified: null }
  if (!r) return { ...base, state: "needs", sum: "I couldn’t read your sales sources just now. I’ll try again shortly.", act: { label: "Open Ads", href: "/dashboard/ads" }, verified: null }
  const live = r.sources.filter((x) => x.state === "data")
  const update = r.sources.find((x) => x.state === "update")
  const spent = r.windows[30].platforms.some((p) => p.spend > 0)
  if (!live.length && !spent) return { ...base, state: "optional", sum: "Once your ads spend, I show what each dollar brings back. " + (r.next ?? ""), act: { label: "Open Ads", href: "/dashboard/ads" }, verified: null, detail: `${base.detail} ${r.sources.map((x) => x.text).join(" ")}` }
  return {
    ...base,
    state: live.length ? "ok" : "needs",
    warn: live.length && update ? update.text : null,
    sum: live.length ? live.map((x) => x.text).join(" ") : r.next ?? "Mark a lead as won and I’ll start showing what your ads bring back.",
    act: live.length ? undefined : { label: "Mark leads won", href: "/dashboard/ads" },
    verified: live.length ? { verb: "Checked", at: r.at } : null,
    detail: `${base.detail} ${r.sources.map((x) => x.text).join(" ")}`,
  }
}

// ── Site health (Tracking → Site health; replaced /dashboard/audit and /dashboard/speed) ──────
// The newest website check (CrawlResult), grouped once per problem type with the pages it was
// found on. Link problems live in SiteUpkeep ("Links to fix") and speed in SiteVitals, so they're
// left out here. Read from the database only: nothing here waits on Google.
export type HealthGroup = { key: string; title: string; why: string; fix: string; severity: "bad" | "warn" | "idle"; urls: string[] }
export type SiteHealth = {
  at: string | null
  pages: number | null
  serious: number
  smaller: number
  groups: HealthGroup[]
  aiBlocks: { engine: string; fix: string }[]
  site: string | null
}

const LINK_TYPES = new Set(["broken_internal_link", "broken_outbound_link", "redirect_chain"])
const SEV: Record<string, HealthGroup["severity"]> = { critical: "bad", warning: "warn", improvement: "idle" }
const SEV_RANK: Record<HealthGroup["severity"], number> = { bad: 0, warn: 1, idle: 2 }

export async function getSiteHealth(user: User): Promise<SiteHealth> {
  const site = user.websiteUrl?.trim() ? (/^https?:\/\//i.test(user.websiteUrl.trim()) ? user.websiteUrl.trim() : `https://${user.websiteUrl.trim()}`) : null
  const crawl = await db.crawlResult.findFirst({ where: { userId: user.id }, orderBy: { crawledAt: "desc" }, select: { crawledAt: true, pagesScanned: true, issues: true } }).catch(() => null)
  if (!crawl) return { at: null, pages: null, serious: 0, smaller: 0, groups: [], aiBlocks: [], site }
  type Raw = { type?: string; code?: string; severity?: string; url?: string; engine?: string; fix?: string; description?: string }
  const raw = (Array.isArray(crawl.issues) ? crawl.issues : []) as Raw[]
  const aiBlocks: SiteHealth["aiBlocks"] = []
  const byType = new Map<string, HealthGroup>()
  for (const i of raw) {
    const type = String(i.type ?? i.code ?? "")
    if (!type || LINK_TYPES.has(type)) continue
    if (type === "ai_crawler_blocked") {
      const engine = String(i.engine ?? "An AI assistant")
      if (!aiBlocks.some((b) => b.engine === engine)) aiBlocks.push({ engine, fix: `In your robots.txt file, allow ${engine} to read your site (change its “Disallow: /” to “Allow: /”, or remove that rule). If someone else manages your site, send them this.${typeof i.fix === "string" && i.fix.includes("User-agent:") ? `\n\n${i.fix.slice(i.fix.indexOf("User-agent:"))}` : ""}` })
      continue
    }
    const t = issueText(type)
    if (!t) continue
    const g = byType.get(type) ?? { key: type, ...t, severity: SEV[i.severity ?? ""] ?? "warn", urls: [] }
    const url = !i.url || i.url === "sitewide" ? site : i.url
    if (url && !g.urls.includes(url)) g.urls.push(url)
    if (SEV_RANK[SEV[i.severity ?? ""] ?? "warn"] < SEV_RANK[g.severity]) g.severity = SEV[i.severity ?? ""] ?? g.severity
    byType.set(type, g)
  }
  const groups = [...byType.values()].filter((g) => g.urls.length).sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.urls.length - a.urls.length)
  return {
    at: crawl.crawledAt.toISOString(),
    pages: crawl.pagesScanned ?? null,
    serious: groups.filter((g) => g.severity === "bad").length + aiBlocks.length,
    smaller: groups.filter((g) => g.severity !== "bad").length,
    groups,
    aiBlocks,
    site,
  }
}
