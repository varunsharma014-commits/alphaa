// Wix Billing: site owners who add Alphaa from the Wix App Market pay for Starter / Pro / Growth
// through Wix (App Market guideline: every app that collects money uses the Wix Billing System).
// The plans live in the Wix app dashboard, Wix hosts the pricing + checkout page
// (wixUpgradeUrl), and we only read the result: Get App Instance (`isFree`,
// `billing.packageName`) plus the Paid Plan webhooks.
//
// Paid state mirrors Shopify's, with no schema change: User.stripeSubscriptionId =
// "wix:<instanceId>", subscriptionStatus "active", plan starter|pro|growth (wixPlanFor).
// A live Stripe subscription is never overwritten, and Stripe webhooks never match the marker.
import { db } from "@/lib/db"
import { getAgentSettings, type AgentSettings } from "@/lib/agent/settings"
import { hasStripePlan, isPausedPlan, wixBilledInstance, wixSubMarker } from "@/lib/billing"
import { wixAppInstance } from "@/lib/connector/wix"
import { isInstanceId, wixPlanNow, type WixInstanceInfo, type WixPlanNow } from "@/lib/connector/wix-app"

type BillingUser = { id: string; email: string; stripeSubscriptionId: string | null; subscriptionStatus: string; plan?: string | null }

/** The Wix install a set of agent settings belongs to: connected now, or linked before the app was removed. */
export function wixInstanceOf(s: Pick<AgentSettings, "site" | "wixInstance">): string | null {
  if (s.site?.platform === "wix" && isInstanceId(s.site.config?.instanceId)) return s.site.config.instanceId
  return isInstanceId(s.wixInstance) ? s.wixInstance : null
}

/** Every website row linked to this Wix install (normally one: attachWix refuses a second login). */
export async function wixRowsFor(instanceId: string): Promise<{ userId: string; rowId: string; settings: AgentSettings }[]> {
  if (!isInstanceId(instanceId)) return []
  const rows = await db.mockActivity.findMany({
    where: {
      type: "agent_settings",
      OR: [{ metadata: { path: ["site", "config", "instanceId"], equals: instanceId } }, { metadata: { path: ["wixInstance"], equals: instanceId } }],
    },
    orderBy: { createdAt: "desc" },
  })
  const seen = new Set<string>()
  const out: { userId: string; rowId: string; settings: AgentSettings }[] = []
  for (const row of rows) {
    const settings = (row.metadata ?? {}) as AgentSettings
    if (seen.has(row.userId) || wixInstanceOf(settings) !== instanceId) continue
    seen.add(row.userId)
    out.push({ userId: row.userId, rowId: row.id, settings })
  }
  // A row that is connected right now comes before one that only remembers the install.
  return out.sort((a, b) => Number(b.settings.site?.platform === "wix") - Number(a.settings.site?.platform === "wix"))
}

/**
 * The Wix install an account buys its plan through, or null. These accounts are never offered
 * Stripe checkout or our own prices: every upgrade button opens Wix's pricing page. Someone who
 * already pays us through Stripe and later connects a Wix site keeps managing that plan in Stripe.
 */
export async function wixMerchantInstance(user: { id: string; stripeSubscriptionId: string | null; subscriptionStatus: string }): Promise<string | null> {
  const billed = wixBilledInstance(user)
  if (billed) return billed
  if (hasStripePlan(user) || isPausedPlan(user)) return null
  const s = await getAgentSettings(user.id)
  if (s.site?.platform === "wix") return wixInstanceOf(s)
  // Linked from Wix and not moved to another website platform since (survives the app being removed).
  return !s.site && !s.wp ? wixInstanceOf(s) : null
}

async function clearWixPaidUser(userId: string, instanceId: string, reason: string) {
  // Conditional on the marker, so a Stripe checkout that landed meanwhile is left alone.
  const { count } = await db.user.updateMany({
    where: { id: userId, stripeSubscriptionId: wixSubMarker(instanceId) },
    data: { stripeSubscriptionId: null, subscriptionStatus: "cancelled", plan: "none" },
  })
  if (count) {
    await db.mockActivity.create({ data: { userId, type: "wix_billing", title: `Wix plan ended (${reason})`, metadata: { instanceId, status: "CANCELLED", reason } } })
  }
}

/** App removed / plan expired: everyone billed through this install loses Wix-paid state. The account stays. */
export async function clearWixPaid(instanceId: string, reason: string): Promise<number> {
  const users = await db.user.findMany({ where: { stripeSubscriptionId: wixSubMarker(instanceId) }, select: { id: true } })
  for (const u of users) await clearWixPaidUser(u.id, instanceId, reason)
  return users.length
}

/**
 * Bring one account in step with what Wix says this install pays for.
 * Returns true when the account is now paid through Wix.
 */
export async function applyWixPlan(user: BillingUser, instanceId: string, info: WixInstanceInfo): Promise<boolean> {
  const now = wixPlanNow(info)
  const markedHere = wixBilledInstance(user) === instanceId
  if (!now) {
    if (markedHere) await clearWixPaidUser(user.id, instanceId, "Wix reports no paid Agent Winnie plan")
    return false
  }
  if (hasStripePlan(user) || isPausedPlan(user)) return false // already paying us through Stripe
  if (markedHere && user.subscriptionStatus === "active" && (user.plan === undefined || user.plan === now.alphaaPlan)) return true
  // One install pays for one website: never let a second row claim the same marker.
  const taken = await db.user.findFirst({ where: { stripeSubscriptionId: wixSubMarker(instanceId), id: { not: user.id } }, select: { id: true } })
  if (taken) return false
  await db.user.update({ where: { id: user.id }, data: { stripeSubscriptionId: wixSubMarker(instanceId), subscriptionStatus: "active", plan: now.alphaaPlan, trialEndsAt: null } })
  await db.mockActivity.create({
    data: { userId: user.id, type: "wix_billing", title: `Plan active through Wix (${now.name})`, metadata: { instanceId, status: "ACTIVE", plan: info.instance?.billing?.packageName ?? null, alphaaPlan: now.alphaaPlan, cycle: info.instance?.billing?.billingCycle ?? null } },
  })
  // Work starts the moment the plan is on (lib/first-run.ts), once per website, in the background.
  void import("@/lib/first-run").then((m) => m.startFirstRun(user.id, "wix")).catch((e) => console.error("[wix] first run", e instanceof Error ? e.message : e))
  await import("@/lib/welcome").then((m) => m.sendPlanWelcome(user.id, { plan: now.alphaaPlan, via: "wix" })).catch((e) => console.error("[welcome] wix", e instanceof Error ? e.message : e))
  return true
}

/**
 * A plan webhook (purchased, changed, auto-renewal cancelled, reactivated…): re-read the install
 * from Wix and apply it. A cancelled plan stays paid until Wix stops reporting the package, which
 * is at the end of the paid period. Throws when Wix can't be read, so the webhook answers 500 and
 * Wix sends it again.
 */
export async function reconcileWixBilling(instanceId: string): Promise<number> {
  const rows = await wixRowsFor(instanceId)
  if (!rows.length) return 0
  const info = await wixAppInstance(instanceId)
  let n = 0
  for (const r of rows.slice(0, 1)) {
    const user = await db.user.findUnique({ where: { id: r.userId }, select: { id: true, email: true, stripeSubscriptionId: true, subscriptionStatus: true, plan: true } })
    if (user && (await applyWixPlan(user, instanceId, info))) n++
  }
  return n
}

/**
 * Ask Wix what this account's install pays for RIGHT NOW and bring the account in step. Someone
 * who buys or changes a plan on Wix's page and comes straight back must see it at once, so the
 * pages that show the plan call this on every load and the dashboard layout at most every 30 s.
 * Returns the live plan, null when Wix lists none, undefined when this isn't a Wix-billed
 * account or Wix couldn't be read (nothing is changed then).
 */
const lastSync = new Map<string, number>()
export async function syncWixPlan(user: BillingUser, o: { maxAgeMs?: number } = {}): Promise<WixPlanNow | null | undefined> {
  if (hasStripePlan(user) || isPausedPlan(user)) return undefined
  const s = await getAgentSettings(user.id)
  const instanceId = wixBilledInstance(user) ?? (s.site?.platform === "wix" || (!s.site && !s.wp) ? wixInstanceOf(s) : null)
  if (!instanceId) return undefined
  const at = lastSync.get(user.id) ?? 0
  if (o.maxAgeMs && Date.now() - at < o.maxAgeMs) return undefined
  lastSync.set(user.id, Date.now())
  try {
    const info = await wixAppInstance(instanceId)
    await applyWixPlan(user, instanceId, info)
    return wixPlanNow(info)
  } catch (e) {
    console.error("[wix billing] live plan read failed", e instanceof Error ? e.message : e)
    return undefined
  }
}
