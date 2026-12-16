// What a competitor's own pages say about price and offers, and what changed since I last read
// them. Pure on page HTML. Only words and figures that are on the page are reported, each tied to
// the page it came from; I never work out a price, call something "cheaper" or invent a deal.
// Competitor names stay plain text. Tests: scripts/test-competitor-offers.ts
export type PriceSeen = { amount: number; currency: string; label: string }
export type OfferSnapshot = { prices: PriceSeen[]; offers: string[]; pages: string[]; at: string }

const strip = (h: string) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
const text = (h: string) => strip(h).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#36;/g, "$").replace(/\s+/g, " ").trim()

const PRICE = /(US\$|CA\$|C\$|\$|£|€)\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?/g
const CUR: Record<string, string> = { "$": "USD", "US$": "USD", "CA$": "CAD", "C$": "CAD", "£": "GBP", "€": "EUR" }

const OFFER_PATTERNS: RegExp[] = [
  /\b\d{1,2}%\s*off\b/gi,
  /\$\s?\d{1,4}\s*off\b/gi,
  /\bfree (?:trial|quote|estimate|consultation|consult|shipping|delivery|inspection|installation|install|diagnostic|assessment|audit)\b/gi,
  /\b\d{1,3}[- ]day (?:free )?(?:trial|guarantee|money[- ]back guarantee)\b/gi,
  /\bmoney[- ]back guarantee\b/gi,
  /\bsatisfaction guarantee(?:d)?\b/gi,
  /\bbuy one,? get one\b/gi,
  /\bno (?:contracts?|setup fees?|hidden fees?)\b/gi,
  /\b(?:financing|payment plans?) (?:available|options)\b/gi,
  /\bprice match\b/gi,
]

/** Prices with the few words before them ("Standard plan $99"), the offers worded the way the page words them (lowercased). */
export function readOffers(html: string, page: string, at = new Date().toISOString()): OfferSnapshot {
  const t = text(html).slice(0, 400_000)
  const prices: PriceSeen[] = []
  const seen = new Set<string>()
  for (const m of t.matchAll(PRICE)) {
    const amount = Number(`${m[2].replace(/,/g, "")}${m[3] ? `.${m[3]}` : ""}`)
    if (!(amount > 0) || amount > 1_000_000) continue
    const before = t.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0).replace(/[^\w\s/&'’-]/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(-4).join(" ")
    const key = `${CUR[m[1]]}:${amount}`
    if (seen.has(key)) continue
    seen.add(key)
    prices.push({ amount, currency: CUR[m[1]] ?? "USD", label: before.slice(0, 40) })
    if (prices.length >= 12) break
  }
  const offers = new Set<string>()
  for (const re of OFFER_PATTERNS) for (const m of t.matchAll(re)) offers.add(m[0].toLowerCase().replace(/\s+/g, " ").trim())
  return { prices, offers: [...offers].slice(0, 12), pages: [page], at }
}

export function mergeOffers(parts: OfferSnapshot[], at = new Date().toISOString()): OfferSnapshot {
  const prices: PriceSeen[] = []
  const seen = new Set<string>()
  for (const p of parts) for (const x of p.prices) { const k = `${x.currency}:${x.amount}`; if (!seen.has(k)) { seen.add(k); prices.push(x) } }
  return { prices: prices.slice(0, 16), offers: [...new Set(parts.flatMap((p) => p.offers))].slice(0, 16), pages: parts.flatMap((p) => p.pages), at }
}

export type OfferChange = { kind: "offer_new" | "offer_gone" | "price_new" | "price_gone"; text: string }
const money = (p: PriceSeen) => `${p.currency === "USD" || p.currency === "CAD" ? "$" : p.currency === "GBP" ? "£" : p.currency === "EUR" ? "€" : `${p.currency} `}${p.amount.toLocaleString("en-US")}`

/**
 * What changed between two reads of the same competitor. Needs a real earlier read: with none,
 * nothing is "new" (that would be every price on the page). Wording stays on what the page shows.
 */
export function diffOffers(name: string, prev: OfferSnapshot | null, now: OfferSnapshot): OfferChange[] {
  if (!prev) return []
  const out: OfferChange[] = []
  for (const o of now.offers) if (!prev.offers.includes(o)) out.push({ kind: "offer_new", text: `${name} now shows “${o}” on its site.` })
  for (const o of prev.offers) if (!now.offers.includes(o)) out.push({ kind: "offer_gone", text: `${name} no longer shows “${o}” on its site.` })
  const key = (p: PriceSeen) => `${p.currency}:${p.amount}`
  const was = new Set(prev.prices.map(key)), is = new Set(now.prices.map(key))
  for (const p of now.prices) if (!was.has(key(p))) out.push({ kind: "price_new", text: `${name} now shows ${money(p)}${p.label ? ` next to “${p.label}”` : ""} on its site.` })
  for (const p of prev.prices) if (!is.has(key(p))) out.push({ kind: "price_gone", text: `${name} no longer shows ${money(p)}${p.label ? ` next to “${p.label}”` : ""}.` })
  return out
}

/** Offers a competitor's page states that the owner's own page does not. Facts only, no advice on price. */
export function offersYouLack(name: string, own: OfferSnapshot | null, theirs: OfferSnapshot): string[] {
  if (!own) return []
  return theirs.offers.filter((o) => !own.offers.includes(o)).slice(0, 3).map((o) => `${name} shows “${o}” on its site. I didn’t see that on yours.`)
}
