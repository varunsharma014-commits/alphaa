import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { auth, realAuth } from "@/lib/auth"
import { ensureRow } from "@/lib/connector/shopify-attach"
import { wixAppInstance } from "@/lib/connector/wix"
import { WIX_PENDING_COOKIE, openWixPending, wixCookieOpts } from "@/lib/connector/wix-app"
import { attachWix, siteForWix, wixLinkedRow } from "@/lib/connector/wix-attach"
import { SITE_COOKIE, ownerClerkId } from "@/lib/sites"

export const dynamic = "force-dynamic"

const SELF = "/api/connect/wix/finish"
const host = (url: string | null | undefined) => (url ?? "").replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/^www\./, "").toLowerCase() || null

// Second half of a Wix install by someone who had no Alphaa login yet (or wasn't signed in): Wix's
// consent already happened and the verified install is parked in an encrypted cookie. After
// sign-up or sign-in this links the Wix site to the login and opens Wix's plan page (or the app,
// when a plan is on).
//   GET  = an install the owner started from Alphaa in this browser, or a site already linked to
//          this login. Anything else goes to /wix/connect for one confirming tap.
//   POST = that tap (a same-site form on /wix/connect).
async function finish(req: NextRequest, tapped: boolean) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  const pending = openWixPending(req.cookies.get(WIX_PENDING_COOKIE)?.value)
  // 303 so the browser follows a POST with a GET.
  const go = (to: string) => NextResponse.redirect(new URL(to, base), 303)
  const done = (to: string) => {
    const res = go(to)
    res.cookies.set(WIX_PENDING_COOKIE, "", wixCookieOpts(0))
    return res
  }
  const { userId: realClerk } = await realAuth()
  if (!realClerk) return go(pending ? `/signup?redirect_url=${encodeURIComponent(pending.confirmed ? SELF : "/wix/connect")}` : "/wix/connect?expired=1")
  if (!pending) return go("/wix/connect?expired=1")

  // A brand-new sign-up can get here before its account row exists (the Clerk webhook): make it.
  const own = await ensureRow(realClerk)
  if (!own) return go(`/login?redirect_url=${encodeURIComponent(pending.confirmed ? SELF : "/wix/connect")}`)

  try {
    const linked = await wixLinkedRow(pending.instanceId)
    const mine = !!linked && linked.owner === ownerClerkId(realClerk)
    // Opening a link is not a yes: only the owner's own start in this browser, a site this login
    // already has, or the tap on /wix/connect links anything.
    if (!tapped && !pending.confirmed && !mine) return go("/wix/connect")

    const { userId: openClerk } = await auth()
    const opened = openClerk && openClerk !== realClerk ? await db.user.findUnique({ where: { clerkId: openClerk } }) : null
    // Only one of this login's OWN websites: a brand they work on as a team member is never the target.
    const open = opened && ownerClerkId(opened.clerkId) === realClerk ? opened : own
    let row = mine ? linked!.user : null
    if (!row) {
      // The Wix site's own website under this login (never another business's).
      const info = await wixAppInstance(pending.instanceId).catch(() => null)
      const rowId = (await siteForWix(realClerk, open, pending.instanceId, host(info?.site?.url))).id
      row = rowId === open.id ? open : await db.user.findUnique({ where: { id: rowId } })
    }
    if (!row) throw new Error("no website row for this Wix site")

    const r = await attachWix(row, pending.instanceId)
    const res = !r.ok
      ? done(`/dashboard?ask=site&connect_error=${encodeURIComponent(r.error)}`)
      : r.to === "pricing" ? done(r.url)
      : r.note ? done(`/dashboard?ask=site&connect_error=${encodeURIComponent(r.note)}`)
      : done(`/dashboard?ask=site&connected=wix${r.first ? "&payoff=site" : ""}`)
    const target = r.ok ? r.rowId : row.id
    if (target !== open.id) {
      if (target === own.id) res.cookies.delete(SITE_COOKIE)
      else res.cookies.set(SITE_COOKIE, target, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 })
    }
    return res
  } catch (e) {
    console.error("[wix finish]", e instanceof Error ? e.message : e)
    return done(`/dashboard?ask=site&connect_error=${encodeURIComponent("I couldn’t finish connecting your Wix site. Open Agent Winnie from your Wix dashboard (Apps) to try again.")}`)
  }
}

export async function GET(req: NextRequest) {
  return finish(req, false)
}

export async function POST(req: NextRequest) {
  // The confirming tap must come from our own page (the pending cookie is SameSite=Lax as well).
  const origin = req.headers.get("origin")
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  if (origin && origin !== new URL(base).origin && origin !== req.nextUrl.origin) return NextResponse.redirect(new URL("/wix/connect", base), 303)
  return finish(req, true)
}
