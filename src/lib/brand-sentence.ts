// Brand sentence + category words (AEO tree 1.3 "Brand sentence", "Category words", "Consistency
// check"). AI assistants repeat what they read most often, so every page, post, profile and bio
// says who the business is in the SAME words. The sentence comes from the owner's own profile
// (never invented); the category words are the owner's business type. Pure: no network, no database.
import { brandSentence, type LlmsTxtUser } from "@/lib/llms-txt"

export type BrandIdentity = { sentence: string | null; name: string | null; category: string | null }

export function brandIdentity(user: LlmsTxtUser): BrandIdentity {
  const clean = (v?: string | null) => (typeof v === "string" && v.trim() ? v.trim() : null)
  return { sentence: brandSentence(user), name: clean(user.businessName), category: clean(user.businessType)?.toLowerCase() ?? null }
}

/** A line for the writer prompts: say it the same way every time. Empty when there is no sentence. */
export function brandSentenceRule(user: LlmsTxtUser): string {
  const b = brandIdentity(user)
  if (!b.sentence) return ""
  return `When the post says what the business is, use exactly this sentence once, near the top: "${b.sentence}"${b.category ? ` Call what it sells "${b.category}" every time, not synonyms.` : ""} Spell the name exactly as "${b.name}".`
}

export type BrandCheck = {
  /** The exact sentence appears (case-insensitive). */
  hasSentence: boolean
  /** The category words appear at least once. */
  hasCategory: boolean
  /** Other spellings of the name found in the text ("Acme Plumbing" vs "ACME Plumbing"). */
  nameVariants: string[]
  /** Plain one-line fixes, most important first. */
  fixes: string[]
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ")

/** Does this text say who the business is in the agreed words? Informs, never blocks. */
export function checkBrand(text: string, user: LlmsTxtUser): BrandCheck {
  const b = brandIdentity(user)
  const t = norm(text)
  const hasSentence = !!b.sentence && t.includes(norm(b.sentence))
  const hasCategory = !!b.category && t.includes(b.category)
  const variants = new Set<string>()
  if (b.name) {
    const esc = b.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")
    for (const m of text.matchAll(new RegExp(esc, "gi"))) {
      const found = m[0].replace(/\s+/g, " ")
      if (found !== b.name) variants.add(found)
    }
  }
  const fixes: string[] = []
  if (b.sentence && !hasSentence) fixes.push(`Say it once in the agreed words: “${b.sentence}”`)
  if (b.category && !hasCategory) fixes.push(`Use the category words “${b.category}” so assistants file the business in one place.`)
  if (variants.size) fixes.push(`Spell the name one way: “${b.name}”.`)
  return { hasSentence, hasCategory, nameVariants: [...variants], fixes }
}

/** Consistency across places (site, profiles, bios): which of them miss the sentence. */
export function consistencyAcross(places: { where: string; text: string }[], user: LlmsTxtUser): { where: string; ok: boolean; fix: string | null }[] {
  return places.map((p) => {
    const c = checkBrand(p.text, user)
    const ok = c.hasSentence || (c.hasCategory && c.nameVariants.length === 0)
    return { where: p.where, ok, fix: ok ? null : c.fixes[0] ?? null }
  })
}
