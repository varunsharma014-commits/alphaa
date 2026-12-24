export const dynamic = "force-dynamic"

// The first-run screen's data (lib/first-run.ts): what I started the moment the plan began, step by
// step, and what I made. GET = { active, startedAt, finishedAt, steps[], made[], dismissedAt }
// (poll it while a step is waiting or running). POST { op: "dismiss" } closes the screen for good.
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { answerBusinessType, dismissFirstRun, getFirstRun } from "@/lib/first-run"

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json(await getFirstRun(user.id))
}

const body = z.union([z.object({ op: z.literal("dismiss") }), z.object({ op: z.literal("business_type"), type: z.string().min(3).max(80) })])

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let b: z.infer<typeof body>
  try { b = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  if (b.op === "business_type") {
    if (!(await answerBusinessType(user.id, b.type))) return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 })
    return NextResponse.json(await getFirstRun(user.id))
  }
  await dismissFirstRun(user.id)
  return NextResponse.json(await getFirstRun(user.id))
}
