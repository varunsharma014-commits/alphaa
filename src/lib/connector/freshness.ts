// Content freshness, pure (no DB, no network): the dates a post carries, whether an update is a
// REAL content change, and the short visible "Updated <date>" line with a small changelog.
// datePublished stays the first publish; dateModified moves only when the words changed
// (re-saving the same text, or a link-only republish with the same text, never bumps it).
// Tests: scripts/test-freshness.ts
export type ChangeEntry = { date: string; note: string }
export type Freshness = { datePublished: string | null; dateModified: string; changed: boolean }

const text = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().toLowerCase()
// Our own "Updated ..." lines are not content: a note must never make the next save look changed.
const stripNote = (html: string) => html.replace(NOTE_RE, "").replace(LOG_RE, "")
const NOTE_RE = /<p\b[^>]*>\s*<em>Updated [A-Z][a-z]{2,8} \d{1,2}, \d{4}[^<]*<\/em>\s*<\/p>\s*/g
const LOG_RE = /\s*<details\b[^>]*>\s*<summary>Changes to this page<\/summary>[\s\S]*?<\/details>\s*/g

/** A short stable fingerprint of the readable words (not the markup, not our own Updated line). */
export function contentHash(html: string): string {
  const t = text(stripNote(html))
  let h = 5381
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0
  return `${t.length}:${h.toString(36)}`
}

/**
 * First publish stays. A page with no stored hash (published before this tracking) counts as changed
 * when it is updated on purpose; otherwise modified = now only when the words differ from the last
 * published hash, else the last modified date stays. `datePublished` is null when it was never recorded
 * (never invented).
 */
export function freshness(h: { firstPublishedAt?: string | null; lastHash?: string | null; lastModifiedAt?: string | null }, nextHash: string, now = new Date()): Freshness {
  const iso = now.toISOString()
  const changed = !h.lastHash || h.lastHash !== nextHash
  return { datePublished: h.firstPublishedAt ?? null, dateModified: changed ? iso : h.lastModifiedAt ?? h.firstPublishedAt ?? iso, changed }
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** Newest first, one per day+note, at most 5. */
export function addChange(log: ChangeEntry[] | undefined, e: ChangeEntry): ChangeEntry[] {
  const all = [e, ...(log ?? [])]
  const seen = new Set<string>()
  return all.filter((x) => { const k = `${x.date.slice(0, 10)}|${x.note}`; if (seen.has(k)) return false; seen.add(k); return true }).slice(0, 5)
}

/** The page's HTML with one visible "Updated <date>: <note>" line on top and, when there is more than one entry, a small changelog. Replaces an earlier one. */
export function withUpdatedNote(html: string, log: ChangeEntry[]): string {
  const base = stripNote(html)
  if (!log.length) return base
  const [latest, ...older] = log
  const line = `<p><em>Updated ${day(latest.date)}${latest.note ? `: ${esc(latest.note)}` : ""}</em></p>\n`
  const changelog = older.length ? `\n<details><summary>Changes to this page</summary><ul>${log.map((e) => `<li>${day(e.date)}${e.note ? `: ${esc(e.note)}` : ""}</li>`).join("")}</ul></details>` : ""
  return `${line}${base}${changelog}`
}
