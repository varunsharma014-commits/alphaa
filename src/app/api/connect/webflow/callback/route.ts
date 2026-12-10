import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { realAuth } from "@/lib/auth"
import { friendlyError } from "@/lib/errors"
import { checkWebflowState, webflowExchange } from "@/lib/connector/webflow"
import { attachWebflow, sealPending, WF_PENDING_COOKIE, WF_PENDING_MAX_AGE, WF_STATE_COOKIE } from "@/lib/connector/webflow-attach"
import { platformAvailability } from "@/lib/connector/availability"
import { forgetReturn, landing, recallReturn } from "@/lib/connect-return"
import { startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"

export const dynamic = "force-dynamic"

const BASE = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
const app = (path: string) => new URL(path, BASE).toString()
const clearState = (res: NextResponse) => {
  res.cookies.set(WF_STATE_COOKIE, "", { path: "/api/connect/webflow", maxAge: 0 }) // one use
  return res
}
// Back to the page that started it (lib/connect-return.ts), else the Briefing's website thread.
const back = (params: Record<string, string | null>, ret: string | null = null) =>
  forgetReturn(clearState(NextResponse.redirect(new URL(landing(ret, "/dashboard?ask=site", params), BASE).toString())))

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)

/** Signed-out owners (installs from the Marketplace) have no dashboard to land in: a plain page. */
function page(title: string, msg: string): NextResponse {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · Agent Winnie</title>
<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#faf8f5;color:#111114;display:grid;place-items:center;min-height:100vh;padding:16px;box-sizing:border-box}
main{max-width:440px;background:#fff;border:1px solid #ece7e0;border-radius:20px;padding:32px}h1{font-size:22px;margin:0 0 10px}p{line-height:1.5;color:#45454d;margin:0 0 22px}
a{display:inline-block;border-radius:999px;padding:11px 18px;font-weight:600;text-decoration:none;margin:0 8px 8px 0}.p{background:#111114;color:#fff}.g{border:1px solid #d9d3ca;color:#111114}</style></head>
<body><main><h1>${esc(title)}</h1><p>${esc(msg)}</p><a class="p" href="/api/connect/webflow/start">Try again</a><a class="g" href="/">Back to agentwinnie.ai</a></main></body></html>`
  return clearState(new NextResponse(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }))
}

// Webflow sends the owner back here with ?code&state, or ?error=access_denied when they cancel.
// Signed-in failures land back in the dashboard thread with a plain message; signed-out ones get
// a plain page with "Try again".
export async function GET(request: NextRequest) {
  if (!platformAvailability().webflow) return back({ connect: "webflow-unavailable" })
  const sp = request.nextUrl.searchParams
  const code = sp.get("code")
  const state = sp.get("state")
  const oauthError = sp.get("error")
  const user = await currentUser()
  const ret = user ? recallReturn(request.cookies, user.id) : null
  const fail = (msg: string) => (user ? back({ connect_error: msg }, ret) : page("Webflow isn’t connected", msg))

  if (oauthError) {
    if (oauthError === "access_denied") return fail("You cancelled the Webflow connection, so nothing was connected and Agent Winnie has no access to your site.")
    // What Webflow said stays in the server log (lib/errors.ts rule).
    console.error("[Webflow Callback] authorization error:", oauthError.slice(0, 80), (sp.get("error_description") || "").slice(0, 300))
    return fail("Webflow didn’t finish the connection, so nothing was connected. Try connecting again.")
  }
  if (!code) return fail("Webflow didn’t send back a sign-in code, so nothing was connected. Try connecting again.")

  // Verify the state before touching the code. A state is required: it must carry the nonce this
  // browser was given when it started the authorization (cookie set by /api/connect/webflow/start),
  // and, when it names an Alphaa account, that account must be the one signed in. An arrival with
  // no state didn't start at our Install URL: the code is NOT exchanged, and the install restarts
  // at /api/connect/webflow/start, which issues a state and goes straight back to Webflow.
  const checked = checkWebflowState(state, request.cookies.get(WF_STATE_COOKIE)?.value, user?.id ?? null)
  if (!checked.ok) {
    if (checked.reason === "missing") return clearState(NextResponse.redirect(app("/api/connect/webflow/start")))
    return fail(
      checked.reason === "mismatch"
        ? "That Webflow sign-in didn’t match your account, so nothing was connected. Try connecting again."
        : "That Webflow sign-in link expired or didn’t start here, so nothing was connected. Connect Webflow again.",
    )
  }

  if (!user) {
    // No Alphaa account in this request (typical for Marketplace installs): exchange the short-lived
    // code now, hold the token server-side until they sign up or sign in, then /finish attaches it.
    // One authorization. Someone who IS signed in but whose account row hasn't landed yet (sign-up
    // seconds ago) goes straight to /finish, which waits for the row: /signup would bounce a
    // signed-in visitor to the dashboard and the connection would be lost.
    try {
      const { accessToken } = await webflowExchange(code)
      const { userId: signedIn } = await realAuth()
      const next = "/api/connect/webflow/finish"
      const res = clearState(NextResponse.redirect(app(signedIn ? next : `/signup?redirect_url=${encodeURIComponent(next)}`)))
      res.cookies.set(WF_PENDING_COOKIE, await sealPending(accessToken), {
        httpOnly: true, secure: true, sameSite: "lax", path: "/api/connect/webflow", maxAge: WF_PENDING_MAX_AGE,
      })
      return res
    } catch (e) {
      console.error("[Webflow Callback] exchange (signed out)", e instanceof Error ? e.message : "error")
      return fail("I couldn’t finish connecting Webflow, so nothing was connected. Try again.")
    }
  }

  try {
    const { accessToken } = await webflowExchange(code)
    const done = await attachWebflow(user, accessToken)
    if (done.error !== undefined) return fail(done.error)
    // Pays off right away: I check the site and line up the first fix (lib/agent/payoff.ts).
    await startPayoff(user.id, ["site"]).catch(() => null)
    void track(user.id, "connected", { what: ["site"], platform: "webflow" })
    // connect_note = which site I took when it isn't plainly the account's own (owner sentence).
    return back({ connected: "webflow", payoff: "site", connect_note: done.note, site_pick: done.needsSitePick ? "1" : null }, ret)
  } catch (e) {
    console.error("[Webflow Callback]", e instanceof Error ? e.message : "error")
    return fail(friendlyError(e, "I couldn’t finish connecting Webflow, so nothing was connected. Try again."))
  }
}
