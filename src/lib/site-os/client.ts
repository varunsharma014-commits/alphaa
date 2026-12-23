// The shared search and technical checks (site-os-core.mjs, copied from the shared source, never edited here) for ONE customer's site or draft.
// Nothing is inherited from Winnie or another customer. A check with no data to judge is left out, never counted as a pass.
// The site check already covers AI crawlers, robots, canonical, HTTPS, llms.txt and the sitemap, so those are skipped here to avoid saying a thing twice.
// Tests: scripts/test-site-os.ts
import { gatePage, gateSite, jsonLd, mainOf, probeSite, severityOf, textOf, titleOf, type Probe, type SiteReport } from "./site-os-core.mjs"
import { mdToHtml } from "@/lib/markdown"

/** What the owner is told. Plain words: they run a business, not a server. */
const TECH: Record<string, string> = {
  ERR_TECH_NON_200_MONEY_PAGE: "A key page doesn’t load cleanly",
  ERR_TECH_REDIRECT_CHAIN_OR_LOOP: "A page bounces through several addresses before it loads",
  ERR_TECH_SOFT_404: "Pages that don’t exist still say “all good”, so Google keeps junk pages",
  ERR_TECH_ROBOTS_BLOCKS_RENDER_ASSETS: "A setting hides the files Google needs to draw your pages",
  ERR_TECH_RAW_HTML_MISSING_H1_OR_CORE: "Your words only appear after extra code runs, so AI may see an empty page",
  ERR_TECH_HEADING_COUNT_OR_SKIP: "Page headings are out of order",
  ERR_TECH_TITLE_META_BOUNDS_OR_DUPE: "A page title or summary is missing, too long or repeated",
  ERR_TECH_SCHEMA_INVALID_OR_DRIFT: "The business facts in your site’s code are missing, broken or don’t match the page",
  ERR_TECH_ORPHAN_OR_BROKEN_LINK: "A link is broken or just says “click here”",
  ERR_TECH_CWV_LCP_FAIL: "The main part of the page is slow to appear",
  ERR_TECH_CWV_INP_FAIL: "The page is slow to react to a tap",
  ERR_TECH_CWV_CLS_FAIL: "The page jumps around while it loads",
  ERR_TECH_LAZY_LCP_OR_OVERSIZE_IMG: "The first image loads late or is too heavy",
  ERR_TECH_MOBILE_OVERFLOW_OR_A11Y: "A page isn’t set up properly for phones",
  ERR_TECH_MISSING_SECURITY_HEADER: "A standard safety setting is missing",
  ERR_TECH_EXPOSED_SENSITIVE_PATH: "A private file can be read from the web",
  ERR_TECH_COOKIE_FLAG_MISSING: "A login cookie is missing a safety setting",
  ERR_TECH_SECRET_OR_STAGING_LEAK: "Your page’s code shows a private key or a test address",
  ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED: "No contact file for people who find a security problem",
}
const COVERED = ["ERR_TECH_ROBOTS_DISALLOW_ALL", "ERR_TECH_CANONICAL_MISMATCH", "ERR_TECH_LLMS_TXT_MISSING_OR_INVALID", "ERR_TECH_WAF_BLOCKS_AI_SEARCH_BOT", "ERR_TECH_TLS_OR_MIXED_CONTENT", "ERR_TECH_SITEMAP_DIRTY_URL", "ERR_TECH_SISTER_ANALYTICS_OR_BRAND_BLEED"]

export type TechFinding = { code: string; level: 0 | 1 | 2 | 3; text: string; detail: string }
export type TechSummary = { passed: number; total: number; findings: TechFinding[] }

export function techSummary(r: SiteReport): TechSummary {
  const findings = r.results.filter((x) => !x.pass && TECH[x.code]).map((x) => ({ code: x.code, level: Number(severityOf(x.code)[1]) as 0 | 1 | 2 | 3, text: TECH[x.code], detail: x.detail.slice(0, 3).join("; ") }))
  return { passed: r.passed, total: r.total, findings: findings.sort((a, b) => a.level - b.level) }
}
export const gateClientSite = (probe: Probe, now?: Date): TechSummary => techSummary(gateSite(probe, {}, { skip: COVERED, now }))

/** Reads the customer's public pages (no private-path probing: only a verified owner's own audit does that) and returns the findings, or null when it could not finish. */
export async function checkClientTech(siteUrl: string, fetcher: (url: string, init?: RequestInit) => Promise<Response>, ms = 28_000): Promise<TechSummary | null> {
  try {
    const origin = new URL(/^https?:\/\//i.test(siteUrl) ? siteUrl : `https://${siteUrl}`).origin
    const probe = await Promise.race([probeSite(origin, { fetch: fetcher, timeoutMs: 7000 }), new Promise<null>((r) => setTimeout(() => r(null), ms))])
    return probe ? gateClientSite(probe) : null
  } catch { return null }
}

// ---------- article drafts ----------
// Only what a draft's text can be judged on. Titles, dates, author, markup and the site's other pages are judged when the page is live.
const DRAFT: Record<string, string> = {
  ERR_SEO_MISSING_DIRECT_ANSWER_LEAD: "Open with the answer: one 40-60 word paragraph right under the title that answers the question on its own.",
  ERR_GEO_ORPHAN_PRONOUN_CHUNK_START: "Start each section by naming the subject, not “it”, “this” or “they”. AI quotes sections on their own.",
  ERR_GEO_MISSING_PRIMARY_OUTBOUND_SOURCE: "Link one outside source for a fact you state (a regulator, a study, an official page).",
  ERR_GEO_NO_INFORMATION_GAIN_ASSET: "Add something only you have: a table, numbered steps or a worked example from your own jobs.",
  ERR_SEO_IMG_ALT_OR_FILENAME_BAD: "Give each image a short description of what it shows.",
}
export type DraftFix = { level: "fix" | "ok"; text: string }
export function draftSearchFixes(md: string): DraftFix[] {
  if (!/^#{1,2}\s+\S/m.test(md)) return []
  // The draft's own "# Title" line (if it has one) is the H1; the lead is the first paragraph under it.
  const body = md.replace(/^\s*#\s+.*\n?/, "")
  const r = gatePage({ url: "https://draft.invalid/post", kind: "article", html: `<html><body><main><h1>Draft</h1>${mdToHtml(body)}</main></body></html>` }, {}, {})
  return r.results.filter((x) => !x.pass && DRAFT[x.code]).map((x) => ({ level: "ok" as const, text: DRAFT[x.code] + (x.code === "ERR_GEO_ORPHAN_PRONOUN_CHUNK_START" && x.detail[0] ? ` (${x.detail[0]})` : "") }))
}

// ---------- live pages (the weekly site check) ----------
// Every page the weekly check reads is judged on its own and against the site's other pages (same title, near-copy pages).
// Left out, never passed: checks that need facts only the owner has (approved numbers, a required legal line, the page's format, which keyword it targets).
const PAGE: Record<string, string> = {
  ERR_SEO_DUPLICATE_INTENT_CANNIBAL: "Two pages have the same title, so they compete with each other",
  ERR_SEO_MISSING_DIRECT_ANSWER_LEAD: "The article doesn’t open with a short, direct answer",
  ERR_SEO_TITLE_LENGTH_OR_EM_DASH: "The page title is missing, too long, too short or uses a dash",
  ERR_SEO_H1_MISSING_OR_VAGUE: "The page needs exactly one clear main heading",
  ERR_SEO_META_MISSING_OR_ECHO: "The search summary is missing, the wrong length or repeats the title",
  ERR_SEO_URL_SLUG_NONCOMPLIANT: "The page address is long or messy",
  ERR_SEO_MISSING_CLUSTER_LINKS: "The article links to fewer than 3 of your other pages",
  ERR_AEO_H2_MISSING_ANSWER_FIRST: "Sections don’t open with a short answer AI can quote",
  ERR_AEO_MISSING_FAQ_OR_SCHEMA_DRIFT: "The questions in the page’s code don’t match the questions on the page",
  ERR_GEO_ORPHAN_PRONOUN_CHUNK_START: "A section opens with “it” or “this” instead of naming the subject",
  ERR_GEO_MISSING_PRIMARY_OUTBOUND_SOURCE: "The article cites no outside source",
  ERR_GEO_NO_INFORMATION_GAIN_ASSET: "The article has no table, steps or example of your own",
  ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED: "The article’s date is missing or doesn’t add up",
  ERR_GEO_UNVERIFIED_STAT_OR_PRICING_DRIFT: "The price in the page’s code isn’t the price shown on the page",
  ERR_SEO_IMG_ALT_OR_FILENAME_BAD: "An image has no description or a meaningless file name",
  ERR_SEO_CHART_MISSING_TEXT_SUMMARY: "A chart or figure has no caption saying what it shows",
  ERR_SEO_MISSING_AUTHOR_OR_REVIEWER: "The article names no author",
  ERR_SEO_DOORWAY_PAGE_PATTERN: "Two pages are near copies of each other",
}
const NOT_FOR_CUSTOMERS = ["ERR_SEO_SISTER_BRAND_BLEED"]
export type PageFinding = { code: string; text: string; count: number; pages: string[] }
export type PagesSummary = { pages: number; clean: number; checks: number; findings: PageFinding[] }

const isArticle = (url: string, html: string) => /\/(blog|posts?|articles?|news|guides?|insights|resources|learn)\/[^/]+/i.test(url) || jsonLd(html).nodes.some((n) => ([] as unknown[]).concat(n["@type"] ?? []).some((t) => /Article|BlogPosting/.test(String(t))))

export function gateClientPages(pages: { url: string; html: string }[], now: Date = new Date()): PagesSummary {
  const siteTitles: Record<string, string> = {}
  for (const p of pages) { const t = titleOf(p.html); if (t) siteTitles[p.url] = t }
  const siblingPages = pages.map((p) => ({ url: p.url, text: textOf(mainOf(p.html)) }))
  const by = new Map<string, string[]>(); const judged = new Set<string>(); let clean = 0
  for (const p of pages) {
    const r = gatePage({ url: p.url, html: p.html, kind: isArticle(p.url, p.html) ? "article" : "landing" }, {}, { now, siteTitles, siblingPages, skip: NOT_FOR_CUSTOMERS })
    const bad = r.results.filter((x) => !x.pass && PAGE[x.code])
    for (const x of r.results) if (!x.unchecked && !x.skipped && PAGE[x.code]) judged.add(x.code)
    if (!bad.length) clean++
    let path = p.url; try { path = new URL(p.url).pathname || "/" } catch { /* keep the url */ }
    for (const x of bad) by.set(x.code, [...(by.get(x.code) ?? []), path])
  }
  const findings = [...by.entries()].map(([code, paths]) => ({ code, text: PAGE[code], count: paths.length, pages: paths.slice(0, 5) })).sort((a, b) => b.count - a.count)
  return { pages: pages.length, clean, checks: judged.size, findings }
}
