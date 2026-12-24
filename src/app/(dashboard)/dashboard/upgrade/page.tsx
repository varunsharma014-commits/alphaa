export const dynamic = "force-dynamic"

import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { hasPaidPlan, isComped, storeBilled } from "@/lib/billing"
import { storeMerchant, syncStorePlan } from "@/lib/connector/store-billing"
import { GROWTH_CTA, GROWTH_ON_SALE } from "@/lib/growth"
import { onGrowthWaitlist } from "@/lib/growth-waitlist"
import { realEmail } from "@/lib/sites"
import { EXTRA_AD_ACCOUNT_PRICE } from "@/lib/constants"
import { plans as PRICING_PLANS } from "@/app/(marketing)/pricing/pricing-data"
import { seatCap } from "@/lib/quota-rules"
import { promiseFor } from "@/lib/plan-limits"
import { getAgentSettings } from "@/lib/agent/settings"
import { billingSummary, planKeyOf } from "@/lib/billing-summary"
import { pageTitle } from "@/lib/page-title"
import { PlansView, type CompareRow, type PlanInfo, type PlanKey } from "@/components/workspace/settings/PlansView"

export const metadata = { title: pageTitle("Plans") }

// Moving an existing customer between plans (plans set 2026-11-26): the same three cards as the
// marketing pricing page (pricing-data.ts `plans`: Growth → Pro (Recommended) → Starter). Moving
// up switches the price on the current Stripe subscription (api/stripe/checkout, prorated), so
// nobody ends up with two subscriptions; moving down goes through billing. `?plan=pro|growth`
// rings and scrolls to that card.
export default async function UpgradePage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { userId } = await auth()
  if (!userId) redirect("/login")
  let user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) redirect("/dashboard")
  // Shopify stores and Wix sites: the store is the source of truth for the plan (Shopify App Store rule 1.2.2, Wix Billing).
  const live = await syncStorePlan(user).catch(() => undefined)
  if (live !== undefined) user = (await db.user.findUnique({ where: { id: user.id } })) ?? user
  const asked = (await searchParams).plan
  // A Shopify-billed login is shown its Shopify plan even when the address is on the comp list
  // (app review logins): the reviewer must see the plan they picked and be able to change it.
  const comped = isComped(user.email) && !storeBilled(user)
  const current = comped ? null : planKeyOf(user.plan)
  if (!hasPaidPlan(user) && !comped) redirect(`/onboarding?plan=${asked === "growth" || asked === "starter" ? asked : "pro"}`)

  const [shop, summary, settings, onList] = await Promise.all([
    storeMerchant(user),
    billingSummary(user),
    getAgentSettings(user.id).catch(() => null),
    GROWTH_ON_SALE ? Promise.resolve(false) : onGrowthWaitlist(realEmail(user.email)).catch(() => false),
  ])

  const plans: PlanInfo[] = PRICING_PLANS.map((p) => {
    const [first, ...rest] = p.features
    const inc = /^Everything in /i.test(first ?? "") ? first : null
    return { key: p.key, name: p.name, tagline: p.tagline, monthly: p.monthly, annual: p.annual, annualTotal: p.annualTotal, includes: inc, features: inc ? rest : p.features }
  })

  // Side by side, from the same promises as plan-features.ts (and the real seat caps).
  const seats = (k: PlanKey) => { const n = seatCap(k); return n > 0 ? `${n} people` : false }
  const compare: CompareRow[] = [
    { label: "Weekly AI search checks", sub: "ChatGPT, Gemini, Claude, Perplexity", values: { growth: true, pro: true, starter: true } },
    { label: "Customer questions put to AI", sub: "Every week", values: { growth: String(promiseFor("growth").questions), pro: String(promiseFor("pro").questions), starter: String(promiseFor("starter").questions) } },
    { label: "Blog posts a month", values: { growth: String(promiseFor("growth").blogsPerMonth), pro: String(promiseFor("pro").blogsPerMonth), starter: String(promiseFor("starter").blogsPerMonth) } },
    { label: "Wrong facts caught and fixed", values: { growth: true, pro: true, starter: true } },
    { label: "Business locations", values: { growth: String(promiseFor("growth").locations), pro: String(promiseFor("pro").locations), starter: String(promiseFor("starter").locations) } },
    { label: "Social posts", sub: "Facebook, Instagram, LinkedIn", values: { growth: "3 a week", pro: "3 a week", starter: "1 a week" } },
    { label: "Google posts on your listing", values: { growth: "2 a week", pro: "2 a week", starter: "1 a week" } },
    { label: "Replies to your Google reviews", values: { growth: true, pro: true, starter: true } },
    { label: "Emails to past customers", values: { growth: true, pro: true, starter: false } },
    { label: "Calls, emails and forms tracked", values: { growth: true, pro: true, starter: false } },
    { label: "Competitor benchmarking", values: { growth: true, pro: true, starter: false } },
    { label: "Team members", values: { growth: seats("growth"), pro: seats("pro"), starter: false } },
    { label: "Posts that publish on their own", values: { growth: true, pro: true, starter: false } },
    { label: "Google or Meta ads", sub: GROWTH_ON_SALE ? undefined : "When ads open", values: { growth: "2 ad accounts", pro: false, starter: false } },
    { label: "Support", values: { growth: "Priority chat", pro: "Priority chat", starter: "Email" } },
  ]

  return (
    <PlansView
      data={{
        plans,
        current,
        comped,
        billedYearly: summary.source === "stripe" && summary.interval ? summary.interval === "year" : null,
        shopifyUrl: shop?.url ?? null,
        store: shop?.store,
        shopifyPlan: live ?? null,
        growthOnSale: GROWTH_ON_SALE,
        growthJoined: onList,
        growthCta: GROWTH_CTA,
        extraAd: { monthly: EXTRA_AD_ACCOUNT_PRICE.monthly, annual: EXTRA_AD_ACCOUNT_PRICE.annual },
        extraAdsNow: summary.source === "stripe" ? summary.extraAdAccounts : settings?.billing?.extraAdAccounts ?? 0,
        asked: asked === "starter" || asked === "pro" || asked === "growth" ? asked : null,
        compare,
      }}
    />
  )
}
