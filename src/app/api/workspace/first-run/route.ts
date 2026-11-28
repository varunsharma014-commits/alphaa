export const dynamic = "force-dynamic"

// The first-run screen's data (lib/first-run.ts): what I started the moment the plan began, step by
// step, and what I made. GET = { active, startedAt, finishedAt, steps[], made[], dismissedAt }
// (poll it while a step is waiting or running). POST { op: "dismiss" } closes the screen for good.
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { dismissFirstRun, getFirstRun } from "@/lib/first-run"

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json(await getFirstRun(user.id))
}

const body = z.object({ op: z.literal("dismiss") })

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try { body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  await dismissFirstRun(user.id)
  return NextResponse.json(await getFirstRun(user.id))
}
