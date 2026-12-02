export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextRequest, NextResponse } from "next/server"
import { connectCode, connectionKey } from "@/lib/connector/keys"
import { getAgentSettings } from "@/lib/agent/settings"
import { wpCall, type WpStatus } from "@/lib/connector/wordpress"
import { currentUser } from "@/lib/connector/user"
import { wpAdminLinks } from "@/lib/connector/wp-links"
import { getActor } from "@/lib/team/actor"
import { can } from "@/lib/team/permissions"

// GET /api/connect/wp/status: is the WordPress plugin connected, and can I reach it.
// Not connected = what the owner needs to connect: the key (to paste, any plugin version) and
// `links` (plugin 1.7.0+: a link into their own wp-admin that connects in one tap, good for 10 min, one use).
// ?light=1 skips the live ping: the "Waiting for your site to say hello" check polls this.
export async function GET(req: NextRequest) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const s = await getAgentSettings(user.id)
  // The plugin key connects a website to this brand: owner and admins only (lib/team).
  const allowed = can(await getActor(), "connect")
  const key = allowed ? connectionKey(user.id, s.wpKey?.v) : null
  const links = allowed ? wpAdminLinks(user.websiteUrl, connectCode(user.id)) : null
  if (!s.wp) return NextResponse.json({ connected: false, key, links })
  if (req.nextUrl.searchParams.get("light") === "1") return NextResponse.json({ connected: true, siteUrl: s.wp.siteUrl, connectedAt: s.wp.connectedAt, version: s.wp.version })
  try {
    const status = await wpCall<WpStatus>(user.id, s.wp, "status")
    return NextResponse.json({ connected: true, reachable: true, siteUrl: s.wp.siteUrl, connectedAt: s.wp.connectedAt, version: s.wp.version, status })
  } catch (err) {
    return NextResponse.json({ connected: true, reachable: false, siteUrl: s.wp.siteUrl, key, links, error: err instanceof Error ? err.message : String(err) })
  }
}
