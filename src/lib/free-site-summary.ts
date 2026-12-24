// The free plan's monthly site check summary: the top 3 findings from the site checks we already run
// (lib/site-check.ts results stored as MockActivity "site_check", plus the technical checks in lib/site-os),
// each in plain words with what fixing it would do. NO AI call: pure rules over results that exist,
// and at most one extra page fetch pass (checkClientTech, no AI) when no stored check is under 35 days old.
// Nothing is fixed on Free: fixing is what Starter does (that is the upgrade reason).
// Tests: scripts/test-plan-limits.ts
import { CHECK_IMPACT, CHECK_SHORT, type CheckKey } from "@/lib/site-check-labels"
import type { TechSummary } from "@/lib/site-os/client"

/** What fixing it would do, in the owner's terms (outcome first). */
export const FIX_GAIN: Record<CheckKey, string> = {
  aibots: "Fixing it lets ChatGPT, Gemini, Claude and Perplexity read your site, so they can name you.",
  robots: "Fixing it lets AI and Google read your pages again.",
  indexable: "Fixing it lets Google show your site in search.",
  render: "Fixing it lets AI see your words instead of a blank page.",
  canonical: "Fixing it points Google at the right page, so your pages stop competing with each other.",
  https: "Fixing it puts your site on one secure address, so Google and AI trust it.",
  bing: "Fixing it gets you into Bing, which ChatGPT search leans on.",
  llms: "Fixing it gives AI assistants a short summary of your business to quote.",
  sitemap: "Fixing it gives search engines a list of every page you want found.",
  speed: "Fixing it makes pages open faster, which keeps visitors and helps rankings.",
  schema: "Fixing it puts your business facts in a form AI can read and quote.",
  schemaFacts: "Fixing it lets AI find your address, phone and hours, so it can send customers to you.",
  facts: "Fixing it lets AI tell customers how to call and find you.",
  local: "Fixing it tells Google and AI which city you serve, so you show up for local searches.",
  meta: "Fixing it makes your page title and summary say what you do, so more people click.",
  headings: "Fixing it gives every page a clear main heading AI can quote.",
  depth: "Fixing it gives AI enough of your own words to quote.",
  pages: "Fixing it gives each service its own page, so each can be found on its own.",
  faq: "Fixing it answers the questions customers ask AI, in words AI can quote.",
  reviews: "Fixing it shows AI the proof that customers choose you.",
  profiles: "Fixing it links your Google, Yelp and social profiles, so AI trusts they are you.",
  about: "Fixing it tells AI and customers who you are.",
  blog: "Fixing it gives AI fresh, quotable pages from you.",
}

export type SiteSummaryItem = { text: string; gain: string }
export type SiteSummary = {
  /** "2026-12": the calendar month this summary belongs to. */
  month: string
  passed: number
  total: number
  /** Up to 3, worst first. Empty = nothing wrong found. */
  items: SiteSummaryItem[]
  /** How many more problems there are beyond the three shown. */
  more: number
}

type CheckLike = { key: CheckKey; ok: boolean | null; detail?: string }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Pure: the three worst problems from a stored site check and its technical findings. */
export function buildSiteSummary(o: { month: string; checks: CheckLike[]; tech?: TechSummary | null }): SiteSummary {
  const failed = o.checks.filter((c) => c.ok === false && CHECK_SHORT[c.key])
  // Rank by impact (3 first), then the order of the check list; technical findings come after checks of the same weight.
  const ranked: { w: number; item: SiteSummaryItem }[] = failed.map((c, i) => ({ w: CHECK_IMPACT[c.key] * 100 - i, item: { text: cap(CHECK_SHORT[c.key]) + ".", gain: FIX_GAIN[c.key] } }))
  for (const f of o.tech?.findings ?? []) {
    ranked.push({ w: (f.level <= 1 ? 2 : 1) * 100 - 50 - f.level, item: { text: f.text + ".", gain: "Fixing it keeps Google and AI from stumbling on your pages." } })
  }
  ranked.sort((a, b) => b.w - a.w)
  const seen = new Set<string>()
  const items = ranked.map((r) => r.item).filter((i) => (seen.has(i.text) ? false : (seen.add(i.text), true)))
  return { month: o.month, passed: o.checks.filter((c) => c.ok === true).length, total: o.checks.filter((c) => c.ok !== null).length, items: items.slice(0, 3), more: Math.max(0, items.length - 3) }
}

export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7)
