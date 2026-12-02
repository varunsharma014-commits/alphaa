// shop/redact: erase what I hold for one Shopify store. The rules are in shopify-redact-rules.ts
// (pure, tested); this file only reads and writes. Never deletes an account row.
import { db } from "@/lib/db"
import type { AgentSettings } from "@/lib/agent/settings"
import { hasPaidPlan, isComped, shopifySubMarker } from "@/lib/billing"
import { holdsShop, redactPlan } from "./shopify-redact-rules"

const SHOP_ROWS = ["site_connected", "site_disconnected", "shopify_billing"]

/** Returns how many account rows had something of this store's removed. */
export async function redactShopifyShop(shop: string): Promise<number> {
  const rows = await db.mockActivity.findMany({
    where: {
      type: "agent_settings",
      OR: [
        { metadata: { path: ["shopifyShop"], equals: shop } },
        { metadata: { path: ["shopifyCopied", "shop"], equals: shop } },
        { metadata: { path: ["site", "config", "shop"], equals: shop } },
      ],
    },
  })
  let n = 0
  const seen = new Set<string>()
  for (const row of rows) {
    const meta = (row.metadata ?? {}) as AgentSettings
    const user = await db.user.findUnique({
      where: { id: row.userId },
      select: { id: true, email: true, websiteUrl: true, businessName: true, city: true, businessType: true, subscriptionStatus: true, stripeSubscriptionId: true },
    })
    if (!user || !holdsShop(shop, user, meta)) continue
    // A plan billed through this very store is not "some other way" (the webhook clears it first anyway).
    const paidElsewhere = isComped(user.email) || (hasPaidPlan(user) && user.stripeSubscriptionId !== shopifySubMarker(shop))
    const plan = redactPlan(shop, user, meta, { paidElsewhere })
    if (plan.settings.length) {
      const next = { ...meta } as Record<string, unknown>
      for (const k of plan.settings) delete next[k]
      await db.mockActivity.update({ where: { id: row.id }, data: { metadata: next as object } })
    }
    if (plan.profile.length) {
      await db.user.update({ where: { id: user.id }, data: Object.fromEntries(plan.profile.map((k) => [k, null])) })
    }
    if (!seen.has(user.id)) {
      seen.add(user.id)
      // Ledger rows that only say "this store was connected / billed / disconnected".
      await db.mockActivity.deleteMany({ where: { userId: user.id, type: { in: SHOP_ROWS }, metadata: { path: ["shop"], equals: shop } } })
      console.log("[shopify redact]", shop, "row", user.id, "settings:", plan.settings.join(",") || "none", "profile:", plan.profile.join(",") || "none", paidElsewhere ? "(paid another way: profile kept)" : "")
      n++
    }
  }
  return n
}
