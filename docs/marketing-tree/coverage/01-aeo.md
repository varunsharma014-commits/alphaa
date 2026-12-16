# AEO coverage audit

Audited against code on 2026-12-13. Paths are under `src/lib/` unless they start with `src/` or `docs/`. Statuses: DONE, PARTIAL, MISSING, HUMAN. What the product does FOR customers is judged, not agentwinnie.ai's own robots, llms.txt or sitemap. Not verified: live behaviour in production (code reading only); whether the scan stores the model name and date per run.

## 1. Shared work (applies to every engine)

### 1.1 Internal: technical

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Crawler access | PARTIAL | crawler.ts (checkAiCrawlerBlocks: GPTBot, OAI-SearchBot, ClaudeBot, anthropic-ai, Google-Extended, PerplexityBot, cohere-ai); site-check.ts (aibots UA fetch for firewall/CDN block, robots, Cloudflare Content-Signal) | rate limits; server logs per bot; 4xx/5xx seen by bots; crawl frequency per bot; no Claude-SearchBot/Claude-User/ChatGPT-User/Meta/xAI/Applebot rules; cannot edit rules for the customer |
| llms.txt | PARTIAL | llms-txt.ts; src/app/llms/[id]/route.ts; site-check.ts (llms presence); DownloadLlmsButton.tsx | list key pages; one-line summary per page; markdown links; llms-full.txt; sync with sitemap; log bot requests (file has name, summary, about, location, website only) |
| Rendering | PARTIAL | site-check.ts (render: word count in raw HTML, no JS) | login-walled content; image-only content; late-loading tabs; PDF text; JS-on vs JS-off comparison |
| Speed and stability | PARTIAL | site-check.ts (TTFB, https/www split, canonical); seo/cwv.ts; seo/links.ts and crawler.ts (redirect chains) | page weight; bot timeouts; uptime monitoring; trailing slash |
| Structured data | PARTIAL | schema/rules.ts (validates Organization, LocalBusiness, Product, FAQPage, HowTo, Article, Breadcrumb, Review/Rating, fact mismatches); schema/audit.ts; schema/suggest.ts; schema-generator.ts; src/app/api/tag/schema/route.ts; schema/build.ts | Person (author), SoftwareApplication, VideoObject, Event, Offer generation/validation; audit capped at 8 pages |
| Entity signals | PARTIAL | checks/nap.ts; checks/profiles.ts; schema sameAs check in site-check.ts; business-schema.ts | logo; founding date; founders; Wikidata item; Knowledge Panel; Crunchbase |
| Sitemaps | PARTIAL | site-check.ts (sitemap, robots line, index count); connector/wordpress.ts pingIndexNow (WordPress only); connector/publish.ts (Bing ping) | true lastmod check; image/video/news sitemaps; submit to Google and Bing; IndexNow on Webflow/Shopify/Wix |
| Freshness markers | PARTIAL | seo/refresh.ts (stampUpdated "Updated date", refresh drafts); seo/decay.ts | visible published date; dateModified in schema; changelog; year-in-title truth check |
| Page structure | DONE | content.ts (answer-first intro, question H2/H3, tables, lists, FAQ); content-grade.ts (40-60 word answer check, question headings); content-brief.ts | anchor links; table of contents; separate summary box |
| Media for AI | PARTIAL | crawler.ts (images_missing_alt); onpage-grade.ts (images); connector/publish.ts (cover alt) | fact-stating alt text; captions; transcripts; HTML data tables check |
| Internal links | DONE | clusters.ts and cluster-rules.ts (pillar/sibling links); content-brief.ts (internal link candidates); onpage-grade.ts (one-tap link inserts); crawler.ts (no_internal_links); seo/links.ts | orphan page detection; breadcrumb trail |
| Markdown versions | MISSING | none (markdown.ts is a post converter, not a page endpoint) | all: .md copy of key pages; clean text endpoint; nav-free main content |

### 1.2 Internal: content

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Prompt research | PARTIAL | questions.ts (trackedQuestions: 10 or 20 buyer questions, owner override) | dedicated comparison, alternatives, price, brand prompt sets; group by intent; rank by buyer value |
| Prompt sources | PARTIAL | clusters.ts (GSC queries, gaps); dataforseo.ts (googleSearch, forumSearch, googleTrendsQueries); workspace/research-ideas.ts; content-gaps.ts | sales call notes; support tickets; site search logs; autocomplete; AI follow-up suggestions; Quora; review-site mining |
| Gap analysis | DONE | questions.ts (engine answers, named businesses, sources, rank, rivals, factCheck for wrong facts); content-gaps.ts; win-gap.ts; ai-sources.ts | explicit "missing facts" list; "competitor is the only answer" flag |
| Page types to build | PARTIAL | content.ts (Q&A posts, writeLocationPage); clusters.ts; content-gaps.ts | definition, "best X", comparison, alternatives, pricing, glossary, statistics, case study, research, tool, template pages |
| Answer blocks | DONE | content.ts (answer-first rule); content-grade.ts (ANSWER_MIN/MAX 40-60 words); content-check.ts | number and date inside the block; full-name subject check |
| Evidence | PARTIAL | content-check.ts (numbers only from facts); content-brief.ts (facts with sources); author.ts | original data; surveys; outbound links to primary sources (post prompt says "No other links"); expert quotes; method note; screenshots |
| Facts about us page | PARTIAL | site-facts.ts; site-check.ts (facts, about, local checks); business-schema.ts | no generator for the page; who it is not for; plans; limits; integrations; support hours |
| Topic clusters | DONE | clusters.ts; cluster-rules.ts (3-6 clusters, pillar plus up to 10 articles, link targets, 6-day refresh) | 8-20 supporting pages per pillar |
| Coverage of follow-ups | PARTIAL | content-brief.ts (faq per post) | next 5 questions per prompt from AI follow-ups |
| Refresh | PARTIAL | seo/decay.ts; seo/refresh.ts (AI rewrite as update, undo); seo/links.ts (draftLinkFix) | quarterly fact check; price and screenshot updates; scheduled review cycle |
| Languages and markets | PARTIAL | keywords/data.ts (French for French-voice brands); path-lang.ts | hreflang (only on agentwinnie.ai itself); Canadian spelling pages; Quebec French pages; local prices and units |

### 1.3 Internal: copy

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Brand sentence | MISSING | none enforces one fixed sentence (llms-txt.ts and profiles.ts only read bios) | define; repeat on home/about/footer/profiles; check consistency |
| Category words | MISSING | none | pick category name; 3-5 attributes; enforce same words |
| Plain claims | PARTIAL | guardrails.ts; content-check.ts; humanize.ts | subject-verb-fact rule; units and time frames check |
| Quotable lines | PARTIAL | content.ts (answer-first definitions) | difference-from-each-competitor line; price summary line; result-with-proof line |
| Question headings | DONE | content.ts; content-grade.ts (question heading detection) | product type and audience in heading |
| Comparison copy | MISSING | content.ts forbids naming competitors in posts | fair comparison pages; "best for" lines; where we lose |
| Words to avoid | PARTIAL | guardrails.ts (claim rules); social prompt bans "best", "#1", "leading" | jargon and acronym check on blog and site copy |
| Consistency check | PARTIAL | checks/nap.ts; schema/rules.ts (factMismatches); questions.ts (factCheck) | same price/plan names/numbers across pages and profiles |

### 1.4 External: mentions and sources

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Where AI gets its sources | DONE | ai-sources.ts (classifySource); workspace/citations.ts; src/app/(dashboard)/dashboard/citations | none major (per-domain "can we get onto it" flag is only implicit) |
| Listicles and round-ups | PARTIAL | workspace/citations.ts (cited domains); backlinks/run.ts (link gap) | find "best X" articles explicitly; pitch; offer quote or account; follow up (agent never emails sites) |
| Review sites | PARTIAL | checks/reviews-elsewhere.ts; checks/ratings.ts; src/app/api/cron/review-drafts; gmb.ts | claim profiles; complete fields; request reviews on G2/Capterra/Trustpilot; Product Hunt |
| Forums | PARTIAL | dataforseo.ts (forumSearch); workspace/research-ideas.ts | answering as a named person is human work; Quora; Stack Exchange |
| Wikipedia and Wikidata | HUMAN | none | notability judgment needs editors |
| Directories and data sources | PARTIAL | checks/nap.ts; checks/profiles.ts; gmb.ts; gbp-poster.ts | submit to Bing Places, Apple Business Connect, Crunchbase, BBB, marketplaces |
| Press and news | HUMAN | none | journalist pitching needs relationships |
| Video and audio | MISSING | social/providers has meta, linkedin, tiktok, x only | YouTube videos, descriptions, chapters, transcripts, show notes |
| Partner pages | HUMAN | none | partners must agree to publish |
| Social | PARTIAL | content.ts (writeSocial); social/providers/linkedin.ts, x.ts, meta.ts; src/app/api/cron/social-publish | posts that restate the brand sentence; public threads; X Articles |
| Consistency | PARTIAL | checks/nap.ts; checks/profiles.ts (name, phone, link back) | fixing wrong listings; brand sentence and category words match |

### 1.5 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Prompt panel | DONE | questions.ts (fixed list, weekly via src/app/api/cron/questions, 4 engines); ai-engines.ts | model and date per row not verified as stored |
| Scores | DONE | questions.ts (appeared, rank, sources, stance, facts right/wrong, share of voice); ai-sources.ts | which of our pages was cited is only implicit via source classification |
| Traffic | PARTIAL | ga.ts (getAiReferrals, daily); src/app/api/connect/visit/route.ts (WordPress beacon); workspace/tracking.ts; roi.ts | landing pages by engine; conversions from AI referrals; bot hits in server logs |
| Actions from results | PARTIAL | content.ts (writes for questions AIs missed); questions.ts (fact issues surfaced); seo/refresh.ts | wrong fact leads to fixing outside listings; named-not-cited leads to answer-block upgrade |
| Reporting | DONE | src/app/api/cron/weekly; monthly-recap cron; agent/week.ts; src/app/(dashboard)/dashboard/reports | none major |

## 2. ChatGPT

### 2.1 Internal

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Technical | PARTIAL | crawler.ts (OAI-SearchBot, GPTBot); site-check.ts (bing check); checks/bing-webmaster.ts; connector/wordpress.ts (IndexNow) | ChatGPT-User; verify bot IPs; submit sitemap to Bing; IndexNow outside WordPress; confirm pages in Bing index |
| Content | PARTIAL | content.ts; content-brief.ts (FAQ, dates) | price page; product feed; "best X for Y" page type |
| Copy | PARTIAL | content.ts (answer-first) | brand sentence; specs tables |

### 2.2 External

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sources | PARTIAL | ai-engines.ts (scanChatGPT with web_search_preview); ai-sources.ts (openaiSources) | Bing-ranking analysis; Wikipedia presence |
| Tasks | PARTIAL | ai-engines.ts; questions.ts (cited links recorded) | search on vs off comparison; merchant listings; custom GPT or app listing |

### 2.3 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Measurement | PARTIAL | ga.ts (chatgpt referrals); connect/visit/route.ts; questions.ts | utm_source=chatgpt.com in links; logged-out vs logged-in comparison |

## 3. Claude

### 3.1 Internal

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Technical | PARTIAL | crawler.ts (ClaudeBot, anthropic-ai); llms-txt.ts | Claude-SearchBot and Claude-User rules; Brave index check |
| Content | PARTIAL | content.ts; content-brief.ts (sources) | method notes |
| Copy | PARTIAL | guardrails.ts | "state limits honestly" rule |

### 3.2 External

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sources | PARTIAL | ai-engines.ts (scanClaude with web_search); ai-sources.ts (claudeSources) | Brave index insight; GitHub/docs presence |
| Tasks | PARTIAL | questions.ts (web-search on, citations recorded) | submit site to Brave; MCP/connector listing (human) |

### 3.3 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Measurement | DONE | ga.ts (claude.ai referrals); connect/visit/route.ts; questions.ts | none major |

## 4. Perplexity

### 4.1 Internal

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Technical | PARTIAL | crawler.ts (PerplexityBot); site-check.ts (aibots, speed) | Perplexity-User; visible-dates check |
| Content | PARTIAL | content.ts; seo/refresh.ts | statistics pages; claim-next-to-source rule |
| Copy | PARTIAL | content-check.ts | numbered points; one-claim-per-sentence rule |

### 4.2 External

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sources | PARTIAL | ai-sources.ts (perplexitySources; forum/media/directory classes) | per-source earn plan |
| Tasks | PARTIAL | workspace/citations.ts; dataforseo.ts (forumSearch) | earn mentions; Pages/publisher programme; answer Reddit threads |

### 4.3 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Measurement | PARTIAL | ga.ts (perplexity referrals); ai-sources.ts (source order) | numbered citation position view; follow-up question list as topics |

## 5. Gemini and Google AI (AI Overviews, AI Mode)

### 5.1 Internal

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Technical | DONE | site-check.ts (robots, indexable, nosnippet/max-snippet); crawler.ts (Google-Extended); seo/cwv.ts; schema/rules.ts; gsc.ts | Search Console index/coverage clean check |
| Content | PARTIAL | content-brief.ts (sub-questions); seo/decay.ts; author.ts | author pages; first-hand experience prompts |
| Copy | DONE | content.ts; content-grade.ts | none major |

### 5.2 External

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sources | PARTIAL | gmb.ts; checks/ratings.ts; ai-sources.ts | YouTube; Reddit/Quora presence; Merchant Center feed |
| Tasks | PARTIAL | gmb.ts; gbp-poster.ts; src/app/api/cron/gbp-posts; src/app/api/cron/review-drafts | YouTube videos; Merchant Center; Knowledge Panel claim |

### 5.3 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Measurement | DONE | gsc.ts; ai-citations.ts (AI Overview shown, cited, named; 3-5 questions per plan) | AI Mode (no public data); AI Overview queries beyond tracked questions |

## 6. Meta AI (Muse)

### 6.1 Internal

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Technical | PARTIAL | site-check.ts (bing check, indexable) | meta-externalagent and meta-externalfetcher rules; Open Graph tag check (none in crawler.ts) |
| Content | PARTIAL | questions.ts (local questions) | product-fact pages |
| Copy | PARTIAL | voice.ts | brand sentence |

### 6.2 External

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sources | PARTIAL | checks/profiles.ts (facebook, instagram); social/meta-insights.ts | Threads |
| Tasks | PARTIAL | social/providers/meta.ts (posting); checks/profiles.ts (bio, name, phone) | complete page about/hours/services/prices; WhatsApp Business; recommendations |

### 6.3 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Measurement | HUMAN | none | Meta AI has no public query API |

## 7. Grok

### 7.1 Internal

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Technical | MISSING | none for xAI (site-check.ts general speed only) | xAI crawler rule; general index check |
| Content | PARTIAL | niche-posts.ts; niche-trends.ts | news-timed pages; clear positions |
| Copy | PARTIAL | content.ts (social) | quotable short lines rule |

### 7.2 External

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sources | MISSING | none | X post/profile monitoring |
| Tasks | PARTIAL | social/providers/x.ts | complete profile; pin brand sentence; data threads; replies; X Articles |

### 7.3 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Measurement | MISSING | ai-engines.ts has no Grok engine | Grok panel; cited X posts; X mentions |

## 8. Microsoft Copilot

### 8.1 Internal

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Technical | PARTIAL | checks/bing-webmaster.ts; site-check.ts (bing); schema/rules.ts; connector/wordpress.ts (IndexNow) | Bingbot rule check; sitemap submit; IndexNow outside WordPress |
| Content | PARTIAL | content.ts | work/business prompt answers |
| Copy | PARTIAL | content-check.ts | fact-first formal tone option |

### 8.2 External

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sources | PARTIAL | checks/profiles.ts (linkedin); ai-sources.ts | Microsoft Start publishers |
| Tasks | PARTIAL | social/providers/linkedin.ts | Bing Places listing; company page completeness; Microsoft marketplace listing |

### 8.3 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Measurement | PARTIAL | ga.ts and connect/visit/route.ts (copilot.microsoft.com); checks/bing-webmaster.ts (bingSummary) | Copilot not in prompt panel; bing.com/chat referrals; Bing AI performance data |

## 9. Other engines

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Voice and device assistants | MISSING | none | Applebot rules; Apple Business Connect; Alexa/Yelp data |
| Shopping assistants | PARTIAL | schema/build.ts (productLdFromShopify); connector Shopify | Amazon Rufus content; clean feed checks; Google Shopping |
| Other chat engines | MISSING | none | DeepSeek, Mistral, You.com, Brave, DuckDuckGo, Kagi checks |
| Regional engines | MISSING | none | Baidu, Yandex, Naver |
| Work tools | MISSING | none | docs and integrations pages |
| Developer tools | MISSING | none | public docs; llms.txt for docs; OpenAPI spec |
| Agents that act | MISSING | none | agent-readable policies; availability feed; checkout checks |

## 10. AEO micro-task drill example

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Competitor trends | PARTIAL | competitor-intel.ts; content-gaps.ts | last-90-day new pages; which are cited, linked or ranking |
| Missing articles | PARTIAL | content.ts (picks questions AIs missed, then gaps); content-gaps.ts | out-of-date answer detection; forum-only detection |
| Our edge | PARTIAL | content.ts (factsOf); proof/ | topics from own data/customer stories picked automatically |
| Prompt set | PARTIAL | content-brief.ts (faq); questions.ts | 10 phrasings plus 5 follow-ups per topic |
| Current answers | PARTIAL | questions.ts (per tracked question) | per-topic answer snapshot before writing |
| Page plan | DONE | content-brief.ts (type, outline, headings, FAQ, word target); schema-generator.ts | tables per brief; schema types listed in the brief |
| Hooks that do well | PARTIAL | creative/ (social hooks) | blog title patterns (number, "for [audience]", year, vs, cost) |
| Exact phrases | PARTIAL | onpage-terms.ts; salient-terms.ts | buyer words from calls and reviews; category and attribute words |
| Proof | PARTIAL | content-brief.ts (facts with sources); content-check.ts | original number; named customer; outside source |
| Outside support | PARTIAL | backlinks/run.ts; dataforseo.ts (forumSearch) | 3 target sites; 2 threads; 1 video per topic |
| Check (re-run 2, 4, 8 weeks) | PARTIAL | weekly questions cron; wins.ts | per-topic 2/4/8 week comparison |

## Totals
Bullets audited: 107. DONE 15, PARTIAL 74, MISSING 14, HUMAN 4.

## Top 15 gaps to build first

1. Fix-the-source loop for wrong AI facts: when questions.ts factCheck finds a wrong claim, queue a fix to the site page and the outside listing. Build in `src/lib/questions.ts` plus a new `src/lib/agent/fact-fix.ts`.
2. Full llms.txt with page list, one-line summaries and llms-full.txt, synced to the sitemap. Extend `src/lib/llms-txt.ts` and `src/app/llms/[id]/route.ts`.
3. Complete AI-bot rules coverage (Claude-SearchBot, Claude-User, ChatGPT-User, Perplexity-User, meta-externalagent, Applebot, xAI) and a fix snippet. Extend `AI_BOTS` in `src/lib/crawler.ts` and `robotsFindings` in `src/lib/site-check.ts`.
4. Brand sentence and category words: store once, enforce in generation, check on site and profiles. New `src/lib/brand-sentence.ts`, used by `content.ts` and `checks/profiles.ts`.
5. IndexNow and Bing sitemap submit for Webflow, Shopify and Wix, not only WordPress. Extend `src/lib/connector/publish.ts`.
6. Missing page types: comparison, alternatives, pricing, glossary, statistics, case study. Add writers beside `writeLocationPage` in `src/lib/content.ts` and a `pageType` field in `src/lib/content-brief.ts`.
7. Evidence in posts: allow sourced outbound links to primary sources and enforce a source per claim. Change the "No other links" rule in `content.ts` and `content-check.ts`.
8. Add Grok and Copilot to the prompt panel (and Meta AI if an API appears). Extend `src/lib/ai-engines.ts` and `ai-sources.ts`.
9. AI referral traffic: add landing pages by engine, conversions, and utm_source tagging. Extend `src/lib/ga.ts` and `src/lib/workspace/tracking.ts`.
10. Markdown endpoints for key pages (.md copy). New route under `src/app/api/tag/` or the WordPress plugin, using `src/lib/markdown.ts`.
11. Sitemap quality check (true lastmod, only canonical 200 pages, image/video sitemaps). Extend `src/lib/site-check.ts` sitemap check.
12. Freshness markers: visible dates and dateModified in schema on every published post. Extend `src/lib/schema/build.ts` and `src/lib/seo/refresh.ts`.
13. Per-topic 2, 4, 8 week re-check of the prompt set. New `src/lib/seo/topic-recheck.ts` fed by `questions.ts`.
14. Prompt research by intent: comparison, alternatives, price and brand prompt sets, ranked by buyer value. Extend `trackedQuestions` in `src/lib/questions.ts`.
15. Entity work: Wikidata/Knowledge Panel/Crunchbase/Bing Places status checks with a checklist. Extend `src/lib/checks/profiles.ts`.

## Update 2026-12-15 (branch tree/aeo-seo-content)

| Task group | New status | Evidence | Still missing |
|---|---|---|---|
| Crawler access (all engines) | DONE for the check; HUMAN for the edit | `ai-bots.ts` (one list: OAI-SearchBot, ChatGPT-User, GPTBot, Claude-SearchBot, Claude-User, ClaudeBot, anthropic-ai, PerplexityBot, Perplexity-User, Googlebot, Google-Extended, Bingbot, Meta, Applebot, CCBot, cohere-ai, each tagged search/user/training); `crawler.ts` and `site-check.ts` read it; the `ai_crawler_blocked` fix now carries a paste-ready robots.txt snippet; `workspace/tracking.ts` repeats it | xAI/Grok has no published agent name, so no rule; server logs per bot; rate limits |
| llms.txt | DONE for pages Winnie published | `llms-txt.ts` (Markdown link lines with a one-line summary, sections, deduped, max 40), `llms-pages.ts`, `src/app/llms/[id]/route.ts` | llms-full.txt (page bodies are not stored); pages the customer wrote themselves (needs a crawl feed); bot request logging |
| Entity signals (brand sentence) | DONE for drafting and checking | `brand-sentence.ts` (one standard "X is a [category] in [place]" sentence, `checkBrand`, `consistencyAcross`); `content.ts` adds the rule to every post prompt | wiring `consistencyAcross` to profile bios |
| Entity signals (off-site) | HUMAN, surfaced | `agent/entity-todos.ts` (Google Business Profile, Bing Places, review-site claims, Crunchbase, Wikidata only if notable, one independent mention, same name/address/phone) | not yet rendered in the Briefing; call `entityTodos()` from the owner to-do list |
| Page types for AI (comparison, alternatives, best-of, pricing, glossary, statistics, case study, how-to) | DONE in the writer | `page-types.ts` (detection, rules, schema types, title patterns); `content.ts` | per-type templates for the customer's own site pages |
| CTA placement | DONE | `content-grade.ts` `ctaCheck`; `content.ts` brief | none |
| Prompt set by buyer intent | DONE | `prompt-intents.ts`; `questions.ts` `trackedQuestions` adds missing price, local, comparison and alternatives questions and ranks by buyer value | per-engine prompt sets |
| Check (re-run 2, 4, 8 weeks) | PARTIAL | `seo/topic-recheck.ts` compares the scan before a page with the scans 2, 4 and 8 weeks later, per topic, and says repeat/change/leave | not yet shown in the weekly report or Briefing (call `topicRechecks(userId)`) |
| Rendering, speed, sitemaps, freshness (dateModified), media, review-site and press work, Wikidata, Knowledge Panel | unchanged | none | not attempted on this branch |

Tests: `scripts/test-tree-a.ts`.

### Wiring follow-up 2026-12-15
`agent/seo-notes.ts` now puts topic re-checks, the top competing-pages line and one owner off-site job (`entityTodos`) into the weekly note (`api/cron/weekly/route.ts`, two lines max), the Briefing (`briefing.ts` `seo`) and the Monday email (`briefing-email.ts`, `BriefingEmail.tsx` `seo`). Topic re-check and entity to-dos are therefore DONE end to end.
