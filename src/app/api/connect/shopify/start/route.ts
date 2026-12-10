import { NextRequest, NextResponse } from "next/server"
import { normalizeShop, shopifyAuthUrl, verifyShopifyHmac } from "@/lib/connector/shopify"
import { siteForShop } from "@/lib/connector/shopify-sites"
import { SHOPIFY_NONCE_COOKIE, cookieOpts, ensureRow, signShopifyState } from "@/lib/connector/shopify-attach"
import { auth, realAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { SITE_COOKIE } from "@/lib/sites"
import { platformAvailability } from "@/lib/connector/availability"
import { pickReturn, rememberReturn } from "@/lib/connect-return"

export const dynamic = "force-dynamic"

// GET /api/connect/shopify/start?shop=…&hmac=…
// The app's "App URL": an install, a plan approval or "Open app" in the Shopify admin lands here
// with a Shopify-signed query. App Store rules 2.3.2 / 2.3.4: the merchant goes STRAIGHT to
// Shopify's grant screen, before any Alphaa sign-in or sign-up (lib/connector/shopify-attach.ts).
// A signed-in owner can also start it from inside Alphaa (no hmac).
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  const q = req.nextUrl.searchParams
  const back = (params: Record<string, string>) => {
    const u = new URL("/dashboard?ask=site", base)
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
    return NextResponse.redirect(u)
  }
  if (!platformAvailability().shopify) return back({ connect: "shopify-unavailable" })

  const fromShopify = q.has("hmac")
  // A query that claims to be from Shopify but isn't signed by it is refused, not quietly accepted.
  if (fromShopify && !verifyShopifyHmac(q)) return new NextResponse("This link wasn’t signed by Shopify. Open Agent Winnie from your Shopify admin (Apps) and try again.", { status: 400 })

  const shop = normalizeShop(q.get("shop"))
  const { userId: realClerk } = await realAuth()

  if (!fromShopify) {
    // Started inside Alphaa: needs a signed-in owner.
    if (!realClerk) return NextResponse.redirect(new URL(`/login?redirect_url=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`, base))
    if (!shop) return back({ connect_error: "Open Agent Winnie from your Shopify admin (Apps, then Agent Winnie) and I’ll connect your store from there." })
  }
  if (!shop) return new NextResponse("Shopify didn’t say which store this is. Open Agent Winnie from your Shopify admin (Apps) and try again.", { status: 400 })

  // Which Alphaa website this store belongs to: the open one, or (opened from Shopify) the store's
  // own website, adding one if the open website is a different business (lib/connector/shopify-sites.ts).
  // Not signed in yet = decided after sign-up, in /finish.
  let rowId: string | null = null
  let switchTo: { id: string; own: boolean } | null = null
  if (realClerk) {
    const { userId: openClerk } = await auth()
    const user = (openClerk ? await db.user.findUnique({ where: { clerkId: openClerk } }) : null) ?? (await ensureRow(realClerk))
    if (user) {
      rowId = user.id
      if (fromShopify) {
        rowId = (await siteForShop(realClerk, user, shop)).id
        if (rowId !== user.id) switchTo = { id: rowId, own: (await db.user.count({ where: { id: rowId, clerkId: realClerk } })) > 0 }
      }
    }
  }

  const { state, nonce } = signShopifyState({ shop, uid: rowId })
  const res = NextResponse.redirect(shopifyAuthUrl(shop, state))
  res.cookies.set(SHOPIFY_NONCE_COOKIE, nonce, cookieOpts(60 * 60))
  // Started inside Alphaa: come back to that page (lib/connect-return.ts). Installs from Shopify land on the Briefing.
  if (!fromShopify && rowId) rememberReturn(res, pickReturn({ param: q.get("return"), referer: req.headers.get("referer"), appUrl: process.env.NEXT_PUBLIC_APP_URL, userId: rowId }))
  if (switchTo) {
    if (switchTo.own) res.cookies.delete(SITE_COOKIE)
    else res.cookies.set(SITE_COOKIE, switchTo.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 })
  }
  return res
}
