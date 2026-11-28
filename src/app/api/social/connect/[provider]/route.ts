export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { isConnectProvider, providerConfigured } from "@/lib/social/types"
import { PKCE_COOKIE, pkce, redirectUri, signState } from "@/lib/social/oauth"
import { meta } from "@/lib/social/providers/meta"
import { linkedin, linkedinPages } from "@/lib/social/providers/linkedin"
import { tiktok } from "@/lib/social/providers/tiktok"
import { x } from "@/lib/social/providers/x"
import { pickReturn, rememberReturn } from "@/lib/connect-return"

const P = { meta, linkedin, linkedin_pages: linkedinPages, tiktok, x }

// Sends the owner to the platform's own login to connect their account.
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const provider = (await params).provider
  const back = new URL("/dashboard?ask=social", process.env.NEXT_PUBLIC_APP_URL || req.url)
  if (!isConnectProvider(provider)) return NextResponse.redirect(back)
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL || req.url))
  if (!hasPro(user) || !providerConfigured(provider)) return NextResponse.redirect(back)
  const state = signState(user.id, provider)
  // Come back to the page that started it (lib/connect-return.ts).
  const ret = pickReturn({ param: req.nextUrl.searchParams.get("return"), referer: req.headers.get("referer"), appUrl: process.env.NEXT_PUBLIC_APP_URL, userId: user.id })
  const p = P[provider]
  if (p.usesPkce) {
    const { verifier, challenge } = pkce()
    const res = NextResponse.redirect(p.authUrl({ state, redirectUri: redirectUri(provider), challenge }))
    res.cookies.set(PKCE_COOKIE, verifier, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600, path: "/api/social" })
    return rememberReturn(res, ret)
  }
  return rememberReturn(NextResponse.redirect(p.authUrl({ state, redirectUri: redirectUri(provider) })), ret)
}
