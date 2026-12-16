// LinkedIn targeting for B2B ads: titles, seniority, company size, industry, company lists, and the
// three standing exclusions (competitor companies, our own employees, current customers).
// Pure builders. Facet URNs per the Marketing API targeting-facets doc (version 202611):
//   urn:li:adTargetingFacet:{titles, seniorities, staffCountRanges, industries, jobFunctions,
//   employers, locations, interfaceLocales, audienceMatchingSegments}
// A company is excluded through `employers` (organization URNs) in `exclude`; customer and
// employee lists are matched audiences (audienceMatchingSegments) the owner uploads in Campaign
// Manager. LinkedIn needs at least 300 members in the audience to deliver.
export const F = (n: string) => `urn:li:adTargetingFacet:${n}`

export const SENIORITY = { entry: "urn:li:seniority:3", senior: "urn:li:seniority:4", manager: "urn:li:seniority:5", director: "urn:li:seniority:6", vp: "urn:li:seniority:7", cxo: "urn:li:seniority:8", owner: "urn:li:seniority:10" } as const
export const COMPANY_SIZE = { "1": "urn:li:staffCountRange:(1,1)", "2-10": "urn:li:staffCountRange:(2,10)", "11-50": "urn:li:staffCountRange:(11,50)", "51-200": "urn:li:staffCountRange:(51,200)", "201-500": "urn:li:staffCountRange:(201,500)", "501-1000": "urn:li:staffCountRange:(501,1000)", "1001-5000": "urn:li:staffCountRange:(1001,5000)", "5001-10000": "urn:li:staffCountRange:(5001,10000)", "10001+": "urn:li:staffCountRange:(10001,2147483647)" } as const

export const MIN_AUDIENCE = 300 // LinkedIn will not deliver below this
export const GOOD_AUDIENCE = 50_000 // a comfortable size for a Sponsored Content campaign

export type LiTargetSpec = {
  geoUrns: string[]
  titleUrns?: string[]
  seniorityUrns?: string[]
  functionUrns?: string[]
  sizeUrns?: string[]
  industryUrns?: string[]
  /** Company lists / matched audiences to INCLUDE (segment URNs). */
  includeSegments?: string[]
  /** Organization URNs to keep out: competitors, our own company. */
  excludeEmployerUrns?: string[]
  /** Matched-audience segment URNs to keep out: current customers, our staff list. */
  excludeSegments?: string[]
  locale?: string // urn:li:locale:en_US
}

export function liTargetingCriteria(t: LiTargetSpec) {
  if (!t.geoUrns.length) throw new Error("I need a place to show the ad.")
  const and: Record<string, unknown>[] = [{ or: { [F("locations")]: t.geoUrns } }]
  const add = (facet: string, v?: string[]) => { if (v?.length) and.push({ or: { [F(facet)]: [...new Set(v)] } }) }
  add("titles", t.titleUrns); add("seniorities", t.seniorityUrns); add("jobFunctions", t.functionUrns)
  add("staffCountRanges", t.sizeUrns); add("industries", t.industryUrns); add("audienceMatchingSegments", t.includeSegments)
  and.push({ or: { [F("interfaceLocales")]: [t.locale ?? "urn:li:locale:en_US"] } })
  const exclude: Record<string, string[]> = {}
  if (t.excludeEmployerUrns?.length) exclude[F("employers")] = [...new Set(t.excludeEmployerUrns)]
  if (t.excludeSegments?.length) exclude[F("audienceMatchingSegments")] = [...new Set(t.excludeSegments)]
  return { include: { and }, ...(Object.keys(exclude).length ? { exclude: { or: exclude } } : {}) }
}

/** Typeahead request path for turning a company or title name into a URN (facet + text query). */
export const typeaheadPath = (facet: "employers" | "titles" | "industries" | "jobFunctions" | "locations", q: string) => `adTargetingEntities?q=typeahead&facet=${encodeURIComponent(F(facet))}&query=${encodeURIComponent(q.slice(0, 80))}`

/** Competitor names from the owner's competitor list, de-duplicated, never our own name. */
export function competitorExclusions(names: string[], own: string): string[] {
  const o = own.trim().toLowerCase()
  const seen = new Set<string>()
  const out: string[] = []
  for (const n of names.map((x) => x.trim())) {
    const k = n.toLowerCase()
    if (!n || k === o || seen.has(k)) continue
    seen.add(k)
    out.push(n)
  }
  return out.slice(0, 50)
}

export type AudienceCheck = { ok: boolean; level: "blocked" | "thin" | "ok"; message: string }
/** Audience size check before launch (from LinkedIn's audienceCounts answer). */
export function audienceSizeCheck(size: number | null): AudienceCheck {
  if (size === null) return { ok: false, level: "blocked", message: "I couldn’t read the audience size yet. Check it before turning this on." }
  if (size < MIN_AUDIENCE) return { ok: false, level: "blocked", message: `Only ${size.toLocaleString("en-US")} people: LinkedIn needs at least ${MIN_AUDIENCE}. Widen titles or company size.` }
  if (size < GOOD_AUDIENCE) return { ok: true, level: "thin", message: `${size.toLocaleString("en-US")} people. That will deliver, but a larger audience usually costs less per result.` }
  return { ok: true, level: "ok", message: `${size.toLocaleString("en-US")} people.` }
}

/** Bidding for the first weeks: manual bid to start, then max delivery or a cost cap once there is data. Daily minimum 10. */
export function liBidding(o: { conversions30d: number }): { costType: "CPM" | "CPC" | "CPV"; optimizationTargetType: string; note: string } {
  return o.conversions30d >= 15
    ? { costType: "CPM", optimizationTargetType: "MAX_CONVERSION", note: "Enough conversions to let LinkedIn optimise for them; set a cost cap next." }
    : { costType: "CPM", optimizationTargetType: "MAX_IMPRESSION", note: "Manual start: no conversion data yet." }
}

/** Lead gen form rules: 3 to 5 fields, pre-filled from the LinkedIn profile. */
export function leadFormCheck(fields: string[]): string[] {
  const out: string[] = []
  if (fields.length < 3) out.push("Add at least 3 fields: name, work email and company.")
  if (fields.length > 5) out.push("More than 5 fields cuts completions. Keep 3 to 5.")
  if (!fields.some((f) => /email/i.test(f))) out.push("A lead form needs a work email.")
  return out
}
