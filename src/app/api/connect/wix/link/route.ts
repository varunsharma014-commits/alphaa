import { NextRequest, NextResponse } from "next/server"
import { realAuth } from "@/lib/auth"
import { WIX_PENDING_COOKIE, readWixLink, sealWixPending, wixCookieOpts } from "@/lib/connector/wix-app"

export const dynamic = "force-dynamic"

// GET /api/connect/wix/link?t=<signed link>
// "Finish setting up" on the page Wix shows inside the owner's Wix dashboard opens this in a new
// tab. The page itself proved the install with Wix's signed `instance` and put the instanceId in a
// 30-minute link signed by us (lib/connector/wix-app.ts signWixLink). Here the install is parked
// in an encrypted cookie and the owner signs up or signs in; /wix/connect then asks once which
// business gets this Wix site. Nothing is linked by opening this address.
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  const link = readWixLink(req.nextUrl.searchParams.get("t"))
  if (!link) return NextResponse.redirect(new URL("/wix/connect?expired=1", base))
  const { userId } = await realAuth()
  const next = "/wix/connect"
  const res = NextResponse.redirect(new URL(userId ? next : `/signup?redirect_url=${encodeURIComponent(next)}`, base))
  res.cookies.set(WIX_PENDING_COOKIE, sealWixPending({ instanceId: link.instanceId, uid: null, confirmed: false, label: null }), wixCookieOpts(60 * 60))
  return res
}
