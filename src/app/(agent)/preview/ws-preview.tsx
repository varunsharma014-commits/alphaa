// Dev-only (page.tsx 404s in production): the workspace shell and pages with SAMPLE data, so the
// layout can be checked in a browser without a Clerk session. Never rendered for a real account.
import { PROOF_BRIEF } from "./proof-sample"
import type { Role } from "@/lib/team/permissions"
import "../../(dashboard)/workspace.css"
import "../../(dashboard)/calendar.css"
import { CalendarPreview } from "./calendar-preview"
import { P4Preview } from "./p4-preview"
import { P4_PAGES } from "./p4-pages"
import { P5_PAGES, P5_PATHS } from "./p5-preview"
import { DsGallery } from "@/components/workspace/ds/Gallery"
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell"
import { BriefingView } from "@/components/workspace/BriefingView"
import { FirstRunGate } from "@/components/workspace/FirstRunGate"
import { SAMPLE_CTX, sampleFirstRun } from "@/lib/workspace/first-run-view"
import type { BriefingData } from "@/lib/workspace/briefing"
import { ResearchView } from "@/components/workspace/ResearchView"
import { SocialView } from "@/components/workspace/SocialView"
import { EmailView } from "@/components/workspace/EmailView"
import { AdsView } from "@/components/workspace/AdsView"
import { TrackingView } from "@/components/workspace/TrackingView"
import { CitationsView } from "@/components/workspace/CitationsView"
import type { CitationsData } from "@/lib/workspace/citations"
import { SiteVitals } from "@/components/workspace/SiteVitals"
import { parsePsi } from "@/lib/seo/cwv"
import { businessLd, websiteLd } from "@/lib/schema/build"
import type { ShellData } from "@/lib/workspace/shell"
import { ART } from "@/lib/workspace/common"
import type { AiCard } from "@/lib/workspace/ai-cards"
import type { MoveCard } from "@/lib/workspace/rivals"
import { validatePlan, viewOf } from "@/lib/cluster-rules"
import { NeedsPreview } from "./needs-preview"
import { needFor, type ConnState } from "@/lib/needs-rules"

const shell: ShellData = { businessName: "Sample Dental (preview)", firstName: "Sam", pro: true, marketing: true, planPro: true, growth: true, autopilot: true, consentStale: false, trackingNeeds: 1, goingOut: 3, socialScheduled: 2, channels: 5, signals: { ok: 4, total: 5 }, doneThisWeek: 6, role: "owner" }
const AI_EMPTY: AiCard[] = (["chatgpt", "claude", "perplexity", "gemini"] as const).map((e, i) => ({ engine: e, name: ["ChatGPT", "Claude", "Perplexity", "Gemini"][i], mark: ["Ch", "Cl", "Pe", "Ge"][i], state: "unknown", question: null, questionFull: null, names: [], namesFrom: "answer", at: null, answer: null }))
const AI_SAMPLE: AiCard[] = AI_EMPTY.map((c, i) => (i === 3 ? c : { ...c, state: i === 1 ? "yes" : "no", question: "Sample question about a dentist near me?", questionFull: "Sample question about a dentist near me?", names: i === 1 ? [] : ["Sample Rival A", "Sample Rival B"], at: new Date(Date.now() - 2 * 86_400_000).toISOString(), answer: "Sample answer text (preview only).", citedPages: 6 + i, tone: i === 1 ? "positive" : null, toneQuote: i === 1 ? "Sample quote (preview only)." : null }))
// Ads ROAS sample (dev preview only, every number is a sample).
const SAMPLE_ROAS_WIN = (days: 7 | 30) => ({
  days, roas: days === 7 ? "2.4x" : "3.1x", revenue: days === 7 ? "$150" : "$650", perSale: days === 7 ? "$31" : "$42", saleWord: "won lead",
  label: "From leads you marked as won.", gap: null, estimate: null,
  platforms: [{ platform: "Facebook & Instagram", roas: days === 7 ? "2.4x" : "3.1x", revenue: days === 7 ? "$150" : "$650", perSale: "$31", saleWord: "won lead", source: "From leads you marked as won.", others: ["Purchases Google Analytics tied to these ads: $120 from 1 purchase."], estimate: null }],
  campaigns: [{ name: "Sample campaign", platform: "Facebook & Instagram", spend: days === 7 ? "$62" : "$210", leads: days === 7 ? "3" : "9", revenue: days === 7 ? "$150" : "$650", roas: days === 7 ? "2.4x" : "3.1x" }],
})
const SAMPLE_ROAS = {
  windows: { 7: SAMPLE_ROAS_WIN(7), 30: SAMPLE_ROAS_WIN(30) }, next: null, defaultValue: 250, currency: "USD",
  leads: [
    { ref: "m:sample00001", platform: "Facebook & Instagram", when: "Nov 24", title: "Sample Person filled in your ad form", detail: "Facebook & Instagram · Sample campaign", won: { amount: "$250", raw: 250, atValue: true, sent: null } },
    { ref: "s:sample00002", platform: "Google", when: "Nov 22", title: "Phone tap on /contact", detail: "From a Google ad", won: null },
  ],
  uploads: { google: false, meta: false, googleAction: null, test: true, canGoogle: false, canMeta: false },
} satisfies import("@/lib/workspace/ads-roas").RoasView

const SAMPLE_MOVE: MoveCard = { id: "m1", title: "Sample page title for your site", topic: "Sample", rival: "Sample Competitor", rivalHost: "example.com", signals: [{ label: "Quick win · you’re #11 for “sample query”", tone: "g" }, { label: "Buyer intent", tone: "n" }], outline: ["One", "Two"], score: 4, why: "you already show up at #11 on Google for “sample query”" }
// Topic plan sample: built through the real validation from sample inputs (preview only).
const SAMPLE_CLUSTERS = viewOf("preview", validatePlan({ clusters: [
  { pillar: "Sample guide to teeth whitening", pillarSources: ["Q0", "S0"], pillarPage: null, articles: [
    { title: "How long does sample whitening last?", question: "How long does teeth whitening last?", sources: ["Q0", "K0"], page: null },
    { title: "Sample whitening at home or in the chair", question: null, sources: ["G0"], page: null },
    { title: "Sample whitening for sensitive teeth", question: null, sources: ["K1"], page: "P0" },
  ] },
] }, {
  questions: [{ q: "How long does teeth whitening last?", named: 1, asked: 4 }],
  queries: [{ query: "teeth whitening sample", impressions: 320, clicks: 9, position: 14.2 }, { query: "whitening sensitive teeth sample", impressions: 140, clicks: 3, position: 9.1 }],
  pages: [{ url: "https://example.com/blog/whitening-sensitive-teeth", title: "whitening sensitive teeth" }],
  drafts: [], gaps: [{ id: "g1:0", title: "Whitening at home vs in the chair", host: "example.com", url: "https://example.com/whitening" }],
  services: [{ name: "Teeth whitening", url: null }],
}), [])
// The Briefing behind the first-run preview (after "Go to my Briefing"): no first name, so the greeting uses the business name.
const BRIEFING_MIN: BriefingData = { plan: { runId: "r1", running: false, summary: "2 social posts · 1 page that answers AI questions", needsOk: 3, items: [{ kind: "blog", title: "Sample page that answers a question", day: "Wednesday", status: "ready", needsOk: true }, { kind: "social", title: "Sample social post", day: "Tuesday", status: "ready", needsOk: true }, { kind: "social", title: "Sample second post", day: "Friday", status: "ready", needsOk: true }] }, pagesInProgress: 1, recapReady: false, connected: { n: 0, total: 3, next: { label: "Connect your Google listing", href: "#" } }, firstName: null, businessName: "Sample Dental", ai: AI_SAMPLE, headline: { total: null, missing: ["Connect your Google listing to count calls."] }, tiles: [], question: null, going: [], waiting: 0, waitingTopic: "content", autopilot: false, done: [] }
// Moment-of-need asks on the empty Briefing preview: approved posts waiting for an account, and "Start counting".
const ASK_STATE: ConnState = { tier: "pro", canConnect: true, social: false, socialOpen: ["meta", "linkedin"], google: false, site: true, email: false, tracking: false, search: false, analytics: false, analyticsOpen: false }
const SAMPLE_ASKS: Pick<BriefingData, "blocked" | "countNeeds"> = {
  blocked: [{ need: needFor("social", ASK_STATE)!, items: [{ kind: "social", id: "sample-1", at: new Date().toISOString(), title: "Sample post one" }, { kind: "social", id: "sample-2", at: new Date().toISOString(), title: "Sample post two" }] }],
  countNeeds: [needFor("calls", ASK_STATE)!, needFor("leads", ASK_STATE)!],
}
const soon = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString()

export function WsPreview({ page, empty, dark, role, asked = null, tab = null }: { page: string; empty: boolean; dark: boolean; role?: Role; asked?: string | null; tab?: string | null }) {
  const path = P4_PAGES[page] ?? P5_PATHS[page] ?? (page === "briefing" || page === "firstrun" ? "/dashboard" : page === "calendar" ? "/dashboard/social/calendar" : page === "ds" ? "/dashboard/admin/ds" : `/dashboard/${page}`)
  const body = (() => {
    if (P4_PAGES[page]) return <P4Preview page={page} empty={empty} asked={asked} />
    if (P5_PAGES[page]) return P5_PAGES[page](empty, asked)
    if (page === "ds") return <DsGallery />
    if (page === "needs") return <NeedsPreview member={empty} />
    if (page === "calendar") return <CalendarPreview empty={empty} />
    if (page === "research") return <ResearchView data={empty ? { summary: "Here’s what’s worth making next, from your market and your own numbers. Pick one and I’ll write it for your OK.", nicheOn: true, instagram: "connect" as const, working: [], trends: [], trending: { at: null, running: false, videos: [], searches: [], forums: [], web: [], sources: [], instagramLine: "Instagram trends turn on once Meta approves my access. It’s in review now.", term: null, where: null }, ideas: [], hooks: [], moves: [], comps: [], compGaps: [], strategyAt: null, hiddenComps: 2, hiddenGaps: 4, lastChecked: null, compared: 0, autopilot: false, siteConnected: false, top: null, island: "", droppedPosts: 0, ideasAt: null, topIdea: null, hasSocialAccounts: false, gmbConnected: false, published: [], clusters: null, webPersonEmail: null, siteHost: null } : {
      summary: "I read 12 posts on Instagram and YouTube for #sampletag. Pick anything below and I’ll write it, and once you approve it, it shows up on your Calendar.", nicheOn: true, instagram: "on" as const, strategyAt: new Date().toISOString(),
      working: [1, 2, 3, 4, 5].map((k) => ({ id: `w${k}`, where: k % 2 ? "Instagram" : "YouTube", title: `Sample post ${k}: a walk-through of a first visit`, hook: k % 2 ? "Sample opening line of the post, quoted" : null, format: k % 2 ? "Reel" : "Tutorial", thumb: null, duration: k % 2 ? "0:24" : null, badge: `${(1 + k / 2).toFixed(1)}× typical engagement`, why: "Sample why it works.", stats: [{ k: "Views", v: "1,200" }, { k: "Likes", v: "88" }, { k: "Comments", v: "9" }], use: "A short walk-through of your first visit, filmed on a phone.", url: "https://example.com/post", art: ART.social, rows: [["What it is", "Sample"], ["Why it works", "Sample"], ["Source", "https://example.com/post"]] as [string, string][], makeChip: { label: "Make my version", action: { type: "say" as const, text: "preview" } } })),
      trends: [{ title: "Sample trend", why: "Why it matters (sample).", url: "https://example.com/trend", when: "This week" }],
      trending: { at: new Date().toISOString(), running: false, videos: [], searches: [{ id: "r1", kind: "search" as const, title: "sample rising search", pill: "+350%", meta: "Google searches · Canada · last 30 days", why: "Google searches for “sample rising search” in Canada rose 350% in the last 30 days.", angle: "A short post that answers this for your customers.", url: "https://trends.google.com/trends/explore?q=sample", srcLabel: "Google Trends" }, { id: "r2", kind: "search" as const, title: "sample breakout search", pill: "Breakout", meta: "Google searches · Canada · last 30 days", why: "Sample breakout line.", angle: "", url: "https://trends.google.com/trends/explore?q=sample2", srcLabel: "Google Trends" }], forums: [{ id: "f1", kind: "forum" as const, title: "Sample forum thread title", pill: "14 replies", meta: "Reddit · r/sample · 14 replies · 3 weeks ago", why: "People are discussing a sample thread.", angle: "Answer the question this thread asks, in your own words.", url: "https://example.com/thread", srcLabel: "Reddit" }], web: [{ id: "t1", kind: "web" as const, title: "Sample trend", pill: null, meta: "This week", why: "Why it matters (sample).", angle: "", url: "https://example.com/trend", srcLabel: "example.com" }], sources: ["YouTube", "Google Trends", "forums", "a live web search"], instagramLine: "Instagram trends turn on once Meta approves my access. It’s in review now.", term: "sample", where: "Canada" },
      ideas: [{ kind: "Social post", text: "Sample idea title", why: "Sample reason from your numbers.", src: null, url: null, proof: "#26 on Google", hook: "Sample hook line in bold quotes", format: "social", chip: { label: "Write it", action: { type: "say" as const, text: "preview" } } }],
      hooks: [{ kind: "Question", text: "Sample hook line?", why: "", src: "Your ad plan", url: "/dashboard/ad-strategy" }],
      moves: [SAMPLE_MOVE],
      comps: [{ id: "c1", name: "Sample Rival", host: "example.com", site: "https://example.com", favicon: "https://www.google.com/s2/favicons?domain=example.com&sz=64", manual: false, tag: "Direct competitor", winning: "Named in 3 AI answers to your customers’ questions", weak: "No structured data on their site, so AI has less to confirm who they are", counter: "I publish “Sample page” to take that search", primary: { label: "Take their gap", move: SAMPLE_MOVE }, adUrl: "https://example.com/ad", detail: [{ k: "What I found on their site", v: "Sample summary." }], instagram: { username: "samplerival", url: "https://www.instagram.com/samplerival/", line: "@samplerival, 2,140 followers, last 12 posts: 1,380 likes, 96 comments", posts: [{ url: "https://www.instagram.com/p/sample/", line: "Reel · 240 likes · 18 comments · Nov 20" }], make: null } },
        { id: "c2", name: "Thin Rival", host: "example.org", site: "https://example.org", favicon: "https://www.google.com/s2/favicons?domain=example.org&sz=64", manual: true, tag: null, winning: null, weak: null, counter: null, primary: null, adUrl: null, detail: [], instagram: null }],
      compGaps: ["Sample gap."], hiddenComps: 4, hiddenGaps: 2, lastChecked: new Date(Date.now() - 3 * 86_400_000).toISOString(), compared: 1, autopilot: true, siteConnected: true,
      top: { kind: "move", move: SAMPLE_MOVE }, island: "Found 1 gap worth taking. The best one is ready to draft.", droppedPosts: 3, ideasAt: new Date(Date.now() - 86_400_000).toISOString(), topIdea: { kind: "Blog post", text: "Sample comparison page", why: "Sample why.", src: null, url: null, proof: "AIs name Sample Rival 3×, not you", ai: true, format: "blog" }, hasSocialAccounts: true, gmbConnected: true, published: [{ id: "sample-post", title: "Sample published post", url: "https://example.com/blog/sample", at: new Date(Date.now() - 3 * 86_400_000).toISOString(), repurposed: false }], clusters: SAMPLE_CLUSTERS, webPersonEmail: null, siteHost: "example.com",
    }} />
    if (page === "social") return <SocialView data={{ brandName: "Sample Business", who: empty ? {} : { Instagram: { name: "Sample Page", avatar: null } }, canBoost: true, accounts: empty ? [] : [{ id: "a1", name: "Sample Page", platform: "Instagram", ok: true, fix: null, reconnect: null }, { id: "a2", name: "Sample Person", platform: "LinkedIn", ok: false, fix: "LinkedIn stopped letting me post as Sample Person (the login expired). Reconnect it once and I carry on.", reconnect: "#" }], drafting: false, island: "1 post ready for your OK", canConnect: true, auto: false, audience: empty ? [] : [{ platform: "Instagram", name: "@sample", followers: 1240, change: 32, since: "2026-10-29", points: [1208, 1212, 1219, 1225, 1231, 1240] }], statsAsk: empty ? null : { title: "Reconnect to allow Instagram stats", text: "Right now I only see likes and comments. Reconnect Facebook & Instagram once and allow Instagram insights, and I’ll show how many people each post reached, saves and shares.", href: "#" }, tabs: empty ? [] : ["Instagram", "Facebook", "LinkedIn"], posts: empty ? [] : [
      { id: "p0", nets: ["Instagram", "Facebook", "LinkedIn"], status: "draft", title: "Sample draft post", text: "Sample caption for a draft. It runs long on purpose so the preview shows where each app cuts the caption and adds its more link, the way a real post with a few sentences would look in the feed.", image: "/blog-covers/about-page-for-ai-search.jpg", when: "Planned for Fri 9 AM", at: null, verb: null, result: null, resultBy: [], links: [], error: null, creative: { total: 8.2, chips: [{ label: "True to your facts", score: 9 }, { label: "Clear in 2 seconds", score: 9 }, { label: "Stops the scroll", score: 8 }], reason: "Sample reason: names a real pain in five plain words.", belowBar: false, regenerated: false, trigger: "Loss aversion & warning", share: 8, visual: { layout: "Big number", direction: "The price in huge type on the brand colour, the van in a small photo below." }, options: [{ headline: "Sample runner-up headline one", hook: "Sample first line.", total: 7.6, why: "Sample." }, { headline: "Sample runner-up two", hook: null, total: 7.1, why: "Sample." }], improved: null } },
      { id: "p1", nets: ["Instagram"], status: "scheduled", title: "Sample scheduled post", text: "Sample caption for a scheduled post.", image: null, when: "Goes out Thu 5:30 PM", at: null, verb: null, result: null, resultBy: [], links: [], error: null },
      { id: "p2", nets: ["Facebook"], status: "published", title: "Sample posted post", text: "Sample caption.", image: null, when: "Posted Mon", at: null, verb: null, result: "840 reached · 12 reactions · 2 comments", resultBy: [{ platform: "Facebook", line: "840 reached · 1,120 views · 12 reactions · 2 comments", basic: false }], links: [{ label: "Facebook", url: "https://example.com" }], error: null },
    ] }} />
    if (page === "email") return <EmailView data={{ address: empty ? null : "1 Sample St", auto: false, campaigns: empty ? [] : [{ id: "c1", subject: "Sample subject", preview: "Sample preview", status: "Draft in Klaviyo", pc: "b", body: ["Sample paragraph."], when: "4 days ago", auto: false, via: { provider: "klaviyo", listName: "Newsletter", url: null, scheduledFor: null } }], issue: empty ? null : { id: "i1", number: 1, subject: "Sample subject", preview: "Sample preview", html: "<p style='font-family:sans-serif;padding:20px'>Hi <span style=\"padding:0 8px;border-radius:6px;background:#e8f1fd;color:#0a5bc4;font-weight:600\">first name</span>,<br><br>Sample note.</p>", copy: { html: "<p>Hi there,</p><p>Sample note.</p>", text: "Hi there,\n\nSample note." } }, writingIssue: empty, island: "Issue #1 is ready", chips: { address: { label: "Address", action: { type: "say", text: "x" } }, write: { label: "Write", action: { type: "say", text: "x" } } }, ready: empty || asked === "need" || asked === "held" ? null : "klaviyo", ...(asked === "need" || asked === "held" ? { need: needFor("email", ASK_STATE), issueWaiting: asked === "held" } : {}), tools: { mailchimp: { configured: false, connection: null }, constantcontact: { configured: false, connection: null }, brevo: { configured: true, connection: null }, mailerlite: { configured: true, connection: null }, activecampaign: { configured: true, connection: null }, kit: { configured: true, connection: null }, klaviyo: { configured: true, connection: empty || asked === "need" || asked === "held" ? null : { provider: "klaviyo", account: "Sample Shop", email: null, list: { id: "L1", name: "Newsletter", count: 412 }, connectedAt: new Date().toISOString(), lastImport: null, status: "active", error: null, fromEmail: "hello@sample.com", fromName: null } } } }} />
    if (page === "ads") return <AdsView initialTab={tab} connectPreview={{ google: { available: true, managerId: "664-083-6362", oauth: true, step: empty ? "start" : "pending", kind: null, customerId: empty ? null : "123-456-7890", customerName: null, requestedAt: empty ? null : new Date().toISOString(), needs: null } }} data={{ metaConnected: !empty, googleConnected: false, results: empty ? [] : [{ platform: "Facebook & Instagram", spend: "$210", clicks: "340", leads: "9", perLead: "$23.33", extra: "1 campaign I built", days: 30, windows: [
      { days: 7, spend: "$62", impressions: "4,100", clicks: "96", ctr: "2.34%", cpc: "$0.65", cpm: "$15.12", convRate: "3.13%", leads: "3", perLead: "$20.67" },
      { days: 30, spend: "$210", impressions: "15,800", clicks: "340", ctr: "2.15%", cpc: "$0.62", cpm: "$13.29", convRate: "2.65%", leads: "9", perLead: "$23.33" },
    ] }], budget: empty ? null : 300, campaigns: [], changes: [{ text: "Paused your search campaign", by: "You", when: "Tue", platform: "Google", undo: { op: "enable" } }], plan: null, budgetChip: { label: "Set", action: { type: "say", text: "x" } }, live: false, planState: "ready", adsChoice: empty ? null : "google", adAllowed: 1, planInputs: { b2b: false, local: true, currency: "USD" }, sevenDays: false, fetchFailed: null, beatIt: ["Sample gap: nobody shows the price"],
      firstAds: [{ platform: "Facebook & Instagram", headline: "Sample headline", primary: "Sample primary text for the ad.", image: null, audience: "People near Austin, TX", swap: 0, creative: { total: 8.2, chips: [{ label: "True to your facts", score: 9 }, { label: "Clear in 2 seconds", score: 9 }, { label: "Stops the scroll", score: 8 }], reason: "Sample reason: names a real pain in five plain words.", belowBar: false, regenerated: false, trigger: "Loss aversion & warning", share: 8, visual: { layout: "Big number", direction: "The price in huge type on the brand colour, the van in a small photo below." }, options: [{ headline: "Sample runner-up headline one", hook: "Sample first line.", total: 7.6, why: "Sample." }, { headline: "Sample runner-up two", hook: null, total: 7.1, why: "Sample." }], improved: null } }, { platform: "Google search", headline: "Sample one | Sample two | Sample three", primary: "Sample description line.", image: null, audience: "Searches near Austin, TX" }],
      watching: [{ page: "Sample Rival", text: "Sample competitor ad text.", days: 64, url: "https://example.com", format: "text", where: "google" }],
      roas: empty ? null : SAMPLE_ROAS, brand: { page: "Sample Business", site: "example.com" },
      tired: empty ? [] : [{ campaign: "Sample campaign", label: "Ad 1 in “Sample campaign”", headline: "Sample headline", why: "Ad 1 in “Sample campaign”: people have seen it 3.4 times on average, and its click rate fell from 2.1% in its first week to 1.3% this week (38.1% lower).", reason: "ctr" }] }} />
    if (page === "citations") {
      const wk = ["2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"]
      const line = (vals: number[]) => vals.map((v, i) => ({ week: wk[i], share: v, count: Math.round(v * 0.4) }))
      const pg = (url: string, site: string, kind: CitationsData["topSites"][number]["kind"], cited = true) => ({ url, title: `Sample page on ${site}`, site, kind, cited })
      const data: CitationsData = empty
        ? { business: "Sample Dental", at: null, scanned: true, sov: null, sovWeeks: 1, topSites: [], kinds: [], ownCited: 0, totalCitations: 0, questions: [], tones: { positive: 0, neutral: 0, negative: 0, mixed: 0 }, overviews: null, overviewsOn: true, perEngine: { chatgpt: { pages: 0, answers: 0 }, claude: { pages: 0, answers: 0 }, gemini: { pages: 0, answers: 0 }, perplexity: { pages: 0, answers: 0 } }, byEngine: [] }
        : {
          business: "Sample Dental", at: new Date(Date.now() - 2 * 86_400_000).toISOString(), scanned: true, sovWeeks: 6,
          sov: { weeks: wk.map((w) => ({ week: w, answers: 40 })), series: [
            { key: "you", name: "Sample Dental", own: true, points: line([5, 7.5, 7.5, 12.5, 15, 20]) },
            { key: "a", name: "Rival Clinic A", own: false, points: line([30, 32.5, 27.5, 30, 25, 22.5]) },
            { key: "b", name: "Rival Clinic B", own: false, points: line([20, 17.5, 22.5, 20, 22.5, 17.5]) },
            { key: "c", name: "Rival Clinic C", own: false, points: line([10, 12.5, 10, 7.5, 10, 12.5]) },
            { key: "d", name: "Rival Clinic D", own: false, points: line([5, 5, 7.5, 10, 7.5, 10]) },
          ] },
          topSites: [
            { site: "clinicfinder.example", kind: "directory", kindLabel: "Directory & reviews", answers: 9, engines: ["Perplexity", "Gemini", "Claude"], pages: [{ url: "https://clinicfinder.example/a", title: "Sample directory page" }] },
            { site: "Google Maps", kind: "directory", kindLabel: "Directory & reviews", answers: 7, engines: ["ChatGPT"], pages: [{ url: "https://www.google.com/maps/search/Sample", title: "Sample listing" }] },
            { site: "rivala.example", kind: "competitor", kindLabel: "Competitor", answers: 5, engines: ["ChatGPT", "Perplexity"], pages: [{ url: "https://rivala.example/saturday", title: "Saturday hours" }] },
            { site: "sampledental.example", kind: "own", kindLabel: "Your site", answers: 2, engines: ["Gemini"], pages: [{ url: "https://sampledental.example/", title: "Home" }] },
          ],
          kinds: [{ kind: "directory", label: "Directory & reviews", count: 16 }, { kind: "competitor", label: "Competitor", count: 5 }, { kind: "own", label: "Your site", count: 2 }],
          ownCited: 2, totalCitations: 23, tones: { positive: 3, neutral: 2, negative: 0, mixed: 1 },
          questions: [{ q: "Which family dentists near me are open on Saturdays?", engines: [
            { engine: "chatgpt", name: "ChatGPT", state: "not_named", tone: null, quote: null, rank: null, ranks: [{ name: "Rival Clinic A", rank: 1 }], pages: [pg("https://www.google.com/maps/search/Sample", "Google Maps", "directory")] },
            { engine: "gemini", name: "Gemini", state: "named", tone: "positive", quote: "Sample Dental is known for early Saturday openings.", rank: 2, ranks: [{ name: "Rival Clinic B", rank: 1 }], pages: [pg("https://sampledental.example/", "sampledental.example", "own"), pg("https://clinicfinder.example/a", "clinicfinder.example", "directory")] },
          ] }],
          overviews: { at: new Date(Date.now() - 2 * 86_400_000).toISOString(), checks: [
            { q: "Which family dentists near me are open on Saturdays?", shown: true, cited: false, named: true, sources: [{ url: "https://clinicfinder.example/a", title: "Sample directory page" }], excerpt: "Sample overview text." },
            { q: "How much is a cleaning without insurance?", shown: false, cited: false, named: false, sources: [], excerpt: null },
          ] },
          overviewsOn: true,
          perEngine: { chatgpt: { pages: 8, answers: 10 }, claude: { pages: 6, answers: 10 }, gemini: { pages: 4, answers: 10 }, perplexity: { pages: 9, answers: 10 } },
          byEngine: [
            { engine: "chatgpt", name: "ChatGPT", answers: 10, pages: 8, sites: [{ site: "Google Maps", kind: "directory", kindLabel: "Directory & reviews", count: 7 }] },
            { engine: "claude", name: "Claude", answers: 10, pages: 6, sites: [{ site: "clinicfinder.example", kind: "directory", kindLabel: "Directory & reviews", count: 3 }] },
            { engine: "perplexity", name: "Perplexity", answers: 10, pages: 9, sites: [{ site: "rivala.example", kind: "competitor", kindLabel: "Competitor", count: 4 }] },
            { engine: "gemini", name: "Gemini", answers: 10, pages: 0, sites: [] },
          ],
        }
      return <CitationsView data={data} />
    }
    if (page === "tracking") return <TrackingView initialTab={tab} health={empty ? { at: null, pages: null, serious: 0, smaller: 0, groups: [], aiBlocks: [], site: "https://example.com" } : { at: new Date(Date.now() - 2 * 86_400_000).toISOString(), pages: 38, serious: 1, smaller: 2, site: "https://example.com", aiBlocks: [], groups: [
      { key: "missing_h1", title: "Pages without a main heading", why: "The main heading tells Google and AI what the page is about.", fix: "Add one clear main heading at the top of each page.", severity: "bad", urls: ["https://example.com/services/sample", "https://example.com/about"] },
      { key: "meta_description_too_long", title: "Search summaries that are too long", why: "Google cuts summaries off after about 160 characters.", fix: "Trim each summary to 160 characters or fewer.", severity: "warn", urls: ["https://example.com/blog/sample-post"] },
      { key: "images_missing_alt", title: "Pictures without a description", why: "Google and screen readers can’t see pictures.", fix: "Add a short description to each picture.", severity: "warn", urls: ["https://example.com/", "https://example.com/team", "https://example.com/blog/sample-post"] },
    ] }} vitals={vitalsSample(empty)} data={{ growth: true, trackingOn: !empty, needs: empty ? 0 : 2, skipped: [], canConnect: role !== "publisher" && role !== "reviewer" && role !== "creator",
      next: empty ? { key: "site", payoff: "The moment it’s connected, I check your site and line up your first fix. (sample)", waiting: 0, waitingTitles: [], handoff: "site" } : { key: "social", payoff: "Your first 2 posts are written and ready to schedule the moment you connect. (sample)", waiting: 2, waitingTitles: ["Sample post one", "Sample post two"], handoff: null }, turnOn: empty ? { platform: "Webflow", auto: false } : null, health: [], signals: empty ? [] : [{ src: "Website", ev: "Form sent × 2", t: "today", at: new Date().toISOString(), tone: "g" }, { src: "AI answers", ev: "Visit on /services · from ChatGPT", t: "2h ago", at: new Date(Date.now() - 7_200_000).toISOString(), tone: "b" }], conns: [
      { key: "gbp", name: "Google listing", state: "ok", sum: "Sample: connected.", detail: "Sample.", verified: { verb: "Reviews synced", at: new Date(Date.now() - 3_600_000).toISOString() } },
      { key: "social", name: "Social accounts", state: "needs", warn: "1 needs attention", sum: "Instagram: Sample · LinkedIn: Sample (sign-in expired)", act: { label: "Reconnect LinkedIn", href: "#" }, detail: "Sample." },
      { key: "site", name: "Your website", state: empty ? "needs" : "ok", sum: empty ? "Connect your website and I’ll publish approved pages for you." : "Connected (WordPress). I publish what you approve, and every change has an Undo. (sample)", act: empty ? { label: "Connect my website", href: "#" } : undefined, detail: "Sample.", verified: empty ? null : { verb: "Plugin checked in", at: new Date(Date.now() - 7_200_000).toISOString() } },
      { key: "gsc", name: "Google Search Console", state: "needs", sum: "Connect it and I’ll show what people search on Google to find you.", act: { label: "Connect Search Console", href: "#" }, detail: "Sample." },
      { key: "leads", name: "Lead tracking on your site", state: "needs", sum: "Turn it on and I’ll count every call, form and booking from your website.", act: { label: "Turn it on", topic: "tracking" }, detail: "Sample." },
      { key: "email", name: "Email platform", state: "optional", sum: "Pick your email platform and each approved email lands there as a draft, ready for you to send.", act: { label: "Pick my email platform", href: "#" }, detail: "Sample." },
      { key: "ads", name: "Ad account", state: "optional", sum: "When your ad plan is ready, tell me where to run your ads: Facebook & Instagram, Google or both.", act: { label: "Open Ads", href: "#" }, detail: "Sample." },
    ] }} upkeep={{ siteConnected: true, platform: "WordPress", autopilot: false, webPersonEmail: null,
      gsc: { connected: true, checked: empty ? 18 : 42, span: "Sep 28 – Oct 25 vs Oct 26 – Nov 22", at: new Date().toISOString(), pages: empty ? [] : [
        { page: "https://example.com/blog/sample-post", path: "/blog/sample-post", lostClicks: 27, ours: true, blocker: null, draft: null, evidence: ["Clicks from Google: 48 → 21 (−56%), Sep 28 – Oct 25 vs Oct 26 – Nov 22", "Average position: 4.2 → 7.9 (lower is better), Sep 28 – Oct 25 vs Oct 26 – Nov 22"] },
        { page: "https://example.com/services/sample", path: "/services/sample", lostClicks: 0, ours: false, blocker: null, draft: { id: "d1", status: "ready", kind: "refresh" }, evidence: ["Times shown on Google: 900 → 520 (−42%), Sep 28 – Oct 25 vs Oct 26 – Nov 22"] },
      ] },
      links: { crawledAt: new Date(Date.now() - 86_400_000).toISOString(), checked: 38, outboundChecked: 14, items: empty ? [] : [
        { type: "broken_internal_link", target: "https://example.com/old-page", status: 404, sources: ["https://example.com/blog/sample-post"], hops: 0, text: "Sample." },
        { type: "redirect_chain", target: "https://example.com/pricing", status: 200, sources: ["https://example.com/blog/sample-post"], finalUrl: "https://example.com/plans", hops: 2, text: "Sample." },
      ], pages: empty ? [] : [{ page: "https://example.com/blog/sample-post", path: "/blog/sample-post", count: 2, ours: true, blocker: null, draft: null }] } }} />
    if (page === "firstrun") return <FirstRunGate sample data={BRIEFING_MIN} ctx={SAMPLE_CTX} initial={sampleFirstRun(tab === "done" ? "done" : tab === "failed" ? "failed" : "running", empty)} />
    return <BriefingView data={empty ? { ...SAMPLE_ASKS, plan: { runId: "r1", running: false, summary: "2 social posts · 1 page that answers AI questions", needsOk: 3, items: [{ kind: "social", title: "Sample social post", day: "Tuesday", status: "ready", needsOk: true }, { kind: "blog", title: "Sample page that answers a question", day: "Wednesday", status: "ready", needsOk: true }, { kind: "social", title: "Sample second post", day: "Friday", status: "ready", needsOk: true }] }, pagesInProgress: 0, recapReady: false, connected: { n: 1, total: 4, next: { label: "Connect your Google listing", href: "#" }, steps: [{ key: "google", label: "Google listing", ok: false, act: { label: "Connect your Google listing", href: "#" } }, { key: "ga", label: "Google Analytics", ok: false, act: { label: "Connect Google Analytics", href: "#" } }, { key: "site", label: "Your website", ok: true, act: { label: "Connect your website", href: "#" } }, { key: "tracking", label: "Lead tracking", ok: false, act: { label: "Turn on lead tracking", topic: "tracking" } }] }, firstName: "Sam", ai: AI_EMPTY, headline: { total: null, missing: ["Connect your Google listing to count calls from Google."] }, tiles: [{ key: "ai", label: "AI answers that name you", value: null, delta: null, empty: "My first check runs this week." }, { key: "visits", label: "Website visits", value: null, delta: null, empty: "Connect Google Analytics to see visits.", href: "#" }, { key: "rating", label: "Google rating", value: null, delta: null, empty: "Connect your Google listing to see reviews.", href: "#" }], question: { id: "q", eyebrow: "Setup", step: { n: 2, total: 7 }, title: "Connect your website", review: null, text: "Sample reason why this step matters.", fallback: "Until then, I keep working with what I have.", acts: [{ label: "Connect Google", href: "#", primary: true }, { label: "See all steps", topic: "setup" }] }, going: [], waiting: 0, waitingTopic: "social", autopilot: false, done: [] } : {
      plan: null, pagesInProgress: 2, recapReady: true, connected: { n: 4, total: 4, next: null }, proof: PROOF_BRIEF,
      firstName: "Sam", ai: AI_SAMPLE,
      headline: { total: 27, prev: 21, days: 30, missing: [], parts: [{ label: "Calls from Google", value: 15, prev: 12 }, { label: "Calls from your website", value: 8, prev: 6 }, { label: "Messages and forms", value: 4, prev: 3 }] },
      tiles: [{ key: "ai", label: "AI answers that name you", value: "9 of 40", delta: null, empty: "" }, { key: "visits", label: "Website visits · 28 days", value: "1,020", delta: "+8%", empty: "" }, { key: "rating", label: "Google rating", value: "4.7 ★", delta: "3 new reviews", empty: "" }],
      question: null,
      going: [
        { id: "g1", kind: "social", lane: "Social · Instagram", big: "Sample post", small: "1 account", title: "Sample scheduled social post", text: "Sample caption.", image: null, at: soon(20), when: "Tomorrow 9 AM", art: ART.social, channels: ["instagram", "facebook"] },
        { id: "g2", kind: "gbp", lane: "Google listing · update", big: "Sample update", small: "On your Google listing", title: "Sample Google post", text: "Sample text.", image: null, at: soon(50), when: "Sat 1 PM", art: ART.google, channels: ["google"] },
      ],
      waiting: 0, waitingTopic: "social", autopilot: true,
      done: [
        { id: "d1", kind: "Reviews", channel: "google", text: "Replied to a Google review", when: "Tue", at: soon(-48), href: null, open: "/dashboard/reviews", draftId: null },
        { id: "d2", kind: "Website", channel: "web", text: "Wrote a new post for you · by Sam", when: "Mon", at: soon(-72), href: "https://example.com", open: null, draftId: null },
        { id: "d3", kind: "Social", channel: null, text: "Wrote a social post: “Sample headline”", when: "Mon", at: soon(-73), href: null, open: "/dashboard/social", draftId: null },
      ],
      // Teams (lib/team/queue.ts): shown when previewing with &role=
      team: role ? [
        { kind: "site", id: "d1", state: "approved", label: "Approved by Sam · waiting for a publisher", title: "Sample page that answers a question", at: "" },
        { kind: "social", id: "s1", state: "submitted", label: "Sent for review by Kim", title: "Sample social post about the spring offer", at: "" },
      ] : [],
    }} />
  })()
  return (
    <WorkspaceShell data={role ? { ...shell, role } : shell} theme={dark ? "dark" : "light"} admin={false} showUser={false} path={path}>
      {body}
    </WorkspaceShell>
  )
}

// Sample site vitals (Tracking & Setup → speed + structured data). Shapes from lib/seo/cwv.ts + lib/schema/audit.ts.
function vitalsSample(empty: boolean): Parameters<typeof SiteVitals>[0]["data"] {
  const m = (lcp: number, inp: number, cls: number, fcp: number, ttfb: number) => ({
    LARGEST_CONTENTFUL_PAINT_MS: { percentile: lcp }, INTERACTION_TO_NEXT_PAINT: { percentile: inp }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: cls }, FIRST_CONTENTFUL_PAINT_MS: { percentile: fcp }, EXPERIMENTAL_TIME_TO_FIRST_BYTE: { percentile: ttfb },
  })
  const lab = { categories: { performance: { score: 0.62 } }, audits: { "largest-contentful-paint": { numericValue: 4300 }, "total-blocking-time": { numericValue: 380 }, "cumulative-layout-shift": { numericValue: 0.21 }, "uses-optimized-images": { title: "Efficiently encode images", score: 0.3, details: { type: "opportunity", overallSavingsMs: 1250 } }, "render-blocking-resources": { title: "Eliminate render-blocking resources", score: 0.4, details: { type: "opportunity", overallSavingsMs: 620 } } } }
  const page = (url: string, field: boolean) => ({ url, errors: [],
    mobile: parsePsi({ loadingExperience: field ? { metrics: m(4100, 260, 31, 2400, 950) } : undefined, originLoadingExperience: { metrics: m(3200, 180, 8, 2100, 700) }, lighthouseResult: { finalUrl: url, ...lab } }, "mobile"),
    desktop: parsePsi({ loadingExperience: { metrics: m(1900, 90, 4, 1200, 500) }, lighthouseResult: { finalUrl: url, categories: { performance: { score: 0.91 } }, audits: {} } }, "desktop") })
  const weeks = Array.from({ length: 25 }, (_, i) => ({ end: `2026-${String(6 + Math.floor(i / 4)).padStart(2, "0")}-${String(1 + (i % 4) * 7).padStart(2, "0")}`, p75: 3600 - i * 30 + (i % 3) * 120 }))
  return {
    site: "example.com", keyMissing: false, running: false, cwvFail: null, cwvPrev: null, webPersonEmail: null,
    cwv: empty ? null : { at: new Date().toISOString(), reason: "weekly", viewportMeta: true, alerts: [], pages: [page("https://example.com/", true), page("https://example.com/services/sample", false)], history: { lcp: weeks, cls: weeks.map((w) => ({ ...w, p75: 0.05 + (w.p75 ?? 0) / 40000 })) } },
    schema: empty ? null : { at: new Date().toISOString(), reason: "weekly", alerts: [], products: [], totals: { errors: 2, warnings: 5, blocks: 3 },
      mismatches: [{ field: "telephone", onSite: "(613) 555-0199", ours: "613-555-0100", type: "Dentist", url: "https://example.com/contact" }],
      pages: [
        { url: "https://example.com/", status: 200, blocks: 2, types: ["Dentist", "WebSite"], errors: 0, warnings: 3, parseErrors: [], issues: [{ level: "warning", type: "Dentist", property: "geo", message: "Add geo (latitude and longitude) so maps place you exactly.", doc: "https://developers.google.com/search/docs/appearance/structured-data/local-business", node: "Dentist “Sample Dental”" }] },
        { url: "https://example.com/faq", status: 200, blocks: 1, types: ["FAQPage"], errors: 2, warnings: 0, parseErrors: [], issues: [{ level: "error", type: "FAQPage", property: "mainEntity[2].acceptedAnswer", message: "“Do you take walk-ins?” has no acceptedAnswer.", doc: "https://developers.google.com/search/docs/appearance/structured-data/faqpage", node: "FAQPage" }] },
        { url: "https://example.com/blog/sample-post", status: 200, blocks: 0, types: [], errors: 0, warnings: 0, parseErrors: [], issues: [] },
      ] },
    generated: empty ? null : { at: new Date().toISOString(), items: [
      { type: "Dentist", pageUrl: "/", jsonLd: businessLd({ name: "Sample Dental", businessType: "dentist", url: "example.com", city: "Kanata", region: "ON", phone: "+1-613-555-0100" }) },
      { type: "WebSite", pageUrl: "/", jsonLd: websiteLd("Sample Dental", "example.com")! },
    ] },
    install: { auto: false, platform: "Webflow", how: "Webflow only lets apps add code to your site with a custom code permission my app doesn’t have yet. Paste it in Site settings, Custom code, Head code, or send it to your web person.", posts: "Webflow blog posts can’t carry extra code from an app, so posts go out without it." },
  }
}
