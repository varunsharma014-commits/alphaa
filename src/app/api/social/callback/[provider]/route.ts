export const dynamic = "force-dynamic"
export const maxDuration = 60

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { saveAgentSettings } from "@/lib/agent/settings"
import { isConnectProvider, PROVIDER_NAME } from "@/lib/social/types"
import { PKCE_COOKIE, readState, redirectUri } from "@/lib/social/oauth"
import { upsertAccount } from "@/lib/social/store"
import { meta } from "@/lib/social/providers/meta"
import { linkedin, linkedinPages } from "@/lib/social/providers/linkedin"
import { tiktok } from "@/lib/social/providers/tiktok"
import { x } from "@/lib/social/providers/x"
import { forgetReturn, landing, recallReturn } from "@/lib/connect-return"
import { runPayoffs } from "@/lib/agent/payoff"
import { shareTokenToAds } from "@/lib/linkedin-one-login"
import { loginRefusal, ownerError, rawOf } from "@/lib/social/errors"

const P = { meta, linkedin, linkedin_pages: linkedinPages, tiktok, x }

// The platform sends the owner back here with a code: exchange it, save the accounts.
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const provider = (await params).provider
  const back = new URL("/dashboard?ask=social", process.env.NEXT_PUBLIC_APP_URL || req.url)
  if (!isConnectProvider(provider)) return NextResponse.redirect(back)
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL || req.url))
  const u = req.nextUrl.searchParams
  const state = readState(u.get("state"), provider)
  // Back to the page that started it (lib/connect-return.ts), else the Briefing's social thread.
  const ret = recallReturn(req.cookies, user.id)
  const note = async (text: string, ok = false) => {
    await saveAgentSettings(user.id, { socialNote: text })
    const to = ret ? new URL(landing(ret, "/dashboard?ask=social", ok ? { connected: "social", payoff: "social" } : { connect_error: text }), process.env.NEXT_PUBLIC_APP_URL || req.url) : back
    const r = forgetReturn(NextResponse.redirect(to)); r.cookies.delete(PKCE_COOKIE); return r
  }
  // The state must be this signed-in owner's own (no cross-account connects).
  if (!state || state.u !== user.id) return note(`That ${PROVIDER_NAME[provider]} connection expired. Try again.`)
  if (u.get("error")) {
    // The platform's own words go to the log, never to the owner.
    console.error("[social/callback]", provider, "refused:", String(u.get("error")).slice(0, 80), String(u.get("error_description") ?? u.get("error_reason") ?? "").slice(0, 200))
    return note(loginRefusal(PROVIDER_NAME[provider], `${u.get("error")} ${u.get("error_reason") ?? ""}`))
  }
  const code = u.get("code")
  if (!code) return note(`${PROVIDER_NAME[provider]} didn’t send a code back. Try again.`)
  try {
    const accounts = await P[provider].connect({ code, redirectUri: redirectUri(provider), verifier: req.cookies.get(PKCE_COOKIE)?.value, userId: user.id })
    for (const a of accounts) await upsertAccount(user.id, a)
    // Same LinkedIn app as ads: this login cancelled the ads token, so ads take this one (lib/linkedin-one-login.ts).
    const li = provider === "linkedin" ? accounts[0] : null
    if (li?.extra?.scope) await shareTokenToAds(user.id, li.tokenEnc, li.extra.scope, li.expiresAt ?? null).catch((err) => console.warn("[social/callback] share li token:", err instanceof Error ? err.message : err))
    // Pays off right away: the posts already written are ready to schedule (lib/agent/payoff.ts; one read).
    await runPayoffs(user.id, ["social"]).catch(() => null)
    return note(`Connected ${accounts.map((a) => a.name).join(", ")}.`, true)
  } catch (err) {
    console.error("[social/callback]", provider, rawOf(err).slice(0, 300))
    return note(ownerError(err, PROVIDER_NAME[provider], `${PROVIDER_NAME[provider]} didn’t connect. Nothing changed. Try again in a minute.`))
  }
}
