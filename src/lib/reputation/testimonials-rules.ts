// Testimonials the owner has actually collected, pure rules (no DB, no network). Only a stored
// quote with the customer's consent can be reused in site copy, ads, social or email; a quote is
// reused word for word, never rewritten, and never made up. Tests: scripts/test-reputation.ts
export type Consent = "granted" | "asked" | "none"
export type Testimonial = {
  id: string
  /** The customer's words, exactly as given. */
  quote: string
  /** First name and initial, or a business name, as the customer agreed to be shown. */
  name: string | null
  /** Where it came from: "Google review", "Email", "Phone call", "In person"... */
  source: string
  sourceUrl: string | null
  /** When the customer said it (ISO date). */
  date: string
  /** granted = the customer said yes to being quoted; asked = request sent, no answer; none = not asked. */
  consent: Consent
  consentNote: string | null
  withdrawn: boolean
  /** When the owner saved it. */
  savedAt: string
}
export type TestimonialInput = { quote: string; name?: string | null; source: string; sourceUrl?: string | null; date?: string | null; consent: Consent; consentNote?: string | null }

const clean = (s: string) => s.replace(/\s+/g, " ").trim()
const isoDay = (s?: string | null) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(new Date(s).getTime()) ? s.slice(0, 10) : null)

/** Validate what the owner typed. `error` is a sentence for the owner. */
export function normalize(i: TestimonialInput, now = new Date()): { ok: true; value: Omit<Testimonial, "id" | "savedAt" | "withdrawn"> } | { ok: false; error: string } {
  const quote = clean(i.quote ?? "")
  if (quote.length < 15) return { ok: false, error: "That quote is too short to use. Paste the customer’s own words." }
  if (quote.length > 1200) return { ok: false, error: "That quote is long. Save the part the customer would be happy to be quoted on." }
  const source = clean(i.source ?? "")
  if (!source) return { ok: false, error: "Tell me where the quote came from (a Google review, an email, a call)." }
  const date = isoDay(i.date) ?? now.toISOString().slice(0, 10)
  if (new Date(date).getTime() > now.getTime() + 864e5) return { ok: false, error: "That date is in the future." }
  if (!["granted", "asked", "none"].includes(i.consent)) return { ok: false, error: "Say whether the customer agreed to be quoted." }
  return { ok: true, value: { quote, name: clean(i.name ?? "") || null, source: source.slice(0, 60), sourceUrl: clean(i.sourceUrl ?? "") || null, date, consent: i.consent, consentNote: clean(i.consentNote ?? "").slice(0, 200) || null } }
}

/** The ones copy may reuse: consent granted and not withdrawn. */
export const usable = (list: Testimonial[]): Testimonial[] => list.filter((t) => t.consent === "granted" && !t.withdrawn && t.quote)

/** One quote as it is shown: the words, then who and where, exactly as stored. */
export function citeLine(t: Testimonial): string {
  const when = new Date(t.date).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
  return `“${t.quote}” — ${[t.name, t.source, when].filter(Boolean).join(", ")}`
}

/** The prompt block every writer sees: the only customer words it may quote. */
export function testimonialsBlock(list: Testimonial[]): string {
  const ok = usable(list).slice(0, 8)
  if (!ok.length) return "Customer quotes: none are saved with the customer’s OK. Do not quote, paraphrase or invent any customer, review or rating."
  return [
    "Customer quotes saved with the customer’s OK (the ONLY customer words you may quote; copy them word for word, keep the name and source with them, never edit, shorten mid-sentence or invent more):",
    ...ok.map((t) => `- ${citeLine(t)}`),
  ].join("\n")
}

/** Quoted passages in a text that are not one of the usable stored quotes (for a check before a draft goes out). */
export function unstoredQuotes(text: string, list: Testimonial[]): string[] {
  const have = usable(list).map((t) => clean(t.quote).toLowerCase())
  const found = [...text.matchAll(/[“"]([^”"]{25,400})[”"]/g)].map((m) => clean(m[1]))
  return found.filter((q) => !have.some((h) => h.includes(q.toLowerCase().replace(/[.…]+$/, ""))))
}

/** Draft a testimonial from a review the owner holds: consent starts as "none" until the customer says yes. */
export function fromReview(r: { text: string; reviewer?: string | null; source?: string; url?: string | null; at?: string | null; stars?: number }): TestimonialInput | null {
  if (r.stars != null && r.stars < 4) return null
  if (!r.text || clean(r.text).length < 15) return null
  return { quote: r.text, name: r.reviewer ?? null, source: r.source ?? "Google review", sourceUrl: r.url ?? null, date: r.at ?? null, consent: "none" }
}
