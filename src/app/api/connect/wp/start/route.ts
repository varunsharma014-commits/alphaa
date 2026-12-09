export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { connectCode } from "@/lib/connector/keys"
import { wpBase, wpReturnUrl } from "@/lib/connector/wp-links"
import { requireCan } from "@/lib/team/actor"

// GET /api/connect/wp/start?back=<their Settings → Agent Winnie screen>&state=<their nonce>
// The WordPress plugin's own "Connect to Agent Winnie" button (1.7.0+) sends the site admin here. Signed
// in, and the site is the one on this account: back to their wp-admin with a 10 minute, single-use connect
// code, which the plugin trades for the key (/api/connect/wp/hello). Nothing is pasted.
// It only ever goes back to a wp-admin page on this account's own website (lib/connector/wp-links.ts).
const app = (path: string) => new URL(path, process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString()
const SETTINGS = "/dashboard/settings/website"

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const user = await currentUser()
  if (!user) return NextResponse.redirect(app(`/login?redirect_url=${encodeURIComponent(`/api/connect/wp/start?${q.toString()}`)}`))
  { const denied = await requireCan("connect"); if (denied) return NextResponse.redirect(app(`${SETTINGS}?connect_error=${encodeURIComponent("Only the owner or an admin can connect a website.")}`)) }
  const fail = (text: string) => NextResponse.redirect(app(`${SETTINGS}?connect=wordpress&connect_error=${encodeURIComponent(text)}`))
  if (!wpBase(user.websiteUrl)) return fail("I don’t have your website address yet. Add it under Business details, then connect again.")
  const to = wpReturnUrl({ back: q.get("back"), websiteUrl: user.websiteUrl, code: connectCode(user.id), state: q.get("state") })
  if (!to) return fail("That WordPress site isn’t the website on this account. Check the address under Business details, or use the key below.")
  return NextResponse.redirect(to)
}
