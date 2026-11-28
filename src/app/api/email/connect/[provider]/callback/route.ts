export const dynamic = "force-dynamic"
export const maxDuration = 30

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { connectOAuth } from "@/lib/email-integrations/client"
import { oauthProvider, readState } from "@/lib/email-integrations/store"
import { isProvider } from "@/lib/email-integrations/types"

// The platform sends the owner back here with a code: exchange it, save the tokens encrypted.
// The state must be this signed-in brand's own and for this platform (no cross-account connects).
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  const base = process.env.NEXT_PUBLIC_APP_URL || req.url
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", base))
  const back = (note: string) => NextResponse.redirect(new URL(`/dashboard/email?tab=flow&connect=${encodeURIComponent(note)}&p=${encodeURIComponent(provider)}#sender`, base))
  if (!isProvider(provider) || !oauthProvider(provider)) return back("unknown")
  const u = req.nextUrl.searchParams
  const state = readState(u.get("state"))
  if (!state || state.u !== user.id || state.p !== provider) return back("expired")
  if (u.get("error")) return back("denied")
  const code = u.get("code")
  if (!code) return back("failed")
  try {
    const r = await connectOAuth(user.id, provider, code)
    return back(r.ok ? "connected" : r.error.startsWith("You’re connected to") ? "one" : "failed")
  } catch (err) {
    console.error(`[email/connect/${provider}]`, err instanceof Error ? err.message : err)
    return back("failed")
  }
}
