export const dynamic = "force-dynamic"
export const maxDuration = 300

import { NextRequest, NextResponse } from "next/server"
import { publishDueGbpPosts } from "@/lib/calendar/due"

// Every 10 minutes: content-calendar times for Google listing posts (social posts and website posts
// have their own 10-minute crons). lib/calendar/due.ts. Customer emails are never sent from here:
// the business's own email platform sends them (owner decision 2026-11-28).
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const gbp = await publishDueGbpPosts()
  return NextResponse.json({ gbp })
}
