export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { workItems } from "@/lib/agent/worklog"

// New steps since `since` (ISO), for the live work log in the dashboard chat.
export async function GET(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const raw = new URL(req.url).searchParams.get("since")
  const t = raw ? Date.parse(raw) : NaN
  // At most a day back, so a stale tab doesn't pull in a week of history.
  const since = new Date(Number.isFinite(t) ? Math.max(t, Date.now() - 86_400_000) : Date.now())
  const items = await workItems(user.id, since, 30)
  return NextResponse.json({ items: items.reverse(), now: new Date().toISOString() })
}
