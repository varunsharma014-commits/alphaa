// Carrying the free check (/start) into the paid account: the pure part (no database, no network).
// What a ScanLead holds (ogData.quickFix, demoTeaser, demoWeek, snapshot) → what the account gets,
// which plan may see it, and the text checks every imported piece must pass.
// The writes are in lib/free-check.ts. Tested in scripts/test-first-run.ts.
import { bodyProblems, firstLine, hookProblems, numbersFrom, type CheckCtx } from "@/lib/creative/checks"
import { hasPlaceholders } from "@/lib/brackets"
import { draftKey } from "@/lib/draft-dedupe"

export const FREE_CHECK = "free_check" as const

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null)

/** A stable short key: the same piece is the same key on every run (idempotent imports). */
export function keyOf(kind: string, text: string): string {
  const k = draftKey(text, 400)
  let h = 5381
  for (let i = 0; i < k.length; i++) h = ((h << 5) + h + k.charCodeAt(i)) >>> 0
  return `${kind}:${h.toString(36)}${k.length.toString(36)}`
}

export type LeadLike = { id: string; businessName: string | null; businessUrl: string | null; city: string | null; ogData: unknown; engineResponses: unknown }

export type FcPage = { key: string; scanId: string; title: string; markdown: string; excerpt: string; topic: string; jsonLd: string | null; dropped: number }
export type FcPost = { key: string; scanId: string; kind: "social" | "google"; title: string; why: string; text: string; headline: string | null; day: string | null }
export type FcIdea = { key: string; scanId: string; title: string; why: string }
export type FcRival = { key: string; scanId: string; host: string; name: string; aiMentions: number; checked: number; googleRank: number | null }
export type FcBrand = { logo: string | null; colors: string[]; font: string | null; tone: string | null }
export type Bundle = {
  scanIds: string[]
  page: FcPage | null
  posts: FcPost[]
  ideas: FcIdea[]
  rivals: FcRival[]
  brand: FcBrand | null
  /** The facts the free check wrote from (their own words + what the AIs said): the only numbers a carried post may use. */
  facts: string
}

// ── The FAQ draft → a website page draft ─────────────────────────────────────
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", mdash: ",", ndash: "-" }
const decode = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
const inline = (html: string) =>
  decode(
    html
      .replace(/<a\s[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, t) => `[${t.replace(/<[^>]+>/g, "").trim()}](${href})`)
      .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  ).replace(/[ \t]+/g, " ").trim()

/** The question/answer pairs of a quick-fix FAQ block (<h3> question, then its paragraphs and lists). */
export function faqPairs(faqHtml: string): { q: string; a: string }[] {
  const html = faqHtml.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  const parts = html.split(/<h3[^>]*>/i).slice(1)
  const out: { q: string; a: string }[] = []
  for (const p of parts) {
    const end = p.search(/<\/h3>/i)
    if (end < 0) continue
    const q = inline(p.slice(0, end))
    const body = p.slice(end + 5)
    const blocks: string[] = []
    const re = /<(p|li)[^>]*>([\s\S]*?)<\/\1>/gi
    let m: RegExpExecArray | null
    while ((m = re.exec(body))) {
      const t = inline(m[2])
      if (t) blocks.push(m[1].toLowerCase() === "li" ? `- ${t}` : t)
    }
    const a = blocks.join("\n\n").replace(/\n\n- /g, "\n- ")
    if (q && a) out.push({ q, a })
  }
  return out
}

/**
 * The page draft made from the FAQ block. A question whose answer still has a [placeholder] is left
 * out (nothing with a blank to fill is carried over); fewer than 2 complete answers = no page.
 */
export function pageFromQuickFix(scanId: string, businessName: string | null, quickFix: unknown): FcPage | null {
  if (!isRecord(quickFix)) return null
  const faqHtml = str(quickFix.faqHtml)
  if (!faqHtml) return null
  const all = faqPairs(faqHtml)
  const pairs = all.filter((p) => !hasPlaceholders(`${p.q}\n${p.a}`))
  if (pairs.length < 2) return null
  const target = str(quickFix.targetQuestion)
  const lead = pairs.find((p) => target && draftKey(p.q) === draftKey(target)) ?? pairs[0]
  const name = businessName?.trim()
  const title = (name ? `${name}: answers to what customers ask` : "Answers to what customers ask").slice(0, 90)
  const ordered = [lead, ...pairs.filter((p) => p !== lead)]
  const markdown = ordered.map((p) => `## ${p.q}\n\n${p.a}`).join("\n\n")
  const first = lead.a.split(/\n/)[0]
  const excerpt = first.length > 160 ? `${first.slice(0, 157).replace(/\s+\S*$/, "")}…` : first
  return { key: `page:${scanId}`, scanId, title, markdown, excerpt, topic: lead.q, jsonLd: all.length === pairs.length ? str(quickFix.jsonLd) : null, dropped: all.length - pairs.length }
}

// ── The teaser post and the demo week → social posts and a Google update ────
function postsOf(scanId: string, og: Record<string, unknown>): FcPost[] {
  const out: FcPost[] = []
  const teaser = isRecord(og.demoTeaser) && og.demoTeaser.v === 1 ? og.demoTeaser : null
  const teaserText = teaser ? str(teaser.text) : null
  const week = isRecord(og.demoWeek) && og.demoWeek.v === 1 ? og.demoWeek : null
  const items = week && Array.isArray(week.items) ? (week.items.filter(isRecord) as Record<string, unknown>[]) : []
  for (const i of items) {
    const kind = i.kind === "google" ? "google" : i.kind === "social" ? "social" : null
    const text = str(i.text)
    if (!kind || !text || i.failed === true) continue
    const isTeaser = !!teaserText && draftKey(text) === draftKey(teaserText)
    out.push({ key: keyOf(kind, text), scanId, kind, title: str(i.title) ?? "", why: str(i.why) ?? "", text, headline: str(i.headline) ?? (isTeaser ? str(teaser!.headline) : null), day: str(i.day) })
  }
  if (teaser && teaserText && !out.some((p) => p.kind === "social" && draftKey(p.text) === draftKey(teaserText))) {
    out.unshift({ key: keyOf("social", teaserText), scanId, kind: "social", title: str(teaser.title) ?? "", why: str(teaser.why) ?? "", text: teaserText, headline: str(teaser.headline), day: null })
  }
  return out
}

/** How many of the AIs asked answered each question without naming the business (from the scan itself). */
export function questionCounts(lead: LeadLike): { query: string; skipped: number; total: number }[] {
  const og = isRecord(lead.ogData) ? lead.ogData : {}
  const out: { query: string; skipped: number; total: number }[] = []
  const resp = isRecord(lead.engineResponses) ? (Object.values(lead.engineResponses).filter(isRecord) as Record<string, unknown>[]) : []
  const q0 = str(resp.find((r) => typeof r.query === "string")?.query) ?? (isRecord(og.insights) ? str(og.insights.query) : null)
  if (resp.length && q0) out.push({ query: q0, skipped: resp.filter((r) => r.appeared !== true).length, total: resp.length })
  for (const q of Array.isArray(og.questions) ? (og.questions.filter(isRecord) as Record<string, unknown>[]).slice(1) : []) {
    const a = isRecord(q.answers) ? (Object.values(q.answers).filter(isRecord) as Record<string, unknown>[]) : []
    const query = str(q.query)
    if (query && a.length) out.push({ query, skipped: a.filter((x) => x.appeared !== true).length, total: a.length })
  }
  return out
}

/**
 * The reason shown with a carried page idea. The free check's own sentence is NOT trusted (it was
 * wrong about who was named, audit 2026-11-29): the count is worked out again from the answers.
 */
export function ideaWhy(why: string, counts: { query: string; skipped: number; total: number }[]): string {
  const hit = counts.find((c) => c.query.length > 8 && why.toLowerCase().includes(c.query.toLowerCase()))
  if (!hit) return "From your free check: a page that answers a question customers ask AI."
  if (hit.skipped === 0) return `From your free check: all ${hit.total} AIs named you for “${hit.query}”. This page keeps that answer yours.`
  return `From your free check: ${hit.skipped} of ${hit.total} AIs answered “${hit.query}” without naming you.`
}

const hostOf = (v: string | null): string | null => {
  const h = (v ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0]
  return h && h.includes(".") ? h : null
}

/** Everything the free check made, newest scan first per kind of thing. */
export function collect(leads: LeadLike[]): Bundle {
  const b: Bundle = { scanIds: [], page: null, posts: [], ideas: [], rivals: [], brand: null, facts: "" }
  const used = new Set<string>()
  const facts: string[] = []
  let snapshotDone = false
  for (const lead of leads) {
    const og = isRecord(lead.ogData) ? lead.ogData : {}
    let took = false
    if (!b.page) {
      b.page = pageFromQuickFix(lead.id, lead.businessName, og.quickFix)
      took ||= !!b.page
    }
    if (!b.posts.length) {
      b.posts = postsOf(lead.id, og)
      took ||= b.posts.length > 0
    }
    const snap = isRecord(og.snapshot) && og.snapshot.v === 1 ? og.snapshot : null
    if (snap && !snapshotDone) {
      snapshotDone = true
      took = true
      const brand = isRecord(snap.brand) ? snap.brand : null
      if (brand) b.brand = { logo: str(brand.logo), colors: Array.isArray(brand.colors) ? brand.colors.filter((c): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 4) : [], font: str(brand.font), tone: str(brand.tone) }
      const counts = questionCounts(lead)
      const content = isRecord(snap.content) ? snap.content : {}
      for (const i of Array.isArray(content.ideas) ? (content.ideas.filter(isRecord) as Record<string, unknown>[]) : []) {
        const title = str(i.title)
        if (title) b.ideas.push({ key: keyOf("idea", title), scanId: lead.id, title: title.slice(0, 140), why: ideaWhy(str(i.why) ?? "", counts) })
      }
      const mine = hostOf(lead.businessUrl)
      for (const r of Array.isArray(snap.competitors) ? (snap.competitors.filter(isRecord) as Record<string, unknown>[]) : []) {
        const host = hostOf(str(r.domain))
        const name = str(r.name)
        // A rival with no website can't be watched (nothing to read): it stays on the free check.
        if (!host || !name || host === mine) continue
        b.rivals.push({ key: `rival:${host}`, scanId: lead.id, host, name, aiMentions: Number(r.aiMentions) || 0, checked: Number(r.checked) || 0, googleRank: typeof r.googleRank === "number" ? r.googleRank : null })
      }
    }
    if (!took) continue
    used.add(lead.id)
    const insights = isRecord(og.insights) ? og.insights : {}
    const week = isRecord(og.demoWeek) ? og.demoWeek : {}
    const trends = Array.isArray(week.trends) ? (week.trends.filter(isRecord) as Record<string, unknown>[]).map((t) => `${str(t.title) ?? ""} ${str(t.when) ?? ""} ${str(t.why) ?? ""}`) : []
    const resp = isRecord(lead.engineResponses) ? (Object.values(lead.engineResponses).filter(isRecord) as Record<string, unknown>[]) : []
    facts.push(
      [lead.businessName, lead.businessUrl, lead.city, str(og.title), str(og.description), str(insights.industry), str(insights.query), ...trends, ...resp.map((r) => `${str(r.query) ?? ""} ${Array.isArray(r.mentioned) ? r.mentioned.join(" ") : ""}`), `${resp.length} ${resp.filter((r) => r.appeared === true).length} ${resp.filter((r) => r.appeared !== true).length}`]
        .filter(Boolean)
        .join("\n"),
    )
  }
  b.scanIds = [...used]
  b.facts = facts.join("\n")
  return b
}

// ── Checks every carried text must pass (same rules the writers run) ─────────
export type TextRules = { banned?: string[]; brand?: string | null }

function bannedHit(text: string, banned: string[] | undefined): string | null {
  const low = text.toLowerCase()
  for (const b of banned ?? []) {
    const w = b.trim().toLowerCase()
    if (w && new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}\\p{N}]|$)`, "u").test(low)) return b
  }
  return null
}

/** Why a carried post can't be imported (empty = fine). Numbers must come from the free check's own facts. */
export function postProblems(p: Pick<FcPost, "kind" | "text" | "title" | "why">, facts: string, rules: TextRules = {}): string[] {
  const out: string[] = []
  const text = p.text.trim()
  if (text.length < 40) out.push("too short")
  if (hasPlaceholders(text)) out.push("a [placeholder] is still in it")
  const banned = bannedHit(text, rules.banned)
  if (banned) out.push(`uses “${banned}”, a word on the never-use list`)
  const ctx: CheckCtx = { allowed: numbersFrom(facts, p.title, p.why), brand: rules.brand ?? null }
  if (p.kind === "social") {
    if (text.length > 2200) out.push("too long for a social post")
    const hook = firstLine(text)
    out.push(...hookProblems(hook, ctx, { maxChars: 220 }).map((x) => `first line: ${x}`))
    out.push(...bodyProblems(text.split(/\n/).slice(1).join("\n"), ctx))
  } else {
    if (text.length > 1500) out.push("too long for a Google update")
    out.push(...bodyProblems(text, ctx))
  }
  return [...new Set(out)]
}

/** Why a carried page or idea can't be imported (the page's numbers were checked against the site when it was written). */
export function proseProblems(text: string, rules: TextRules = {}): string[] {
  const out: string[] = []
  if (hasPlaceholders(text)) out.push("a [placeholder] is still in it")
  const banned = bannedHit(text, rules.banned)
  if (banned) out.push(`uses “${banned}”, a word on the never-use list`)
  if (/\b(best|#1|leading|award[- ]winning)\b/i.test(text.replace(/[“"][^”"]*[”"]/g, " "))) out.push("a claim I can’t back up")
  return out
}

/** Social posts and Google updates are Pro and up; everything else comes with every plan. */
export const needsPro = (kind: "page" | "social" | "google" | "idea" | "rival") => kind === "social" || kind === "google"

// ── The import record (one MockActivity row per brand, type "free_check_import") ─────────────
export type ItemStatus = "imported" | "held" | "rejected"
export type ImportItem = {
  key: string
  kind: "page" | "social" | "google" | "idea" | "rival"
  status: ItemStatus
  title: string
  scanId: string
  /** The account row it became (post_draft / social_post / GbpPost / free_check_idea id). */
  id?: string
  imageId?: string | null
  /** Why it stayed out (rejected), in plain words. */
  why?: string
  /** Held for an upgrade (Starter): the post itself, so Pro reveals it later. */
  held?: FcPost
  /** A rival waiting for the competitor step to read its site. */
  rival?: FcRival
  at: string
}
export type ImportRecord = { v: 1; source: typeof FREE_CHECK; scanIds: string[]; items: ImportItem[]; brandSeeded?: boolean; tone?: string | null; at: string; updatedAt: string }

export const emptyRecord = (now = new Date()): ImportRecord => ({ v: 1, source: FREE_CHECK, scanIds: [], items: [], at: now.toISOString(), updatedAt: now.toISOString() })

export type Todo = { page: FcPage | null; posts: FcPost[]; ideas: FcIdea[]; rivals: FcRival[] }

/**
 * What this run still has to do: everything in the bundle that the record hasn't settled yet.
 * Imported and rejected pieces are never touched again; a held post comes back once the plan allows it.
 */
export function plan(bundle: Bundle, record: ImportRecord, pro: boolean): { todo: Todo; hold: FcPost[] } {
  const settled = new Map(record.items.map((i) => [i.key, i]))
  const open = (key: string) => !settled.has(key)
  const posts: FcPost[] = []
  const hold: FcPost[] = []
  const seen = new Set<string>()
  const consider = (p: FcPost) => {
    if (seen.has(p.key)) return
    seen.add(p.key)
    const s = settled.get(p.key)
    if (s && s.status !== "held") return
    if (pro) posts.push(p)
    else if (!s) hold.push(p)
  }
  bundle.posts.forEach(consider)
  // Held on an earlier run (the scan may no longer match): still revealed by an upgrade.
  for (const i of record.items) if (i.status === "held" && i.held) consider(i.held)
  return {
    todo: {
      page: bundle.page && open(bundle.page.key) ? bundle.page : null,
      posts,
      ideas: bundle.ideas.filter((i) => open(i.key)),
      rivals: bundle.rivals.filter((r) => open(r.key)),
    },
    hold,
  }
}

/** Put a settled item into the record (replacing a held one with the same key). */
export function settle(record: ImportRecord, item: ImportItem): ImportRecord {
  return { ...record, items: [...record.items.filter((i) => i.key !== item.key), item], updatedAt: item.at }
}
