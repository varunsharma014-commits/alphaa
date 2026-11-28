// Deterministic creative checks (pure, no I/O), run BEFORE the AI review (a candidate that fails
// never reaches it) and AFTER it (the winner is checked again). Same claims policy as the ads
// (lib/gads/rules.ts copyProblem: superlatives, numbers only from the facts, the owner's banned
// words while a writer runs under lib/guardrails.ts, emoji, placeholders, all caps).
// Unit-tested in scripts/test-creative.ts.
import { copyProblem } from "@/lib/gads/rules"

/** Every number a line may use: the ones in the facts (same as lib/ad-strategy/rules.ts). */
export const numbersFrom = (...texts: (string | null | undefined)[]) =>
  new Set(texts.filter(Boolean).join("\n").match(/\d[\d,.]*/g)?.map((x) => x.replace(/[,.]+$/, "").replace(/,/g, "")) ?? [])

export const wordsOf = (s: string) => s.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))

const CLICKBAIT = /\b(you won'?t believe|won’t believe|this changes everything|the secret (to|of)|secret to|shocking|mind[- ]?blowing|jaw[- ]?dropping|one weird trick|this one trick|what happens next|insane|crazy results|must[- ]see)\b/i
const HYPE = /\b(unlock|unleash|elevate|supercharge|game[- ]?chang\w*|next[- ]level|level up|seamless\w*|revolutioni[sz]\w*|cutting[- ]edge|synerg\w*|the power of|dive into|discover how|everything you need|ultimate|skyrocket|turbocharge|empower\w*)\b/i
const LABEL = /^(our (latest|new|weekly|monthly|spring|summer|fall|autumn|winter|holiday|big)\b|introducing|announcing|tips for|a guide to|all about|why you should|check out|news:|update:|happy (monday|tuesday|wednesday|thursday|friday|weekend))\b/i
/** A yes/no question opener is the vague kind ("Does AI have your hours wrong?"); naming the pain works better. */
const YESNO = /^(does|do|did|is|are|was|were|can|could|have|has|had|will|would|should|shall|may|might)\b/i
const WEAK_OPENER = /^(looking for|are you looking|did you know|in today'?s|in today’s|we'?re (so )?(excited|thrilled|proud)|we’re (so )?(excited|thrilled|proud)|happy (monday|tuesday|wednesday|thursday|friday|weekend)|how to\b|here are \d|here'?s why|attention|hey everyone)/i

export type CheckCtx = {
  /** Numbers allowed (from the facts, topic and context). */
  allowed: Set<string>
  /** The business's own name (may contain "Best" or a number). */
  brand?: string | null
}

/** Why a 4-5 word image headline can't run (empty = fine). */
export function headlineProblems(h: string, ctx: CheckCtx, o: { min?: number; max?: number; maxChars?: number } = {}): string[] {
  const t = h.trim()
  const min = o.min ?? 4, max = o.max ?? 5
  const out: string[] = []
  const n = wordsOf(t).length
  if (!t) return ["empty"]
  if (n < min || n > max) out.push(min === max ? `${n} words, needs ${min}` : `${n} words, needs ${min} to ${max}`)
  const claim = copyProblem(t, o.maxChars ?? 60, ctx.allowed, true, ctx.brand)
  if (claim) out.push(claim)
  if (CLICKBAIT.test(t)) out.push("clickbait")
  if (HYPE.test(t)) out.push("hype word")
  if (LABEL.test(t)) out.push("a topic label, not a hook")
  if (/\?\s*$/.test(t) && YESNO.test(t)) out.push("vague yes/no question: name the reader's pain instead")
  if (/#\w/.test(t)) out.push("hashtag")
  if (/[:;]/.test(t)) out.push("two ideas in one headline")
  return out
}

/** Why a first line (the hook above the fold) can't run. */
export function hookProblems(line: string, ctx: CheckCtx, o: { maxChars?: number } = {}): string[] {
  const t = line.trim()
  if (!t) return ["empty"]
  const out: string[] = []
  if (t.includes("\n")) out.push("more than one line")
  const claim = copyProblem(t, o.maxChars ?? 140, ctx.allowed, false, ctx.brand)
  if (claim) out.push(claim)
  if (CLICKBAIT.test(t)) out.push("clickbait")
  if (HYPE.test(t)) out.push("hype word")
  if (WEAK_OPENER.test(t)) out.push("weak opener")
  if (/#\w/.test(t)) out.push("hashtag")
  return out
}

/** Why an ad line (Google headline/description, Meta headline) can't run: the ads claims check plus hype/clickbait. */
export function adLineProblems(line: string, max: number, ctx: CheckCtx, headline: boolean): string[] {
  const t = line.trim()
  const out: string[] = []
  const claim = copyProblem(t, max, ctx.allowed, headline, ctx.brand)
  if (claim) out.push(claim)
  if (CLICKBAIT.test(t)) out.push("clickbait")
  if (HYPE.test(t)) out.push("hype word")
  return out
}

/** Body text (after the hook): numbers and claims only (it can be long). */
export function bodyProblems(body: string, ctx: CheckCtx): string[] {
  const out: string[] = []
  for (const line of body.split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
    // Hashtag lines and long lines are fine here; judge the words.
    const clean = line.replace(/#[\p{L}\p{N}_]+/gu, "").trim()
    if (!clean) continue
    const claim = copyProblem(clean, 2000, ctx.allowed, false, ctx.brand)
    if (claim && claim !== "all capitals" && claim !== "emoji") out.push(`${claim}: “${clean.slice(0, 60)}”`)
  }
  return out
}

/** The first line of a post (its hook). */
export const firstLine = (text: string) => text.trim().split(/\n/)[0]?.trim() ?? ""

/** Swap a post's first line for another hook, keeping everything after it. */
export function withHook(text: string, hook: string, oldHook?: string | null): string {
  const t = text.trim()
  if (oldHook && t.startsWith(oldHook.trim())) return `${hook.trim()}${t.slice(oldHook.trim().length)}`
  const i = t.indexOf("\n")
  return i < 0 ? hook.trim() : `${hook.trim()}${t.slice(i)}`
}
