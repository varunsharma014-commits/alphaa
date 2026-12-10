import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { auth, realAuth } from "@/lib/auth"
import { isShopDomain, shopifyExchange, verifyShopifyHmac } from "@/lib/connector/shopify"
import { SHOPIFY_NONCE_COOKIE, SHOPIFY_PENDING_COOKIE, attachShopify, cookieOpts, readShopifyState, sealShopifyPending } from "@/lib/connector/shopify-attach"
import { platformAvailability } from "@/lib/connector/availability"
import { forgetReturn, landing, recallReturn } from "@/lib/connect-return"

export const dynamic = "force-dynamic"

// GET /api/connect/shopify/callback?code&hmac&shop&state&timestamp
// Shopify sends the merchant back here after they approve the app. Signed in on the website the
// install was started for: connect now. Otherwise the token waits (encrypted, in their browser)
// while they sign up or sign in, and /finish connects it (lib/connector/shopify-attach.ts).
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  let ret: string | null = null
  const clear = (res: NextResponse) => { res.cookies.set(SHOPIFY_NONCE_COOKIE, "", cookieOpts(0)); return res }
  const back = (params: Record<string, string>, home = "/dashboard?ask=site") => clear(forgetReturn(NextResponse.redirect(new URL(landing(ret, home, params), base))))
  const fail = (msg: string) => back({ connect_error: msg })

  const q = req.nextUrl.searchParams
  if (q.get("error")) {
    console.error("[shopify callback] Shopify answered", q.get("error"), q.get("error_description"))
    return fail("Shopify didn’t approve the connection, so nothing changed. Open Agent Winnie from your Shopify admin to try again.")
  }
  if (!platformAvailability().shopify) return back({ connect: "shopify-unavailable" })

  const shop = q.get("shop")
  const code = q.get("code")
  if (!isShopDomain(shop) || !code) return fail("Shopify sent back an incomplete answer. Open Agent Winnie from your Shopify admin to try again.")
  if (!verifyShopifyHmac(q)) return fail("I couldn’t confirm that answer came from Shopify. Nothing changed. Try connecting again.")
  // Signed by us, not expired, for this store, and started in this browser. Anything else starts over.
  const state = readShopifyState(q.get("state"), req.cookies.get(SHOPIFY_NONCE_COOKIE)?.value)
  if (!state || state.shop !== shop) return clear(NextResponse.redirect(new URL(`/api/connect/shopify/start?shop=${encodeURIComponent(shop)}`, base)))

  let tokens: Awaited<ReturnType<typeof shopifyExchange>>
  try {
    tokens = await shopifyExchange(shop, code)
  } catch (e) {
    console.error("[shopify callback] exchange", e instanceof Error ? e.message : e)
    return fail("I couldn’t finish connecting your Shopify store. Nothing changed. Open Agent Winnie from your Shopify admin to try again.")
  }

  // The website this install was started for, if that login is still the one signed in.
  const { userId: realClerk } = await realAuth()
  const { userId: openClerk } = realClerk ? await auth() : { userId: null }
  const user = state.uid && openClerk ? await db.user.findFirst({ where: { id: state.uid, clerkId: openClerk } }) : null
  if (!user) {
    // Not signed in (a fresh App Store install), or signed in as someone else: park and finish after sign-in.
    const next = "/api/connect/shopify/finish"
    const res = NextResponse.redirect(new URL(realClerk ? next : `/signup?redirect_url=${encodeURIComponent(next)}`, base))
    res.cookies.set(SHOPIFY_PENDING_COOKIE, sealShopifyPending(shop, tokens), cookieOpts(60 * 60))
    return clear(res)
  }

  ret = recallReturn(req.cookies, user.id)
  try {
    const r = await attachShopify(user, shop, tokens)
    if (!r.ok) return fail(r.error)
    if (r.to === "pricing") return clear(forgetReturn(NextResponse.redirect(r.url)))
    // "Open app" on a store that is already connected (also where Shopify sends a merchant after a
    // plan change): the plain Briefing, not the setup chat again.
    return r.first ? back({ connected: "shopify", payoff: "site" }) : back({}, "/dashboard")
  } catch (e) {
    console.error("[shopify callback]", e instanceof Error ? e.message : e)
    return fail("I couldn’t finish connecting your Shopify store. Nothing changed. Open Agent Winnie from your Shopify admin to try again.")
  }
}
