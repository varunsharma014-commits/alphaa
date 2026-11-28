export const dynamic = "force-dynamic"
export const maxDuration = 60

import { NextResponse } from "next/server"
import { authorized } from "@/lib/cron/users"
import { tickFirstRuns } from "@/lib/first-run"

// Every 10 minutes (and a minute after boot, lib/cron-scheduler.ts): resume first-run jobs a deploy
// cut off, wake the ones whose retry time came, and start any paid brand a webhook missed. The work
// itself runs in the background on the long-lived server; each step checks the AI budget itself.
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json(await tickFirstRuns())
}
