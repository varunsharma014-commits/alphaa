// Which Claude model a call really uses, by the brand's plan (owner decision 2026-12-24, to hold the
// cost to serve per plan: lib/plan-limits.ts). Pure: no database, no network.
//   Free: every call runs on the cheapest model (HAIKU_5_5), whatever the code asked for.
//   Paid plans: routine writing and bookkeeping (listed below) runs on the cheapest model; anything
//   customer-facing in the weekly work (blog posts, social posts, ads, audits) keeps the model the code names.
// Only models already priced in lib/ai-prices.ts are used. MODEL_ROUTING=off turns all of this off
// without a deploy (every call then uses the model the code names).
import { BASE_PRICES } from "@/lib/ai-prices"
import { planKey } from "@/lib/plan-limits"

export const CHEAP_MODEL = "claude-haiku-5-5"

/** Usage-meter feature tags (claudeFor("…")) that are routine work: summaries, checks, short replies. */
export const ROUTINE_FEATURES: ReadonlySet<string> = new Set([
  "google-posts",
  "review-themes",
  "weekly-briefing",
  "facts",
  "approvals",
  "niche-fit",
  "customer-value",
  "competitor-intel",
  "competitor-relevance",
])

const dearer = (model: string) => {
  const a = BASE_PRICES[model]
  const b = BASE_PRICES[CHEAP_MODEL]
  // A model with no listed price is treated as dearer: never left on an unknown model for a free brand.
  return !a || a[0] + a[1] > b[0] + b[1]
}

export function routeModel(plan: string | null | undefined, feature: string | null | undefined, requested: string | undefined, env = process.env.MODEL_ROUTING): string | undefined {
  if (!requested || env === "off") return requested
  if (!dearer(requested)) return requested
  const key = planKey(plan)
  if (key === "free") return CHEAP_MODEL
  if ((key === "starter" || key === "pro" || key === "growth") && feature && ROUTINE_FEATURES.has(feature)) return CHEAP_MODEL
  return requested
}
