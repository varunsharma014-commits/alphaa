export const dynamic = "force-dynamic"
export const maxDuration = 30

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { connectOAuth } from "@/lib/email-integrations/client"
import { oauthProvider, readState } from "@/lib/email-integrations/store"
import { isProvider } from "@/lib/email-integrations/types"
import { forgetReturn, landing, recallReturn } from "@/lib/connect-return"
import { runPayoffs } from "@/lib/agent/payoff"

// The platform sends the owner back here with a code: exchange it, save the tokens encrypted.
// Then back to where they were (lib/connect-return.ts): the Email page they started on (with its
// own query, e.g. ?from= the first-run screen), where the sheet opens on "pick your list"; any
// other app page gets ?connected=email&payoff=email and shows the result there.
// The state must be this signed-in brand's own and for this platform (no cross-account connects).
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  const base = process.env.NEXT_PUBLIC_APP_URL || req.url
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", base))
  const EMAIL = "/dashboard/email?tab=flow"
  const from = recallReturn(req.cookies, user.id)
  const back = (note: string) => {
    const onEmail = !from || from.startsWith("/dashboard/email")
    const to = onEmail || note !== "connected"
      ? `${landing(onEmail ? from : null, EMAIL, { tab: "flow", connect: note, p: provider })}#sender`
      : landing(from, EMAIL, { connected: "email", payoff: "email" })
    return forgetReturn(NextResponse.redirect(new URL(to, base)))
  }
  if (!isProvider(provider) || !oauthProvider(provider)) return back("unknown")
  const u = req.nextUrl.searchParams
  const state = readState(u.get("state"))
  if (!state || state.u !== user.id || state.p !== provider) return back("expired")
  if (u.get("error")) return back("denied")
  const code = u.get("code")
  if (!code) return back("failed")
  try {
    const r = await connectOAuth(user.id, provider, code)
    // One read of their account: "I'm connected to X. Pick the list…" is ready when the page opens.
    if (r.ok) await runPayoffs(user.id, ["email"]).catch(() => null)
    return back(r.ok ? "connected" : r.error.startsWith("You’re connected to") ? "one" : "failed")
  } catch (err) {
    console.error(`[email/connect/${provider}]`, err instanceof Error ? err.message : err)
    return back("failed")
  }
}
