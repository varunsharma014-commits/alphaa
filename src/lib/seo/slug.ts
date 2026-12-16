// URL slug rules (SEO tree "Slug rules"): short, lowercase, hyphens, the main words first, no
// stop-word padding, no dates or ids. Pure. `slugFor` builds one; `slugProblems` checks an existing
// URL for the weekly site check.
const STOP = new Set(["a", "an", "the", "and", "or", "of", "to", "for", "in", "on", "at", "is", "are", "do", "does", "how", "what", "why", "when", "where", "which", "should", "can", "i", "my", "your", "you", "with", "by", "from", "it", "be"])

/** A slug from a keyword or title: ASCII, lowercase, hyphens, at most 5 meaningful words, under 60 characters. */
export function slugFor(text: string, max = 5): string {
  const words = text
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean)
  const kept = words.filter((w) => !STOP.has(w))
  const pick = (kept.length >= 2 ? kept : words).slice(0, max)
  let slug = pick.join("-")
  while (slug.length > 60 && pick.length > 1) { pick.pop(); slug = pick.join("-") }
  return slug.slice(0, 60).replace(/-+$/, "")
}

/** Plain problems with the last path segment of a URL. Empty = fine. */
export function slugProblems(url: string): string[] {
  let seg = ""
  try { seg = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "" } catch { return [] }
  if (!seg) return []
  const out: string[] = []
  const raw = decodeURIComponent(seg)
  if (/[A-Z]/.test(raw)) out.push("has capital letters")
  if (/[_\s]/.test(raw)) out.push("uses underscores or spaces instead of hyphens")
  if (raw.length > 75) out.push("is very long")
  else if (raw.split("-").length > 8) out.push("has more than 8 words")
  if (/\b(19|20)\d{2}\b/.test(raw)) out.push("has a year in it, which makes the page look old next year")
  if (/^\d{5,}$/.test(raw) || /[0-9a-f]{12,}/.test(raw)) out.push("is an id, not words")
  return out
}
