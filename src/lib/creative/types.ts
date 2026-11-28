// Creative review results, stored on the item they judged (SocialPost.creative, MetaStatic.creative,
// the ad plan's Google lines, the gbp_post_draft row). Client-safe: the UI shows "Why this works"
// chips and the runner-ups as one-tap swaps from these.

export const CRITERIA = ["scrollStop", "clarity", "specificity", "relevance", "voice", "truth", "platformFit"] as const
export type Criterion = (typeof CRITERIA)[number]
export type Scores = Record<Criterion, number>

/** Owner-facing chip labels. */
export const CRITERION_LABEL: Record<Criterion, string> = {
  scrollStop: "Stops the scroll",
  clarity: "Clear in 2 seconds",
  specificity: "Specific",
  relevance: "Fits your customers",
  voice: "Sounds like you",
  truth: "True to your facts",
  platformFit: "Fits the platform",
}

/** Weights for the total (sum 1). Scroll-stop and 2-second clarity matter most (owner's rule). */
export const WEIGHTS: Scores = { scrollStop: 0.22, clarity: 0.2, specificity: 0.15, relevance: 0.15, voice: 0.08, truth: 0.1, platformFit: 0.1 }

/** The bar: below it a candidate is rejected, and if every one is, I write a new set once. */
export const BAR = { total: 7, truth: 8, clarity: 7 } as const

export type CreativeOption = {
  headline: string
  /** The first line (social, Google update) or primary text opener (Meta). */
  hook?: string | null
  hookType?: string | null
  total: number
  scores: Scores
  /** One line from the reviewer: why it works (or what holds it back). */
  why: string
}

export type CreativeReview = {
  v: 1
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
  /** "Improve this post": a better version waiting for the owner's pick (never applied on its own). */
  improved?: { text: string; headline: string; imageId: string | null; review: Omit<CreativeReview, "improved"> ; at: string } | null
}

export const weighted = (s: Scores) => Math.round(CRITERIA.reduce((a, k) => a + (s[k] ?? 0) * WEIGHTS[k], 0) * 10) / 10
export const passesBar = (o: { total: number; scores: Scores }) => o.total >= BAR.total && o.scores.truth >= BAR.truth && o.scores.clarity >= BAR.clarity

/** The three chips worth showing: the strongest criteria of the winner (truth always shown when it is high). */
export function topChips(o: CreativeOption, n = 3): { label: string; score: number }[] {
  const ranked = [...CRITERIA].sort((a, b) => (o.scores[b] ?? 0) - (o.scores[a] ?? 0) || WEIGHTS[b] - WEIGHTS[a])
  const pick = ranked.slice(0, n)
  if (!pick.includes("truth") && o.scores.truth >= 9) pick[n - 1] = "truth"
  return pick.map((k) => ({ label: CRITERION_LABEL[k], score: o.scores[k] }))
}
