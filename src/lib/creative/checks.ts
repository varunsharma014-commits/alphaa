// Deterministic creative checks (pure, no I/O), run BEFORE the AI review (a candidate that fails
// never reaches it) and AFTER it (the winner is checked again). Same claims policy as the ads
// (lib/gads/rules.ts copyProblem: superlatives, numbers only from the facts, the owner's banned
// words while a writer runs under lib/guardrails.ts, emoji, placeholders, all caps).
// v2 (2026-11-28): banned AI-fluff phrases, "bro-etry" (one-word-per-line) bodies, per-platform
// body checks, short video script checks (40-70 words, zero runway, spoken numbers still from the facts).
// Unit-tested in scripts/test-creative.ts.
import { copyProblem } from "@/lib/gads/rules"
import type { BodyPlatform, PatternKey, PatternParts } from "./hooks"

/** Every number a line may use: the ones in the facts (same as lib/ad-strategy/rules.ts). */
export const numbersFrom = (...texts: (string | null | undefined)[]) =>
  new Set(texts.filter(Boolean).join("\n").match(/\d[\d,.]*/g)?.map((x) => x.replace(/[,.]+$/, "").replace(/,/g, "")) ?? [])

export const wordsOf = (s: string) => s.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))

const CLICKBAIT = /\b(you won'?t believe|won’t believe|this changes everything|the secret (to|of)|secret to|shocking|mind[- ]?blowing|jaw[- ]?dropping|one weird trick|this one trick|what happens next|insane|crazy results|must[- ]see)\b/i
const HYPE = /\b(unlock\w*|unleash\w*|elevat(e|es|ed|ing)|supercharg\w*|game[- ]?chang\w*|next[- ]level|level up|seamless\w*|revolutioni[sz]\w*|cutting[- ]edge|synerg\w*|the power of|dive into|discover how|everything you need|ultimate|skyrocket\w*|turbocharg\w*|empower\w*)\b/i
/** Generic AI fluff and runway openers (Varun's banned list + the usual suspects). Checked in headlines, first lines AND bodies. */
const FLUFF = /(in today'?s (fast[- ]paced|digital|ever[- ]changing|modern|busy) (world|age|landscape|market)|in today’s (fast[- ]paced|digital|ever[- ]changing|modern|busy) (world|age|landscape|market)|\bhey (guys|everyone|folks|fam)\b|\bare you tired of\b|\bdelv(e|es|ing) into\b|\btapestry\b|\bembark on\b|\bin the realm of\b|\blook no further\b|\bit'?s no secret\b|\bit’s no secret\b|\bbuckle up\b|\blet'?s dive\b|\blet’s dive\b|\bever[- ]evolving\b|\bharness the\b|\btransformative\b|\bat the end of the day\b|\bwhether you'?re a\b|\bwhether you’re a\b|\bnavigat(e|ing) the (complex|world|landscape)\b|\btake (it|your \w+) to the next level\b)/i
const LABEL = /^(our (latest|new|weekly|monthly|spring|summer|fall|autumn|winter|holiday|big)\b|introducing|announcing|tips for|a guide to|all about|why you should|check out|news:|update:|happy (monday|tuesday|wednesday|thursday|friday|weekend))\b/i
/** A yes/no question opener is the vague kind ("Does AI have your hours wrong?"); naming the pain works better. */
const YESNO = /^(does|do|did|is|are|was|were|can|could|have|has|had|will|would|should|shall|may|might)\b/i
const WEAK_OPENER = /^(looking for|are you looking|are you tired|did you know|in today'?s|in today’s|hey (guys|everyone|folks)|hi (guys|everyone)|we'?re (so )?(excited|thrilled|proud)|we’re (so )?(excited|thrilled|proud)|happy (monday|tuesday|wednesday|thursday|friday|weekend)|how to\b|here are \d|here'?s why|attention|hey everyone)/i
/** "POV:" / "For the … who" callouts carry their own colon; that isn't two ideas. */
const CALLOUT = /^(pov|psa|reminder|note to self)\s*:\s*/i

/** Phrase-level problems shared by every line type (hype, fluff, clickbait). */
export function fluffProblems(t: string): string[] {
  const out: string[] = []
  if (CLICKBAIT.test(t)) out.push("clickbait")
  if (HYPE.test(t)) out.push("hype word")
  if (FLUFF.test(t)) out.push(`AI fluff: “${t.match(FLUFF)?.[0]}”`)
  return out
}

export type CheckCtx = {
  /** Numbers allowed (from the facts, topic and context). */
  allowed: Set<string>
  /** The business's own name (may contain "Best" or a number). */
  brand?: string | null
  /** What the business is ("Dental clinic"). With it, the role lock runs: the business speaks to ITS customers. */
  businessType?: string | null
}

// ── Pass 0: a stranger reads each line alone ─────────────────────────────────
const PRON_START = /^(it|this|that|they|these|those|its|it['’]s|that['’]s)\b/i
const PRON_END = /\b(it|this|that|them|these|those)[.?!"”']*$/i
const EMPTY_WORDS = new Set(["it", "this", "that", "they", "them", "is", "was", "are", "be", "been", "got", "get", "gets", "done", "did", "do", "does", "works", "worked", "work", "fixed", "sorted", "handled", "finished", "changes", "changed", "happens", "happened", "just", "all", "everything", "now", "here", "there", "so", "and", "the", "a", "an", "to", "again", "already"])
/** Orphan pronouns and bare verbs: "It got done.", "One meeting changes it", "Done." say nothing to a stranger. "Approve it from your phone" is fine. */
export function pass0Problems(line: string): string[] {
  const out: string[] = []
  for (const s of line.split(/(?<=[.?!])\s+/).map((x) => x.trim()).filter(Boolean)) {
    const ws = wordsOf(s).map((w) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean)
    if (!ws.length) continue
    if (PRON_START.test(s)) out.push(`orphan pronoun: “${s}” starts with a pronoun that points at nothing on the picture`)
    else if (PRON_END.test(s)) out.push(`orphan pronoun: “${s}” ends on a pronoun that points at nothing on the picture`)
    else if (ws.length <= 3 && ws.every((w) => EMPTY_WORDS.has(w))) out.push(`bare verb: “${s}” names no thing and no result`)
  }
  return out
}

// ── Role lock: the business speaks, its customers read ───────────────────────
/** Words a marketing vendor says to a business owner. On a dentist's picture they talk to the wrong reader. */
const OWNER_TALK = /\b(followers?|posting|engagement|reach|algorithm|hashtags?|leads|bookings|foot traffic|revenue|sales team|marketing|(?:your|my|our|more|new|next|best) (?:customers?|clients?|patients?|guests?|diners?|members?|shoppers?|buyers?)|your (?:business|salon|clinic|shop|store|practice|restaurant|firm|gym|studio|brand))\b/i
/** Businesses whose customers ARE business owners: owner talk is their trade. */
const SELLS_TO_OWNERS = /marketing|agency|consult|software|saas|b2b|coach|advertis|seo|web ?design|account|bookkeep|payroll|wholesale|supplier|franchise|staffing|recruit|law|legal|bank|lender|insur|print|signage|pos\b/i
export function ownerTalkProblems(text: string, businessType: string | null | undefined): string[] {
  if (!businessType || SELLS_TO_OWNERS.test(businessType)) return []
  const m = text.match(OWNER_TALK)
  return m ? [`talks to a business owner (“${m[0]}”), not to this business's customers`] : []
}

// ── One image rule book for every brand (growth-ops playbook/images.md 0f, 2026-12-22) ──
// The same four gates the shared renderer runs (render/creative_check.py). Change one, change the other.
const ECHO_STOP = new Set("your you with that this from have will what when they them their there here about into over more than then each every just only also does done been were which while where want need needs make made take takes like much many most some free week weeks today month months year years since last next before after once never always still again open".split(" "))
const stem = (w: string) => { const x = w.toLowerCase().replace(/['’]s$/, ""); for (const s of ["ing", "ed", "es", "s"]) if (x.endsWith(s) && x.length - s.length >= 4) return x.slice(0, -s.length); return x }
const stemsOf = (text: string | null | undefined, skip: Set<string> = new Set()) => ((text ?? "").match(/[A-Za-z][A-Za-z'’]{3,}/g) ?? []).filter((w) => !ECHO_STOP.has(w.toLowerCase()) && !skip.has(w.toLowerCase())).map(stem)

export type CardLines = { headline: string; wrong?: string | null; card?: string | null; sub?: string | null; cta?: string | null; before?: string | null; after?: string | null }
/** Echo: a word said twice in one line, the card repeating the headline, or one word in three lines. Each line must add something new. */
export function echoProblems(x: CardLines, brand?: string | null): string[] {
  const skip = new Set(wordsOf(brand ?? "").map((w) => w.toLowerCase()))
  const units: Record<string, string> = { "crossed-out": x.wrong ?? "", headline: x.headline, card: x.card ?? "", sub: x.sub ?? "", CTA: x.cta ?? "", "before/after": [x.before, x.after].filter(Boolean).join(" ") }
  const S = Object.fromEntries(Object.entries(units).filter(([, v]) => v.trim()).map(([k, v]) => [k, stemsOf(v, skip)]))
  const out: string[] = []
  for (const [k, v] of Object.entries(S)) {
    if (k === "before/after") continue
    for (const w of Array.from(new Set(v.filter((y, n) => v.indexOf(y) !== n))).sort()) out.push(`echo: “${w}” twice in the ${k} line`)
  }
  for (const w of Array.from(new Set(S.headline ?? [])).filter((y) => (S.card ?? []).includes(y)).sort()) out.push(`echo: the card repeats “${w}” from the headline`)
  const seen = new Map<string, string[]>()
  for (const [k, v] of Object.entries(S)) for (const w of new Set(v)) seen.set(w, [...(seen.get(w) ?? []), k])
  for (const [w, ks] of Array.from(seen).sort()) if (ks.length >= 3) out.push(`echo: “${w}” appears in ${ks.length} lines (${ks.join(", ")})`)
  const sub = wordsOf(x.sub ?? "")[0]?.toLowerCase(), cta = wordsOf(x.cta ?? "")[0]?.toLowerCase()
  if (sub && cta && sub === cta) out.push(`echo: the sub line and the CTA both start with “${wordsOf(x.cta ?? "")[0]}”`)
  return out
}

const SENSITIVE = /\b(overdue|cleaning|teeth|tooth|dental|checkup|cavit\w+|skin|acne|wrinkles?|weight|overweight|diet|pain|ache|anxi\w+|depress\w+|stress\w*|diagnos\w+|symptoms?|pregnan\w+|debt|credit score|broke|bankrupt\w*|behind on|single|divorc\w+|lonely|aging|age)\b/i
/** Personal attributes: a line may not tell the reader a fact about their health, body, money or private life. Ask or offer; never assert. */
export function personalAttributeProblems(line: string | null | undefined): string[] {
  for (const s of (line ?? "").split(/(?<=[.?!])\s+/).map((y) => y.trim()).filter(Boolean)) {
    const m = s.match(SENSITIVE)
    if (m && /^(your|you|you['’]re|you['’]ve)\b/i.test(s) && !s.endsWith("?")) return [`personal attribute: “${s}” tells the reader a fact about themselves (${m[0]}). Ask a question or make an offer`]
  }
  return []
}

/** The button follows from the copy: a word above it must set it up. */
export function ctaFitProblems(cta: string | null | undefined, copy: (string | null | undefined)[]): string[] {
  const c = cta?.trim()
  if (!c) return []
  const body = new Set(stemsOf(copy.filter(Boolean).join(" ")))
  return stemsOf(c).some((w) => body.has(w)) ? [] : [`CTA “${c}” does not follow from the copy: no word above the button sets it up`]
}

const ART_BANNED = /\b(corridors?|hallways?|liminal|tunnels?|basements?|alley(?:way)?s?|abandoned|derelict|empty rooms?|creepy|eerie|ominous|horror|haunt\w*|fog(?:gy)?|cutouts?|isolated on|studio backdrop|scale models?|seamless backdrop|grey background|gray background|white background)\b/gi
/** Picture guard: no liminal or empty spaces, no faint studio cutouts. Runs on every picture direction before anything is drawn. */
export const artProblems = (direction: string | null | undefined): string[] => Array.from((direction ?? "").matchAll(ART_BANNED)).map((m) => `picture direction uses “${m[0]}”: ask for a real, well lit, full-frame scene`)

/** Every image gate that reads the card as a whole. One call for the social writer, the ad builder and any new surface. */
export function cardProblems(x: CardLines & { direction?: string | null; pattern?: PatternKey | null }, ctx: CheckCtx): string[] {
  const quoted = x.pattern === "their_words" || x.pattern === "familiar_object" // someone's own words may say "my skin"
  return [
    ...echoProblems(x, ctx.brand),
    ...(quoted ? [] : [x.headline, x.wrong, x.card, x.sub, x.before, x.after].flatMap((l) => personalAttributeProblems(l))),
    ...ctaFitProblems(x.cta, [x.wrong, x.headline, x.card, x.sub, x.before, x.after]),
    ...artProblems(x.direction),
  ]
}

// ── Format flag: can this picture run alone? ─────────────────────────────────
export const POST_FORMATS = ["standalone_ad", "organic_promo", "carousel_slide_1", "organic_engagement", "educational"] as const
export type PostFormat = (typeof POST_FORMATS)[number]
const OPEN_LOOP_OK: PostFormat[] = ["carousel_slide_1", "organic_engagement"]
/** An open loop (a blank to fill, a line that trails off) needs a slide 2 or a comment box. An ad or a promo must carry its own CTA. */
export function formatProblems(format: PostFormat, x: { headline: string; pattern?: PatternKey | null; cta?: string | null }): string[] {
  const out: string[] = []
  const open = x.pattern === "fill_blank" || /_{2,}/.test(x.headline) || /(\.\.\.|…)\s*$/.test(x.headline.trim())
  if (open && !OPEN_LOOP_OK.includes(format)) out.push(`open loop in a ${format}: only carousel_slide_1 or organic_engagement may leave it open`)
  if ((format === "standalone_ad" || format === "organic_promo") && !x.cta?.trim()) out.push(`a ${format} needs a CTA`)
  return out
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
  out.push(...fluffProblems(t))
  if (LABEL.test(t)) out.push("a topic label, not a hook")
  if (/\?\s*$/.test(t) && YESNO.test(t)) out.push("vague yes/no question: name the reader's pain instead")
  if (/#\w/.test(t)) out.push("hashtag")
  if (/[:;]/.test(t.replace(CALLOUT, ""))) out.push("two ideas in one headline")
  // "No more blank screen, 11pm": a comma, then only a time or a number, is two pieces, not a phrase.
  if (/,\s*(?:(?:at|by|after|before|on)\s+)?(?:\d[\d:.]*\s*(?:[ap]\.?m\.?)?|today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\s*[?.!]?$/i.test(t)) out.push("reads like two broken pieces: write one natural phrase")
  return out
}

/** Product-description and slogan openers: they describe, they don't stop anyone. */
const DESCRIBES = /^(we (help|offer|provide|make|are|specialise|specialize)|introducing|welcome to|your (trusted|local|one[- ]stop)|quality .{0,20} (service|care|products)|the future of)\b/i

/** How many words an image headline may have under this pattern (cross-out and before/after carry a second line). */
export const headlineWords = (pattern: PatternKey | null | undefined): { min: number; max: number } => (pattern === "cross_out" ? { min: 2, max: 5 } : pattern === "before_after_split" ? { min: 2, max: 5 } : { min: 4, max: 5 })

/** Why this stop-scroll pattern can't be drawn or run (empty = fine). The extra words pass the same claims check as a headline. */
export function patternProblems(pattern: PatternKey | null | undefined, parts: PatternParts | null | undefined, headline: string, ctx: CheckCtx): string[] {
  if (!pattern) return []
  const out: string[] = []
  const part = (label: string, v: string | null | undefined, max: number) => {
    const t = v?.trim() ?? ""
    const n = wordsOf(t).length
    if (!n) { out.push(`${pattern} needs ${label}`); return }
    if (n > max) out.push(`${label} is ${n} words, at most ${max}`)
    const claim = copyProblem(t, 40, ctx.allowed, true, ctx.brand)
    if (claim) out.push(`${label}: ${claim}`)
    out.push(...fluffProblems(t).map((x) => `${label}: ${x}`))
  }
  if (pattern === "cross_out") {
    part("the crossed-out line", parts?.wrong, 4)
    if (parts?.wrong && parts.wrong.trim().toLowerCase() === headline.trim().toLowerCase()) out.push("the crossed-out line and the headline are the same")
  }
  if (pattern === "familiar_object") part("the notification label", parts?.from, 3)
  if (pattern === "before_after_split") { part("the before line", parts?.before, 4); part("the after line", parts?.after, 4) }
  if (pattern === "number" && !/\d/.test(headline)) out.push("number pattern without a number: use a no-number pattern")
  if (pattern === "their_words" && /\s[-–—]\s*\p{Lu}/u.test(headline)) out.push("a quote with a name on it")
  if (DESCRIBES.test(headline.trim())) out.push("describes the business instead of stopping the scroll")
  if (/[—–]/.test(headline) || /[—–]/.test(Object.values(parts ?? {}).filter(Boolean).join(" "))) out.push("a long dash")
  // Quotes and messages are someone's own words; every other line must stand alone for a stranger.
  if (pattern !== "their_words" && pattern !== "familiar_object") {
    out.push(...pass0Problems(headline))
    for (const v of [parts?.wrong, parts?.before, parts?.after]) if (v) out.push(...pass0Problems(v))
  }
  out.push(...ownerTalkProblems([headline, parts?.wrong, parts?.before, parts?.after].filter(Boolean).join(". "), ctx.businessType))
  return out
}

/** Why a first line (the hook above the fold) can't run. */
export function hookProblems(line: string, ctx: CheckCtx, o: { maxChars?: number } = {}): string[] {
  const t = line.trim()
  if (!t) return ["empty"]
  const out: string[] = []
  if (t.includes("\n")) out.push("more than one line")
  const claim = copyProblem(t, o.maxChars ?? 120, ctx.allowed, false, ctx.brand)
  if (claim) out.push(claim)
  out.push(...fluffProblems(t))
  if (WEAK_OPENER.test(t)) out.push("weak opener")
  if (/#\w/.test(t)) out.push("hashtag")
  return out
}

/** Why an ad line (Google headline/description, Meta headline) can't run: the ads claims check plus hype/clickbait/fluff. */
export function adLineProblems(line: string, max: number, ctx: CheckCtx, headline: boolean): string[] {
  const t = line.trim()
  const out: string[] = []
  const claim = copyProblem(t, max, ctx.allowed, headline, ctx.brand)
  if (claim) out.push(claim)
  out.push(...fluffProblems(t))
  return out
}

const HASHTAG = /#[\p{L}\p{N}_]+/gu
const textLines = (body: string) => body.split(/\n+/).map((l) => l.trim()).filter(Boolean)

/** One-word-per-line "bro-etry": 3 or more lines of 1-2 words (hashtag lines don't count). */
export function isBroetry(body: string): boolean {
  const lines = textLines(body).map((l) => l.replace(HASHTAG, "").trim()).filter(Boolean)
  return lines.filter((l) => wordsOf(l).length <= 2).length >= 3
}

/** Body text (after the hook): numbers, claims, fluff and bro-etry (it can be long). */
export function bodyProblems(body: string, ctx: CheckCtx): string[] {
  const out: string[] = []
  for (const line of textLines(body)) {
    // Hashtag lines and long lines are fine here; judge the words. A list marker ("1.", "2)") isn't a claim.
    const clean = line.replace(HASHTAG, "").replace(/^\d{1,2}[.)]\s+/, "").trim()
    if (!clean) continue
    const claim = copyProblem(clean, 2000, ctx.allowed, false, ctx.brand)
    if (claim && claim !== "all capitals" && claim !== "emoji") out.push(`${claim}: “${clean.slice(0, 60)}”`)
    if (FLUFF.test(clean)) out.push(`AI fluff: “${clean.match(FLUFF)?.[0]}”`)
    else if (HYPE.test(clean)) out.push(`hype word: “${clean.match(HYPE)?.[0]}”`)
  }
  if (isBroetry(body)) out.push("one-word-per-line “bro-etry”")
  return out
}

/** The per-platform rules code can check (hashtag caps; LinkedIn gets full sentences). */
export const MAX_HASHTAGS: Record<BodyPlatform, number> = { instagram: 3, facebook: 2, linkedin: 3 }
export function platformBodyProblems(platform: BodyPlatform, body: string, ctx: CheckCtx): string[] {
  const out = bodyProblems(body, ctx)
  const tags = body.match(HASHTAG)?.length ?? 0
  if (tags > MAX_HASHTAGS[platform]) out.push(`${tags} hashtags, max ${MAX_HASHTAGS[platform]}`)
  if (wordsOf(body).length < 12) out.push("too short to say anything")
  return out.map((p) => `${platform}: ${p}`)
}

// ── short video scripts ──────────────────────────────────────────────────────

const UNITS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 }
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }

/** Numbers written as words ("eighty-nine dollars", "two hundred") read back as digits, so spoken numbers face the same facts check. */
export function spokenNumbers(text: string): number[] {
  const toks = text.toLowerCase().replace(/-/g, " ").split(/[^a-z]+/).filter(Boolean)
  const out: number[] = []
  let cur: number | null = null
  let total = 0
  const flush = () => { if (cur !== null || total) out.push(total + (cur ?? 0)); cur = null; total = 0 }
  for (const w of toks) {
    if (w in UNITS) { cur = (cur ?? 0) + UNITS[w] }
    else if (w in TENS) { cur = (cur ?? 0) + TENS[w] }
    else if (w === "hundred" && cur !== null) { cur *= 100 }
    else if (w === "thousand" && cur !== null) { total += cur * 1000; cur = null }
    else if (w === "and" && (cur !== null || total)) continue
    else flush()
  }
  flush()
  return out
}

const RUNWAY = /^(hey|hi|hello|what'?s up|welcome|so,?\s|okay,?\s|ok,?\s|today (i|we)|in this video|let me|before we|my name is|i'?m \w+ (from|and)|we'?re \w+ (from|and))/i

/** Why a short video script can't run: 40-70 spoken words, zero runway, no fluff, spoken numbers only from the facts. */
export function scriptProblems(spoken: string, opener: string, ctx: CheckCtx, o: { min?: number; max?: number } = {}): string[] {
  const out: string[] = []
  const n = wordsOf(spoken).length
  const min = o.min ?? 40, max = o.max ?? 70
  if (n < min || n > max) out.push(`${n} spoken words, needs ${min} to ${max}`)
  if (RUNWAY.test(opener.trim()) || WEAK_OPENER.test(opener.trim())) out.push("runway opener: start mid-tension")
  out.push(...fluffProblems(spoken))
  // Small counts (one to twelve) read as ordinary words ("one call", "two minutes"); bigger ones must be real.
  for (const v of spokenNumbers(spoken)) if (v > 12 && !ctx.allowed.has(String(v))) { out.push(`spoken number ${v} is not in the facts`); break }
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
