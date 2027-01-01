import { GROWTH_ON_SALE, GROWTH_CTA } from "@/lib/growth"
import { FREE_FEATURES, GROWTH_FEATURES, PRO_FEATURES, STARTER_FEATURES } from "@/lib/plan-features"
import { PLAN_PRICES, EXTRA_AD_ACCOUNT_PRICE, ANNUAL_MONTHS_FREE } from "@/lib/constants"

// Plans + billing FAQs, shared by the homepage, the pricing page and their structured data.
// Plans set 2026-11-26, prices 2026-12-24 (owner decision). Card order left → right: Growth (the price anchor),
// Pro (recommended), Starter. `annual` = per-month price billed yearly, `annualTotal` = the year.
export type PricingPlan = {
  key: "starter" | "pro" | "growth"
  name: string
  monthly: number
  annual: number
  annualTotal: number
  /** One line: who it's for. */
  tagline: string
  description: string
  highlight: boolean
  badge?: string
  features: string[]
  cta: string
  /** Early access: the in-page waitlist form (components/common/GrowthWaitlist) instead of checkout. */
  waitlist?: boolean
  /** Shown under the price, e.g. the extra ad account price. */
  extra?: { monthly: string; annual: string }
  priceId: { monthly: string; annual: string }
}

export const plans: PricingPlan[] = [
  {
    key: "growth",
    name: "Growth",
    ...PLAN_PRICES.growth,
    tagline: "Your ads too, when ads open.",
    description: "Everything in Pro, plus Google and Meta ads built and tuned every week, with no management fee on your ad budget. Early access: nobody is charged until ads open.",
    highlight: false,
    badge: GROWTH_ON_SALE ? "New" : "Early access",
    features: GROWTH_FEATURES,
    cta: GROWTH_CTA,
    waitlist: !GROWTH_ON_SALE,
    extra: {
      monthly: `+$${EXTRA_AD_ACCOUNT_PRICE.monthly}/month per additional ad account (Google or Meta)`,
      annual: `+$${EXTRA_AD_ACCOUNT_PRICE.annual}/month per additional ad account (Google or Meta), billed yearly`,
    },
    priceId: { monthly: "growth_monthly", annual: "growth_annual" },
  },
  {
    key: "pro",
    name: "Pro",
    ...PLAN_PRICES.pro,
    tagline: "All your marketing. Everything except ads.",
    description: "More of everything in Starter, plus the tools that bring customers back: review requests, customer emails and lead tracking. One plan instead of a tool and a person for each job.",
    highlight: true,
    badge: "Recommended",
    features: PRO_FEATURES,
    cta: "Get started",
    priceId: { monthly: "pro_monthly", annual: "pro_annual" },
  },
  {
    key: "starter",
    name: "Starter",
    ...PLAN_PRICES.starter,
    tagline: "The weekly marketing basics, done for you.",
    description: "Every week I write your blog posts, social post and Google post, reply to your reviews, and check what ChatGPT, Gemini, Claude and Perplexity say about you. You approve each in one tap.",
    highlight: false,
    features: STARTER_FEATURES,
    cta: "Get started",
    priceId: { monthly: "starter_monthly", annual: "starter_annual" },
  },
]

/**
 * The free plan card (owner decision 2026-12-24). Kept apart from `plans`, which are the three paid
 * plans (checkout, upgrade screen, structured data): Free has no checkout and no billing period.
 */
export const freePlan = {
  key: "free" as const,
  name: "Free",
  tagline: "See how AI talks about you.",
  description: "Every week I check what ChatGPT, Gemini, Claude and Perplexity say about your business. Every month I finish one blog post or social post for you and show you the 3 website fixes that matter most. No card.",
  features: FREE_FEATURES,
  cta: "Start free",
  href: "/signup",
  note: "No card needed",
} as const

/** Where a plan's button goes for the picked billing period. */
export const planHref = (p: PricingPlan, annual: boolean) => `/signup?plan=${p.priceId[annual ? "annual" : "monthly"]}`

export const ANNUAL_LABEL = `Annual · ${ANNUAL_MONTHS_FREE} months free`

export const billingFaqs = [
  { q: "Is there a free plan?", a: "Yes. Free is $0 with no card. Every week I check what ChatGPT, Gemini, Claude and Perplexity say about your business, and every month I finish one blog post for you to approve. Start free, and move to Starter, Pro or Growth whenever you want more done for you." },
  { q: "What is the AI Visibility Guarantee?", a: "If AI names you in fewer than 1 in 10 answers after your first 90 days on a paid plan, your next month is free. I count every answer ChatGPT, Gemini, Claude and Perplexity gave in my weekly checks over those 90 days. The checks run automatically; there's nothing to switch on. Your plan must be active at day 90. I apply the credit for you (through Shopify billing if Shopify bills you), so you don't have to ask. Once per customer." },
  { q: "Is there a discount for paying yearly?", a: `Yes, pay yearly and get ${ANNUAL_MONTHS_FREE} months free on every paid plan: Starter is $${PLAN_PRICES.starter.annualTotal.toLocaleString("en-US")} a year (about $${PLAN_PRICES.starter.annual} a month), Pro is $${PLAN_PRICES.pro.annualTotal.toLocaleString("en-US")} a year (about $${PLAN_PRICES.pro.annual} a month) and Growth is $${PLAN_PRICES.growth.annualTotal.toLocaleString("en-US")} a year (about $${PLAN_PRICES.growth.annual} a month). Yearly billing is in US dollars.` },
  { q: "What's the difference between the plans?", a: "Free is one weekly check, one finished piece a month (a blog post or a social post, your pick) and a short monthly website check. Starter is the weekly marketing basics: weekly checks of what ChatGPT, Gemini, Claude and Perplexity say, website fixes, 4 blog posts, a social post and a Google post a week, and replies to your reviews. Pro is everything except ads: more of each, plus review requests, emails to past customers and lead tracking, for up to 3 locations. Growth adds Google and Meta ads for 2 ad accounts and up to 5 locations." },
  { q: "Can I cancel anytime?", a: "Yes. Online in a minute, in Billing. No phone calls, no contracts, no exit fees." },
  { q: "Do I need technical skills?", a: "No. I write, fix and publish; you approve with one tap. If your site isn't on WordPress, I email your web person the exact change. Shopify and Webflow connections are coming soon." },
  { q: "Can I switch plans?", a: "Yes. Upgrade or downgrade anytime from your billing settings." },
  { q: "Is there a discount for more than one website?", a: "Yes. Every extra website on the same login is 50% off its plan, for as long as you keep it. Each one gets its own voice, results and marketing. Add one from the website menu in your dashboard." },
  { q: "Does Agent Winnie manage ads?", a: `On the Growth plan, $${PLAN_PRICES.growth.monthly} a month for 2 ad accounts and $${EXTRA_AD_ACCOUNT_PRICE.monthly} a month for each additional ad account (Google or Meta). Growth is in early access while Google and Meta approve ads access, so nobody is charged for it yet: join early access and I'll set you up first. Your ad budget is paid to Google and Meta directly from your own ad accounts, I never mark it up, and nothing spends until you approve it.` },
  { q: "Can I get a refund?", a: "Yes, on your first charge: if you're not satisfied, email hi@agentwinnie.ai from your account email within 7 calendar days of your first paid charge and it is refunded in full. Later charges and renewals aren't refunded; cancelling stops the next renewal. See Terms, Section 5." },
]
