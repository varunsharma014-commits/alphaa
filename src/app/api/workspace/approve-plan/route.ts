export const dynamic = "force-dynamic"
export const maxDuration = 120

// Briefing → "Approve this week's plan" (Autopilot off): the owner's one tap approves every item of
// this week's run that waits for an OK, each through the usual path (lib/workspace/schedule.ts):
// social posts keep their planned day, Google updates go out on the next run, pages publish now.
// The work is lib/workspace/approve-item.ts approvePlan, shared with the weekly email's
// "Approve this week's plan" link (/approve → POST /api/agent/approve kind "plan").
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { requireCan } from "@/lib/team/actor"
import { approvePlan } from "@/lib/workspace/approve-item"

const body = z.object({ runId: z.string().min(5).max(40) })

export async function POST(req: Request) {
  { const denied = await requireCan("publish"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  const r = await approvePlan(user, input.runId)
  return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: r.status })
}
