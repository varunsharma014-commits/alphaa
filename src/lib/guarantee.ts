// The 90-day AI Visibility Guarantee (owner decision 2026-11-30, Terms Section 5):
//   "If AI names you in fewer than 1 in 10 answers after 90 days, your next month is free."
// Precisely: over EVERY tracked answer in the customer's first 90 days on a paid plan, the business
// was named in fewer than 10%. Tracked answers = each answer ChatGPT, Gemini, Claude or Perplexity
// gave to my weekly customer-question checks (question_scan rows) and to my AI visibility checks
// (Audit engine results) in that window; an engine that returned no answer is not counted. Exactly
// 1 in 10 does not qualify; no answers recorded at all does (I owed the checks). The rule itself is
// pure: lib/proof/rules.ts guaranteeRule (tests: scripts/test-proof.ts).
// The credit is automatic: a Stripe customer credit of one month at their plan's price, once per
// customer. Merchants billed through Shopify get the same guarantee: Shopify bills them, so the
// month is credited through Shopify (a Partner Dashboard app credit); hi@agentwinnie.ai gets the to-do.
// The customer is told in the day-90 report (lib/proof/day90.ts), which every customer gets either way.
// (The old rule, until 2026-11-30: named in ANY one answer voided it, so it almost never paid.)
import { db } from "@/lib/db"
import { SUPPORT_EMAIL } from "@/lib/constants"
import { shopifyBilledShop, wixBilledInstance } from "@/lib/billing"
import { PLAN_PRICES } from "@/lib/constants"
import { planKeyOf } from "@/lib/billing-summary"
import { getStripe, planItem } from "@/lib/stripe"
import { sendAs, shell, esc } from "@/lib/connector/mail"
import { answersBetween } from "@/lib/proof/measure"
import { GUARANTEE_DAYS, GUARANTEE_ONE_IN, guaranteeRule, guaranteeWindow } from "@/lib/proof/rules"

export { GUARANTEE_DAYS }
const DAY = 86_400_000

/** What the 90 days showed, whether or not the credit applies. */
export type GuaranteeFacts = { start: Date; named: number; asked: number; scans: number; checks: number }

export type GuaranteeVerdict =
  | ({ eligible: true; amountCents: number; shop?: string; wix?: string } & GuaranteeFacts)
  | { eligible: false; reason: string; stage: "none" | "early" | "due" | "late"; facts?: GuaranteeFacts; credited?: { amountCents: number; via: "stripe" | "shopify" | "wix" } }

export async function guaranteeVerdict(userId: string): Promise<GuaranteeVerdict> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user?.stripeSubscriptionId) return { eligible: false, reason: "no subscription", stage: "none" }
  const shop = shopifyBilledShop(user)
  const wix = wixBilledInstance(user)
  if (!shop && !wix && !user.stripeCustomerId) return { eligible: false, reason: "no subscription", stage: "none" }
  const credit = await db.mockActivity.findFirst({ where: { userId, type: "guarantee_credit" }, select: { metadata: true } })
  let start: Date
  let amountCents = 0
  if (shop) {
    // Shopify Managed Pricing: the plan started when Shopify last reported it ACTIVE for this account.
    if (user.subscriptionStatus !== "active") return { eligible: false, reason: `subscription ${user.subscriptionStatus}`, stage: "none" }
    const began = await db.mockActivity.findFirst({
      where: { userId, type: "shopify_billing", metadata: { path: ["status"], equals: "ACTIVE" } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    })
    if (!began) return { eligible: false, reason: "no Shopify start date", stage: "none" }
    start = began.createdAt
    // One month of the plan Shopify bills. A store still on a pre-2026-12-04 price pays less than this:
    // the credit is issued by hand (the to-do email below), so check the store's real charge there.
    amountCents = PLAN_PRICES[planKeyOf(user.plan) ?? "starter"].monthly * 100
  } else if (wix) {
    // Wix Billing: the plan started when Wix first reported it paid for this account (lib/connector/wix-billing.ts).
    if (user.subscriptionStatus !== "active") return { eligible: false, reason: `subscription ${user.subscriptionStatus}`, stage: "none" }
    const began = await db.mockActivity.findFirst({
      where: { userId, type: "wix_billing", metadata: { path: ["status"], equals: "ACTIVE" } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    })
    if (!began) return { eligible: false, reason: "no Wix start date", stage: "none" }
    start = began.createdAt
    amountCents = PLAN_PRICES[planKeyOf(user.plan) ?? "starter"].monthly * 100
  } else {
    const sub = await getStripe().subscriptions.retrieve(user.stripeSubscriptionId)
    if (sub.status !== "active") return { eligible: false, reason: `subscription ${sub.status}`, stage: "none" }
    start = new Date(sub.start_date * 1000)
    const price = planItem(sub.items.data)?.price // the plan, not an "Extra ad account" add-on
    const unit = price?.unit_amount ?? 0
    const months = price?.recurring?.interval === "year" ? 12 * (price.recurring.interval_count ?? 1) : price?.recurring?.interval_count ?? 1
    amountCents = Math.round(unit / months)
  }
  const stage = guaranteeWindow(start)
  if (stage === "early") return { eligible: false, reason: `day ${Math.floor((Date.now() - start.getTime()) / DAY)}`, stage }
  if (stage === "late") return { eligible: false, reason: "past the guarantee window", stage }
  const end = new Date(start.getTime() + GUARANTEE_DAYS * DAY)

  // Every tracked answer in the first 90 days: weekly question scans + AI visibility checks.
  const t = await answersBetween(userId, start, end)
  const facts: GuaranteeFacts = { start, named: t.named, asked: t.asked, scans: t.scans, checks: t.checks }
  if (credit) {
    const m = credit.metadata as { amountCents?: number; via?: string } | null
    return { eligible: false, reason: "already credited", stage, facts, credited: { amountCents: m?.amountCents ?? amountCents, via: m?.via === "shopify" ? "shopify" : m?.via === "wix" ? "wix" : "stripe" } }
  }
  if (!guaranteeRule(t).applies) return { eligible: false, reason: `named in ${t.named} of ${t.asked} answers (1 in ${GUARANTEE_ONE_IN} or more)`, stage, facts }

  if (amountCents <= 0) return { eligible: false, reason: "no price", stage, facts }
  return { eligible: true, amountCents, ...facts, ...(shop ? { shop } : {}), ...(wix ? { wix } : {}) }
}

/**
 * Applies the credit if eligible. Idempotent: one credit per customer, ever. It sends the customer
 * nothing itself: the day-90 report (lib/proof/day90.ts) tells them, in the same email as their
 * before and after.
 */
export async function applyGuarantee(userId: string): Promise<GuaranteeVerdict> {
  const v = await guaranteeVerdict(userId)
  if (!v.eligible) return v
  const user = (await db.user.findUnique({ where: { id: userId } }))!
  const dollars = (v.amountCents / 100).toFixed(2).replace(/\.00$/, "")
  if (v.shop) {
    // Shopify bills this merchant, so the credit is issued in Shopify (Partner Dashboard → store →
    // app credit). Recorded first so the daily cron never applies it twice.
    await db.mockActivity.create({ data: { userId, type: "guarantee_credit", title: `Next month is free. The AI Visibility Guarantee: a $${dollars} credit is being applied through Shopify`, metadata: { amountCents: v.amountCents, start: v.start.toISOString(), checks: v.checks, named: v.named, asked: v.asked, via: "shopify", shop: v.shop, pending: true } } })
    const todo = `${user.email} (${v.shop}) qualified for the 90-day AI Visibility Guarantee (named in ${v.named} of ${v.asked} tracked answers). Issue a one-month app credit of $${dollars} in the Shopify Partner Dashboard within 5 business days.`
    await sendAs({ kind: "internal", fromName: "Agent Winnie guarantee", to: SUPPORT_EMAIL, subject: `Action: issue a $${dollars} Shopify app credit to ${v.shop}`, html: shell(`<p style="margin:0">${esc(todo)}</p>`, "Agent Winnie"), text: todo }).catch((err) => console.error("[guarantee] owner alert", err instanceof Error ? err.message : err))
  } else if (v.wix) {
    // Wix bills this site owner, so the month comes back through Wix. Recorded first so the daily cron never applies it twice.
    await db.mockActivity.create({ data: { userId, type: "guarantee_credit", title: `Next month is free. The AI Visibility Guarantee: $${dollars} is coming back to you through Wix`, metadata: { amountCents: v.amountCents, start: v.start.toISOString(), checks: v.checks, named: v.named, asked: v.asked, via: "wix", instanceId: v.wix, pending: true } } })
    const todo = `${user.email} (Wix site, app instance ${v.wix}) qualified for the 90-day AI Visibility Guarantee (named in ${v.named} of ${v.asked} tracked answers). Give back one month ($${dollars}) through Wix within 5 business days (Wix app dashboard, or Wix developer support if a refund has to be issued by Wix).`
    await sendAs({ kind: "internal", fromName: "Agent Winnie guarantee", to: SUPPORT_EMAIL, subject: `Action: give back $${dollars} to a Wix customer (guarantee)`, html: shell(`<p style="margin:0">${esc(todo)}</p>`, "Agent Winnie"), text: todo }).catch((err) => console.error("[guarantee] owner alert", err instanceof Error ? err.message : err))
  } else {
    await getStripe().customers.createBalanceTransaction(
      user.stripeCustomerId!,
      { amount: -v.amountCents, currency: "usd", description: "Agent Winnie guarantee: next month free" },
      { idempotencyKey: `alphaa-guarantee-${userId}` },
    )
    await db.mockActivity.create({ data: { userId, type: "guarantee_credit", title: `Next month is free. The AI Visibility Guarantee applied $${dollars} to your account`, metadata: { amountCents: v.amountCents, start: v.start.toISOString(), checks: v.checks, named: v.named, asked: v.asked, via: "stripe" } } })
  }
  return v
}
