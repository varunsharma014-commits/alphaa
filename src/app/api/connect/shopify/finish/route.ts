import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { auth, realAuth } from "@/lib/auth"
import { siteForShop } from "@/lib/connector/shopify-sites"
import { SHOPIFY_PENDING_COOKIE, attachShopify, cookieOpts, ensureRow, openShopifyPending } from "@/lib/connector/shopify-attach"
import { SITE_COOKIE } from "@/lib/sites"

export const dynamic = "force-dynamic"

// GET /api/connect/shopify/finish
// Second half of an install by someone who had no Alphaa login yet: Shopify's approval already
// happened and the token is parked in an encrypted cookie (callback). After sign-up or sign-in we
// connect the store to this login and open Shopify's plan page (or the app, when a plan is on).
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  const self = "/api/connect/shopify/finish"
  const pending = openShopifyPending(req.cookies.get(SHOPIFY_PENDING_COOKIE)?.value)
  const done = (to: string) => {
    const res = NextResponse.redirect(new URL(to, base))
    res.cookies.set(SHOPIFY_PENDING_COOKIE, "", cookieOpts(0))
    return res
  }
  const { userId: realClerk } = await realAuth()
  if (!realClerk) return NextResponse.redirect(new URL(pending ? `/signup?redirect_url=${encodeURIComponent(self)}` : "/login", base))
  if (!pending) return done(`/dashboard?ask=site&connect_error=${encodeURIComponent("That Shopify connection timed out. Open Agent Winnie from your Shopify admin (Apps) and I’ll connect it again.")}`)

  // A brand-new sign-up can get here before its account row exists (the Clerk webhook): make it.
  const own = await ensureRow(realClerk)
  if (!own) return NextResponse.redirect(new URL(`/login?redirect_url=${encodeURIComponent(self)}`, base))
  const { userId: openClerk } = await auth()
  const open = (openClerk && openClerk !== realClerk ? await db.user.findUnique({ where: { clerkId: openClerk } }) : null) ?? own

  try {
    // The store's own website under this login (never another business's): lib/connector/shopify-sites.ts.
    const rowId = (await siteForShop(realClerk, open, pending.shop)).id
    const row = rowId === open.id ? open : await db.user.findUnique({ where: { id: rowId } })
    if (!row) throw new Error("no website row for this store")
    const r = await attachShopify(row, pending.shop, pending.tokens)
    const res = !r.ok
      ? done(`/dashboard?ask=site&connect_error=${encodeURIComponent(r.error)}`)
      : r.to === "pricing" ? done(r.url) : done(`/dashboard?ask=site&connected=shopify${r.first ? "&payoff=site" : ""}`)
    if (row.id !== open.id) {
      if (row.clerkId === realClerk) res.cookies.delete(SITE_COOKIE)
      else res.cookies.set(SITE_COOKIE, row.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 })
    }
    return res
  } catch (e) {
    console.error("[shopify finish]", e instanceof Error ? e.message : e)
    return done(`/dashboard?ask=site&connect_error=${encodeURIComponent("I couldn’t finish connecting your Shopify store. Open Agent Winnie from your Shopify admin (Apps) to try again.")}`)
  }
}
