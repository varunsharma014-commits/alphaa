// Audience plan (cold / warm / hot / customers / exclusions) and the per-platform request bodies
// for it. Pure builders: no network. Lists of people (customers, leads) are only ever used when the
// owner supplied them and ticked consent; we hash on our side and never store the raw list here.
// Checked 2026-12: Meta POST /act_{id}/customaudiences (subtype WEBSITE + rule on the pixel, retention
// in days, max 180), subtype LOOKALIKE with lookalike_spec, customer lists as subtype CUSTOM with
// customer_file_source; LinkedIn matched audiences (company lists, contact lists) are DMP segments
// referenced as urn:li:adTargetingFacet:audienceMatchingSegments, minimum 300 matched members.
import { createHash } from "crypto"

export type Layer = "cold" | "warm" | "hot" | "customers"
export const RETARGET_WINDOWS = [7, 30, 90, 180] as const
export type Window = (typeof RETARGET_WINDOWS)[number]

export type AudiencePlan = {
  platform: "meta" | "google" | "linkedin"
  layers: { layer: Layer; name: string; definition: string; window?: Window; message: 1 | 2 | 3; exclude: Layer[] }[]
  exclusions: string[]
  notes: string[]
}

/** Message sequence: problem to cold, proof to warm, offer to hot. Customers get a different job (more, or a review). */
const SEQUENCE = { cold: 1, warm: 2, hot: 3, customers: 3 } as const

export function audiencePlan(platform: AudiencePlan["platform"], o: { hasPixel: boolean; hasCustomerList: boolean; hasVideo: boolean; goal: "sales" | "leads" | "traffic" }): AudiencePlan {
  const layers: AudiencePlan["layers"] = [
    { layer: "cold", name: "Cold: broad", definition: platform === "linkedin" ? "Job titles, seniority and company size that match the buyer" : platform === "google" ? "Search intent: people typing the buyer's words" : "Broad, location and age only; let the system find buyers", message: SEQUENCE.cold, exclude: ["warm", "hot", "customers"] },
  ]
  const notes: string[] = []
  if (o.hasPixel) {
    layers.push({ layer: "warm", name: "Warm: visited, did not act", definition: "Site visitors and engagers in the last 30 days, minus people who converted", window: 30, message: SEQUENCE.warm, exclude: ["hot", "customers"] })
    layers.push({ layer: "hot", name: "Hot: pricing or form page, did not convert", definition: "Visitors to the pricing, cart or contact page in the last 7 days", window: 7, message: SEQUENCE.hot, exclude: ["customers"] })
  } else notes.push("Install the tracking tag first: without it there are no warm or hot audiences.")
  if (o.hasVideo && platform === "meta") layers.push({ layer: "warm", name: "Warm: watched 50% of a video", definition: "People who watched at least half of an ad video, last 90 days", window: 90, message: SEQUENCE.warm, exclude: ["hot", "customers"] })
  if (o.hasCustomerList) layers.push({ layer: "customers", name: "Customers", definition: "Existing customers from the owner's list: kept OUT of acquisition ads, used for a repeat-purchase or review ask", message: SEQUENCE.customers, exclude: [] })
  else notes.push("No customer list yet: add one so buyers can be kept out of acquisition spend.")
  const exclusions = ["Everyone who converted in the last 30 days", "Your own staff"]
  if (o.hasCustomerList) exclusions.push("Existing customers (from your list)")
  if (platform === "linkedin") exclusions.push("Competitor companies (by company name)", "Your own company's employees")
  if (platform === "meta" && o.goal === "sales") notes.push("Meta: existing customers are not excluded by default on sales campaigns; only exclude them when the owner asks.")
  return { platform, layers, exclusions, notes }
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex")
/** Meta/Google hashing: trim, lowercase, then SHA-256. */
export const hashEmail = (e: string) => sha256(e.trim().toLowerCase())
/** Digits only, with the country code (default +1 for US and Canada), then SHA-256. */
export function hashPhone(p: string, defaultCc = "1"): string | null {
  const d = p.replace(/\D/g, "")
  if (d.length < 7) return null
  const full = d.length === 10 ? defaultCc + d : d
  return sha256(full)
}

// ── Meta ───────────────────────────────────────────────────────────────────
/** Website custom audience from the pixel: visited in the last N days, optionally a URL fragment and optionally NOT having converted. */
export function metaWebsiteAudience(o: { pixelId: string; name: string; days: Window; urlContains?: string; excludeEvent?: string }) {
  if (!/^\d+$/.test(o.pixelId)) throw new Error("That isn’t a pixel id.")
  const inc = { event_sources: [{ id: o.pixelId, type: "pixel" }], retention_seconds: o.days * 86_400, filter: o.urlContains ? { operator: "and", filters: [{ field: "url", operator: "i_contains", value: o.urlContains }] } : { operator: "and", filters: [{ field: "url", operator: "i_contains", value: "" }] } }
  const rule: Record<string, unknown> = { inclusions: { operator: "or", rules: [inc] } }
  if (o.excludeEvent) rule.exclusions = { operator: "or", rules: [{ event_sources: [{ id: o.pixelId, type: "pixel" }], retention_seconds: o.days * 86_400, filter: { operator: "and", filters: [{ field: "event", operator: "eq", value: o.excludeEvent }] } }] }
  return { path: "customaudiences", params: { name: o.name.slice(0, 100), subtype: "WEBSITE", retention_days: o.days, prefill: true, rule: JSON.stringify(rule) } }
}
/** Customer-list audience: only hashed values leave this function. */
export function metaCustomerListPayload(rows: { email?: string | null; phone?: string | null }[]) {
  const data = rows.flatMap((r) => (r.email || r.phone ? [[r.email ? hashEmail(r.email) : "", r.phone ? hashPhone(r.phone) ?? "" : ""]] : []))
  return { payload: { schema: ["EMAIL_SHA256", "PHONE_SHA256"], data } }
}
/** 1% lookalike of a source audience in one country (start narrow: 1%). */
export function metaLookalike(o: { sourceAudienceId: string; country: string; name: string; ratio?: number }) {
  const ratio = Math.min(0.2, Math.max(0.01, o.ratio ?? 0.01))
  return { path: "customaudiences", params: { name: o.name.slice(0, 100), subtype: "LOOKALIKE", origin_audience_id: o.sourceAudienceId, lookalike_spec: JSON.stringify({ type: "similarity", country: o.country.toUpperCase(), ratio }) } }
}
/** Targeting additions for an ad set. Exclusions always win. */
export function metaAudienceTargeting(a: { include?: string[]; exclude?: string[] }): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const inc = [...new Set(a.include ?? [])].filter((x) => !(a.exclude ?? []).includes(x))
  if (inc.length) out.custom_audiences = inc.map((id) => ({ id }))
  if (a.exclude?.length) out.excluded_custom_audiences = [...new Set(a.exclude)].map((id) => ({ id }))
  return out
}

// ── Placements (Meta) ─────────────────────────────────────────────────────
export const META_PLACEMENTS = {
  advantage: {} as Record<string, unknown>, // omit the fields: Advantage+ placements (the default we use)
  feed: { publisher_platforms: ["facebook", "instagram"], facebook_positions: ["feed"], instagram_positions: ["stream"] },
  stories_reels: { publisher_platforms: ["facebook", "instagram"], facebook_positions: ["story", "facebook_reels"], instagram_positions: ["story", "reels"] },
  reels: { publisher_platforms: ["instagram", "facebook"], instagram_positions: ["reels"], facebook_positions: ["facebook_reels"] },
} as const
export type PlacementKey = keyof typeof META_PLACEMENTS
export const placementTargeting = (k: PlacementKey): Record<string, unknown> => ({ ...META_PLACEMENTS[k] })

/** Frequency cap rule used by the weekly review (Meta reach campaigns can set it; others are read-only). */
export const FREQUENCY_LIMIT = { warm: 5, cold: 3 } as const
