export const dynamic = "force-dynamic"

import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { shopifyMerchantShop, shopifyPricingUrl, syncShopifyPlan } from "@/lib/connector/shopify-billing"
import { GROWTH_ON_SALE } from "@/lib/growth"
import { getAgentSettings } from "@/lib/agent/settings"
import { EXTRA_AD_ACCOUNT_PRICE, PLAN_PRICES } from "@/lib/constants"
import { billingSummary } from "@/lib/billing-summary"
import { pageTitle } from "@/lib/page-title"
import { BillingView } from "@/components/workspace/settings/BillingView"
import { workSoFar } from "@/lib/work-so-far"
import { bannerFor } from "@/lib/retention/flow"

export const metadata = { title: pageTitle("Plan & billing") }

const NAME = { starter: "Starter", pro: "Pro", growth: "Growth" } as const

// Shopify merchants manage their plan in Shopify admin and never see Stripe (App Store rule 1.2.1).
// Growth customers billed by Stripe get an "Ad accounts" stepper (the Extra ad account add-on),
// only while Growth is on sale (NEXT_PUBLIC_GROWTH_ON_SALE). Stripe is read only here.
export default async function BillingSettingsPage() {
  const { userId } = await auth()
  if (!userId) redirect("/login")
  let user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) redirect("/dashboard")
  // Shopify stores: read the plan from Shopify on every load, so this page always shows the plan
  // the merchant is on right now (App Store rule 1.2.2), then re-read the account.
  const live = await syncShopifyPlan(user).catch(() => undefined)
  if (live !== undefined) user = (await db.user.findUnique({ where: { id: user.id } })) ?? user
  const [shop, summary, work] = await Promise.all([shopifyMerchantShop(user), billingSummary(user), workSoFar(user).catch(() => null)])
  const adAccounts = GROWTH_ON_SALE && !shop && summary.source === "stripe" && summary.plan === "growth"
    ? { extra: summary.extraAdAccounts || ((await getAgentSettings(user.id)).billing?.extraAdAccounts ?? 0), monthly: EXTRA_AD_ACCOUNT_PRICE.monthly, annual: EXTRA_AD_ACCOUNT_PRICE.annual, plan: PLAN_PRICES.growth.monthly }
    : null
  // Pause, scheduled cancel and (from day 60 on a monthly plan) the yearly offer.
  const notices = await bannerFor(user, { interval: summary.interval }).catch(() => null)
  return <BillingView data={{ summary, planName: summary.plan ? NAME[summary.plan] : null, shopifyUrl: shop ? shopifyPricingUrl(shop) : null, shopifyPlan: live ?? null, adAccounts, work, notices }} />
}
