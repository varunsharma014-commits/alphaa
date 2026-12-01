// Research & Ideas: what's working in the owner's niche (real posts with their links and metrics),
// timely trends (each with the URL it came from), ideas from their own numbers, ad hooks from
// their ad plan, page gaps versus a competitor, and what competitors run. Read-only: nothing here
// calls an outside service, so the page opens fast; refreshes happen from the chat threads.
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { repurposablePosts } from "@/lib/repurpose"
import { hasPro } from "@/lib/billing"
import { latestInsights } from "@/lib/insights"
import { engagementRate, lastReadyNichePosts, median, metricLine, nicheEnabled, nicheRunning, PLATFORM_LABEL, type InstagramState, type NicheItem } from "@/lib/niche-posts"
import { agoWords, niceWhen, paceLine, riseLabel, webTrendId } from "@/lib/niche-trends"
import { nicheFitVerdicts } from "@/lib/niche-fit"
import { claudeFor } from "@/lib/claude"
import { getAgentSettings as settingsOf, saveAgentSettings } from "@/lib/agent/settings"
import { lastReadyStrategy } from "@/lib/ad-strategy/generate"
import type { Trend } from "@/lib/trends"
import { latestQuestionScan } from "@/lib/questions"
import { getAgentSettings } from "@/lib/agent/settings"
import { consentCurrent } from "@/lib/auto-approve-text"
import { getRivals, isLabelTitle, type AttackCard, type MoveCard } from "./rivals"
import type { Chip } from "@/lib/agent/types"
import { ART_CYCLE, n, short } from "./common"
import { listAccounts } from "@/lib/social/store"
import { clusterView, nextClusterArticle, type ClusterView } from "@/lib/clusters"
import { intelConfigured, intelRunning, latestIntel, readyIntel, refreshDue, type CompetitorKeywords, type SocialAd } from "@/lib/competitor-intel"
import { scrapecreatorsConfigured } from "@/lib/scrapecreators"

/** Research → Competitors: what the top competitors pay for (lib/competitor-intel.ts). */
export type IntelView = {
  at: string | null
  running: boolean
  /** "Look again" allowed (once a day, Pro and up). */
  canLook: boolean
  keywords: CompetitorKeywords[]
  /** Meta + LinkedIn ads; null = ScrapeCreators isn't on (the section stays hidden). */
  social: SocialAd[] | null
}

export type WorkingCard = {
  id: string
  where: string
  title: string
  /** The post's own opening line (quoted), and a 1-2 word format tag. */
  hook: string | null
  format: string | null
  /** Cover image from the platform: private reference view, never reused in published content. */
  thumb: string | null
  duration: string | null
  /** "4.2× typical engagement" (from this scrape's median) or "Running 64 days" for ads. */
  badge: string | null
  why: string
  stats: { k: string; v: string }[]
  use: string
  url: string
  art: string
  rows: [string, string][]
  makeChip: Chip
  /** YouTube: "312,000 views in 3 weeks" (views since posting). */
  pace?: string | null
  platform?: string
  /** Instagram post found in Google's results (no Meta access). */
  fromGoogle?: boolean
}
/** One trending search, forum thread or timely item: what it is, why (real numbers), the source link. */
export type TrendRow = {
  id: string
  kind: "search" | "forum" | "web"
  title: string
  /** "+350%" / "Breakout" / "12 replies". */
  pill: string | null
  meta: string
  /** The fact line with the real numbers. */
  why: string
  /** My version, one sentence (empty when the writer had none). */
  angle: string
  url: string
  srcLabel: string
}
export type TrendingData = {
  /** When I last looked (the weekly look or the owner's refresh). */
  at: string | null
  running: boolean
  videos: WorkingCard[]
  searches: TrendRow[]
  forums: TrendRow[]
  web: TrendRow[]
  /** Where the trends come from right now ("YouTube, Google Trends, forums, a web search"). */
  sources: string[]
  /** One honest line about Instagram while Meta's review is open. */
  instagramLine: string | null
  /** What I looked up ("teeth whitening" in Canada), for the subtitle. */
  term: string | null
  where: string | null
}
export type IdeaRow = {
  kind: string
  text: string
  why: string
  src: string | null
  url: string | null
  chip?: Chip
  /** The real evidence behind it ("0 of 4 AIs name you", "#26 on Google"). */
  proof?: string | null
  /** Social ideas: the opening line, in bold quotes. */
  hook?: string | null
  format?: "blog" | "google" | "social"
  /** Rests on an AI-answers fact (for "My top pick this week"). */
  ai?: boolean
}
export type ResearchData = {
  summary: string
  nicheOn: boolean
  /** Instagram in "What's working": on, waiting on Meta's approval, or not connected (from stored data). */
  instagram: InstagramState
  working: WorkingCard[]
  trends: Trend[]
  trending: TrendingData
  ideas: IdeaRow[]
  hooks: IdeaRow[]
  moves: MoveCard[]
  comps: AttackCard[]
  /** Gaps across what competitors advertise (from the ad plan), not tied to one competitor. */
  compGaps: string[]
  strategyAt: string | null
  /** Sites I left out because they aren't competitors (wikis, directories, other industries, dismissed). */
  hiddenComps: number
  hiddenGaps: number
  lastChecked: string | null
  /** Competitor sites I compared the owner's site with. */
  compared: number
  autopilot: boolean
  siteConnected: boolean
  top: { kind: "move"; move: MoveCard; cluster?: { ref: string; pillar: string } | null } | { kind: "post"; card: WorkingCard; why: string } | null
  island: string
  /** Niche posts left out: off-topic, or not above this scrape's typical engagement. */
  droppedPosts: number
  /** When the ideas were last worked out (insights). */
  ideasAt: string | null
  topIdea: IdeaRow | null
  hasSocialAccounts: boolean
  gmbConnected: boolean
  /** Blog posts already live on the owner's site, for "Repurpose" (lib/repurpose.ts). */
  published: { id: string; title: string; url: string | null; at: string; repurposed: boolean }[]
  /** Topic plan: pillar topics + supporting articles with their status (lib/clusters.ts). Null = not built yet. */
  clusters: ClusterView | null
  /** For "Refresh" on a live Topic plan page (the hand-off to a web person). */
  webPersonEmail: string | null
  /** What competitors pay for (paid Google searches, Meta/LinkedIn ads). Null = not on for this brand. */
  intel?: IntelView | null
  /** The owner's own site host ("example.com"), so live pages show on their real address. */
  siteHost: string | null
}


function stats(i: NicheItem): { k: string; v: string }[] {
  const m = i.metrics
  const out: { k: string; v: string }[] = []
  if (m.views) out.push({ k: "Views", v: n(m.views) })
  if (m.likes != null) out.push({ k: "Likes", v: n(m.likes) })
  if (m.comments != null) out.push({ k: "Comments", v: n(m.comments) })
  if (m.shares) out.push({ k: "Shares", v: n(m.shares) })
  if (m.daysRunning != null) out.push({ k: "Days running", v: n(m.daysRunning) })
  return out.slice(0, 3)
}

const FORMAT_MODE = { blog: "post", google: "gbp", social: "social" } as const
/** Ad hook types (lib/ad-strategy/playbook.ts keys) in plain words for the owner. */
const HOOK_LABEL: Record<string, string> = {
  price_anchor: "Price comparison", newness: "What’s new", confession: "Honest truth", curiosity: "Curiosity",
  bold_claim: "Bold claim", reverse: "Reverse psychology", warning: "Warning", contrarian: "Against the grain",
  social_proof: "Proof from customers", question: "Question", pain: "The problem", benefit: "The payoff",
}
export function hookLabel(type: string | null | undefined): string {
  const t = (type ?? "").trim()
  if (!t) return "Opening line"
  if (HOOK_LABEL[t]) return HOOK_LABEL[t]
  const words = t.replace(/[_-]+/g, " ").toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const FORMAT_NAME = { blog: "Blog post", google: "Google post", social: "Social post" } as const

export async function getResearchData(user: User): Promise<ResearchData> {
  const [niche, insights, strategy, qs, settings, trendRow] = await Promise.all([
    lastReadyNichePosts(user.id).catch(() => null),
    latestInsights(user.id).catch(() => null),
    lastReadyStrategy(user.id).catch(() => null),
    latestQuestionScan(user.id).catch(() => null),
    getAgentSettings(user.id),
    // Cached web-search trends only (lib/trends.ts); a fresh search runs from the week plan.
    db.mockActivity.findFirst({ where: { userId: user.id, type: "trends" }, orderBy: { createdAt: "desc" }, select: { metadata: true, createdAt: true } }),
  ])

  // ── What's working: niche gate (writer's verdict, else a cached check) + engagement gate ──────
  const all = niche?.items ?? []
  const needFit = all.filter((i) => i.fit === undefined)
  const fits = needFit.length ? await nicheFitVerdicts(user, needFit.map((i) => ({ id: i.id, text: `${PLATFORM_LABEL[i.platform]} post${i.via ? ` found under ${i.source === "hashtag" ? `#${i.via}` : i.via}` : ""}: ${i.about} ${i.why}` }))).catch(() => ({} as Record<string, boolean>)) : {}
  const onTopic = all.filter((i) => i.fit !== false && fits[i.id] !== false)
  // Stored lift = already gated at scrape time (lib/niche-posts.ts rank). Older scrapes: gate now against
  // the median of the same scrape.
  const rates = all.filter((i) => i.platform !== "meta_ad" && i.platform !== "youtube").map((i) => i.rate ?? engagementRate(i.metrics)).filter((x): x is number => x != null)
  const mid = median(rates)
  const liftOf = (i: NicheItem) => i.lift ?? (() => { const r = i.rate ?? engagementRate(i.metrics); return r != null && mid ? r / mid : null })()
  const items = onTopic
    // Google-ranked Instagram posts with no counts are kept by position (labelled "#N on Google").
    .filter((i) => i.platform === "meta_ad" ? (i.metrics.daysRunning ?? 0) >= 30 : i.source === "google" && i.lift == null ? !!i.googleRank : (liftOf(i) ?? 0) > 1)
    .sort((a, b) => (liftOf(b) ?? 0) - (liftOf(a) ?? 0))
  const droppedPosts = all.length - items.length
  const firstSentence = (t: string) => { const m = t.trim().match(/^.*?[.!?](?=\s|$)/); return (m ? m[0] : t.trim()).trim() }
  const dur = (sec: number | null | undefined) => (sec && sec > 0 ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : null)
  const working: WorkingCard[] = items.map((i, k) => {
    const lift = liftOf(i)
    return {
      id: i.id,
      where: `${PLATFORM_LABEL[i.platform] ?? i.platform}${i.platform === "instagram" && i.source === "hashtag" && i.via ? ` · #${i.via.replace(/^#/, "")}` : i.source === "google" ? " · via Google" : ""}`,
      title: short(i.about, 110),
      hook: i.hook ?? null,
      format: i.format ?? null,
      thumb: i.thumb ?? null,
      duration: dur(i.duration),
      badge: i.platform === "meta_ad" ? (i.metrics.daysRunning ? `Running ${n(i.metrics.daysRunning)} days` : null) : lift && lift >= 1.05 ? `${lift >= 10 ? Math.round(lift) : lift.toFixed(1)}× typical ${i.liftKind === "pace" ? "views a day" : i.liftKind === "likes" ? "likes a day" : i.liftKind === "views" ? "views" : "engagement"}` : i.source === "google" && i.googleRank ? `#${i.googleRank} on Google for “${short(i.via ?? "", 30)}”` : null,
      pace: i.platform === "youtube" ? paceLine(i.metrics.views, i.ageDays) : i.source === "google" && i.metrics.likes != null ? `${n(i.metrics.likes)}${i.metrics.likesAtLeast ? "+" : ""} likes${i.ageDays != null ? ` · posted ${agoWords(i.ageDays) === "today" ? "today" : `${agoWords(i.ageDays)} ago`}` : ""}` : null,
      fromGoogle: i.source === "google",
      platform: i.platform,
      why: i.why,
      stats: stats(i),
      use: i.angle ? firstSentence(i.angle) : "",
      url: i.url,
      art: ART_CYCLE[k % ART_CYCLE.length],
      rows: [
        ["What it is", i.about],
        ...(i.hook ? [["Their opening line", `“${i.hook}”`] as [string, string]] : []),
        ["Why it works", i.why],
        ["My version", i.angle],
        ...(metricLine(i) ? [["Numbers from the post", metricLine(i)] as [string, string]] : []),
        ...(i.handle ? [["Posted by", i.platform === "youtube" || i.platform === "meta_ad" ? i.handle : `@${i.handle.replace(/^@/, "")}`] as [string, string]] : []),
        ["Source", i.url],
      ],
      makeChip: { label: "Make my version", action: { type: "agent-op", endpoint: "niche", body: { op: "make", id: i.id } } },
    }
  })

  const trends = ((trendRow?.metadata as { trends?: Trend[] } | null)?.trends ?? []).filter((t) => t.url)

  // ── Trending in your niche: YouTube by pace, rising Google searches, forum threads, timely news ──
  const trending: TrendingData = {
    at: niche?.at ?? null,
    running: nicheRunning(user.id),
    videos: working.filter((w) => w.platform === "youtube" || w.fromGoogle),
    searches: (niche?.rising ?? []).map((r) => ({
      id: r.id, kind: "search" as const, title: r.query, pill: riseLabel(r.value), meta: `Google searches · ${r.where} · last 30 days`,
      why: r.fact, angle: r.angle, url: r.url, srcLabel: "Google Trends",
    })),
    forums: (niche?.forums ?? []).map((f) => ({
      id: f.id, kind: "forum" as const, title: f.title, pill: f.replies != null ? `${n(f.replies)} ${f.replies === 1 ? "reply" : "replies"}` : null, meta: f.line.replace(/ · [\d,]+ repl(y|ies)/, ""),
      why: f.fact, angle: f.angle, url: f.url, srcLabel: f.site,
    })),
    web: trends.map((t) => ({
      id: webTrendId(t.url), kind: "web" as const, title: t.title, pill: null, meta: niceWhen(t.when) ?? "This week", why: t.why, angle: "", url: t.url,
      srcLabel: (() => { try { return new URL(t.url).hostname.replace(/^www\./, "") } catch { return "Source" } })(),
    })),
    sources: [
      ...(working.some((w) => w.platform === "youtube") ? ["YouTube"] : []),
      ...(niche?.rising?.length ? ["Google Trends"] : []),
      ...(niche?.forums?.length ? ["forums"] : []),
      ...(trends.length ? ["a live web search"] : []),
      ...(working.some((w) => w.platform === "instagram") ? [working.some((w) => w.platform === "instagram" && !w.fromGoogle) ? "Instagram" : "Instagram (from Google)"] : []),
    ],
    instagramLine: null,
    term: niche?.trendTerm ?? null,
    where: niche?.rising?.[0]?.where ?? null,
  }

  // Ideas: the proof pill comes from the fact each idea cites (lib/insights.ts keys).
  const latestRank = await db.keywordRanking.findFirst({ where: { userId: user.id }, orderBy: { date: "desc" }, select: { date: true } })
  const ranks = latestRank ? await db.keywordRanking.findMany({ where: { userId: user.id, date: latestRank.date }, select: { query: true, position: true, clicks: true, impressions: true }, take: 2000 }) : []
  const proofFor = (keys: string[]): string | null => {
    for (const k of keys) {
      const [kind, sub, ...rest] = k.split(":")
      const arg = rest.join(":")
      if (kind === "ai" && sub === "lost" && qs) {
        const q = qs.scan.questions.find((x) => x.q === arg)
        const answered = q ? Object.values(q.engines).filter((e) => e && (e.status === "appeared" || e.status === "not_appearing")) : []
        if (answered.length) return `${answered.filter((e) => e!.appeared).length} of ${answered.length} AIs name you`
      }
      if (kind === "ai" && sub === "rival" && qs) {
        const r = qs.scan.rivals.find((x) => x.name === arg)
        if (r) return `AIs name ${short(r.name, 24)} ${r.count}×, not you`
      }
      if (kind === "trend" && sub === "rise") {
        const r = niche?.rising?.find((x) => x.id === arg)
        if (r) return `${riseLabel(r.value)} Google searches`
      }
      if (kind === "trend" && sub === "forum") {
        const f = niche?.forums?.find((x) => x.id === arg)
        if (f) return f.replies != null ? `${n(f.replies)} replies on ${f.site}` : `Discussed on ${f.site}`
      }
      if (kind === "gsc") {
        const r = ranks.find((x) => x.query === arg)
        if (r && (sub === "near" || sub === "ctr" || sub === "fall")) return `#${Math.round(r.position)} on Google`
        if (r && (sub === "top" || sub === "rise")) return `${n(r.clicks)} Google clicks · 28 days`
      }
    }
    return null
  }
  // Social ideas lead with the actual hook line: written once (Haiku), cached per title, no numbers.
  const st = await settingsOf(user.id)
  const hookCache = { ...(st.ideaHooks ?? {}) }
  const needHooks = (insights?.ideas ?? []).filter((i) => i.format === "social" && !hookCache[i.title]).slice(0, 5)
  if (needHooks.length) {
    const job = (async () => {
      try {
        const msg = await claudeFor("idea-hooks").messages.create({
          model: "claude-haiku-4-5",
          max_tokens: 400,
          messages: [{ role: "user", content: `Write the opening line (the hook) for each social post idea for ${user.businessName ?? "a small business"}. Under 90 characters, plain words, no numbers, no emoji, no hashtags, no dashes, never "best" or "#1". It must make someone stop scrolling.\n\n${needHooks.map((i, k) => `${k + 1}. ${i.title} (${i.why})`).join("\n")}\n\nReply with ONLY JSON: [{"n": <number>, "hook": "..."}]` }],
        })
        const b = msg.content.find((x) => x.type === "text")
        const raw = b && b.type === "text" ? b.text : "[]"
        const at = new Date().toISOString()
        for (const p of JSON.parse(raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1)) as { n?: number; hook?: string }[]) {
          const idea = typeof p.n === "number" ? needHooks[p.n - 1] : undefined
          const h = typeof p.hook === "string" ? p.hook.trim().replace(/^["“]|["”]$/g, "") : ""
          if (idea && h && h.length <= 120 && !/\d|#|\bbest\b|—|–/.test(h)) hookCache[idea.title] = { hook: h, at }
        }
        await saveAgentSettings(user.id, { ideaHooks: hookCache })
      } catch { /* no hook this time: the title leads */ }
    })()
    await Promise.race([job, new Promise((r) => setTimeout(r, 6000))])
  }
  const fromNumbers: IdeaRow[] = (insights?.ideas ?? []).map((i) => ({
    kind: FORMAT_NAME[i.format] ?? "Idea",
    text: i.title,
    why: i.why,
    src: null,
    url: null,
    chip: { label: "Write it", action: { type: "draft", topic: i.title, mode: FORMAT_MODE[i.format] ?? "post" } },
    proof: proofFor(i.keys),
    hook: i.format === "social" ? hookCache[i.title]?.hook ?? null : null,
    format: i.format,
    ai: i.keys.some((k) => k.startsWith("ai:")),
  }))
  // Page ideas carried over from the free check (lib/free-check.ts, the first run's import step):
  // listed after this week's own ideas, minus any the weekly ideas already cover.
  const [{ freeCheckIdeas }, { mergeFreeCheckIdeas }] = await Promise.all([import("@/lib/free-check"), import("./research-ideas")])
  const ideas = mergeFreeCheckIdeas(fromNumbers, await freeCheckIdeas(user.id).catch(() => []))
  // My top pick: the strongest AI-visibility idea (AIs name a rival but not you beats a lost question).
  const topIdea = ideas.find((i) => i.ai && i.proof?.includes("not you")) ?? ideas.find((i) => i.ai && i.proof) ?? ideas.find((i) => i.ai) ?? null
  const hooks: IdeaRow[] = (strategy?.hooks ?? []).slice(0, 12).map((h) => ({ kind: hookLabel(h.type), text: h.line, why: "", src: "Your ad plan", url: "/dashboard/ad-strategy" }))

  const rivals = await getRivals(user, { strategy, niche, qs })
  const hasIg = (await listAccounts(user.id).catch(() => [])).some((a) => a.platform === "instagram" && a.status === "active")
  const instagram: InstagramState = !hasIg ? "connect" : niche?.instagram === "on" ? "on" : "pending"
  const igFromGoogle = trending.videos.some((w) => w.fromGoogle)
  trending.instagramLine = instagram === "on" ? null
    : igFromGoogle ? "These Instagram posts come from Google’s results, with the likes Google shows. Full Instagram numbers turn on once Meta approves my access, which is in review."
    : "Instagram trends turn on once Meta approves my access. It’s in review now."
  const ads = strategy?.competitors?.ads ?? []

  const sources = niche?.sources?.length ? niche.sources.join(", ") : null
  const summary = items.length
    ? `I read ${n(items.length)} posts${sources ? ` on ${sources}` : ""}${niche?.terms?.length ? ` for ${niche.terms.slice(0, 4).join(", ")}` : ""}${ads.length ? ` and ${n(ads.length)} competitor ads` : ""}. Pick anything below and I’ll write it, and once you approve it, it shows up on your Calendar.`
    : ads.length
      ? `I read ${n(ads.length)} competitor ads. Pick anything below and I’ll write it, and once you approve it, it shows up on your Calendar.`
      : "Here’s what’s worth making next, from your market and your own numbers. Pick one and I’ll write it for your OK."

  // My #1 move: a real page title, never one built from the category label ("SaaS / Software
  // Services in Kanata"). Order: a gap Google searches back up, the topic plan's next article (its
  // titles cite real questions, searches and competitor pages), any other clean gap, else the
  // strongest niche post to make my version of.
  const clean = rivals.moves.filter((m) => !isLabelTitle(m.title, user.businessType))
  const backed = clean.find((m) => m.signals.length)
  const next = backed ? null : await nextClusterArticle(user.id).catch(() => null)
  const planned: { move: MoveCard; cluster: { ref: string; pillar: string } } | null = next && !isLabelTitle(next.title, user.businessType)
    ? {
        move: { id: next.gapId ?? "", title: next.title, topic: next.question ?? next.title, rival: "", rivalHost: next.competitor ?? "", signals: [], outline: [], score: 0, why: next.question ? `people ask “${next.question}” and no page on your site answers it yet` : `it’s the next page in your topic plan (${next.pillar})` },
        cluster: { ref: next.ref, pillar: next.pillar },
      }
    : null
  const bestMove = backed ?? planned?.move ?? clean[0]
  const bestPost = working.find((w) => w.stats.length)
  const top: ResearchData["top"] = bestMove
    ? { kind: "move", move: bestMove, cluster: !backed && planned ? planned.cluster : null }
    : bestPost
      ? { kind: "post", card: bestPost, why: `It’s doing well right now (${bestPost.stats.map((x) => `${x.v} ${x.k.toLowerCase()}`).join(", ")}), and nobody near you has made one like it yet. Yours can be first.` }
      : null
  const worth = rivals.moves.filter((m) => m.signals.length).length
  const island = rivals.moves.length
    ? `Found ${worth || rivals.moves.length} gap${(worth || rivals.moves.length) === 1 ? "" : "s"} worth taking. The best one is ready to draft.`
    : rivals.comps.length
      ? `Watching ${rivals.comps.length} competitor${rivals.comps.length === 1 ? "" : "s"} for you`
      : working.length ? `Found ${working.length} posts working in your niche` : ""

  // Only the competitors still shown (same gate as the cards).
  const intel: IntelView | null = intelConfigured() && hasPro(user) ? await (async () => {
    const [ready, last] = await Promise.all([readyIntel(user.id).catch(() => null), latestIntel(user.id).catch(() => null)])
    const names = new Set(rivals.comps.map((c) => c.name))
    const hosts = new Set(rivals.comps.map((c) => c.host))
    return {
      at: ready?.at ?? null,
      running: intelRunning(user.id),
      canLook: refreshDue(last?.at, true),
      keywords: (ready?.keywords ?? []).filter((k) => hosts.has(k.host) || names.has(k.competitor)),
      social: scrapecreatorsConfigured() ? (ready?.social ?? []).filter((a) => names.has(a.competitor) || rivals.comps.some((c) => c.host.startsWith(a.competitor.toLowerCase()))) : null,
    }
  })() : null

  return {
    intel,
    summary, nicheOn: nicheEnabled(), instagram, working, trends, trending, ideas, hooks,
    moves: rivals.moves, comps: rivals.comps, compGaps: (strategy?.competitors?.gaps ?? []).slice(0, 4),
    strategyAt: strategy?.at ?? null, hiddenComps: rivals.hidden, hiddenGaps: rivals.hiddenGaps, lastChecked: rivals.lastChecked, compared: rivals.compared,
    autopilot: !!settings.autoApprove && consentCurrent(settings), siteConnected: !!(settings.wp || settings.site), top, island,
    droppedPosts, ideasAt: insights?.at ?? null, topIdea,
    hasSocialAccounts: (await listAccounts(user.id).catch(() => [])).some((a) => a.status === "active"),
    gmbConnected: !!(await db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true } }))?.gmbLocationId,
    published: hasPro(user) ? await repurposablePosts(user.id).catch(() => []) : [],
    clusters: await clusterView(user.id, { badges: true }).catch(() => null),
    webPersonEmail: settings.webPersonEmail ?? null,
    siteHost: (user.websiteUrl ?? "").replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].toLowerCase() || null,
  }
}

