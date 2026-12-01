export const dynamic = "force-dynamic"
export const maxDuration = 120

// "I noticed…" (lib/learning): the style rules distilled from the owner's own edits and feedback.
// A new rule is a suggestion only; writers follow it after Keep (learnedText).
// GET = the rules + whether the Briefing card should show (new rules the owner hasn't decided on
// or seen). POST keep | off (Keep / Don't do that), seen (the Briefing card was shown), run
// (distil now; a forced run at most once a day).
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { requireCan } from "@/lib/team/actor"
import { decideLearnedRule, getLog, learnedRules, markNoticedSeen } from "@/lib/learning/store"
import { distillRules } from "@/lib/learning/distill"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import type { LearnedRule } from "@/lib/learning/rules"

const view = (rules: LearnedRule[]) => rules.map((r) => ({ id: r.id, rule: r.rule, noticed: r.noticed, status: r.status, count: r.evidence.length, at: r.at }))

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const [rules, log] = await Promise.all([learnedRules(user.id), getLog(user.id)])
  const fresh = rules.filter((r) => r.status === "new")
  // The Briefing shows the card once per batch of new rules.
  const seen = log.noticedSeenAt
  const card = fresh.length > 0 && (!seen || fresh.some((r) => r.at > seen))
  return NextResponse.json({ rules: view(rules), card, edits: log.edits.length, lastRun: log.rulesAt ?? null })
}

const body = z.discriminatedUnion("op", [
  z.object({ op: z.enum(["keep", "off"]), id: z.string().min(2).max(40) }),
  z.object({ op: z.literal("seen") }),
  z.object({ op: z.literal("run") }),
])

export async function POST(req: Request) {
  { const denied = await requireCan("settings"); if (denied) return denied }
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return apiError("bad_request") }
  if (input.op === "seen") { await markNoticedSeen(user.id); return NextResponse.json({ ok: true }) }
  if (input.op === "run") {
    const log = await getLog(user.id)
    if (log.rulesAt && Date.now() - Date.parse(log.rulesAt) < 20 * 3_600_000) return NextResponse.json({ rules: view(await learnedRules(user.id)), said: "I looked at your edits today already. I’ll look again tomorrow." })
    try {
      const r = await distillRules(user.id, { force: true })
      const said = r.skipped === "no_voice" ? "I need to learn how you sound first. Open “How I sound” once and I’ll start." : r.added.length ? `I noticed ${r.added.length} ${r.added.length === 1 ? "thing" : "things"} in your edits.` : "Nothing repeats yet. I need the same kind of change in at least 2 drafts before I suggest a rule."
      return NextResponse.json({ rules: view(r.rules), said })
    } catch (err) {
      if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
      return NextResponse.json({ error: "I couldn’t look at your edits just now. Try again in a minute." }, { status: 502 })
    }
  }
  const rules = await decideLearnedRule(user.id, input.id, input.op === "keep")
  return NextResponse.json({ rules: view(rules), said: input.op === "keep" ? "Kept. I’ll write this way from now on." : "Got it. I won’t do that." })
}
