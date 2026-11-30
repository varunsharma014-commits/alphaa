export const dynamic = "force-dynamic"
export const maxDuration = 60

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { scheduleMade } from "@/lib/workspace/schedule"
import { goLive } from "@/lib/team/review"
import { heldBody, holdForConnection } from "@/lib/needs"
import { track } from "@/lib/track"

const body = z.object({ kind: z.enum(["social", "gbp", "site"]), id: z.string().min(5).max(40), window: z.boolean() })

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  // Teams: a reviewer approves it for a publisher, a creator sends it for review (lib/team/review.ts).
  const held = await goLive(user.id, input.kind, input.id)
  if (held) return held
  const r = await scheduleMade(user.id, input.kind, input.id, input.window)
  // Approved, but the place it goes isn't connected: the OK is kept and it goes out as planned once
  // it is (lib/needs.ts). The answer says what to connect, right where the owner approved it.
  if (!r.ok && r.need) {
    const held = await holdForConnection(user, input.kind, input.id)
    return NextResponse.json({ ...heldBody(held.need), message: held.need?.approved ?? heldBody(null).message })
  }
  if (!r.ok && r.banned) return NextResponse.json({ error: r.error, banned: r.banned, confirmBanned: true }, { status: 409 })
  if (r.ok) void track(user.id, "draft_approved", { kind: input.kind, id: input.id, via: "schedule" })
  return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error, ...(r.quota ? { quota: true, buy: true } : {}) }, { status: r.quota ? 429 : 409 })
}
