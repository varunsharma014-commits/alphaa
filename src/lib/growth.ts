// The Growth plan ($199/mo, $166/mo billed yearly; plans set 2026-11-26, prices 2026-12-24): everything in Pro, plus
// Google and Meta ads management for 2 ad accounts. Each additional ad account (Google or Meta) is +$49/mo ($41/mo
// billed yearly): EXTRA_AD_ACCOUNT_PRICE in lib/constants.ts. Email and lead tracking moved down
// to Pro on 2026-11-26.
//
// Ads need platform approvals (Google Ads API developer token, Meta app review). Until those
// land the plan is an early-access waitlist and nobody is charged for it: set
// NEXT_PUBLIC_GROWTH_ON_SALE=1 to open checkout (needs STRIPE_GROWTH_*_PRICE_ID on Railway).
export const GROWTH_ON_SALE = process.env.NEXT_PUBLIC_GROWTH_ON_SALE === "1"

/** Button text on every Growth card while it's a waitlist. */
export const GROWTH_CTA = GROWTH_ON_SALE ? "Get Growth" : "Join early access"

export const GROWTH_FEATURES = [
  "Everything in Pro",
  "Google and Meta ads built and tuned every week, for 2 ad accounts, when ads open",
  "Ads aimed at people already searching for what you sell",
  "Your budget moved to the ads that bring calls and bookings",
  "Up to 5 business locations",
  "Nothing spends until you approve it. Your ad budget goes straight to Google and Meta, never marked up",
]
