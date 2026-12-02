import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { auth, realAuth } from "@/lib/auth"
import { WIX_NONCE_COOKIE, WIX_PENDING_COOKIE, readWixInstance, readWixState, sealWixPending, wixCookieOpts } from "@/lib/connector/wix-app"
import { attachWix } from "@/lib/connector/wix-attach"
import { platformAvailability } from "@/lib/connector/availability"
import { forgetReturn, landing, recallReturn } from "@/lib/connect-return"
import { SITE_COOKIE } from "@/lib/sites"

export const dynamic = "force-dynamic"

// GET /api/connect/wix/callback?appId&tenantId&instanceId&signedInstance&state
// Wix's installer sends the owner back here once the app is on their site (the postInstallationUrl
// we gave it, with our `state`). Nothing in the query is trusted until signedInstance checks out.
// Signed in on the website the install was started for: connect now. Otherwise the verified
// install waits (encrypted, in their browser, no token in it) while they sign up or sign in, and
// /finish connects it (lib/connector/wix-attach.ts).
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  let ret: string | null = null
  const clear = (res: NextResponse) => { res.cookies.set(WIX_NONCE_COOKIE, "", wixCookieOpts(0)); return res }
  const back = (params: Record<string, string>) => clear(forgetReturn(NextResponse.redirect(new URL(landing(ret, "/dashboard?ask=site", params), base))))
  const fail = (msg: string) => back({ connect_error: msg })

  const q = req.nextUrl.searchParams
  if (q.get("error")) {
    // What Wix said stays in the server log (lib/errors.ts rule).
    console.error("[wix callback] Wix answered", (q.get("error") || "").slice(0, 80), (q.get("error_description") || "").slice(0, 300))
    return fail(q.get("error") === "access_denied" ? "You cancelled the Wix connection, so nothing was connected." : "Wix didn’t finish the connection, so nothing was connected. Try connecting again.")
  }
  if (!platformAvailability().wix) return back({ connect: "wix-unavailable" })

  const instanceId = q.get("instanceId")
  const signed = q.get("signedInstance")
  if (!instanceId || !signed) return fail("The Wix install didn’t finish, so nothing was connected. Try connecting again.")
  // The install redirect comes straight from Wix's installer, where the person may show as a plain visitor: the signature and its date are the proof.
  const check = readWixInstance(signed, { allowAnonymous: true })
  if (!check.ok || check.instance.instanceId !== instanceId) return fail("I couldn’t verify that Wix install. Nothing changed. Try connecting again.")

  // Signed by us, not expired, and started in THIS browser = the owner already chose to connect.
  // Without it the install is still real (Wix signed it) but gets one confirming question first.
  const state = readWixState(q.get("state"), req.cookies.get(WIX_NONCE_COOKIE)?.value)

  const { userId: realClerk } = await realAuth()
  const { userId: openClerk } = realClerk ? await auth() : { userId: null }
  const user = state?.uid && openClerk ? await db.user.findFirst({ where: { id: state.uid, clerkId: openClerk } }) : null
  if (!user) {
    // Not signed in (started signed out), signed in as someone else, or no state: park and finish after sign-in.
    const next = state ? "/api/connect/wix/finish" : "/wix/connect"
    const res = NextResponse.redirect(new URL(realClerk ? next : `/signup?redirect_url=${encodeURIComponent(next)}`, base))
    res.cookies.set(WIX_PENDING_COOKIE, sealWixPending({ instanceId, uid: null, confirmed: !!state, label: null }), wixCookieOpts(60 * 60))
    return clear(res)
  }

  ret = recallReturn(req.cookies, user.id)
  try {
    const r = await attachWix(user, instanceId)
    if (!r.ok) return fail(r.error)
    const res = r.to === "pricing"
      ? clear(forgetReturn(NextResponse.redirect(r.url)))
      : r.note ? fail(r.note) : back(r.first ? { connected: "wix", payoff: "site" } : { connected: "wix" })
    // The Wix site was already one of this login's other websites: open that one.
    if (r.rowId !== user.id) res.cookies.set(SITE_COOKIE, r.rowId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 })
    return res
  } catch (e) {
    console.error("[wix callback]", e instanceof Error ? e.message : e)
    return fail("I couldn’t finish connecting your Wix site, so nothing was connected. Try again.")
  }
}
