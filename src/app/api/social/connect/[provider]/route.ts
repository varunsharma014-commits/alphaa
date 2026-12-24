export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { hasMarketing } from "@/lib/billing"
import { isConnectProvider, providerConfigured, PROVIDER_NAME } from "@/lib/social/types"
import { saveAgentSettings } from "@/lib/agent/settings"
import { PKCE_COOKIE, pkce, redirectUri, signState } from "@/lib/social/oauth"
import { meta } from "@/lib/social/providers/meta"
import { linkedin, linkedinPages } from "@/lib/social/providers/linkedin"
import { tiktok } from "@/lib/social/providers/tiktok"
import { x } from "@/lib/social/providers/x"
import { landing, openReturn, pickReturn, rememberReturn } from "@/lib/connect-return"

const P = { meta, linkedin, linkedin_pages: linkedinPages, tiktok, x }

// Sends the owner to the platform's own login to connect their account.
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const provider = (await params).provider
  const back = new URL("/dashboard?ask=social", process.env.NEXT_PUBLIC_APP_URL || req.url)
  if (!isConnectProvider(provider)) return NextResponse.redirect(back)
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL || req.url))
  // Come back to the page that started it (lib/connect-return.ts).
  const ret = pickReturn({ param: req.nextUrl.searchParams.get("return"), referer: req.headers.get("referer"), appUrl: process.env.NEXT_PUBLIC_APP_URL, userId: user.id })
  // Not on this plan, or the platform isn't open yet: land back where they were and say why
  // (?connect_error= for the page, settings `socialNote` for the Social thread), never a silent bounce.
  const why = !hasMarketing(user)
    ? "Social posting comes with a paid plan. Nothing was connected. See the plans and I’ll connect it right after."
    : !providerConfigured(provider)
      ? `${PROVIDER_NAME[provider]} is opening soon. Nothing was connected. I’ll tell you here as soon as you can connect it.`
      : null
  if (why) {
    await saveAgentSettings(user.id, { socialNote: why }).catch(() => null)
    const to = landing(ret ? openReturn(ret, user.id) : null, "/dashboard?ask=social", { connect_error: why })
    return NextResponse.redirect(new URL(to, process.env.NEXT_PUBLIC_APP_URL || req.url))
  }
  const state = signState(user.id, provider)
  const p = P[provider]
  if (p.usesPkce) {
    const { verifier, challenge } = pkce()
    const res = NextResponse.redirect(p.authUrl({ state, redirectUri: redirectUri(provider), challenge }))
    res.cookies.set(PKCE_COOKIE, verifier, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600, path: "/api/social" })
    return rememberReturn(res, ret)
  }
  return rememberReturn(NextResponse.redirect(p.authUrl({ state, redirectUri: redirectUri(provider) })), ret)
}
