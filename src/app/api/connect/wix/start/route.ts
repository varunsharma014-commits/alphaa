import { NextRequest, NextResponse } from "next/server"
import { pickReturn, rememberReturn } from "@/lib/connect-return"
import { currentUser } from "@/lib/connector/user"
import { wixInstallUrl } from "@/lib/connector/wix"
import { WIX_NONCE_COOKIE, signWixState, wixCookieOpts } from "@/lib/connector/wix-app"
import { platformAvailability } from "@/lib/connector/availability"

export const dynamic = "force-dynamic"

const app = (path: string) => new URL(path, process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString()

// GET /api/connect/wix/start
// "Connect Wix" inside Alphaa: straight to Wix's own installer, where the owner picks the site and
// approves. No login wall first (signed out is fine: the install waits through sign-up, see
// lib/connector/wix-attach.ts). The state is signed and bound to this browser by a nonce cookie.
export async function GET(req: NextRequest) {
  if (!platformAvailability().wix) return NextResponse.redirect(app("/dashboard?ask=site&connect=wix-unavailable"))
  const user = await currentUser()
  const { state, nonce } = signWixState({ uid: user?.id ?? null })
  const res = NextResponse.redirect(wixInstallUrl(state))
  res.cookies.set(WIX_NONCE_COOKIE, nonce, wixCookieOpts(60 * 60))
  // Come back to the page that started it (lib/connect-return.ts).
  return user ? rememberReturn(res, pickReturn({ param: req.nextUrl.searchParams.get("return"), referer: req.headers.get("referer"), appUrl: process.env.NEXT_PUBLIC_APP_URL, userId: user.id })) : res
}
