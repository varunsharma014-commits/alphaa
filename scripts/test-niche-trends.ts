// Tests for "Trending in your niche": the DataForSEO parsers (Google Trends rising queries, forum
// threads, Instagram posts on Google, YouTube age) against real responses recorded 2026-11-28 in
// scripts/fixtures/dataforseo/ (trends_explore_live, serp_forums_live, serp_instagram_live,
// youtube_live_advanced, serp_standard_ai_overview), the rising / forum / pace gates, the
// engagement gate in rankNiche, and the fact lines' numbers. No network, no database.
//   npx tsx scripts/test-niche-trends.ts
import { readFileSync } from "node:fs"
import { join } from "node:path"

process.env.ANTHROPIC_API_KEY ||= "test-key"
process.env.DATABASE_URL ||= "postgresql://nobody@127.0.0.1:1/none"

const dir = join(__dirname, "fixtures", "dataforseo")
const fx = (name: string) => JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8"))
let fails = 0
const ok = (cond: unknown, msg: string) => { if (cond) console.log(`  ok  ${msg}`); else { fails++; console.log(`  FAIL ${msg}`) } }
const NOW = Date.parse("2026-11-28T14:14:00Z")

async function main() {
  const p = await import("../src/lib/dataforseo-parse")
  const t = await import("../src/lib/niche-trends")
  const numbers = (s: string) => (s.match(/\d[\d,.]*/g) ?? []).map((x) => x.replace(/[,.]+$/, "").replace(/,/g, "")) // = lib/insights numbers()
  const np = await import("../src/lib/niche-rank")

  console.log("Google Trends (recorded: teeth whitening, Canada, 30 days)")
  const env = fx("trends_explore_live")
  const first = p.firstTask(env)
  ok(first.ok && first.cost === 0.011, "live envelope ok, cost $0.011")
  const tq = p.parseTrendsQueries(first.result)
  ok(tq.top.length === 25 && tq.top[0].query === "teeth whitening strips" && tq.top[0].value === 100, "top queries parsed (25, first = 100)")
  ok(tq.rising.length === 25 && tq.rising[0].value === 86900, "rising queries parsed with % values")
  ok(tq.checkUrl?.startsWith("https://trends.google.com/") === true, "check_url kept")
  ok(p.parseTrendsQueries(null).rising.length === 0 && p.parseTrendsQueries({ items: [{ type: "google_trends_graph" }] }).rising.length === 0, "garbage / other item types: empty")

  console.log("Rising gate")
  const g = t.risingGate(tq.rising, { term: "teeth whitening", ownName: "Zimba" })
  ok(g.length === 6, "max 6 kept")
  ok(g.every((q) => q.value >= t.MIN_RISE), "all at least +100%")
  ok(!g.some((q) => /zimba/i.test(q.query)), "the business's own name is dropped")
  ok(g[0].value >= g[g.length - 1].value, "strongest first")
  const small = t.risingGate([{ query: "Teeth Whitening", value: 900 }, { query: "a b", value: 40 }, { query: "x y", value: 100 }, { query: "X  Y", value: 120 }], { term: "teeth whitening" })
  ok(small.length === 1 && small[0].query === "x y", "term itself, below +100% and duplicates dropped")
  ok(t.riseLabel(86900) === "Breakout" && t.riseLabel(350) === "+350%" && t.isBreakout(5000), "labels: Breakout over 5,000%, else +N%")
  const f1 = t.riseFact({ query: "cosmetic teeth whitening", value: 350 }, "Canada")
  ok(numbers(f1).join(",") === "350,30", `fact numbers are the real ones only (${numbers(f1).join(",")})`)
  ok(numbers(t.riseFact({ query: "x", value: 86900 }, "Canada")).includes("5000"), "breakout fact says 5,000% (not the raw value)")
  ok(t.trendsUrl("teeth whitening", "ca") === "https://trends.google.com/trends/explore?q=teeth+whitening&geo=CA&date=today+1-m&hl=en", "Google Trends link for the query")

  console.log("Forums")
  const live = p.parseForums(p.firstTask(fx("serp_forums_live")).result)
  ok(live.length === 0, "live page: Reddit result only has a Google redirect, left out (no fake link)")
  const disc = p.parseForums(p.firstTask(fx("serp_standard_ai_overview")).result)
  ok(disc.length === 3 && disc[0].site === "Reddit" && disc[0].community === "r/ottawa" && disc[0].url.startsWith("https://www.reddit.com/"), "standard page: a Reddit result with its real link")
  ok(disc[1].site === "Facebook group" && disc[1].replies === 9 && !!disc[1].postedAt, "Discussions and forums box: title, real link, posts_count, date")
  // The recorded Reddit organic result with a real link (as standard mode returns it).
  const redditRaw = JSON.parse(JSON.stringify(p.firstTask(fx("serp_forums_live")).result)) as { items: Record<string, unknown>[] }
  const rItem = redditRaw.items.find((i) => String(i.title).includes("r/ottawa"))!
  rItem.url = "https://www.reddit.com/r/ottawa/comments/abc123/dental_hygiene/"
  const red = p.parseForums({ items: [rItem] })
  ok(red.length === 1 && red[0].site === "Reddit" && red[0].community === "r/ottawa" && red[0].replies === 1 && red[0].ago === "1 year ago" && red[0].title === "Dental Hygiene", "Reddit organic: community, replies + age from the breadcrumb, title cleaned")
  ok(JSON.stringify(p.forumMeta("1.2K comments · 3 weeks ago")) === JSON.stringify({ replies: 1200, ago: "3 weeks ago" }), "forumMeta: 1.2K comments · 3 weeks ago")
  const gate = t.forumGate([
    ...disc,
    ...red,
    { url: "https://reddit.com/r/x/1", title: "Active", site: "Reddit", community: "r/x", replies: 40, postedAt: null, ago: "2 weeks ago" },
    { url: "https://reddit.com/r/x/2", title: "Old", site: "Reddit", community: "r/x", replies: 400, postedAt: null, ago: "3 years ago" },
    { url: "https://reddit.com/r/x/3", title: "Undated quiet", site: "Reddit", community: "r/x", replies: 2, postedAt: null, ago: null },
  ], NOW)
  ok(gate[0]?.title === "Active", "an active recent thread ranks first")
  ok(!gate.some((x) => x.title === "Old" || x.title === "Undated quiet" || x.title === "Dental Hygiene"), "old, undated-quiet and 1-reply-a-year threads are dropped")
  ok(t.threadLine(gate[0]) === "Reddit · r/x · 40 replies · 2 weeks ago", `thread line (${t.threadLine(gate[0])})`)

  console.log("Instagram posts on Google (recorded: site:instagram.com teeth whitening reel)")
  const igEnv = fx("serp_instagram_live")
  ok(p.firstTask(igEnv).cost === 0.01, "a site: query cost $0.01 live (measured)")
  ok(p.parseInstagramSerp(p.firstTask(igEnv).result).length === 0, "live redirects are left out (standard mode gives real links)")
  const igRaw = JSON.parse(JSON.stringify(p.firstTask(igEnv).result)) as { items: Record<string, unknown>[] }
  igRaw.items.forEach((it, k) => { it.url = k === 1 ? "https://www.instagram.com/popular/teeth-whitening-instagram-reels/" : `https://www.instagram.com/${String(it.website_name ?? "").split("·")[1]?.trim() ?? "x"}/reel/TEST${k}/` })
  const ig = p.parseInstagramSerp(igRaw)
  ok(ig.length === 9, "9 posts (the 'popular' explore page is not a post)")
  const neha = ig.find((x) => x.handle === "dr.neha.bhambu")!
  ok(neha.likes === 1800 && neha.likesPlus && neha.ago === "7 months ago", "1.8K+ likes · 7 months ago parsed")
  ok(ig.find((x) => x.handle === "thebentistofficial")?.likes === 90600, "90.6K+ likes parsed")
  ok(ig.every((x) => /^https:\/\/www\.instagram\.com\/(p|reel)\/TEST\d+\/$/.test(x.url)), "canonical post links")

  console.log("YouTube age + pace")
  const yt = p.parseYoutube(p.firstTask(fx("youtube_live_advanced")).result)
  ok(yt.length > 10 && yt.every((v) => typeof v.published === "string"), "publication text kept")
  ok(t.ageDays("1 month ago") === 30 && t.ageDays("3 weeks ago") === 21 && t.ageDays("5 hours ago") === 0.2, "ageDays from YouTube's words")
  ok(t.ageDays(null, "2026-11-21 14:14:00 +00:00", NOW) === 7, "ageDays from a timestamp")
  ok(t.viewsPerDay(300, 0.2) === 300 && t.viewsPerDay(300, 30) === 10 && t.viewsPerDay(null, 3) === null, "views a day, one day minimum")
  ok(t.paceLine(275510, 30) === "275,510 views in 4 weeks", `pace line (${t.paceLine(275510, 30)})`)

  console.log("Engagement gate (rankNiche)")
  type R = Parameters<typeof np.rankNiche>[0][number]
  const ytRaw: R[] = yt.map((v) => ({ url: v.url, platform: "youtube", source: "keyword", via: "teeth whitening at home", handle: v.channel, metrics: { views: v.views ?? 0 }, postedAt: null, caption: v.title, ageDays: t.ageDays(v.published, v.timestamp), ageAt: v.timestamp }))
  const ranked = np.rankNiche(ytRaw, new Set())
  ok(ranked.length > 0 && ranked.every((r) => (r.lift ?? 0) > 1 && r.liftKind === "pace"), "only videos above the search's median views a day pass")
  ok(ranked.every((r) => r.ageDays != null && r.ageDays <= t.TREND_MAX_DAYS), "YouTube: nothing older than 90 days is trending")
  const recentFirst = ranked.findIndex((r) => (r.ageDays ?? 999) > t.RECENT_DAYS)
  ok(recentFirst === -1 || ranked.slice(recentFirst).every((r) => (r.ageDays ?? 999) > t.RECENT_DAYS), "last-30-day videos are listed first")
  const igR: R[] = ig.map((x) => ({ url: x.url, platform: "instagram", source: "google", via: "teeth whitening reel", handle: x.handle, metrics: x.likes != null ? { likes: x.likes, likesAtLeast: x.likesPlus } : {}, postedAt: null, caption: x.caption, ageDays: t.ageDays(x.ago), googleRank: x.rank }))
  const rIg = np.rankNiche(igR, new Set(["doctorcelik"]))
  ok(rIg.every((r) => r.liftKind === "likes" && (r.lift ?? 0) > 1 && r.ageDays != null && r.ageDays <= t.TREND_MAX_DAYS), "Instagram via Google (recorded): only reels from the last 90 days, above the median")
  ok(!rIg.some((r) => r.handle === "doctorcelik"), "the owner's own handle never counts")
  // Trending = the last 90 days at most (owner, 2026-12-01: a reel "posted 1 year ago" showed with "144× typical likes a day").
  const reel = (n: number, ago: string | null, likes: number | null): R => ({ url: `https://www.instagram.com/reel/r${n}/`, platform: "instagram", source: "google", via: "reel", handle: `h${n}`, metrics: likes != null ? { likes } : {}, postedAt: null, caption: "", ageDays: t.ageDays(ago), googleRank: n })
  const mixed = np.rankNiche([reel(1, "1 year ago", 900000), reel(2, "3 weeks ago", 4000), reel(3, "2 months ago", 600), reel(4, "5 days ago", 20), reel(5, "4 months ago", 80000), reel(6, null, 50000)], new Set())
  ok(mixed.length > 0 && mixed.every((r) => r.ageDays != null && r.ageDays <= 90), "a year-old reel, a 4-month-old reel and an undated reel never show, however many likes")
  ok(mixed.some((r) => r.url.endsWith("/r2/")) && !mixed.some((r) => /\/r(1|5|6)\//.test(r.url)), "the fresh reel above the median is the one that shows")
  const video = (n: number, ago: string | null, views: number): R => ({ url: `https://youtube.com/watch?v=v${n}`, platform: "youtube", source: "keyword", via: "x", handle: "c", metrics: { views }, postedAt: null, caption: "", ageDays: t.ageDays(ago), ageAt: null })
  const vids = np.rankNiche([video(1, "1 year ago", 9_000_000), video(2, "2 weeks ago", 40000), video(3, "2 months ago", 9000), video(4, "11 months ago", 5_000_000), video(5, null, 800000), video(6, "6 days ago", 300)], new Set())
  ok(vids.length > 0 && vids.every((r) => r.ageDays != null && r.ageDays <= 90) && vids[0].url.endsWith("v2"), "YouTube: old classics and undated videos are out, the 2-week-old video leads")
  ok(t.isTrendingAge({ ageDays: 90 }) && !t.isTrendingAge({ ageDays: 91 }) && !t.isTrendingAge({ ageDays: null }) && t.isTrendingAge({ postedAt: new Date(NOW - 10 * 86_400_000).toISOString() }, NOW) && !t.isTrendingAge({ postedAt: new Date(NOW - 120 * 86_400_000).toISOString() }, NOW), "isTrendingAge: known age, 90 days at most")
  // A look stored before the rule, or one that has aged: filtered when read.
  const lookAt = new Date(NOW - 20 * 86_400_000).toISOString()
  const stored = [
    { platform: "instagram" as const, source: "google" as const, postedAt: null, ageDays: 365, id: "old" },
    { platform: "instagram" as const, source: "google" as const, postedAt: null, ageDays: 60, id: "ok" },
    { platform: "youtube" as const, source: "keyword" as const, postedAt: null, ageDays: 80, id: "aged" },
    { platform: "youtube" as const, source: "keyword" as const, postedAt: null, ageDays: null, id: "undated" },
    { platform: "meta_ad" as const, source: "ad" as const, postedAt: null, ageDays: null, id: "ad" },
    { platform: "instagram" as const, source: "hashtag" as const, postedAt: new Date(NOW - 100 * 86_400_000).toISOString(), id: "oldtag" },
  ]
  const kept = np.stillTrending(stored, lookAt, NOW).map((x) => x.id)
  ok(kept.join(",") === "ok,ad", `stored look: the year-old reel, the video now past 90 days, undated and old hashtag posts are dropped (${kept.join(",")})`)
  const noCounts = np.rankNiche([reel(1, "1 week ago", null), reel(2, "1 year ago", null), reel(3, "3 weeks ago", null), reel(4, "2 months ago", null), reel(5, "1 month ago", null)], new Set())
  ok(noCounts.length === 3 && noCounts.every((r) => r.lift == null && (r.ageDays ?? 999) <= 90) && noCounts[0].googleRank! < noCounts[2].googleRank!, "no counts at all: Google's top 3 fresh posts by position, no badge")
  ok(np.metricLine({ platform: "instagram", metrics: { likes: 1800, likesAtLeast: true }, postedAt: null, ageDays: 210 }) === "1,800+ likes · posted 7 months ago", "metric line keeps the + floor and the age")

  console.log("Ids")
  ok(t.webTrendId("https://a.com/x") === t.webTrendId("https://a.com/x") && t.webTrendId("https://a.com/x") !== t.webTrendId("https://a.com/y") && t.webTrendId("https://a.com/x").length >= 8, "web trend id is stable and distinct")

  console.log(fails ? `\n${fails} FAILED` : "\nall passed")
  process.exit(fails ? 1 : 0)
}
main().catch((e) => { console.error(e); process.exit(1) })
