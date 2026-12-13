# AEO: getting named and cited by AI answer engines

Structure: engine → internal (on our site) or external (off our site) → technical, content, copy → micro tasks.
Crawler names and source habits change often. Check each engine's own docs before acting on them.

## 1. Shared work (applies to every engine)

### 1.1 Internal: technical

- Crawler access: robots.txt allow rules per AI bot; check no blanket disallow; check firewall and CDN bot rules; check rate limits; check bot-fight mode; server logs per bot; 4xx and 5xx seen by bots; crawl frequency per bot
- llms.txt: create file; list key pages; one-line summary per page; link to markdown versions; llms-full.txt; keep in sync with sitemap; test fetch; log which bots request it
- Rendering: server-side HTML for main content; no content behind JS only; no content behind login; no content in images only; no content in tabs that load late; text in PDFs selectable; check with JS off
- Speed and stability: time to first byte; page weight; timeouts for bots; uptime; redirect chains; canonical URL; www vs non-www; trailing slash
- Structured data: Organization; LocalBusiness; Product; Offer; Service; FAQPage; HowTo; Article; Person (author); Review and AggregateRating; BreadcrumbList; SoftwareApplication; VideoObject; Event; sameAs links; validate; fix errors; match visible text
- Entity signals: same name everywhere; same address and phone; logo; founding date; founders; social profiles; Wikidata item; Google Knowledge Panel; Crunchbase; LinkedIn company page
- Sitemaps: XML sitemap; lastmod dates true; image sitemap; video sitemap; news sitemap; submit to Google and Bing; IndexNow ping
- Freshness markers: visible published date; visible updated date; dateModified in schema; changelog on page; year in title only when true
- Page structure: one H1; question-form H2s; short answer right under each heading; tables for comparisons; lists for steps; anchor links; table of contents; summary box at top
- Media for AI: alt text that states facts; captions; transcripts for video and audio; data tables in HTML, not images
- Internal links: hub and spoke; descriptive anchor text; links from high-traffic pages to answer pages; no orphan pages; breadcrumb trail
- Markdown versions: .md copy of key pages; clean text endpoint; no nav clutter in main content

### 1.2 Internal: content

- Prompt research: list buyer questions; list comparison prompts ("best X for Y"); list alternative prompts ("X vs Y", "alternatives to X"); list price prompts; list how-to prompts; list problem prompts; list local prompts ("near me", city); list brand prompts; group by intent; rank by buyer value
- Prompt sources: sales call notes; support tickets; site search logs; Search Console queries; People Also Ask; Reddit and Quora threads; competitor FAQ pages; review sites; autocomplete; AI follow-up suggestions
- Gap analysis: run each prompt in each engine; record who is named; record which sources are cited; record our position; record wrong facts about us; record missing facts; find prompts with no good answer; find prompts where a competitor is the only answer
- Page types to build: definition pages; "best X for Y" lists; comparison pages; alternatives pages; pricing page with real numbers; FAQ hub; how-to guides; use-case pages; industry pages; location pages; glossary; statistics page; case studies; original research; tools and calculators; templates
- Answer blocks: 40 to 60 word direct answer; states the fact first; names the subject in full (no "it"); includes a number; includes a date; stands alone when quoted
- Evidence: original data; survey results; named sources; outbound links to primary sources; expert quotes; author byline and bio; method note; screenshots; dated examples
- Facts about us page: what we do in one sentence; who it is for; who it is not for; prices; plans; limits; integrations; locations served; founding facts; contact; support hours
- Topic clusters: pillar page; 8 to 20 supporting pages; each answers one question; all link to the pillar; pillar links to all; refresh cycle
- Coverage of follow-ups: for each main prompt list the next 5 questions; answer each on the same page or a linked one
- Refresh: quarterly fact check; update numbers; update prices; update screenshots; remove dead links; re-date only after real change
- Languages and markets: US English; Canadian spelling pages where needed; French for Quebec; hreflang; local prices and units

### 1.3 Internal: copy

- Brand sentence: one fixed sentence that says what we are; repeat word for word on home, about, footer, profiles
- Category words: pick the category name; pick 3 to 5 attributes we want attached to us; use the same words every time
- Plain claims: subject, verb, fact; no vague praise; numbers with units; time frames; who it applies to
- Quotable lines: one-sentence definition; one-sentence difference from each competitor; one-sentence price summary; one-sentence result with proof
- Question headings: phrase as the user would ask; include the product type; include the audience
- Comparison copy: fair to competitors; plain text names; facts with source; where we lose, say so; "best for" line per option
- Words to avoid: jargon; unexplained acronyms; superlatives without proof; "leading", "best-in-class"
- Consistency check: same price, same plan names, same numbers on every page and profile

### 1.4 External: mentions and sources

- Where AI gets its sources: list top cited domains per prompt; sort by how often cited; mark the ones we can get onto
- Listicles and round-ups: find "best X" articles cited for our prompts; pitch for inclusion; offer facts and a quote; offer a free account for review; follow up
- Review sites: G2; Capterra; Trustpilot; Product Hunt; Google reviews; industry-specific sites; claim profile; complete every field; request reviews; reply to reviews
- Forums: Reddit threads for our prompts; Quora questions; industry forums; Stack Exchange; answer as a named person; disclose ties; no spam; add real detail
- Wikipedia and Wikidata: check notability; Wikidata item with facts and sources; never write our own Wikipedia article; fix factual errors via talk page
- Directories and data sources: Crunchbase; LinkedIn; Bing Places; Google Business Profile; Apple Business Connect; Yelp; BBB; industry directories; app marketplaces
- Press and news: news coverage; trade publications; podcasts with transcripts; guest articles; expert quotes in others' articles
- Video and audio: YouTube videos with full descriptions; chapters; transcripts; podcast show notes
- Partner pages: integration pages on partner sites; marketplace listings; co-written case studies; customer logo pages with a sentence about us
- Social: LinkedIn posts and articles; X posts; public threads that restate our brand sentence
- Consistency: same brand sentence; same category words; same facts on every outside source; fix old or wrong listings

### 1.5 Measurement

- Prompt panel: fixed list of prompts; run on a schedule; same wording each time; record date, engine, model
- Scores: named or not; position in answer; cited or not; which of our pages was cited; sentiment; facts right or wrong; competitor share
- Traffic: referral visits per engine; landing pages; conversions from AI referrals; bot hits in server logs
- Actions from results: wrong fact → fix source page and outside listings; not named → build page or earn mention; named but not cited → add answer block and evidence
- Reporting: weekly snapshot; monthly trend; wins list; losses list; next actions

## 2. ChatGPT

### 2.1 Internal

- Technical: allow OAI-SearchBot (search results); decide on GPTBot (training); allow ChatGPT-User (user-requested fetches); verify bot IP ranges; Bing Webmaster Tools set up; submit sitemap to Bing; IndexNow; check pages are in Bing's index
- Content: pages for "best X for Y" prompts; clear price page; product feed for shopping results where relevant; FAQ in question form; fresh dates
- Copy: short direct answers; brand sentence; plain product names; specs in tables

### 2.2 External

- Sources: sites Bing ranks well for our prompts; Reddit threads; review sites; news publishers with OpenAI deals; Wikipedia
- Tasks: test prompts with search on and off; record cited links; earn a place on the cited pages; ChatGPT shopping and merchant listings where relevant; custom GPT or app listing if it fits

### 2.3 Measurement

- Referral visits from chatgpt.com; utm_source=chatgpt.com in links; prompt panel results; logged-out vs logged-in differences; memory off for clean tests

## 3. Claude

### 3.1 Internal

- Technical: allow ClaudeBot (training); allow Claude-SearchBot (search); allow Claude-User (user fetches); check robots.txt honours each; check pages appear in Brave Search (Claude's web search has drawn on it); llms.txt
- Content: long, well-structured pages; clear sourcing; definitions; balanced comparisons; method notes
- Copy: precise claims; no hype; state limits honestly

### 3.2 External

- Sources: Brave Search index; high-trust publishers; documentation sites; GitHub for technical products
- Tasks: submit site to Brave; test prompts with web search on; record citations; connector or MCP listing if the product fits

### 3.3 Measurement

- Referral visits from claude.ai; prompt panel; citation list per prompt

## 4. Perplexity

### 4.1 Internal

- Technical: allow PerplexityBot (index); allow Perplexity-User (user fetches); fast pages; clean HTML; dates visible
- Content: fresh pages; statistics pages; step-by-step guides; comparison tables; each claim next to its source
- Copy: fact-dense sentences; numbered points; one claim per sentence

### 4.2 External

- Sources: Reddit; YouTube; review sites; news; niche blogs; academic sources
- Tasks: check which sources show for each prompt; earn mentions on them; Perplexity Pages or publisher programme if relevant; answer related Reddit threads

### 4.3 Measurement

- Referral visits from perplexity.ai; numbered citation position; follow-up question list as new topics

## 5. Gemini and Google AI (AI Overviews, AI Mode)

### 5.1 Internal

- Technical: Googlebot access; Google-Extended decision (Gemini training); indexed in Google; Core Web Vitals; structured data valid; snippet controls not blocking (nosnippet, max-snippet); Search Console clean
- Content: rank in the top results first; answer the query in the first paragraph; cover sub-questions (query fan-out); helpful-content basics; real experience shown; author pages
- Copy: clear headings; short answer then detail; definitions; lists and tables

### 5.2 External

- Sources: Google Business Profile; YouTube; Reddit; Quora; news; review sites; Merchant Center feed
- Tasks: complete Business Profile; gather Google reviews; YouTube videos for key prompts; Merchant Center for products; Knowledge Panel claim

### 5.3 Measurement

- Search Console impressions and clicks; which queries trigger an AI Overview; whether we are a linked source; AI Mode checks by hand

## 6. Meta AI (Muse)

### 6.1 Internal

- Technical: allow Meta's crawlers (meta-externalagent, meta-externalfetcher); Open Graph tags complete; page indexed in Bing and Google (used for web results)
- Content: short, clear answers; local and consumer questions; product facts
- Copy: friendly plain language; brand sentence

### 6.2 External

- Sources: public Facebook pages; public Instagram profiles and posts; Threads; web search partners
- Tasks: complete Facebook page (about, hours, services, prices); complete Instagram bio; public posts that state what we do; reviews and recommendations on Facebook; WhatsApp Business profile; consistent name and category

### 6.3 Measurement

- Prompt panel inside Meta AI (app, Instagram, WhatsApp, Messenger); whether our page or profile is linked

## 7. Grok

### 7.1 Internal

- Technical: site open to xAI's crawler; pages indexed in general web search; fast pages
- Content: timely pages on news in our field; clear positions; data points
- Copy: direct, short, quotable lines

### 7.2 External

- Sources: X posts in real time; X profiles; web results
- Tasks: complete X profile; pin a post with the brand sentence; post facts and data on X; threads answering key prompts; replies from customers and experts; get mentioned by accounts in our field; X Articles where available

### 7.3 Measurement

- Prompt panel in Grok; which X posts are cited; mentions on X

## 8. Microsoft Copilot

### 8.1 Internal

- Technical: Bingbot access; Bing Webmaster Tools; sitemap; IndexNow; structured data
- Content: same as Bing SEO; answers for work and business prompts
- Copy: clear, formal, fact-first

### 8.2 External

- Sources: Bing index; LinkedIn; Microsoft Start publishers; review sites
- Tasks: Bing Places listing; LinkedIn company page complete; LinkedIn articles; Microsoft marketplace listing if relevant

### 8.3 Measurement

- Bing Webmaster Tools AI performance data where offered; referral visits from copilot.microsoft.com and bing.com/chat

## 9. Other engines

- Voice and device assistants: Siri and Apple Intelligence (Applebot, Applebot-Extended, Apple Business Connect); Alexa (Amazon listings, Yelp data); Google Assistant
- Shopping assistants: Amazon Rufus (listing content, Q&A, reviews); Shopify-powered AI shopping (product feed, clean catalogue data); Google Shopping AI
- Other chat engines: DeepSeek; Mistral Le Chat; You.com; Brave Leo and Brave Search answers; DuckDuckGo AI answers; Kagi
- Regional engines: Baidu Ernie; Yandex; Naver (only if we sell there)
- Work tools: Slack AI, Notion AI and similar read public web less; focus on docs and integrations pages
- Developer tools: coding assistants read docs; keep docs public, current, with examples; llms.txt for docs; OpenAPI spec public
- Agents that act: checkout and booking that work without a human; clear forms; public pricing; API or feed for availability; agent-readable policies (returns, shipping)

## 10. AEO micro-task drill example

Topic branch, taken all the way down, as a pattern for every other branch.

- Topic selection
  - Competitor trends: pages they published in the last 90 days; which of those are cited by AI; which earn links; which rank
  - Missing articles: prompts where no source answers well; prompts where the answer is out of date; prompts where only forums answer
  - Our edge: topics where we have data; topics where we have customer stories; topics tied to a feature only we have
- For one chosen topic
  - Prompt set: 10 ways a buyer asks it; 5 follow-ups
  - Current answers: what each engine says today; sources cited; facts wrong or missing
  - Page plan: page type; H1; 6 to 10 question headings; answer block per heading; table; FAQ; schema types
  - Hooks that do well: number in the title; "for [audience]"; year when true; "vs"; "cost"; "how long"; "is it worth it"
  - Exact phrases: the buyer's own words from calls and reviews; the category name engines already use; attribute words we want attached
  - Proof: one original number; one named customer; one outside source
  - Outside support: 3 sites to earn a mention on; 2 forum threads to answer; 1 video
  - Check: re-run prompt set after 2, 4 and 8 weeks; record change
