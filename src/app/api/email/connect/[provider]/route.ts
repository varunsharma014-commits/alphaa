export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { authStart } from "@/lib/email-integrations/client"
import { oauthProvider, providerConfigured, signState } from "@/lib/email-integrations/store"
import { isProvider } from "@/lib/email-integrations/types"
import { pickReturn, rememberReturn } from "@/lib/connect-return"

// Sends the owner to their email platform's own login (OAuth 2: Mailchimp, Constant Contact).
// API key platforms connect on the Email page instead (POST /api/email/integrations op "key").
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  const base = process.env.NEXT_PUBLIC_APP_URL || req.url
  const back = (note?: string) => NextResponse.redirect(new URL(`/dashboard/email?tab=flow${note ? `&connect=${encodeURIComponent(note)}&p=${encodeURIComponent(provider)}` : ""}#sender`, base))
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", base))
  if (!isProvider(provider) || !oauthProvider(provider) || !providerConfigured(provider) || !hasPro(user)) return back()
  const r = await authStart(user.id, provider, signState(user.id, provider))
  if (!r.ok) return back("one")
  // Come back to the page the sign in started on, with its own query (lib/connect-return.ts).
  return rememberReturn(NextResponse.redirect(r.url), pickReturn({ param: req.nextUrl.searchParams.get("return"), referer: req.headers.get("referer"), appUrl: process.env.NEXT_PUBLIC_APP_URL, userId: user.id }))
}
