import { NextRequest, NextResponse } from "next/server"
import { clerkClient } from "@clerk/nextjs/server"
import { realAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { ERRORS } from "@/lib/errors"
import { currentUser } from "@/lib/connector/user"
import { attachWebflow, openPending, WF_PENDING_COOKIE } from "@/lib/connector/webflow-attach"
import { startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const app = (path: string) => new URL(path, process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Right after sign-up the Clerk session exists before the Clerk webhook has written the account
 * row. Wait briefly for it, then create it the way the dashboard layout does, so the parked
 * Webflow token is attached instead of dropped.
 */
async function ownRow(clerkId: string) {
  for (let i = 0; i < 6; i++) {
    const row = await db.user.findUnique({ where: { clerkId } })
    if (row) return row
    await sleep(500)
  }
  try {
    const clerkUser = await (await clerkClient()).users.getUser(clerkId)
    const email = clerkUser.emailAddresses[0]?.emailAddress ?? ""
    const fullName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || null
    return await db.user.create({ data: { clerkId, email, fullName, subscriptionStatus: "none" } })
  } catch (e) {
    console.error("[Webflow Finish] account row", e instanceof Error ? e.message : "error")
    return db.user.findUnique({ where: { clerkId } }).catch(() => null) // the webhook won the race
  }
}

// Second half of a signed-out Webflow install: the callback already exchanged the code and parked
// the token server-side (the browser holds only an encrypted handle); after sign-up / sign-in we
// attach it here.
export async function GET(request: NextRequest) {
  let user = await currentUser()
  let roleRefused = false
  if (!user) {
    const { userId: realId } = await realAuth()
    // Signed out: the cookie is kept, so signing in comes straight back here.
    if (!realId) return NextResponse.redirect(app(`/login?redirect_url=${encodeURIComponent("/api/connect/webflow/finish")}`))
    const had = await db.user.findUnique({ where: { clerkId: realId }, select: { id: true } }).catch(() => null)
    // The login has its own account, yet this request has none: a team member whose role on the
    // open business doesn't include connections (lib/team/routes.ts).
    if (had) roleRefused = true
    else user = await ownRow(realId)
  }

  const done = (path: string) => {
    const res = NextResponse.redirect(app(path))
    res.cookies.set(WF_PENDING_COOKIE, "", { path: "/api/connect/webflow", maxAge: 0 })
    return res
  }
  const failed = (msg: string) => done(`/dashboard?ask=site&connect_error=${encodeURIComponent(msg)}`)
  if (roleRefused) return failed(ERRORS.role)
  if (!user) return failed(ERRORS.no_account)

  const token = await openPending(request.cookies.get(WF_PENDING_COOKIE)?.value).catch((e) => {
    console.error("[Webflow Finish] pending", e instanceof Error ? e.message : "error")
    return null
  })
  if (!token) return failed("That Webflow connection expired, so nothing was connected. Connect Webflow again from Settings, Your website.")

  try {
    const res = await attachWebflow(user, token)
    if (res.error !== undefined) return failed(res.error)
    await startPayoff(user.id, ["site"]).catch(() => null)
    void track(user.id, "connected", { what: ["site"], platform: "webflow" })
    const q = new URLSearchParams({ ask: "site", connected: "webflow", payoff: "site" })
    // Which site I took when it isn't plainly the account's own (owner sentence).
    if (res.note) q.set("connect_note", res.note)
    if (res.needsSitePick) q.set("site_pick", "1")
    return done(`/dashboard?${q.toString()}`)
  } catch (e) {
    console.error("[Webflow Finish]", e instanceof Error ? e.message : "error")
    return failed("I couldn’t finish connecting Webflow, so nothing was connected. Try again from Settings, Your website.")
  }
}
