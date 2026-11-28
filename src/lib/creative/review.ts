// The AI review pass for every creative (social, Google updates, ad statics + copy, ad scripts):
// ONE structured Sonnet 5.5 call scores a whole batch of candidates on the rubric in
// lib/creative/types.ts; code computes the weighted total, applies the bar and picks the winner.
// `pickCreative` is the shared pipeline: deterministic checks → review → (all under the bar) one
// rewrite with the reviewer's notes → review again → winner + runner-ups, checked again in code.
// The review call is metered like every Claude call (claudeFor → usage_day ai_cost, feature
// "creative-review"), so it counts against the brand's AI ceiling.
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { claudeFor } from "@/lib/claude"
import { HEADLINE_RULES, HOOK_LINE_RULES } from "./hooks"
import { BAR, CRITERIA, passesBar, weighted, type CreativeOption, type CreativeReview, type Scores } from "./types"
import { pickRotated, type TriggerCounts } from "./rotation"

const anthropic = claudeFor("creative-review")
export const REVIEW_MODEL = "claude-sonnet-5-5"

export type Candidate = { id: string; headline: string; hook?: string | null; hookType?: string | null; /** Anything else the reviewer should see with it (a Meta headline, the script's voice-over). */ extra?: string | null }
export type Reviewed = { id: string; scores: Scores; total: number; why: string; weakness: string }

export type ReviewInput = {
  /** What is being judged, e.g. "Instagram / Facebook / LinkedIn post", "Google Business Profile update", "Meta static ad". */
  platform: string
  /** What fits on this platform, one or two sentences for the platformFit score. */
  platformNote: string
  /** "a dental clinic in Ottawa called …" */
  business: string
  facts: string
  voice?: string | null
  /** Shared text every candidate sits on (the post body), when there is one. */
  body?: string | null
  /** headline (default) = image headlines; line = one opening line each (Google updates, video openers); mixed = ads (image headlines + Google lines). */
  rules?: "headline" | "line" | "mixed"
  candidates: Candidate[]
}

const Schema = z.object({
  reviews: z.array(z.object({
    id: z.string(),
    scrollStop: z.number(), shareSave: z.number(), clarity: z.number(), payoff: z.number(), specificity: z.number(), relevance: z.number(), voice: z.number(), truth: z.number(), platformFit: z.number(),
    why: z.string().describe("Max 16 words, plain, to the business owner: why this one works (or would work)."),
    weakness: z.string().describe("Max 12 words: what holds it back, or 'none'."),
  })),
  overall: z.string().describe("One sentence: what the whole set gets wrong, for the rewrite. 'none' if nothing."),
})

/** The reviewer's prompt (also printed in docs/creative-rules.md). */
export function reviewPrompt(i: ReviewInput): string {
  return `You are a strict creative director. Review these ${i.platform} options for ${i.business}. Score EACH option from 1 to 10 on:
- scrollStop: attention in the first 2 seconds. Would this business's customer, scrolling fast, stop for it? A real pain, a real number, a surprising plain statement score high. Generic or vague scores 3 or less.
- shareSave: would someone SAVE this to come back to, or DM it to a partner, boss or colleague? Useful checks, rules of thumb, warnings and real numbers score high; announcements and plain promotion score 3 or less.
- clarity: is it understood in 2 seconds by someone who has never heard of the business? Jargon, puns, double meanings and stacked ideas score low.
- payoff: does the post (the body) deliver exactly what this hook promises? A strong hook followed by generic advice or a sales pitch that ignores it scores 4 or less.${i.body ? "" : " With no body shown, judge whether the line itself delivers what it promises."}
- specificity: concrete (a thing, a place, a time, a price, a named pain) versus vague.
- relevance: does it speak to THIS business's actual customer and what they buy?
- voice: does it sound like the business (VOICE below): plain, no hype, no agency speak?
- truth: is every claim and number supported by the FACTS? A number not in the facts = 1. A promised result the facts don't support = 4 or less. Clickbait the post doesn't deliver = 3 or less.
- platformFit: ${i.platformNote}

Calibrate: 7 means a good agency would run it as is. 9 or 10 is rare. A vague yes/no question ("Does AI have your hours wrong?") scores at most 5 on scrollStop and clarity. A label instead of a hook ("Our spring update") scores at most 3 on scrollStop. Generic AI phrasing ("game-changer", "unlock", "elevate", "in today's fast-paced world", "Are you tired of") scores at most 3 on voice and shareSave. One-word-per-line "bro-etry" scores at most 4 on platformFit.
The options were written to these rules; break any and it scores lower:
${HEADLINE_RULES.map((r, n) => `${n + 1}. ${r}`).join("\n")}
First line: ${HOOK_LINE_RULES.join(" ")}
${i.rules === "line" ? "Each option here is ONE opening line, not an image headline: rule 1 (4-5 words) does not apply; judge it as a line.\n" : i.rules === "mixed" ? "Rule 1 (4-5 words) applies only to image headlines. Ad headlines and descriptions follow their own character limits (given with each option).\n" : ""}

Return every option id exactly once, with "why" (max 16 words, plain, e.g. "Names the cost of a missed call in five words.") and "weakness" (max 12 words, or "none"), plus "overall".

FACTS (the only true things)
${i.facts}
${i.voice ? `\nVOICE\n${i.voice}\n` : ""}${i.body ? `\nTHE POST EVERY OPTION OPENS (shared body${/\n\[/.test(i.body) ? ", one per platform" : ""})\n${i.body}\n` : ""}
OPTIONS
${i.candidates.map((c) => `[${c.id}] headline: "${c.headline}"${c.hook ? ` | first line: "${c.hook}"` : ""}${c.hookType ? ` | trigger: ${c.hookType}` : ""}${c.extra ? ` | ${c.extra}` : ""}`).join("\n")}`
}

const clamp = (n: number) => Math.max(1, Math.min(10, Math.round(Number.isFinite(n) ? n : 1)))

/** One review call for the whole batch. Throws when the call fails (callers fall back to code checks only). */
export async function reviewCandidates(i: ReviewInput): Promise<{ byId: Map<string, Reviewed>; overall: string }> {
  if (!i.candidates.length) return { byId: new Map(), overall: "none" }
  const msg = await anthropic.messages.parse({
    model: REVIEW_MODEL,
    max_tokens: Math.min(24000, 3000 + i.candidates.length * 160),
    output_config: { effort: "low", format: zodOutputFormat(Schema) },
    messages: [{ role: "user", content: reviewPrompt(i) }],
  })
  const out = msg.stop_reason === "refusal" ? null : msg.parsed_output
  if (!out) throw new Error("no review")
  const ids = new Set(i.candidates.map((c) => c.id))
  const byId = new Map<string, Reviewed>()
  for (const r of out.reviews) {
    if (!ids.has(r.id) || byId.has(r.id)) continue
    const scores = Object.fromEntries(CRITERIA.map((k) => [k, clamp(r[k])])) as Scores
    byId.set(r.id, { id: r.id, scores, total: weighted(scores), why: r.why.trim().slice(0, 160), weakness: r.weakness.trim().slice(0, 120) })
  }
  return { byId, overall: out.overall.trim() }
}

export type Ranked<T> = { item: T; option: CreativeOption; pass: boolean }

/**
 * The pipeline for one winner. `first` = the writer's candidates; `regenerate(notes)` = ONE more
 * writer call with what went wrong. Null when nothing passes the code checks even after the rewrite
 * (the caller falls back to its old path).
 */
export async function pickCreative<T>(o: {
  channel: string
  review: Omit<ReviewInput, "candidates">
  first: T[]
  view: (t: T) => Omit<Candidate, "id">
  problems: (t: T) => string[]
  /** Extra notes for the rewrite that aren't about one option (e.g. the shared body broke a rule). */
  sharedProblems?: (round: T[]) => string[]
  /** The shared body this round's options open (overrides review.body). */
  bodyOf?: (round: T[]) => string | null
  regenerate?: (notes: string) => Promise<T[]>
  /** Extra stored with each option (picture direction, per-platform bodies). */
  extraOf?: (t: T) => Pick<CreativeOption, "visual" | "texts">
  /** How often each trigger won this brand's posts this week: a close, less-used trigger wins (./rotation.ts). */
  counts?: TriggerCounts | null
}): Promise<{ winner: T; review: CreativeReview | null; ranked: Ranked<T>[] } | null> {
  let rejected = 0
  const ranked: Ranked<T>[] = []
  let reviewFailed = false
  let regenerated = false

  const round = async (items: T[], tag: string): Promise<{ notes: string[] }> => {
    const notes: string[] = [...(o.sharedProblems?.(items) ?? [])]
    const ok: { t: T; c: Candidate }[] = []
    items.forEach((t, n) => {
      const p = o.problems(t)
      const c = { id: `${tag}${n + 1}`, ...o.view(t) }
      if (p.length) { rejected++; notes.push(`"${c.headline}"${c.hook ? ` / "${c.hook}"` : ""}: ${p.join(", ")}`) } else ok.push({ t, c })
    })
    if (!ok.length) return { notes }
    try {
      const r = await reviewCandidates({ ...o.review, body: o.bodyOf ? o.bodyOf(items) : o.review.body, candidates: ok.map((x) => x.c) })
      for (const { t, c } of ok) {
        const rv = r.byId.get(c.id)
        if (!rv) continue
        const option: CreativeOption = { headline: c.headline, hook: c.hook ?? null, hookType: c.hookType ?? null, total: rv.total, scores: rv.scores, why: rv.why, ...(o.extraOf?.(t) ?? {}) }
        const pass = passesBar(option)
        if (!pass) { rejected++; notes.push(`"${c.headline}" scored ${rv.total}/10: ${rv.weakness}`) }
        ranked.push({ item: t, option, pass })
      }
      if (r.overall && !/^none\.?$/i.test(r.overall)) notes.push(`Overall: ${r.overall}`)
    } catch (err) {
      console.warn("[creative] review failed:", err instanceof Error ? err.message : err)
      reviewFailed = true
      // No scores: the first option that passed the code checks wins, unscored.
      for (const { t, c } of ok) ranked.push({ item: t, option: { headline: c.headline, hook: c.hook ?? null, hookType: c.hookType ?? null, total: 0, scores: Object.fromEntries(CRITERIA.map((k) => [k, 0])) as Scores, why: "", ...(o.extraOf?.(t) ?? {}) }, pass: false })
    }
    return { notes }
  }

  const r1 = await round(o.first, "a")
  if (!reviewFailed && !ranked.some((x) => x.pass) && o.regenerate) {
    regenerated = true
    if (process.env.CREATIVE_DEBUG === "1") console.info(`[creative] ${o.channel}: rewriting after\n${Array.from(new Set(r1.notes)).join("\n")}`)
    const more = await o.regenerate(Array.from(new Set(r1.notes)).slice(0, 14).join("\n")).catch((err) => { console.warn("[creative] rewrite failed:", err instanceof Error ? err.message : err); return [] as T[] })
    if (more.length) await round(more, "b")
  }
  if (!ranked.length) return null
  // Passing ones first, then by total; ties keep the writer's order.
  const order = ranked.map((x, n) => ({ x, n })).sort((a, b) => Number(b.x.pass) - Number(a.x.pass) || b.x.option.total - a.x.option.total || a.n - b.n).map((y) => y.x)
  // After the review: the winner is checked again in code (a swap or a later edit can't sneak past).
  const clean = (x: Ranked<T>) => !o.problems(x.item).length
  const top = order.findIndex(clean)
  if (top < 0) return null
  if (reviewFailed) return { winner: order[top].item, review: null, ranked: order }
  // Weekly rotation: a passing option within the slack whose trigger this brand used less wins.
  const wi = pickRotated(order.map((x) => ({ ...x, total: x.option.total, hookType: x.option.hookType })), o.counts, (x) => clean(x))
  const win = order[wi]
  const rotated = wi !== top
  const seen = new Set([win.option.headline.toLowerCase()])
  const options = order.filter((x) => x !== win && clean(x) && x.option.total >= BAR.total - 1.5 && x.option.scores.truth >= BAR.truth).filter((x) => { const k = x.option.headline.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true }).slice(0, 3).map((x) => x.option)
  const review: CreativeReview = {
    v: 2, at: new Date().toISOString(), channel: o.channel, model: REVIEW_MODEL,
    picked: win.option, reason: win.option.why, options, belowBar: !win.pass, regenerated, rejected, ...(rotated ? { rotated } : {}),
  }
  return { winner: win.item, review, ranked: order }
}
