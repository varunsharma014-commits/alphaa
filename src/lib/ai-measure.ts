// ONE primary AI number, worded the same on every surface (owner, 2026-12-01: "1 of 4 AIs name you",
// "35% answers" and "14 of 40 AI answers" on three pages read as three different results).
//   Primary:   "AI answers that name you" = "14 of 40" (every answer in my newest weekly check)
//   Secondary: "AIs that name you" = "1 of 4" (the per-AI view, detail only)
// Briefing, AI search, Where AI gets its answers, Reports, the monthly recap and the chat all use
// these labels and `answersValue`. Pure and client-safe.
export const AI_ANSWERS_LABEL = "AI answers that name you"
export const AI_ENGINES_LABEL = "AIs that name you"

export type AiAnswers = { named: number; asked: number; at: string }

/** "14 of 40" */
export const answersValue = (a: Pick<AiAnswers, "named" | "asked">) => `${a.named} of ${a.asked}`
/** "AI answers that name you: 14 of 40" (a sentence or a chat line). */
export const answersLine = (a: Pick<AiAnswers, "named" | "asked">) => `${AI_ANSWERS_LABEL}: ${answersValue(a)}`
/** Whole percent, for the detail under the number only. */
export const answersPercent = (a: Pick<AiAnswers, "named" | "asked">) => (a.asked > 0 ? Math.round((a.named / a.asked) * 100) : 0)
/** The per-AI view as detail: "1 of 4 AIs name you". */
export const enginesHint = (naming: number, checked = 4) => `${naming} of ${checked} ${AI_ENGINES_LABEL.replace("AIs that", "AIs")}`
