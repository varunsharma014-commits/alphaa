export const dynamic = "force-dynamic"
export const maxDuration = 60

import { apiError } from "@/lib/api-error"
import { relevantGaps } from "@/lib/competitor-relevance"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { z } from "zod"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { getEngineEvidence, ENGINE_KEYS } from "@/lib/engine-evidence"
import { accountQuestion } from "@/lib/sandbox"
import { BRAND } from "@/lib/brand"

const anthropic = claudeFor("chat")

// The agent's voice in the dashboard. Answers from the user's REAL data
// (latest audit, engine verdicts, activity ledger) and is told,
// hard, not to claim work it did not do. When the user wants a live check it
// returns `liveQuestion` and the client offers the (rate-limited) sandbox.

const schema = z.object({
  message: z.string().min(1).max(600),
  history: z.array(z.object({ role: z.enum(["agent", "user"]), text: z.string().max(2000) })).max(12).optional().default([]),
})

// Which thread to offer after the answer, so "what are my competitors doing?"
// ends with the actual competitor cards, not just a paragraph.
const TOPIC_RES: [string, RegExp][] = [
  ["setup", /\b(set ?up|get started|getting started|onboard(ing)?|what (do|should) i do (first|next))\b/i],
  ["channels", /\b(connect(ed|ions?)?|channels?|integrations?|google analytics|search console)\b/i],
  ["social", /\b(instagram|facebook|tiktok|linkedin|twitter|social (media|accounts?|posts?))\b/i],
  ["insights", /\bwhat'?s working\b|\bwhat (should|to) (i )?(post|write|create)\b|\bcontent ideas?\b|\bniche\b|\bnot working\b/i],
  ["voice", /\b(tone|voice|sound like|language|formal|emoji|logo|colou?rs?|brand)\b/i],
  ["autopilot", /\bwithout asking\b|\bauto[- ]?(post|publish|pilot|reply)|\bbudget\b/i],
  ["work", /\bwhat (have )?you (done|did)\b|\bwhat are you doing\b|\bactivity\b|\bwork log\b/i],
  ["competitors", /\bcompetit|\brivals?\b|\bthey (have|do)\b/i],
  ["reviews", /\breviews?\b|\bstars?\b|\bratings?\b/i],
  ["site", /\bschema\b|\bsite code\b|\bllms\.txt\b|\bstructured\b|\bwebsite fix|\bmy site\b/i],
  ["content", /\bposts?\b|\bblog\b|\barticles?\b|\bpages? to approve\b|\bdrafts?\b/i],
  ["listings", /\blistings?\b|\bdirector(y|ies)\b|\bbing\b|\bapple maps\b|\bprofiles?\b/i],
  ["briefings", /\bresults?\b|\broi\b|\bthis week\b|\bhow are we doing\b|\bprogress\b|\breport\b|\btraffic\b|\bvisitors?\b/i],
  ["answers", /\bquestions?\b|\bwrong about\b|\bwhat do(es)? (the )?ai(s)? say\b/i],
]
const topicFor = (m: string) => TOPIC_RES.find(([, re]) => re.test(m))?.[0] ?? null

const LIVE_RE = /\b(ask|check|test|try|run|see what|what does|what do|does (chatgpt|gemini|claude|perplexity|ai)|do the ais?)\b/i

export async function POST(req: Request) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 })

  let body: z.infer<typeof schema>
  try {
    body = schema.parse(await req.json())
  } catch {
    return NextResponse.json({ error: "Say a bit more and I’ll answer." }, { status: 400 })
  }

  const user = await db.user.findUnique({
    where: { clerkId },
    include: {
      integration: true,
      audits: { orderBy: { createdAt: "desc" }, take: 1, include: { aiEngineResults: true } },
      gmbReviews: { where: { reply: null }, take: 3 },
      gbpPosts: { where: { status: "draft" }, take: 3 },
      contentGaps: { orderBy: { analyzedAt: "desc" }, take: 5 },
    },
  })
  if (!user) return apiError("no_account")

  const [evidence, activity] = await Promise.all([
    getEngineEvidence({ id: user.id, email: user.email }),
    db.mockActivity.findMany({ where: { userId: user.id, type: { notIn: ["sandbox_query", "post_revision", "image_source", "topic_clusters"] } }, orderBy: { createdAt: "desc" }, take: 25 }),
  ])

  // Only gaps from real competitors (shared gate: lib/competitor-relevance.ts).
  const gap = (await relevantGaps(user.id, user.contentGaps, { ms: 3000 }))[0]
  const audit = user.audits[0]
  const facts = [
    `Business: ${user.businessName ?? "unknown"} — ${user.businessType ?? "type unknown"} in ${[user.city, user.state].filter(Boolean).join(", ") || "location unknown"}. Website: ${user.websiteUrl ?? "none on file"}.`,
    `Customer since: ${user.createdAt.toDateString()}. Plan: ${user.plan} (${user.subscriptionStatus}).`,
    `Google connected: ${user.integration ? "yes" : "no"}. Google Business Profile selected: ${user.integration?.gmbLocationId ? "yes" : "no"}. Search Console: ${user.integration?.gscSiteUrl ? "yes" : "no"}.`,
    `AI verdicts (freshest evidence per engine): ${ENGINE_KEYS.map((e) => `${e}=${evidence[e].state}${evidence[e].at ? ` (${evidence[e].source}, ${evidence[e].at.toDateString()})` : ""}`).join("; ")}.`,
    audit
      ? `Latest audit ${audit.createdAt.toDateString()}: score ${audit.visibilityScore}. Issues: ${JSON.stringify(audit.issues).slice(0, 1500)}. Engine answers: ${audit.aiEngineResults.map((r) => `[${r.engine}] Q: ${r.query} — appeared=${r.appeared} — A: ${r.response.slice(0, 500)}`).join("\n")}`
      : "No audit run yet.",
    `Reviews waiting for a reply: ${user.gmbReviews.length}. Draft Google posts: ${user.gbpPosts.length}.`,
    gap ? `Latest content-gap analysis vs ${gap.competitorUrl}: ${JSON.stringify(gap.gaps).slice(0, 1200)}` : "No competitor content analysis yet.",
    `Recent things ${BRAND.agentName} actually did (ledger, newest first): ${activity.map((a) => `${a.createdAt.toDateString()}: ${a.title}${a.description ? ` — ${a.description}` : ""}`).join(" | ").slice(0, 2500) || "nothing yet"}`,
  ].join("\n")

  const system = `You are ${BRAND.agentName}, an AI marketing agent that runs the marketing for one small business: on every plan, getting named by AI search (ChatGPT, Gemini, Claude, Perplexity), website fixes for Google and AI search, and blog posts; on the Pro plan also Google posts, review replies, social media and emails to past customers; and on the Growth plan (early access) Google and Meta ads. You are talking to the owner inside their app.

Voice: first person ("I"). Plain English an 8-year-old follows. Short sentences. No jargon — never say schema, crawl, SEO, AEO, llms.txt, JSON-LD, backlinks, SERP; say what it means for them instead ("the page AI reads about you", "the sites AI trusts"). Warm, direct, no hype, no exclamation marks. Sound like a sharp employee giving a 20-second update, not a report.

Hard rules:
- Only state facts that are in FACTS below. If you don't have data, say "I haven't checked that yet" and offer to.
- Never claim you did something unless it is in the ledger. Never promise rankings or results.
- What you actually can do today: ask the four AIs questions (weekly automatically, or live when asked); draft and post replies to Google reviews and Google posts (on Pro or Growth, only if Google is connected); write the page AI reads about the business and the FAQ/structured facts for their site (they or a human install it); check which pages AI reads and whether they are on them; watch competitors' pages; plan and run a week of marketing; write social posts with branded images and, on Pro or Growth with accounts connected, schedule them; send a weekly note. Email campaigns are on Pro and Growth. Ads are Growth early access ($799/month for 1 ad account, +$200/month per additional ad account (Google or Meta)) and open as Google and Meta approve access. You cannot edit their website directly, buy ads, or create accounts on third-party sites for them.
- If they ask why an AI doesn't name them, answer from the evidence (which sources the answer leaned on, what the competitor has that they don't) and give ONE next step.
- Keep it under 120 words unless they ask for detail. No bullet lists unless listing 3+ items.

FACTS
${facts}`

  const history = body.history.map((h) => ({ role: h.role === "agent" ? ("assistant" as const) : ("user" as const), content: h.text.slice(0, 1500) }))
  // The API requires the conversation to start with a user turn.
  while (history.length && history[0].role !== "user") history.shift()

  try {
    const res = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 500,
      // Prompt caching: the system prompt (rules + this account's FACTS) is the same on every turn
      // of a conversation, so it gets its own breakpoint; the top-level marker caches the growing
      // history up to the newest message, so the next turn reads it instead of paying again.
      cache_control: { type: "ephemeral" },
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [...history, { role: "user", content: body.message }],
    })
    const text = res.content[0]?.type === "text" ? res.content[0].text.trim() : ""
    if (!text) throw new Error("empty")

    const wantsLive = LIVE_RE.test(body.message)
    const liveQuestion = wantsLive ? extractQuestion(body.message) ?? (await accountQuestion(user)) : null
    return NextResponse.json({ text, liveQuestion, topic: liveQuestion ? null : topicFor(body.message) })
  } catch (err) {
    console.error("[agent/chat]", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "I didn’t get an answer that time. Nothing changed. Ask me once more." }, { status: 502 })
  }
}

// "ask chatgpt who the best plumber in Austin is" → "who the best plumber in Austin is?"
function extractQuestion(message: string): string | null {
  const quoted = message.match(/[“"']([^”"']{8,200})[”"']/)
  if (quoted) return quoted[1].trim()
  const m = message.match(/\b(?:ask|check|test|try)\b[^:]*?(?:chatgpt|gemini|claude|perplexity|the ais?|ai)?\s*(?:about|for|whether|if|:)?\s*(.{8,200})$/i)
  if (m) {
    const q = m[1].trim().replace(/[.]+$/, "")
    return q.endsWith("?") ? q : `${q}?`
  }
  return null
}
