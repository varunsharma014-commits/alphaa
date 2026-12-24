// Four plans (owner decision 2026-12-24): Free, Starter, Pro, Growth (early access).
// "none" = no plan chosen yet or a cancelled one; "free" = the free plan (no card, see lib/plan-limits.ts).
// "fullservice" is retired from sale (no subscribers ever); it stays here so any old row keeps
// working, and every gate treats it as Pro-level (lib/billing.ts hasPro).
export const PLANS = {
  NONE: "none",
  FREE: "free",
  STARTER: "starter",
  PRO: "pro",
  GROWTH: "growth",
  FULLSERVICE: "fullservice",
} as const

export const PLAN_NAMES = {
  none: "No plan",
  free: "Free",
  starter: "Starter",
  pro: "Pro",
  growth: "Growth",
  fullservice: "Pro",
} as const

// Prices set 2026-12-24 (owner decision): Free $0, Starter $29, Pro $79, Growth $199 a month; paying
// yearly = two months free (10 x the monthly price). Starter = AI search (AEO) only, Pro = everything
// except ads, Growth = Pro + ads for 2 ad accounts (early access until ads open).
// USD. `monthly` = billed monthly; `annualTotal` = what one year costs billed yearly (10 months);
// `annual` = that yearly total shown per month (rounded to the dollar).
// Checkout (api/stripe/checkout verifiedPrice) charges `annualTotal` on the yearly Stripe price.
export const PLAN_PRICES = {
  free: { monthly: 0, annual: 0, annualTotal: 0 },
  starter: { monthly: 29, annual: 24, annualTotal: 290 },
  pro: { monthly: 79, annual: 66, annualTotal: 790 },
  growth: { monthly: 199, annual: 166, annualTotal: 1990 },
  // Retired, not sold: what a legacy row paid (monthly only).
  fullservice: { monthly: 299, annual: 299, annualTotal: 3588 },
} as const

/** Months of a year you pay for when you bill yearly (12 - 2 months free). */
export const ANNUAL_MONTHS_PAID = 10
export const ANNUAL_MONTHS_FREE = 12 - ANNUAL_MONTHS_PAID

type PriceSet = Record<"starter" | "pro" | "growth", { monthly: number; annual: number; annualTotal: number }>

/**
 * Every price list we sold before 2026-12-24, newest first. Only for recognising a plan from an
 * amount a store or an old Stripe subscription still charges (Shopify Managed Pricing, Wix) until
 * the owner changes those listings. Never shown, never sold. A subscription at one of these prices
 * keeps its plan and keeps paying what it pays; it is never moved or downgraded by the code.
 */
export const LEGACY_PLAN_PRICES: readonly PriceSet[] = [
  // 2026-12-04 to 2026-12-23: Starter $299, Pro $599, Growth $999 (yearly = 15% off).
  {
    starter: { monthly: 299, annual: 254, annualTotal: 3050 },
    pro: { monthly: 599, annual: 509, annualTotal: 6110 },
    growth: { monthly: 999, annual: 849, annualTotal: 10190 },
  },
  // 2026-11-26 to 2026-12-03: Starter $99, Pro $499, Growth $799.
  {
    starter: { monthly: 99, annual: 84, annualTotal: 1010 },
    pro: { monthly: 499, annual: 424, annualTotal: 5090 },
    growth: { monthly: 799, annual: 679, annualTotal: 8150 },
  },
]

/** Growth includes ads for 2 ad accounts (Google and Meta); each extra ad account costs this (USD a month; yearly = two months free). Was $200 until 2026-12-24. */
export const EXTRA_AD_ACCOUNT_PRICE = { monthly: 49, annual: 41, annualTotal: 490 } as const

export const SUPPORT_EMAIL = "hi@agentwinnie.ai"

export const ROUTES = {
  HOME: "/",
  SCAN: "/scan",
  PRICING: "/pricing",
  HOW_IT_WORKS: "/how-it-works",
  LOGIN: "/login",
  SIGNUP: "/signup",
  ONBOARDING: "/onboarding",
  DASHBOARD: "/dashboard",
  SETTINGS: "/dashboard/settings",
} as const

export const BUSINESS_TYPES = [
  "Dentist",
  "Lawyer / Law Firm",
  "Med Spa",
  "Plumber",
  "Electrician",
  "HVAC",
  "General Contractor",
  "Real Estate Agent",
  "Restaurant",
  "Retail Store",
  "Chiropractor",
  "Physical Therapist",
  "Accountant / CPA",
  "Insurance Agent",
  "Salon / Barbershop",
  "Auto Repair",
  "Landscaping",
  "Cleaning Service",
  "Photographer",
  "SaaS / Software",
  "Marketing or Ad Agency",
  "Ecommerce / Online Store",
  "Consulting",
  "Professional Services",
  "B2B Services",
  "Agency",
  "Online Education",
  "Media / Publishing",
  "Financial Services",
  "Manufacturing",
  "Nonprofit",
  "Other",
] as const

export const AI_ENGINES = ["chatgpt", "perplexity", "google_ai", "gemini"] as const

export const SCAN_MESSAGES = [
  "I’m checking your Google listing…",
  "I’m asking ChatGPT about your business…",
  "I’m reading your website the way AI does…",
  "I’m looking at who else nearby gets named…",
  "I’m reading the answers AI gives about your area…",
  "I’m checking which sites AI quotes about you…",
  "I’m comparing you with the businesses AI recommends…",
  "I’m adding up what I found…",
]
