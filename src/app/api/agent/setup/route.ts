export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { setupMessages, setupOp, setupOverview } from "@/lib/agent/setup"
import { SETUP_STEP_KEYS } from "@/lib/agent/setup-order"
import { isPayoffKey, latestPayoffs, payoffMessage, startPayoff, PAYOFF_KEYS } from "@/lib/agent/payoff"
import { requireCan } from "@/lib/team/actor"

// Guided setup. GET redraws the card and returns everything a first-run surface needs:
//   messages  the setup card (chat blocks)
//   progress  { done, total, complete, next: { key, name, why, payoff, optional, n, chip } }
//   steps     every step in order, each with its promise (`payoff`) and status
//   payoffs   what each connection already paid off: { key, status: running|done|failed, title, lines, items, act }
// GET ?payoff=google,gsc narrows to those results (poll it while one is "running") and adds
// `payoffMessages` (the same results as chat blocks).
// POST skips a step, confirms voice/brand/autopilot, closes the card, or runs a payoff again.
const body = z.object({
  op: z.enum(["skip", "done", "reset", "dismiss", "payoff"]),
  step: z.enum(SETUP_STEP_KEYS as [string, ...string[]]).optional(),
  payoff: z.enum(PAYOFF_KEYS as [string, ...string[]]).optional(),
})

export async function GET(req: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const want = (new URL(req.url).searchParams.get("payoff") ?? "").split(",").filter(isPayoffKey)
  if (want.length) {
    const payoffs = await latestPayoffs(user.id, want)
    return NextResponse.json({ payoffs, payoffMessages: payoffs.map(payoffMessage), running: payoffs.some((p) => p.status === "running") })
  }
  const [messages, overview] = await Promise.all([setupMessages(user), setupOverview(user)])
  return NextResponse.json({ messages, ...overview })
}

export async function POST(req: Request) {
  { const denied = await requireCan("settings"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const parsed = body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 })
  if (parsed.data.op === "payoff") {
    if (!isPayoffKey(parsed.data.payoff)) return NextResponse.json({ error: "Bad request" }, { status: 400 })
    await startPayoff(user.id, [parsed.data.payoff])
    return NextResponse.json({ messages: await setupMessages(user), payoffs: await latestPayoffs(user.id, [parsed.data.payoff]) })
  }
  return NextResponse.json({ messages: await setupOp(user, parsed.data) })
}
