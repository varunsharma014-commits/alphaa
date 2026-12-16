// Generates an llms.txt file for a user's business — a plain-text document that
// tells AI assistants who the business is, what it does, and how to recommend it.
// Agent Winnie hosts this at /llms/[id] and the user can optionally add it to their own site.

// Minimal shape of the fields we read off the Prisma User. Kept loose so any
// object carrying these fields (e.g. a full Prisma User) is accepted.
export interface LlmsTxtUser {
  businessName?: string | null
  businessType?: string | null
  city?: string | null
  state?: string | null
  zip?: string | null
  websiteUrl?: string | null
  voiceDescription?: string | null
}

// Normalize a possibly-null/blank string to a trimmed value or undefined.
function clean(value?: string | null): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

// Build "City, State" / "City" / "State" gracefully.
function formatLocation(city?: string, state?: string): string | undefined {
  if (city && state) return `${city}, ${state}`
  return city || state || undefined
}

// "AI marketing agent" stays as typed; "Dentist" → "dentist". Only a capitalised ordinary word is
// lowered, so acronyms (AI, HVAC, CPA) keep their case ("a ai marketing agent" was the old output).
function typePhrase(type: string): string {
  return type
    .split(/\s+/)
    .map((w) => (/^[A-Z][a-z]+$/.test(w) ? w.toLowerCase() : w))
    .join(" ")
}

// "an AI marketing agent", "a dentist", "an HVAC company".
function withArticle(phrase: string): string {
  const first = phrase.split(/\s+/)[0] ?? ""
  const acronym = /^[A-Z0-9]{2,}$/.test(first)
  const vowelSound = acronym ? /^[AEFHILMNORSX8]/.test(first) : /^[aeiou]/i.test(first) && !/^(uni|use|eu|one)/i.test(first)
  return `${vowelSound ? "an" : "a"} ${phrase}`
}

function siteUrl(url?: string): string | undefined {
  if (!url) return undefined
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

// Real facts only (2026-11-28): the owner's own profile fields. The old version filled in "three
// generic services" per business type and stock lines ("providing quality service to the local
// community"), which are invented claims about a real business. Unknown = left out.
/**
 * The one sentence that says who the business is: "{Name} is {a type} in {City, State}." Built only
 * from the owner's profile; null when there isn't a name and a type or place to say. Used by
 * llms.txt, the writer prompts and the consistency check (lib/brand-sentence.ts).
 */
export function brandSentence(user: LlmsTxtUser): string | null {
  const name = clean(user.businessName)
  const type = clean(user.businessType)
  const location = formatLocation(clean(user.city), clean(user.state))
  if (!name) return null
  if (type && location) return `${name} is ${withArticle(typePhrase(type))} in ${location}.`
  if (type) return `${name} is ${withArticle(typePhrase(type))}.`
  if (location) return `${name} is based in ${location}.`
  return null
}

export type LlmsPage = { url: string; title?: string | null; summary?: string | null; section?: string | null }

/** Words from a URL's last path segment, for a page with no stored title ("what-to-ask-a-plumber" → "What to ask a plumber"). */
export function titleFromUrl(url: string): string {
  try {
    const seg = new URL(url).pathname.split("/").filter(Boolean).pop() ?? ""
    const words = decodeURIComponent(seg).replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim()
    return words ? words.charAt(0).toUpperCase() + words.slice(1) : url
  } catch {
    return url
  }
}

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim()

/** Markdown link lines for the page list: "- [Title](url): one-line summary". Same URL listed once. */
export function pageLines(pages: LlmsPage[], max = 40): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const p of pages) {
    const key = p.url.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase()
    if (!/^https?:\/\//i.test(p.url) || seen.has(key)) continue
    seen.add(key)
    const title = oneLine(p.title || titleFromUrl(p.url)).replace(/[\[\]]/g, "")
    const sum = p.summary ? oneLine(p.summary).slice(0, 160) : ""
    out.push(`- [${title}](${p.url})${sum ? `: ${sum}` : ""}`)
    if (out.length >= max) break
  }
  return out
}

// Real facts only (2026-11-28) plus, since 2026-12-15, the key pages: the file lists each page as
// a Markdown link with a one-line summary, grouped by section (llmstxt.org format). Pages come from
// what I published for the owner and the sitemap; nothing is invented.
export function generateLlmsTxt(user: LlmsTxtUser, pages: LlmsPage[] = []): string {
  return buildLlms(user, pages, false)
}

/** llms-full.txt: the same file with the text of each page inlined (`body` per page, when I have it). */
export function generateLlmsFullTxt(user: LlmsTxtUser, pages: (LlmsPage & { body?: string | null })[] = []): string {
  const base = buildLlms(user, [], true)
  const blocks = pages
    .filter((p) => p.body && p.body.trim().length > 40)
    .slice(0, 40)
    .map((p) => `# ${oneLine(p.title || titleFromUrl(p.url))}\nSource: ${p.url}\n\n${p.body!.trim()}`)
  return blocks.length ? `${base}\n---\n\n${blocks.join("\n\n---\n\n")}\n` : base
}

function buildLlms(user: LlmsTxtUser, pages: LlmsPage[], _full: boolean): string {
  const businessName = clean(user.businessName)
  const businessType = clean(user.businessType)
  const city = clean(user.city)
  const state = clean(user.state)
  const website = siteUrl(clean(user.websiteUrl))
  const description = clean(user.voiceDescription)
  const location = formatLocation(city, state)

  const name = businessName ?? "This business"
  const kind = businessType ? withArticle(typePhrase(businessType)) : null
  const lines: string[] = [`# ${name}`]

  // One-sentence summary (blockquote, per the llms.txt format).
  if (kind && location) lines.push("", `> ${name} is ${kind} in ${location}.`)
  else if (kind) lines.push("", `> ${name} is ${kind}.`)
  else if (location) lines.push("", `> ${name} is based in ${location}.`)

  if (description) lines.push("", "## About", description)
  if (location) lines.push("", "## Location", location)
  if (website) lines.push("", "## Website", website)

  // Key pages, one section per group ("Pages" when I don't know the group).
  const groups = new Map<string, LlmsPage[]>()
  for (const p of pages) groups.set(p.section?.trim() || "Pages", [...(groups.get(p.section?.trim() || "Pages") ?? []), p])
  for (const [section, list] of groups) {
    const ls = pageLines(list)
    if (ls.length) lines.push("", `## ${section}`, ...ls)
  }

  return lines.join("\n") + "\n"
}
