"use client"

import { useEffect } from "react"
import { purchaseEvents, type TrackedPurchase } from "@/lib/purchase-events"

// Fires the purchase once per Checkout session: GA4 `purchase` (transaction_id = the session id)
// and Meta `Purchase` + `Subscribe` (eventID = the session id, so Meta drops a repeat), with
// the amount and currency that were really charged. The dashboard layout passes a purchase only
// until the browser reports it (POST /api/billing/purchase-tracked); localStorage covers a
// second tab. Consent: gtag and fbq exist only when this visitor allowed them
// (lib/consent-script.ts), so with no consent nothing is sent and the purchase is still marked done.
export function PurchaseTracker({ purchase }: { purchase: TrackedPurchase | null }) {
  const id = purchase?.sessionId
  useEffect(() => {
    if (!purchase || !id) return
    const key = `alphaa.purchase.${id}`
    try {
      if (localStorage.getItem(key)) return
      localStorage.setItem(key, "1")
    } catch {
      // storage unavailable: the server-side mark below still stops a repeat
    }
    let stopped = false
    let tries = 0
    const w = window as unknown as { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void }
    const fire = () => {
      if (stopped) return
      // The analytics tags load after the page is interactive: give them a moment.
      if (typeof w.gtag !== "function" && typeof w.fbq !== "function" && tries++ < 10) return void setTimeout(fire, 300)
      const ev = purchaseEvents(purchase)
      if (typeof w.gtag === "function") w.gtag("event", ev.ga4.name, ev.ga4.params)
      if (typeof w.fbq === "function") for (const m of ev.meta) w.fbq("track", m.name, m.params, { eventID: m.eventId })
      void fetch("/api/billing/purchase-tracked", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: id }), keepalive: true }).catch(() => {})
    }
    fire()
    return () => { stopped = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  return null
}
