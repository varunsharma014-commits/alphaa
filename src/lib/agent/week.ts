// "Run my marketing for this week": one command, the agent does the week.
//   1. Brand (logo, colours) and voice   2. The numbers (what's working)   3. What's happening
//   this week (live web search)   4. A plan that cites the data   5. Write every piece, in the
//   owner's voice, with a picture each   6. Publish what the owner allowed (autopilot), leave the
//   rest waiting for one tap.
// Runs in the background; progress is saved on a MockActivity row ("week_run") that the chat
// polls, so every step shows up live.
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { getAgentSettings } from "@/lib/agent/settings"
import { hasGrowth, hasMarketing, hasPro } from "@/lib/billing"
import { promiseFor } from "@/lib/plan-limits"
import { ensureVoice, voiceText } from "@/lib/voice"
import { ensureBrandKit } from "@/lib/brand-kit"
import { postImageFor } from "@/lib/post-images"
import { latestInsights, insightsFresh, buildInsights, numbers, type Insights } from "@/lib/insights"
import { trendsFor, type Trend } from "@/lib/trends"
import { nicheFacts, trendFacts } from "@/lib/niche-posts"
import { writePost, writeSocial } from "@/lib/content"
import { checkPost, postFixes } from "@/lib/social/post-checks"
import { nextClusterArticle } from "@/lib/clusters"
import { blogCoverFor } from "@/lib/blog-cover"
import { isLockedStorefront, typeUnknownTopic } from "@/lib/locked-storefront"
import { generateGbpPost, containsPlaceholders } from "@/lib/gbp-poster"
import { approveSitePost } from "@/lib/approvals"
import { hasPlaceholders } from "@/lib/brackets"
import { isQuotaError, requireQuota } from "@/lib/quotas"
import { GuardrailError } from "@/lib/guardrails"
import { listAccounts, createPost } from "@/lib/social/store"
import { PLATFORM_NAME } from "@/lib/social/types"
import { POSTABLE } from "@/lib/social-os/social-os-core.mjs"
import { freeTimeFor } from "@/lib/social-os/run"

const SOCIAL_FULL = "This week’s posts are already planned."
import { bestFor, nextOnWeekday, type BestTimes, type Channel } from "@/lib/calendar/best-time"
import { getBestTimes } from "@/lib/calendar/best-time-data"
import { plannerExtras } from "@/lib/learning/planner"
import { primeFacts } from "@/lib/learning/facts"
import { tagLinks } from "@/lib/utm"
import { checkGbp } from "@/lib/local/gbp-checks"
import { reviewAlerts } from "@/lib/local/review-alerts"
import { getLocationInfo } from "@/lib/gmb"
import { scanMentions, mentionLine } from "@/lib/social/listen"
import { communityLine, weeklyCommunity } from "@/lib/social/community"
import { latestMentions } from "@/lib/backlinks/mentions"
import { cachedCheck, type ListingsResult } from "@/lib/checks/run"
import { listTestimonials } from "@/lib/reputation/testimonials"
import { reputationNotes } from "@/lib/reputation/notes"
import { getUnitEconomics } from "@/lib/customer-value"
import { getPromoPlan } from "@/lib/calendar/promos-server"
import { promoLines } from "@/lib/calendar/promos"
import { refreshCompetitorOffers } from "@/lib/competitor-offers"

const anthropic = claudeFor("week-run")

export const WEEK_RUN = "week_run"
const MODEL = "claude-opus-5-5"
const DAY = 86_400_000

export type WeekKind = "blog" | "google" | "social"
export type WeekItem = {
  kind: WeekKind
  day: string
  title: string
  why: string
  status: "writing" | "ready" | "published" | "scheduled" | "failed"
  text?: string
  image?: string | null
  href?: string | null
  draftId?: string
  postId?: string
  /** Social: the queued post on the owner's connected accounts. */
  socialId?: string
  socialStatus?: "draft" | "scheduled"
  socialWhere?: string[]
  /** Social: things to fix before it goes out (lib/social/post-checks.ts). */
  flags?: string[]
  /** Blog: the Topic plan article it is (lib/clusters.ts), and that article's competitor gap. */
  cluster?: string | null
  gapId?: string | null
  competitor?: string | null
}
export type WeekRun = {
  status: "running" | "done" | "failed"
  startedAt: string
  finishedAt?: string
  steps: { text: string; done: boolean }[]
  items: WeekItem[]
  trends: Trend[]
  notes: string[]
  summary?: string
  /** One short sentence to read aloud when the owner asked by voice. */
  spoken?: string
  siteConnected?: boolean
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
/** The next `day` (today counts) at the best time to post for these channels, in the owner's time
 *  zone (lib/calendar/best-time: their own post results, else website traffic, else typical guidance). */
function dateFor(day: string, channels: Channel[], times: BestTimes | null): Date {
  const want = WEEKDAYS.indexOf(day)
  return nextOnWeekday(bestFor(times, channels), want < 0 ? new Date().getUTCDay() : want, times?.tz ?? "UTC")
}

const PlanSchema = z.object({
  items: z.array(z.object({
    kind: z.enum(["blog", "google", "social"]),
    day: z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
    title: z.string().describe("The topic or headline of the piece, under 70 characters"),
    why: z.string().describe("One sentence to the owner, using “you” and “your”: why this, this week, citing the data or the trend"),
    keys: z.array(z.string()).describe("Fact keys (from FACTS, including trend:… keys) this rests on"),
  })),
})

async function plan(userId: string, ctx: { insights: Insights | null; trends: Trend[]; voice: string | null; google: boolean; social: boolean; googlePerWeek: number; socialPerWeek: number }): Promise<WeekItem[]> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true, city: true } })
  const recent = await db.mockActivity.findMany({ where: { userId, type: { in: ["post_draft", "draft_written"] } }, orderBy: { createdAt: "desc" }, take: 20, select: { title: true } })
  const learn = await plannerExtras(userId)
  const facts = [
    ...(ctx.insights ? [...ctx.insights.working, ...ctx.insights.notWorking, ...ctx.insights.niche] : []),
    ...ctx.trends.map((t, i) => ({ key: `trend:web:${i + 1}`, text: `${t.title}${t.when ? ` (${t.when})` : ""}: ${t.why}` })),
    // Trending in the niche (lib/niche-posts.ts trendFacts): rising Google searches + forum threads.
    ...(await trendFacts(userId).catch(() => [])),
    // Optional: posts and ads doing well in the owner's niche this week (lib/niche-posts.ts).
    ...(ctx.social ? await nicheFacts(userId).catch(() => []) : []),
    // What I learned (lib/learning/planner.ts): dates and busy seasons coming up, what customers praise in reviews.
    ...learn.facts,
  ]
  const ideas = ctx.insights?.ideas ?? []
  const want = [`1 blog post`, ctx.google ? `${ctx.googlePerWeek} Google ${ctx.googlePerWeek === 1 ? "post" : "posts"} (on Monday, Tuesday, Thursday or Friday)` : null, ctx.social ? `${ctx.socialPerWeek} social ${ctx.socialPerWeek === 1 ? "post" : "posts"}` : null].filter(Boolean).join(", ")
  const byKey = new Map(facts.map((f) => [f.key, f.text]))
  try {
    const msg = await anthropic.messages.parse({
      model: MODEL,
      max_tokens: 6000,
      output_config: { effort: "medium", format: zodOutputFormat(PlanSchema) },
      messages: [{
        role: "user",
        content: `Plan this week's marketing for ${user?.businessName ?? "a small business"}${user?.businessType ? `, a ${user.businessType}` : ""}${user?.city ? ` in ${user.city}` : ""}. Today is ${WEEKDAYS[new Date().getUTCDay()]}.

Create exactly: ${want}. Spread them across the next 7 days.
Each piece must build on the facts: what's working (do more of it), what isn't (fix it), what competitors or AI answers show customers want, or something timely this week (keys trend:web:… = this week's news and events, trend:rise:… = Google searches rising in the niche, trend:forum:… = forum threads customers are replying to). Prefer the ideas already suggested when they fit. Mix topics; don't repeat recent pieces: ${recent.map((r) => r.title).join("; ") || "none"}.
Write "why" to the business owner ("your page", "you rank"), never "we" or "our", and never mention the fact keys. Keep titles under 70 characters. In "why", use only numbers that appear in the facts you cite. Titles must not promise facts the data doesn't give (prices, hours, offers). Never say "best", "#1" or "leading".
${ctx.voice ? `\n${ctx.voice}\n` : ""}Facts keyed niche:… are other accounts' posts doing well in this niche: use them only to shape a social post's format or angle, never copy them or name those accounts. Facts keyed trend:rise:… and trend:forum:… are what customers search for and ask about right now: a good blog or Google post answers one; never quote a forum thread or name its posters.
${learn.prompt ? `${learn.prompt}\n` : ""}
FACTS (key: text)
${facts.map((f) => `${f.key}: ${f.text}`).join("\n") || "none"}

SUGGESTED IDEAS
${ideas.map((i) => `- [${i.format}] ${i.title}: ${i.why}`).join("\n") || "none"}`,
      }],
    })
    const items = (msg.parsed_output?.items ?? []).flatMap((i) => {
      if (i.kind === "google" && !ctx.google) return []
      if (i.kind === "social" && !ctx.social) return []
      const keys = i.keys.filter((k) => byKey.has(k))
      const allowed = new Set(keys.flatMap((k) => numbers(byKey.get(k)!)))
      if (numbers(i.why).some((x) => !allowed.has(x))) return []
      if (/\b(best|#1|leading)\b/i.test(`${i.title} ${i.why}`)) return []
      // A topic the owner called "not relevant" twice is never proposed again.
      if (learn.skip(i.title)) return []
      return [{ kind: i.kind, day: i.day, title: i.title.trim().slice(0, 90), why: i.why.trim().slice(0, 300), status: "writing" as const }]
    })
    if (items.length) return items.slice(0, 6)
  } catch (err) {
    console.error("[week] plan failed", err instanceof Error ? err.message : err)
  }
  // Fallback: the ideas from the numbers.
  return ideas.filter((i) => (i.format !== "google" || ctx.google) && (i.format !== "social" || ctx.social) && !learn.skip(i.title)).slice(0, 4)
    .map((i, k) => ({ kind: i.format, day: ["Monday", "Tuesday", "Thursday", "Friday"][k], title: i.title, why: i.why, status: "writing" as const }))
}

/** `draftOnly` (the first run after payment, lib/first-run.ts): nothing is published or scheduled, whatever Autopilot says. */
export async function startWeekRun(userId: string, opts: { draftOnly?: boolean } = {}): Promise<string> {
  // One weekly plan on the plan's quota (lib/quotas.ts week_run). Throws a QuotaError when out.
  await requireQuota(userId, "week_run")
  const run: WeekRun = { status: "running", startedAt: new Date().toISOString(), steps: [{ text: "Reading your brand: logo, colours and voice", done: false }], items: [], trends: [], notes: [] }
  const row = await db.mockActivity.create({ data: { userId, type: WEEK_RUN, title: "Ran your marketing for the week", metadata: run as object } })
  void runWeek(userId, row.id, run, opts).catch(async (err) => {
    console.error("[week] failed", err)
    await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...run, status: "failed", finishedAt: new Date().toISOString() } as object } }).catch(() => null)
  })
  return row.id
}

async function runWeek(userId: string, id: string, run: WeekRun, opts: { draftOnly?: boolean } = {}): Promise<void> {
  const save = () => db.mockActivity.update({ where: { id }, data: { metadata: run as object } })
  const step = async (text: string) => { run.steps.push({ text, done: false }); await save() }
  const done = async () => { const s = run.steps.find((x) => !x.done); if (s) s.done = true; await save() }

  const user = await db.user.findUnique({ where: { id: userId }, include: { integration: true } })
  if (!user) throw new Error("no user")
  const s = await getAgentSettings(userId)
  // Social posts and Google listing updates: Starter and up (2026-12-24), Starter at 1 a week, Pro and up more.
  // The rest of the Pro week (listening, competitors) stays Pro and up.
  const growth = hasPro(user)
  const marketing = hasMarketing(user)
  const perWeek = promiseFor(user.plan)
  const google = marketing && !!(user.integration?.gmbAccountId && user.integration?.gmbLocationId)
  const siteConnected = !!(s.wp || s.site)
  const auto = !opts.draftOnly && !!s.autoPublishPosts && /pro|full|growth/i.test(user.plan)
  run.siteConnected = siteConnected
  // When to schedule each piece (owner's time zone, best time per channel; typical guidance without data).
  const times = await getBestTimes(userId).catch(() => null)

  // 1. Brand + voice
  const [brand, voice] = await Promise.all([ensureBrandKit(userId).catch(() => null), ensureVoice(userId).catch(() => null)])
  // The voice + what I know about the business (owner-confirmed facts), for the Google updates written below.
  const voiceStr = [voice ? voiceText(voice) : null, await primeFacts(userId)].filter(Boolean).join("\n\n") || null
  await done()

  // 2 + 3. The numbers, and what's happening this week (in parallel; the web search is the slow one).
  run.steps.push({ text: "Checking what’s working: your Google searches, website visits and what AI says", done: false }, { text: `Looking up what’s happening this week${user.city ? ` in ${user.city}` : ""} and in your industry`, done: false })
  await save()
  const markDone = async (prefix: string) => { const st = run.steps.find((x) => x.text.startsWith(prefix)); if (st) st.done = true; await save() }
  const [insights, trends] = await Promise.all([
    (async () => {
      let i = await latestInsights(userId)
      if (!insightsFresh(i)) i = await buildInsights(userId).catch(() => i)
      await markDone("Checking what’s working")
      return i
    })(),
    (async () => {
      const t = await trendsFor(userId).catch((err) => { console.error("[week] trends", err instanceof Error ? err.message : err); return [] as Trend[] })
      await markDone("Looking up what’s happening")
      return t
    })(),
  ])
  run.trends = trends

  // 4. Plan
  await step("Planning your week")
  run.items = await plan(userId, { insights, trends: run.trends, voice: voiceStr, google, social: marketing, googlePerWeek: Math.max(1, perWeek.gbpPerWeek), socialPerWeek: Math.max(1, perWeek.socialPerWeek) })
  // The week's blog post = the next unwritten article in the brand's Topic plan, when there is one.
  const nextC = await nextClusterArticle(userId).catch(() => null)
  const blogItem = run.items.find((i) => i.kind === "blog")
  // A locked store whose owner has not said what it sells: one blog draft from the shop name alone, nothing else
  // until they answer (a social or Google post would need facts I do not have).
  if (!user.businessType?.trim() && (await isLockedStorefront(user.websiteUrl).catch(() => false))) {
    if (blogItem) Object.assign(blogItem, { title: typeUnknownTopic(user.businessName).slice(0, 90), why: "I don’t know what you sell yet, so this one is about choosing well when you shop online." })
    run.items = run.items.filter((i) => i.kind === "blog")
  } else if (nextC && blogItem) Object.assign(blogItem, { title: nextC.title.slice(0, 90), why: `It’s the next page in your topic plan for “${nextC.pillar}”.`, cluster: nextC.ref, gapId: nextC.gapId, competitor: nextC.competitor })
  await done()
  const label: Record<WeekKind, string> = { blog: "the blog post", google: "the Google post", social: "the social post" }
  for (const it of run.items) run.steps.push({ text: `Writing ${label[it.kind]}: “${it.title}”`, done: false })
  await save()

  // 5. Write (and publish what's allowed)
  const finish = async (it: WeekItem) => {
    const st = run.steps.find((x) => x.text.endsWith(`“${it.title}”`) && !x.done)
    if (st) st.done = true
    await save()
  }
  const write = async (it: WeekItem) => {
    try {
      if (it.kind === "blog") {
        const p = await writePost(user, it.title, { noPlaceholders: auto && siteConnected, cluster: it.cluster ?? null, gapId: it.gapId ?? null, competitor: it.competitor ?? null })
        // The draft is saved and shows up first; the cover picture (the slow part) is added to it when it is ready.
        const row = await db.mockActivity.create({ data: { userId, type: "post_draft", title: `Drafted a post: “${p.title}”`, metadata: { ...p, status: "ready", imageId: null, week: id } } })
        Object.assign(it, { title: p.title, text: p.markdown, image: null, draftId: row.id, status: "ready" })
        await save()
        const img = await blogCoverFor(userId, { title: p.title, topic: p.topic }).catch((e) => { console.error("[week] cover", e instanceof Error ? e.message : e); return null })
        if (img) {
          const cur = await db.mockActivity.findUnique({ where: { id: row.id } })
          if (cur) await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...(cur.metadata as object), imageId: img.id } } })
          it.image = img.url ?? null
        }
        if (auto && siteConnected && !hasPlaceholders(p.markdown)) {
          const r = await approveSitePost(userId, row.id)
          if (r.ok) Object.assign(it, { status: "published", href: r.url ?? null })
        }
      } else if (it.kind === "google") {
        const g = await generateGbpPost(user.integration?.gmbLocationName ?? user.businessName ?? "Our Business", user.businessType ?? "local business", user.city ?? "", "UPDATE", `${it.title}. ${it.why}`, voiceStr)
        const ok = auto && !containsPlaceholders(g.content)
        const post = await db.gbpPost.create({ data: { userId, content: g.content, postType: "UPDATE", status: ok ? "scheduled" : "draft", scheduledFor: ok ? dateFor(it.day, ["google"], times) : null } })
        Object.assign(it, { text: g.content, postId: post.id, status: ok ? "scheduled" : "ready" })
      } else {
        // SOCIAL-OS v1.0: when the plan's posts for this week are already planned, write nothing (no wasted picture or text).
        const postable = (await listAccounts(userId)).filter((a) => a.status === "active" && POSTABLE.includes(a.platform))
        if (postable.length && !(await freeTimeFor(userId, { id: "new", text: "", accountIds: postable.map((a) => a.id), status: "draft", source: "week" }, dateFor(it.day, postable.map((a) => a.platform), times)))) {
          if (!run.notes.includes(SOCIAL_FULL)) run.notes.push(SOCIAL_FULL)
          run.items = run.items.filter((x) => x !== it); await finish(it); return
        }
        const sp0 = await writeSocial(user, it.title, it.why)
        // Links in the post carry tracking at write time, so the owner can see which post brought the visit.
        const tag = (t: string) => tagLinks(t, { source: "social", medium: "social", campaign: it.title })
        const sp = { ...sp0, text: tag(sp0.text), ...(sp0.texts ? { texts: Object.fromEntries(Object.entries(sp0.texts as Record<string, string>).map(([k, v]) => [k, typeof v === "string" ? tag(v) : v])) } : {}) } as typeof sp0
        // In the owner's image style: their photos, an AI-made photo, or their Canva template.
        const card = await postImageFor(userId, { headline: sp.headline, topic: it.title, visual: sp.creative?.picked.visual }).catch((err) => { console.error("[week] picture", err instanceof Error ? err.message : err); return null })
        await db.mockActivity.create({ data: { userId, type: "draft_written", title: `Wrote a social post: “${it.title}”`, metadata: { topic: it.title, text: sp.text, kind: "social", imageId: card?.id ?? null, week: id, day: it.day } } })
        Object.assign(it, { text: sp.text, image: card?.url ?? null, status: "ready" })
        // Queue it on the connected accounts: scheduled if the owner lets me post without asking.
        // Only the channels the product can post to (lib/social-os: Instagram, Facebook, LinkedIn). X and TikTok are left out.
        const accounts = (await listAccounts(userId)).filter((a) => a.status === "active" && POSTABLE.includes(a.platform) && (card || a.platform !== "instagram"))
        if (accounts.length) {
          const auto = !opts.draftOnly && s.autopilot?.social === "auto"
          const want = dateFor(it.day, accounts.map((a) => a.platform), times)
          // SOCIAL-OS v1.0: never more posts a week than the plan, never closer than 36 hours on one channel. A full week plans none.
          const draft = { id: "new", text: sp.text, texts: sp.texts ?? null, imageId: card?.id ?? null, accountIds: accounts.map((a) => a.id), status: "draft" as const, source: "week" as const, title: sp.headline, creative: sp.creative ?? null }
          const when = await freeTimeFor(userId, draft, want)
          if (!when) { if (!run.notes.includes(SOCIAL_FULL)) run.notes.push(SOCIAL_FULL); run.items = run.items.filter((x) => x !== it); await finish(it); return }
          const q = await createPost(userId, { text: sp.text, imageId: card?.id ?? null, accountIds: accounts.map((a) => a.id), status: auto ? "scheduled" : "draft", scheduledFor: when.toISOString(), source: "week", title: sp.headline, texts: sp.texts ?? null, creative: sp.creative ?? null })
          const flags = Array.from(new Set(accounts.flatMap((a) => postFixes(checkPost({ platform: a.platform, text: (sp.texts as Partial<Record<string, string>> | null | undefined)?.[a.platform] ?? sp.text, headline: sp.headline, hasImage: !!card })).map((x) => x.text))))
          if (flags.length) Object.assign(it, { flags })
          Object.assign(it, { socialId: q.id, socialStatus: auto ? "scheduled" : "draft", socialWhere: Array.from(new Set(accounts.map((a) => PLATFORM_NAME[a.platform]))), status: auto ? "scheduled" : "ready" })
        }
      }
    } catch (err) {
      // Out of this kind for the week/month: say so in the notes instead of a silent failure.
      if (isQuotaError(err) || err instanceof GuardrailError) { if (!run.notes.includes(err.message)) run.notes.push(err.message) }
      else console.error("[week] write failed", it.kind, err instanceof Error ? err.message : err)
      it.status = "failed"
    }
    await finish(it)
  }
  const blog = run.items.filter((i) => i.kind === "blog")
  await Promise.all([...blog.map(write), (async () => { for (const it of run.items.filter((i) => i.kind !== "blog")) await write(it) })()])

  // 6. Notes and summary
  const reviews = google ? await db.gmbReview.count({ where: { userId, reply: null, publishedAt: { gte: new Date(Date.now() - 60 * DAY) } } }) : 0
  if (reviews) run.notes.push(s.autopilot?.reviews && s.autopilot.reviews !== "ask" ? `I’m replying to your ${reviews} new ${reviews === 1 ? "review" : "reviews"} overnight, the way you told me to.` : `${reviews} new ${reviews === 1 ? "review is" : "reviews are"} waiting for a reply. I’ve written them; they’re on your home screen.`)
  // Local: a low review needs the owner within a day; the listing is checked for the basics I can read (categories, website, phone, a recent post).
  if (google && user.integration) {
    try {
      const rows = await db.gmbReview.findMany({ where: { userId, publishedAt: { gte: new Date(Date.now() - 30 * DAY) } }, select: { id: true, rating: true, comment: true, reply: true, publishedAt: true }, take: 60 })
      const alerts = reviewAlerts(rows.map((r) => ({ id: r.id, stars: r.rating, text: r.comment, at: r.publishedAt.toISOString(), replied: !!r.reply, source: "Google" })))
      for (const a of alerts.filter((x) => x.kind === "new_low").slice(0, 2)) run.notes.push(a.text)
      const [info, lastPost] = await Promise.all([getLocationInfo(user.integration).catch(() => null), db.gbpPost.findFirst({ where: { userId, status: "posted" }, orderBy: { postedAt: "desc" }, select: { postedAt: true } })])
      if (info) {
        // Only what Google's location read returns; hours, photos and Q&A are not read, so they are not judged.
        const seen = new Set(["category", "category_more", "website", "phone", "posts"])
        const found = checkGbp({ categories: info.categories, websiteUrl: info.website, phone: info.phone, lastPostDaysAgo: lastPost?.postedAt ? Math.floor((Date.now() - lastPost.postedAt.getTime()) / DAY) : null }).filter((f) => seen.has(f.code) && f.code !== "posts")
        if (found[0]) run.notes.push(`On your Google listing: ${found[0].text}`)
      }
    } catch (e) { console.error("[week] local checks", e instanceof Error ? e.message : e) }
  }
  // Social listening (web mentions of the business, standard queued search) and this week's community tasks. Nothing is posted.
  if (growth) {
    try {
      const scan = await scanMentions({ id: userId, businessName: user.businessName, websiteUrl: user.websiteUrl, city: user.city, state: user.state }, { mode: "standard" })
      const ml = scan ? mentionLine(scan.mentions) : null
      if (ml) run.notes.push(ml)
      const cl = communityLine(weeklyCommunity({ business: user.businessName ?? "", type: user.businessType, city: user.city, state: user.state }))
      if (cl && user.businessName) run.notes.push(cl)
    } catch (e) { console.error("[week] listening", e instanceof Error ? e.message : e) }
  }
  // Reputation and off-site: what my stored checks already show (no new search): duplicate listings, pages that name you without a link, quotes waiting for a customer's OK.
  try {
    const [listings, mentions, quotes] = await Promise.all([cachedCheck<ListingsResult>(userId, "listings", 30 * DAY), latestMentions(userId), listTestimonials(userId, 60)])
    run.notes.push(...reputationNotes({ duplicates: listings?.data.duplicates ?? [], mentions: mentions && Date.now() - new Date(mentions.at).getTime() < 45 * DAY ? mentions.unlinked.length : 0, quotes }))
  } catch (e) { console.error("[week] reputation notes", e instanceof Error ? e.message : e) }
  // Owner numbers (cost per customer, lifetime value, payback) and the next shopping date with its discount ceiling.
  // Said only from numbers the owner gave or real tracked sales; nothing here is estimated, and no nagging when nothing is known.
  try {
    const u = await getUnitEconomics(user)
    if (u.e.cac !== null || u.e.ltv !== null) run.notes.push(u.lines.slice(0, 3).join(" "))
    const pp = await getPromoPlan(userId)
    if (pp.slots.length) run.notes.push(promoLines(pp, 1).join(" "))
  } catch (e) { console.error("[week] economics", e instanceof Error ? e.message : e) }
  // What competitors' own pages changed this week (one plain page read each, queued here, never a live search).
  if (growth) {
    try {
      const seen = await Promise.race([refreshCompetitorOffers(userId), new Promise<null>((r) => setTimeout(() => r(null), 45_000))])
      for (const r of (seen ?? []).slice(0, 2)) { const t = r.changes[0] ?? r.lacking[0]; if (t) run.notes.push(t) }
    } catch (e) { console.error("[week] competitor offers", e instanceof Error ? e.message : e) }
  }
  // Google posts are Pro and up (2026-11-26): only nudge Pro users to connect.
  if (!google && marketing) run.notes.push(`Connect your Google listing and I’ll add ${perWeek.gbpPerWeek} Google ${perWeek.gbpPerWeek === 1 ? "post" : "posts"} every week, so you show up when people nearby search for what you do.`)
  if (!growth) run.notes.push("Want more of each, plus emails to your past customers and lead tracking? That’s the Pro plan.")
  else if (!hasGrowth(user)) run.notes.push("Want me to run your Google and Meta ads too? That’s the Growth plan, in early access.")
  else run.notes.push("Your ads join the week as soon as Google and Meta approve Agent Winnie. I’ll tell you here when they do.")
  const live = run.items.filter((i) => i.status === "published" || i.status === "scheduled").length
  const waiting = run.items.filter((i) => i.status === "ready").length
  const count = (k: WeekKind, one: string, many: string) => { const n = run.items.filter((i) => i.kind === k && i.status !== "failed").length; return n ? `${n} ${n === 1 ? one : many}` : null }
  const parts = [count("blog", "blog post", "blog posts"), count("google", "Google post", "Google posts"), count("social", "social post", "social posts")].filter(Boolean)
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0]
  run.summary = list
    ? `This week you’ll show up with ${list}, each aimed at customers your numbers say you’re missing or at what people care about right now.${live ? ` ${live} ${live === 1 ? "is" : "are"} already live or scheduled.` : ""}${waiting ? ` ${waiting} just ${waiting === 1 ? "needs" : "need"} your OK.` : ""}`
    : "I couldn’t write this week’s pieces this time. Nothing was published. Ask me again in a few minutes."
  run.spoken = list ? `Done. Your marketing for this week is ready.${live ? ` ${live} ${live === 1 ? "is" : "are"} live.` : ""}${waiting ? ` ${waiting} just ${waiting === 1 ? "needs" : "need"} your OK.` : ""}` : "I couldn’t finish this week’s marketing. Nothing was published. Ask me again in a few minutes."
  run.status = "done"
  run.finishedAt = new Date().toISOString()
  for (const st of run.steps) st.done = true
  await save()
}

export async function getWeekRun(userId: string, id: string): Promise<WeekRun | null> {
  const row = await db.mockActivity.findFirst({ where: { id, userId, type: WEEK_RUN }, select: { metadata: true } })
  return (row?.metadata as WeekRun | null) ?? null
}
