// Creative review results, stored on the item they judged (SocialPost.creative, MetaStatic.creative,
// the ad plan's Google lines, the gbp_post_draft row). Client-safe: the UI shows "Why this works"
// chips and the runner-ups as one-tap swaps from these.
//
// v2 (2026-11-28, Varun's viral-hooks prompt merged in): two new criteria, shareSave ("would someone
// save this or DM it to a colleague?") and payoff ("does the body deliver what the hook promises?"),
// and new weights: attention in the first 2 seconds (scrollStop) and shares/saves are the two
// heaviest. Truth stays a hard gate. Reviews stored before v2 have no shareSave/payoff (read as unknown).
import type { Visual } from "./hooks"

export const CRITERIA = ["scrollStop", "shareSave", "clarity", "payoff", "specificity", "relevance", "voice", "truth", "platformFit"] as const
export type Criterion = (typeof CRITERIA)[number]
export type Scores = Record<Criterion, number>

/** Owner-facing chip labels. */
export const CRITERION_LABEL: Record<Criterion, string> = {
  scrollStop: "Stops the scroll",
  shareSave: "Worth saving or sending",
  clarity: "Clear in 2 seconds",
  payoff: "Delivers on the hook",
  specificity: "Specific",
  relevance: "Fits your customers",
  voice: "Sounds like you",
  truth: "True to your facts",
  platformFit: "Fits the platform",
}

/** Weights for the total (sum 1). The two heaviest: attention in the first 2 seconds, then shares/saves. */
export const WEIGHTS: Scores = { scrollStop: 0.22, shareSave: 0.2, clarity: 0.14, payoff: 0.12, specificity: 0.1, relevance: 0.1, truth: 0.06, platformFit: 0.03, voice: 0.03 }

/** The bar: below it a candidate is rejected, and if every one is, I write a new set once. Truth is a hard gate whatever the total. */
export const BAR = { total: 7, truth: 8, clarity: 7, payoff: 6 } as const

export type CreativeOption = {
  headline: string
  /** The first line (social, Google update) or primary text opener (Meta). */
  hook?: string | null
  /** The trigger key (lib/creative/hooks.ts HOOK_KEYS; older rows may hold a legacy key, read with triggerKey()). */
  hookType?: string | null
  total: number
  scores: Scores
  /** One line from the reviewer: why it works (or what holds it back). */
  why: string
  /** One-sentence picture direction + layout ("Picture idea"). */
  visual?: Visual | null
  /** Social: the body per platform this option was written with (the shared bodies of its round). */
  texts?: Partial<Record<"instagram" | "facebook" | "linkedin", string>> | null
}

export type CreativeReview = {
  v: 1 | 2
  at: string
  /** social | google_post | meta_static | google_rsa | script */
  channel: string
  model: string
  /** The winner. */
  picked: CreativeOption
  /** "Why I picked this headline", one line. */
  reason: string
  /** Runner-ups that passed every check, best first (max 3): the "Try another headline" swaps. */
  options: CreativeOption[]
  /** The winner itself is under the bar (nothing better came back after the one rewrite). */
  belowBar: boolean
  /** All of the first set was under the bar, so I wrote a new set once. */
  regenerated: boolean
  /** How many candidates the code checks or the review threw out. */
  rejected: number
  /** The winner's trigger was picked over a slightly higher score because the brand used it less this week. */
  rotated?: boolean
  /** "Improve this post": a better version waiting for the owner's pick (never applied on its own). */
  improved?: { text: string; headline: string; imageId: string | null; texts?: CreativeOption["texts"]; review: Omit<CreativeReview, "improved"> ; at: string } | null
}

const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : null)

/** Weighted total. A criterion an older review didn't score is left out and the rest re-normalised. */
export const weighted = (s: Partial<Scores>) => {
  let sum = 0, w = 0
  for (const k of CRITERIA) { const v = num(s[k]); if (v === null) continue; sum += v * WEIGHTS[k]; w += WEIGHTS[k] }
  return w ? Math.round((sum / w) * 10) / 10 : 0
}
export const passesBar = (o: { total: number; scores: Partial<Scores> }) =>
  o.total >= BAR.total && (num(o.scores.truth) ?? 0) >= BAR.truth && (num(o.scores.clarity) ?? 0) >= BAR.clarity && (num(o.scores.payoff) ?? BAR.payoff) >= BAR.payoff

/** The chips worth showing: the strongest criteria of the winner (truth always shown when it is high). shareSave is shown on its own. */
export function topChips(o: CreativeOption, n = 3): { label: string; score: number }[] {
  const has = CRITERIA.filter((k) => k !== "shareSave" && num(o.scores[k]) !== null)
  const ranked = [...has].sort((a, b) => (o.scores[b] ?? 0) - (o.scores[a] ?? 0) || WEIGHTS[b] - WEIGHTS[a])
  const pick = ranked.slice(0, n)
  if (!pick.includes("truth") && (o.scores.truth ?? 0) >= 9 && pick.length) pick[pick.length - 1] = "truth"
  return pick.map((k) => ({ label: CRITERION_LABEL[k], score: o.scores[k] }))
}
