import { pauseWindow, STAY_COUPON } from "./rules"

// Pure builders for the Stripe subscription changes the cancel flow makes (tested with mocked
// subscription objects in scripts/test-retention.ts; nothing here calls Stripe). The executor is
// ./stripe.ts. Structural types only, so tests don't need the Stripe SDK.

export type SubItem = { id: string; quantity?: number | null; current_period_end?: number | null; price: { id: string; recurring?: { interval?: string | null } | null; metadata?: Record<string, string> | null; lookup_key?: string | null } }
export type SubLike = {
  id: string
  status: string
  cancel_at_period_end?: boolean | null
  cancel_at?: number | null
  pause_collection?: { behavior?: string; resumes_at?: number | null } | null
  discounts?: (string | { id: string; coupon?: { id?: string } | null; source?: { coupon?: string | { id?: string } | null } | null })[] | null
  items: { data: SubItem[] }
  metadata?: Record<string, string> | null
}

const isAddon = (i: SubItem) => i.price.metadata?.alphaa_addon === "extra_ad_account" || !!i.price.lookup_key?.startsWith("alphaa_extra_ad_account")
export const planItemOf = (sub: SubLike, addon: (i: SubItem) => boolean = isAddon) => sub.items.data.find((i) => !addon(i))
export const intervalOf = (sub: SubLike): "month" | "year" | null => {
  const iv = planItemOf(sub)?.price.recurring?.interval
  return iv === "month" || iv === "year" ? iv : null
}
export const periodEndOf = (sub: SubLike): number | null => {
  const s = planItemOf(sub)?.current_period_end
  return typeof s === "number" ? s * 1000 : null
}

const couponIdOf = (d: NonNullable<SubLike["discounts"]>[number]): string | null => {
  if (typeof d === "string") return null
  const src = d.source?.coupon
  return d.coupon?.id ?? (typeof src === "string" ? src : src?.id) ?? null
}
/** Is our stay coupon already on the subscription? (Needs expanded discounts.) */
export const hasStayDiscount = (sub: SubLike) => (sub.discounts ?? []).some((d) => couponIdOf(d) === STAY_COUPON)

/** Add the stay coupon and keep every discount already there (e.g. the extra-brand 50%). */
export function discountParams(sub: SubLike): { discounts: ({ discount: string } | { coupon: string })[] } {
  const keep = (sub.discounts ?? []).map((d) => ({ discount: typeof d === "string" ? d : d.id }))
  return { discounts: [...keep, { coupon: STAY_COUPON }] }
}

/** Skip the next N monthly invoices: void them, collect again just before the one after. */
export function pauseParams(sub: SubLike, months: number): { pause_collection: { behavior: "void"; resumes_at: number }; window: { startsAt: number; resumesAt: number } } | null {
  const end = periodEndOf(sub)
  if (!end || intervalOf(sub) !== "month" || ![1, 2].includes(months)) return null
  const window = pauseWindow(end, months)
  return { pause_collection: { behavior: "void", resumes_at: Math.floor(window.resumesAt / 1000) }, window }
}

/** Move the plan item to another price; add-on items go (Starter has none) or follow to `addonPrice`. */
export function switchItems(sub: SubLike, targetPrice: string, addonPrice?: string | null): ({ id: string; price: string; quantity?: number } | { id: string; deleted: true })[] {
  const out: ({ id: string; price: string; quantity?: number } | { id: string; deleted: true })[] = []
  const plan = planItemOf(sub)
  if (plan && plan.price.id !== targetPrice) out.push({ id: plan.id, price: targetPrice })
  for (const i of sub.items.data) {
    if (i === plan) continue
    if (addonPrice) { if (i.price.id !== addonPrice) out.push({ id: i.id, price: addonPrice, quantity: i.quantity ?? 1 }) }
    else out.push({ id: i.id, deleted: true })
  }
  return out
}
