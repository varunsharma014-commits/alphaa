export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { undoChange } from "@/lib/connector/publish"
import { currentUser } from "@/lib/connector/user"
import { requireCan } from "@/lib/team/actor"

const body = z.object({ changeId: z.string().min(3).max(200) })

export async function POST(req: Request) {
  { const denied = await requireCan("publish"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try {
    input = body.parse(await req.json())
  } catch {
    return apiError("bad_request")
  }
  try {
    await undoChange(user.id, input.changeId)
  } catch (err) {
    return NextResponse.json({ error: `Couldn’t undo it: ${err instanceof Error ? err.message : err}` }, { status: 502 })
  }
  return NextResponse.json({ ok: true })
}
