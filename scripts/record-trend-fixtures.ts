// Records ONE live answer each for "Trending in your niche" (lib/niche-trends.ts) into
// scripts/fixtures/dataforseo/: a YouTube results page, a Google Trends rising-queries list and a
// Google results page with "Discussions and forums". Costs about $0.015: run rarely.
//   railway run --service alphaa -- npx tsx scripts/record-trend-fixtures.ts [balance|all] [outDir]
// Credentials come from the environment and are never printed.
import { mkdirSync, writeFileSync } from "fs"

const DIR = process.argv[3] ?? "scripts/fixtures/dataforseo"
const auth = `Basic ${Buffer.from(`${process.env.DATAFORSEO_LOGIN ?? ""}:${process.env.DATAFORSEO_PASSWORD ?? ""}`).toString("base64")}`

async function call(method: "GET" | "POST", path: string, body?: unknown) {
  const r = await fetch(`https://api.dataforseo.com/v3${path}`, { method, headers: { authorization: auth, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(120_000) })
  return (await r.json()) as { status_code: number; status_message: string; cost: number; tasks?: { status_code: number; status_message: string; cost: number }[] }
}

async function record(name: string, path: string, task: Record<string, unknown>) {
  const env = await call("POST", path, [task])
  mkdirSync(DIR, { recursive: true })
  writeFileSync(`${DIR}/${name}.json`, JSON.stringify(env, null, 1))
  const t = env.tasks?.[0]
  console.log(name, env.status_code, t?.status_code, t?.status_message, "cost", env.cost)
  return env.cost ?? 0
}

async function main() {
  const what = process.argv[2] ?? "balance"
  const u = await call("GET", "/appendix/user_data")
  const bal = (u as unknown as { tasks?: { result?: { money?: { balance?: number } }[] }[] }).tasks?.[0]?.result?.[0]?.money?.balance
  console.log("balance before", bal)
  if (what === "instagram") {
    // Instagram posts Google shows for the niche (no Meta access needed), ~$0.002.
    const c = await record("serp_instagram_live", "/serp/google/organic/live/advanced", { keyword: "site:instagram.com teeth whitening reel", location_code: 2124, language_code: "en", depth: 10 })
    console.log("spent", c)
    return
  }
  if (what !== "all") return
  let spent = 0
  // Sample niche: a dentist in Ottawa, Canada.
  spent += await record("youtube_live_advanced", "/serp/youtube/organic/live/advanced", { keyword: "teeth whitening at home", location_code: 2124, language_code: "en", block_depth: 20 })
  spent += await record("trends_explore_live", "/keywords_data/google_trends/explore/live", { keywords: ["teeth whitening"], location_code: 2124, language_code: "en", type: "web", time_range: "past_30_days", item_types: ["google_trends_queries_list"] })
  spent += await record("serp_forums_live", "/serp/google/organic/live/advanced", { keyword: "teeth whitening ottawa reddit", location_code: 2124, language_code: "en", depth: 10 })
  console.log("spent", Math.round(spent * 100000) / 100000)
}
main()
