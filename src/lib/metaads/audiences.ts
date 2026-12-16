// Meta custom audiences made through the Marketing API when the owner approves a plan (everything
// else Meta-side stays PAUSED; audiences cost nothing and spend nothing). Network only through
// graph() so tests can mock fetch. The request bodies come from lib/ad-strategy/audiences.ts.
//   · website audiences from the owner's pixel: visitors 30 and 180 days
//   · customer list: only when the owner already gave me one (hashed SHA-256 on my side, stored as hashes)
//   · 1% lookalike once the source has at least 100 people
// Idempotent: ids already recorded (or an audience on the account with my name) are reused, never recreated.
// Fails soft: the caller builds the campaign without audiences and tells the owner one plain line.
// Meta rules checked 2026-12: custom audiences can't be used to target special ad categories
// (housing, jobs, credit); a lookalike needs a source of at least 100 people from one country; the
// ad account must have accepted Meta's custom audience terms (Ads Manager > Audiences), which only the
// account owner can do.
import { graph } from "./graph"
import { ProviderError } from "@/lib/social/errors"
import { metaLookalike, metaWebsiteAudience } from "@/lib/ad-strategy/audiences"

export type AudienceIds = {
  site30?: string
  site180?: string
  customers?: string
  /** People in the list that was uploaded to `customers` (a bigger list is appended once). */
  customersCount?: number
  lookalike?: string
}
export const AUDIENCE_NAMES = {
  site30: "Winnie · Site visitors 30 days",
  site180: "Winnie · Site visitors 180 days",
  customers: "Winnie · Customers",
  lookalike: "Winnie · Lookalike 1% of my best people",
} as const
export const MIN_SOURCE = 100 // Meta won't build a lookalike, or use a list, under 100 people
const CHUNK = 10_000

export type EnsureInput = {
  adAccountId: string
  pixelId: string | null
  country: string | null
  special: string
  have?: AudienceIds | null
  /** SHA-256 rows [emailHash, phoneHash] the owner already gave me. Never raw values. */
  list?: string[][] | null
}
export type EnsureResult = { ids: AudienceIds; created: string[]; note: string | null }

/** The owner has not accepted Meta's custom audience terms on this ad account (only they can). */
export const isTosError = (e: unknown) => e instanceof ProviderError && /terms of service|custom audience terms|tos|\/1870090|\(#2663\)|\(#2654\)/i.test(e.raw)
const tosNote = "Meta needs you to accept its custom audience terms on your ad account first (Ads Manager, Audiences). I built your ads without audiences."

type Existing = { id: string; name: string; approximate_count_lower_bound?: number | string }

export async function ensureAudiences(token: string, o: EnsureInput): Promise<EnsureResult> {
  const ids: AudienceIds = { ...(o.have ?? {}) }
  const created: string[] = []
  if (o.special !== "NONE") return { ids, created, note: "I left out audiences. Meta doesn’t allow them on housing, job or credit ads." }

  const list = o.list && o.list.length >= MIN_SOURCE ? o.list : null
  const wantSite = !!o.pixelId
  const missing = (wantSite && (!ids.site30 || !ids.site180)) || (list && (!ids.customers || ids.customersCount !== list.length)) || !ids.lookalike
  if (!missing) return { ids, created, note: null }

  const fail = (e: unknown): EnsureResult => {
    console.error("[metaads] audiences", e instanceof ProviderError ? e.raw.slice(0, 200) : e instanceof Error ? e.message : e)
    if (isTosError(e)) return { ids, created, note: tosNote }
    // The #31 checkpoint and the rest: the owner sentence is already plain; add what happened to the ads.
    const why = e instanceof ProviderError && e.kind === "checkpoint" ? `${e.message} ` : ""
    return { ids, created, note: `${why}I couldn’t set up your audiences this time, so I built your ads without them.` }
  }

  try {
    // An audience of mine that already exists on the account (the record may have been lost): reuse it.
    const found = new Map<string, Existing>()
    const r = await graph<{ data?: Existing[] }>(`${o.adAccountId}/customaudiences`, token, { params: { fields: "id,name,approximate_count_lower_bound", limit: "200" } }).catch(() => null)
    for (const a of r?.data ?? []) if (a.name?.startsWith("Winnie · ")) found.set(a.name, a)
    const reuse = (k: keyof typeof AUDIENCE_NAMES) => found.get(AUDIENCE_NAMES[k])?.id
    const make = async (b: { path: string; params: Record<string, unknown> }) => (await graph<{ id: string }>(`${o.adAccountId}/${b.path}`, token, { method: "POST", params: b.params })).id

    if (wantSite) {
      for (const [k, days] of [["site30", 30], ["site180", 180]] as const) {
        if (ids[k]) continue
        ids[k] = reuse(k) ?? (created.push(AUDIENCE_NAMES[k]), await make(metaWebsiteAudience({ pixelId: o.pixelId!, name: AUDIENCE_NAMES[k], days })))
      }
    }

    if (list) {
      if (!ids.customers) {
        ids.customers = reuse("customers") ?? (created.push(AUDIENCE_NAMES.customers), await make({ path: "customaudiences", params: { name: AUDIENCE_NAMES.customers, subtype: "CUSTOM", description: "Customers the owner gave me, hashed", customer_file_source: "USER_PROVIDED_ONLY" } }))
      }
      if (ids.customersCount !== list.length) {
        for (let i = 0; i < list.length; i += CHUNK) {
          await graph(`${ids.customers}/users`, token, { method: "POST", params: { payload: { schema: ["EMAIL_SHA256", "PHONE_SHA256"], data: list.slice(i, i + CHUNK) } } })
        }
        ids.customersCount = list.length
      }
    }

    // Lookalike: only from a source with at least 100 people, so a brand-new pixel audience waits for a later build.
    if (!ids.lookalike) {
      const existing = reuse("lookalike")
      if (existing) ids.lookalike = existing
      else if (o.country) {
        const source = list && ids.customers ? ids.customers : ids.site180
        if (source) {
          const s = await graph<{ approximate_count_lower_bound?: number | string }>(source, token, { params: { fields: "approximate_count_lower_bound" } }).catch(() => null)
          if (Number(s?.approximate_count_lower_bound ?? 0) >= MIN_SOURCE) {
            ids.lookalike = await make(metaLookalike({ sourceAudienceId: source, country: o.country, name: AUDIENCE_NAMES.lookalike }))
            created.push(AUDIENCE_NAMES.lookalike)
          }
        }
      }
    }
    return { ids, created, note: null }
  } catch (e) {
    return fail(e)
  }
}

/** Pure: what the ad set gets. Customers are kept out of acquisition ads; the rest are kept on the plan for retargeting. */
export const audienceForAdSet = (ids: AudienceIds | null | undefined): { exclude?: string[] } | undefined =>
  ids?.customers ? { exclude: [ids.customers] } : undefined
