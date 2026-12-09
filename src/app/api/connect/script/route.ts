export const dynamic = "force-dynamic"
export const maxDuration = 30

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { getAgentSettings } from "@/lib/agent/settings"
import { checkScript, scriptState } from "@/lib/connector/script"
import { requireCan } from "@/lib/team/actor"
import { latestPayoffs, startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"

// The Agent Winnie script for custom sites (lib/connector/script.ts).
// GET = the one line to paste + whether it has been seen. POST = "Check it's installed"; the
// first time it is found, I check the site and line up the first fix (the site payoff,
// lib/agent/payoff.ts), and `payoff: true` tells the page to show that result.
export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json(scriptState(user.id, await getAgentSettings(user.id)))
}

export async function POST() {
  { const denied = await requireCan("connect"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const r = await checkScript(user.id, user.websiteUrl)
  let payoff = false
  if (r.live && !(await latestPayoffs(user.id, ["site"]).catch(() => [])).length) {
    await startPayoff(user.id, ["site"]).catch(() => null)
    void track(user.id, "connected", { what: ["site"], platform: "script" })
    payoff = true
  }
  return NextResponse.json({ ...r, payoff })
}
