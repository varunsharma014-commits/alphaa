export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasPaidPlan, isComped } from "@/lib/billing"
import { latestNichePosts, nicheEnabled, nicheRunning, startNicheRefresh } from "@/lib/niche-posts"

// Research → Ideas "Trending in your niche": GET = is a look running, when was the last one
// (the page polls this after a refresh, then reloads); POST {op: "refresh"} = look again now, at most
// once a day per brand (paid data on data_usd; the weekly cron does the rest).
const DAY = 86_400_000
const body = z.object({ op: z.literal("refresh") })

async function state(userId: string) {
  const latest = await latestNichePosts(userId).catch(() => null)
  const running = nicheRunning(userId) || latest?.status === "running"
  const readyAt = latest?.status === "ready" ? latest.at : null
  return { running, at: latest?.at ?? null, readyAt, failed: latest?.status === "failed", enabled: nicheEnabled() }
}

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json(await state(user.id))
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPaidPlan(user) && !isComped(user.email)) return NextResponse.json({ error: "This comes with every paid plan." }, { status: 403 })
  try { body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  if (!nicheEnabled()) return NextResponse.json({ error: "Trend research starts soon on your account. Everything else is already running." }, { status: 409 })
  const before = await state(user.id)
  if (before.running) return NextResponse.json({ ...before, message: "I’m already looking. This takes a few minutes." })
  if (before.readyAt && Date.now() - Date.parse(before.readyAt) < DAY) return NextResponse.json({ ...before, message: "These are from today already. I can look again tomorrow." })
  startNicheRefresh(user.id, { minAgeMs: DAY })
  return NextResponse.json({ ...before, running: true, message: "On it. I’m reading today’s trends; this takes a few minutes." })
}
