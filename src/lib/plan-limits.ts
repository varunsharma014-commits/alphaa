// ONE table of what each plan includes and what it may cost us. Everything that limits a plan
// reads from here: the per-period work quotas (lib/quota-rules.ts), the AI and search-data spend
// caps, how many questions are tracked, how many blog days there are, locations, team seats.
// Owner decision 2026-12-24: Free $0, Starter $29, Pro $79, Growth $199 (prices: lib/constants.ts).
//
// Pure: no database, safe to import anywhere (scripts/test-plan-limits.ts imports it).
//
// How the cost ceilings hold (cost to serve per customer per month in a normal month, our own estimate,
// see docs/pricing-dec24-rollout.md; owner, 2026-12-24): Free $1 (hard cap), Starter $10, Pro $24,
// Growth $45. Every plan is marketing, not only AI search (Starter writes social, Google posts and review
// replies at a small weekly count). The levers are the spend caps (ai_cost_usd, data_usd), the count caps
// (engine_check, image_gen), the promised counts, and cheaper models for routine writing
// (lib/model-route.ts). Features are not removed to hit the targets.
import type { Limits, QuotaKind } from "@/lib/quota-rules"

export type PlanKey = "none" | "free" | "starter" | "pro" | "growth"

/** "pro", "Pro (yearly)", "fullservice", "free", "none"… → the plan row to use. Unknown = none. */
export function planKey(plan: string | null | undefined): PlanKey {
  const p = (plan ?? "").toLowerCase()
  if (/growth/.test(p)) return "growth"
  if (/pro|full/.test(p)) return "pro"
  if (/starter/.test(p)) return "starter"
  if (/\bfree\b/.test(p)) return "free"
  return "none"
}

type Quotas = Record<QuotaKind, Limits>

// ── Starter: the weekly marketing basics for one location ──────────────────────────────────────────────────────────────────
const STARTER: Quotas = {
  ai_cost_usd: { day: 1.5, month: 7 }, // was $10; routine writing runs on the cheaper model (lib/model-route.ts)
  search: { day: 20, month: 120 },
  data_usd: { day: 0.5, month: 1 },
  image_gen: { day: 5, month: 16 }, // 4 blog covers + 4 social pictures + regenerations
  scan: { day: 3, month: 12 },
  engine_check: { day: 80, month: 300 }, // 10 questions x 4 assistants a week is about 170 a month
  sandbox_question: { day: 20 },
  "content_piece:blog": { month: 8 }, // 4 a month promised + 4 regenerations
  "content_piece:gbp": { week: 2, month: 8 }, // 1 a week promised + 1 regeneration a week
  "content_piece:social": { week: 2, month: 8 }, // 1 a week promised + 1 regeneration a week
  "content_piece:email": { month: 2 }, // not in Starter (Pro feature); small cap only
  "content_piece:review": { day: 5, month: 60 }, // a reply drafted for every Google review (cheapest model)
  "content_piece:draft": { day: 10, month: 30 },
  "publish:social": { day: 1, week: 2, month: 8 },
  "publish:gbp": { day: 1, week: 2, month: 8 },
  "publish:site": { day: 2, month: 4 },
  ad_plan: { month: 1 },
  ad_change: { day: 5 },
  week_run: { week: 2, month: 6 },
  topic_plan: { week: 2, month: 6 }, // weekly refresh + a few on demand
  team_seat: { month: 0 }, // Starter: owner only
}

// ── Pro: everything except ads ───────────────────────────────────────────────────────────────
const PRO: Quotas = {
  ai_cost_usd: { day: 3, month: 16 }, // was $40
  search: { day: 40, month: 300 },
  data_usd: { day: 1.5, month: 5 }, // was $8
  image_gen: { day: 10, month: 50 },
  scan: { day: 5, month: 24 },
  engine_check: { day: 120, month: 600 }, // 20 questions x 4 assistants a week is about 350 a month
  sandbox_question: { day: 50 },
  "content_piece:blog": { month: 12 }, // 8 a month promised + 4 regenerations
  "content_piece:gbp": { week: 6, month: 26 }, // 4 a week + 2 regenerations
  "content_piece:social": { week: 10, month: 30 }, // 3 a week + drafts/regenerations
  "content_piece:email": { month: 8 }, // about one a month + regenerations
  "content_piece:review": { day: 10, month: 150 }, // review-drafts cron writes up to 5 a night
  "content_piece:draft": { day: 30, month: 100 },
  "publish:social": { day: 3, week: 7 }, // 3 a week written; the owner's own extras on top
  "publish:gbp": { day: 2, week: 6 }, // 4 a week + 2
  "publish:site": { day: 3, month: 10 },
  ad_plan: { month: 2 },
  ad_change: { day: 10 },
  week_run: { week: 3, month: 12 },
  topic_plan: { week: 3, month: 10 },
  team_seat: { month: 3 }, // 3 people besides the owner
}

// ── Growth: Pro + Google and Meta ads for 2 ad accounts, up to 5 locations ───────────────────────────────────────────────────────
const GROWTH: Quotas = {
  ...PRO,
  ai_cost_usd: { day: 6, month: 36 }, // was $80
  search: { day: 70, month: 450 },
  data_usd: { day: 2, month: 10 }, // was $15
  image_gen: { day: 12, month: 70 },
  engine_check: { day: 150, month: 700 },
  ad_plan: { month: 4 },
  ad_change: { day: 30 }, // per ad account in the allowance (quotas.ts multiplies)
  team_seat: { month: 5 },
}

// ── Free: no card. One weekly check of how the business shows up + one finished blog post a month ─
// Hard monthly spend cap near $1: Anthropic $0.50 (cheapest model only), search data $0.05, at most
// 20 assistant checks. Everything the free plan does not promise is 0, so no gate gap can cost us.
const ZERO: Limits = { month: 0 }
const FREE: Quotas = {
  ai_cost_usd: { day: 0.3, month: 0.5 },
  search: { day: 5, month: 20 },
  data_usd: { day: 0.03, month: 0.05 },
  image_gen: { day: 1, month: 1 }, // the cover of the monthly post
  scan: { day: 1, week: 1, month: 5 }, // the weekly check
  engine_check: { day: 8, month: 20 }, // the weekly check puts 1 question to 4 assistants: 17 a month
  sandbox_question: { day: 0 },
  // The ONE finished piece a month is a blog post OR a social post (owner picks, default blog). Each kind may be
  // made once; the pair is held to one in total by freePieceDecision (lib/quota-rules.ts). The social piece is
  // copy-only (text + picture to post yourself): publish:social stays 0.
  "content_piece:blog": { month: 1 },
  "content_piece:gbp": ZERO,
  "content_piece:social": { month: 1 },
  "content_piece:email": ZERO,
  "content_piece:review": ZERO,
  "content_piece:draft": ZERO,
  "publish:social": ZERO,
  "publish:gbp": ZERO,
  "publish:site": { month: 1 },
  ad_plan: ZERO,
  ad_change: { day: 0 },
  week_run: { week: 0 },
  topic_plan: { month: 1 },
  team_seat: ZERO,
}

// ── No plan yet (first 14 days after signup, crons only) and cancelled plans ─────────────────
const NONE: Quotas = {
  ...STARTER,
  ai_cost_usd: { day: 0.5, month: 3 },
  search: { day: 10, month: 40 },
  data_usd: { day: 0.25, month: 0.5 },
  image_gen: { day: 1, month: 2 },
  scan: { day: 2, month: 4 },
  engine_check: { day: 60, month: 200 },
  sandbox_question: { day: 5 },
  "content_piece:blog": { month: 3 },
  "content_piece:draft": { day: 5, month: 10 },
  "publish:site": { day: 1, month: 3 },
  week_run: { week: 1, month: 2 },
  topic_plan: { week: 1, month: 2 },
  team_seat: { month: 0 }, // no plan: owner only
}

export type PlanLimits = {
  /** What the plan promises, in counts. The pricing page and the agent say these numbers. */
  promise: {
    /** Customer questions put to the AI assistants every week. */
    questions: number
    /** Blog posts a month. */
    blogsPerMonth: number
    /** Days of the month a post is written on (cron/content). */
    blogDays: number[]
    /** Business locations, the first included. */
    locations: number
    /** Google AI Overview checks per scan (lib/ai-citations.ts). */
    overviews: number
    /** Weekly checks of what the assistants say (0 = none). */
    weeklyChecks: number
    /** Ad accounts included (Google and Meta together; each extra one is an add-on). */
    adAccounts: number
    /** Social posts written a week (0 = none). */
    socialPerWeek: number
    /** Google listing posts written a week (0 = none). */
    gbpPerWeek: number
    /** Replies drafted to Google reviews (every review). */
    reviewReplies: boolean
  }
  /** Work quotas and spend caps per period (lib/quota-rules.ts). QUOTAS_JSON can override a number without a deploy. */
  quotas: Quotas
}

const PRO_DAYS = [1, 4, 8, 11, 15, 18, 22, 25]

export const PLAN_LIMITS: Record<PlanKey, PlanLimits> = {
  none: { promise: { questions: 10, blogsPerMonth: 4, blogDays: [1, 8, 15, 22], locations: 1, overviews: 3, weeklyChecks: 1, adAccounts: 0, socialPerWeek: 0, gbpPerWeek: 0, reviewReplies: false }, quotas: NONE },
  free: { promise: { questions: 1, blogsPerMonth: 1, blogDays: [1], locations: 1, overviews: 1, weeklyChecks: 1, adAccounts: 0, socialPerWeek: 0, gbpPerWeek: 0, reviewReplies: false }, quotas: FREE },
  starter: { promise: { questions: 10, blogsPerMonth: 4, blogDays: [1, 8, 15, 22], locations: 1, overviews: 3, weeklyChecks: 1, adAccounts: 0, socialPerWeek: 1, gbpPerWeek: 1, reviewReplies: true }, quotas: STARTER },
  pro: { promise: { questions: 20, blogsPerMonth: 8, blogDays: PRO_DAYS, locations: 3, overviews: 5, weeklyChecks: 1, adAccounts: 0, socialPerWeek: 3, gbpPerWeek: 2, reviewReplies: true }, quotas: PRO },
  growth: { promise: { questions: 20, blogsPerMonth: 8, blogDays: PRO_DAYS, locations: 5, overviews: 5, weeklyChecks: 1, adAccounts: 2, socialPerWeek: 3, gbpPerWeek: 2, reviewReplies: true }, quotas: GROWTH },
}

/** The promised counts for a plan string ("pro", "Starter", "none"…). */
export const promiseFor = (plan: string | null | undefined) => PLAN_LIMITS[planKey(plan)].promise

// ── What it costs us (dollars a month, our own estimates: lib/ai-prices.ts, docs/pricing-dec24-rollout.md) ─
/** One question put to one other assistant (OpenAI search, Gemini grounding, Perplexity): not metered by us. */
export const ENGINE_CHECK_USD = 0.02
/** One generated image. */
export const IMAGE_USD = 0.04
/** Transactional email (weekly briefing, alerts) per customer per month. */
export const EMAIL_USD = 0.1

/** Ceilings: what each plan may cost to serve in a normal month (owner, 2026-12-24: keeps about two thirds of the price or more). */
export const COST_TARGET_USD: Record<"free" | "starter" | "pro" | "growth", number> = { free: 1, starter: 10, pro: 24, growth: 45 }

/**
 * Worst case in a month: every cap used up. Anthropic cap + other assistants at their count cap +
 * images + search data + email. A customer cannot cost us more than this (before credits, which they pay for).
 */
export function worstMonthUsd(plan: PlanKey): number {
  const q = PLAN_LIMITS[plan].quotas
  return (q.ai_cost_usd.month ?? 0) + (q.engine_check.month ?? 0) * ENGINE_CHECK_USD + (q.image_gen.month ?? 0) * IMAGE_USD + (q.data_usd.month ?? 0) + EMAIL_USD
}

/**
 * A normal month. Anthropic spend is an estimate per plan (Starter's blog-and-checks base is measured:
 * about $3.20 on one paying brand; Pro and Growth are estimates from the code). What Starter adds on top
 * of that base (social posts, Google posts, review replies) is counted from the promise with the unit costs
 * below, each an estimate on the cheaper model. Growth's base is Pro's plus the second ad account and the
 * two extra locations. The rest is counted from what the plan promises.
 */
export const SOCIAL_POST_USD = 0.15
export const GBP_POST_USD = 0.05
export const REVIEW_REPLY_USD = 0.03
/** Google reviews a small business gets in a normal month, each answered (Starter's count; Pro's is in its base). */
export const REVIEWS_PER_MONTH_TYPICAL = 8
export const SECOND_AD_ACCOUNT_USD = 3
export const EXTRA_LOCATION_USD = 2
const WEEKS_PER_MONTH = 4.3
const ANTHROPIC_BASE_USD: Record<"free" | "starter" | "pro" | "growth", number> = { free: 0.35, starter: 3.5, pro: 9.5, growth: 22 }
const DATA_TYPICAL_USD: Record<"free" | "starter" | "pro" | "growth", number> = { free: 0.03, starter: 0.3, pro: 2, growth: 3.5 }
const IMAGES_TYPICAL: Record<"free" | "starter" | "pro" | "growth", number> = { free: 1, starter: 8, pro: 30, growth: 40 }

/** Anthropic dollars in a normal month, with the working. */
export function typicalAnthropicUsd(plan: "free" | "starter" | "pro" | "growth"): number {
  const p = PLAN_LIMITS[plan].promise
  let usd = ANTHROPIC_BASE_USD[plan]
  if (plan === "starter") usd += p.socialPerWeek * WEEKS_PER_MONTH * SOCIAL_POST_USD + p.gbpPerWeek * WEEKS_PER_MONTH * GBP_POST_USD + REVIEWS_PER_MONTH_TYPICAL * REVIEW_REPLY_USD
  if (plan === "growth") usd += Math.max(0, p.adAccounts - 1) * SECOND_AD_ACCOUNT_USD + Math.max(0, p.locations - 3) * EXTRA_LOCATION_USD
  return usd
}

export function typicalMonthUsd(plan: "free" | "starter" | "pro" | "growth"): number {
  const p = PLAN_LIMITS[plan].promise
  // Weekly check: the visibility scan (4 assistants) plus the tracked questions on every assistant (paid plans only).
  const checks = plan === "free" ? 4 * WEEKS_PER_MONTH : (4 + p.questions * 4) * WEEKS_PER_MONTH
  return typicalAnthropicUsd(plan) + checks * ENGINE_CHECK_USD + IMAGES_TYPICAL[plan] * IMAGE_USD + DATA_TYPICAL_USD[plan] + EMAIL_USD
}
