export const dynamic = "force-dynamic"
export const maxDuration = 300

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { currentUser } from "@/lib/connector/user"
import { getActor } from "@/lib/team/actor"
import { hasGrowth, hasPaidPlan, hasPro, isComped } from "@/lib/billing"
import { getAgentSettings } from "@/lib/agent/settings"
import { consentCurrent } from "@/lib/auto-approve-text"
import { normalizeGuardrails } from "@/lib/guardrails"
import { calendarTz } from "@/lib/calendar/tz"
import { listAccounts } from "@/lib/social/store"
import { PLATFORM_NAME as SOCIAL_NAME } from "@/lib/social/types"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { aiBlocked, tallyUsage } from "@/lib/usage"
import { BRAND } from "@/lib/brand"
import { agent, mid, user as userMsg, type Block, type Message } from "@/lib/agent/types"
import { runChat, type ChatEvent } from "@/lib/chat/agent"
import { realDeps } from "@/lib/chat/deps"
import { sonnetTurn } from "@/lib/chat/model"
import { buildSystem } from "@/lib/chat/prompt"
import { toolsFor } from "@/lib/chat/tools"
import { loadThread, memoryOf, memoryText, plainText, saveTurn } from "@/lib/chat/memory"
import type { ChatCtx } from "@/lib/chat/exec"

// The chat that acts (owner decision 2026-11-30). One owner message runs a tool loop on Claude
// Sonnet 5.5 (lib/chat/agent.ts): the tools are the same server functions the page buttons call,
// run as the signed-in person on the open brand, with the same plan, quota, role and consent
// checks (lib/chat/tools.ts gate, lib/chat/deps.ts). Nothing is published from free text: a
// "post it" becomes a confirm chip (lib/chat/confirm.ts → POST /api/agent/chat/confirm).
//
// POST answers as newline-delimited JSON events (lib/chat/agent.ts ChatEvent): words as they
// stream, a status line while a tool works, the blocks a tool returns, then done.
// GET returns this person's saved thread on this brand (last 30 days) and what I remember.

const body = z.object({ message: z.string().min(1).max(2000), page: z.string().max(200).optional() })

// Rate limits per brand + person, in memory (the AI cost ceiling in lib/usage.ts is the hard stop).
const PER_MIN = 12
const PER_DAY = 200
const hits = new Map<string, number[]>()
function limited(key: string): string | null {
  const now = Date.now()
  const list = (hits.get(key) ?? []).filter((t) => now - t < 86_400_000)
  if (list.length >= PER_DAY) return "That’s a lot of questions for one day. I’m still working in the background. Ask me again tomorrow."
  if (list.filter((t) => now - t < 60_000).length >= PER_MIN) return "Give me a moment to catch up, then ask again."
  list.push(now)
  hits.set(key, list)
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 86_400_000)) hits.delete(k)
  return null
}
// One reply at a time per person: a second message waits for the first (no double writes).
const running = new Set<string>()

/** Long replies come as one text with blank lines: one text block per paragraph, like the rest of the feed. */
function paragraphs(blocks: Block[]): Block[] {
  return blocks.flatMap((b): Block[] => (b.kind === "text" ? b.text.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean).map((text) => ({ kind: "text" as const, text })) : [b]))
}

export async function GET() {
  const user = await currentUser()
  const actor = await getActor()
  if (!user || !actor) return apiError("signed_out")
  const [thread, s] = await Promise.all([loadThread(user.id, actor.clerkId), getAgentSettings(user.id)])
  const m = memoryOf(s)
  return NextResponse.json({
    messages: thread.map((t) => ({ id: t.id, role: t.role, blocks: t.blocks }) satisfies Message),
    memory: { facts: m.facts.map((f) => ({ id: f.id, text: f.text })), notes: m.notes.map((n) => ({ id: n.id, text: n.text })) },
  })
}

export async function POST(req: Request) {
  const user = await currentUser()
  const actor = await getActor()
  if (!user || !actor) return apiError("signed_out")

  let input: z.infer<typeof body>
  try {
    input = body.parse(await req.json())
  } catch {
    return NextResponse.json({ error: "Say a bit more and I’ll answer." }, { status: 400 })
  }
  const who = `${user.id}:${actor.clerkId}`
  const slow = limited(who)
  if (slow) return NextResponse.json({ error: slow }, { status: 429 })
  // Over this brand's AI ceiling: the same sentence (and "Buy more") every other AI action gives.
  const over = aiBlocked()
  if (over) return NextResponse.json(...quotaBody(over))
  if (running.has(who)) return NextResponse.json({ error: "I’m still on your last message. One moment." }, { status: 409 })
  running.add(who)

  try {
    const [s, integ, accounts, thread] = await Promise.all([
      getAgentSettings(user.id),
      db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gmbAccountId: true, gscSiteUrl: true } }),
      hasPro(user) ? listAccounts(user.id).catch(() => []) : [],
      loadThread(user.id, actor.clerkId, 12),
    ])
    const emailReady = hasPro(user) ? !!(await import("@/lib/email-integrations/client").then((m) => m.readyPlatform(user.id)).catch(() => null)) : false
    const tz = calendarTz(user, s.calendar).tz
    const plan = { paid: hasPaidPlan(user) || isComped(user.email), pro: hasPro(user), growth: hasGrowth(user) }
    const ctx: ChatCtx = { userId: user.id, person: actor.clerkId, role: actor.role, plan, tz, said: input.message }
    const system = buildSystem(BRAND.agentName, {
      businessName: user.businessName, businessType: user.businessType, city: user.city, state: user.state, websiteUrl: user.websiteUrl, about: user.voiceDescription,
      plan: user.plan, flags: plan, role: actor.role, personName: actor.name?.trim() || (actor.role === "owner" ? user.fullName?.trim() || null : actor.email ?? null),
      // To the hour, so this block stays the same (and cached) across a conversation.
      now: new Date().toLocaleString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", timeZone: tz }),
      tz,
      connected: {
        google: !!(integ?.gmbAccountId && integ.gmbLocationId), search: !!integ?.gscSiteUrl, site: !!(s.wp || s.site?.platform),
        social: [...new Set(accounts.filter((a) => a.status === "active").map((a) => SOCIAL_NAME[a.platform] ?? a.platform))], email: emailReady,
      },
      autopilot: !!(s.autoApprove && consentCurrent(s)),
      waiting: null,
      bannedWords: normalizeGuardrails(s.guardrails).banned,
      memory: memoryText(memoryOf(s)),
      page: input.page && /^\/dashboard[\w/-]*$/.test(input.page) ? input.page : null,
    })
    const history = thread.map((m) => ({ role: m.role === "agent" ? ("assistant" as const) : ("user" as const), text: plainText(m) }))
    const deps = realDeps(user)
    const enc = new TextEncoder()

    const stream = new ReadableStream<Uint8Array>({
      // Started synchronously, so the request's usage + actor context (AsyncLocalStorage) carries into the loop.
      start(controller) {
        let closed = false
        const send = (e: ChatEvent) => {
          if (closed) return
          try { controller.enqueue(enc.encode(`${JSON.stringify(e)}\n`)) } catch { closed = true }
        }
        void (async () => {
          try {
            const run = await runChat({ ctx, deps, turn: sonnetTurn, system, tools: toolsFor({ role: actor.role, plan }), history, message: input.message, emit: send })
            tallyUsage(user.id, "chat_message")
            await saveTurn(user.id, actor.clerkId, [userMsg(input.message), agent(paragraphs(run.blocks), mid("c"))])
          } catch (err) {
            if (isQuotaError(err)) send({ t: "error", error: err.message, quota: true })
            else {
              console.error("[agent/chat]", err instanceof Error ? err.message : err)
              send({ t: "error", error: "I didn’t get an answer that time. Nothing changed. Ask me once more." })
            }
          } finally {
            running.delete(who)
            closed = true
            try { controller.close() } catch { /* the reader went away */ }
          }
        })()
      },
    })
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } })
  } catch (err) {
    running.delete(who)
    console.error("[agent/chat]", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "I didn’t get an answer that time. Nothing changed. Ask me once more." }, { status: 502 })
  }
}
