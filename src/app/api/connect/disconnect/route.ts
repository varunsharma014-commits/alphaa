export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { disconnectSite } from "@/lib/connector/connection"
import { requireCan } from "@/lib/team/actor"

// POST /api/connect/disconnect: forget the website connection and its tokens
// (revoking at the platform where it has an endpoint for that).
export async function POST() {
  { const denied = await requireCan("connect"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const r = await disconnectSite(user.id)
  if (!r.platform) return NextResponse.json({ ok: true, platform: "none" })
  return NextResponse.json({ ok: true, platform: r.platform, revoked: r.revoked })
}
