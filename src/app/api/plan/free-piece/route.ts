export const dynamic = "force-dynamic"
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { isFreePlan } from "@/lib/billing"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { requireCan } from "@/lib/team/actor"

/** Free plan: choose what this month's one finished piece is, a blog post (default) or a social post. Free accounts only; nothing is made here. */
export async function GET() {
  const { userId } = await auth()
  if (!userId) return apiError("signed_out")
  const user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) return apiError("no_account")
  return NextResponse.json({ choice: (await getAgentSettings(user.id)).freePiece ?? "blog" })
}

export async function POST(req: Request) {
  { const denied = await requireCan("settings"); if (denied) return denied }
  const { userId } = await auth()
  if (!userId) return apiError("signed_out")
  const user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) return apiError("no_account")
  if (!isFreePlan(user)) return NextResponse.json({ error: "This choice is for the free plan. Your plan already includes blog posts and social posts." }, { status: 409 })
  const body = (await req.json().catch(() => ({}))) as { choice?: unknown }
  if (body.choice !== "blog" && body.choice !== "social") return NextResponse.json({ error: "Choose a blog post or a social post." }, { status: 400 })
  await saveAgentSettings(user.id, { freePiece: body.choice })
  return NextResponse.json({ choice: body.choice })
}
