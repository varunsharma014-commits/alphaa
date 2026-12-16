// The owner types job titles, industries, places and companies in words; LinkedIn wants URNs. This
// turns names into URNs through LinkedIn's targeting typeahead (the fetch is injectable, so tests
// never call LinkedIn). A name LinkedIn can't match is an error, never silently dropped: dropping it
// would quietly widen who sees the ad. Seniority and company size are fixed lists (targeting.ts).
import { COMPANY_SIZE, SENIORITY, typeaheadPath, type LiTargetSpec } from "./targeting"
import { liCall, type LiFetch } from "./api"

export type SeniorityKey = keyof typeof SENIORITY
export type SizeKey = keyof typeof COMPANY_SIZE
/** What the owner fills in on the LinkedIn screen. Every field optional. */
export type LiTargetInput = {
  titles?: string[]
  functions?: string[]
  seniority?: SeniorityKey[]
  sizes?: SizeKey[]
  industries?: string[]
  /** Places in words ("Toronto"). Empty = the owner's city. */
  locations?: string[]
  /** Companies to keep out (competitors). */
  excludeCompanies?: string[]
}
export const MAX_PER_FIELD = 10

export const SENIORITY_KEYS = Object.keys(SENIORITY) as SeniorityKey[]
export const SIZE_KEYS = Object.keys(COMPANY_SIZE) as SizeKey[]

const tidy = (v: string[] | undefined) => [...new Set((v ?? []).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean))].slice(0, MAX_PER_FIELD)

/** Pure: anything targeted beyond the place. */
export const hasTargeting = (t: LiTargetInput | undefined) => !!t && !!(tidy(t.titles).length || tidy(t.functions).length || t.seniority?.length || t.sizes?.length || tidy(t.industries).length || tidy(t.excludeCompanies).length)

type Facet = Parameters<typeof typeaheadPath>[0]

// A LinkedIn error is not "unknown name": it throws, so the owner sees what LinkedIn said.
async function urnFor(token: string, facet: Facet, name: string, fetchImpl?: LiFetch): Promise<string | null> {
  const r = await liCall(token, typeaheadPath(facet, name), { fetchImpl })
  const els = (r.data.elements as { urn?: string; name?: string }[] | undefined) ?? []
  const want = name.toLowerCase()
  return (els.find((e) => e.name?.toLowerCase() === want) ?? els[0])?.urn ?? null
}

async function urnsFor(token: string, facet: Facet, names: string[], what: string, fetchImpl?: LiFetch): Promise<{ urns: string[] } | { error: string }> {
  const urns: string[] = []
  for (const n of names) {
    let u: string | null
    try { u = await urnFor(token, facet, n, fetchImpl) } catch (err) {
      console.warn(`[li-targeting] ${facet} lookup failed: ${err instanceof Error ? err.message : String(err)}`)
      return { error: `LinkedIn couldn’t look up the ${what} “${n.slice(0, 60)}” just now. ${err instanceof Error ? err.message.slice(0, 160) : ""}`.trim() }
    }
    if (!u) return { error: `LinkedIn doesn’t know the ${what} “${n.slice(0, 60)}”. Try a simpler or more common name.` }
    urns.push(u)
  }
  return { urns }
}

export type Resolved = { ok: true; spec: Omit<LiTargetSpec, "locale">; geoNames: string[] } | { ok: false; error: string }

/** Names to URNs. `geoUrns` comes back empty when the owner gave no place: the caller uses their city. */
export async function resolveLiTargeting(token: string, input: LiTargetInput, fetchImpl?: LiFetch): Promise<Resolved> {
  const spec: Omit<LiTargetSpec, "locale"> = { geoUrns: [] }
  const fields: [Facet, string[], string, (urns: string[]) => void][] = [
    ["locations", tidy(input.locations).slice(0, 5), "place", (u) => { spec.geoUrns = u }],
    ["titles", tidy(input.titles), "job title", (u) => { spec.titleUrns = u }],
    ["jobFunctions", tidy(input.functions), "job function", (u) => { spec.functionUrns = u }],
    ["industries", tidy(input.industries), "industry", (u) => { spec.industryUrns = u }],
    ["employers", tidy(input.excludeCompanies), "company", (u) => { spec.excludeEmployerUrns = u }],
  ]
  for (const [facet, names, what, set] of fields) {
    if (!names.length) continue
    const r = await urnsFor(token, facet, names, what, fetchImpl)
    if ("error" in r) return { ok: false, error: r.error }
    set(r.urns)
  }
  const sen = [...new Set(input.seniority ?? [])].filter((k): k is SeniorityKey => k in SENIORITY)
  if (sen.length) spec.seniorityUrns = sen.map((k) => SENIORITY[k])
  const sz = [...new Set(input.sizes ?? [])].filter((k): k is SizeKey => k in COMPANY_SIZE)
  if (sz.length) spec.sizeUrns = sz.map((k) => COMPANY_SIZE[k])
  return { ok: true, spec, geoNames: tidy(input.locations) }
}
