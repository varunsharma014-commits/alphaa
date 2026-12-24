// schema.org Offers for the three plans, from the same numbers the pricing page shows
// (PLAN_PRICES, EXTRA_AD_ACCOUNT_PRICE). Used by the homepage SoftwareApplication, the /pricing
// Product and each /services page, so a price change can't leave stale structured data.
// Each paid offer carries both billing periods: monthly, and yearly (the yearly total, two months free). Free is a $0 offer.
// Growth is PreOrder while it's an early-access waitlist (nobody is charged until ads open).
import { EXTRA_AD_ACCOUNT_PRICE, PLAN_NAMES, PLAN_PRICES } from "@/lib/constants"
import { GROWTH_ON_SALE } from "@/lib/growth"

export type OfferPlan = "free" | "starter" | "pro" | "growth"

function spec(price: number, unit: "MONTH" | "YEAR", name: string) {
  return {
    "@type": "UnitPriceSpecification",
    name,
    price: String(price),
    priceCurrency: "USD",
    unitText: unit,
    referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: unit === "MONTH" ? "MON" : "ANN" },
  }
}

const EXTRA_AD_ACCOUNT_OFFER = {
  "@type": "Offer",
  name: "Additional ad account (Google or Meta)",
  price: String(EXTRA_AD_ACCOUNT_PRICE.monthly),
  priceCurrency: "USD",
  priceSpecification: [
    spec(EXTRA_AD_ACCOUNT_PRICE.monthly, "MONTH", "Billed monthly"),
    spec(EXTRA_AD_ACCOUNT_PRICE.annualTotal, "YEAR", `Billed yearly ($${EXTRA_AD_ACCOUNT_PRICE.annual}/month)`),
  ],
}

export function planOffer(k: OfferPlan, extra: Record<string, unknown> = {}) {
  const p = PLAN_PRICES[k]
  const growth = k === "growth"
  if (k === "free") {
    return {
      "@type": "Offer",
      name: PLAN_NAMES.free,
      price: "0",
      priceCurrency: "USD",
      priceSpecification: [spec(0, "MONTH", "Free, no card needed")],
      availability: "https://schema.org/InStock",
      url: "https://agentwinnie.ai/pricing",
      ...extra,
    }
  }
  return {
    "@type": "Offer",
    name: PLAN_NAMES[k],
    price: String(p.monthly),
    priceCurrency: "USD",
    priceSpecification: [
      spec(p.monthly, "MONTH", "Billed monthly"),
      spec(p.annualTotal, "YEAR", `Billed yearly ($${p.annual}/month)`),
    ],
    availability: growth && !GROWTH_ON_SALE ? "https://schema.org/PreOrder" : "https://schema.org/InStock",
    url: "https://agentwinnie.ai/pricing",
    ...(growth ? { addOn: EXTRA_AD_ACCOUNT_OFFER } : {}),
    ...extra,
  }
}

export const PLAN_OFFERS = (["free", "starter", "pro", "growth"] as const).map((k) => planOffer(k))
