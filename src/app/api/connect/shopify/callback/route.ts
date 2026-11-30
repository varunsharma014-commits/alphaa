import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { currentUser } from "@/lib/connector/user"
import { saveAgentSettings } from "@/lib/agent/settings"
import { encryptSecret } from "@/lib/checks/bing-webmaster"
import { isShopDomain, shopifyActiveSubscriptions, shopifyExchange, shopifyProfile, shopifySetup, verifyShopifyHmac } from "@/lib/connector/shopify"
import { applyShopifySubscriptions, shopifyPricingUrl } from "@/lib/connector/shopify-billing"
import { hasPaidPlan } from "@/lib/billing"
import { platformAvailability } from "@/lib/connector/availability"
import { forgetReturn, landing, recallReturn } from "@/lib/connect-return"
import { startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"

export const dynamic = "force-dynamic"

// GET /api/connect/shopify/callback?code&hmac&shop&state&timestamp
// Shopify sends the owner back here after they approve the app.
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  // Back to the page that started it (lib/connect-return.ts), else the Briefing's website thread.
  let ret: string | null = null
  const back = (params: Record<string, string>) => forgetReturn(NextResponse.redirect(new URL(landing(ret, "/dashboard?ask=site", params), base)))
  const fail = (msg: string) => back({ connect_error: msg })

  const q = req.nextUrl.searchParams
  if (q.get("error")) return fail(q.get("error_description") || "Shopify didn't approve the connection.")

  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL(`/login?redirect_url=${encodeURIComponent(`/api/connect/shopify/start?shop=${encodeURIComponent(q.get("shop") ?? "")}`)}`, base))
  ret = recallReturn(req.cookies, user.id)
  if (!platformAvailability().shopify) return back({ connect: "shopify-unavailable" })

  const shop = q.get("shop")
  const code = q.get("code")
  if (!isShopDomain(shop) || !code) return fail("Shopify sent back an incomplete answer. Please try connecting again.")
  if (!verifyShopifyHmac(q)) return fail("I couldn’t confirm that answer came from Shopify. Nothing changed. Try connecting again.")

  let state: { userId?: string; shop?: string } = {}
  try {
    state = JSON.parse(Buffer.from(q.get("state") ?? "", "base64url").toString("utf8"))
  } catch {
    /* handled below */
  }
  if (state.userId !== user.id || state.shop !== shop) {
    return fail("This Shopify connection was started from a different account or store. Please start again from Alphaa.")
  }

  try {
    const tokens = await shopifyExchange(shop, code)
    const setup = await shopifySetup(shop, tokens.accessToken)
    if ("error" in setup) return fail(setup.error)

    // One website per account: connecting Shopify replaces any WordPress connection.
    await saveAgentSettings(user.id, {
      wp: undefined,
      site: {
        platform: "shopify",
        siteUrl: setup.siteUrl,
        label: shop,
        tokenEnc: encryptSecret(JSON.stringify(tokens)),
        config: setup.config,
        connectedAt: new Date().toISOString(),
      },
    })
    // Merchants arriving from the Shopify App Store skip the agent setup, so fill the
    // website from the store when the profile has none (stored without protocol).
    // A website added for this store (lib/connector/shopify-sites.ts) starts as the bare
    // *.myshopify.com address; use the storefront domain and the store's name.
    const storeHost = setup.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
    if (!user.websiteUrl || user.websiteUrl === shop || !user.businessName?.trim()) {
      await db.user.update({
        where: { id: user.id },
        data: {
          ...(!user.websiteUrl || user.websiteUrl === shop ? { websiteUrl: storeHost } : {}),
          ...(!user.businessName?.trim() && (!user.websiteUrl || user.websiteUrl === shop) ? { businessName: setup.name } : {}),
        },
      })
    }
    // A store-only profile (no setup scan) leaves posts full of [city]-style gaps; fill what the store knows.
    if (!user.city || !user.businessType) {
      const p = await shopifyProfile(shop, tokens.accessToken)
      const data = {
        ...(!user.city && p.city ? { city: p.city } : {}),
        ...(!user.businessType && p.description ? { businessType: p.description.slice(0, 120) } : {}),
      }
      if (Object.keys(data).length) await db.user.update({ where: { id: user.id }, data })
    }
    await db.mockActivity.create({
      data: {
        userId: user.id,
        type: "site_connected",
        title: `Connected to ${shop} (Shopify)`,
        metadata: { siteUrl: setup.siteUrl, platform: "shopify", shop },
      },
    })

    // Billing (Shopify Managed Pricing): an active plan on this shop makes the account paid.
    // No plan and not already paid via Stripe / comped → Shopify's hosted plan picker instead of
    // Stripe checkout. After approving, Shopify returns the merchant to the app URL (/start),
    // which runs OAuth again and lands back here paid; app_subscriptions/update also covers it.
    let subs: Awaited<ReturnType<typeof shopifyActiveSubscriptions>> | null = null
    try {
      subs = await shopifyActiveSubscriptions(shop, tokens.accessToken)
    } catch (e) {
      console.error("[shopify callback] billing check", e instanceof Error ? e.message : e) // don't block the connection on it
    }
    if (subs) {
      const paidViaShopify = await applyShopifySubscriptions(user, shop, subs)
      const fresh = paidViaShopify ? null : await db.user.findUnique({ where: { id: user.id } })
      // Comped logins (app review) go through Shopify's plan page too, so the review sees the
      // real merchant path; on development stores the plan is free.
      if (fresh && !hasPaidPlan(fresh)) {
        return NextResponse.redirect(shopifyPricingUrl(shop))
      }
    }
    // Paid through Shopify: the store is the setup, so the dashboard opens straight away (without
    // this the layout detours through /onboarding and the "connected" confirmation is lost).
    if (!user.onboardingCompleted) {
      const now = await db.user.findUnique({ where: { id: user.id }, select: { subscriptionStatus: true, stripeSubscriptionId: true } })
      if (now && hasPaidPlan(now)) await db.user.update({ where: { id: user.id }, data: { onboardingCompleted: true } })
    }
    // Pays off right away: I check the store and line up the first fix (lib/agent/payoff.ts).
    await startPayoff(user.id, ["site"]).catch(() => null)
    void track(user.id, "connected", { what: ["site"], platform: "shopify" })
    return back({ connected: "shopify", payoff: "site" })
  } catch (e) {
    console.error("[shopify callback]", e instanceof Error ? e.message : e)
    return fail(e instanceof Error ? e.message : "Couldn't connect your Shopify store.")
  }
}
