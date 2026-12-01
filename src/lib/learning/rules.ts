// How the app learns from the owner (pure, client-safe, no DB, no AI):
//  - what one edit changed (agent's text → what the owner published), kept small
//  - style rules distilled from edits and feedback, each backed by 2+ of them (the gate)
//  - feedback on drafts: one-tap reasons, topics the planner should stop proposing, and the
//    "3 rejections in a row" flag for the founder health digest
// DB side: lib/learning/store.ts. The model call that proposes extra rules: lib/learning/distill.ts.
import { diffText, type DiffOp } from "@/lib/text-diff"

// ── Edits ──────────────────────────────────────────────────────────────────────────────────────

export type LearnKind = "blog" | "social" | "gbp" | "review" | "email"
export const KIND_NAME: Record<LearnKind, string> = { blog: "website post", social: "social post", gbp: "Google post", review: "review reply", email: "customer email" }

export type EditSignals = {
  wordsBefore: number
  wordsAfter: number
  /** Exclamation marks before → after. */
  bangs: [number, number]
  emoji: [number, number]
  hashtags: [number, number]
  /** Price mentions ($49, 20% off) before → after. */
  prices: [number, number]
  /** Words in the opening paragraph before → after. */
  intro: [number, number]
  questions: [number, number]
}
export type EditRecord = {
  /** "<kind>:<itemId>": one record per item, the newest edit wins. */
  id: string
  kind: LearnKind
  itemId: string
  at: string
  /** Up to 10 changed stretches: what I wrote → what the owner made of it. */
  changes: { del: string; add: string }[]
  signals: EditSignals
}

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length
const words = (s: string) => count(s, /[^\s]+/g)
const EMOJI = /\p{Extended_Pictographic}/gu
const PRICE = /[$€£]\s?\d|\b\d+\s?%\s?off\b|\b\d+\s?(dollars|bucks)\b/gi
const body = (t: string) => t.replace(/^#.*$/gm, "").trim()
const intro = (t: string) => words(body(t).split(/\n\s*\n/)[0] ?? "")

export type Run = { del: string; add: string }
/** Changed stretches of a word diff. Spaces between changed words belong to the change ("[your hours]" → "8am to 6pm"). */
export function changeRuns(ops: DiffOp[]): Run[] {
  const out: Run[] = []
  let cur: Run | null = null
  for (let i = 0; i < ops.length; i++) {
    const o = ops[i]
    if (o.t === "eq") {
      const gap = /^[ \t]+$/.test(o.s) && cur && i + 1 < ops.length && ops[i + 1].t !== "eq"
      if (gap && cur) { cur.del += o.s; cur.add += o.s } else { if (cur) out.push(cur); cur = null }
      continue
    }
    cur ??= { del: "", add: "" }
    if (o.t === "del") cur.del += o.s
    else cur.add += o.s
  }
  if (cur) out.push(cur)
  return out
}
const FILL = /^[("“'*_]*\[[^\]\n]{2,}\][.,;:!?)"”'*_]*$/

/** What the owner changed, or null when nothing but [placeholder] fills (those are facts, not style). */
export function summarizeEdit(kind: LearnKind, itemId: string, before: string, after: string, now = new Date()): EditRecord | null {
  const a = before.replace(/\r\n?/g, "\n").trim()
  const b = after.replace(/\r\n?/g, "\n").trim()
  if (!a || !b || a === b) return null
  const style = changeRuns(diffText(a, b)).filter((r) => !FILL.test(r.del.trim()) && (r.del.trim() || r.add.trim()))
  if (!style.length) return null
  const cut = (s: string) => { const t = s.replace(/\s+/g, " ").trim(); return t.length > 260 ? `${t.slice(0, 257)}…` : t }
  // The biggest changes say the most.
  const changes = [...style].sort((x, y) => y.del.length + y.add.length - (x.del.length + x.add.length)).slice(0, 10).map((r) => ({ del: cut(r.del), add: cut(r.add) }))
  const pair = (re: RegExp): [number, number] => [count(a, re), count(b, re)]
  return {
    id: `${kind}:${itemId}`,
    kind,
    itemId,
    at: now.toISOString(),
    changes,
    signals: { wordsBefore: words(a), wordsAfter: words(b), bangs: pair(/!/g), emoji: pair(EMOJI), hashtags: pair(/(^|\s)#[\p{L}\d_]+/gu), prices: pair(PRICE), intro: [intro(a), intro(b)], questions: pair(/\?/g) },
  }
}

// ── Feedback ───────────────────────────────────────────────────────────────────────────────────

export type Reason = "too_long" | "wrong_tone" | "wrong_fact" | "not_relevant" | "bad_timing" | "other"
export const REASONS: { key: Reason; label: string }[] = [
  { key: "too_long", label: "Too long" },
  { key: "wrong_tone", label: "Wrong tone" },
  { key: "wrong_fact", label: "Wrong fact" },
  { key: "not_relevant", label: "Not relevant" },
  { key: "bad_timing", label: "Bad timing" },
  { key: "other", label: "Other" },
]
export type Verdict = "up" | "down" | "deleted"
export type FeedbackRecord = {
  /** "<kind>:<itemId>": one per item, a later tap replaces the earlier one. */
  id: string
  kind: LearnKind
  itemId: string
  verdict: Verdict
  reason?: Reason
  /** The owner's own words for "other", or what was wrong. */
  note?: string
  /** What the draft was about (its title or headline). */
  topic?: string
  at: string
}
const negative = (f: FeedbackRecord) => f.verdict !== "up"

const STOP = new Set("a an and are as at be by for from how in is it its of on or our that the this to we what when where which who why with you your do does can should will my i".split(" "))
/** The words a topic is about, for matching "the same topic again". */
export const topicWords = (t: string) => [...new Set(t.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|es|s)$/, "")))]
/** Two titles are about the same thing when most of the shorter one's words are in the other. */
export function sameTopic(a: string, b: string): boolean {
  const x = topicWords(a), y = topicWords(b)
  if (x.length < 2 || y.length < 2) return x.join(" ") === y.join(" ") && x.length > 0
  const [s, l] = x.length <= y.length ? [x, y] : [y, x]
  const hit = s.filter((w) => l.includes(w)).length
  return hit / s.length >= 0.7
}

export const SUPPRESS_AFTER = 2
export const SUPPRESS_DAYS = 180
/**
 * Topics the owner called "not relevant" twice or more (within 6 months): the planner stops
 * proposing them. One "not relevant" is one draft missing; two on the same topic is a pattern.
 */
export function suppressedTopics(feedback: FeedbackRecord[], now = new Date()): string[] {
  const since = now.getTime() - SUPPRESS_DAYS * 86_400_000
  const hits = feedback.filter((f) => negative(f) && f.reason === "not_relevant" && f.topic?.trim() && Date.parse(f.at) >= since)
  const groups: { topic: string; n: number }[] = []
  for (const f of hits) {
    const g = groups.find((x) => sameTopic(x.topic, f.topic!))
    if (g) g.n++
    else groups.push({ topic: f.topic!.trim().slice(0, 120), n: 1 })
  }
  return groups.filter((g) => g.n >= SUPPRESS_AFTER).map((g) => g.topic)
}
export const isSuppressed = (title: string, suppressed: string[]) => suppressed.some((t) => sameTopic(t, title))

/** Lines for the week planner's prompt from what the owner rejected. */
export function plannerAvoidText(suppressed: string[], feedback: FeedbackRecord[], now = new Date()): string {
  const month = now.getTime() - 60 * 86_400_000
  const timing = feedback.filter((f) => negative(f) && f.reason === "bad_timing" && Date.parse(f.at) >= month).length
  return [
    suppressed.length ? `The owner said these topics are not relevant to their business. Never propose them or a close variant: ${suppressed.map((t) => `"${t}"`).join("; ")}.` : "",
    timing >= 2 ? "The owner rejected recent pieces for bad timing: only tie a piece to a date or event when a fact with that date is given, and keep the rest evergreen." : "",
  ].filter(Boolean).join("\n")
}

export const STREAK = 3
/**
 * True when the newest three verdicts are all rejections (thumbs down or deleted) and nothing was
 * approved or published since the first of them. `approvedAt` = times the owner approved anything.
 */
export function rejectionStreak(feedback: FeedbackRecord[], approvedAt: string[] = []): { flagged: boolean; items: FeedbackRecord[] } {
  const newest = [...feedback].sort((a, b) => b.at.localeCompare(a.at)).slice(0, STREAK)
  if (newest.length < STREAK || !newest.every(negative)) return { flagged: false, items: [] }
  const first = newest[newest.length - 1].at
  if (approvedAt.some((t) => t > first)) return { flagged: false, items: [] }
  return { flagged: true, items: newest }
}

// ── Style rules ────────────────────────────────────────────────────────────────────────────────

export type LearnedRule = {
  id: string
  /** The instruction every writer follows ("Don't use exclamation marks."). */
  rule: string
  /** What I tell the owner I saw ("You cut exclamation marks from 3 drafts."). */
  noticed: string
  /** Edit and feedback ids that back it (the provenance). Always 2 or more. */
  evidence: string[]
  /** new = a suggestion only, NOT used in writing until the owner taps Keep; kept = the owner said yes, writers follow it; off = the owner said no (never used, never proposed again). */
  status: "new" | "kept" | "off"
  by: "code" | "model"
  at: string
  decidedAt?: string
}
export const MAX_RULES = 5
export const MIN_EVIDENCE = 2

const ruleId = (s: string) => {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return `r${h.toString(36)}`
}
const noDash = (s: string) => s.replace(/\s*[—–]\s*/g, ", ").replace(/\s+-\s+/g, ", ")
const ruleKey = (s: string) => topicWords(s).sort().join(" ")
const sameRule = (a: string, b: string) => ruleKey(a) === ruleKey(b) || sameTopic(a, b)

type Proposal = { rule: string; noticed: string; evidence: string[]; by: "code" | "model" }
const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`

/** Rules the numbers alone show, no model needed. Each is only proposed with 2+ edits (or 2+ same-reason rejections) behind it. */
export function signalRules(edits: EditRecord[], feedback: FeedbackRecord[]): Proposal[] {
  const out: Proposal[] = []
  const where = (test: (e: EditRecord) => boolean) => edits.filter(test).map((e) => e.id)
  const add = (ids: string[], rule: string, noticed: (k: number) => string) => { if (ids.length >= MIN_EVIDENCE) out.push({ rule, noticed: noticed(ids.length), evidence: ids, by: "code" }) }

  add(where((e) => e.signals.bangs[0] > 0 && e.signals.bangs[1] === 0), "Don't use exclamation marks.", (k) => `You cut the exclamation marks from ${n(k, "draft", "drafts")}.`)
  add(where((e) => e.signals.emoji[0] > 0 && e.signals.emoji[1] === 0), "Don't use emoji.", (k) => `You took the emoji out of ${n(k, "draft", "drafts")}.`)
  add(where((e) => e.signals.hashtags[0] > 0 && e.signals.hashtags[1] === 0), "Don't add hashtags unless the owner's brand rules list them.", (k) => `You removed the hashtags from ${n(k, "draft", "drafts")}.`)
  add(where((e) => e.signals.prices[0] > 0 && e.signals.prices[1] === 0), "Never mention prices or discounts.", (k) => `You took the price out of ${n(k, "draft", "drafts")}.`)
  add(where((e) => e.signals.intro[0] >= 25 && e.signals.intro[1] > 0 && e.signals.intro[1] <= e.signals.intro[0] * 0.7), "Keep the opening short: get to the point in the first two sentences.", (k) => `You shortened the opening of ${n(k, "draft", "drafts")}.`)
  const shorter = where((e) => e.signals.wordsBefore >= 40 && e.signals.wordsAfter <= e.signals.wordsBefore * 0.75)
  const tooLong = feedback.filter((f) => negative(f) && f.reason === "too_long").map((f) => `fb:${f.id}`)
  const both = [...shorter, ...tooLong]
  if (both.length >= MIN_EVIDENCE) out.push({ rule: "Write shorter: about a quarter fewer words than usual, and cut any sentence that repeats another.", noticed: shorter.length && tooLong.length ? `You cut ${n(shorter.length, "draft", "drafts")} down and called ${n(tooLong.length, "draft", "drafts")} too long.` : shorter.length ? `You cut ${n(shorter.length, "draft", "drafts")} down by a quarter or more.` : `You called ${n(tooLong.length, "draft", "drafts")} too long.`, evidence: both, by: "code" })
  add(where((e) => e.signals.questions[0] > 0 && e.signals.questions[1] === 0 && e.kind !== "blog"), "Don't open or close with a question.", (k) => `You removed the questions from ${n(k, "draft", "drafts")}.`)
  return out
}

/**
 * THE GATE. A proposed rule survives only when 2+ distinct, real edits or feedback items back it,
 * it isn't one the owner already said no to (or already has), and it reads as one short
 * instruction. Returns the brand's rules after merging: decided rules untouched, at most 5 kept or waiting.
 */
export function gateRules(existing: LearnedRule[], proposals: Proposal[], known: { edits: EditRecord[]; feedback: FeedbackRecord[] }, now = new Date()): { rules: LearnedRule[]; added: LearnedRule[] } {
  const ids = new Set([...known.edits.map((e) => e.id), ...known.feedback.map((f) => `fb:${f.id}`)])
  const rules = [...existing]
  const added: LearnedRule[] = []
  for (const p of proposals) {
    const rule = noDash(p.rule).replace(/\s+/g, " ").trim()
    const noticed = noDash(p.noticed).replace(/\s+/g, " ").trim()
    if (rule.length < 8 || rule.length > 160 || noticed.length < 8 || noticed.length > 200) continue
    const evidence = [...new Set(p.evidence)].filter((e) => ids.has(e))
    if (evidence.length < MIN_EVIDENCE) continue
    // "Wrong fact" is a fact to fix, never a style rule; a rule that names a number isn't style either.
    if (/\d/.test(rule) && p.by === "model") continue
    const dup = rules.find((r) => sameRule(r.rule, rule))
    if (dup) { if (dup.status !== "off") dup.evidence = [...new Set([...dup.evidence, ...evidence])].slice(-12); continue }
    if (rules.filter((r) => r.status !== "off").length >= MAX_RULES) continue
    const row: LearnedRule = { id: ruleId(ruleKey(rule)), rule, noticed, evidence, status: "new", by: p.by, at: now.toISOString() }
    if (rules.some((r) => r.id === row.id)) continue
    rules.push(row)
    added.push(row)
  }
  return { rules, added }
}

export function decideRule(rules: LearnedRule[], id: string, keep: boolean, now = new Date()): LearnedRule[] {
  return rules.map((r) => (r.id === id ? { ...r, status: keep ? "kept" as const : "off" as const, decidedAt: now.toISOString() } : r))
}

/**
 * Prompt lines for voiceText(): ONLY rules the owner kept. A new rule is a suggestion on the
 * "I noticed how you edit" card and changes nothing until they tap Keep (owner decision 2026-12-01);
 * "Don't do that" turns it off for good.
 */
export function learnedText(rules: LearnedRule[] | null | undefined): string {
  const on = (rules ?? []).filter((r) => r.status === "kept")
  return on.length ? `Learned from the owner's own edits and feedback (follow these):\n${on.map((r) => `- ${r.rule}`).join("\n")}` : ""
}

/** The edits and feedback as text for the model that proposes rules (lib/learning/distill.ts). */
export function evidenceText(edits: EditRecord[], feedback: FeedbackRecord[]): string {
  const e = edits.map((x) => `EDIT ${x.id} (${KIND_NAME[x.kind]}, ${x.signals.wordsBefore} → ${x.signals.wordsAfter} words)\n${x.changes.map((c) => `  I wrote: "${c.del || "(nothing)"}"\n  Owner changed it to: "${c.add || "(removed)"}"`).join("\n")}`)
  const f = feedback.filter((x) => negative(x) && x.reason && x.reason !== "wrong_fact").map((x) => `FEEDBACK fb:${x.id} (${KIND_NAME[x.kind]}): rejected as "${REASONS.find((r) => r.key === x.reason)?.label}"${x.note ? `, the owner wrote: "${x.note}"` : ""}${x.topic ? `, topic: "${x.topic}"` : ""}`)
  return [...e, ...f].join("\n\n")
}
