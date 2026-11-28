export const dynamic = "force-dynamic"
export const maxDuration = 30

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { attachMailbox } from "@/lib/email-mailbox/connect"
import { readMailboxState } from "@/lib/email-mailbox/store"
import { REFUSAL } from "@/lib/email-mailbox/rules"

// Unipile's hosted sign-in sends the owner back here with ?account_id&provider&state (or
// ?error_type&error_title). The state must be this signed-in brand's own; attachMailbox applies
// the business-mailbox rule and deletes a refused account from Unipile straight away.
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.url
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", base))
  const back = (note: string) => NextResponse.redirect(new URL(`/dashboard/email?tab=flow&mailbox=${encodeURIComponent(note)}#sender`, base))
  const u = req.nextUrl.searchParams
  const state = readMailboxState(u.get("state"))
  if (!state || state.u !== user.id) return back("expired")
  if (u.get("error_type") || u.get("error_title")) return back("denied")
  const accountId = u.get("account_id") ?? ""
  if (!accountId) return back("failed")
  try {
    const r = await attachMailbox(user.id, accountId, state.t)
    return back(r.ok ? "connected" : r.error === REFUSAL ? "refused" : "failed")
  } catch (err) {
    console.error("[email/mailbox/callback]", err instanceof Error ? err.message : err)
    return back("failed")
  }
}
