// Topic threads for the signed-in agent. Each rail item opens a conversation
// in the same chat window instead of a dashboard page. Messages come from real
// rows; when there is nothing yet, the thread says so and the agent starts the
// job itself (the client runs `autorun`) — never a blank page with a button.

import { relevantCompetitors, relevantGaps } from "@/lib/competitor-relevance"
import { db } from "@/lib/db"
import { agent, type Block, type Message, type Task } from "@/lib/agent/types"
import { getAgentSettings } from "@/lib/agent/settings"
import { getRoi, roiLines } from "@/lib/roi"
import { latestQuestionScan } from "@/lib/questions"
import { cachedCheck, type ProfilesResult, type ListingsResult, type BingResult } from "@/lib/checks/run"
import type { SecurityCheck } from "@/lib/checks/security"
import { answersMessages, changeChips, profileMessages, listingsMessages, bingMessages, securityMessages } from "@/lib/agent/check-narration"
import { maxExtraLocations } from "@/lib/agent/settings"
import { imageUrl } from "@/lib/images"
import { trackingMessages } from "@/lib/agent/tracking-narration"
import { brandMessages, voiceMessages, voiceRunMessage } from "@/lib/agent/voice-narration"
import { autopilotMessages } from "@/lib/agent/autopilot"
import { workMessages } from "@/lib/agent/worklog"
import { socialThreadFor } from "@/lib/social/thread"
import { channelsMessages } from "@/lib/agent/channels"
import { adsThreadMessages } from "@/lib/agent/ads-thread"
import { adPlanMessages } from "@/lib/ad-strategy/thread"
import { emailMessages } from "@/lib/email-campaigns/narration"
import { setupMessages } from "@/lib/agent/setup"
import { imagesMessages } from "@/lib/agent/images-panel"
import { hasPro } from "@/lib/billing"
import { insightsMessages, insightsRunMessage } from "@/lib/agent/insights-narration"
import { latestInsights, insightsFresh } from "@/lib/insights"
import { hasPaidPlan, isComped } from "@/lib/billing"
import { saveAgentSettings } from "@/lib/agent/settings"
import { nicheMessages } from "@/lib/agent/niche-narration"
import { nicheView } from "@/lib/niche-posts"

export type Topic = "reviews" | "site" | "listings" | "answers" | "content" | "competitors" | "briefings" | "tracking" | "work" | "voice" | "autopilot" | "insights" | "social" | "channels" | "setup" | "niche" | "ads" | "email" | "adplan"
export const TOPICS: { key: Topic; label: string; blurb: string }[] = [
  { key: "setup", label: "Finish setting up", blurb: "The few things I need from you, one at a time" },
  { key: "channels", label: "Your marketing channels", blurb: "Everything I work on, what’s connected and what to connect next" },
  { key: "social", label: "Social accounts & posts", blurb: "Connect Facebook, Instagram and LinkedIn; see what’s scheduled and what went out" },
  { key: "insights", label: "What’s working", blurb: "What’s working and what isn’t, from your real numbers, and what to create next" },
  { key: "niche", label: "What’s working in your niche", blurb: "The posts and ads getting attention from businesses like yours this week, and your own version in one tap" },
  { key: "work", label: "What I’ve done", blurb: "Every step I took for you, day by day" },
  { key: "voice", label: "Your brand & voice", blurb: "Your logo, colours, language, tone and voice, learned from your own site, with options to pick from" },
  { key: "autopilot", label: "Autopilot", blurb: "Approve once, and I publish the kinds of posts you choose without asking each time" },
  { key: "reviews", label: "Reviews", blurb: "Your Google reviews and my reply drafts" },
  { key: "site", label: "Site Schema & Code", blurb: "What AI can read on your site, and the fixes I wrote" },
  { key: "answers", label: "AI answers", blurb: "Every customer question, asked to all four AIs each week, and what they get wrong about you" },
  { key: "content", label: "Posts & Pages", blurb: "Fresh posts and pages I write for your website, waiting for your OK" },
  { key: "listings", label: "Listings & Profiles", blurb: "Bing, Apple, your social profiles, your details across directories, and your locations" },
  { key: "competitors", label: "Competitors", blurb: "What they have that you don’t, and drafts to close it" },
  { key: "briefings", label: "Monday reports", blurb: "What I did each week, in plain English" },
  { key: "tracking", label: "Lead tracking", blurb: "Google Analytics, the Meta Pixel and the leads your website sends (Pro)" },
  { key: "email", label: "Email your past customers", blurb: "The emails I write to bring people back. Your email platform sends them, only when you say so (Pro)" },
  { key: "adplan", label: "Your ad plan", blurb: "Your two strongest angles, opening lines, video scripts, static ads and budget plan, written from your business and your competitors’ ads (Pro). Running the ads comes with Growth" },
  { key: "ads", label: "Ads", blurb: "Your Google, Facebook and Instagram ads: the campaigns I built, what they cost, the leads they brought and what I tuned (Growth)" },
]
export const isTopic = (t: string): t is Topic => TOPICS.some((x) => x.key === t)

export type Thread = { messages: Message[]; autorun: Task[] }

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}
function ago(d: Date): string {
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000)
  if (days <= 0) return "today"
  if (days === 1) return "yesterday"
  if (days < 7) return `${days} days ago`
  if (days < 14) return "last week"
  return `${Math.floor(days / 7)} weeks ago`
}
const host = (u: string) => u.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]
// Legacy key: the "claude" engine is stored as google_ai in old reports.
const ENGINE_NAME: Record<string, string> = { chatgpt: "ChatGPT", gemini: "Gemini", claude: "Claude", google_ai: "Claude", perplexity: "Perplexity" }

// Shown at the end of the Reviews thread whatever its state.
const askForReviews = (hasReviews: boolean): Message =>
  agent([
    { kind: "text", text: hasReviews ? "Want more of them? Reviews are one of the strongest things AI weighs before naming a business." : "Reviews are one of the strongest things AI weighs before naming a business, so let’s get you some." },
    { kind: "text", text: "I write the request and you send it: as a draft in your own email platform, as a text from your phone, or on a QR card at your counter. Everyone gets the same friendly ask." },
    { kind: "chips", items: [{ label: "Ask customers for reviews", action: { type: "review-ask" }, primary: true }] },
  ], "rv-ask")

export async function buildThread(topic: Topic, userId: string): Promise<Thread> {
  const t = await buildThreadInner(topic, userId)
  if (topic === "reviews") {
    const has = t.messages.some((m) => m.id === "rv-sum")
    t.messages.push(askForReviews(has))
  }
  return t
}

async function buildThreadInner(topic: Topic, userId: string): Promise<Thread> {
  const user = await db.user.findUnique({ where: { id: userId }, include: { integration: true } })
  if (!user) return { messages: [], autorun: [] }
  const biz = user.businessName ?? "your business"
  const site = user.websiteUrl ? host(user.websiteUrl) : null
  const gmbReady = !!(user.integration?.gmbAccountId && user.integration?.gmbLocationId)

  switch (topic) {
    // ── Reviews ────────────────────────────────────────────────────────────
    case "reviews": {
      // Review replies are Pro and up since 2026-11-26 (Starter is AI search only).
      if (!hasPro(user)) {
        return {
          autorun: [],
          messages: [
            agent([
              { kind: "text", text: "Every review answered, in your voice.", big: true },
              { kind: "text", text: "On the Pro plan I read every new Google review, write a reply in your voice and post it when you tap approve. Pro also covers your social media, Google posts and emails to past customers." },
              { kind: "chips", items: [{ label: "See the Pro plan", action: { type: "link", href: "/dashboard/upgrade?plan=pro" }, primary: true }] },
            ], "rv-upgrade"),
          ],
        }
      }
      if (!user.integration) {
        return {
          autorun: [],
          messages: [
            agent([
              { kind: "text", text: "I can’t see your Google reviews yet.", big: true },
              { kind: "text", text: "Connect Google once and I’ll read every new review each day, draft a reply in your voice, and post it when you tap approve." },
              { kind: "chips", items: [{ label: "Connect my Google listing", action: { type: "link", href: "/api/integrations/google/connect?go=1&want=listing" }, primary: true }] },
            ], "rv-connect"),
          ],
        }
      }
      if (!gmbReady) {
        return {
          autorun: [],
          messages: [
            agent([
              { kind: "text", text: "You’re connected to Google. I just need to know which listing is yours.", big: true },
              { kind: "text", text: "Pick it once and I’ll start drafting replies to your reviews." },
              { kind: "chips", items: [{ label: "Pick my listing", action: { type: "link", href: "/dashboard/settings/integrations" }, primary: true }] },
            ], "rv-pick"),
          ],
        }
      }
      const reviews = await db.gmbReview.findMany({ where: { userId }, orderBy: { publishedAt: "desc" }, take: 30 })
      if (reviews.length === 0) {
        return { autorun: [], messages: [agent([{ kind: "text", text: "No Google reviews on your listing yet.", big: true }, { kind: "text", text: "I check every day. The moment one arrives I’ll draft a reply for you here." }], "rv-none")] }
      }
      const waiting = reviews.filter((r) => !r.reply)
      // Google's own average and total for the listing; no rating line when Google gave none.
      const listing = await import("@/lib/proof/measure").then((m) => m.ratingPart(userId, new Date())).catch(() => null)
      const sum = listing?.v.avg != null ? `You have ${listing.v.count.toLocaleString("en-US")} ${listing.v.count === 1 ? "review" : "reviews"} averaging ${listing.v.avg.toFixed(1)}★. ` : ""
      const msgs: Message[] = [
        agent([
          { kind: "text", text: waiting.length ? `${waiting.length} ${waiting.length === 1 ? "review is" : "reviews are"} waiting for a reply.` : "Every review has a reply.", big: true },
          { kind: "text", text: `${sum}${waiting.length ? "I’ll draft each one. You approve, I post." : "I check daily and will draft the next one as soon as it lands."}` },
        ], "rv-sum"),
      ]
      for (const r of waiting.slice(0, 6)) {
        msgs.push(
          agent([
            { kind: "text", text: `${r.authorName} · ${"★".repeat(r.rating)} · ${ago(r.publishedAt)}` },
            ...(r.comment ? [{ kind: "doc", title: `${r.authorName} · Google`, meta: "review", text: r.comment.slice(0, 600) } as Block] : []),
            { kind: "chips", items: [{ label: "Draft my reply", action: { type: "review-draft", reviewId: r.id }, primary: true }, { label: "Skip", action: { type: "dismiss" } }] },
          ], `review-${r.id}`)
        )
      }
      return { autorun: [], messages: msgs }
    }

    // ── Site Schema & Code ────────────────────────────────────────────────
    case "site": {
      if (!site) {
        return { autorun: [], messages: [agent([{ kind: "text", text: "I don’t have your website address yet.", big: true }, { kind: "text", text: "Add it once and I’ll read your site the way ChatGPT, Claude and Perplexity do, then write the fixes." }, { kind: "chips", items: [{ label: "Add my website", action: { type: "link", href: "/dashboard/settings/business" }, primary: true }] }], "st-none")] }
      }
      const s = await getAgentSettings(userId)
      const [sec, bing] = await Promise.all([cachedCheck<SecurityCheck>(userId, "security"), cachedCheck<BingResult>(userId, "bing", 8 * 86_400_000)])
      const autorun: Task[] = ["site-check"]
      if (!sec) autorun.push("security")
      const tail: Message[] = sec ? securityMessages(sec.data, !!s.wp) : [agent([{ kind: "text", text: "Then I’ll run the security checks." }], "security-run")]
      if (s.bingKeyEnc) {
        if (bing) tail.push(...bingMessages(bing.data))
        else { autorun.push("bing"); tail.push(agent([{ kind: "text", text: "Reading your Bing numbers…" }], "bing-run")) }
      } else {
        tail.push(agent([
          { kind: "text", text: "I can watch Bing too. ChatGPT’s search draws partly on Bing. Connect Bing Webmaster Tools and I’ll report your Bing clicks, what people search and any problems Bing has reading your website, and tell Bing about every new page." },
          { kind: "chips", items: [{ label: "Connect Bing", action: { type: "bing-connect" }, primary: true }] },
        ], "bing-offer"))
      }
      return {
        autorun,
        messages: [agent([{ kind: "text", text: `I’m reading ${site} the way ChatGPT, Claude and Perplexity do.`, big: true }, { kind: "steps", items: ["Opening your homepage the way each AI does", "Checking what they can read", "Checking the facts AI needs", "Writing the fixes"], done: 0 }], "st-run"), ...tail],
      }
    }

    // ── Tracking & Ads (tracking: Pro, ads: Growth) ──────────────────────────────────────────
    case "tracking":
      return { autorun: [], messages: await trackingMessages(user) }

    case "work":
      return { autorun: [], messages: await workMessages(user.id) }

    case "voice": {
      const s = await getAgentSettings(user.id)
      if (!(s.voice && s.brand)) return { autorun: ["voice"], messages: [voiceRunMessage()] }
      // "How your images look" (styles, photo library, Canva) sits between the brand and the voice.
      const images = await imagesMessages(user.id, { growth: hasPro(user) }).catch(() => [])
      return { autorun: [], messages: [...brandMessages(s.brand, s.brand.sampleId ? imageUrl(s.brand.sampleId) : null), ...images, ...voiceMessages(s.voice)] }
    }

    case "insights": {
      if (!hasPaidPlan(user) && !isComped(user.email)) {
        return { autorun: [], messages: [agent([
          { kind: "text", text: "Find out where your next customers are coming from.", big: true },
          { kind: "text", text: "Every week I show you what’s bringing you customers, where you can win more, and what to post next. It comes with every paid plan." },
          { kind: "chips", items: [{ label: "See plans", action: { type: "link", href: "/dashboard/upgrade" }, primary: true }] },
        ], "in-upgrade")] }
      }
      await saveAgentSettings(user.id, { insightsSeenAt: new Date().toISOString() })
      const i = await latestInsights(user.id)
      if (!insightsFresh(i)) return { autorun: ["insights"], messages: [insightsRunMessage()] }
      return { autorun: [], messages: [...insightsMessages(i, { google: !!user.integration }), ...nicheMessages(await nicheView(user.id, { kick: true }), { compact: true })] }
    }

    // ── What's working in your niche (lib/niche-posts.ts) ─────────────────
    case "niche": {
      if (!hasPaidPlan(user) && !isComped(user.email)) {
        return { autorun: [], messages: [agent([
          { kind: "text", text: "See what’s working for businesses like yours.", big: true },
          { kind: "text", text: "Every week I find the posts and ads getting the most attention in your niche, tell you why they work, and write your own version in one tap. It comes with every paid plan." },
          { kind: "chips", items: [{ label: "See plans", action: { type: "link", href: "/dashboard/upgrade" }, primary: true }] },
        ], "ni-upgrade")] }
      }
      return { autorun: [], messages: nicheMessages(await nicheView(user.id, { kick: true })) }
    }

    case "channels":
      return { autorun: [], messages: await channelsMessages(user) }

    case "setup":
      return { autorun: [], messages: await setupMessages(user) }

    case "social":
      return { autorun: [], messages: await socialThreadFor(user) }

    case "email":
      return { autorun: [], messages: await emailMessages(user) }

    case "adplan":
      return { autorun: [], messages: await adPlanMessages(user) }

    case "ads":
      // Only the platform(s) the owner chose on the Ads page; none chosen = that question first.
      return { autorun: [], messages: await adsThreadMessages(user) }

    case "autopilot":
      return { autorun: [], messages: await autopilotMessages(user) }

    // ── Maps & Listings ───────────────────────────────────────────────────
    case "listings": {
      const s = await getAgentSettings(userId)
      const when = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric" }) : "")
      return {
        
        messages: [
          agent([
            { kind: "text", text: "Where AI checks your details, and whether they match.", big: true },
            { kind: "text", text: "First, two free listings most businesses skip." },
            { kind: "text", text: "ChatGPT’s search draws partly on Bing, and Siri, Apple Maps and Spotlight read Apple Business Connect. Neither costs anything, and each takes about ten minutes. These need you, because both ask the owner to verify. Here’s exactly what to do." },
          ], "ls-intro"),
          agent([
            { kind: "text", text: s.bingPlacesDone ? `Bing Places: done on ${when(s.bingPlacesDone)}. ✓` : "1. Bing Places" },
            ...(s.bingPlacesDone ? [] : [
              { kind: "receipt", title: "Bing Places for Business", sub: "about 10 minutes", items: ["Go to bingplaces.com and sign in (a Microsoft, Google or Facebook account works).", "Choose “Import from Google Business Profile”. Your name, address, hours and photos copy across.", "Confirm the details and verify. Bing may verify an imported listing straight away; otherwise it asks for a phone, email or postcard check."] } as Block,
              { kind: "chips", items: [{ label: "Open Bing Places", action: { type: "link", href: "https://www.bingplaces.com" } }, { label: "I’ve done it", action: { type: "setting", key: "bingPlacesDone", value: true, done: "Noted. I’ll check Bing is showing your details in my next check." }, primary: true }] } as Block,
            ]),
          ], "ls-bing"),
          agent([
            { kind: "text", text: s.appleConnectDone ? `Apple Business Connect: done on ${when(s.appleConnectDone)}. ✓` : "2. Apple Business Connect" },
            ...(s.appleConnectDone ? [] : [
              { kind: "receipt", title: "Apple Business Connect", sub: "about 10 minutes, plus verification", items: ["Go to businessconnect.apple.com and sign in with an Apple Account.", "Search for your business and claim it, or add it if it isn’t on Apple Maps yet.", "Verify you’re the owner. Apple offers a phone call to your business number or a document check.", "Add your hours, photos, website and a short description. That’s what Siri reads out."] } as Block,
              { kind: "chips", items: [{ label: "Open Apple Business Connect", action: { type: "link", href: "https://businessconnect.apple.com" } }, { label: "I’ve done it", action: { type: "setting", key: "appleConnectDone", value: true, done: "Noted. That covers Siri and Apple Maps." }, primary: true }] } as Block,
            ]),
          ], "ls-apple"),
          ...(await listingsTail(userId, user.plan, s)),
        ],
        autorun: await listingsAutorun(userId),
      }
    }

    // ── AI Answers ────────────────────────────────────────────────────────
    case "answers": {
      const latest = await latestQuestionScan(userId)
      const started = await db.mockActivity.findFirst({ where: { userId, type: "question_scan_started", createdAt: { gte: new Date(Date.now() - 20 * 60_000) } }, orderBy: { createdAt: "desc" } })
      if (started && (!latest || latest.at < started.createdAt)) {
        const mins = Math.max(1, Math.round((Date.now() - started.createdAt.getTime()) / 60_000))
        return { autorun: [], messages: [
          agent([
            { kind: "text", text: "I’m asking all four AIs your questions right now.", big: true },
            { kind: "steps", items: ["Asking ChatGPT, Gemini, Claude and Perplexity each question", "Noting who they name today", "Checking what they say about you is true"], done: mins >= 3 ? 1 : 0 },
            { kind: "text", text: `Started ${mins} minute${mins === 1 ? "" : "s"} ago. It’s usually done in about five. Come back in a few minutes, or ask me anything meanwhile.` },
          ], "ans-running"),
          ...(latest ? answersMessages(latest.scan, latest.at) : []),
        ] }
      }
      if (!latest) {
        return { autorun: [], messages: [agent([
          { kind: "text", text: "I haven’t asked your customer questions yet.", big: true },
          { kind: "text", text: "I’ll write the questions your customers really ask, put each one to ChatGPT, Gemini, Claude and Perplexity every week, and check what they say about you: wrong hours, wrong phone, “closed”. The first run takes a few minutes." },
          { kind: "chips", items: [{ label: "Ask them now", action: { type: "questions-run" }, primary: true }, { label: "See the questions first", action: { type: "questions-edit" } }] },
        ], "ans-none")] }
      }
      return { autorun: [], messages: answersMessages(latest.scan, latest.at) }
    }

    // ── Posts & Pages ─────────────────────────────────────────────────────
    case "content": {
      const s = await getAgentSettings(userId)
      // Posts publish through any connection (WordPress plugin or the Webflow/Shopify/Wix apps).
      const wp = !!s.wp || !!s.site
      const drafts = await db.mockActivity.findMany({ where: { userId, type: "post_draft" }, orderBy: { createdAt: "desc" }, take: 12 })
      const ready = drafts.filter((d) => (d.metadata as { status?: string } | null)?.status === "ready").slice(0, 4)
      const published = drafts.filter((d) => (d.metadata as { status?: string } | null)?.status === "published")
      const perMonth = /pro|full|growth/i.test(user.plan) ? 4 : 2
      const voiceMsg: Message | null = user.voiceDescription?.trim()
        ? agent([
            { kind: "receipt", title: "How I write for you", sub: "learned from your website", items: user.voiceDescription.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 5) },
            { kind: "chips", items: [{ label: "Change it", action: { type: "link", href: "/dashboard/settings/business" } }] },
          ], "ct-voice")
        : null
      const msgs: Message[] = [agent([
        { kind: "text", text: ready.length ? `${ready.length} ${ready.length === 1 ? "post is" : "posts are"} ready for your OK.` : "You’re caught up on posts. I’m writing the next one.", big: true },
        { kind: "text", text: `I write ${perMonth} posts a month, each answering a question the AIs didn’t name you for${published.length ? `. ${published.length} published so far` : ""}.${wp ? " Approve one and it goes live on your site." : ""}` },
      ], "ct-sum")]
      if (voiceMsg) msgs.push(voiceMsg)
      for (const d of ready) {
        const m = d.metadata as { title?: string; markdown?: string; topic?: string; imageId?: string | null }
        const docId = `post-${d.id}`
        msgs.push(agent([
          { kind: "doc", title: m.title ?? "New post", meta: `draft · answers “${(m.topic ?? "").slice(0, 70)}”`, text: m.markdown, docId, editable: true, markdown: true, image: m.imageId ? imageUrl(m.imageId) : undefined, draftId: d.id },
          { kind: "chips", items: [...changeChips("post", wp, { title: m.title, text: m.markdown, docId, draftId: d.id }), { label: "Skip", action: { type: "dismiss" } }] },
        ], `ct-${d.id}`))
      }
      const autoDone = drafts.filter((d) => { const m = d.metadata as { status?: string; auto?: boolean }; return m?.auto && m.status === "published" }).slice(0, 3)
      // Repurpose (lib/repurpose.ts): a live post → social, LinkedIn, Google, email and video drafts (Pro and up).
      const pro = hasPro(user)
      const reuse = (id: string, m: { repurposed?: unknown }) => (pro ? [{ label: m.repurposed ? "See repurposed drafts" : "Repurpose it", action: { type: "agent-op", endpoint: "repurpose", body: { draftId: id } } } as const] : [])
      for (const d of autoDone) {
        const m = d.metadata as { title?: string; url?: string; changeId?: string; repurposed?: unknown }
        msgs.push(agent([
          { kind: "text", text: `I published “${m.title}” on my own, as you asked.` },
          { kind: "chips", items: [...(m.url ? [{ label: "Open it", action: { type: "link", href: m.url } } as const] : []), ...reuse(d.id, m), ...(m.changeId ? [{ label: "Undo", action: { type: "wp-undo", changeId: m.changeId } } as const] : [])] },
        ], `ct-auto-${d.id}`))
      }
      const liveOnes = published.filter((d) => !autoDone.includes(d)).slice(0, 3)
      if (pro && liveOnes.length) {
        msgs.push(agent([
          { kind: "text", text: `Live on your site: ${liveOnes.map((d) => `“${(d.metadata as { title?: string }).title ?? "a post"}”`).join(", ")}. One tap turns a post into a social post, a LinkedIn post, a Google post, an email and a video script, each waiting for your OK.` },
          { kind: "chips", items: liveOnes.flatMap((d) => { const m = d.metadata as { title?: string; url?: string; repurposed?: unknown }; const short = (m.title ?? "post").slice(0, 32); return [{ label: `${m.repurposed ? "Drafts from" : "Repurpose"} “${short}${(m.title ?? "").length > 32 ? "…" : ""}”`, action: { type: "agent-op", endpoint: "repurpose", body: { draftId: d.id } } } as const] }) },
        ], "ct-live"))
      }
      msgs.push(agent([{ kind: "chips", items: [{ label: "Write a post now", action: { type: "draft", topic: "auto", mode: "post" }, primary: !ready.length }] }], "ct-more"))
      if (/pro|full|growth/i.test(user.plan)) {
        msgs.push(agent([
          { kind: "text", text: s.autoPublishPosts ? "Autopilot is on for website posts: posts with no missing facts go live without asking, and you can undo any of them." : "With Autopilot on for website posts, I publish the ones with no missing facts without asking. Each one has an Undo." },
          { kind: "chips", items: [s.autoPublishPosts
            ? { label: "Turn Autopilot off for posts", action: { type: "setting", key: "autoPublishPosts", value: false, done: "Autopilot is off for website posts. I’ll ask before each post goes live." } }
            : { label: "Turn Autopilot on for posts", action: { type: "setting", key: "autoPublishPosts", value: true, done: "Autopilot is on for website posts. Posts with no missing facts go live on their own. You’ll see each one here with an Undo." }, primary: true }] },
        ], "ct-auto"))
      }
      for (const l of s.locations ?? []) {
        msgs.push(agent([
          { kind: "text", text: `Your ${l.city} location needs its own page so AI knows you’re there.` },
          { kind: "chips", items: [{ label: `Write the ${l.city} page`, action: { type: "draft", topic: `${l.city} location page`, mode: "location", locationId: l.id } }] },
        ], `ct-loc-${l.id}`))
      }
      return { autorun: [], messages: msgs }
    }

    // ── Competitors ───────────────────────────────────────────────────────
    case "competitors": {
      // Only real competitors and their gaps (shared gate: lib/competitor-relevance.ts).
      const [allComps, gapRows] = await Promise.all([
        db.competitor.findMany({ where: { userId }, orderBy: { analyzedAt: "desc" }, take: 30 }),
        db.contentGap.findMany({ where: { userId }, orderBy: { analyzedAt: "desc" }, take: 5 }),
      ])
      const comps = (await relevantCompetitors(userId, allComps)).slice(0, 6)
      const gapRow = (await relevantGaps(userId, gapRows))[0] ?? null
      if (comps.length === 0) {
        return { autorun: [], messages: [agent([{ kind: "text", text: "I haven’t found your competitors yet.", big: true }, { kind: "text", text: "I pick them up from the businesses the AIs name today. Ask the AIs once and I’ll start watching the top ones." }, { kind: "chips", items: [{ label: "Ask the AIs now", action: { type: "link", href: "/dashboard" }, primary: true }] }], "cp-none")] }
      }
      const msgs: Message[] = [agent([{ kind: "text", text: `I’m watching ${comps.length} ${comps.length === 1 ? "competitor" : "competitors"} and re-reading their sites every week.`, big: true }, { kind: "text", text: "Here’s what’s working for them, and the gaps I can close for you." }], "cp-sum")]
      for (const c of comps.slice(0, 3)) {
        const d = isRecord(c.crawlData) ? c.crawlData : {}
        const strengths = (Array.isArray(d.strengths) ? d.strengths : []).filter((s): s is string => typeof s === "string").slice(0, 3)
        const name = c.name || host(c.url)
        if (!strengths.length) continue
        msgs.push(agent([{ kind: "text", text: `What’s working for ${name}:` }, { kind: "receipt", title: name, sub: host(c.url), items: strengths }], `cp-${c.id}`))
      }
      const gaps = Array.isArray(gapRow?.gaps) ? (gapRow!.gaps as { topic?: string; priority?: string; suggestedTitle?: string }[]) : []
      const rival = gapRow ? host(gapRow.competitorUrl) : ""
      for (const g of gaps.filter((g) => g.topic).sort((a, b) => (a.priority === "high" ? -1 : 0) - (b.priority === "high" ? -1 : 0)).slice(0, 3)) {
        msgs.push(
          agent([
            { kind: "text", text: `${rival} answers “${g.topic}”. You don’t yet, so when AI gets asked, they’re the answer. I can write yours.` },
            { kind: "chips", items: [{ label: "Draft it for me", action: { type: "draft", topic: g.suggestedTitle || g.topic!, competitor: rival }, primary: true }, { label: "Skip", action: { type: "dismiss" } }] },
          ], `gap-${g.topic}`)
        )
      }
      return { autorun: [], messages: msgs }
    }

    // ── Weekly Briefings ──────────────────────────────────────────────────
    case "briefings": {
      const [reports, roi] = await Promise.all([
        db.weeklyReport.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6 }),
        getRoi(userId).catch(() => null),
      ])
      const results = roi ? roiLines(roi) : []
      const resultsMsg: Message = results.length
        ? agent([{ kind: "divider", text: "Your results" }, { kind: "text", text: results[0], big: true }, ...results.slice(1).map((t) => ({ kind: "text", text: t }) as Block)], "br-roi")
        : agent([
            { kind: "text", text: "I can’t see your results yet.", big: true },
            { kind: "text", text: "Connect Google and I’ll show the calls and direction requests your listing gets. Connect your website and I’ll count every visitor ChatGPT, Perplexity, Claude or Gemini sends you." },
            { kind: "chips", items: [
              ...(user.integration ? [] : [{ label: "Connect Google", action: { type: "link", href: "/api/integrations/google/connect?go=1" }, primary: true } as const]),
              { label: "Connect my website", action: { type: "wp-connect" } },
            ] },
          ], "br-roi")
      if (reports.length === 0) {
        return { autorun: [], messages: [resultsMsg, agent([{ kind: "text", text: "Your first Monday report arrives on Monday.", big: true }, { kind: "text", text: "Each week I’ll tell you what I did, what moved, and what needs your OK, here and by email." }], "br-none")] }
      }
      const msgs: Message[] = [resultsMsg]
      for (const r of reports) {
        const week = r.createdAt.toLocaleDateString("en-US", { month: "long", day: "numeric" })
        const delta = isRecord(r.visibilityDelta) ? (r.visibilityDelta as Record<string, number>) : {}
        const up = Object.entries(delta).filter(([, v]) => typeof v === "number" && v > 0).map(([k]) => ENGINE_NAME[k] ?? k)
        const down = Object.entries(delta).filter(([, v]) => typeof v === "number" && v < 0).map(([k]) => ENGINE_NAME[k] ?? k)
        const lines: string[] = []
        if (up.length) lines.push(`${up.join(" and ")} started naming you.`)
        if (down.length) lines.push(`${down.join(" and ")} didn’t name you this week. Answers move. I’m refreshing the page it used to quote.`)
        if (!up.length && !down.length) lines.push("No change in which AIs name you.")
        if (r.postsPublished > 0) lines.push(`I published ${r.postsPublished} ${r.postsPublished === 1 ? "update" : "updates"} to your Google listing.`)
        if (r.reviewsNew > 0) lines.push(`You got ${r.reviewsNew} new ${r.reviewsNew === 1 ? "review" : "reviews"}.`)
        const movers = (Array.isArray(r.keywordMovers) ? r.keywordMovers : []) as { query?: string; positionBefore?: number; positionAfter?: number }[]
        const real = movers.filter((m) => m.query && typeof m.positionAfter === "number" && m.positionAfter > 0 && m.positionBefore !== m.positionAfter).slice(0, 2)
        for (const m of real) lines.push(`On Google, “${m.query}” moved from #${Math.round(m.positionBefore ?? 0)} to #${Math.round(m.positionAfter!)}.`)
        msgs.push(agent([{ kind: "divider", text: `Week of ${week}` }, { kind: "text", text: lines[0], big: true }, ...lines.slice(1).map((t) => ({ kind: "text", text: t }) as Block), ...(r.emailSent ? [{ kind: "text", text: "Also sent to your inbox." } as Block] : [])], `br-${r.id}`))
      }
      return { autorun: [], messages: msgs }
    }
  }
}


async function listingsAutorun(userId: string): Promise<Task[]> {
  const [p, l] = await Promise.all([cachedCheck(userId, "profiles", 7 * 86_400_000), cachedCheck(userId, "listings", 7 * 86_400_000)])
  return [...(p ? [] : ["profiles" as Task]), ...(l ? [] : ["listings" as Task])]
}

async function listingsTail(userId: string, plan: string, s: Awaited<ReturnType<typeof getAgentSettings>>): Promise<Message[]> {
  const [p, l] = await Promise.all([cachedCheck<ProfilesResult>(userId, "profiles", 7 * 86_400_000), cachedCheck<ListingsResult>(userId, "listings", 7 * 86_400_000)])
  const out: Message[] = []
  out.push(...(p ? profileMessages(p.data) : [agent([{ kind: "text", text: "Checking your social and review profiles…" }], "profiles-run")]))
  out.push(...(l ? listingsMessages(l.data) : [agent([{ kind: "text", text: "Checking your details on the directories AI reads…" }], "listings-run")]))
  const extra = maxExtraLocations(plan)
  const locs = s.locations ?? []
  const shopify = s.site?.platform === "shopify"
  out.push(agent([
    // No Pro upsell for Shopify merchants: /pricing sells through Stripe (App Store rule 1.2.1).
    { kind: "text", text: locs.length ? `Your other locations: ${locs.map((x) => `${x.name} (${x.city})`).join(", ")}.` : extra ? "Got more than one location? Add each one. I’ll write its page, add its details for AI to read, and track questions for its city." : shopify ? "I cover your main location." : "More locations come with the Pro plan (up to 3)." },
    { kind: "chips", items: extra > locs.length ? [{ label: "Add a location", action: { type: "location-add" } }] : locs.length || shopify ? [] : [{ label: "See the Pro plan", action: { type: "link", href: "/dashboard/upgrade?plan=pro" } }] },
  ], "ls-locs"))
  return out
}
