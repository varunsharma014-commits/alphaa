export const dynamic = "force-dynamic"
export const maxDuration = 30

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { connectMailchimp } from "@/lib/email-integrations/client"
import { readState } from "@/lib/email-integrations/store"

// Mailchimp sends the owner back here with a code: exchange it, save the token encrypted.
// The state must be this signed-in brand's own (no cross-account connects).
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  const base = process.env.NEXT_PUBLIC_APP_URL || req.url
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", base))
  const back = (note: string) => NextResponse.redirect(new URL(`/dashboard/email?tab=list&connect=${encodeURIComponent(note)}`, base))
  if (provider !== "mailchimp") return back("unknown")
  const u = req.nextUrl.searchParams
  const state = readState(u.get("state"))
  if (!state || state.u !== user.id || state.p !== "mailchimp") return back("expired")
  if (u.get("error")) return back("denied")
  const code = u.get("code")
  if (!code) return back("failed")
  try {
    const r = await connectMailchimp(user.id, code)
    return back(r.ok ? "mailchimp" : "failed")
  } catch (err) {
    console.error("[email/connect/mailchimp]", err instanceof Error ? err.message : err)
    return back("failed")
  }
}
