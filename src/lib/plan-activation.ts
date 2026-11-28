import type Stripe from "stripe"
import { db } from "@/lib/db"
import { stripe, planFromPrice, planItem, extraAdAccounts } from "@/lib/stripe"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { PLAN_PRICES } from "@/lib/constants"
import { cleanPurchase, idOf, purchaseOf, sessionProblem, type Purchase } from "@/lib/plan-activation-rules"
import { sendPlanWelcome } from "@/lib/welcome"

// ONE code path that turns a paid Checkout session into an active plan. The Stripe webhook
// (checkout.session.completed) and the return from checkout (/onboarding?paid=1&session_id=…)
// both call activateCheckoutSession(); whichever lands first does the work, the other finds
// nothing left to do. The welcome email and the purchase record belong to that first call only.

const PURCHASE_TYPE = "plan_purchase"

/**
 * Growth's ad-account allowance = 1 + the "Extra ad account" quantity on the subscription
 * (lib/ad-accounts.ts). Kept in agent settings `billing` so nothing reads Stripe on each check.
 * Only writes when the number changed or was never written; never throws.
 */
export async function saveAdAllowance(where: { stripeCustomerId: string } | { stripeSubscriptionId: string }, subscriptionId: string, extra: number) {
  try {
    const users = await db.user.findMany({ where, select: { id: true } })
    for (const u of users) {
      const cur = (await getAgentSettings(u.id)).billing
      if (cur && cur.extraAdAccounts === extra && cur.subscriptionId === subscriptionId) continue
      if (!cur && extra === 0) continue
      await saveAgentSettings(u.id, { billing: { extraAdAccounts: extra, subscriptionId, at: new Date().toISOString() } })
    }
  } catch (e) {
    console.error("[stripe] ad-account allowance", e instanceof Error ? e.message : e)
  }
}

export type Activation = { ok: boolean; plan?: string; first: boolean; userIds: string[] }

/**
 * Set the plan from a completed subscription Checkout session. Idempotent: safe to call from the
 * webhook and from the return page at the same time. `first` = this call switched the plan on.
 */
export async function activateCheckoutSession(session: Stripe.Checkout.Session, source: "webhook" | "return"): Promise<Activation> {
  const customerId = idOf(session.customer)
  const subscriptionId = idOf(session.subscription)
  if (!customerId || !subscriptionId) return { ok: false, first: false, userIds: [] }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["items.data.price.product"] })
  const trialEnd = subscription.trial_end ? new Date(subscription.trial_end * 1000) : null
  // The plan item, never the "Extra ad account" add-on (which can be listed first).
  const item = planItem(subscription.items.data)
  const plan = planFromPrice(item?.price)
  // A Shopify-billed account ("shopify:" marker, lib/billing.ts) that checks out here becomes
  // Stripe-billed; Shopify webhooks only clear rows still carrying their marker.
  const data = { stripeSubscriptionId: subscriptionId, subscriptionStatus: trialEnd ? "trialing" : "active", plan, trialEndsAt: trialEnd }

  // Rows not yet on this subscription: the database lets exactly one caller change them.
  const fresh = await db.user.findMany({ where: { stripeCustomerId: customerId, NOT: { stripeSubscriptionId: subscriptionId } }, select: { id: true } })
  const won = fresh.length ? await db.user.updateMany({ where: { id: { in: fresh.map((u) => u.id) }, NOT: { stripeSubscriptionId: subscriptionId } }, data }) : { count: 0 }
  // The webhook also refreshes rows already on it (as it always did); the return page never does.
  if (!won.count && source === "webhook") await db.user.updateMany({ where: { stripeCustomerId: customerId }, data })
  await saveAdAllowance({ stripeCustomerId: customerId }, subscriptionId, extraAdAccounts(subscription.items.data))

  const first = won.count > 0
  const userIds = fresh.map((u) => u.id)
  if (first) {
    const interval = item?.price?.recurring?.interval
    const list = plan in PLAN_PRICES ? PLAN_PRICES[plan as keyof typeof PLAN_PRICES][interval === "year" ? "annualTotal" : "monthly"] : 0
    const purchase = purchaseOf(session, plan, interval, list)
    for (const userId of userIds) {
      await recordPurchase(userId, purchase)
      // Never fail activation over an email.
      await sendPlanWelcome(userId, { plan, via: "stripe" }).catch((e) => console.error("[welcome] failed", userId, e instanceof Error ? e.message : e))
    }
  }
  return { ok: true, plan, first, userIds }
}

/**
 * Back from Stripe with ?session_id=: ask Stripe directly whether this account paid, and if so
 * switch the plan on now instead of waiting for the webhook.
 * "active" = plan is on; "pending" = Stripe has not finished yet; "no" = this session is not a payment by this account.
 */
export async function activateFromReturn(user: { id: string; stripeCustomerId: string | null }, sessionId: string): Promise<"active" | "pending" | "no"> {
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId) || !user.stripeCustomerId) return "no"
  let session: Stripe.Checkout.Session
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId)
  } catch (e) {
    console.error("[checkout] session lookup failed", sessionId, e instanceof Error ? e.message : e)
    return "pending" // Stripe unreachable: the webhook will still land
  }
  const problem = sessionProblem(session, user)
  if (problem === "pending") return "pending"
  if (problem) {
    console.warn("[checkout] return with a session that is not this account's payment", user.id, problem)
    return "no"
  }
  const done = await activateCheckoutSession(session, "return")
  // Got here before the webhook: start the first-run work now too (lib/first-run.ts; once per
  // brand, in the background, so the webhook's own start finds it already running).
  if (done.first) {
    for (const id of done.userIds) void import("@/lib/first-run").then((m) => m.startFirstRun(id, "checkout")).catch((e) => console.error("[checkout] first run", e instanceof Error ? e.message : e))
  }
  return done.ok ? "active" : "pending"
}

async function recordPurchase(userId: string, purchase: Purchase) {
  try {
    const seen = await db.mockActivity.findFirst({ where: { userId, type: PURCHASE_TYPE, metadata: { path: ["sessionId"], equals: purchase.sessionId } }, select: { id: true } })
    if (seen) return
    await db.mockActivity.create({ data: { userId, type: PURCHASE_TYPE, title: "Plan started", metadata: { ...purchase, tracked: false } } })
  } catch (e) {
    console.error("[checkout] purchase record", userId, e instanceof Error ? e.message : e)
  }
}

/** The newest purchase the browser has not reported to analytics yet (7 days at most), or null. */
export async function untrackedPurchase(userId: string): Promise<Purchase | null> {
  try {
    const row = await db.mockActivity.findFirst({
      where: { userId, type: PURCHASE_TYPE, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }, metadata: { path: ["tracked"], equals: false } },
      orderBy: { createdAt: "desc" },
      select: { metadata: true },
    })
    return cleanPurchase(row?.metadata)
  } catch {
    return null
  }
}

/** The browser fired (or was not allowed to fire) the purchase event: never offer it again. */
export async function markPurchaseTracked(userId: string, sessionId: string): Promise<boolean> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: PURCHASE_TYPE, metadata: { path: ["sessionId"], equals: sessionId } }, select: { id: true, metadata: true } })
  for (const r of rows) {
    await db.mockActivity.update({ where: { id: r.id }, data: { metadata: { ...((r.metadata as object | null) ?? {}), tracked: true, trackedAt: new Date().toISOString() } } })
  }
  return rows.length > 0
}
