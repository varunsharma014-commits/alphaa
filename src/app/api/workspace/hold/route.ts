export const dynamic = "force-dynamic"

// "Going out soon": Stop holds a scheduled post (back to a draft, nothing goes out); Undo puts it
// back on the schedule at its time (or in 5 minutes if that time has passed). Social posts use
// the same store as /api/agent/social; Google listing updates are GbpPost rows the gbp-posts cron
// publishes when status = "scheduled". The work is lib/workspace/approve-item.ts holdItem (shared
// with the chat's "hold it" tool).
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { holdEmail } from "@/lib/calendar/move"
import { requireCan } from "@/lib/team/actor"
import { holdItem } from "@/lib/workspace/approve-item"

const body = z.object({ kind: z.enum(["social", "gbp", "site", "email"]), id: z.string().min(5).max(40), op: z.enum(["stop", "undo"]) })

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  const denied = await requireCan(input.op === "stop" ? "review" : "publish")
  if (denied) return denied

  if (input.kind === "email") {
    if (!hasPro(user)) return NextResponse.json({ error: "Email campaigns come with the Pro plan." }, { status: 403 })
    const r = await holdEmail()
    return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: 409 })
  }
  const r = await holdItem(user, input.kind, input.id, input.op)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json(r.scheduledFor !== undefined ? { ok: true, status: r.status, scheduledFor: r.scheduledFor } : { ok: true, status: r.status })
}
