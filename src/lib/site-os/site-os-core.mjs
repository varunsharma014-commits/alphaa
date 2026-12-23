// SEARCH-OS v1.0 (24 checks on one page) and TECH-AUDIT-OS v1.0 (26 checks on one site).
// One source for every brand and for Agent Winnie: growth-ops/site/core. Copies elsewhere are never edited (sync-core.sh).
// Pure functions: no network unless probeSite() is handed a fetch. A check with no data to judge is "unchecked", never a pass.
// Rule text: playbook/search-os.md and playbook/tech-audit-os.md. Tests: node --test site/tests/
export const VERSION = "site-os-core 1.0 (SEARCH-OS v1.0, TECH-AUDIT-OS v1.0)"

export const SEARCH_CODES = {
  ERR_SEO_DUPLICATE_INTENT_CANNIBAL: "Another page on the site has the same title or the same main keyword.",
  ERR_SEO_MISSING_DIRECT_ANSWER_LEAD: "The page does not open with a 40 to 60 word direct answer.",
  ERR_SEO_TITLE_LENGTH_OR_EM_DASH: "The title tag is missing, too short, over 60 characters, or uses a dash as a separator.",
  ERR_SEO_H1_MISSING_OR_VAGUE: "The page needs exactly one clear H1 (up to 70 characters).",
  ERR_SEO_META_MISSING_OR_ECHO: "The meta description is missing, the wrong length, or repeats the title.",
  ERR_SEO_URL_SLUG_NONCOMPLIANT: "The URL slug is not short, lowercase and hyphenated.",
  ERR_SEO_MISSING_CLUSTER_LINKS: "The page has fewer than 3 internal links in its body.",
  ERR_SEO_WORD_COUNT_MISMATCH_FORMAT: "The length does not fit the format.",
  ERR_AEO_H2_MISSING_ANSWER_FIRST: "Sections do not open with a short, self-contained answer.",
  ERR_AEO_MISSING_FAQ_OR_SCHEMA_DRIFT: "The FAQ is missing, or the FAQ markup does not match the questions on the page.",
  ERR_GEO_ORPHAN_PRONOUN_CHUNK_START: "A section opens with it, this or they where it should name the subject.",
  ERR_GEO_MISSING_PRIMARY_OUTBOUND_SOURCE: "The page cites no outside source.",
  ERR_GEO_NO_INFORMATION_GAIN_ASSET: "The page has no table, worked example, chart or original data.",
  ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED: "The published or updated date is missing, in the future, out of order or does not match the page.",
  ERR_GEO_UNVERIFIED_STAT_OR_PRICING_DRIFT: "A number or price on the page is not on the approved list, or the price in the markup is not the price shown.",
  ERR_SEO_IMG_ALT_OR_FILENAME_BAD: "An image has no alt text or a meaningless file name.",
  ERR_SEO_CHART_MISSING_TEXT_SUMMARY: "A figure has no caption that states its finding in text.",
  ERR_SEO_CTA_INTENT_MISMATCH: "The call to action does not fit the page (or the brand does not allow it).",
  ERR_SEO_OVER_EXACT_MATCH_ANCHOR: "Too many links to this page use the exact keyword as their text.",
  ERR_SEO_DISCLOSURE_MISSING_ON_YMYL: "The required disclosure line is missing.",
  ERR_SEO_MISSING_AUTHOR_OR_REVIEWER: "The page names no author (or no reviewer where one is required).",
  ERR_SEO_LOCAL_NAP_MISMATCH: "The business name, address or phone on the page does not match the record.",
  ERR_SEO_DOORWAY_PAGE_PATTERN: "The page is a near copy of another page with the place name swapped.",
  ERR_SEO_SISTER_BRAND_BLEED: "The page mentions another brand from the same family.",
}
export const TECH_CODES = {
  ERR_TECH_NON_200_MONEY_PAGE: "A key page does not answer 200 directly.",
  ERR_TECH_REDIRECT_CHAIN_OR_LOOP: "A redirect takes more than one hop.",
  ERR_TECH_SOFT_404: "A page that does not exist answers 200.",
  ERR_TECH_ROBOTS_BLOCKS_RENDER_ASSETS: "robots.txt blocks CSS, scripts or images needed to draw the page.",
  ERR_TECH_ROBOTS_DISALLOW_ALL: "robots.txt, a noindex tag or a header tells every crawler to stay out.",
  ERR_TECH_SITEMAP_DIRTY_URL: "The sitemap is missing, not named in robots.txt, or lists pages that redirect, fail or are noindex.",
  ERR_TECH_CANONICAL_MISMATCH: "The canonical link is missing, relative, not HTTPS or points at another page.",
  ERR_TECH_LLMS_TXT_MISSING_OR_INVALID: "/llms.txt is missing or is not clean Markdown.",
  ERR_TECH_RAW_HTML_MISSING_H1_OR_CORE: "The first HTML the server sends lacks the H1, title, description, canonical or the main words.",
  ERR_TECH_WAF_BLOCKS_AI_SEARCH_BOT: "A firewall turns away an AI search crawler.",
  ERR_TECH_HEADING_COUNT_OR_SKIP: "The page has no H1, several H1s, an empty heading or a skipped level.",
  ERR_TECH_TITLE_META_BOUNDS_OR_DUPE: "A title or description is missing, too long or the same on two pages.",
  ERR_TECH_SCHEMA_INVALID_OR_DRIFT: "The structured data is missing, broken or says something the page does not.",
  ERR_TECH_ORPHAN_OR_BROKEN_LINK: "A link is broken, or its text says nothing about where it goes.",
  ERR_TECH_CWV_LCP_FAIL: "The main content takes too long to appear.",
  ERR_TECH_CWV_INP_FAIL: "The page is slow to respond to a tap.",
  ERR_TECH_CWV_CLS_FAIL: "The layout jumps while loading.",
  ERR_TECH_LAZY_LCP_OR_OVERSIZE_IMG: "The first image is lazy-loaded, or an image is far too heavy.",
  ERR_TECH_MOBILE_OVERFLOW_OR_A11Y: "The page is not set up for phones or blocks zoom, or has no language tag.",
  ERR_TECH_TLS_OR_MIXED_CONTENT: "The site is not HTTPS everywhere.",
  ERR_TECH_MISSING_SECURITY_HEADER: "A standard security header is missing.",
  ERR_TECH_EXPOSED_SENSITIVE_PATH: "A private file or folder is readable from the web.",
  ERR_TECH_COOKIE_FLAG_MISSING: "A cookie is set without Secure, HttpOnly or SameSite.",
  ERR_TECH_SECRET_OR_STAGING_LEAK: "The page source shows a secret key or an internal address.",
  ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED: "/.well-known/security.txt is missing or out of date.",
  ERR_TECH_SISTER_ANALYTICS_OR_BRAND_BLEED: "The page carries another brand's analytics ID or name.",
}
export const ALL_SEARCH_CODES = Object.keys(SEARCH_CODES)
export const ALL_TECH_CODES = Object.keys(TECH_CODES)
export const SEVERITY = {
  P0_CRITICAL: ["ERR_TECH_EXPOSED_SENSITIVE_PATH", "ERR_TECH_SECRET_OR_STAGING_LEAK", "ERR_TECH_TLS_OR_MIXED_CONTENT", "ERR_TECH_ROBOTS_DISALLOW_ALL", "ERR_TECH_RAW_HTML_MISSING_H1_OR_CORE", "ERR_TECH_NON_200_MONEY_PAGE", "ERR_TECH_SISTER_ANALYTICS_OR_BRAND_BLEED"],
  P1_HIGH: ["ERR_TECH_CWV_LCP_FAIL", "ERR_TECH_CWV_INP_FAIL", "ERR_TECH_CWV_CLS_FAIL", "ERR_TECH_MISSING_SECURITY_HEADER", "ERR_TECH_WAF_BLOCKS_AI_SEARCH_BOT", "ERR_TECH_REDIRECT_CHAIN_OR_LOOP", "ERR_TECH_CANONICAL_MISMATCH", "ERR_TECH_TITLE_META_BOUNDS_OR_DUPE", "ERR_TECH_SITEMAP_DIRTY_URL", "ERR_TECH_SCHEMA_INVALID_OR_DRIFT", "ERR_TECH_SOFT_404", "ERR_TECH_ROBOTS_BLOCKS_RENDER_ASSETS", "ERR_TECH_COOKIE_FLAG_MISSING"],
  P2_MEDIUM: ["ERR_TECH_LLMS_TXT_MISSING_OR_INVALID", "ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED", "ERR_TECH_LAZY_LCP_OR_OVERSIZE_IMG", "ERR_TECH_HEADING_COUNT_OR_SKIP", "ERR_TECH_ORPHAN_OR_BROKEN_LINK", "ERR_TECH_MOBILE_OVERFLOW_OR_A11Y"],
}
export const severityOf = (code) => Object.keys(SEVERITY).find((k) => SEVERITY[k].includes(code)) || "P3_LOW"

// Words by format (SEARCH-OS section 5), with a 15% margin either side.
export const FORMATS = {
  glossary: [600, 900], tool: [500, 1000], case_study: [900, 1500], news: [700, 1200], pricing: [1000, 1600], checklist: [1000, 1500],
  how_to: [1200, 1800], comparison: [1400, 2200], benchmark: [1500, 2500], listicle: [1800, 2800], regulatory: [1800, 3000], pillar: [2500, 6000],
}
const FAQ_FORMATS = ["tool", "pricing", "comparison", "regulatory", "pillar"]

// ---------- HTML helpers (regex only, so this runs anywhere) ----------
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&mdash;/g, "\u2014").replace(/&ndash;/g, "\u2013")
export const textOf = (html) => decode(String(html || "").replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()
export const wordsOf = (s) => (String(s || "").match(/[A-Za-z0-9$%][A-Za-z0-9$%'’.,/-]*/g) || [])
const attr = (tag, name) => { const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag); return m ? decode(m[2] ?? m[3] ?? m[4] ?? "") : null }
const tags = (html, name) => [...String(html || "").matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => m[0])
const blocks = (html, name) => [...String(html || "").matchAll(new RegExp(`<${name}\\b([^>]*)>([\\s\\S]*?)<\\/${name}>`, "gi"))].map((m) => ({ open: m[1], inner: m[2], index: m.index }))
const meta = (html, name) => { const t = tags(html, "meta").find((x) => (attr(x, "name") || attr(x, "property") || "").toLowerCase() === name); return t ? (attr(t, "content") ?? "") : null }
const linkRel = (html, rel) => { const t = tags(html, "link").find((x) => (attr(x, "rel") || "").toLowerCase().split(/\s+/).includes(rel)); return t ? attr(t, "href") : null }
export const titleOf = (html) => { const m = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html || ""); return m ? decode(m[1]).replace(/\s+/g, " ").trim() : null }
export const mainOf = (html) => { const m = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html || "") || /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(html || "") || /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(html || ""); return m ? m[1] : String(html || "") }
export const headingsOf = (html) => [...String(html || "").matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: +m[1], text: textOf(m[2]), index: m.index, end: m.index + m[0].length }))
export function jsonLd(html) {
  const out = [], bad = []
  for (const b of blocks(html, "script")) {
    if (!/application\/ld\+json/i.test(b.open)) continue
    try { const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === "object") { if (n["@type"]) out.push(n); if (n["@graph"]) walk(n["@graph"]) } }; walk(JSON.parse(b.inner)) } catch { bad.push(b.inner.slice(0, 60)) }
  }
  return { nodes: out, bad }
}
const typesOf = (n) => [].concat(n["@type"] || [])
const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, "").toLowerCase() } catch { return "" } }
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
const normUrl = (u) => { try { const x = new URL(u); return `${x.protocol}//${x.host.toLowerCase()}${x.pathname.replace(/\/+$/, "") || "/"}` } catch { return String(u || "") } }
const links = (html, base) => blocks(html, "a").map((a) => { const h = attr(`<a ${a.open}>`, "href"); let abs = null; try { abs = h ? new URL(h, base).href : null } catch { /* bad href */ } return { href: h, abs, text: textOf(a.inner), index: a.index } }).filter((l) => l.href && !/^(#|mailto:|tel:|javascript:)/i.test(l.href))
const sectionsOf = (html) => { const hs = headingsOf(html).filter((h) => h.level === 2); return hs.map((h, i) => ({ heading: h.text, html: html.slice(h.end, i + 1 < hs.length ? hs[i + 1].index : html.length) })) }
const firstPara = (html) => { const m = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(html || ""); return m ? textOf(m[1]) : "" }
const SOCIAL = /(facebook|instagram|linkedin|twitter|x|youtube|tiktok|pinterest)\.com$/
export const claimTokens = (text) => [...new Set((String(text || "").match(/\$\s?\d[\d,]*(?:\.\d+)?\s?(?:[KMB]|million|billion)?\+?|\d[\d,]*(?:\.\d+)?\s?%|\d{1,3}(?:,\d{3})+\+?/gi) || []).map((t) => t.replace(/\s+/g, "").toLowerCase()))]

function report(kind, codes, found, unchecked, skip = []) {
  const results = codes.map((code) => {
    if (skip.includes(code)) return { code, pass: true, detail: [], skipped: true }
    if (unchecked[code]) return { code, pass: true, detail: [], unchecked: true }
    return { code, pass: !found[code]?.length, detail: found[code] || [] }
  })
  const judged = results.filter((r) => !r.skipped && !r.unchecked)
  return { version: VERSION, kind, pass: judged.every((r) => r.pass), passed: judged.filter((r) => r.pass).length, total: judged.length, results, unchecked: Object.entries(unchecked).filter(([c]) => !skip.includes(c)).map(([code, text]) => ({ code, text })) }
}

// ---------- SEARCH-OS: one page ----------
/** page: { url, html, kind?: "article"|"landing", format_type?, primary_keyword?, primary_intent? }  config: the brand's search_config  ctx: site-wide facts this page cannot know. */
export function gatePage(page, config = {}, ctx = {}) {
  const f = {}, un = {}; const add = (c, d) => (f[c] ||= []).push(d)
  const html = String(page.html || ""), main = mainOf(html), text = textOf(main), kind = page.kind || "article", article = kind === "article"
  const title = titleOf(html), desc = meta(html, "description"), hs = headingsOf(html), h1s = hs.filter((h) => h.level === 1)
  const ld = jsonLd(html), now = new Date(ctx.now || Date.now()), host = hostOf(page.url)

  // 1 cannibalisation
  if (!ctx.siteTitles && !ctx.siteKeywords) un.ERR_SEO_DUPLICATE_INTENT_CANNIBAL = "Needs the titles and keywords of the site's other pages."
  else {
    for (const [u, t] of Object.entries(ctx.siteTitles || {})) if (normUrl(u) !== normUrl(page.url) && title && norm(t) === norm(title)) add("ERR_SEO_DUPLICATE_INTENT_CANNIBAL", `same title as ${u}`)
    for (const [u, k] of Object.entries(ctx.siteKeywords || {})) if (normUrl(u) !== normUrl(page.url) && page.primary_keyword && norm(k) === norm(page.primary_keyword)) add("ERR_SEO_DUPLICATE_INTENT_CANNIBAL", `same main keyword as ${u}`)
  }
  // 2 direct answer lead
  if (!article) un.ERR_SEO_MISSING_DIRECT_ANSWER_LEAD = "Applies to articles and guides."
  else {
    const after = h1s[0] ? html.slice(h1s[0].end) : main, lead = firstPara(after), n = wordsOf(lead).length
    if (n < 40 || n > 60) add("ERR_SEO_MISSING_DIRECT_ANSWER_LEAD", `opening paragraph is ${n} words (40 to 60)`)
    if (/^(in today'?s|welcome to|have you ever|we are (excited|thrilled)|[a-z ]+ has changed dramatically)/i.test(lead)) add("ERR_SEO_MISSING_DIRECT_ANSWER_LEAD", "opens with scene-setting, not the answer")
  }
  // 3 title
  if (!title) add("ERR_SEO_TITLE_LENGTH_OR_EM_DASH", "no <title>")
  else { if (title.length > 60 || title.length < 30) add("ERR_SEO_TITLE_LENGTH_OR_EM_DASH", `title is ${title.length} characters (50 to 60)`); if (/[\u2014\u2013]| - /.test(title)) add("ERR_SEO_TITLE_LENGTH_OR_EM_DASH", "title uses a dash; use | or :") }
  // 4 h1
  if (h1s.length !== 1) add("ERR_SEO_H1_MISSING_OR_VAGUE", `${h1s.length} H1s`)
  else if (h1s[0].text.length > 70 || wordsOf(h1s[0].text).length < 3) add("ERR_SEO_H1_MISSING_OR_VAGUE", `H1 "${h1s[0].text.slice(0, 50)}" is ${h1s[0].text.length} characters`)
  // 5 meta description
  if (!desc) add("ERR_SEO_META_MISSING_OR_ECHO", "no meta description")
  else { if (desc.length < 110 || desc.length > 160) add("ERR_SEO_META_MISSING_OR_ECHO", `description is ${desc.length} characters (140 to 155)`); if (title && (norm(desc) === norm(title) || norm(desc).startsWith(norm(title)))) add("ERR_SEO_META_MISSING_OR_ECHO", "description repeats the title") }
  // 6 slug
  try {
    const u = new URL(page.url), slug = u.pathname.split("/").filter(Boolean).pop() || ""
    if (/[A-Z_ ]|%20/.test(u.pathname)) add("ERR_SEO_URL_SLUG_NONCOMPLIANT", "uppercase, underscore or space in the path")
    if (slug.length > 75 || slug.split("-").length > 8) add("ERR_SEO_URL_SLUG_NONCOMPLIANT", `slug is ${slug.split("-").length} words`)
    if (/\/\d{4}\/\d{1,2}\//.test(u.pathname) || /[?&](id|p)=\d+/.test(u.search)) add("ERR_SEO_URL_SLUG_NONCOMPLIANT", "date or numeric id in the URL")
  } catch { add("ERR_SEO_URL_SLUG_NONCOMPLIANT", "URL does not parse") }
  // 7 cluster links
  const ls = links(main, page.url), internal = ls.filter((l) => l.abs && hostOf(l.abs) === host), external = ls.filter((l) => l.abs && /^https?:/.test(l.abs) && hostOf(l.abs) !== host)
  if (!article) un.ERR_SEO_MISSING_CLUSTER_LINKS = "Applies to articles and guides."
  else if (new Set(internal.map((l) => normUrl(l.abs))).size < 3) add("ERR_SEO_MISSING_CLUSTER_LINKS", `${new Set(internal.map((l) => normUrl(l.abs))).size} internal links in the body (hub, 2 related pages and a tool or offer page)`)
  // 8 word count
  const count = wordsOf(text).length
  if (!page.format_type || !FORMATS[page.format_type]) un.ERR_SEO_WORD_COUNT_MISMATCH_FORMAT = "Needs the page's format."
  else { const [lo, hi] = FORMATS[page.format_type]; if (count < lo * 0.85 || count > hi * 1.15) add("ERR_SEO_WORD_COUNT_MISMATCH_FORMAT", `${count} words for a ${page.format_type} page (${lo} to ${hi})`) }
  // 9 answer-first sections, 11 orphan pronouns
  const secs = sectionsOf(main)
  if (!article) { un.ERR_AEO_H2_MISSING_ANSWER_FIRST = "Applies to articles and guides."; un.ERR_GEO_ORPHAN_PRONOUN_CHUNK_START = "Applies to articles and guides." }
  else if (!secs.length) add("ERR_AEO_H2_MISSING_ANSWER_FIRST", "no H2 sections")
  else {
    const body = secs.filter((s) => !/^(faq|frequently asked|sources|methodology|about the author|key takeaways|table of contents)/i.test(s.heading))
    const weak = body.filter((s) => { const n = wordsOf(firstPara(s.html)).length; return n < 12 || n > 75 })
    if (weak.length > body.length / 3) add("ERR_AEO_H2_MISSING_ANSWER_FIRST", `${weak.length} of ${body.length} sections do not open with a 35 to 60 word answer: ${weak.slice(0, 3).map((s) => `"${s.heading.slice(0, 40)}"`).join(", ")}`)
    for (const s of body) if (/^(it|this|they|these|those|that|he|she)\b/i.test(firstPara(s.html))) add("ERR_GEO_ORPHAN_PRONOUN_CHUNK_START", `"${s.heading.slice(0, 40)}" opens with "${firstPara(s.html).split(/\s+/)[0]}"`)
  }
  // 10 FAQ
  const faqNode = ld.nodes.find((n) => typesOf(n).includes("FAQPage")), faqHeading = hs.some((h) => /^(faq|frequently asked)/i.test(h.text))
  if (faqNode) for (const q of [].concat(faqNode.mainEntity || [])) { if (q?.name && !norm(textOf(html)).includes(norm(q.name))) add("ERR_AEO_MISSING_FAQ_OR_SCHEMA_DRIFT", `FAQ markup has a question the page does not show: "${String(q.name).slice(0, 50)}"`) }
  if (FAQ_FORMATS.includes(page.format_type) && !(faqNode && faqHeading)) add("ERR_AEO_MISSING_FAQ_OR_SCHEMA_DRIFT", `a ${page.format_type} page needs a visible FAQ and matching FAQPage markup`)
  if (faqHeading && !faqNode && article) add("ERR_AEO_MISSING_FAQ_OR_SCHEMA_DRIFT", "FAQ on the page has no FAQPage markup")
  // 12 outbound source
  const cited = external.filter((l) => !SOCIAL.test(hostOf(l.abs)))
  if (!article) un.ERR_GEO_MISSING_PRIMARY_OUTBOUND_SOURCE = "Applies to articles and guides."
  else if (!cited.length) add("ERR_GEO_MISSING_PRIMARY_OUTBOUND_SOURCE", "no link to an outside source in the body")
  // 13 information gain
  if (!article) un.ERR_GEO_NO_INFORMATION_GAIN_ASSET = "Applies to articles and guides."
  else if (!ctx.infoGainAsset && !/<table\b/i.test(main) && !/<figure\b/i.test(main) && !/<ol\b/i.test(main)) add("ERR_GEO_NO_INFORMATION_GAIN_ASSET", "no table, numbered workflow, figure or declared original asset")
  // 14 dates
  const art = ld.nodes.find((n) => typesOf(n).some((t) => /Article|BlogPosting/.test(t)))
  if (!article) un.ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED = "Applies to articles and guides."
  else {
    const pub = art?.datePublished ? new Date(art.datePublished) : null, mod = art?.dateModified ? new Date(art.dateModified) : null
    if (!pub || isNaN(pub)) add("ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED", "no datePublished in the article markup")
    else { if (pub > now) add("ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED", "datePublished is in the future"); if (mod && (mod < pub || mod > now)) add("ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED", "dateModified is before publication or in the future") }
    const t = tags(main, "time").map((x) => attr(x, "datetime")).filter(Boolean)
    if (pub && !isNaN(pub) && t.length && !t.some((d) => d.slice(0, 10) === (art.dateModified || art.datePublished).slice(0, 10) || d.slice(0, 10) === art.datePublished.slice(0, 10))) add("ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED", "the date shown on the page is not the date in the markup")
  }
  // 15 claims and price drift
  for (const n of ld.nodes) for (const o of [].concat(n.offers || [])) if (o?.price != null && !textOf(html).replace(/,/g, "").includes(String(o.price).replace(/\.00$/, ""))) add("ERR_GEO_UNVERIFIED_STAT_OR_PRICING_DRIFT", `price ${o.price} in the markup is not shown on the page`)
  if (!Array.isArray(config.verified_claims_allowlist)) { if (!f.ERR_GEO_UNVERIFIED_STAT_OR_PRICING_DRIFT) un.ERR_GEO_UNVERIFIED_STAT_OR_PRICING_DRIFT = "Needs the brand's list of approved numbers." }
  else { const ok = new Set(claimTokens(config.verified_claims_allowlist.join(" "))); for (const t of claimTokens(text)) if (!ok.has(t)) add("ERR_GEO_UNVERIFIED_STAT_OR_PRICING_DRIFT", `${t} is not on the approved list`) }
  // 16 images, 17 figures
  for (const t of tags(main, "img")) {
    const src = attr(t, "src") || "", file = src.split("?")[0].split("/").pop() || ""
    if (attr(t, "alt") === null) add("ERR_SEO_IMG_ALT_OR_FILENAME_BAD", `no alt attribute: ${file.slice(0, 40)}`)
    if (/^(img|dsc|image|screenshot|untitled|photo)[-_ ]?\d*\.|[A-Z_ ]|%20/.test(file) && !/^data:/.test(src)) add("ERR_SEO_IMG_ALT_OR_FILENAME_BAD", `file name says nothing: ${file.slice(0, 40)}`)
  }
  for (const b of blocks(main, "figure")) if (!/<figcaption\b/i.test(b.inner)) add("ERR_SEO_CHART_MISSING_TEXT_SUMMARY", "a <figure> has no <figcaption>")
  // 18 CTA
  const callCta = ls.filter((l) => /\b(book|schedule) (a |an |your )?(sales )?(call|demo|meeting)\b/i.test(l.text))
  for (const re of config.banned_cta_patterns || []) for (const l of ls) if (new RegExp(re, "i").test(l.text) || new RegExp(re, "i").test(l.href)) add("ERR_SEO_CTA_INTENT_MISMATCH", `"${l.text.slice(0, 40)}" is not allowed for this brand`)
  if (page.primary_intent === "informational" && callCta.some((l) => l.index < main.length * 0.3)) add("ERR_SEO_CTA_INTENT_MISMATCH", "a sales-call button sits in the first third of an informational page")
  // 19 anchors
  if (!Array.isArray(ctx.inboundAnchors) || !page.primary_keyword) un.ERR_SEO_OVER_EXACT_MATCH_ANCHOR = "Needs the anchor text of links pointing at this page."
  else { const exact = ctx.inboundAnchors.filter((a) => norm(a) === norm(page.primary_keyword)).length, pct = ctx.inboundAnchors.length ? (100 * exact) / ctx.inboundAnchors.length : 0, max = config.link_strategy?.max_exact_match_anchor_pct ?? 5; if (ctx.inboundAnchors.length >= 10 && pct > max) add("ERR_SEO_OVER_EXACT_MATCH_ANCHOR", `${Math.round(pct)}% exact-match anchors (max ${max}%)`) }
  // 20 disclosure
  const disclosures = [].concat(config.mandatory_disclosures || [])
  if (!disclosures.length) un.ERR_SEO_DISCLOSURE_MISSING_ON_YMYL = "Needs the brand's required disclosure line."
  else if (!disclosures.some((d) => norm(textOf(html)).includes(norm(d)))) add("ERR_SEO_DISCLOSURE_MISSING_ON_YMYL", `none of the required lines is on the page: "${disclosures[0]}"`)
  // 21 author and reviewer
  if (!article) un.ERR_SEO_MISSING_AUTHOR_OR_REVIEWER = "Applies to articles and guides."
  else {
    const author = [].concat(art?.author || []).some((a) => (typeof a === "string" ? a : a?.name)) || /rel=["']author["']/i.test(html) || /\b(by|written by)\s+[A-Z][a-z]+ [A-Z][a-z]+/.test(textOf(html))
    if (!author) add("ERR_SEO_MISSING_AUTHOR_OR_REVIEWER", "no named author")
    if (config.status?.ymyl_tier === "high" && (config.entity?.reviewers || []).length && !/reviewed by/i.test(textOf(html)) && !art?.reviewedBy) add("ERR_SEO_MISSING_AUTHOR_OR_REVIEWER", "no reviewer on a regulated-topic page")
  }
  // 22 NAP
  const nap = config.local_seo?.enabled ? config.local_seo.exact_nap : null
  if (!nap?.name) un.ERR_SEO_LOCAL_NAP_MISMATCH = "Applies to local businesses with a recorded name, address and phone."
  else {
    const all = textOf(html), digits = (s) => String(s || "").replace(/\D/g, "").slice(-10)
    if (!norm(all).includes(norm(nap.name))) add("ERR_SEO_LOCAL_NAP_MISMATCH", "business name is not on the page as recorded")
    if (nap.phone && !all.replace(/\D/g, "").includes(digits(nap.phone))) add("ERR_SEO_LOCAL_NAP_MISMATCH", "phone is not on the page as recorded")
    const lb = ld.nodes.find((n) => n.telephone || n.address)
    if (lb?.telephone && nap.phone && digits(lb.telephone) !== digits(nap.phone)) add("ERR_SEO_LOCAL_NAP_MISMATCH", "phone in the markup differs from the record")
    if (lb?.name && norm(lb.name) !== norm(nap.name)) add("ERR_SEO_LOCAL_NAP_MISMATCH", "name in the markup differs from the record")
  }
  // 23 doorway
  if (!Array.isArray(ctx.siblingPages)) un.ERR_SEO_DOORWAY_PAGE_PATTERN = "Needs the text of the site's other location pages."
  else {
    const shingles = (t) => { const w = norm(t).split(" "), s = new Set(); for (let i = 0; i + 4 < w.length; i++) s.add(w.slice(i, i + 5).join(" ")); return s }
    const mine = shingles(text)
    for (const p of ctx.siblingPages) { if (normUrl(p.url) === normUrl(page.url)) continue; const o = shingles(p.text); let both = 0; for (const x of mine) if (o.has(x)) both++; const sim = both / Math.max(1, Math.min(mine.size, o.size)); if (mine.size > 40 && sim > 0.8) add("ERR_SEO_DOORWAY_PAGE_PATTERN", `${Math.round(sim * 100)}% the same as ${p.url}`) }
  }
  // 24 sister brands
  for (const s of ctx.siblings || []) for (const term of s.terms || []) if (new RegExp(`(^|[^a-z0-9])${term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(textOf(html).toLowerCase())) add("ERR_SEO_SISTER_BRAND_BLEED", `mentions ${term} (${s.slug})`)
  return report("search", ALL_SEARCH_CODES, f, un, ctx.skip)
}

// ---------- TECH-AUDIT-OS: one site ----------
const SECRET = /\b(sk_live_[A-Za-z0-9]{16,}|rk_live_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|xox[bp]-[A-Za-z0-9-]{20,}|re_[A-Za-z0-9]{20,}_[A-Za-z0-9]{6,}|-----BEGIN (RSA |EC )?PRIVATE KEY-----)/
const header = (h, name) => { if (!h) return null; const k = Object.keys(h).find((x) => x.toLowerCase() === name); return k ? String(h[k]) : null }
/** probe: what probeSite() returns (or the same shape built by a caller).  config: the brand's tech_config. */
export function gateSite(probe, config = {}, ctx = {}) {
  const f = {}, un = {}; const add = (c, d) => (f[c] ||= []).push(d)
  const pages = [probe.home, ...(probe.pages || [])].filter(Boolean), origin = probe.origin || "", host = hostOf(origin)
  if (!probe.home?.html) return report("tech", ALL_TECH_CODES, { ERR_TECH_NON_200_MONEY_PAGE: [`the homepage did not load (status ${probe.home?.status ?? "none"})`] }, Object.fromEntries(ALL_TECH_CODES.filter((c) => c !== "ERR_TECH_NON_200_MONEY_PAGE").map((c) => [c, "The homepage did not load."])), ctx.skip)
  const robots = probe.robots?.status === 200 ? probe.robots.text || "" : ""
  const starGroup = (() => { const out = []; let on = false, seenRule = false; for (const raw of robots.split(/\r?\n/)) { const l = raw.replace(/#.*/, "").trim(); const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(l); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim(); if (k === "user-agent") { if (seenRule) { on = false; seenRule = false } if (v === "*") on = true } else if (k === "allow" || k === "disallow") { seenRule = true; if (on) out.push([k, v]) } } return out })()

  for (const p of pages) {
    const label = p.url.replace(origin, "") || "/"
    if (p.status !== 200) add("ERR_TECH_NON_200_MONEY_PAGE", `${label} answers ${p.status}`)
    else if ((p.chain || []).length) add("ERR_TECH_NON_200_MONEY_PAGE", `${label} redirects before it loads`)
    if ((p.chain || []).length > 1) add("ERR_TECH_REDIRECT_CHAIN_OR_LOOP", `${label} takes ${p.chain.length} hops`)
    if (p.status !== 200 || !p.html) continue
    const html = p.html, title = titleOf(html), desc = meta(html, "description"), canon = linkRel(html, "canonical"), hs = headingsOf(html), h1 = hs.filter((h) => h.level === 1)
    // robots meta
    const rm = `${meta(html, "robots") || ""} ${header(p.headers, "x-robots-tag") || ""}`.toLowerCase()
    if (/noindex/.test(rm)) add("ERR_TECH_ROBOTS_DISALLOW_ALL", `${label} is marked noindex`)
    // canonical
    if (!canon) add("ERR_TECH_CANONICAL_MISMATCH", `${label} has no canonical link`)
    else if (!/^https:\/\//i.test(canon)) add("ERR_TECH_CANONICAL_MISMATCH", `${label} canonical is not an absolute HTTPS address`)
    else if (normUrl(canon) !== normUrl(p.finalUrl || p.url)) add("ERR_TECH_CANONICAL_MISMATCH", `${label} canonical points at ${canon}`)
    // raw HTML core
    const missing = [!h1.length && "H1", !title && "title", !desc && "description", !canon && "canonical"].filter(Boolean)
    const rawWords = wordsOf(textOf(mainOf(html))).length
    if (missing.includes("H1") || rawWords < 80) add("ERR_TECH_RAW_HTML_MISSING_H1_OR_CORE", `${label}: first HTML has ${rawWords} words${missing.length ? `, no ${missing.join(", ")}` : ""}`)
    if (p.renderedText) { const r = wordsOf(p.renderedText).length; if (r && rawWords / r < 0.9) add("ERR_TECH_RAW_HTML_MISSING_H1_OR_CORE", `${label}: only ${Math.round((100 * rawWords) / r)}% of the words are in the first HTML`) }
    // headings
    if (h1.length !== 1) add("ERR_TECH_HEADING_COUNT_OR_SKIP", `${label} has ${h1.length} H1s`)
    if (hs.some((h) => !h.text)) add("ERR_TECH_HEADING_COUNT_OR_SKIP", `${label} has an empty heading`)
    for (let i = 1; i < hs.length; i++) if (hs[i].level > hs[i - 1].level + 1) { add("ERR_TECH_HEADING_COUNT_OR_SKIP", `${label} jumps from H${hs[i - 1].level} to H${hs[i].level}`); break }
    // title and meta bounds
    if (!title) add("ERR_TECH_TITLE_META_BOUNDS_OR_DUPE", `${label} has no title`); else if (title.length > 70) add("ERR_TECH_TITLE_META_BOUNDS_OR_DUPE", `${label} title is ${title.length} characters`)
    if (!desc) add("ERR_TECH_TITLE_META_BOUNDS_OR_DUPE", `${label} has no meta description`)
    // schema
    const ld = jsonLd(html)
    if (ld.bad.length) add("ERR_TECH_SCHEMA_INVALID_OR_DRIFT", `${label} has structured data that does not parse`)
    for (const n of ld.nodes) for (const o of [].concat(n.offers || [])) if (o?.price != null && !textOf(html).replace(/,/g, "").includes(String(o.price).replace(/\.00$/, ""))) add("ERR_TECH_SCHEMA_INVALID_OR_DRIFT", `${label}: price ${o.price} in the markup is not shown on the page`)
    if (p === probe.home && !ld.nodes.some((n) => typesOf(n).some((t) => /Organization|LocalBusiness|WebSite|Corporation|Store|Dentist|Restaurant|ProfessionalService/.test(t))) && !ld.bad.length) add("ERR_TECH_SCHEMA_INVALID_OR_DRIFT", "the homepage has no Organization or business markup")
    // links
    for (const l of links(mainOf(html), p.url)) if (/^(click here|read more|here|learn more|more)$/i.test(l.text)) { add("ERR_TECH_ORPHAN_OR_BROKEN_LINK", `${label}: a link just says "${l.text}"`); break }
    // images
    const firstImg = tags(mainOf(html), "img")[0]
    if (firstImg && /loading\s*=\s*["']?lazy/i.test(firstImg) && p === probe.home) add("ERR_TECH_LAZY_LCP_OR_OVERSIZE_IMG", "the first image on the homepage is lazy-loaded")
    // mobile and language
    const vp = meta(html, "viewport")
    if (!vp) add("ERR_TECH_MOBILE_OVERFLOW_OR_A11Y", `${label} has no viewport tag`); else if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i.test(vp)) add("ERR_TECH_MOBILE_OVERFLOW_OR_A11Y", `${label} blocks pinch zoom`)
    if (!attr((/<html\b[^>]*>/i.exec(html) || [""])[0], "lang")) add("ERR_TECH_MOBILE_OVERFLOW_OR_A11Y", `${label} has no language tag`)
    // mixed content, secrets, analytics
    if (/<(script|img|link|iframe|source)\b[^>]*\b(src|href)\s*=\s*["']http:\/\//i.test(html)) add("ERR_TECH_TLS_OR_MIXED_CONTENT", `${label} loads a file over http://`)
    const sec = SECRET.exec(html); if (sec) add("ERR_TECH_SECRET_OR_STAGING_LEAK", `${label}: a secret key is in the page source (${sec[0].slice(0, 8)}...)`)
    if (/https?:\/\/(localhost|127\.0\.0\.1)[:/]/i.test(html)) add("ERR_TECH_SECRET_OR_STAGING_LEAK", `${label} links to localhost`)
    const ids = [...new Set(html.match(/\bG-[A-Z0-9]{8,12}\b|\bGTM-[A-Z0-9]{5,8}\b/g) || [])]
    for (const id of ids) if ((config.analytics?.forbidden_sibling_ids || []).includes(id)) add("ERR_TECH_SISTER_ANALYTICS_OR_BRAND_BLEED", `${label} carries another brand's ID ${id}`)
    if (config.analytics?.expected_ga4_id && ids.some((i) => i.startsWith("G-")) && !ids.includes(config.analytics.expected_ga4_id)) add("ERR_TECH_SISTER_ANALYTICS_OR_BRAND_BLEED", `${label} does not carry the expected ID`)
    for (const s of ctx.siblings || []) for (const term of s.terms || []) if (textOf(html).toLowerCase().includes(term.toLowerCase())) add("ERR_TECH_SISTER_ANALYTICS_OR_BRAND_BLEED", `${label} mentions ${term}`)
  }
  // duplicates across pages
  const seen = {}; for (const p of pages) { const t = p.html && titleOf(p.html); if (!t) continue; if (seen[norm(t)] && normUrl(seen[norm(t)]) !== normUrl(p.url)) add("ERR_TECH_TITLE_META_BOUNDS_OR_DUPE", `${p.url.replace(origin, "")} and ${seen[norm(t)].replace(origin, "") || "/"} share a title`); else seen[norm(t)] = p.url }
  if (!config.analytics?.expected_ga4_id && !(config.analytics?.forbidden_sibling_ids || []).length && !(ctx.siblings || []).length) un.ERR_TECH_SISTER_ANALYTICS_OR_BRAND_BLEED = "Needs the brand's own analytics ID or the names of its sister brands."
  // soft 404
  if (!probe.notFound) un.ERR_TECH_SOFT_404 = "Not probed."; else if (probe.notFound.status === 200) add("ERR_TECH_SOFT_404", "a made-up address answers 200")
  // robots.txt
  if (!probe.robots) { un.ERR_TECH_ROBOTS_BLOCKS_RENDER_ASSETS = "Not probed."; }
  else {
    if (starGroup.some(([k, v]) => k === "disallow" && v === "/") && !starGroup.some(([k, v]) => k === "allow" && v === "/")) add("ERR_TECH_ROBOTS_DISALLOW_ALL", "robots.txt has Disallow: / for every crawler")
    for (const [k, v] of starGroup) if (k === "disallow" && /^\/(_next\/static|static|assets|css|js|images?|img|wp-content|wp-includes)\b|\.(css|js)\$?$/i.test(v)) add("ERR_TECH_ROBOTS_BLOCKS_RENDER_ASSETS", `Disallow: ${v}`)
  }
  // sitemap
  if (!probe.sitemap) un.ERR_TECH_SITEMAP_DIRTY_URL = "Not probed."
  else {
    if (probe.sitemap.status !== 200) add("ERR_TECH_SITEMAP_DIRTY_URL", "no sitemap found")
    else if (probe.robots && !/^\s*sitemap\s*:\s*https:\/\//im.test(robots)) add("ERR_TECH_SITEMAP_DIRTY_URL", "robots.txt does not name the sitemap")
    for (const u of probe.sitemap.urls || []) { if (u.status && u.status !== 200) add("ERR_TECH_SITEMAP_DIRTY_URL", `${u.loc} is in the sitemap and answers ${u.status}`); if (u.noindex) add("ERR_TECH_SITEMAP_DIRTY_URL", `${u.loc} is in the sitemap and marked noindex`) }
  }
  // llms.txt
  if (!probe.llms) un.ERR_TECH_LLMS_TXT_MISSING_OR_INVALID = "Not probed."
  else if (probe.llms.status !== 200) add("ERR_TECH_LLMS_TXT_MISSING_OR_INVALID", "/llms.txt is missing")
  else { const t = probe.llms.text || ""; if (/<html|<body|<div|<!doctype/i.test(t)) add("ERR_TECH_LLMS_TXT_MISSING_OR_INVALID", "/llms.txt is an HTML page"); else if (!/^#\s+\S/m.test(t)) add("ERR_TECH_LLMS_TXT_MISSING_OR_INVALID", "/llms.txt has no title line"); else if (!/\]\(https:\/\//.test(t)) add("ERR_TECH_LLMS_TXT_MISSING_OR_INVALID", "/llms.txt lists no pages") }
  // AI bots
  if (!probe.bots?.length) un.ERR_TECH_WAF_BLOCKS_AI_SEARCH_BOT = "Not probed."
  else for (const b of probe.bots) if ([401, 403, 406, 429, 503].includes(b.status) || b.challenge) add("ERR_TECH_WAF_BLOCKS_AI_SEARCH_BOT", `${b.name} gets ${b.challenge ? "a challenge page" : b.status}`)
  // broken links
  if (!probe.links) { if (!f.ERR_TECH_ORPHAN_OR_BROKEN_LINK) un.ERR_TECH_ORPHAN_OR_BROKEN_LINK = "Links were not followed." }
  else for (const l of probe.links) if (l.status >= 400 || l.status === 0) add("ERR_TECH_ORPHAN_OR_BROKEN_LINK", `${l.href} answers ${l.status || "nothing"}`)
  // Core Web Vitals
  const cwv = probe.cwv, t = config.cwv_targets || {}
  if (!cwv) for (const c of ["ERR_TECH_CWV_LCP_FAIL", "ERR_TECH_CWV_INP_FAIL", "ERR_TECH_CWV_CLS_FAIL"]) un[c] = "Needs real-visitor speed data."
  else {
    if (cwv.lcp == null) un.ERR_TECH_CWV_LCP_FAIL = "No data."; else if (cwv.lcp > (t.lcp_ms_max ?? 2500)) add("ERR_TECH_CWV_LCP_FAIL", `LCP ${(cwv.lcp / 1000).toFixed(1)} s`)
    if (cwv.inp == null) un.ERR_TECH_CWV_INP_FAIL = "No data."; else if (cwv.inp > (t.inp_ms_max ?? 200)) add("ERR_TECH_CWV_INP_FAIL", `INP ${Math.round(cwv.inp)} ms`)
    if (cwv.cls == null) un.ERR_TECH_CWV_CLS_FAIL = "No data."; else if (cwv.cls > (t.cls_max ?? 0.1)) add("ERR_TECH_CWV_CLS_FAIL", `CLS ${cwv.cls}`)
  }
  for (const i of probe.images || []) if (i.bytes > 500_000) add("ERR_TECH_LAZY_LCP_OR_OVERSIZE_IMG", `${i.src} is ${Math.round(i.bytes / 1000)} KB`)
  // TLS
  if (!/^https:\/\//i.test(origin)) add("ERR_TECH_TLS_OR_MIXED_CONTENT", "the site is not on HTTPS")
  if (probe.http && !([301, 308].includes(probe.http.status) && /^https:\/\//i.test(probe.http.location || ""))) add("ERR_TECH_TLS_OR_MIXED_CONTENT", `http:// answers ${probe.http.status} and does not send people to https://`)
  // headers
  const h = probe.home.headers || {}, csp = header(h, "content-security-policy") || header(h, "content-security-policy-report-only")
  const want = [["strict-transport-security", "Strict-Transport-Security"], ["x-content-type-options", "X-Content-Type-Options"], ["referrer-policy", "Referrer-Policy"]]
  for (const [k, name] of want) if (!header(h, k)) add("ERR_TECH_MISSING_SECURITY_HEADER", name)
  if (!csp) add("ERR_TECH_MISSING_SECURITY_HEADER", "Content-Security-Policy")
  if (!header(h, "x-frame-options") && !/frame-ancestors/i.test(csp || "")) add("ERR_TECH_MISSING_SECURITY_HEADER", "X-Frame-Options or frame-ancestors")
  if (/\d/.test(header(h, "x-powered-by") || "") || header(h, "x-powered-by")) add("ERR_TECH_MISSING_SECURITY_HEADER", "X-Powered-By is shown")
  // sensitive paths
  if (!probe.sensitive) un.ERR_TECH_EXPOSED_SENSITIVE_PATH = "Only checked on a site whose owner asked for it."
  else for (const s of probe.sensitive) if (s.status === 200 && s.real) add("ERR_TECH_EXPOSED_SENSITIVE_PATH", `${s.path} is readable`)
  // cookies
  for (const c of probe.cookies || []) { const name = c.split("=")[0]; if (!/session|sess|auth|token|sid|__client|__session/i.test(name)) continue; const miss = [!/;\s*secure/i.test(c) && "Secure", !/;\s*httponly/i.test(c) && "HttpOnly", !/;\s*samesite/i.test(c) && "SameSite"].filter(Boolean); if (miss.length) add("ERR_TECH_COOKIE_FLAG_MISSING", `${name} lacks ${miss.join(", ")}`) }
  // security.txt
  if (!probe.securityTxt) un.ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED = "Not probed."
  else if (probe.securityTxt.status !== 200 || !/^contact\s*:/im.test(probe.securityTxt.text || "")) add("ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED", "security.txt is missing")
  else { const m = /^expires\s*:\s*(\S+)/im.exec(probe.securityTxt.text); if (!m) add("ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED", "security.txt has no Expires line"); else if (new Date(m[1]) < new Date(ctx.now || Date.now())) add("ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED", "security.txt has expired") }
  void host
  return report("tech", ALL_TECH_CODES, f, un, ctx.skip)
}

// ---------- Probe: the passive reads gateSite needs ----------
const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
const BOTS = { "ChatGPT search": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)", Perplexity: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)", "Claude search": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)" }
const SENSITIVE = { "/.env": /^[A-Z0-9_]+\s*=/m, "/.git/HEAD": /^ref:\s*refs\//, "/server-status": /Apache Server Status/i, "/wp-config.php.bak": /DB_PASSWORD/, "/phpinfo.php": /phpinfo\(\)|PHP Version/ }
/** opts: { fetch, paths?: string[] (extra key pages), own?: boolean (true only for a site whose owner asked: adds the private-path check), timeoutMs? } */
export async function probeSite(origin, opts = {}) {
  const fx = opts.fetch || globalThis.fetch, ms = opts.timeoutMs ?? 12000
  const get = async (url, ua = BROWSER, max = 200_000) => {
    const chain = []; let cur = url
    for (let i = 0; i < 6; i++) {
      let r; try { r = await fx(cur, { redirect: "manual", headers: { "user-agent": ua, accept: "text/html,*/*" }, signal: AbortSignal.timeout(ms) }) } catch { return { url, status: 0, chain, finalUrl: cur, headers: {}, html: "", cookies: [] } }
      const loc = r.headers.get("location")
      if (r.status >= 300 && r.status < 400 && loc) { chain.push(r.status); try { cur = new URL(loc, cur).href } catch { break } continue }
      const text = (await r.text().catch(() => "")).slice(0, max), headers = Object.fromEntries(r.headers.entries())
      return { url, status: r.status, chain, finalUrl: cur, headers, html: text, cookies: typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : [] }
    }
    return { url, status: 0, chain, finalUrl: cur, headers: {}, html: "", cookies: [] }
  }
  const o = origin.replace(/\/+$/, ""), first = await get(o + "/")
  const base = first.chain.length && first.status === 200 ? new URL(first.finalUrl).origin : o
  const home = first.chain.length && first.status === 200 && base !== o ? await get(base + "/") : first
  const one = async (path) => { const r = await get(base + path); return { status: r.status, text: r.html, contentType: r.headers["content-type"] || "" } }
  const [robots, llms, securityTxt, notFoundRaw, httpRaw, ...rest] = await Promise.all([
    one("/robots.txt"), one("/llms.txt"), one("/.well-known/security.txt"), get(`${base}/no-such-page-${"x".repeat(6)}-check`),
    (async () => { try { const r = await fx(base.replace(/^https:/, "http:") + "/", { redirect: "manual", headers: { "user-agent": BROWSER }, signal: AbortSignal.timeout(ms) }); return { status: r.status, location: r.headers.get("location") || "" } } catch { return null } })(),
    ...(opts.paths || []).slice(0, 8).map((p) => get(base + p)),
  ])
  const sm = /^\s*sitemap\s*:\s*(\S+)/im.exec(robots.status === 200 ? robots.text : ""), smRes = await get(sm ? sm[1] : base + "/sitemap.xml", BROWSER, 400_000)
  const bots = await Promise.all(Object.entries(BOTS).map(async ([name, ua]) => { const r = await get(base + "/", ua, 20_000); return { name, status: r.status, challenge: r.status === 200 && /just a moment|attention required|verify you are human|cf-challenge/i.test(r.html) && wordsOf(textOf(r.html)).length < 120 } }))
  const sensitive = opts.own ? await Promise.all(Object.entries(SENSITIVE).map(async ([path, re]) => { const r = await get(base + path, BROWSER, 4000); return { path, status: r.status, real: r.status === 200 && re.test(r.html) } })) : undefined
  const strip = (p) => ({ url: p.url, status: p.status, chain: p.chain, finalUrl: p.finalUrl, headers: p.headers, html: p.html })
  return { origin: base, requested: o, home: strip(home), pages: rest.map(strip), robots, llms, securityTxt, notFound: { status: notFoundRaw.status }, http: httpRaw || undefined, sitemap: { status: smRes.status === 200 && /<urlset|<sitemapindex/i.test(smRes.html) ? 200 : smRes.status || 404, urls: [] }, bots, sensitive, cookies: home.cookies }
}

/** Markdown report for an audit (TECH-AUDIT-OS Part II, section 4). */
export function techReport(probe, r, now = new Date()) {
  const bad = r.results.filter((x) => !x.pass).sort((a, b) => severityOf(a.code).localeCompare(severityOf(b.code)))
  return [`# Technical audit: ${probe.origin}`, "", `Audited ${now.toISOString().slice(0, 10)}. ${r.passed} of ${r.total} checks pass. ${r.unchecked.length} could not be checked.`, "", "## Findings", "", ...(bad.length ? bad.map((x) => `- **${severityOf(x.code)}** \`${x.code}\`: ${TECH_CODES[x.code]} ${x.detail.slice(0, 4).join("; ")}`) : ["None."]), "", "## Passed", "", r.results.filter((x) => x.pass && !x.unchecked && !x.skipped).map((x) => `\`${x.code.replace("ERR_TECH_", "")}\``).join(", "), "", "## Not checked", "", ...r.unchecked.map((u) => `- \`${u.code}\`: ${u.text}`)].join("\n")
}
