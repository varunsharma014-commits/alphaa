// Tests for competitor intel: the ScrapeCreators client (mocked fetch: no key, auth header, 402 out of
// credits pause, one retry on 5xx, credits → data_usd) and the pure parsers / rules in
// lib/competitor-intel-rows.ts. ScrapeCreators fixtures are NOT live-verified: built from the
// documented field names (scripts/fixtures/scrapecreators/README.md). The Labs paid-keywords
// fixture is a real recorded answer (2026-11-29). No network, no database.
//   npx tsx scripts/test-scrapecreators.ts
import { readFileSync } from "node:fs"
import { join } from "node:path"

process.env.ANTHROPIC_API_KEY ||= "test-key"
process.env.DATABASE_URL ||= "postgresql://nobody@127.0.0.1:1/none"

const fx = (dir: string, name: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", dir, `${name}.json`), "utf8"))
let fails = 0
const ok = (cond: unknown, msg: string) => { if (cond) console.log(`  ok  ${msg}`); else { fails++; console.log(`  FAIL ${msg}`) } }

async function main() {
  const r = await import("../src/lib/competitor-intel-rows")
  const p = await import("../src/lib/dataforseo-parse")
  const now = Date.parse("2026-11-29T00:00:00Z")
  const maple = { name: "Maple Dental", host: "mapledental.example" }

  console.log("Labs paid keywords (real recorded answer)")
  {
    const env = fx("dataforseo", "labs_ranked_keywords_paid_live")
    const k = p.parsePaidKeywords(p.firstTask(env).result)
    ok(k && k.total === 3 && k.keywords.length === 3, "total + 3 keywords")
    ok(k!.keywords[0].keyword === "oil change lubbock tx" && k!.keywords[0].volume === 1600 && k!.keywords[0].cpc === 3.69 && k!.keywords[0].position === 2, "volume, rounded CPC, ad position")
    ok(k!.estSpend === 40 && k!.estClicks === 11, "DataForSEO spend + click estimate rounded")
    ok(!JSON.stringify(k).includes("Off Oil Change"), "their ad title is not kept")
    ok(p.parsePaidKeywords(null) === null, "no result = null")
  }

  console.log("Meta Ad Library (doc-shaped, not live)")
  {
    ok(r.pickFbPage(fx("scrapecreators", "fb_search_companies"), maple) === "222", "picks the page whose name matches")
    ok(r.pickFbPage(fx("scrapecreators", "fb_search_companies"), { name: "Nobody Here", host: "nobody.example" }) === null, "no match = null (never a guess)")
    const ads = r.parseFbAds(fx("scrapecreators", "fb_company_ads"), now)
    ok(ads.length === 3, "3 ads")
    ok(ads[0].daysRunning === 59 && ads[0].working && ads[0].since === "2026-10-01", "active ad: days to now, 30+ = probably working")
    ok(ads[0].where.join() === "facebook,instagram" && ads[0].format === "image", "platforms + format")
    ok(ads[0].url === "https://www.facebook.com/ads/library/?id=900001", "Ad Library link")
    ok(ads[1].format === "video" && !ads[1].working, "new video ad: not flagged")
    ok(ads[2].daysRunning === 7 && ads[2].format === "carousel", "ended ad: start to end; cards = carousel; string dates")
  }

  console.log("LinkedIn Ad Library (doc-shaped, not live)")
  {
    const li = r.parseLinkedinAds(fx("scrapecreators", "linkedin_ads_search"), now)
    ok(li.length === 2 && li[0].url === "https://www.linkedin.com/ad-library/detail/55501", "2 ads, library link")
    ok(li[0].daysRunning === 75 && li[0].working && li[0].format === "image", "no end date = running; 75 days")
    const mine = li.filter((a) => r.sameAdvertiser(a.advertiser, maple))
    ok(mine.length === 1 && mine[0].advertiser === "Maple Dental Ottawa", "name search filtered to this competitor")
  }

  console.log("Rules")
  {
    ok(r.refreshDue(null, false, now), "never run = due")
    ok(!r.refreshDue(new Date(now - 10 * 86_400_000).toISOString(), false, now), "monthly: 10 days = not due")
    ok(r.refreshDue(new Date(now - 31 * 86_400_000).toISOString(), false, now), "monthly: 31 days = due")
    ok(!r.refreshDue(new Date(now - 3_600_000).toISOString(), true, now) && r.refreshDue(new Date(now - 25 * 3_600_000).toISOString(), true, now), "Look again: once a day")
    const kws = r.planKeywords([
      { competitor: "Maple Dental", host: "mapledental.example", total: 3, estSpend: null, estClicks: null, keywords: [{ keyword: "maple dental hours", volume: 900, cpc: 1, position: 1, etv: 1 }, { keyword: "dentist ottawa", volume: 2400, cpc: 4.1, position: 2, etv: 3 }] },
      { competitor: "Rideau Smiles", host: "rideausmiles.example", total: 1, estSpend: null, estClicks: null, keywords: [{ keyword: "dentist ottawa", volume: 2400, cpc: 4.1, position: 3, etv: 2 }, { keyword: "emergency dentist", volume: 500, cpc: 6, position: 1, etv: 1 }] },
    ])
    ok(kws.length === 2 && kws[0].keyword === "dentist ottawa" && kws[0].competitors.length === 2, "deduped, shared keyword first")
    ok(!kws.some((k) => k.keyword.includes("maple")), "competitor brand searches left out")
  }

  console.log("Client (mocked fetch)")
  {
    const sc = await import("../src/lib/scrapecreators")
    const realFetch = globalThis.fetch
    delete process.env.SCRAPECREATORS_API_KEY
    let calls = 0
    globalThis.fetch = (async () => { calls++; return new Response("{}") }) as typeof fetch
    ok(!sc.scrapecreatorsConfigured() && (await sc.fbSearchCompanies("x")).ok === false && calls === 0, "no key: nothing sent")
    process.env.SCRAPECREATORS_API_KEY = "sc_test"
    let seen: { url: string; key: string | null } | null = null
    globalThis.fetch = (async (u: string, init: RequestInit) => { calls++; seen = { url: String(u), key: new Headers(init.headers).get("x-api-key") }; return new Response(JSON.stringify(fx("scrapecreators", "fb_search_companies")), { status: 200 }) }) as typeof fetch
    const res = await sc.fbSearchCompanies("Maple Dental")
    ok(res.ok && res.credits === 1, "ok + credits read")
    ok(seen!.key === "sc_test" && seen!.url === "https://api.scrapecreators.com/v1/facebook/adLibrary/search/companies?query=Maple+Dental", "x-api-key header + documented path")
    ok(Math.abs(sc.usdPerCredit() - 0.002) < 1e-9, "default $0.002 a credit")
    process.env.SCRAPECREATORS_USD_PER_CREDIT = "0.003"
    ok(Math.abs(sc.usdPerCredit() - 0.003) < 1e-9, "configurable per credit")
    delete process.env.SCRAPECREATORS_USD_PER_CREDIT
    let n = 0
    globalThis.fetch = (async () => { n++; return n === 1 ? new Response("oops", { status: 502 }) : new Response(JSON.stringify({ success: true, credits_charged: 1, ads: [] }), { status: 200 }) }) as typeof fetch
    ok((await sc.linkedinAdsSearch("Maple")).ok && n === 2, "one retry on 5xx")
    n = 0
    globalThis.fetch = (async () => { n++; return new Response(JSON.stringify({ success: false, message: "Gotta purchase more credits" }), { status: 402 }) }) as typeof fetch
    const out = await sc.fbCompanyAds("222")
    ok(!out.ok && out.status === 402 && sc.scPaused(), "402 out of credits: paused")
    const before = n
    ok(!(await sc.fbSearchCompanies("x")).ok && n === before, "while paused nothing is sent")
    sc._resetScPause()
    globalThis.fetch = realFetch
    delete process.env.SCRAPECREATORS_API_KEY
  }

  console.log(fails ? `\n${fails} FAILED` : "\nAll passed (ScrapeCreators parts are doc-shaped, not live-verified)")
  process.exit(fails ? 1 : 0)
}
main()
