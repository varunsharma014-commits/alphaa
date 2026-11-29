// One summary of a free AI check, computed once from the scan's own data and reused by every
// line on /start (and by the snapshot cards). Pure and client-safe: no server imports, no AI.
//
// Why this exists (2026-11-29): the page said "no AI named Growth Turbine" on a check where all
// four did, "only 1 of 4" where it was 3 of 4, and "skipped you in 5 of 8" right before "You
// were named every time". Each line had its own counting (or a model's). Now every count comes
// from summarizeScan(), and sentences about counts are written in code, never by a model.

export const SCAN_ENGINES = ["chatgpt", "gemini", "claude", "perplexity"] as const
export type ScanEngine = (typeof SCAN_ENGINES)[number]
export type AnswerState = "found" | "missing" | "unknown"

export type QuestionSummary = {
  query: string
  /** Per AI: named the business, answered without it, or no answer on record. */
  states: Record<ScanEngine, AnswerState>
  /** Answers on record (unknown ones are not counted anywhere). */
  checked: number
  named: number
  skipped: number
  /** Other businesses named in the answers that left this one out (one list per such answer). */
  namedInstead: string[][]
}

export type ScanSummary = {
  /** Every question asked, the first (specific) one first. */
  questions: QuestionSummary[]
  first: QuestionSummary | null
  /** The broader questions asked after the first (empty when only one was asked). */
  extra: QuestionSummary[]
  /** Across every question: answers on record, how many named the business, how many didn't. */
  checked: number
  named: number
  skipped: number
  allNamed: boolean
  noneNamed: boolean
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}
// Old rows store a plain string per engine: only the evidence shape counts as an answer.
function evidence(v: unknown): { appeared: boolean; mentioned: string[]; query: string } | null {
  if (!isRecord(v) || typeof v.response !== "string" || typeof v.appeared !== "boolean") return null
  return {
    appeared: v.appeared,
    mentioned: Array.isArray(v.mentioned) ? v.mentioned.filter((m): m is string => typeof m === "string" && !!m.trim()) : [],
    query: typeof v.query === "string" ? v.query : "",
  }
}

function summarizeQuestion(query: string, answers: unknown): QuestionSummary {
  const a = isRecord(answers) ? answers : {}
  const states = {} as Record<ScanEngine, AnswerState>
  const namedInstead: string[][] = []
  let q = query
  for (const e of SCAN_ENGINES) {
    const ev = evidence(a[e])
    states[e] = ev ? (ev.appeared ? "found" : "missing") : "unknown"
    if (ev && !ev.appeared) namedInstead.push(ev.mentioned)
    if (!q && ev?.query) q = ev.query
  }
  const named = SCAN_ENGINES.filter((e) => states[e] === "found").length
  const skipped = SCAN_ENGINES.filter((e) => states[e] === "missing").length
  return { query: q, states, checked: named + skipped, named, skipped, namedInstead }
}

/** The whole check in numbers. `engineResponses` = the first question's answers; `ogData.questions`
 *  (when present) = every question asked, the first one included. */
export function summarizeScan(engineResponses: unknown, ogData: unknown): ScanSummary {
  const og = isRecord(ogData) ? ogData : {}
  const asked = Array.isArray(og.questions) ? og.questions.filter(isRecord) : []
  const firstQuery = asked.length && typeof asked[0].query === "string" ? asked[0].query : ""
  const first = summarizeQuestion(firstQuery, engineResponses)
  const extra = asked
    .slice(1)
    .map((q) => summarizeQuestion(typeof q.query === "string" ? q.query : "", q.answers))
    .filter((q) => q.query && q.checked > 0)
  const questions = first.checked > 0 ? [first, ...extra] : extra
  const checked = questions.reduce((n, q) => n + q.checked, 0)
  const named = questions.reduce((n, q) => n + q.named, 0)
  const skipped = checked - named
  return { questions, first: first.checked > 0 ? first : null, extra, checked, named, skipped, allNamed: checked > 0 && skipped === 0, noneNamed: checked > 0 && named === 0 }
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")

/** The sentence under the first question's four verdicts. With broader questions still to
 *  come it stays neutral: the overall line (overallLine) is the one conclusion. */
export function firstQuestionLine(s: ScanSummary): string {
  const q = s.first
  if (!q) return ""
  if (s.extra.length) {
    return q.named === q.checked ? `All ${q.checked} named you for that one.` : `${q.named} of ${q.checked} named you for that one.`
  }
  if (q.named === 0) return q.checked === 4 ? "None of them named you." : q.checked === 1 ? "It didn’t name you." : `None of the ${q.checked} named you.`
  if (q.named === q.checked) return q.checked === 1 ? "It named you. Now the job is staying there." : "All of them named you. That’s rare. Now the job is staying there."
  if (q.skipped === 1) return `${q.named} of ${q.checked} named you. Strong. The one that didn’t is where I start.`
  return `${q.named} of ${q.checked} named you.`
}

/** The one conclusion across every question asked. Used once, after the broader questions. */
export function overallLine(s: ScanSummary): string {
  if (!s.checked) return ""
  const across = `Across all ${s.questions.length} questions`
  if (s.allNamed) return `${across}, you were named in every answer, all ${s.checked}. Strong. The job now is staying there.`
  if (s.noneNamed) return `${across}, none of the ${s.checked} answers named you.`
  return `${across}, you were named in ${s.named} of ${s.checked} answers. The ${s.skipped} that skipped you ${plural(s.skipped, "is", "are")} where buyers who don’t know your niche go elsewhere, and where I’d start.`
}

/** Why a page idea is worth writing, from that question's real counts (never a model's words). */
export function ideaWhy(q: Pick<QuestionSummary, "query" | "named" | "checked" | "skipped">): string {
  const ask = `“${q.query}”`
  const ais = plural(q.checked, "AI", "AIs")
  if (q.checked === 0) return `Answers ${ask}.`
  if (q.skipped === 0) return q.checked === 1 ? `The 1 AI I asked named you for ${ask}. This page keeps you there.` : `All ${q.checked} ${ais} named you for ${ask}. This page keeps you there.`
  if (q.named === 0) return q.checked === 1 ? `The 1 AI I asked didn’t name you for ${ask}. This page answers it directly.` : `None of the ${q.checked} ${ais} named you for ${ask}. This page answers it directly.`
  return `${q.named} of ${q.checked} ${ais} named you for ${ask}. This page is for the ${q.skipped} that didn’t.`
}

/** A page worth writing. `q` = the question it answers (1-based); `gap` = the site check it
 *  closes. An idea with neither is an older saved one: its title is shown without a reason. */
export type PageIdea = { title: string; why: string; q?: number; gap?: string }

/** Page ideas from what the site itself is missing (failed site checks), reasons written here. */
export function gapIdeas(checks: { key: string; ok: boolean | null }[], businessName: string): PageIdea[] {
  const failed = (k: string) => checks.some((c) => c.key === k && c.ok === false)
  const out: PageIdea[] = []
  if (failed("faq")) out.push({ title: `Frequently asked questions about ${businessName}`, why: "Your site has no FAQ, the page AI quotes most easily.", gap: "faq" })
  if (failed("pages")) out.push({ title: "One page for each service you sell", why: "Your site has too few service pages for AI to quote.", gap: "pages" })
  if (failed("about")) out.push({ title: `About ${businessName}`, why: "Your site has no About page saying who you are.", gap: "about" })
  return out
}

/** "Pages I'd write next": one idea per question (the first one wins), never two with the same
 *  title or the same reason; open slots are filled from the site's own gaps. */
export function pickIdeas(ideas: PageIdea[], gaps: PageIdea[] = [], max = 3): PageIdea[] {
  const qs = new Set<number>()
  const titles = new Set<string>()
  const whys = new Set<string>()
  const out: PageIdea[] = []
  for (const i of [...ideas, ...gaps]) {
    if (out.length >= max) break
    const title = i.title.trim().toLowerCase()
    const why = i.why.trim().toLowerCase()
    const reasoned = typeof i.q === "number" || !!i.gap
    if (!title || titles.has(title)) continue
    if (typeof i.q === "number" && qs.has(i.q)) continue
    if (reasoned && why && whys.has(why)) continue
    titles.add(title)
    if (typeof i.q === "number") qs.add(i.q)
    if (reasoned && why) whys.add(why)
    out.push(i)
  }
  return out
}

/** The mark on a question's row: every AI on record named the business, some did, or none did. */
export type NamedMark = "all" | "some" | "none"
export function namedMark(q: Pick<QuestionSummary, "named" | "checked">): NamedMark {
  return q.checked > 0 && q.named === q.checked ? "all" : q.named > 0 ? "some" : "none"
}

export type InsteadRival = { name: string; answers: number }

/** Who was named in the answers that left the business out, most often first. Empty when every
 *  answer named the business: there is no "instead" then. */
export function namedInstead(s: ScanSummary, businessName: string, max = 3): { rivals: InsteadRival[]; missed: number; questions: string[] } {
  const mine = slug(businessName)
  const tally = new Map<string, InsteadRival>()
  for (const q of s.questions) {
    for (const names of q.namedInstead) {
      const seen = new Set<string>()
      for (const n of names) {
        const k = slug(n)
        if (!k || k === mine || (mine.length >= 5 && k.includes(mine)) || seen.has(k)) continue
        seen.add(k)
        const hit = tally.get(k)
        if (hit) hit.answers += 1
        else tally.set(k, { name: n.trim(), answers: 1 })
      }
    }
  }
  return {
    rivals: [...tally.values()].sort((a, b) => b.answers - a.answers).slice(0, max),
    missed: s.skipped,
    questions: s.questions.filter((q) => q.skipped > 0).map((q) => q.query),
  }
}

/** Site checks: a check that couldn't be run is unknown. It is not a pass and not a miss. */
export function checkCounts(checks: { ok: boolean | null }[]): { passed: number; failed: number; unknown: number; known: number } {
  const passed = checks.filter((c) => c.ok === true).length
  const failed = checks.filter((c) => c.ok === false).length
  return { passed, failed, unknown: checks.length - passed - failed, known: passed + failed }
}

/** "9 of 9" or, with checks that couldn't be run, "9 of 9 · 1 couldn’t check". */
export function checkScore(checks: { ok: boolean | null }[]): string {
  const c = checkCounts(checks)
  return `${c.passed} of ${c.known}${c.unknown ? ` · ${c.unknown} couldn’t check` : ""}`
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
/** "2026-11-28" (or a full ISO time) → "Nov 28"; the year is added when it isn't this year. */
export function shortDate(iso: string | null | undefined, now: Date = new Date()): string | null {
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(iso.trim())
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = m[3] ? Number(m[3]) : null
  if (mo < 1 || mo > 12 || (d !== null && (d < 1 || d > 31))) return null
  const base = d !== null ? `${MONTHS[mo - 1]} ${d}` : MONTHS[mo - 1]
  return y === now.getFullYear() ? base : `${base}, ${y}`
}

/** Where the agent posts on Pro. A homepage link to anything else is not a posting target. */
export const POSTING_TARGETS = ["Facebook", "Instagram", "LinkedIn"] as const
export function postingTargets(social: string[]): string[] {
  return POSTING_TARGETS.filter((p) => social.some((s) => s.toLowerCase() === p.toLowerCase()))
}
const list = (a: string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`)
/** The social line on the content card. Only real posting targets are ever named. */
export function socialLine(social: string[]): string {
  const t = postingTargets(social)
  return t.length
    ? `Your homepage links to ${list(t)}. On Pro I write and post there, and to your Google listing.`
    : "I didn’t find a Facebook, Instagram or LinkedIn link on your homepage. On Pro I write and post to all three once you connect them, and to your Google listing."
}
