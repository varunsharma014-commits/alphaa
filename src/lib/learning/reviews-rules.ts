// Reviews as content, the pure part (no DB, no AI): who can be named, what can be quoted word
// for word, the quote card's text, the gate that keeps only real praise themes, and the facts
// the week planner gets. DB + model side: lib/learning/reviews.ts.
import { bannedIn } from "@/lib/guardrails"

const NOT_A_NAME = new Set(["a", "google", "anonymous", "user", "customer", "client", "the", "mr", "mrs", "ms", "dr"])
/** The reviewer's first name, or null when their display name isn't a plain name ("A Google user", "J", "xX_99"). */
export function firstName(authorName: string | null | undefined): string | null {
  const t = (authorName ?? "").trim().split(/\s+/)[0] ?? ""
  if (!/^[\p{L}][\p{L}'’-]{1,19}$/u.test(t) || NOT_A_NAME.has(t.toLowerCase())) return null
  return t[0].toUpperCase() + t.slice(1)
}

const wc = (s: string) => (s.match(/[^\s]+/g) ?? []).length
const UNSAFE = /https?:\/\/|www\.|@|\d{3}[\s.-]?\d{3,4}|\b(lawsuit|sue|scam|refund|worst|terrible|rude)\b/i
/**
 * The part of a review worth quoting, copied word for word: the whole comment when it is short,
 * else its first clean sentence of 6 to 32 words. Null when nothing fits (never trimmed mid-sentence).
 */
export function quoteFrom(comment: string | null | undefined): string | null {
  const c = (comment ?? "").replace(/\s+/g, " ").trim()
  // Google appends its own translation: keep the original only.
  const orig = c.replace(/\(Translated by Google\).*$/i, "").replace(/^\(Original\)\s*/i, "").trim()
  if (!orig || UNSAFE.test(orig)) return null
  const n = wc(orig)
  if (n >= 4 && n <= 40) return orig
  const sentences = orig.split(/(?<=[.!?])\s+(?=[\p{Lu}"“])/u).map((s) => s.trim())
  return sentences.find((s) => wc(s) >= 6 && wc(s) <= 32 && /[.!?]$/.test(s)) ?? null
}

export type ReviewLike = { id: string; authorName: string; rating: number; comment: string | null; publishedAt: Date | string }
export type QuoteCard = { reviewId: string; quote: string; name: string | null; rating: number; at: string }

/** Reviews that can become a quote card: 4 or 5 stars, a quotable line, none of the owner's banned words. Newest first. */
export function quoteCards(reviews: ReviewLike[], banned: string[] = [], max = 6): QuoteCard[] {
  const out: QuoteCard[] = []
  for (const r of [...reviews].sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt))) {
    if (r.rating < 4) continue
    const quote = quoteFrom(r.comment)
    if (!quote || bannedIn(quote, banned)) continue
    out.push({ reviewId: r.id, quote, name: firstName(r.authorName), rating: r.rating, at: new Date(r.publishedAt).toISOString() })
    if (out.length >= max) break
  }
  return out
}

/** The card's headline (4 to 5 words, the house rule) and the caption. Code only: nothing here is written by AI. */
export function quotePost(card: QuoteCard, businessName: string | null): { headline: string; text: string } {
  const short = wc(card.quote) <= 6 ? `“${card.quote.replace(/[.!]+$/, "")}”` : null
  const headline = short ?? (card.name ? `Kind words from ${card.name}` : "Kind words from a customer")
  const who = card.name ? `${card.name}, in a Google review` : "A customer, in a Google review"
  const thanks = card.name ? `Thank you, ${card.name}.` : "Thank you."
  return { headline, text: `“${card.quote}”\n\n${who}${businessName ? ` of ${businessName}` : ""}\n\n${thanks} Reviews like this mean a lot to our team.` }
}

export type Theme = { id: string; theme: string; count: number; of: number; quote: string; name: string | null; reviewId: string }
export type ThemeRow = { themes: Theme[]; of: number; at: string }

/**
 * Keep only themes that are real: 2+ different reviews, and a quote that is word for word in one
 * of them. `picked` = the model's proposal (indexes into `reviews`).
 */
export function gateThemes(picked: { theme: string; reviews: number[]; quote: string; quoteFrom: number }[], reviews: ReviewLike[], banned: string[] = []): Theme[] {
  const out: Theme[] = []
  const squash = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()
  for (const p of picked) {
    const theme = p.theme.replace(/\s+/g, " ").trim().replace(/[.!]+$/, "")
    if (theme.length < 3 || theme.length > 48 || /\d/.test(theme) || bannedIn(theme, banned)) continue
    const idx = [...new Set(p.reviews)].filter((i) => Number.isInteger(i) && i >= 0 && i < reviews.length)
    if (idx.length < 2) continue
    const src = reviews[p.quoteFrom]
    const quote = p.quote.replace(/\s+/g, " ").trim()
    if (!src?.comment || quote.length < 12 || quote.length > 240 || !squash(src.comment).includes(squash(quote))) continue
    if (bannedIn(quote, banned) || UNSAFE.test(quote)) continue
    if (out.some((t) => t.theme.toLowerCase() === theme.toLowerCase())) continue
    out.push({ id: `t${out.length + 1}`, theme, count: idx.length, of: reviews.length, quote, name: firstName(src.authorName), reviewId: src.id })
  }
  return out.sort((a, b) => b.count - a.count).slice(0, 5)
}

/** Dated facts for the week planner and the ideas ("review:theme:t1"). The numbers are counts of real reviews. */
export function themeFacts(row: ThemeRow | null): { key: string; text: string }[] {
  if (!row) return []
  return row.themes.map((t) => ({ key: `review:theme:${t.id}`, text: `${t.count} of your last ${t.of} Google reviews with a comment praise your ${t.theme}. One customer wrote: “${t.quote}”` }))
}
