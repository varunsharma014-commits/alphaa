export const dynamic = "force-dynamic"
export const maxDuration = 60

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { hasGrowth } from "@/lib/billing"
import { ERRORS, friendlyError } from "@/lib/errors"
import { gadsOAuthAvailable, readGadsState } from "@/lib/gads/oauth"
import { connectGads } from "@/lib/gads/connect"
import { setNote } from "@/lib/gads/store"

const APP = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"

// Google sends the owner back here with a code: exchange it, save the refresh token
// (encrypted) and the ad accounts they can reach, then back to the Ads thread.
export async function GET(req: NextRequest) {
  const back = new URL("/dashboard?ask=ads", APP())
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", APP()))
  if (!hasGrowth(user) || !gadsOAuthAvailable(user)) return NextResponse.redirect(back)
  const u = req.nextUrl.searchParams
  const note = async (text: string) => {
    await setNote(user.id, text)
    return NextResponse.redirect(back)
  }
  // The state must be signed by us, under 60 minutes old, and this signed-in brand's own.
  const state = readGadsState(u.get("state"))
  if (!state || state.u !== user.id) return note("That Google Ads connection expired. Try again.")
  if (u.get("error")) {
    // Google's own words stay in the log; the owner gets a sentence.
    console.error("[gads/callback] Google error:", u.get("error"), (u.get("error_description") ?? "").slice(0, 200))
    return note(u.get("error") === "access_denied" ? "You cancelled on Google’s screen, so Google Ads wasn’t connected. Nothing changed." : ERRORS.google)
  }
  const code = u.get("code")
  if (!code) return note("Google didn’t send a code back. Try again.")
  try {
    const acc = await connectGads(user.id, code)
    const n = acc.choices?.length ?? 0
    return note(acc.customerId ? `Connected Google Ads: ${acc.customerName}.` : n ? "Connected Google Ads. Pick the ad account to use." : "Connected, but I couldn’t find an ad account on that Google login.")
  } catch (err) {
    console.error("[gads/callback]", err instanceof Error ? err.message : err)
    // connectGads throws owner sentences for its own checks; anything that reads like a provider answer becomes the plain one.
    return note(friendlyError(err, "google"))
  }
}
