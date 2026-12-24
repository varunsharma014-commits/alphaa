import { jobCounts } from "@/lib/plan-jobs"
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

const g = jobCounts("growth")
/** The first bullet is the computed job count (lib/plan-jobs.ts), so the card can never drift from the list. */
export const GROWTH_FEATURES = [
  `${g.jobs} jobs I do for you, across ${g.areas} areas, ${g.early} of them start when ads open`,
  "Everything in Pro",
  "Google and Meta ads for 2 ad accounts, built for your OK and tuned every week",
  "Nothing spends until you approve it. Your ad budget goes straight to Google and Meta",
  "Up to 5 locations, and 5 more people on your team",
  "Early access: nobody is charged until ads open",
]
