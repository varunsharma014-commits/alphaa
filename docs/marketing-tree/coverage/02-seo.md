# SEO coverage audit

Audited against code on 2026-12-13. Paths are under `src/lib/` unless they start with `src/` or `docs/`. Statuses: DONE, PARTIAL, MISSING, HUMAN. What the product does FOR customers is judged. Not verified: live behaviour in production; slug rules (no slug logic found in content.ts or connector/publish.ts, CMS default slugs assumed).

## 1. Technical SEO

### 1.1 Crawling

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| robots.txt | PARTIAL | site-check.ts (robots findings, sitemap line); crawler.ts (respectRobots, checkAiCrawlerBlocks) | staging blocked; URL inspection test; per-bot rule edits |
| Crawl budget | MISSING | none | faceted URLs; parameters; infinite calendars; session IDs; duplicate paths; thin tag pages; soft 404s |
| Status codes | PARTIAL | seo/links.ts and crawler.ts (broken links, redirect_chain); seo/site-watch.ts (weekly) | 301 vs 302 check; 404 vs 410; redirect loops; 5xx monitoring of the site |
| Server logs | MISSING | none | Googlebot hits; most/never crawled pages; wasted crawl; deploy spikes |
| Internal link depth | PARTIAL | crawler.ts (no_internal_links per page) | click depth under 3; orphan pages; pagination links; footer links; HTML sitemap |

### 1.2 Indexing

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Index rules | PARTIAL | site-check.ts (indexable: meta robots, X-Robots-Tag, nosnippet; homepage) | per-page scan across site; noindex on thin, search, thank-you pages |
| Canonicals | PARTIAL | crawler.ts (missing_canonical on every page); site-check.ts (homepage and one inner page) | self-canonical correctness; cross-domain; parameter; matches sitemap; canonical is indexable |
| Duplicates | PARTIAL | site-check.ts (http vs https, www vs non-www) | trailing slash; case; printer pages; near-duplicate location pages |
| Sitemaps | PARTIAL | site-check.ts (sitemap presence, robots line, index count); connector/wordpress.ts (IndexNow) | 50,000 limit; only canonical 200 pages; true lastmod; image/video sitemaps; submit to Search Console and Bing |
| Search Console index report | MISSING | gsc.ts reads performance only | crawled not indexed; discovered not indexed; duplicates; blocked; redirects; validate fixes (URL Inspection API unused) |
| International | MISSING | none for customers (hreflang only on agentwinnie.ai) | hreflang pairs; x-default; language URLs; currency and units |

### 1.3 Rendering and speed

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Rendering | PARTIAL | site-check.ts (render: words in raw HTML) | hydration errors; lazy-load reachability; real `<a href>` check |
| Core Web Vitals | DONE | seo/cwv.ts; seo/cwv-run.ts; seo/site-vitals.ts (LCP, INP, CLS, FCP, TTFB, field via CrUX, mobile and desktop, weekly cron site-vitals) | per-template grouping |
| Speed work | PARTIAL | seo/cwv.ts (measures); image-formats.ts and image-variants.ts (own generated images only) | image format/size fixes on the customer site; preload; fonts; unused JS/CSS; third-party scripts; caching; CDN; compression |
| Mobile | PARTIAL | seo/cwv.ts (mobile strategy) | viewport tag; tap targets; font size; horizontal scroll; pop-ups; content parity |
| Security | DONE | checks/security.ts (HTTPS, cert expiry, HSTS, headers, mixed content, Safe Browsing, WordPress version, exposed files) | none major |

### 1.4 Site structure

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| URL design | MISSING | no slug rules in content.ts or connector/publish.ts | short, lowercase, keyword slug; stability check |
| Navigation | MISSING | none | menu items; crawlable drop-downs; breadcrumbs; footer; related links |
| Page hierarchy | PARTIAL | clusters.ts (pillar and supporting pages) | home to category to page structure; hub pages beyond clusters; tag/category rules |
| Pagination | MISSING | none | crawlable page links; canonical per page; load-more links |
| Migrations | MISSING | none | URL map; 301 list; link and sitemap update; 8-week watch |

### 1.5 Structured data

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Types | PARTIAL | schema-generator.ts; schema/build.ts; business-schema.ts; schema/suggest.ts; src/app/api/tag/schema/route.ts | WebSite search box; Offer; JobPosting; Recipe; SoftwareApplication; Person; VideoObject; Event; BlogPosting on posts verified only via Article |
| Quality | DONE | schema/rules.ts (required/recommended fields, fact mismatches); schema/audit.ts (weekly, 8 pages); seo/site-vitals.ts | Rich Results Test link; Search Console enhancement reports; more than 8 pages |

## 2. On-page SEO

### 2.1 Tags

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Title tag | DONE | content.ts (writeMeta under 60, "what in city, brand"); crawler.ts (missing/short/long); onpage-grade.ts (30-60) | uniqueness across pages; variant testing |
| Meta description | DONE | content.ts (writeMeta under 155); crawler.ts; onpage-grade.ts (120-160) | uniqueness check; CTA check |
| Headings | PARTIAL | crawler.ts (missing_h1, multiple_h1s); content.ts (question H2/H3); content-grade.ts | H1 differs from title; skipped levels |
| URL slug | MISSING | none | keyword; 3-5 words |
| Image tags | PARTIAL | crawler.ts (images_missing_alt); onpage-grade.ts; connector/publish.ts (cover alt) | descriptive file names; width/height; captions; compression of customer images |
| Open Graph and social tags | MISSING | none for customer sites | og:title, og:description, og:image, twitter:card |
| Other | PARTIAL | crawler.ts (canonical); site-check.ts (robots) | lang; viewport; favicon |

### 2.2 Content on the page

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Search intent | DONE | content-brief.ts (informational, commercial, transactional, local; competitor benchmark) | navigational |
| First 100 words | DONE | content.ts (answer-first, keyword in first paragraph); onpage-grade.ts (keyword) | "who it is for" |
| Coverage | DONE | onpage-grade.ts; onpage-terms.ts; content-gaps.ts; content-brief.ts | People Also Ask feed not confirmed |
| Readability | DONE | content-grade.ts (long sentences, paragraphs, passive); content.ts (lists, tables) | table of contents; images every few screens |
| Experience and trust | PARTIAL | author.ts; site-check.ts (about); content-check.ts | author bio and credentials in posts; first-hand detail; original photos; contact and policies check |
| Keyword use | PARTIAL | onpage-grade.ts (keyword); content-brief.ts (main phrase in title and first paragraph) | H2 and slug placement; related terms and synonyms; stuffing check |
| Internal links in | DONE | onpage-grade.ts (inserts); content-brief.ts; clusters.ts (withRelated) | links from high-authority pages |
| Internal links out | DONE | content-brief.ts (pillar, service page, descriptive anchors); content.ts | next-step link rule |
| External links | MISSING | content.ts prompt says "No other links"; cleanLinks strips them | links to primary sources; low-quality link check |
| Calls to action | MISSING | none in the blog prompt or brief (social only) | one main CTA; above the fold; end repeat; intent match |
| Media | PARTIAL | blog-cover.ts; images.ts; post-images.ts | diagrams; video embed; transcript; downloadable asset |

### 2.3 Page types

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Home page | PARTIAL | content.ts (writeMeta homepage); site-check.ts (local, meta) | main category keyword check; clear offer; hub links |
| Product or service pages | PARTIAL | schema-generator.ts (Service, FAQ); schema/build.ts (Product, Shopify); connector/push.ts (page op) | page writer for each offer; specs; price; reviews; comparison |
| Category pages | MISSING | none | intro copy; filters; sub-category links; FAQs |
| Location pages | PARTIAL | content.ts (writeLocationPage with address, hours, phone, FAQs) | local proof; map; local reviews; near-duplicate check |
| Blog posts | DONE | content.ts; content-brief.ts; clusters.ts; src/app/api/cron/site-posts | none major |
| Comparison pages | MISSING | content.ts forbids naming competitors | "X vs Y"; table; verdict |
| Alternatives pages | MISSING | none | list; criteria; fair notes |
| Glossary | MISSING | none | one term per page |
| Tools and calculators | MISSING | none | tools; embed code |
| Case studies | MISSING | none (proof/ is internal result tracking) | result title; numbers; quote |
| Statistics pages | MISSING | none | sourced numbers; yearly update |

## 3. Topics and keywords

### 3.1 Research

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Seed list | PARTIAL | questions.ts; discover-competitors.ts; clusters.ts | products, problems, audiences as explicit seed list |
| Sources | PARTIAL | gsc.ts; dataforseo.ts (googleSearch, googleTrendsQueries, youtubeSearch, forumSearch); content-gaps.ts | autocomplete; Amazon suggestions; sales calls; tickets; site search |
| Competitor trends | PARTIAL | competitor-intel.ts; competitor-analyzer.ts | new pages in last 90 days; gaining traffic/links; shared vs single-competitor topics |
| Missing articles | DONE | content-gaps.ts; win-gap.ts; keywords/ | weak/outdated/forum-only SERP detection |
| Data per keyword | DONE | keywords/data.ts (volume, trend, difficulty, bids, intent); keywords/planner.ts; gsc.ts (rank) | SERP features; business value |

### 3.2 Organising

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Grouping and mapping | PARTIAL | clusters.ts; content-brief.ts (one keyword per brief) | keyword-to-URL map; cannibalisation flag |
| Clusters | DONE | clusters.ts; cluster-rules.ts (link plan, publishing order via nextClusterArticle) | none major |
| Priority score | PARTIAL | workspace/rivals.ts (quick win near rank); keywords/data.ts | business value x chance x volume score; long-term bets |
| Funnel stage | MISSING | intent only | problem/solution/product/ready labels |

### 3.3 Per-topic brief

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Per-topic brief | DONE | content-brief.ts (query, intent, reader, angle, H2/H3 outline, FAQ, facts, internal links, word target) | title options; CTA; schema; images needed |
| Hooks and language | PARTIAL | onpage-terms.ts | title patterns that rank; words in top titles; buyer phrases from reviews |
| Exact phrases | PARTIAL | onpage-terms.ts; salient-terms.ts; content-brief.ts (main keyword) | 5-10 related terms list; local modifiers; year |

### 3.4 Calendar

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Calendar | PARTIAL | calendar/; workspace/schedule.ts; src/app/(dashboard)/dashboard/content-plan; niche-trends.ts | seasonal topics 8 weeks ahead; refresh dates |

## 4. Off-page SEO

### 4.1 Links

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Audit | PARTIAL | backlinks/run.ts (referring domains, new/lost monthly, link gap, competitors); backlinks/view.ts | anchor text mix; broken inbound links; toxic links |
| Earned links | HUMAN | none | original research and design need people |
| Outreach | HUMAN | backlinks/run.ts only suggests cards (never emails sites) | relationship outreach needs people |
| Directories | PARTIAL | checks/nap.ts; checks/profiles.ts; checks/reviews-elsewhere.ts | submit to directories; chambers; marketplaces |
| Digital PR | HUMAN | none | journalist relationships |
| Rules | MISSING | none | sponsored-link and scheme guard in outreach advice |

### 4.2 Brand signals

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Brand signals | PARTIAL | checks/reviews-elsewhere.ts; checks/ratings.ts; checks/profiles.ts; checks/nap.ts | branded search volume trend; mentions count; Knowledge Panel |

## 5. Local SEO (short; full detail in 07)

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Local SEO | PARTIAL | gmb.ts; gbp-poster.ts; src/app/api/cron/gbp-posts; checks/nap.ts; checks/ratings.ts; content.ts (writeLocationPage); business-schema.ts | Bing Places; Apple Business Connect; local links; map pack rank tracking |

## 6. Other search surfaces

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Bing | PARTIAL | checks/bing-webmaster.ts; connector/wordpress.ts (IndexNow); site-check.ts (bing) | IndexNow outside WordPress; Bing Places |
| YouTube search | MISSING | none | titles, descriptions, chapters, tags, captions |
| Image search | PARTIAL | crawler.ts (alt check); connector/publish.ts (cover alt) | file names; image sitemap |
| News and Discover | MISSING | none | news sitemap; large images; authorship |
| App stores | HUMAN | none | store accounts and listings |
| Marketplaces | HUMAN | none | seller accounts and listings |
| Social search | PARTIAL | content.ts (writeSocial); social/providers; checks/profiles.ts | Pinterest; keywords in profiles and captions rule |

## 7. Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Search Console | PARTIAL | gsc.ts (clicks, impressions, position by page and query, 28-day windows); seo/decay.ts | by country; by device; CTR trend view |
| Rank tracking | PARTIAL | gsc.ts (average position); keywords/data.ts | tracked keyword list vs competitors; local grid; SERP features held |
| Analytics | PARTIAL | ga.ts; tracking.ts; roi.ts | engaged sessions; assisted conversions |
| Health | PARTIAL | seo/site-watch.ts; seo/site-vitals.ts; checks/security.ts | index coverage; manual actions |
| Content performance | DONE | seo/decay.ts; seo/page-stats.ts; insights.ts (low CTR); workspace/rivals.ts (rank 5-20 quick win) | none major |
| Actions | PARTIAL | seo/refresh.ts (decay refresh); content.ts (writeMeta); insights.ts | rank 5-20 depth and links action; no-impressions index/intent check |
| Reporting | DONE | src/app/api/cron/weekly; monthly-recap cron; src/app/(dashboard)/dashboard/reports | quarterly audit |

## Totals
Bullets audited: 87. DONE 18, PARTIAL 41, MISSING 23, HUMAN 5.

## Top 15 gaps to build first

1. Search Console index report (crawled/discovered not indexed, duplicates, blocked). Use the URL Inspection API in a new `src/lib/seo/index-status.ts`, surfaced in `src/lib/seo/site-watch.ts`.
2. Open Graph, twitter:card, lang, viewport, noindex per page in the crawl. Extend page checks in `src/lib/crawler.ts`.
3. CTA in every blog post: one main CTA and an end repeat. Add to the prompt in `src/lib/content.ts` and a check in `src/lib/content-grade.ts`.
4. Sourced external links: allow primary-source links and check them. Change the "No other links" rule in `src/lib/content.ts` and `content-check.ts`.
5. Comparison and alternatives page writers. Add to `src/lib/content.ts` with a new type in `src/lib/content-brief.ts`.
6. Keyword cannibalisation and keyword-to-URL map. New `src/lib/keywords/map.ts` from GSC queries and pages.
7. Slug rules (short, lowercase, keyword) on publish. Add to `src/lib/connector/publish.ts`.
8. Sitemap quality (lastmod, canonical 200 only, submit to Google and Bing). Extend `src/lib/site-check.ts` and `connector/publish.ts`.
9. Site-wide canonical, noindex and duplicate scan (trailing slash, case, sitemap match). Extend `src/lib/crawler.ts` and `seo/site-watch.ts`.
10. Internal link depth and orphan pages. Add a graph pass to `src/lib/crawler.ts`.
11. hreflang and language checks for multi-language sites. Add to `src/lib/crawler.ts`, with generation in `connector/publish.ts`.
12. Priority score and funnel stage per keyword. Add to `src/lib/keywords/rules.ts` and show in `clusters.ts`.
13. Rank tracker with a tracked list and competitors, plus a local grid. New `src/lib/seo/rank-track.ts` using `dataforseo.ts`.
14. Speed fixes: image sizes, formats, preload and lazy-load from CWV diagnostics. Extend `src/lib/seo/cwv.ts` with opportunities and a fix draft.
15. Case study, statistics and glossary page writers. Add to `src/lib/content.ts` using `proof/` data.

## Update 2026-12-15 (branch tree/aeo-seo-content)

Correction: the 12-13 audit rows for Open Graph, html lang, viewport and noindex are DONE in `crawler.ts` (`missing_share_card`, `missing_lang`, `missing_viewport`, `noindex_page`, with plain-English text in `humanize.ts`).

| Task group | New status | Evidence | Still missing |
|---|---|---|---|
| Keyword to URL map | DONE (logic) | `keywords/map.ts` `keywordMap`; `gsc.ts` `getQueryPageRows` (query + page rows) | not yet called from a weekly job or shown in the app |
| Cannibalisation | DONE (logic) | `keywords/map.ts` `cannibalised` (owner page, other pages, plain fix) | same wiring as above |
| Slug rules | DONE | `seo/slug.ts` (`slugFor`, `slugProblems`); crawler issue `poor_url_slug` | applying `slugFor` when Winnie picks a slug in connectors |
| Click depth and orphans | DONE for depth; orphan logic only | `seo/link-graph.ts`; crawler issue `deep_page` (more than 3 clicks) | orphan check needs sitemap URLs passed in; not wired |
| Topic re-check at 2/4/8 weeks | PARTIAL | `seo/topic-recheck.ts` | surface in weekly report |
| hreflang, priority score per keyword, sourced outbound links | MISSING | none | not attempted |

Tests: `scripts/test-tree-a.ts`.

### Wiring follow-up 2026-12-15
- Keyword map and cannibalisation: `keywords/sync.ts` (`syncKeywordMap`, stored as a `keyword_map` activity row) runs from `api/integrations/sync/route.ts` wherever Search Console is connected; shown via `agent/seo-notes.ts`. DONE.
- Orphan pages: `crawler.ts` now reads `/sitemap.xml` (plain URL list only, not a sitemap index) and raises `orphan_page` only when the crawl stayed under its page cap. DONE.
- Slugs: `connector/publish.ts` passes `slugFor(title)` to every site connector; Webflow, Shopify and Wix already read `input.slug`. WordPress goes through the plugin and gets no slug. DONE.
