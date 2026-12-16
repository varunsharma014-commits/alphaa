// One UTM rule for every ad platform, so GA4, the store and lib/roas can tie a sale to the campaign
// that paid for it. Pure: no network, no database.
//
// Naming rule: lowercase, a-z 0-9 and "-" only, no brand name in the campaign slug, max 60 chars.
//   utm_source   the platform (google, facebook, linkedin)
//   utm_medium   cpc (search) | paid_social (Meta, LinkedIn)
//   utm_campaign the campaign's own name, slugged (or the platform macro where it has one)
//   utm_content  the ad or creative (concept key + variant, or the platform ad id macro)
//   utm_term     the keyword (Google only; the {keyword} ValueTrack param)
export type UtmPlatform = "google" | "meta" | "linkedin"

export const UTM_SOURCE: Record<UtmPlatform, string> = { google: "google", meta: "facebook", linkedin: "linkedin" }
export const UTM_MEDIUM: Record<UtmPlatform, string> = { google: "cpc", meta: "paid_social", linkedin: "paid_social" }

/** Lowercase slug for a UTM value. */
export function utmSlug(s: string, max = 60): string {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "")
}

export type UtmSpec = { platform: UtmPlatform; campaign: string; content?: string; term?: string }

/** Query string (no leading ?). Google gets ValueTrack {keyword} and {creative} when no content is given. */
export function utmParams(s: UtmSpec): Record<string, string> {
  const p: Record<string, string> = { utm_source: UTM_SOURCE[s.platform], utm_medium: UTM_MEDIUM[s.platform], utm_campaign: utmSlug(s.campaign) || "campaign" }
  const content = s.content ? utmSlug(s.content) : s.platform === "google" ? "{creative}" : s.platform === "linkedin" ? "{{CREATIVE_ID}}" : ""
  if (content) p.utm_content = content
  const term = s.term ? utmSlug(s.term) : s.platform === "google" ? "{keyword}" : ""
  if (term) p.utm_term = term
  return p
}

/** Add UTMs to a URL without overwriting UTMs the page already carries. Macros like {keyword} stay unescaped. */
export function withUtm(url: string, s: UtmSpec): string {
  let u: URL
  try { u = new URL(url) } catch { throw new Error("That isn’t a web address.") }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("That isn’t a web address.")
  const have = new Set([...u.searchParams.keys()])
  const add = Object.entries(utmParams(s)).filter(([k]) => !have.has(k))
  const base = u.toString()
  if (!add.length) return base
  const hash = u.hash
  const noHash = base.slice(0, base.length - hash.length)
  const qs = add.map(([k, v]) => `${k}=${v.includes("{") ? v : encodeURIComponent(v)}`).join("&")
  return `${noHash}${u.search ? "&" : "?"}${qs}${hash}`
}

/** Google Ads campaign-level tracking template: keeps the landing URL clean in the ad, adds UTMs on click. */
export function googleTrackingTemplate(campaign: string): string {
  const p = utmParams({ platform: "google", campaign, content: "{creative}" })
  return `{lpurl}?${Object.entries(p).map(([k, v]) => `${k}=${v}`).join("&")}`
}

/** Does this landing URL already carry a paid UTM? (so the weekly check can flag untagged final URLs) */
export const hasUtm = (url: string) => { try { return new URL(url).searchParams.has("utm_source") } catch { return false } }

// ---- Organic links (social, email, GBP, SMS): the same lowercase rule, object form. Tests: scripts/test-marketing-checks.ts
export type UtmInput = { url: string; source: string; medium: "social" | "email" | "organic" | "referral" | "sms" | "gbp" | "cpc"; campaign: string; content?: string }
const organicSlug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)

/** Adds lowercase, consistent utm_ parameters. Leaves existing utm_ values alone (the owner's choice wins). Returns null for a non-http url. */
export function tagUrl(i: UtmInput): string | null {
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(i.url) ? i.url : `https://${i.url}`) } catch { return null }
  if (!/^https?:$/.test(u.protocol)) return null
  const set = (k: string, v?: string) => { if (v && !u.searchParams.has(k)) u.searchParams.set(k, organicSlug(v)) }
  set("utm_source", i.source); set("utm_medium", i.medium); set("utm_campaign", i.campaign); set("utm_content", i.content)
  return u.toString()
}

/** Problems in a link already out there (mixed case, spaces, missing medium). */
export function utmProblems(url: string): string[] {
  let u: URL
  try { u = new URL(url) } catch { return [] }
  const keys = [...u.searchParams.keys()].filter((k) => k.startsWith("utm_"))
  if (!keys.length) return []
  const p: string[] = []
  for (const need of ["utm_source", "utm_medium", "utm_campaign"]) if (!u.searchParams.has(need)) p.push(`${need} is missing`)
  for (const k of keys) { const v = u.searchParams.get(k) ?? ""; if (v !== v.toLowerCase()) p.push(`${k} has capitals`); if (/\s/.test(v)) p.push(`${k} has a space`) }
  return p
}

/** Tags every link in a piece of text. Links the owner already tagged are left alone; text without links is returned as written. */
export function tagLinks(text: string, o: { source: string; medium: UtmInput["medium"]; campaign: string }): string {
  return text.replace(/https?:\/\/[^\s)]+/g, (m) => {
    const tail = m.match(/[.,;!?]+$/)?.[0] ?? ""
    const url = tail ? m.slice(0, -tail.length) : m
    return (tagUrl({ url, ...o }) ?? url) + tail
  })
}
