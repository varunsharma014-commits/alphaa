// The creative review for the ad plan (lib/creative): Meta statics (each with 3 image headline
// options), Google search headlines + descriptions, and the video scripts' opening lines. ONE
// review call for the statics + Google lines, ONE for the scripts. Statics/lines under the bar are
// rejected; when too few pass, I write that group once more (one Sonnet call) and review the new
// ones. Every line already passed the claims check (rules.ts keepLines) before it gets here, and
// the winners are checked again in code after the review.
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { claudeFor } from "@/lib/claude"
import { hookPlaybookText, type BusinessKind } from "@/lib/creative/hooks"
import { adLineProblems, cardProblems, formatProblems, headlineProblems, pass0Problems, type CheckCtx } from "@/lib/creative/checks"
import { REVIEW_MODEL, reviewCandidates, type Candidate, type Reviewed } from "@/lib/creative/review"
import { BAR, passesBar, type CreativeOption, type CreativeReview } from "@/lib/creative/types"
import { LIMITS } from "./playbook"
import type { MetaStatic, Script } from "./types"

const anthropic = claudeFor("ad-strategy")
const WRITER = "claude-sonnet-5-5"

export type DraftStatic = { primary: string; headline: string; imageHeadlines: string[] }

const PLATFORM_NOTE = "Meta image headline: 4-5 words that read on a phone feed in 2 seconds, with the primary text's first line working muted. Google headline: under 30 characters, says what they get. Google description: under 90 characters, one concrete reason plus the next step."

const option = (c: Candidate, r: Reviewed): CreativeOption => ({ headline: c.headline, hook: c.hook ?? null, hookType: c.hookType ?? null, total: r.total, scores: r.scores, why: r.why })
const reviewOf = (channel: string, picked: CreativeOption, options: CreativeOption[], o: { regenerated: boolean; rejected: number }): CreativeReview => ({
  v: 2, at: new Date().toISOString(), channel, model: REVIEW_MODEL, picked, reason: picked.why, options: options.slice(0, 3), belowBar: !passesBar(picked), regenerated: o.regenerated, rejected: o.rejected,
})
const firstSentence = (s: string) => (s.match(/^[^.!?\n]+[.!?]?/)?.[0] ?? s).trim().slice(0, 140)

type Judged = { statics: MetaStatic[]; headlines: string[]; descriptions: string[]; google: CreativeReview | null; rejected: number }

/**
 * Review the statics and Google lines, keep what passes (best first), rewrite a short group once.
 * Falls back to the inputs unchanged (no scores) when the review call fails.
 */
export async function judgeAdCopy(i: {
  business: string
  facts: string
  kind: BusinessKind
  ctx: CheckCtx
  statics: DraftStatic[]
  headlines: string[]
  descriptions: string[]
  want: { statics: number; headlines: number; descriptions: number }
}): Promise<Judged> {
  let rejected = 0
  let regenerated = false
  // Code checks first: image headline options that break a rule never reach the review.
  const cleanStatic = (s: DraftStatic): DraftStatic | null => {
    const opts = Array.from(new Set(s.imageHeadlines.map((h) => h.trim()).filter(Boolean))).filter((h) => { const bad = headlineProblems(h, i.ctx, { maxChars: 40 }).length > 0 || pass0Problems(h).length > 0 || formatProblems("standalone_ad", { headline: h, cta: "set by the platform" }).length > 0 || cardProblems({ headline: h }, i.ctx).length > 0; if (bad) rejected++; return !bad })
    return opts.length ? { ...s, imageHeadlines: opts } : null
  }
  const okLine = (max: number, headline: boolean) => (t: string) => { const bad = adLineProblems(t, max, i.ctx, headline).length > 0; if (bad) rejected++; return !bad }

  type Pool = { statics: { s: DraftStatic; opts: { c: Candidate; r: Reviewed | null }[] }[]; headlines: { c: Candidate; r: Reviewed | null }[]; descriptions: { c: Candidate; r: Reviewed | null }[] }
  const pool: Pool = { statics: [], headlines: [], descriptions: [] }
  let failed = false

  const review = async (statics: DraftStatic[], heads: string[], descs: string[], tag: string) => {
    const cs: Candidate[] = []
    const st = statics.map((s, n) => ({ s, opts: s.imageHeadlines.map((h, k) => { const c: Candidate = { id: `${tag}m${n + 1}.${k + 1}`, headline: h, hook: firstSentence(s.primary), extra: `Meta image headline; ad headline under the image: "${s.headline}"` }; cs.push(c); return { c, r: null as Reviewed | null } }) }))
    const hs = heads.map((h, n) => { const c: Candidate = { id: `${tag}g${n + 1}`, headline: h, extra: "Google search headline (max 30 characters)" }; cs.push(c); return { c, r: null as Reviewed | null } })
    const ds = descs.map((d, n) => { const c: Candidate = { id: `${tag}d${n + 1}`, headline: d, extra: "Google search description (max 90 characters)" }; cs.push(c); return { c, r: null as Reviewed | null } })
    if (!cs.length) return
    try {
      const r = await reviewCandidates({ platform: "paid ad", rules: "mixed", platformNote: PLATFORM_NOTE, business: i.business, facts: i.facts, candidates: cs })
      for (const x of [...st.flatMap((s) => s.opts), ...hs, ...ds]) x.r = r.byId.get(x.c.id) ?? null
    } catch (err) {
      console.warn("[ad-strategy] creative review failed:", err instanceof Error ? err.message : err)
      failed = true
    }
    pool.statics.push(...st)
    pool.headlines.push(...hs)
    pool.descriptions.push(...ds)
  }

  await review(i.statics.map(cleanStatic).filter((s): s is DraftStatic => !!s), i.headlines.filter(okLine(LIMITS.googleHeadline, true)), i.descriptions.filter(okLine(LIMITS.googleDescription, false)), "a")
  if (failed) return { statics: pool.statics.slice(0, i.want.statics).map((x) => ({ primary: x.s.primary, headline: x.s.headline, imageHeadline: x.s.imageHeadlines[0] })), headlines: pool.headlines.map((x) => x.c.headline).slice(0, i.want.headlines), descriptions: pool.descriptions.map((x) => x.c.headline).slice(0, i.want.descriptions), google: null, rejected }

  const pass = (r: Reviewed | null) => !!r && passesBar(r)
  const staticPasses = (x: Pool["statics"][number]) => x.opts.some((o) => pass(o.r))
  const short = {
    statics: pool.statics.filter(staticPasses).length < Math.min(2, i.want.statics),
    headlines: pool.headlines.filter((x) => pass(x.r)).length < Math.min(8, i.want.headlines),
    descriptions: pool.descriptions.filter((x) => pass(x.r)).length < Math.min(2, i.want.descriptions),
  }
  if (short.statics || short.headlines || short.descriptions) {
    regenerated = true
    const weak = [...pool.statics.flatMap((s) => s.opts), ...pool.headlines, ...pool.descriptions].filter((x) => x.r && !pass(x.r)).slice(0, 12).map((x) => `"${x.c.headline}" scored ${x.r!.total}/10: ${x.r!.weakness}`)
    const more = await rewriteAds({ business: i.business, facts: i.facts, kind: i.kind, notes: weak.join("\n"), need: { statics: short.statics ? 3 : 0, headlines: short.headlines ? 10 : 0, descriptions: short.descriptions ? 4 : 0 } }).catch((err) => { console.warn("[ad-strategy] rewrite failed:", err instanceof Error ? err.message : err); return null })
    if (more) await review(more.statics.map(cleanStatic).filter((s): s is DraftStatic => !!s), more.headlines.filter(okLine(LIMITS.googleHeadline, true)), more.descriptions.filter(okLine(LIMITS.googleDescription, false)), "b")
  }

  for (const x of [...pool.statics.flatMap((s) => s.opts), ...pool.headlines, ...pool.descriptions]) if (x.r && !pass(x.r)) rejected++
  const total = (r: Reviewed | null) => r?.total ?? 0
  const rank = <T extends { r: Reviewed | null }>(xs: T[]) => [...xs].sort((a, b) => Number(pass(b.r)) - Number(pass(a.r)) || total(b.r) - total(a.r))

  // Statics: best image headline per static; statics ranked by it; under-the-bar ones only to fill.
  const statics = rank(pool.statics.map((x) => { const opts = rank(x.opts); return { x, best: opts[0], opts, r: opts[0]?.r ?? null } }))
    .filter((y) => y.best)
    .slice(0, i.want.statics)
    .map(({ x, opts }) => {
      const scored = opts.filter((o) => o.r).map((o) => option(o.c, o.r!))
      const [picked, ...rest] = scored
      return { primary: x.s.primary, headline: x.s.headline, imageHeadline: opts[0].c.headline, ...(picked ? { creative: reviewOf("meta_static", picked, rest.filter((o) => o.total >= BAR.total - 1.5 && o.scores.truth >= BAR.truth), { regenerated, rejected: 0 }) } : {}) }
    })
  const heads = rank(pool.headlines).filter((x, n, a) => a.findIndex((y) => y.c.headline.toLowerCase() === x.c.headline.toLowerCase()) === n)
  const descs = rank(pool.descriptions).filter((x, n, a) => a.findIndex((y) => y.c.headline.toLowerCase() === x.c.headline.toLowerCase()) === n)
  const keptHeads = heads.filter((x, n) => pass(x.r) || n < 3).slice(0, i.want.headlines)
  const keptDescs = descs.filter((x, n) => pass(x.r) || n < 2).slice(0, i.want.descriptions)
  const g0 = keptHeads[0]
  const google = g0?.r ? reviewOf("google_rsa", option(g0.c, g0.r), keptHeads.slice(3).filter((x) => x.r && pass(x.r)).map((x) => option(x.c, x.r!)), { regenerated, rejected }) : null
  return { statics, headlines: keptHeads.map((x) => x.c.headline), descriptions: keptDescs.map((x) => x.c.headline), google, rejected }
}

const MoreSchema = z.object({
  meta: z.array(z.object({ primary: z.string(), headline: z.string(), imageHeadlines: z.array(z.string()).describe("3 image headlines, 4-5 words each, different hook types") })),
  googleHeadlines: z.array(z.string()),
  googleDescriptions: z.array(z.string()),
})

/** One rewrite for the groups that came back too weak. */
async function rewriteAds(i: { business: string; facts: string; kind: BusinessKind; notes: string; need: { statics: number; headlines: number; descriptions: number } }): Promise<{ statics: DraftStatic[]; headlines: string[]; descriptions: string[] }> {
  const msg = await anthropic.messages.parse({
    model: WRITER,
    max_tokens: 8000,
    output_config: { effort: "medium", format: zodOutputFormat(MoreSchema) },
    messages: [{ role: "user", content: `Rewrite ad copy for ${i.business}. The first set was too weak. What was wrong:\n${i.notes || "too generic"}\n\nWrite ${i.need.statics} Facebook/Instagram static ads (primary text under ${LIMITS.metaPrimary} characters, headline under ${LIMITS.metaHeadline} characters, 3 image headline options of 4-5 words each), ${i.need.headlines} Google search headlines (each under ${LIMITS.googleHeadline} characters) and ${i.need.descriptions} Google descriptions (each under ${LIMITS.googleDescription} characters). Empty lists for anything asked as 0.\nUse only the facts: any number must appear in them. Never best, #1, leading, guaranteed, cheapest. No emoji, no hashtags, no exclamation marks in headlines.\n\n${hookPlaybookText(i.kind)}\n\nFACTS\n${i.facts}` }],
  })
  const d = msg.stop_reason === "refusal" ? null : msg.parsed_output
  return { statics: (d?.meta ?? []).slice(0, i.need.statics), headlines: (d?.googleHeadlines ?? []).slice(0, i.need.headlines), descriptions: (d?.googleDescriptions ?? []).slice(0, i.need.descriptions) }
}

/** Score each script's opening line + its hook swaps (one call); best scripts first, swaps best first. */
export async function judgeScripts(i: { business: string; facts: string; scripts: Script[] }): Promise<Script[]> {
  const cs: Candidate[] = []
  const per = i.scripts.map((s, n) => {
    const open = s.scenes[0]?.onScreen?.trim() || s.scenes[0]?.vo?.trim() || ""
    const ids = [open, ...s.hookSwaps].map((h, k) => { const c: Candidate = { id: `s${n + 1}.${k}`, headline: h, hookType: s.hookType, extra: k === 0 ? `video opener (first 2 seconds)${s.scenes[0]?.vo ? `, voice-over: "${s.scenes[0].vo}"` : ""}` : "alternative video opener" }; if (h) cs.push(c); return c })
    return { s, ids }
  })
  let r: Awaited<ReturnType<typeof reviewCandidates>>
  try { r = await reviewCandidates({ platform: "short video ad", rules: "line", platformNote: "the on-screen text in the first 2 seconds of a muted Reels/Facebook/YouTube Shorts ad: it must stop the thumb and say what this is.", business: i.business, facts: i.facts, candidates: cs }) } catch (err) {
    console.warn("[ad-strategy] script review failed:", err instanceof Error ? err.message : err)
    return i.scripts
  }
  const out = per.map(({ s, ids }) => {
    const scored = ids.map((c) => ({ c, rv: r.byId.get(c.id) })).filter((x): x is { c: Candidate; rv: Reviewed } => !!x.rv)
    const opener = scored.find((x) => x.c.id.endsWith(".0"))
    const swaps = scored.filter((x) => !x.c.id.endsWith(".0")).sort((a, b) => b.rv.total - a.rv.total)
    const best = Math.max(opener?.rv.total ?? 0, swaps[0]?.rv.total ?? 0)
    const creative = opener ? reviewOf("script", option(opener.c, opener.rv), swaps.map((x) => option(x.c, x.rv)), { regenerated: false, rejected: 0 }) : null
    return { s: { ...s, hookSwaps: swaps.length ? swaps.map((x) => x.c.headline) : s.hookSwaps, ...(creative ? { creative } : {}) }, best, keep: !!opener && (passesBar(opener.rv) || swaps.some((x) => passesBar(x.rv))) }
  }).sort((a, b) => b.best - a.best)
  // Drop scripts whose opener and every swap are under the bar, while at least 4 stay.
  const kept = out.filter((x) => x.keep)
  return (kept.length >= 4 ? kept : out.slice(0, Math.max(4, kept.length))).map((x) => x.s)
}
