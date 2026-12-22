# SEO: Google, Bing and other search engines

## 1. Technical SEO

### 1.1 Crawling

- robots.txt: file exists; correct host; no accidental disallow; sitemap line; rules per bot; staging blocked; test with URL inspection
- Crawl budget: faceted URLs; URL parameters; infinite calendars; session IDs; duplicate paths; thin tag pages; soft 404s
- Status codes: 200 for live pages; 301 for moved; 404 or 410 for gone; no 302 for permanent moves; no redirect chains; no redirect loops; 5xx monitoring
- Server logs: Googlebot hits per day; most crawled pages; never crawled pages; wasted crawl; crawl spikes after deploys
- Internal link depth: key pages within 3 clicks; orphan pages; pagination links; footer links; HTML sitemap

### 1.2 Indexing

- Index rules: meta robots; X-Robots-Tag; noindex on thin pages; noindex on internal search; noindex on thank-you pages
- Canonicals: self-canonical on each page; cross-domain canonicals; parameter canonicals; canonical matches sitemap; canonical is indexable
- Duplicates: http vs https; www vs non-www; trailing slash; upper vs lower case; printer pages; near-duplicate location pages
- Sitemaps: XML sitemap index; under 50,000 URLs per file; only canonical 200 pages; true lastmod; image and video sitemaps; submit in Search Console and Bing
- Search Console index report: crawled not indexed; discovered not indexed; duplicate without canonical; blocked by robots; page with redirect; fix and validate
- International: hreflang pairs; x-default; language in URL; local domains or folders; currency and units

### 1.3 Rendering and speed

- Rendering: server-side or static HTML; hydration errors; content visible without JS; lazy-loaded content reachable; links are real `<a href>`
- Core Web Vitals: LCP; INP; CLS; field data vs lab data; per template; mobile first
- Speed work: image formats (WebP, AVIF); image sizes; lazy load below the fold; preload hero image; font loading; unused JS; unused CSS; third-party scripts; caching headers; CDN; compression; server response time
- Mobile: viewport tag; tap target size; font size; no horizontal scroll; pop-ups that block content; same content as desktop
- Security: HTTPS everywhere; valid certificate; mixed content; HSTS; no malware flags

### 1.4 Site structure

- URL design: short; lower case; hyphens; keyword in slug; no dates unless news; stable over time
- Navigation: main menu items; drop-downs crawlable; breadcrumbs; footer; related links
- Page hierarchy: home → category → sub-category → page; hub pages; topic clusters; tag and category rules
- Pagination: crawlable page links; canonical per page; load-more with real links
- Migrations: URL map; 301 list; keep titles and content; update internal links; update sitemap; watch rankings for 8 weeks

### 1.5 Structured data

- Types: Organization; WebSite; LocalBusiness; Product; Offer; Review; AggregateRating; Article; BlogPosting; FAQPage (no Google rich result since May 2026); BreadcrumbList; VideoObject; Event; JobPosting; Recipe; SoftwareApplication; Person
- Quality: required fields; recommended fields; matches visible content; no fake reviews; validate in Rich Results Test; watch Search Console enhancement reports

## 2. On-page SEO

### 2.1 Tags

- Title tag: main keyword near the front; under about 60 characters; unique per page; brand at the end; number or year when true; matches intent; no stuffing; test variants
- Meta description: under about 155 characters; states the benefit; includes keyword; call to action; unique; matches page
- Headings: one H1; H1 differs slightly from title; H2s cover sub-topics; H3s for steps; question headings; no skipped levels
- URL slug: keyword; 3 to 5 words; no stop words needed
- Image tags: descriptive file name; alt text; width and height; caption; compressed
- Open Graph and social tags: og:title; og:description; og:image at right size; twitter:card
- Other: lang attribute; canonical; robots; viewport; favicon

### 2.2 Content on the page

- Search intent: informational; commercial; transactional; navigational; local; match the page type that ranks
- First 100 words: answer the query; include keyword; say who it is for
- Coverage: sub-topics from top 10 results; People Also Ask questions; related searches; missing angles; depth vs competitors
- Readability: short paragraphs; short sentences; lists; tables; images every few screens; summary at top; table of contents
- Experience and trust: author name; author bio; credentials; first-hand detail; original photos; sources linked; date updated; contact info; about page; policies
- Keyword use: main keyword in title, H1, first paragraph, one H2, slug; related terms through the text; synonyms; no stuffing
- Internal links in: 3 or more from related pages; from hub page; from high-authority pages
- Internal links out: to pillar; to next step; to product or service page; descriptive anchors
- External links: to primary sources; open in same tab; no links to low-quality sites
- Calls to action: one main CTA; above the fold; repeated at end; matches intent stage
- Media: original images; diagrams; video embed; transcript; downloadable asset

### 2.3 Page types

- Home page: brand query; main category keyword; clear offer; links to key hubs
- Product or service pages: one per offer; specs; price; FAQs; reviews; comparison; schema
- Category pages: intro copy; filters that do not create duplicates; links to sub-categories; FAQs
- Location pages: one per city or area; unique copy; local proof; map; hours; local reviews
- Blog posts: one main query each; cluster link; fresh date
- Comparison pages: "X vs Y"; table; verdict; who each is for
- Alternatives pages: "alternatives to X"; list; criteria; fair notes
- Glossary: one term per page; short definition; example; links
- Tools and calculators: useful output; indexable copy; embed code for links
- Case studies: result in title; numbers; quote; industry and size
- Statistics pages: sourced numbers; updated yearly; easy to cite

## 3. Topics and keywords

### 3.1 Research

- Seed list: products; services; problems; audiences; competitors; locations
- Sources: Search Console queries; Google autocomplete; People Also Ask; related searches; keyword tools; competitor ranking pages; competitor sitemaps; Reddit and forums; YouTube suggestions; Amazon suggestions; sales calls; support tickets; site search
- Competitor trends: new pages last 90 days; pages gaining traffic; pages gaining links; topics all competitors cover; topics only one covers
- Missing articles: keywords competitors rank for and we do not; questions with weak results; outdated top results; forum-only results
- Data per keyword: volume; trend; difficulty; cost per click; intent; SERP features; current rank; business value

### 3.2 Organising

- Group by intent; group by topic; one main keyword per page; map keyword to URL; flag cannibalisation; flag gaps
- Clusters: pillar topic; supporting topics; link plan; publishing order
- Priority score: business value × chance to rank × volume; quick wins (rank 5 to 20); long-term bets
- Funnel stage: problem aware; solution aware; product aware; ready to buy

### 3.3 Per-topic brief

- Target query and variants; intent; reader; angle; title options; H2 outline; questions to answer; facts and sources needed; internal links; CTA; schema; word range; images needed
- Hooks and language: title patterns that rank for this query; words in top titles; buyer phrases from reviews; phrases to avoid
- Exact phrases: main keyword; 5 to 10 related terms; question phrases; local modifiers; year

### 3.4 Calendar

- Posts per week; who writes; who checks; publish day; refresh dates; seasonal topics 8 weeks ahead

## 4. Off-page SEO

### 4.1 Links

- Audit: referring domains; anchor text mix; lost links; broken inbound links; toxic links (disavow only when needed); competitor link gap
- Earned links: original research; statistics pages; free tools; templates; infographics; expert quotes; newsworthy data
- Outreach: resource page links; broken-link replacement; unlinked brand mentions; guest posts on real sites; podcast guesting; partner and supplier pages; customer case studies on their sites; testimonials given to vendors
- Directories: general business directories; industry directories; local chambers; app marketplaces; review sites
- Digital PR: journalist requests; data stories; reactive comment on news; local press; trade press
- Rules: no paid links without rel=sponsored; no link schemes; no private blog networks; relevant sites only

### 4.2 Brand signals

- Branded search volume; brand mentions; reviews count and rating; social profiles complete; Knowledge Panel; consistent name, address, phone

## 5. Local SEO (short; full detail in 07)

- Google Business Profile; Bing Places; Apple Business Connect; citations; local pages; reviews; local links; local schema; map pack rank tracking

## 6. Other search surfaces

- Bing: Webmaster Tools; IndexNow; Bing Places
- YouTube search: title; description; chapters; tags; thumbnail; watch time; captions
- Image search: file names; alt text; image sitemap; original images
- News and Discover: news sitemap; large images; clear authorship; timely topics
- App stores: app title; subtitle; keywords; screenshots; ratings
- Marketplaces: Amazon listing SEO; Etsy; Shopify app store; Webflow marketplace
- Social search: TikTok; Instagram; Pinterest; LinkedIn keywords in profiles and captions

## 7. Measurement

- Search Console: clicks; impressions; CTR; position; by page; by query; by country; by device; new vs lost queries
- Rank tracking: target keywords; competitors; local grid; SERP features held
- Analytics: organic sessions; engaged sessions; conversions; revenue; landing pages; assisted conversions
- Health: index coverage; Core Web Vitals; crawl errors; manual actions; security issues
- Content performance: pages gaining; pages decaying; pages with impressions but low CTR; pages at rank 5 to 20
- Actions: low CTR → rewrite title and description; decay → refresh; rank 5 to 20 → add depth and links; no impressions → check index and intent
- Reporting: weekly check; monthly report; quarterly audit
