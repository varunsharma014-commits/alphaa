// Prompt research by intent (AEO tree 1.2 "Prompt research"). The questions I track are what AI
// assistants get asked about the business's category. A panel of only "best X" questions misses the
// ones that decide a purchase: comparisons, alternatives, price, local. This file labels a question
// by intent, ranks intents by buyer value and writes the missing kinds from the owner's own profile
// (templates, no AI, no invented facts). Pure.
export type PromptIntent = "price" | "comparison" | "alternatives" | "local" | "category" | "problem" | "brand"

/** How close to a purchase each kind of question is (5 = buying now). */
export const INTENT_VALUE: Record<PromptIntent, number> = { price: 5, comparison: 5, alternatives: 4, local: 4, category: 3, brand: 3, problem: 2 }

export function intentOf(q: string, o: { name?: string | null; city?: string | null } = {}): PromptIntent {
  const t = q.toLowerCase()
  if (o.name && t.includes(o.name.toLowerCase())) return "brand"
  if (/\b(how much|cost|price|prices|pricing|fees?|rates?|afford|cheap|quote)\b/.test(t)) return "price"
  if (/\b(vs\.?|versus|compared|difference between)\b/.test(t)) return "comparison"
  if (/\b(alternatives?|instead of|similar to|switch from)\b/.test(t)) return "alternatives"
  if ((o.city && t.includes(o.city.toLowerCase())) || /\b(near me|nearby|in my area|local)\b/.test(t)) return "local"
  if (/\b(best|top|recommend|good|reliable|trusted|who)\b/.test(t)) return "category"
  return "problem"
}

export type IntentMix = Record<PromptIntent, number>

export function intentMix(qs: string[], o: { name?: string | null; city?: string | null } = {}): IntentMix {
  const mix: IntentMix = { price: 0, comparison: 0, alternatives: 0, local: 0, category: 0, problem: 0, brand: 0 }
  for (const q of qs) mix[intentOf(q, o)]++
  return mix
}

/** Highest buyer value first; stable inside an intent. */
export function rankByBuyerValue(qs: string[], o: { name?: string | null; city?: string | null } = {}): string[] {
  return qs.map((q, i) => ({ q, i, v: INTENT_VALUE[intentOf(q, o)] })).sort((a, b) => b.v - a.v || a.i - b.i).map((x) => x.q)
}

const lower = (s: string) => s.trim().replace(/^(a|an)\s+/i, "")

/**
 * Questions for the intents the panel doesn't cover yet: price, comparison (only with a named
 * rival), alternatives (only with a named rival), local (only with a city). `rivals` are
 * competitor names the owner or my competitor scan already confirmed.
 */
export function seedMissingIntents(
  user: { businessType?: string | null; city?: string | null },
  have: string[],
  o: { rivals?: string[]; name?: string | null } = {},
): string[] {
  const type = user.businessType?.trim() ? lower(user.businessType.trim()).toLowerCase() : null
  if (!type) return []
  const city = user.city?.trim() || null
  const mix = intentMix(have, { name: o.name, city })
  const out: string[] = []
  if (!mix.price) out.push(`How much does a ${type} cost${city ? ` in ${city}` : ""}?`)
  const rival = o.rivals?.find((r) => r.trim())
  if (rival && !mix.comparison && o.name) out.push(`${o.name} vs ${rival}: which is better for a small business?`)
  if (rival && !mix.alternatives) out.push(`What are the best alternatives to ${rival}?`)
  if (city && !mix.local) out.push(`Who is a trusted ${type} in ${city}?`)
  return out.filter((q) => !have.some((h) => h.toLowerCase() === q.toLowerCase()))
}

/** Which intents the panel still lacks, for the owner-facing note ("no price questions yet"). */
export function missingIntents(qs: string[], o: { name?: string | null; city?: string | null } = {}): PromptIntent[] {
  const mix = intentMix(qs, o)
  return (["price", "comparison", "alternatives", "local"] as PromptIntent[]).filter((i) => !mix[i] && (i !== "local" || !!o.city))
}
