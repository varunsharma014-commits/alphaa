import { realEmail } from "@/lib/sites"
/**
 * Where a paying customer's subscription lives. `User.stripeSubscriptionId` holds either a real
 * Stripe subscription id ("sub_…") or, for merchants billed through Shopify Managed Pricing, the
 * marker "shopify:<shop>.myshopify.com" (no schema change needed, and every paid gate/cron that
 * checks "stripeSubscriptionId not null + active/trialing" covers both). One field = one billing
 * source, so the two sides can't clobber each other: Stripe webhooks match on real sub/customer
 * ids and never see the marker; Shopify webhooks only ever clear rows carrying their marker.
 */
export const SHOPIFY_SUB_PREFIX = "shopify:"
export const shopifySubMarker = (shop: string) => `${SHOPIFY_SUB_PREFIX}${shop}`

/** The shop a Shopify-billed account pays through, or null (Stripe-billed / unpaid). */
export function shopifyBilledShop(u: { stripeSubscriptionId: string | null }): string | null {
  return u.stripeSubscriptionId?.startsWith(SHOPIFY_SUB_PREFIX) ? u.stripeSubscriptionId.slice(SHOPIFY_SUB_PREFIX.length) : null
}

/**
 * Wix App Market installs pay through the Wix Billing System (App Market guideline "Accepting
 * Payments"). Same idea as Shopify: the marker "wix:<instanceId>" (lib/connector/wix-billing.ts).
 */
export const WIX_SUB_PREFIX = "wix:"
export const wixSubMarker = (instanceId: string) => `${WIX_SUB_PREFIX}${instanceId}`

/** The Wix app instance a Wix-billed account pays through, or null. */
export function wixBilledInstance(u: { stripeSubscriptionId: string | null }): string | null {
  return u.stripeSubscriptionId?.startsWith(WIX_SUB_PREFIX) ? u.stripeSubscriptionId.slice(WIX_SUB_PREFIX.length) : null
}

/** Which app store bills this account, if one does (never Stripe then). */
export function storeBilled(u: { stripeSubscriptionId: string | null }): "shopify" | "wix" | null {
  return shopifyBilledShop(u) ? "shopify" : wixBilledInstance(u) ? "wix" : null
}

/**
 * A real, live subscription (Stripe or Shopify). Status alone isn't trusted: the column's DB default is "trialing".
 * "past_due" counts (2026-11-30): while Stripe retries a failed charge the customer keeps the app
 * and sees the "update your card" banner, instead of being sent to the pay step for a second plan.
 */
export function hasPaidPlan(u: { subscriptionStatus: string; stripeSubscriptionId: string | null }) {
  return !!u.stripeSubscriptionId && ["active", "trialing", "past_due"].includes(u.subscriptionStatus)
}

/**
 * The free plan (owner decision 2026-12-24): no card, no subscription. The account is set up, has chosen
 * "Free" (User.plan = "free"), and pays nothing. It opens the app with the Free limits in lib/plan-limits.ts
 * (one weekly check, one finished blog post a month, a hard spend cap near $1). Never true for a paying
 * account: a live subscription always wins, and checkout moves a free account to the plan it buys.
 */
export function isFreePlan(u: { plan?: string | null; subscriptionStatus: string; stripeSubscriptionId: string | null }): boolean {
  return (u.plan ?? "").toLowerCase() === "free" && !hasPaidPlan(u)
}

/** A plan the owner paused for 1 or 2 months (lib/retention): no work, no charges, data kept, the app stays open. */
export function isPausedPlan(u: { subscriptionStatus: string; stripeSubscriptionId: string | null }) {
  return !!u.stripeSubscriptionId?.startsWith("sub_") && u.subscriptionStatus === "paused"
}

/** A live subscription billed by Stripe specifically (not the Shopify or Wix marker). */
export function hasStripePlan(u: { subscriptionStatus: string; stripeSubscriptionId: string | null }) {
  return hasPaidPlan(u) && !storeBilled(u)
}

/**
 * Accounts with full access and agent work without a subscription: the owner's dogfood account,
 * plus COMP_ACCESS_EMAILS (comma-separated, e.g. Shopify/Webflow app-review logins).
 */
export const FOUNDER_EMAILS = [
  "varunsharma014@gmail.com",
  ...(process.env.COMP_ACCESS_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean),
]

/**
 * Who may open internal admin pages (all brands' usage and emails). NOT the comp list:
 * COMP_ACCESS_EMAILS holds app-store reviewer logins, who must never see other customers.
 * Extra emails via ADMIN_EMAILS (comma-separated).
 */
export const ADMIN_EMAILS = ["varunsharma014@gmail.com", ...(process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)]
export function isAdmin(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(realEmail(email).trim().toLowerCase())
}

/** Prisma OR-clauses matching comp-access rows, their extra websites included. */
export function compedEmailWhere() {
  return [
    { email: { in: FOUNDER_EMAILS } },
    ...FOUNDER_EMAILS.filter((e) => e.includes("@")).map((e) => {
      const at = e.lastIndexOf("@")
      return { AND: [{ email: { startsWith: `${e.slice(0, at)}+as-` } }, { email: { endsWith: e.slice(at) } }] }
    }),
  ]
}

/** Founder / comp-access login, including that login\'s extra websites (lib/sites.ts). */
export function isComped(email: string | null | undefined): boolean {
  return !!email && FOUNDER_EMAILS.includes(realEmail(email).trim().toLowerCase())
}

/**
 * Pro and up (plans set 2026-11-26): everything except ads. Social media (connect, post pictures,
 * Canva, posting), Google Business Profile posts, review replies and review requests, email to
 * past customers, lead tracking, more posts, up to 3 locations, auto-approve. Starter is AI
 * search (AEO) only. "fullservice" is retired from sale (no subscribers) but still reads as
 * Pro-level so any old row keeps working. Comped accounts get it too.
 */
export function hasPro(u: { plan: string; email?: string | null }): boolean {
  return /pro|full|growth/i.test(u.plan) || isComped(u.email)
}

/**
 * Growth plan ($199/mo, early access until ads open): Pro + Google and Meta ads management (ad
 * accounts, campaigns, tuning, ad budget). Email and lead tracking moved down to Pro on
 * 2026-11-26. Comped accounts get it too, so the founder and app reviewers can see every feature.
 */
export function hasGrowth(u: { plan: string; email?: string | null }): boolean {
  return /growth/i.test(u.plan) || isComped(u.email)
}

/** Ads management (Google Ads, Meta ads, ad budget): Growth only. */
export const hasAds = hasGrowth

/** Email to past customers and lead/call tracking: Pro and up since 2026-11-26 (was Growth). */
export const hasEmail = hasPro
export const hasTracking = hasPro

/**
 * Starter and up (2026-12-24, owner: every paid plan is marketing, not only AI search): social posts,
 * Google Business Profile posts and review replies, at Starter's smaller weekly count
 * (lib/plan-limits.ts promise.socialPerWeek / gbpPerWeek). Review REQUESTS, customer email, lead
 * tracking, competitor benchmarking, autopilot and more locations stay Pro and up (hasPro).
 */
export function hasMarketing(u: { plan: string; email?: string | null }): boolean {
  return /starter|pro|full|growth/i.test(u.plan) || isComped(u.email)
}
export const hasSocial = hasMarketing
export const hasGoogleProfile = hasMarketing
export const hasReviewReplies = hasMarketing

// ── Extra brands (Varun, 2026-11-17): every brand after the first on one login is 50% off ──
// Each brand is its own User row with its own subscription (lib/sites.ts). A brand gets the
// Stripe coupon EXTRA_BRAND_COUPON (50% off, forever) when the same owner already pays for
// another brand. Shopify-billed brands count as paid.
export const EXTRA_BRAND_COUPON = () => process.env.STRIPE_EXTRA_BRAND_COUPON || "EXTRA_BRAND_50"
export const EXTRA_BRAND_PERCENT = 50

export async function isExtraBrand(user: { id: string; clerkId: string }): Promise<boolean> {
  const { db } = await import("@/lib/db")
  const { ownerClerkId, sitePrefix } = await import("@/lib/sites")
  const owner = ownerClerkId(user.clerkId)
  const other = await db.user.findFirst({
    where: {
      id: { not: user.id },
      OR: [{ clerkId: owner }, { clerkId: { startsWith: sitePrefix(owner) } }],
      stripeSubscriptionId: { not: null },
      subscriptionStatus: { in: ["active", "trialing", "past_due"] },
    },
    select: { id: true },
  })
  return !!other
}
