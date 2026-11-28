export const dynamic = "force-dynamic"
export const maxDuration = 30

import { NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { getAgentSettings } from "@/lib/agent/settings"
import { checkScript, scriptState } from "@/lib/connector/script"
import { requireCan } from "@/lib/team/actor"

// The Alphaa script for custom sites (lib/connector/script.ts).
// GET = the one line to paste + whether it has been seen. POST = "Check it's installed".
export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json(scriptState(user.id, await getAgentSettings(user.id)))
}

export async function POST() {
  { const denied = await requireCan("connect"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json(await checkScript(user.id, user.websiteUrl))
}
