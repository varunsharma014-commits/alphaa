// The analytics events for one paid checkout (pure, client-safe; fired by
// components/common/PurchaseTracker.tsx). Real plan, amount charged, currency and billing
// period: never a hard-coded price. One purchase = one transaction id = the Checkout session id.

export type TrackedPurchase = { sessionId: string; plan: string; interval: "month" | "year"; value: number; currency: string }

const NAME: Record<string, string> = { starter: "Agent Winnie Starter", pro: "Agent Winnie Pro", growth: "Agent Winnie Growth", fullservice: "Agent Winnie Full Service" }

export function purchaseEvents(p: TrackedPurchase) {
  const itemId = `${p.plan}_${p.interval === "year" ? "annual" : "monthly"}`
  const itemName = NAME[p.plan] ?? `Agent Winnie ${p.plan}`
  return {
    ga4: {
      name: "purchase",
      params: {
        transaction_id: p.sessionId,
        value: p.value,
        currency: p.currency,
        plan: p.plan,
        billing_interval: p.interval,
        items: [{ item_id: itemId, item_name: itemName, item_category: "subscription", item_variant: p.interval === "year" ? "annual" : "monthly", price: p.value, quantity: 1 }],
      },
    },
    // Meta standard events. Purchase carries the revenue (ROAS); Subscribe marks the start of a
    // paid subscription. Same eventID per event name, so a repeat is deduplicated by Meta.
    meta: [
      { name: "Purchase", eventId: `${p.sessionId}.purchase`, params: { value: p.value, currency: p.currency, content_type: "product", content_ids: [itemId], content_name: itemName, num_items: 1 } },
      { name: "Subscribe", eventId: `${p.sessionId}.subscribe`, params: { value: p.value, currency: p.currency, content_ids: [itemId], content_name: itemName, billing_interval: p.interval } },
    ],
  }
}
