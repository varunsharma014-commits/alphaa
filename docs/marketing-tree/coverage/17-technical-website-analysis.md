# Guide 17: Technical analysis of a website
Researched 2026-12-21. A run-it-yourself audit manual: each check with how to test it, pass/warn/fail, fix, owner of the fix, and whether software can do it. The plain lists of technical SEO items are not repeated here (see docs/marketing-tree/02-seo.md section 1, coverage/02-seo.md section 1, coverage/01-aeo.md section 1.1, coverage/08 sections 1 and 2).

**How to read it.** Labels: [P] platform-stated, [S] study with named sample, [T] practitioner or vendor claim, [J] our judgment. Numbers in brackets like [P3] point to the Sources list. Every threshold without a [P] or [S] label is our judgment [J].

**Who column:** Owner = business owner, can do it in a dashboard. Web = whoever edits the site (freelancer, agency, staff). Dev = developer. IT = whoever manages domain, email, hosting.
**Code column:** Yes = software can test it fully. Part = software flags it, a person confirms. No = needs a person or private account access.

## 1. The short version

- [J] Check in this order: can bots get in, can the page be indexed, is the text in the first HTML, can a person buy or call. Speed and schema come after.
- [P1][P2][P3] AI companies run separate bots for search, training and user-requested fetches. Blocking the search bot can remove you from their answers. Blocking only the training bot does not.
- [P19][P20] Cloudflare now has separate Search, Agent and Training switches. A full "Block" on Training also stops Googlebot, Bingbot and Applebot. Check this first on any Cloudflare site.
- [P6] Googlebot reads only the first 2 MB (uncompressed) of an HTML file. Anything after that is not considered.
- [S28] In a December 2024 analysis, major AI crawlers did not run JavaScript. Put prices, services, address and answers in the server HTML.
- [P29] Core Web Vitals "good" is still LCP 2.5 s, INP 200 ms, CLS 0.1, at the 75th percentile. We found no official 2026 change.
- [T18] FAQ rich results stopped on May 7, 2026. FAQ markup no longer earns the expandable answers in Google.
- [P9] Google says AI Overviews and AI Mode need an indexed, snippet-eligible page. No special schema or llms.txt is required.
- [S40] Adding JSON-LD to 1,885 already-cited pages did not raise AI citations (vendor study, May 2026).
- [P8] Search Console has a "Search generative AI" include/exclude control. An owner can opt out of AI Overviews by mistake. Check it.
- [S41] 95.9% of the top 1 million home pages had detectable accessibility errors in 2026. Automated tools catch only part of the problem.
- [J] Many audit "errors" are noise: two H1s, some 404s, short word count, duplicate URLs with correct canonicals.
- [J] Score by business harm, not by issue count. One blocked bot outweighs 500 missing alt texts.

## 2. Crawl and robots

### 2.1 AI and search crawlers (robots.txt tokens)

"Obeys" means what the operator itself says.

| Token | Operator and purpose | Obeys robots.txt | What blocking costs | Source |
|---|---|---|---|---|
| OAI-SearchBot | OpenAI: ChatGPT search index | Yes | Not shown in ChatGPT search answers (may still appear as a navigation link). About 24 h to apply | [P1] |
| GPTBot | OpenAI: model training | Yes | Content not used for training. No search cost stated | [P1] |
| ChatGPT-User | OpenAI: fetch when a user asks | May not apply | Cannot reliably be blocked this way. Not used for search eligibility | [P1] |
| OAI-AdsBot | OpenAI: checks ad landing pages | Not stated here | Risk to ChatGPT ad review [J] | [P1] |
| Claude-SearchBot | Anthropic: search quality index | Yes | May reduce visibility in Claude search | [P2] |
| Claude-User | Anthropic: user-requested fetch | Yes | Claude cannot read the page for that user; may reduce visibility | [P2] |
| ClaudeBot | Anthropic: training | Yes, also Crawl-delay | Training only | [P2] |
| PerplexityBot | Perplexity: search index, not training | Yes | Lost from Perplexity results | [P3] |
| Perplexity-User | Perplexity: user fetch | Generally ignores it | Block by firewall only | [P3] |
| Googlebot | Google Search, including AI Overviews and AI Mode | Yes | Lost from Google | [P4][P8] |
| Google-Extended | Token only, no own user agent. Gemini training and grounding | Yes (token) | Not a ranking signal; does not affect Search inclusion | [P4][P8] |
| GoogleOther | Google: other internal fetching | Yes | No stated Search effect | [P4] |
| Bingbot | Bing and Copilot | Yes | Lost from Bing and likely Copilot [J] | [P26] |
| Applebot | Siri, Spotlight, Safari. May also train | Yes; follows Googlebot rules if not named; ignores Crawl-delay | Lost from Apple search features | [P21] |
| Applebot-Extended | Token only. Opts out of Apple training | Yes (token) | No search cost | [P21] |
| meta-webindexer | Meta: AI search quality and citations | Yes [J] | Fewer Meta AI citations | [P22] |
| meta-externalagent | Meta: training or product indexing | Yes [J] | Possible loss of Meta product indexing | [P22] |
| meta-externalads | Meta: ads-related crawling | Yes [J] | Risk to ad features [J] | [P22] |
| meta-externalfetcher | Meta: user-requested, including agents | May bypass | Cannot reliably be blocked | [P22] |
| facebookexternalhit | Meta: link previews | May bypass for security | Broken link previews. Put Open Graph tags in the first 1 MB | [P22] |
| Amzn-SearchBot | Amazon: search (for example Alexa). No generative training | Yes | Lost from Amazon search answers | [P23] |
| Amzn-User | Amazon: live user fetch | May not follow | Cannot reliably be blocked | [P23] |
| Amazonbot | Amazon: products, may train | Yes, no Crawl-delay | Training and product use | [P23] |
| CCBot | Common Crawl: open web dataset many models use | Yes, also Crawl-delay | Out of future Common Crawl sets | [P24] |

Changes coming:
- [P4] Google plans to support a `user-agent: __usage_ai-training` rule in early 2027.
- [P25][P26] Bing is replacing NOCACHE/NOARCHIVE with "AI Training" and "AI Grounding" preferences for crawling from February 1, 2027. Sites using the old tags on December 15, 2026 have until March 1, 2027. Today NOARCHIVE keeps content out of Copilot grounding. (Read as search result summaries. Confirm on the page before acting.)

A sensible default for a small business that wants to be found [J]:

```
User-agent: *
Allow: /
Disallow: /cart
Disallow: /checkout
Disallow: /account

# Optional: opt out of training, keep search. Remove if you want training use.
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: CCBot
User-agent: Google-Extended
User-agent: Applebot-Extended
Disallow: /

Sitemap: https://example.com/sitemap.xml
```

Warning [P8]: Google-Extended also covers grounding in Gemini apps. If you want Gemini to quote live pages, do not block it.
Warning [P11]: a bot follows only its most specific group. Groups are not merged with `*`. So a bot with its own group ignores your `*` rules unless you repeat them.

### 2.2 robots.txt checks

Method rules [P11]: 500 KiB read limit; cached about 24 h; 4xx (not 429) means no restrictions; 5xx or 429 stops crawling for 12 h, then Google uses the last good copy for up to 30 days.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| File answers | `curl -sS -o /dev/null -w "%{http_code} %{content_type}\n" https://example.com/robots.txt` | 200 text/plain, or 404 | Returns HTML with 200 | 5xx or 429 | Serve a real text file | Web/Dev | Yes |
| Whole site blocked | Read the file for `Disallow: /` under `*`, Googlebot, Bingbot | None | Under a minor bot | Under `*` or a search bot | Remove. Often left over from a staging site | Web | Yes |
| AI search bots allowed | Test each search token in 2.1 against `/` | All allowed | One blocked on purpose and owner knows | Blocked and owner does not know | Edit the group | Web | Yes |
| CSS and JS crawlable | Search Console URL Inspection, "Page resources" | Nothing important blocked | Minor scripts blocked | Layout or content scripts blocked | Remove the Disallow. Apple also renders [P21] | Web | Part |
| Sitemap line | `curl -s https://example.com/robots.txt \| grep -i sitemap` | Present, full URL | Missing but submitted in GSC | Points to a dead URL | Add the line [P13] | Web | Yes |
| Size | `curl -s https://example.com/robots.txt \| wc -c` | Under 100 KB | 100 to 500 KB | Over 500 KiB | Use wildcards, cut rules | Dev | Yes |

### 2.3 CDN and firewall blocking

A clean robots.txt is not enough. A CDN or security plugin can return 403 or a challenge page to bots.

**Cloudflare now** [P19][P20]:
- Since July 1, 2026, all plans have Search, Agent and Training controls: allow, block, or block only on pages with ads.
- From September 2026, old "Block AI Bots" users were moved: Search allowed, Training set to "Disallow AI Training" (a robots.txt signal), Agent blocked on ad pages. Users who had it off stayed allowed.
- New sites choose a preset. The non-ad preset allows all three.
- "Block" (not "Disallow") on Training blocks mixed-use crawlers outright, including Googlebot and Applebot (and Bingbot). This can remove a site from search.
- Older advice that "Cloudflare blocks all AI bots by default" is not a safe assumption now. Check the zone's Security settings.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Same answer to bot user agents | Commands in section 14, block 2 | Same status and similar size as browser | Smaller body or extra headers | 403, 429, 503 or challenge page | Review CDN, WAF, security plugin | Web/IT | Part |
| Cloudflare AI controls | Dashboard, per domain, Security settings | Search allowed | Agent blocked | Training set to "Block", or Search blocked | Change the control | Owner/IT | No |
| Real bot requests in logs | Search firewall events for the bot names | Real bots get 200 | Some challenges | Verified bots blocked | Add allow rule with user agent AND published IPs [P3] | IT | Part |
| Rate limiting | Firewall events, 429 counts | None for search bots | Occasional | Repeated | Raise limits for verified bots | IT | No |

**Honest limit [J]:** a curl test with a bot user agent is a hint, not proof. Your computer is not on the bot's IP list. A firewall may block your fake bot and still allow the real one, or the reverse. Proof is in server or firewall logs.

**Allow rules** [P3]: match the user agent and that bot's published IP list together, and place the rule above block rules. Cloudflare's free Bot Fight Mode cannot be skipped by custom rules.

**Verify a real bot** [P7][P21][P24]:
- Google: `host <ip>`; name must end googlebot.com, google.com or googleusercontent.com; then `host <that name>` must return the same IP. Or match the published JSON ranges (developers.google.com/static/crawling/ipranges/).
- Apple: reverse DNS ends applebot.apple.com, or match Apple's ranges.
- OpenAI, Perplexity, Anthropic, Amazon: match their published IP JSON files [P1][P2][P3][P23].
- Common Crawl: reverse DNS under crawl.commoncrawl.org, or its ccbot.json.
- Anthropic says IP blocking is not a reliable opt-out; use robots.txt [P2].

## 3. Indexing and canonicals

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| noindex on money pages | `curl -sI URL \| grep -i x-robots-tag` and `curl -s URL \| grep -io '<meta[^>]*robots[^>]*>'` | None | noindex on thin utility pages | On home, service, product or location page | Remove tag or header | Web | Yes |
| Snippet allowed | Look for nosnippet, max-snippet:0, data-nosnippet | None | On a small block | Page-wide. Blocks AI answers use [P9][P21] | Remove | Web | Yes |
| Gen AI control | Search Console, "Search generative AI" setting [P8] | Included | n/a | Excluded and owner did not mean it | Change it | Owner | No |
| Actually indexed | GSC URL Inspection; GSC Pages report | All money pages indexed | "Crawled, not indexed" on minor pages | A money page not indexed | Improve content and internal links, then request indexing | Web | Part |
| Canonical present and self | View source for `rel="canonical"` | One, absolute, self on unique pages | Missing | Points to another page, to 404, or to staging; two tags | Fix template | Dev | Yes |
| Google agrees | URL Inspection: "Google-selected canonical" | Same as yours | Different but sensible | Google picked a wrong page | Make signals agree: redirects, links, sitemap | Web | No |
| One host version | `curl -sIL http://example.com` and the www version | All end at one https URL in 1 hop | 2 hops | Two versions both answer 200 | 301 to one | Web/IT | Yes |
| Staging not indexed | Search `site:staging.example.com` | Nothing | Login page only | Indexed copy | Password it. robots.txt alone does not remove it [J] | Dev | Part |
| Tracking and filter URLs | Crawl with parameters | Canonical to clean URL | Some without | Thousands of indexable variants | Canonical, or noindex, or stop linking them | Dev | Yes |

[P14] Duplicate URLs are not a penalty. They waste crawling and split signals. Treat them as warnings, not emergencies.

## 4. Status codes and redirects

Facts [P12]: Google follows up to 10 redirect hops. 301 and 308 are strong signals for the new URL; 302 and 307 are weak. 4xx (except 429) means gone; pages drop out over time. 429 is treated like a server error. 5xx slows crawling, and persistent errors drop pages.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Money pages | `curl -s -o /dev/null -w "%{http_code}\n" URL` | 200 | 302 to the right place | 4xx or 5xx | Restore or 301 | Web | Yes |
| Redirect hops | `curl -sIL -o /dev/null -w "%{num_redirects} %{url_effective}\n" URL` | 0 to 1 | 2 to 3 | 4+, loop, or ends 404 | Point straight at the final URL | Web | Yes |
| Permanent moves | Check code on old URLs | 301/308 | 302 kept for months | 200 copy of old page | Change code | Web | Yes |
| Soft 404 | Request `/this-page-does-not-exist-123` | Real 404 or 410 | Redirects all to home | 200 "not found" page | Return 404 | Dev | Yes |
| Internal links to redirects | Crawl | None | Under 5% of links [J] | Menu or footer links redirect | Update links | Web | Yes |
| Broken internal links | Crawl | None | A few old posts | On menu, buttons, money pages | Fix or remove | Web | Yes |
| Server errors | GSC Crawl Stats; logs | Near zero | Under 1% [J] | Over 1% or repeating | Fix hosting or code | Dev/IT | Part |
| Old URLs with backlinks | GSC Links report, test each | All 200 or 301 | Some 404 low value | Valuable ones 404 | 301 to closest page | Web | Part |
| After a move | Old URL list vs new | Each maps 1:1 | Some to category | All to home page | Build a map. Use GSC Change of Address for all subdomain variants [P10] | Web | Part |

## 5. Sitemaps and IndexNow

Facts [P13]: limit 50 MB uncompressed or 50,000 URLs per file. Google ignores `priority` and `changefreq`. It uses `lastmod` only if consistently accurate. A time needs a timezone. Submitting is a hint. Google's November 27, 2026 docs update says nested sitemap index files are not supported [P10].

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Exists and parses | `curl -s https://example.com/sitemap.xml \| head -20`; GSC Sitemaps | 200, valid XML | Only at an odd path | Missing on a 50+ page site, or HTML | Turn on CMS sitemap | Web | Yes |
| Only good URLs | Fetch every URL | All 200, indexable, canonical | Under 2% bad [J] | Many redirects, 404, noindex | Filter the generator | Dev | Yes |
| Complete | Compare with crawl | All money pages listed | Some posts missing | Money pages missing | Fix generator | Web | Yes |
| lastmod honest | Compare with real edit dates | Changes only on real edits | Missing | Every page "today" | Use content update date | Dev | Part |
| Submitted | GSC and Bing Webmaster Tools | Both, "Success" | One | Neither, or errors | Submit | Owner | Part |
| IndexNow | Key file opens at `/{key}.txt`; publish a page and watch the response | 200 or 202 | Not set up | 403 (bad key) or 422 (wrong host) | CMS plugin or POST | Web | Yes |

IndexNow facts [P27]: up to 10,000 URLs per POST; key is 8 to 128 characters; participating engines share URLs; 200 does not mean indexed. Google is not covered [J: not in the participant list we know; confirm].

## 6. Rendering: raw HTML vs rendered HTML

Evidence:
- [S28] Vercel and MERJ, published December 17, 2024, mainly nextjs.org and Vercel network traffic: OpenAI's bots, ClaudeBot, PerplexityBot, Meta-ExternalAgent and Bytespider did not run JavaScript. They sometimes downloaded JS files but did not execute them. Googlebot (and Gemini through it) and Applebot do render. CCBot does not.
- This is 2 years old. We found no vendor statement either way. Treat "AI crawlers may not run JavaScript" as the safe rule [J].
- [P9] Google processes JavaScript content if it is not blocked.
- [S28] The same study saw about 34% of ChatGPT and Claude fetches hit 404s, against 8% for Googlebot. Keep old URLs redirected.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Key facts in raw HTML | `curl -s URL \| grep -i "[phrase from the page]"` for name, price, city, phone, main answer | All found | Some only after JS | Main content absent | Server render or prerender | Dev | Yes |
| Word ratio | Text words in raw HTML / words in rendered DOM (`document.body.innerText`) | Over 90% [J] | 60 to 90% | Under 60% | Same | Dev | Yes |
| Links in raw HTML | Count `<a href` in raw vs `document.links.length` | Nav and money links present | Some missing | Menu built only by JS | Real `<a href>` links | Dev | Yes |
| JS off test | DevTools, Command menu, "Disable JavaScript", reload | Page reads and contacts work | Extras missing | Blank or spinner | SSR | Dev | Part |
| Googlebot view | URL Inspection, "View crawled page" | Matches what users see | Minor gaps | Missing sections | Unblock resources, fix errors | Dev | No |
| Tabs and accordions | grep raw HTML for hidden text | Present in HTML | Loaded on click | Never in HTML | Render all, hide with CSS | Dev | Yes |
| Lazy content | Is content loaded only on scroll | Text never lazy | Reviews lazy | Product text lazy | Render on server | Dev | Part |

## 7. Page weight and HTML size

Documented limits:
- [P6] Googlebot for Search: first **2 MB** of an HTML (or supported) file, **64 MB** for PDF, measured uncompressed. Content past the cut is not considered. Each CSS and JS file is fetched separately under the same limit.
- [P5] Google's crawlers in general default to **15 MB**, and each product can set a smaller limit. So "Google reads 15 MB" is out of date for Googlebot Search.
- [P22] facebookexternalhit: put Open Graph tags in the first 1 MB.
- OpenAI, Anthropic, Perplexity: we found no published size limit. Do not assume one.
- [P33] 2025 medians (mobile home page): about 2.6 MB total; HTML 22 KB, CSS 77 KB, fonts 122 KB, JS 632 KB, images 911 KB. The chapter has some internal inconsistencies, so treat as rough.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| HTML size, uncompressed | `curl -s --compressed URL \| wc -c` | Under 200 KB [J] | 200 KB to 1.5 MB | Over 1.5 MB (near the 2 MB cut) | Remove inline data, base64 images, huge menus, inline SVG | Dev | Yes |
| Where main content starts | `curl -s --compressed URL \| grep -abo "<h1" \| head -1` | H1 within first 100 KB [J] | 100 KB to 1 MB | Over 1 MB, or main text past 2 MB | Move scripts and styles to files; content higher | Dev | Yes |
| Inline base64 | `curl -s URL \| grep -o "data:image/[^\"']*" \| wc -c` | Under 20 KB | 20 to 200 KB | Over 200 KB | Use image files | Dev | Yes |
| Total weight | DevTools Network, "Disable cache", reload, read "transferred" | Within budget (8.1) | Up to 2x | Over 2x | See sections 9 and 10 | Web/Dev | Yes |

## 8. Core Web Vitals and speed

### 8.1 Thresholds and budgets

[P29] Good: **LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1**, at the 75th percentile, mobile and desktop judged separately. Stable metrics change at most yearly and none has been announced. A blog claim that LCP was tightened to 2.0 s in March 2026 is not supported by web.dev.

| Metric | Good | Needs work | Poor |
|---|---|---|---|
| LCP | ≤ 2.5 s | 2.5 to 4.0 s | > 4.0 s |
| INP | ≤ 200 ms | 200 to 500 ms | > 500 ms |
| CLS | ≤ 0.1 | 0.1 to 0.25 | > 0.25 |

**Speed budget, compressed transfer, mobile, first load [J]** (starting targets, not platform rules; most are below the 2025 median):

| Page type | Total | HTML | CSS | JS | Images | Fonts | Third-party requests |
|---|---|---|---|---|---|---|---|
| Ad landing page | 800 KB | 50 | 50 | 200 | 350 | 80 | ≤ 10 |
| Home | 1,500 KB | 60 | 70 | 350 | 800 | 100 | ≤ 20 |
| Service or location | 1,200 KB | 60 | 70 | 300 | 600 | 100 | ≤ 15 |
| Product | 1,800 KB | 80 | 80 | 450 | 900 | 100 | ≤ 25 |
| Blog article | 1,200 KB | 80 | 60 | 250 | 600 | 100 | ≤ 15 |

### 8.2 Lab vs field

- **Field** (real users): CrUX data in PageSpeed Insights and GSC, or your own real-user monitoring. This is what counts.
- **Lab** (Lighthouse): one simulated load. Good for finding causes. It cannot measure INP from real use.
- [J] Small sites often have no field data. Then use lab results and label them "test, not real visitors".
- [J] Do not chase a Lighthouse score of 100. Run 3 times and take the middle.

### 8.3 LCP sub-parts

[P30] A well-tuned LCP spends about 40% on server response (TTFB), under 10% waiting to start the image, about 40% downloading it, and under 10% waiting to show it. web.dev says these are guides, not rules. Applied to a 2.5 s budget [J]:

| Sub-part | Target [J] | Common causes | Fix |
|---|---|---|---|
| TTFB | ≤ 800 ms (up to about 1.0 s still fits a 2.5 s LCP) | No cache, slow database, redirects, far server | Page cache at CDN, fix redirects, faster hosting |
| Resource load delay | < 250 ms | Image found late (CSS background, JS slider), lazy-loaded hero | Plain `<img>` in HTML, `fetchpriority="high"`, preload, never lazy-load the LCP image |
| Resource load duration | ~ 1.0 s | Large image, wrong format, no CDN | Resize to screen, WebP or AVIF, CDN, compress |
| Element render delay | < 250 ms | Render-blocking CSS and JS, hidden-until-JS, fonts | Inline critical CSS, defer JS, server render, `font-display: swap` or `optional` |

How to find the LCP element and parts: PageSpeed Insights "LCP breakdown", or DevTools Performance panel.

### 8.4 INP

[P31] INP = input delay + processing time + presentation delay.

| Cause | How to spot | Fix | Who |
|---|---|---|---|
| Long tasks at load (scripts) | DevTools Performance, red-cornered tasks | Cut, defer, split JS | Dev |
| Heavy click handlers | Record the click | Update screen first, yield, then do the rest | Dev |
| Layout thrashing | "Forced reflow" warnings | Do not read layout after writing styles | Dev |
| Very large DOM | `document.querySelectorAll('*').length` (warn over 1,500, fail over 3,000 [J]) | Simplify, `content-visibility` | Dev |
| Third-party widgets | Block the script in DevTools and retest | Remove or load on click | Web |

Field diagnosis needs real-user monitoring; PageSpeed gives only a summary [P31].

### 8.5 CLS

[P32] Causes and fixes:

| Cause | Fix |
|---|---|
| Images, video, iframes, ads with no size | `width` and `height`, or `aspect-ratio` |
| Banners, cookie bars, promos inserted above content | Reserve space, or overlay, or place lower |
| Web font swap | Close fallback font, `size-adjust`, preload, `font-display: optional` |
| Animating top or left | Use `transform` |
| Lazy content with no space held | Placeholder with fixed height |

### 8.6 Speed checks

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Field CWV | PageSpeed Insights or GSC Core Web Vitals | All good | One "needs work" | Any poor | 8.3 to 8.5 | Dev | Yes |
| Lab LCP (mobile) | PageSpeed Insights | ≤ 2.5 s | ≤ 4 s | > 4 s | 8.3 | Dev | Yes |
| TTFB | `curl -s -o /dev/null -w "%{time_starttransfer}\n" URL` (3 runs) | < 0.8 s [J] | 0.8 to 1.8 s | > 1.8 s | Cache, hosting | Dev/IT | Yes |

Note: `time_total` is not TTFB. Some tools report the full download time as "first byte".

## 9. Images, fonts, third-party scripts

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Image size | DevTools Network, filter Img, sort by size | Hero ≤ 200 KB, others ≤ 100 KB [J] | Up to 500 KB | Over 500 KB | Resize, compress | Web | Yes |
| Dimensions match display | Console block in 14 | Within 2x of display width | 2 to 3x | Over 3x | `srcset`, resize | Web/Dev | Yes |
| Format | Content-Type in Network | WebP, AVIF, SVG | JPEG | Large PNG photos, GIF animation | Convert | Web | Yes |
| Lazy loading | View source | Below-fold lazy, hero eager | None lazy | Hero lazy | Edit attributes | Dev | Yes |
| Width and height | View source | All set | Some missing | Missing on large images | Add | Dev | Yes |
| Alt text | Crawl | Meaningful or empty for decoration | Some missing | Missing on product images and linked images | Write it | Web | Part |
| Font files | Network, filter Font | ≤ 2 families, ≤ 4 files, woff2 | 5 to 6 files | More, or > 300 KB | Subset, fewer weights, self-host | Dev | Yes |
| font-display | Search CSS | swap or optional | fallback | not set or block | Set it | Dev | Yes |
| Third-party list | Network, "3rd-party" view | Each has an owner and reason | Some unknown | Dead tools still loading | Remove | Owner/Web | Part |
| Script blocking | Lighthouse "render-blocking" | None third-party | 1 | Several in head | `defer`, `async`, load on click | Dev | Yes |
| Chat, maps, video embeds | Block and retest | Load on interaction | Load after page | Block first paint | Facade image then load | Web/Dev | Part |

## 10. Caching, CDN, compression, HTTP, TTFB

[P5] Google's crawlers accept gzip, deflate and br, use HTTP/1.1 by default and HTTP/2, and support ETag and Last-Modified.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Compression | `curl -sI -H "Accept-Encoding: br, gzip" URL \| grep -i content-encoding` | br or gzip | Only on HTML | None on text files | Turn on at server or CDN | IT | Yes |
| HTTP version | `curl -sI -o /dev/null -w "%{http_version}\n" URL` | 2 or 3 | 1.1 behind no CDN | n/a | Enable HTTP/2 | IT | Yes |
| Static file cache | `curl -sI` on a CSS, JS, image | `max-age` ≥ 1 year on hashed files | ≥ 7 days | No cache header | Set headers | Dev/IT | Yes |
| HTML revalidation | `curl -sI URL \| grep -iE "etag\|last-modified\|cache-control"` | ETag or Last-Modified | Neither | Private pages cached publicly | Configure | Dev | Yes |
| CDN hit | `curl -sI URL \| grep -iE "cf-cache-status\|x-cache\|age:"` | HIT on static | Mixed | MISS always | Cache rules | IT | Yes |
| Conditional request | Send `If-None-Match` with the ETag | 304 | 200 | n/a | Server setting | Dev | Yes |

## 11. Mobile

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Viewport tag | View source | `width=device-width, initial-scale=1` | Zoom limited | Missing, or zoom disabled | Fix tag | Web | Yes |
| No sideways scroll | 360 px wide in DevTools; console `document.documentElement.scrollWidth > innerWidth` | false | Minor on one page | true on money pages | Fix wide element | Dev | Yes |
| Text size | Inspect body text | ≥ 16 px | 12 to 15 | Under 12 | CSS | Web | Yes |
| Tap targets | Console block in 14 | ≥ 44 px main buttons [J] | 24 to 43 | Under 24 (WCAG 2.2 AA minimum) [P51] | Bigger buttons | Dev | Yes |
| Same content as desktop | Compare both | Same text and links | Minor | Content or schema missing on mobile | Match | Dev | Part |
| Pop-ups | Load on phone | None cover content on arrival | Small banner | Full-screen pop-up | Delay or shrink | Web | Part |
| Phone and map | Tap them | `tel:` link works | Text only | Image of a number | Make links | Web | Yes |

## 12. URL structure, architecture, internal links

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Readable URLs | Crawl list | Words, lowercase, hyphens | Long or dated | IDs and session strings | New pages only; do not rename ranking URLs without 301s | Web | Yes |
| Click depth | Crawl from home | Money pages ≤ 2 clicks | 3 | 4+ | Add links [J] | Web | Yes |
| Orphan pages | Sitemap URLs minus linked URLs | None | Old posts | Money pages | Link them | Web | Yes |
| Internal links to money pages | Count | ≥ 3 from related pages [J] | 1 to 2 (menu only) | 0 | Link from body text | Web | Yes |
| Anchor text | Crawl | Describes target | Some "click here" | Mostly generic | Rewrite | Web | Part |
| Crawlable links | View source | `<a href>` | Mixed | onclick only | Real links [P37] | Dev | Yes |
| Facets and filters | Change filters, watch URL | Only useful ones indexable | Many with canonical | Endless combinations indexable | Block or do not link | Dev | Part |
| Pagination | Page 2 | Own URL, self canonical, linked | Canonical to page 1 | Only infinite scroll | Add real page links | Dev | Yes |
| Search result pages | Look for `/search?` in index | Not indexed | A few | Thousands | noindex | Dev | Part |

## 13. Structured data

### 13.1 What still works and what was retired

| Markup | Status | Date | Source |
|---|---|---|---|
| Product, review snippet, breadcrumb, organization, local business, article, event, video, job posting, recipe | Still documented for rich results [J: check Google's search gallery before relying] | now | [P9][J] |
| FAQPage | No FAQ rich results for any site (limited to government and health from August 2023) | May 7, 2026 | [T18] |
| HowTo | Rich result retired | 2023 | [J] based on Google's 2023 post cited in the app's schema rules; not re-read |
| Sitelinks search box | Retired | late 2024 | [P17] |
| Course info, claim review, estimated salary, learning video, special announcement, vehicle listing | Phased out; reporting ended September 2025 | June 2025 announcement | [P15] |
| Book actions | Announced for removal, notice later removed; still used | 2025 to 2026 | [P10][P15] |
| Practice problem; Dataset (now Dataset Search only) | Phased out | Nov 2025 to Jan 2026 | [P16] |

Retired markup does no harm. Do not spend time removing it; do not sell it as a win [J].

**Schema and AI answers:** [P9] Google says structured data is not required for its AI features. [S40] Ahrefs (vendor, May 2026): 1,885 pages that added JSON-LD vs matched controls saw AI Overview citations fall 4.6%, AI Mode +2.4% and ChatGPT +2.2% (the last two not significant). All pages were already heavily cited, so it says nothing about unknown pages. Use schema for rich results and clear facts, not for promised citations.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Valid JSON-LD | Rich Results Test; validator.schema.org | No errors | Warnings | Parse error | Fix syntax | Web | Yes |
| Right type | Read it | Matches the page | Generic | LocalBusiness on a non-local firm; Product on a category | Change type | Web | Part |
| Matches visible text | Compare price, hours, rating | Same | Missing optional fields | Schema says what page does not. Risk of manual action [J] | Sync from one data source | Dev | Part |
| Business facts | Organization or LocalBusiness | Name, URL, logo, address or area, phone, sameAs | Some missing | Wrong address or phone | Correct | Web | Yes |
| Self-made ratings | Look for AggregateRating on own business | None | n/a | Invented or self-serving stars | Remove | Web | Part |
| In raw HTML | `curl -s URL \| grep -c "application/ld+json"` | Present | Added by JS only (Google can read it, others may not) | Absent on product pages | Server render | Dev | Yes |

## 14. Copy-paste commands (read-only)

Replace example.com. These only read pages. Use them on sites you own or were asked to audit.

Inside the Markdown tables, a command shows `\|` so the table renders. Type it as a plain `|`.

**Block 1: one page**
```bash
U="https://example.com/"
UA="Mozilla/5.0 (compatible; SiteAudit/1.0)"
curl -sS -A "$UA" -o /dev/null -w "status=%{http_code} http=%{http_version} ttfb=%{time_starttransfer}s total=%{time_total}s\n" "$U"
curl -sSIL -A "$UA" "$U" | grep -iE "^(HTTP|location|x-robots|content-type|cache-control|etag|strict-transport|content-security|x-content-type)"
curl -sS -A "$UA" -H "Accept-Encoding: br, gzip" -D - -o /dev/null "$U" | grep -i content-encoding
curl -sS -A "$UA" --compressed "$U" | wc -c
curl -sS -A "$UA" --compressed "$U" | grep -ioE "<title>[^<]*|<meta[^>]+(robots|viewport|description)[^>]*>|<link[^>]+canonical[^>]*>"
curl -sS -A "$UA" https://example.com/robots.txt
curl -sS -A "$UA" https://example.com/sitemap.xml | head -20
```

**Block 2: does a bot name get a different answer** (hint only, see 2.3)
```bash
for B in "Mozilla/5.0 (compatible; SiteAudit/1.0)" \
         "Mozilla/5.0 (compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot)" \
         "Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)" \
         "Mozilla/5.0 (compatible; Claude-SearchBot/1.0)" \
         "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"; do
  curl -sS -o /dev/null -w "%{http_code} %{size_download}  " -A "$B" "https://example.com/"; echo "$B"
done
```
These strings are shortened test strings, not the full official ones. A 403 for a fake Googlebot can be correct behavior.

**Block 3: redirects, TLS, DNS, email**
```bash
for U in http://example.com http://www.example.com https://www.example.com; do
  curl -sSIL -o /dev/null -w "%{num_redirects} hops -> %{url_effective} %{http_code}\n" "$U"; done
curl -sS -o /dev/null -w "%{http_code}\n" https://example.com/no-such-page-12345
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null | openssl x509 -noout -enddate -issuer
dig +short MX example.com
dig +short TXT example.com | grep -i spf1
dig +short TXT _dmarc.example.com
curl -sSL https://rdap.org/domain/example.com   # look for the "expiration" event
```

**Block 4: browser console (on the page)**
```js
// images far bigger than shown
[...document.images].filter(i=>i.clientWidth && i.naturalWidth > 2*i.clientWidth*devicePixelRatio).map(i=>[i.currentSrc,i.naturalWidth,i.clientWidth])
// structured data types
[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent.match(/"@type"\s*:\s*"?[^",\]]+/g))
// small tap targets
[...document.querySelectorAll('a,button,input,select')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.width<24||r.height<24)}).length
// sideways scroll, DOM size
[document.documentElement.scrollWidth>innerWidth, document.querySelectorAll('*').length]
// tag IDs requested by the page
performance.getEntriesByType('resource').map(r=>r.name).filter(n=>/gtag\/js|gtm\.js|fbevents|insight\.min/.test(n))
```

## 15. International

For most US and Canada small businesses this is only English and French Canada [J].

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| lang attribute | `<html lang=` | Correct | Missing | Wrong language | Set it | Web | Yes |
| hreflang (only if 2+ versions) | Crawl | Self and return links, valid codes (en-CA, fr-CA) | x-default missing | No return links, wrong codes | Fix template or sitemap | Dev | Yes |
| Separate URLs per language | Switch language | Own URL | n/a | Same URL, JS swaps text | Separate URLs | Dev | Part |
| No forced geo-redirect | Fetch from another region | Suggest banner | Redirect with cookie | Bots always bounced | Remove forced redirect | Dev | Part |
| Canonical per language | View source | Each self | n/a | French canonical to English | Fix | Dev | Yes |

## 16. Security and headers

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| HTTPS everywhere | Block 3 | All http redirects to https | 302 | Page served on http | Force redirect | IT | Yes |
| Certificate | openssl line | > 21 days left, auto-renew | 7 to 21 days | < 7 days or expired | Turn on auto-renewal | IT | Yes |
| Mixed content | DevTools console | None | Passive images | Scripts over http | Fix URLs | Web | Yes |
| HSTS | Header | Present | Missing | n/a | Add after all subdomains use https [J] | IT | Yes |
| nosniff, frame protection, CSP | Headers | nosniff and frame-ancestors or X-Frame-Options | Missing CSP | Missing all, on a site with logins | Add | IT | Yes |
| Exposed files | `curl -s -o /dev/null -w "%{http_code}" https://example.com/.env` (own site only) | 404 or 403 | n/a | 200 with secrets | Remove, rotate keys | Dev | Yes |
| Safe Browsing | GSC Security Issues | None | n/a | Flagged | Clean, request review | Dev | Part |
| CMS and plugins current | CMS dashboard | Current | 1 behind | Known-vulnerable or abandoned | Update or remove | Web | Part |

**Certificate lifetimes** [T46]: maximum fell to 200 days on March 15, 2026; 100 days from March 15, 2027; 47 days from March 2029. Manual yearly renewal no longer works. Automate it.

## 17. Accessibility

Target **WCAG 2.2 AA** as good practice. [P51] 2.2 (October 2023) added at AA: focus not hidden, a non-drag alternative, minimum 24 by 24 CSS px targets, and accessible login.

Legal context (not legal advice):
- **US:** [T42] An April 20, 2026 interim final rule moved ADA Title II web deadlines to April 26, 2027 (population 50,000+) and April 26, 2028 (smaller). It names WCAG **2.1** AA and applies to state and local government, not private businesses. Private businesses still face ADA lawsuits; ask a lawyer [J].
- **Ontario:** [T43] private and non-profit employers with 20+ Ontario employees must file an AODA compliance report by December 31, 2026. Public websites of organizations with 50+ employees must meet WCAG **2.0** AA (already required). Check ontario.ca for what the report covers.

Automated limits: [S41] WebAIM Million 2026: 95.9% of the top 1 million home pages had detected errors, average 56.1 per page, and six error types made 96% of them. These are only the machine-detectable ones. A clean scan is not compliance.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Contrast | Lighthouse, WAVE, axe | ≥ 4.5:1 text | Large text 3 to 4.5 | Buttons or body text fail | Change colors | Web | Yes |
| Form labels | axe | All labeled | Placeholder only | No name at all | `<label for>` [P37] | Dev | Yes |
| Button and link names | axe, accessibility tree | All named | Vague | Empty icon buttons | Text or aria-label | Dev | Yes |
| Alt, document language | axe | Present | Weak | Missing | Add | Web | Part |
| Keyboard only | Tab through the buy or contact path | All reachable, focus visible | Focus faint | Trapped or unreachable | Fix components | Dev | No |
| Zoom 200% | Browser zoom | Usable | Some overlap | Content lost | Responsive CSS | Dev | No |
| Video captions | Watch muted | Accurate captions | Auto only | None | Add | Web | Part |
| Screen reader pass | VoiceOver or NVDA on main path | Makes sense | Rough | Cannot finish | Fix | Dev | No |

Overlay widgets do not fix the underlying code [J].

## 18. Analytics and tracking health

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| GA4 loads once | Block 4; Tag Assistant | One config per ID | Loaded via two paths | Double page_view | Keep one install method | Web | Yes |
| Key events | GA4 DebugView or Realtime after a test lead | Fires once with value | No value | Does not fire | Set up event | Web | Part |
| Consent default | Network and console before clicking the banner | Default set before any tag [P35] | Late | Tags fire with consent ignored where consent is required | Fix order | Web/Dev | Part |
| Consent mode v2 | Check `ad_storage`, `analytics_storage`, `ad_user_data`, `ad_personalization` [P35] | All four | Only two | None, with EU or UK ad traffic | Update CMP | Web | Part |
| Meta Pixel + Conversions API | Events Manager test events | Same event name and event ID; shows deduplicated [P36] | Pixel only | Both sent without ID (double counting) | Pass `eventID` = `event_id`; 48 h window | Dev | Part |
| Duplicate or old tags | Block 4 | Only current IDs | Extra unused | Another company's IDs | Remove | Web | Yes |
| Thank-you page | Visit directly | noindex, not countable by reload | Countable | No tracking | Fix | Web | Part |
| Search Console and Bing verified | Log in | Both, owner has access | One | Neither | Verify | Owner | No |
| No personal data in URLs | GA4 page reports for `@` or `email=` | None | n/a | Present | Use POST, strip params | Dev | Part |

Canada and several US states have privacy laws that affect tracking. Ask a lawyer which consent you need [J].

## 19. Forms and conversion paths

Test by hand, on a real phone, with test data. Tell the owner first so they can delete the test lead.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Form delivers | Submit one test | Arrives in inbox or CRM in 5 min | Arrives in spam | Never arrives | Fix mailer, DNS (section 20) | Web/IT | Part |
| Success state | After submit | Clear message and next step | Vague | Nothing happens | Add | Dev | Part |
| Errors | Submit empty | Field-level, text kept | Generic | Data wiped | Fix | Dev | Part |
| Field count | Count | ≤ 5 for lead forms [J] | 6 to 8 | 9+ with no need | Cut | Owner | Yes |
| Input types | View source | `type="tel"`, `email`, autocomplete | Some | None | Add | Dev | Yes |
| Phone, booking, map, chat | Click each | All work | Slow | Dead | Fix | Web | Part |
| Checkout | Test mode order | Completes on phone | Friction | Fails | Fix at once | Dev | Part |
| Spam protection | Look | Invisible or easy | Puzzle | None (flood) or blocks real people | Change tool | Web | Part |

## 20. DNS, email and domain basics

[P44] Gmail requires all senders to use SPF or DKIM. Senders of 5,000+ a day need SPF, DKIM and DMARC. [T45] Microsoft began similar enforcement for Outlook.com in May 2025.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| SPF | Block 3 | One record ending `-all` or `~all` | `?all` | None, two records, or `+all` | Publish one record | IT | Yes |
| DKIM | Send a test to Gmail, "Show original" | PASS, your domain | PASS, provider domain | None | Turn on in email tool | IT | Part |
| DMARC | `_dmarc` TXT | `p=quarantine` or `reject` with reports | `p=none` | None | Start at none, read reports, tighten | IT | Yes |
| MX | dig | Points to real mail service | n/a | None but site shows an address | Fix | IT | Yes |
| Domain expiry | RDAP or registrar | > 90 days, auto-renew, owner holds the login | 30 to 90 | < 30, or agency owns it | Renew, move ownership | Owner | Part |
| Registrar security | Log in | 2-step, lock on | No lock | Shared password | Fix | Owner | No |

## 21. JavaScript errors

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Console on load | DevTools Console | No errors | Third-party warnings | Errors from own code | Fix | Dev | Yes |
| Errors on actions | Open menu, filter, add to cart, submit | None | Harmless | Action breaks | Fix first | Dev | Part |
| Failed requests | Network, status filter | None | Missing icon | Failed API, CSS, JS | Fix URL or server | Dev | Yes |
| Error monitoring | Ask | In place with alerts | Logs only | None on a store or app | Add | Dev | No |

## 22. Platform traps

| Platform | Trap | Test | Fix | Source |
|---|---|---|---|---|
| WordPress | "Discourage search engines" left on | Settings, Reading; check meta robots | Untick | [J] |
| WordPress | Two SEO plugins write duplicate titles, canonicals, schema | View source | Keep one | [J] |
| WordPress | Security or cache plugin blocks bots; page builders bloat HTML | Block 2; size check | Allow rules; prune | [J] |
| Shopify | Same product at `/collections/.../products/...` and `/products/...` | Check canonical | Link to `/products/` | [J] |
| Shopify | App scripts remain after uninstall | Network, third-party | Remove theme code | [J] |
| Shopify | robots.txt changes need `robots.txt.liquid`; third-party sources report no AI block by default | Read live file | Edit template with care | [T49] |
| Squarespace | A "block known AI crawlers" checkbox adds Disallow lines for a long list | Settings, Crawlers; read robots.txt | Untick if you want AI search | [T49] |
| Wix | robots.txt editor and per-page nosnippet can hide pages | Read live file and page source | Correct | [T49] |
| Webflow | Staging `.webflow.io` indexed; plan limits robots control | `site:` search | Disable staging indexing | [J] |
| Next.js | Metadata can stream after first paint; "HTML-limited" bots get it in the head by a default list. Setting `htmlLimitedBots` replaces that list | `curl -A` a bot name and check `<head>` | Leave default unless a needed bot is missing | [P34] |
| Next.js / React | `"use client"` content fetched in the browser is empty to non-rendering bots | Section 6 grep | Fetch on server | [J] |
| Any | Password wall, geo block or "coming soon" left on | Fetch from outside | Remove | [J] |

Third-party claims about hosted platforms conflict. Always read the live robots.txt and page source instead.

## 23. Log file analysis

Use when the site has 500+ pages, traffic fell, or bot access is in doubt [J]. Get 14 to 30 days of server or CDN logs. Hosted platforms often do not give them.

```bash
# status codes by bot name, common log format
grep -iE "googlebot|bingbot|oai-searchbot|gptbot|claude|perplexity|applebot|meta-|amzn|amazonbot|ccbot" access.log \
 | awk -F'"' '{split($3,s," "); print tolower($6) "\t" s[1]}' | sort | uniq -c | sort -rn | head -50
# most requested URLs by one bot
grep -i "oai-searchbot" access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head -30
```

Look for: money pages never fetched; many 404 or 301 hits; crawl wasted on filters; 403 or 429 to real bots (verify the IP first); robots.txt returning 5xx. GSC Crawl Stats gives a Google-only view free. Logs hold IP addresses: keep them private.

## 24. Entity and trust signals on the site

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Who you are | Read home and About | Name, what, where, for whom in text | Vague | Cannot tell | Write one plain sentence | Owner | Part |
| Contact facts | Footer and contact page | Phone, email, address or service area | Form only | None | Add | Owner | Yes |
| Same facts everywhere | Compare site, Business Profile, schema | Identical | Format differences | Different phone or address | Correct | Owner | Part |
| Policies | Look | Privacy, terms, returns, refund | Old | None on a store | Publish | Owner | Yes |
| Real people and proof | Look | Named staff, licenses, real reviews with source | Little | Fake or stock proof | Use real only | Owner | No |
| sameAs links | Schema and footer | Point to own live profiles | Some dead | Wrong profiles | Fix | Web | Yes |
| Dates on advice pages | Look | Published and updated, honest | None | Fake refresh dates | Date real edits | Web | Part |

[P14] Google says E-E-A-T is not itself a ranking factor. These signals help people and help systems identify you; do not sell them as a score.

## 25. Agent readiness (AI browsing and shopping agents)

**Established (do now)** [P37][P9]:
- Real `<button>` and `<a>`; labels tied to inputs with `for`; `role` and `tabindex` where custom; pointer cursor.
- No invisible overlays; targets visible and larger than 8 square pixels; stable layout; key actions visible.
- Agents read screenshots, the DOM and the accessibility tree. Audit the tree in DevTools.

**Experimental (watch, do not bill as a fix):**
- **WebMCP** [T39][P37]: a proposed way for a page to offer "tools" to browser agents. Chrome origin trial from Chrome 149 (June 2026). Sources disagree on the end version. It is a draft, not a standard.
- **Lighthouse "Agentic Browsing"** [P38]: checks accessibility items, CLS, llms.txt and WebMCP tools. Chrome calls it experimental and informational. (Read as search summary.)
- **llms.txt:** [P9] Google Search does not use it; it neither helps nor harms there. [P38] A missing file is "not applicable" in Lighthouse.
- **Commerce protocols** (Universal Commerce Protocol, Agentic Commerce Protocol): [P9] Google expects UCP to enable more. We did not verify status or who can join. For small stores, keep the product feed accurate first [J].
- **Signed bot requests (Web Bot Auth)** [P19]: lets bots prove identity with a signature. Early.

| Check | How to test | Pass | Warn | Fail | Fix | Who | Code |
|---|---|---|---|---|---|---|---|
| Accessibility tree names | DevTools, Elements, Accessibility | Every control has role and name | Some generic | Buttons are unnamed divs | Semantic HTML | Dev | Yes |
| Agent can finish the task | Walk contact or buy path with keyboard only | Yes | Extra steps | Blocked by overlay, drag or puzzle | Simplify | Dev | No |
| Facts readable | Price, stock, hours as text | All text | In images | Absent | Write them | Web | Part |

## 26. Scoring model (0 to 100) [J]

This is our model, not a search engine's. Say so in every report.

**Weights**

| Area | Points |
|---|---|
| Access: robots, firewall, status codes (sections 2, 4) | 20 |
| Indexing, canonicals, sitemap (3, 5) | 15 |
| Readable HTML: rendering and size (6, 7) | 10 |
| Speed and mobile (8 to 11) | 15 |
| Conversion paths and tracking (18, 19) | 15 |
| Structure and links (12) | 8 |
| Security, domain, email (16, 20) | 7 |
| Accessibility (17) | 5 |
| Schema, entity, international (13, 15, 24) | 5 |

Total: 100.

**Severity**

| Level | Meaning | Deduction |
|---|---|---|
| Blocker | Cannot be found, or cannot buy or contact | Whole area to 0 and total capped at 40 |
| High | Hurts many money pages or all visitors | 50% of area |
| Medium | Limited pages or slower gain | 20% of area |
| Low | Good practice | 5% of area |
| Info | Noise or choice | 0 |

Rules:
- An area cannot go below 0. Count one issue once, however many pages it hits; page count changes priority, not score.
- "Not tested" is not a pass. Remove the area from the total, rescale, and list it.
- A deliberate choice (blocking training bots) is Info.
- Blocker list: noindex or robots block on home or money pages; 5xx on them; search bots blocked at firewall; contact form or checkout broken; expired certificate or domain; hacked or flagged.
- Bands: 90+ healthy; 70 to 89 fix this quarter; 50 to 69 fix this month; under 50 fix now.

**Priority**

`priority = impact x reach / effort`
- Impact 1 to 5 (5 = money lost today).
- Reach: 1 = a few minor pages, 2 = a section, 3 = money pages or whole site.
- Effort: 1 = under an hour in a dashboard, 2 = half a day, 3 = days of developer work, 5 = rebuild.
- Do all Blockers first. Then highest score. Ties: the one the owner can do alone.

Example: broken form (5 x 3 / 2 = 7.5) beats missing alt text on old posts (1 x 1 / 2 = 0.5).

## 27. Runbooks

### 15 minutes (is anything badly broken?)
1. Open home and top money page on a phone. Call, form, buy button work?
2. robots.txt and meta robots on 3 pages (block 1).
3. Status and redirects for all 4 host versions (block 3).
4. Bot user agent comparison (block 2). If on Cloudflare, check the AI controls.
5. PageSpeed Insights mobile on home.
6. Certificate and domain expiry, DMARC (block 3).
7. Search `site:example.com` for obvious junk (rough only).

### 2 hours (small business standard)
1. The 15-minute audit.
2. Search Console: Pages report, Sitemaps, Security, Manual actions, Core Web Vitals, AI control.
3. Crawl the site (free crawler limit or in-house): status codes, titles, canonicals, broken links, orphans, depth.
4. Raw vs rendered test on 3 templates (section 6).
5. Size and weight on the same 3 templates.
6. Rich Results Test on each template.
7. Lighthouse or axe accessibility; keyboard walk of the main path.
8. Tracking: one test lead; check GA4 and pixel counts.
9. Score, pick top 5, write the report.

### Full audit (2 to 5 days, larger or troubled sites)
1. Gather access: GSC, Bing Webmaster, analytics, CDN, CMS, registrar (read-only where possible).
2. Write down money pages and goals.
3. Access layer: sections 2 and 23.
4. Indexing: 3, 4, 5. Full crawl with JS rendering on and off; compare.
5. Template work: 6 to 13 on every template.
6. Field data by template; trace LCP, INP, CLS causes.
7. 14 to 17, 20, 21.
8. 18 and 19 end to end.
9. 24 and 25.
10. Score, prioritize, give each fix an owner and a test that proves it.

## 28. Tools: free, paid and what each misses

| Tool | Cost | Good for | Misses |
|---|---|---|---|
| Google Search Console | Free | Index status, field CWV, queries, security | Other engines; only your verified site; sampled reports |
| Bing Webmaster Tools | Free | Bing index, IndexNow, site scan | Google |
| PageSpeed Insights / Lighthouse | Free | Lab causes, CrUX field data | Real INP causes; pages without data |
| Chrome DevTools | Free | Network, rendering, accessibility tree | One page at a time |
| Rich Results Test; validator.schema.org | Free | Markup validity | Whether Google will show it; fact accuracy |
| Screaming Frog, Sitebulb | Free tier or paid | Full crawl, orphans, redirects | Field speed, firewall rules for real bots, business sense |
| Semrush, Ahrefs, Moz audits | Paid | Scheduled crawls, backlinks | Same as above; many false alarms |
| WAVE, axe | Free tier or paid | Common accessibility errors | Keyboard and meaning problems |
| Real-user monitoring | Free tier or paid | Real INP and LCP | Needs install and consent |
| CDN bot analytics | Varies | Which bots hit or were blocked | Sites not behind it |
| Uptime and expiry monitors | Free tier or paid | Outages, certificate expiry | Quality |

Prices and free limits change. We did not verify current ones.

## 29. False positives: what tools flag that usually does not matter

| Flag | Why it usually does not matter | Evidence | When it does |
|---|---|---|---|
| Multiple H1 | Google says it is fine | [T48] | Heading structure confuses screen readers |
| Heading order | Google does not depend on it | [P14] | Accessibility |
| Low word count | No minimum or maximum | [P14] | Page does not answer the question |
| Duplicate content | Inefficient, not a penalty | [P14] | Copied from others, or wrong canonical |
| Many 404s in GSC | Normal for removed pages | [T47] | Linked internally or has backlinks |
| Missing meta keywords | Google does not use it | [P14] | Never |
| Low text-to-HTML ratio | Not a stated Google factor | [J] | HTML near 2 MB |
| Title over 60 or 70 characters | It gets cut on screen; no penalty | [J] | The key words are cut off |
| Missing meta description on minor pages | Google writes its own | [J] | Money pages |
| Blocked cart, admin, search URLs | Intended | [J] | Content blocked |
| "Excluded by noindex" in GSC | Intended on utility pages | [J] | Money page |
| Missing llms.txt | Google ignores it | [P9] | Never for Google |
| Missing priority or changefreq | Ignored | [P13] | Never |
| No FAQ or HowTo schema | No rich result exists | [T18] | Never for Google rich results |
| Lighthouse below 100 | Lab score, not ranking data | [J] | Field data is poor |
| "Toxic backlinks" | Vendor score | [J] | Manual action notice |

## 30. How to write the report for the owner

Rules [J]: one page first. Say what is wrong, what it costs, what to do, who, how long, how we will check. No jargon without a meaning beside it. Show proof (screenshot or command output). Never promise rankings, AI citations or results.

**Top of report**
> Score: [number] out of 100 (our own scale, not Google's).
> Fix now: [count]. Fix this month: [count]. Not tested: [list].

**Sample finding**
> **Your contact form does not reach you.**
> What we saw: we sent a test message on [date] at [time]. It did not arrive in your inbox or spam folder after 30 minutes.
> Why it matters: people who fill in the form think you have it. You never call them back.
> What to do: your web person connects the form to a proper sending service and adds the email records for your domain.
> Who: web person. Time: about [hours]. Cost: ask for a quote.
> How we will check: we send another test. It must arrive within 5 minutes.
> Priority: fix today.

**Second sample**
> **ChatGPT's search robot is turned away.**
> What we saw: your security service returns "403 forbidden" to [bot] in its logs.
> Why it matters: ChatGPT search may not be able to show your pages. Allowing it does not guarantee you will be mentioned.
> What to do: change one setting. Then check the logs again after [days].

## 31. Recheck schedule [J]

| When | Run |
|---|---|
| Right after a fix | The exact test that failed. Then GSC "Validate fix" |
| +2 and +14 days | Index status for changed pages (robots changes take about 24 h [P1][P11]) |
| +28 days | Field CWV (CrUX covers a rolling window of about 28 days) |
| Every deploy | Status of money pages; robots.txt and noindex unchanged; canonical; form test; console errors; tag count |
| Weekly | Uptime, broken links, redirect chains, speed test on top templates |
| Monthly | GSC Pages and security; certificate and domain expiry; bot blocks |
| Quarterly | 2-hour audit; crawler list against official pages; third-party script cleanup |
| Platform change, redesign, new CDN | Full audit before and after |

## 32. What works / what doesn't / what's trending

### What works
| Item | Why | Evidence | Do this |
|---|---|---|---|
| Allow search bots, decide training separately | They are different tokens | [P1][P2][P23] | Use 2.1 |
| Server-rendered facts | Non-rendering bots see them | [S28] | Section 6 grep |
| Small HTML, content high | 2 MB cut | [P6] | Section 7 |
| Fix the LCP sub-part that is slow | Targets the cause | [P30] | 8.3 |
| Reserve space | Stops shifts | [P32] | 8.5 |
| Semantic, labeled controls | Helps people and agents | [P37][S41] | 17, 25 |
| Accurate sitemap lastmod | Used only when trustworthy | [P13] | Section 5 |
| Test forms by hand | Scanners miss delivery | [J] | Section 19 |

### What doesn't work
| Item | Why | Evidence | Do this |
|---|---|---|---|
| FAQ schema for rich results | Feature ended | [T18] | Keep FAQs for readers only |
| Schema to "get cited by AI" | No uplift on cited pages | [S40] | Use for rich results and facts |
| llms.txt for Google | Not used | [P9] | Optional, low priority |
| Submitting priority/changefreq | Ignored | [P13] | Drop |
| robots.txt to hide a page from Google | Blocks crawling, so a noindex cannot be seen | [J] | Use noindex or a password |
| robots.txt to stop user fetchers | Some ignore it | [P1][P3][P22][P23] | Firewall if truly needed |
| 401 or 403 to slow Googlebot | Not a rate control | [P12] | Use 429 or 503 briefly |
| Curl test as proof of bot access | IP not verified | [J] | Read logs |
| Accessibility overlay as a fix | Code unchanged | [J] | Fix the code |

### What's trending (last about 6 months)
| Item | Date and evidence | How long it will likely last [J] | Do this |
|---|---|---|---|
| Separate Search/Agent/Training controls at the CDN | Jul and Sep 2026 [P19][P20] | Years | Audit settings on every client |
| Search Console generative AI control | Documented by Oct 2026 [P8][P10] | Years | Check it is set on purpose |
| Bing AI Training and Grounding preferences | Oct 2026; effective Feb 2027 [P25] | Years | Plan the NOARCHIVE change |
| Google AI-training robots token | Planned early 2027 [P4] | Years | Watch |
| Fewer rich result types | 2025 to 2026 [P15][P16][T18] | Continuing | Re-check yearly |
| WebMCP and agent audits | Jun 2026 onward [T39][P38] | Unclear; may change a lot in 1 to 2 years | Test only |
| Short-lived certificates | 200 days since Mar 2026 [T46] | Fixed schedule to 2029 | Automate |

## 33. Micro-task tree

- Scope: list domains; list money pages; list goals (call, form, book, buy); get read access; note platform and CDN
- Robots: fetch; parse groups; test each AI token; check sitemap line; size; diff since last run
- Firewall: fetch as browser; fetch as bot names; detect challenge page; read CDN AI settings; verify bot IPs from logs
- Indexing: meta robots; X-Robots-Tag; snippet rules; canonical; host versions; GSC inspection; gen AI control
- Status: money pages; redirect chains; soft 404; internal redirects; broken links; old backlinked URLs
- Sitemap: exists; valid; only 200 canonical URLs; complete; lastmod honest; submitted; IndexNow key; ping on publish
- Rendering: raw text; raw links; raw schema; word ratio; accordion content; bot head tags
- Size: HTML bytes; content position; base64; total weight vs budget by page type
- Speed: field data; lab run x3; LCP element and sub-parts; INP source; CLS source; TTFB
- Assets: image bytes; image dimensions; format; lazy rules; fonts; third-party list; blocking scripts
- Delivery: compression; HTTP version; cache headers; ETag; CDN hit
- Mobile: viewport; overflow; font size; tap size; pop-ups; tel links
- Architecture: depth; orphans; link counts; anchors; facets; pagination
- Schema: extract; validate; type fits page; matches visible text; retired types labeled info
- International: lang; hreflang pairs; per-language URLs
- Security: https; certificate days; HSTS; headers; mixed content; exposed files; Safe Browsing; CMS version
- Accessibility: automated scan; keyboard walk; zoom; screen reader pass
- Tracking: tag inventory; duplicates; test event; consent default; dedup ID
- Forms: test submit; delivery; success message; errors; checkout test
- Email and domain: SPF; DKIM; DMARC; MX; expiry; registrar owner
- Errors: console; failed requests; action errors
- Trust: who/where statement; contact facts; policies; fact match
- Report: score; blockers; priority; owner; proof; retest date

## 34. What the app does today

Read from code under src/lib on 2026-12-21. PARTIAL means some micro tasks exist.

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| robots and AI bot list | PARTIAL | src/lib/ai-bots.ts, page-reader.ts, site-check.ts | meta-webindexer, meta-externalads, Amzn-SearchBot, Amzn-User, Amazonbot, OAI-AdsBot; flag user fetchers as "robots.txt may not apply" |
| Firewall blocking | PARTIAL | site-check.ts BOT_UAS (line 52) | Challenge-page detection; "hint, not proof" wording; CDN settings check; IP verification |
| Indexing and canonicals | PARTIAL | site-check.ts, crawler.ts, cro/page-check.ts, gsc.ts | URL Inspection API; gen AI control question; canonical target status |
| Status and redirects | PARTIAL | crawler.ts (chains, broken links), seo/site-watch.ts | Soft 404 probe; all host versions; old backlinked URLs |
| Sitemap and IndexNow | PARTIAL | page-reader.ts readSitemap, connector/publish.ts, connector/wordpress.ts, connector/keys.ts | Audit sitemap URLs' status; lastmod honesty; key file check |
| Raw vs rendered | PARTIAL | site-check.ts "render" (≥100 words raw) | Compare with a rendered DOM; raw links and schema |
| HTML size and position | MISSING for clients | scripts/check-page-weight.mjs checks our own sites only | Uncompressed bytes, H1 offset, base64, 2 MB warning |
| Core Web Vitals | DONE (core) | seo/cwv.ts, cwv-run.ts, site-vitals.ts | LCP sub-parts; CLS source element; page-type budgets |
| Assets, caching, compression | MISSING | none found | Image bytes and dimensions, fonts, third parties, headers |
| Mobile | PARTIAL | seo/cwv.ts usability, cro/page-check.ts | Overflow test |
| Architecture and links | DONE (core) | seo/link-graph.ts, crawler.ts | Links-to-money-page counts; facets; pagination |
| Structured data | PARTIAL | schema/rules.ts, schema/audit.ts (8 pages) | Retirement status per type; FAQ note |
| International | MISSING | only lang check in cro/page-check.ts, crawler.ts | hreflang |
| Security | DONE (core) | checks/security.ts | DNS and domain items below |
| Accessibility | PARTIAL | form_labels, img_alt, lang | Contrast, names, keyboard (human) |
| Tracking health | PARTIAL | tracking-health.ts, tracking.ts, tracking-events.ts | Consent default order; feed results into analytics/hygiene.ts |
| Forms | PARTIAL | cro/page-check.ts | Delivery test (HUMAN) |
| Email and domain | MISSING | none found | SPF, DKIM, DMARC, expiry |
| JavaScript errors | MISSING | none found | Headless console capture |
| Platform traps | PARTIAL | checks/security.ts CMS version | Per-platform rules |
| Logs | HUMAN | none | Upload and parse |
| 0 to 100 score and priority | MISSING for this model | not verified across the whole repo | Section 26 |

**Existing behavior that is wrong or out of date**
- src/lib/crawler.ts lines 484 to 491: the "missing FAQPage schema" issue promises an expanded FAQ result in Google. That ended May 7, 2026 [T18]. Remove the issue, or make it info with no rich result claim. Line 48 also counts FAQPage as a standard type, and line 469 mentions FAQ rich results.
- src/lib/crawler.ts line 363: flags multiple H1s; Google says this is fine [T48]. Make it info.
- src/lib/crawler.ts line 476: missing LocalBusiness schema should apply only to local businesses.
- src/lib/site-check.ts lines 63 to 64 and 397: the time is measured after the whole body is read (`await res.text()`), yet is shown as "to first byte". Time the response headers instead and use a TTFB pass of 800 ms.
- docs/marketing-tree/02-seo.md line 40: lists "WebSite with search box" (retired 2024) and FAQPage and HowTo with no retirement note.

## 35. Top 10 to build first

| # | Build | Customer impact | File to extend or add |
|---|---|---|---|
| 1 | Fix the FAQ claim and retired-type notes | Stops a false promise | crawler.ts, schema/rules.ts, page-types.ts |
| 2 | Full crawler list with purpose and "obeys" flag; search vs training wording | Protects AI visibility | ai-bots.ts |
| 3 | Bot-block detection with challenge page check and Cloudflare owner steps | Finds invisible blockers | site-check.ts |
| 4 | HTML size, H1 offset, 2 MB warning, raw vs rendered facts | Finds unreadable pages | new seo/html-weight.ts, crawler.ts |
| 5 | Email and domain check (SPF, DMARC, expiry) with Node dns and RDAP | Prevents lost leads and domains | new checks/domain.ts, add kind in checks/run.ts |
| 6 | Form and contact path watch, with owner-confirmed test | Direct lost revenue | cro/page-check.ts, seo/site-watch.ts |
| 7 | Severity, caps and priority score | Owner sees what to do first | new seo/audit-score.ts |
| 8 | Asset audit: images, fonts, third parties, compression, cache | Speed fixes by cause | new seo/assets.ts |
| 9 | LCP sub-parts and CLS element from PageSpeed data | Fix the right thing | seo/cwv.ts |
| 10 | Soft 404, host variants, sitemap URL audit | Cleaner indexing | seo/site-watch.ts, page-reader.ts |

## 36. Ready-to-use checklist

- [ ] robots.txt returns 200 or 404, not 5xx
- [ ] No search bot blocked unless on purpose
- [ ] CDN lets Search bots through; Training is not on "Block"
- [ ] Gen AI control in Search Console set on purpose
- [ ] No noindex or nosnippet on money pages
- [ ] One canonical host; 1 hop or less
- [ ] Each money page has a correct self canonical
- [ ] Missing pages return 404
- [ ] Sitemap valid, clean and submitted to Google and Bing
- [ ] Key facts present in raw HTML
- [ ] HTML under 200 KB; main text early
- [ ] LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (or lab result, labeled)
- [ ] Hero image sized, not lazy
- [ ] Compression and caching on
- [ ] No sideways scroll; buttons easy to tap
- [ ] Money pages within 2 clicks; none orphaned
- [ ] Schema valid and matches the page
- [ ] HTTPS, certificate auto-renews
- [ ] Keyboard can finish the main task
- [ ] One analytics install; test lead counted once
- [ ] Test form arrives within 5 minutes
- [ ] SPF, DKIM, DMARC present
- [ ] Domain auto-renews and the owner holds the login
- [ ] No console errors from own code

## 37. Could not verify

- Current JavaScript rendering behavior of AI crawlers. The best evidence is from December 2024.
- HTML size limits for OpenAI, Anthropic, Perplexity and others.
- Bingbot's IP verification steps, and the Bing preference pages (seen as search summaries only).
- Whether Google uses IndexNow.
- The often quoted share of accessibility issues that automation can find (Deque study not read).
- Status and eligibility of the commerce protocols, and the end version of the WebMCP trial.
- Official current docs for Shopify, Squarespace, Wix and Webflow crawler settings (third-party sources only, and they conflict).
- The current list of all rich result types (check Google's search gallery).
- Cloudflare behavior toward a faked Googlebot user agent.
- Current tool prices and free limits.
- The 2025 Core Web Vitals pass rate.

## 38. Sources

All read 2026-12-21. "Search summary" means the page was seen through search results, not opened.

1. Overview of OpenAI crawlers, OpenAI, no date shown, https://developers.openai.com/api/docs/bots
2. Does Anthropic crawl data from the web, Anthropic, no date shown, https://support.claude.com/en/articles/8896518
3. Perplexity crawlers, Perplexity, no date shown, https://docs.perplexity.ai/docs/resources/perplexity-crawlers
4. Google common crawlers, Google, no date shown, https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers
5. Overview of Google crawlers, Google, no date shown, https://developers.google.com/crawling/docs/crawlers-fetchers/overview-google-crawlers
6. Googlebot, Google, no date shown, https://developers.google.com/search/docs/crawling-indexing/googlebot
7. Verify requests from Google crawlers, Google, no date shown, https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests
8. Generative AI controls, Google Search Central, no date shown, https://developers.google.com/search/docs/fundamentals/gen-ai-controls
9. AI optimization guide, Google Search Central, first published May 15, 2026, https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
10. Documentation updates, Google Search Central, through Dec 2026, https://developers.google.com/search/updates
11. How Google interprets robots.txt, Google, no date shown, https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec
12. HTTP status codes and network errors, Google, no date shown, https://developers.google.com/search/docs/crawling-indexing/http-network-errors
13. Build and submit a sitemap, Google, no date shown, https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
14. SEO starter guide, Google, no date shown, https://developers.google.com/search/docs/fundamentals/seo-starter-guide
15. Simplifying search results, Google, June 2025, https://developers.google.com/search/blog/2025/06/simplifying-search-results
16. Update on our efforts to simplify, Google, November 2025, https://developers.google.com/search/blog/2025/11/update-on-our-efforts
17. Sitelinks search box, Google, October 2024, https://developers.google.com/search/blog/2024/10/sitelinks-search-box
18. Google to no longer support FAQ rich results, Search Engine Land, May 2026 (search summary), https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957
19. Content Independence Day AI options, Cloudflare, July 1, 2026, https://blog.cloudflare.com/content-independence-day-ai-options/
20. Accountable mixed-use AI crawlers, Cloudflare, September 15, 2026, https://blog.cloudflare.com/accountable-mixed-use-ai-crawlers
21. About Applebot, Apple, no date shown, https://support.apple.com/en-us/119829
22. Meta web crawlers, Meta, no date shown, https://developers.facebook.com/docs/sharing/webmasters/web-crawlers
23. Amazonbot, Amazon, no date shown, https://developer.amazon.com/amazonbot
24. Common Crawl FAQ, Common Crawl, no date shown, https://commoncrawl.org/faq
25. Clearer preferences for training and grounding, Bing, October 2026 (search summary), https://blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/
26. New AI preferences and webmaster guidelines, Bing, no date shown (search summary), https://www.bing.com/webmasters/help/new-ai-preferences-2t1cc16d
27. IndexNow documentation, IndexNow, no date shown, https://www.indexnow.org/documentation
28. The rise of the AI crawler, Vercel, December 17, 2024, https://vercel.com/blog/the-rise-of-the-ai-crawler
29. Web Vitals, web.dev, updated October 31, 2024, https://web.dev/articles/vitals
30. Optimize LCP, web.dev, no date noted, https://web.dev/articles/optimize-lcp
31. Optimize INP, web.dev, no date noted, https://web.dev/articles/optimize-inp
32. Optimize CLS, web.dev, no date noted, https://web.dev/articles/optimize-cls
33. Web Almanac 2025, Page Weight, HTTP Archive, 2025, https://almanac.httparchive.org/en/2025/page-weight
34. htmlLimitedBots, Next.js, updated December 15, 2026, https://nextjs.org/docs/app/api-reference/config/next-config-js/htmlLimitedBots
35. Set up consent mode, Google, no date noted, https://developers.google.com/tag-platform/security/guides/consent
36. Deduplicate Pixel and server events, Meta, no date noted, https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events
37. Build agent-friendly sites, web.dev, no date noted, https://web.dev/articles/ai-agent-site-ux
38. Lighthouse agentic browsing, Chrome for Developers (search summary), https://developer.chrome.com/docs/lighthouse/agentic-browsing/scoring
39. WebMCP is now in Chrome origin trial, LLMagnet, October 9, 2026 (search summary), https://llmagnet.com/2026/10/09/webmcp-is-now-in-chrome-origin-trial-heres-what-it-means-for-how-ai-agents-interact-with-your-website/
40. Does schema increase AI citations, Ahrefs, May 11, 2026, https://ahrefs.com/blog/schema-ai-citations/
41. The WebAIM Million, WebAIM, 2026, https://webaim.org/projects/million/
42. DOJ extends ADA Title II web deadlines, Consumer Financial Services Law Monitor, April 2026 (search summary), https://www.consumerfinancialserviceslawmonitor.com/2026/04/doj-extends-title-ii-ada-web-accessibility-rule-compliance-deadlines-for-state-and-local-governments/
43. AODA compliance reports, Sherrard Kuzz, November 2026 (search summary), https://www.sherrardkuzz.com/wp-content/uploads/2026/11/Employment-and-Labour-Law-Update-November-2026-Sherrard-Kuzz-LLP.pdf
44. Email sender guidelines, Google, no date shown, https://support.google.com/a/answer/81126
45. Stricter email authentication enforcement, Proofpoint, 2025 (search summary), https://www.proofpoint.com/uk/blog/email-and-cloud-threats/clock-ticking-stricter-email-authentication-enforcements-google-start
46. TLS certificate lifetimes, DigiCert, 2025 (search summary), https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days
47. Google: fine if 30 to 40% of URLs are 404s, Search Engine Journal, date not noted (search summary), https://www.searchenginejournal.com/google-fine-if-30-40-of-urls-in-search-console-are-404s/397313/
48. Multiple H1s are fine, Search Engine Land, date not noted (search summary), https://searchengineland.com/multiple-h1s-wont-get-in-the-way-of-your-seo-google-says-322909
49. AI crawler settings by host and CDN, Vanessa Fox, 2026 (search summary; with other third-party platform notes), https://www.vanessafox.com/ai-crawler-settings-by-host-and-cdn-cloudflare-fastly-akamai-wp-engine-shopify-and-more/
50. Verified bots, Cloudflare docs (search summary), https://developers.cloudflare.com/bots/concepts/bot/verified-bots/
51. What's new in WCAG 2.2, W3C, October 2023 recommendation, https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
