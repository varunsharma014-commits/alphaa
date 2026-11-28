// ScrapeCreators client (https://docs.scrapecreators.com): a pay-per-use API for public social
// data. Used for competitors' Meta (Facebook / Instagram) and LinkedIn ads (lib/competitor-intel.ts),
// and meant for the Instagram trending work next.
//
//   Auth: header `x-api-key: SCRAPECREATORS_API_KEY` (Railway). No key = every call returns null
//   and the features that use it stay hidden.
//   Cost: 1 credit per request for the endpoints used here (docs), 0 for a cache hit. Every
//   response carries `credits_charged`. Each credit is recorded as data_usd at
//   SCRAPECREATORS_USD_PER_CREDIT (default 0.002, so 1,000 credits = $2), and a brand over its
//   data_usd quota gets no call.
//   Errors (docs): 400 bad params, 401 bad/missing key, 402 out of credits, 403 forbidden, 404 not
//   found, 500 server. 401/402 pause every call for 30 minutes and log once. One retry on 5xx or a
//   network error. Nothing here throws.
//
// Not live verified (2026-11-29): there was no key yet. Parsers are tested against fixtures built
// from the documented field names (scripts/fixtures/scrapecreators/, scripts/test-scrapecreators.ts).

const BASE = "https://api.scrapecreators.com"
const PAUSE_MS = 30 * 60_000

export const scrapecreatorsConfigured = () => !!process.env.SCRAPECREATORS_API_KEY?.trim()

/** USD per credit, from SCRAPECREATORS_USD_PER_CREDIT (default $0.002). */
export function usdPerCredit(): number {
  const v = Number(process.env.SCRAPECREATORS_USD_PER_CREDIT)
  return Number.isFinite(v) && v > 0 ? v : 0.002
}

let pausedUntil = 0
/** True while calls are paused after a bad key / out of credits answer. */
export const scPaused = () => Date.now() < pausedUntil
/** Tests only. */
export const _resetScPause = () => { pausedUntil = 0 }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function room(estUsd: number): Promise<boolean> {
  try {
    const { currentBrandId } = await import("@/lib/usage")
    const userId = await currentBrandId()
    if (!userId) return true
    const { checkQuota } = await import("@/lib/quotas")
    const d = await checkQuota(userId, "data_usd", { n: estUsd, record: false, credits: false })
    if (!d.allowed) console.warn("[scrapecreators] data quota", userId, d.period)
    return d.allowed
  } catch {
    return true
  }
}
async function charge(credits: number): Promise<void> {
  if (!(credits > 0)) return
  try {
    const { tallyHere } = await import("@/lib/usage")
    tallyHere("data_usd", credits * usdPerCredit())
  } catch { /* outside a request: nothing to count */ }
}

export type ScResult = { ok: boolean; status: number | null; data: Record<string, unknown> | null; credits: number }
const NONE: ScResult = { ok: false, status: null, data: null, credits: 0 }

/**
 * One GET with a timeout and one retry. `params` with empty values are dropped. Returns the JSON
 * body (ok = HTTP 200 and success !== false) or { ok: false } with the status.
 */
export async function scGet(path: string, params: Record<string, string | number | boolean | null | undefined>, opts: { timeoutMs?: number; estCredits?: number } = {}): Promise<ScResult> {
  if (!scrapecreatorsConfigured() || scPaused()) return NONE
  if (!(await room((opts.estCredits ?? 1) * usdPerCredit()))) return NONE
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") qs.set(k, String(v))
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ""}`
  const deadline = Date.now() + (opts.timeoutMs ?? 45_000)
  for (let attempt = 0; attempt < 2; attempt++) {
    const left = deadline - Date.now()
    if (left < 1500) return NONE
    try {
      const res = await fetch(url, { headers: { "x-api-key": process.env.SCRAPECREATORS_API_KEY!.trim(), accept: "application/json" }, signal: AbortSignal.timeout(left) })
      if (res.status === 401 || res.status === 402) {
        if (!scPaused()) console.error(`[scrapecreators] ${res.status === 402 ? "out of credits" : "key refused"} (HTTP ${res.status}): pausing calls for 30 minutes`)
        pausedUntil = Date.now() + PAUSE_MS
        return { ...NONE, status: res.status }
      }
      if (res.status >= 500) { if (attempt === 0) { await sleep(1000); continue } console.error(`[scrapecreators] ${path} HTTP ${res.status}`); return { ...NONE, status: res.status } }
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null
      const credits = typeof body?.credits_charged === "number" ? body.credits_charged : res.ok ? 1 : 0
      await charge(credits)
      if (!res.ok || !body || body.success === false) {
        if (res.status !== 404) console.error(`[scrapecreators] ${path} HTTP ${res.status}`)
        return { ok: false, status: res.status, data: body, credits }
      }
      return { ok: true, status: res.status, data: body, credits }
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")
      if (!timedOut && attempt === 0) { await sleep(1000); continue }
      console.error(`[scrapecreators] ${path} ${timedOut ? "timed out" : err instanceof Error ? err.message : "failed"}`)
      return NONE
    }
  }
  return NONE
}

// ── Ad libraries (paths from the docs) ───────────────────────────────────────────────────────────

/** Facebook Ad Library pages matching a name (to get the page id). 1 credit. */
export const fbSearchCompanies = (query: string) => scGet("/v1/facebook/adLibrary/search/companies", { query: query.slice(0, 100) })

/** A page's ads in the Meta Ad Library (Facebook + Instagram). Active only by default. 1 credit. */
export const fbCompanyAds = (pageId: string, opts: { country?: string | null; status?: "ACTIVE" | "ALL" } = {}) =>
  scGet("/v1/facebook/adLibrary/company/ads", { pageId, country: opts.country?.toUpperCase() || "ALL", status: opts.status ?? "ACTIVE", trim: true })

/** LinkedIn Ad Library ads by company name. 1 credit. */
export const linkedinAdsSearch = (company: string, opts: { countries?: string | null } = {}) =>
  scGet("/v1/linkedin/ads/search", { company: company.slice(0, 100), countries: opts.countries?.toUpperCase() || null })
