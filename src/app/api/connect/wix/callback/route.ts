import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { saveAgentSettings } from "@/lib/agent/settings"
import { encryptSecret } from "@/lib/checks/bing-webmaster"
import { currentUser } from "@/lib/connector/user"
import { wixExchange, wixSetup, wixVerifyInstance } from "@/lib/connector/wix"
import { forgetReturn, landing, recallReturn } from "@/lib/connect-return"
import { startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"
import { friendlyError } from "@/lib/errors"

export const dynamic = "force-dynamic"

// Back to the page that started it (lib/connect-return.ts), else the Briefing's website thread.
const back = (params: Record<string, string>, ret: string | null = null) =>
  forgetReturn(NextResponse.redirect(new URL(landing(ret, "/dashboard?ask=site", params), process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString()))

// Wix's external install flow redirects here with appId, tenantId, instanceId, signedInstance,
// plus the `state` we put on the postInstallationUrl. Missing instanceId/signedInstance = cancelled.
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const state = sp.get("state")
  const instanceId = sp.get("instanceId")
  const signedInstance = sp.get("signedInstance")
  const code = sp.get("code") // legacy (custom-auth) apps only
  const oauthError = sp.get("error")
  const user = await currentUser()
  const ret = user ? recallReturn(request.cookies, user.id) : null
  const fail = (msg: string) => back({ connect_error: msg }, ret)

  if (oauthError) {
    if (oauthError === "access_denied") return fail("You cancelled the Wix connection, so nothing was connected.")
    // What Wix said stays in the server log (lib/errors.ts rule).
    console.error("[Wix Callback] install error:", oauthError.slice(0, 80), (sp.get("error_description") || "").slice(0, 300))
    return fail("Wix didn’t finish the connection, so nothing was connected. Try connecting again.")
  }
  if (!state) return fail("Wix didn’t send back the sign-in details. Nothing changed. Try connecting again.")
  if (!code && (!instanceId || !signedInstance)) return fail("The Wix install didn’t finish, so nothing was connected. Try connecting again.")

  let stateUserId: string | null = null
  try {
    stateUserId = (JSON.parse(Buffer.from(state, "base64url").toString()) as { userId?: string }).userId ?? null
  } catch {
    stateUserId = null
  }

  // Signed out (the session ended while they were at Wix): sign in, then straight back to the Wix
  // start route, so the install picks up again instead of being lost.
  if (!user) return NextResponse.redirect(new URL(`/login?redirect_url=${encodeURIComponent("/api/connect/wix/start")}`, process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString())
  if (!stateUserId || stateUserId !== user.id) return fail("That Wix install didn’t match your account. Try connecting again.")

  // Query params can be forged: only trust instanceId once signedInstance checks out.
  if (instanceId) {
    const verified = signedInstance ? wixVerifyInstance(signedInstance) : null
    if (!verified || (verified.instanceId && verified.instanceId !== instanceId)) {
      return fail("I couldn’t verify that Wix install. Nothing changed. Try connecting again.")
    }
  }

  try {
    const tokens = await wixExchange(code ?? "", instanceId ?? undefined)
    const setup = await wixSetup({ ...tokens, ...(instanceId ? { instanceId } : {}) })
    if ("error" in setup) return fail(setup.error)

    // One website per account: connecting Wix replaces any WordPress connection.
    await saveAgentSettings(user.id, {
      wp: undefined,
      site: {
        platform: "wix",
        siteUrl: setup.siteUrl,
        label: setup.label,
        tokenEnc: encryptSecret(JSON.stringify(tokens)),
        config: setup.config,
        connectedAt: new Date().toISOString(),
      },
    })
    await db.mockActivity.create({
      data: {
        userId: user.id,
        type: "site_connected",
        title: `Connected your Wix site ${setup.label}`,
        metadata: { platform: "wix", siteUrl: setup.siteUrl, label: setup.label },
      },
    })
    // Pays off right away: I check the site and line up the first fix (lib/agent/payoff.ts).
    await startPayoff(user.id, ["site"]).catch(() => null)
    void track(user.id, "connected", { what: ["site"], platform: "wix" })
    return back({ connected: "wix", payoff: "site" }, ret)
  } catch (e) {
    console.error("[Wix Callback]", e instanceof Error ? e.message : "error")
    return fail(friendlyError(e, "I couldn’t finish connecting Wix, so nothing was connected. Try again."))
  }
}
