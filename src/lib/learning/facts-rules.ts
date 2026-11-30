// What I know about the business, beyond the profile: hours, prices, years in business, the
// service list, the service area, phone, booking link, team names, guarantees, awards, and the
// owner's own key dates. Pure rules (client-safe, no DB): the store shape, source precedence
// (owner wins), reading a fact out of a [placeholder] the owner filled in, and the prompt block
// every writer gets so the same gap never comes back. DB side: lib/learning/facts.ts.
import { diffText } from "@/lib/text-diff"
import { changeRuns } from "./rules"
import { hasPlaceholders } from "@/lib/brackets"

export type FactSource = "owner" | "profile" | "site"
export type FactKind = "hours" | "price" | "years" | "services" | "area" | "phone" | "booking" | "team" | "guarantee" | "awards" | "other"

export const FACT_KINDS: { kind: FactKind; name: string; example: string }[] = [
  { kind: "hours", name: "Opening hours", example: "Mon to Fri 8am to 6pm, Sat 9am to 1pm" },
  { kind: "price", name: "Price", example: "Furnace tune-up: $129" },
  { kind: "years", name: "Years in business", example: "Since 2009" },
  { kind: "services", name: "Services", example: "Cleanings, whitening, implants" },
  { kind: "area", name: "Service area", example: "Kanata, Stittsville and Barrhaven" },
  { kind: "phone", name: "Phone", example: "613 555 0134" },
  { kind: "booking", name: "Booking link", example: "https://yourbusiness.com/book" },
  { kind: "team", name: "Team", example: "Dr. Priya Shah, owner" },
  { kind: "guarantee", name: "Guarantee or policy", example: "Free re-clean within 7 days" },
  { kind: "awards", name: "Award or licence", example: "TSSA licensed, Readers' Choice 2025" },
  { kind: "other", name: "Something else", example: "Anything I should know" },
]
export const kindName = (k: FactKind) => FACT_KINDS.find((x) => x.kind === k)?.name ?? "Fact"

export type Fact = {
  id: string
  kind: FactKind
  /** What the fact is, in a few words ("Price of a furnace tune-up"). */
  label: string
  value: string
  source: FactSource
  /** The [placeholder] or question this answered, when it was learned from one. */
  answered?: string
  /** Where I learned it ("a blog draft", "Settings", "your website"). */
  from?: string
  at: string
  /** Learned in the background and not yet shown to the owner as "Saved for next time". */
  untold?: boolean
}
/** A date the owner told me about (their anniversary, a yearly sale, a local event). */
export type KeyDate = { id: string; label: string; month: number; day: number; year?: number; at: string }
export type FactStore = {
  facts: Fact[]
  dates: KeyDate[]
  /** Keys of website/profile facts the owner deleted: a later read of the site must not bring them back. */
  removed?: string[]
  seededAt?: string
}
export const EMPTY_STORE: FactStore = { facts: [], dates: [] }
export const MAX_FACTS = 120
export const MAX_DATES = 30

const RANK: Record<FactSource, number> = { owner: 3, profile: 2, site: 1 }
/** One of each of these per business: a new one replaces the old one. */
const SINGLETON = new Set<FactKind>(["hours", "phone", "booking", "years", "area"])

const KIND_RES: [FactKind, RegExp][] = [
  ["booking", /\b(book(ing)?|appointment|reserv(e|ation)|calendar link|scheduling link)\b/i],
  ["hours", /\b(hours?|open(ing)?|clos(e|es|ed|ing)|days? (you|we)( are|'re|’re)? open)\b/i],
  ["price", /(\b(price|prices|pricing|cost|costs|fee|fees|rate|rates|charge|how much|starting (at|from)|per (hour|visit|month|session))\b|[$€£])/i],
  ["years", /\b(years?|since|founded|established|(year|when) (you|we) (started|opened|began))\b/i],
  ["phone", /\b(phone|telephone|tel|number to call|mobile)\b/i],
  ["area", /\b(service area|areas? (you|we) (serve|cover)|neighbou?rhoods?|suburbs?|towns?|cities|radius|where (you|we) (work|serve))\b/i],
  ["guarantee", /\b(guarantee[sd]?|warrant(y|ies)|polic(y|ies)|refunds?|returns?|cancellation|insur(ed|ance)|bonded)\b/i],
  ["awards", /\b(awards?|licen[cs]e[sd]?|certifi(ed|cation|cations|cate)|accredit\w*|member(ship)? of|association)\b/i],
  ["team", /\b(owner|founder|staff|team|technicians?|dentists?|doctors?|stylists?|lawyers?|agents?|name of|who (runs|owns))\b/i],
  ["services", /\b(services?|treatments?|products?|menu|speciali[sz]\w*|what (you|we) (do|offer))\b/i],
]
/** The kind of fact a label or a [placeholder] is about. */
export function kindOf(label: string): FactKind {
  for (const [k, re] of KIND_RES) if (re.test(label)) return k
  return "other"
}

const norm = (s: string) =>
  s.toLowerCase().replace(/[\[\]]/g, " ").replace(/[^a-z0-9$€£%]+/g, " ").replace(/\b(your|our|the|a|an|my|their|its|business(?:'s|s)?|company(?:'s|s)?|insert|add|enter|e g|eg)\b/g, " ").replace(/\s+/g, " ").trim().slice(0, 80)

/** What makes two facts "the same fact": the kind for one-per-business kinds, else kind + label. */
export const factKey = (kind: FactKind, label: string) => (SINGLETON.has(kind) ? kind : `${kind}:${norm(label)}`)

/** "[your price for a tune-up]" → "Price for a tune-up". */
export function cleanLabel(placeholder: string): string {
  const t = placeholder.replace(/^\s*\[|\]\s*$/g, "").replace(/^\s*(insert|add|enter|fill in)\s+/i, "").replace(/^\s*(your|our|the|a|an)\s+/i, "").replace(/\s+/g, " ").trim()
  return t ? t[0].toUpperCase() + t.slice(1, 90) : "Fact"
}
const cleanValue = (v: string) => v.replace(/\s+/g, " ").trim().slice(0, 300)
const newId = (seed: string) => {
  let h = 5381
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0
  return `f${h.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export type FactInput = { kind?: FactKind; label: string; value: string; source: FactSource; answered?: string; from?: string; untold?: boolean }
export type Upsert = { store: FactStore; fact: Fact | null; /** new = first time I know this, changed = a new value, kept = an equal or stronger fact was already there. */ result: "new" | "changed" | "kept" }

/**
 * Add or replace one fact. Owner facts win over profile, profile over website; an equal source
 * replaces (the newest answer is the truth). A website/profile fact the owner deleted stays gone.
 */
export function upsertFact(store: FactStore, input: FactInput, now = new Date()): Upsert {
  const value = cleanValue(input.value)
  const label = cleanLabel(input.label)
  if (!value || hasPlaceholders(value)) return { store, fact: null, result: "kept" }
  const kind = input.kind ?? kindOf(`${label} ${input.answered ?? ""}`)
  const key = factKey(kind, label)
  if (input.source !== "owner" && store.removed?.includes(key)) return { store, fact: null, result: "kept" }
  const i = store.facts.findIndex((f) => factKey(f.kind, f.label) === key)
  const old = i >= 0 ? store.facts[i] : null
  if (old && RANK[old.source] > RANK[input.source]) return { store, fact: old, result: "kept" }
  if (old && old.value === value && old.source === input.source) return { store, fact: old, result: "kept" }
  const fact: Fact = { id: old?.id ?? newId(key), kind, label, value, source: input.source, ...(input.answered ? { answered: input.answered.slice(0, 200) } : {}), ...(input.from ? { from: input.from.slice(0, 80) } : {}), at: now.toISOString(), ...(input.untold ? { untold: true } : {}) }
  const facts = old ? store.facts.map((f, k) => (k === i ? fact : f)) : [...store.facts, fact]
  // Over the cap: the oldest website facts go first, the owner's never.
  while (facts.length > MAX_FACTS) {
    const drop = facts.findIndex((f) => f.source === "site" && f.id !== fact.id)
    if (drop < 0) break
    facts.splice(drop, 1)
  }
  if (facts.length > MAX_FACTS) return { store, fact: null, result: "kept" }
  // The owner stating it again lifts an earlier delete.
  const removed = input.source === "owner" ? store.removed?.filter((k) => k !== key) : store.removed
  return { store: { ...store, facts, ...(removed ? { removed } : {}) }, fact, result: old ? "changed" : "new" }
}

/** Delete a fact. A website/profile fact is remembered as removed so the next read doesn't re-add it. */
export function removeFact(store: FactStore, id: string): FactStore {
  const f = store.facts.find((x) => x.id === id)
  if (!f) return store
  const key = factKey(f.kind, f.label)
  const removed = f.source === "owner" ? store.removed : [...new Set([...(store.removed ?? []), key])].slice(-200)
  return { ...store, facts: store.facts.filter((x) => x.id !== id), ...(removed ? { removed } : {}) }
}

/** The owner edits a fact in Settings: it becomes theirs, whatever it was before. */
export function editFact(store: FactStore, id: string, patch: { label?: string; value?: string; kind?: FactKind }, now = new Date()): FactStore {
  const value = patch.value != null ? cleanValue(patch.value) : null
  if (value === "") return store
  return {
    ...store,
    facts: store.facts.map((f) => {
      if (f.id !== id) return f
      const { untold: _u, ...rest } = f
      void _u
      return { ...rest, ...(patch.label?.trim() ? { label: patch.label.trim().slice(0, 90) } : {}), ...(value ? { value } : {}), ...(patch.kind ? { kind: patch.kind } : {}), source: "owner" as const, at: now.toISOString() }
    }),
  }
}

// ── Reading a fact out of an edit ──────────────────────────────────────────────────────────────

const ONE_PLACEHOLDER = /^([("“'*_]*)\[([^\]\n]{2,})\]([.,;:!?)"”'*_]*)$/
export type Fill = { placeholder: string; label: string; value: string; kind: FactKind }

/**
 * The [placeholders] the owner replaced between two versions of a text, with what they typed.
 * Strict on purpose: only a change that swaps exactly one placeholder for a short value counts
 * (a rewritten sentence teaches nothing reliable). "[check: …]" flags are not facts to learn.
 */
export function bracketFills(before: string, after: string): Fill[] {
  if (!hasPlaceholders(before)) return []
  const out: Fill[] = []
  for (const r of changeRuns(diffText(before, after))) {
    const m = r.del.trim().match(ONE_PLACEHOLDER)
    if (!m) continue
    const inner = m[2].trim()
    if (/^check:/i.test(inner) || /^!/.test(inner)) continue
    let value = r.add.trim()
    // The same wrapping punctuation the placeholder had isn't part of the answer.
    if (m[1] && value.startsWith(m[1])) value = value.slice(m[1].length)
    if (m[3] && value.endsWith(m[3])) value = value.slice(0, -m[3].length)
    value = value.replace(/^\*\*|\*\*$/g, "").trim()
    if (!value || value.length > 160 || /\n/.test(value) || /[\[\]]/.test(value)) continue
    if (value.toLowerCase() === inner.toLowerCase()) continue
    if (!out.some((f) => f.placeholder === inner)) out.push({ placeholder: inner, label: cleanLabel(inner), value, kind: kindOf(inner) })
  }
  return out
}

// ── Key dates ──────────────────────────────────────────────────────────────────────────────────

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
export const dateText = (d: { month: number; day: number; year?: number }) => `${MONTHS[d.month - 1]} ${d.day}${d.year ? `, ${d.year}` : ""}`
export function validDate(month: number, day: number, year?: number): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1) return false
  return day <= new Date(Date.UTC(year ?? 2024, month, 0)).getUTCDate()
}
export function addDate(store: FactStore, d: { label: string; month: number; day: number; year?: number }, now = new Date()): FactStore {
  const label = d.label.replace(/\s+/g, " ").trim().slice(0, 80)
  if (!label || !validDate(d.month, d.day, d.year) || store.dates.length >= MAX_DATES) return store
  const same = (x: KeyDate) => x.label.toLowerCase() === label.toLowerCase()
  const row: KeyDate = { id: store.dates.find(same)?.id ?? newId(label), label, month: d.month, day: d.day, ...(d.year ? { year: d.year } : {}), at: now.toISOString() }
  return { ...store, dates: [...store.dates.filter((x) => !same(x)), row] }
}
export const removeDate = (store: FactStore, id: string): FactStore => ({ ...store, dates: store.dates.filter((d) => d.id !== id) })

// ── For prompts ────────────────────────────────────────────────────────────────────────────────

export const FACTS_HEADER = "WHAT I KNOW ABOUT THIS BUSINESS"
const SRC: Record<FactSource, string> = { owner: "the owner told me", profile: "from their profile", site: "from their website" }

/** The facts as prompt lines: owner facts first. Empty string when there is nothing. */
export function factsBlock(store: FactStore | null | undefined, max = 40): string {
  if (!store || (!store.facts.length && !store.dates.length)) return ""
  const facts = [...store.facts].sort((a, b) => RANK[b.source] - RANK[a.source] || b.at.localeCompare(a.at)).slice(0, max)
  const lines = facts.map((f) => (f.from === "our chat" ? `- ${f.value} (${SRC[f.source]})` : `- ${f.label}: ${f.value} (${SRC[f.source]})`))
  const dates = store.dates.map((d) => `- ${d.label}: ${dateText(d)} (the owner told me)`)
  return [
    `${FACTS_HEADER} (true, checked facts. Use one wherever it fits instead of a [placeholder], keep every value exactly as given, and never write a [placeholder] for something listed here):`,
    ...lines,
    ...(dates.length ? ["Dates that matter to this business:", ...dates] : []),
  ].join("\n")
}

/** Everything known, as plain text: a number check treats these as allowed sources. */
export const factsNumbersText = (store: FactStore | null | undefined) =>
  store ? [...store.facts.map((f) => `${f.label} ${f.value}`), ...store.dates.map((d) => `${d.label} ${dateText(d)}`)].join("\n") : ""

// ── Facts read from the owner's own website ────────────────────────────────────────────────────

const squash = (s: string) => s.toLowerCase().replace(/[\s ]+/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim()
const digits = (s: string) => s.match(/\d[\d,.]*/g)?.map((d) => d.replace(/[,.]+$/, "")) ?? []

/** Keep only facts whose quote is really on the page and whose numbers are all in that quote. Pure. */
export function verifiedSiteFacts(found: { kind: FactKind; label: string; value: string; quote: string }[], pageText: string): { kind: FactKind; label: string; value: string }[] {
  const page = squash(pageText)
  return found.flatMap((f) => {
    const q = squash(f.quote)
    if (q.length < 6 || !page.includes(q)) return []
    if (digits(f.value).some((d) => !q.includes(d.toLowerCase()))) return []
    if (!f.value.trim() || f.value.length > 300) return []
    return [{ kind: f.kind, label: f.label, value: f.value.trim() }]
  })
}
