# Guide 16: Topic clusters for AEO

Researched 2026-12-21. How to plan, build, order and measure a group of pages so that ChatGPT, Gemini, Claude, Perplexity, Copilot and Google's AI features can find and use them.

Skipped here because it lives elsewhere: per-engine crawler and source task lists and the basic topic drill (marketing-tree/01-aeo.md); app status for technical AEO, llms.txt, schema and brand sentence (coverage/01-aeo.md); creator research (research/seo-aeo-creators.md). Topic choice, scoring, titles and seasons are in Guide 15.

Labels: **[P]** platform-stated. **[S]** study with a named sample. **[T]** practitioner or vendor claim. **[J]** our judgment. Numbers point to Sources. Vendor studies show correlation, not cause. No rule here guarantees a ranking or a citation.

## 1. The short version

- A cluster is one set of buyer questions, answered by a hub page and focused spoke pages, plus proof on other sites. **[J]**
- AI features often split one question into several searches. Google calls this query fan-out. **[P1][P2]**
- Cover the sub-questions inside good pages. Making a page for every variation to game results breaks Google spam policy. **[P1][P3]**
- Google needs no special file, markup, chunking or writing style for AI features. A page must be indexed and allowed to show a snippet. **[P1][P2]**
- ChatGPT rewrites prompts into its own search queries. **[P7]** Allow OAI-SearchBot or you will at most appear as a link. **[P6]**
- AI answers change run to run. One check proves nothing. In one study, same-brand-list odds were under 1 in 100. **[S13]**
- Track how often you are named across many runs, not your position in one answer. **[S13][S14]**
- Much of what AI cites is off your site: Reddit, YouTube, directories, review sites. The mix differs by engine and can change in a week. **[S16][T17]**
- For local questions, a business's own site is still a large share of sources (about 40% to 60% in several studies). **[S18][T19]**
- "Topical authority" has only weak, vendor evidence. Build the pages buyers need, not a page count. **[T20]**
- Publish money pages first, then the hub, then support. **[J]**
- llms.txt: 97% of the files studied got no requests at all. Low priority. **[S22]**

## 2. Cluster for answer engines vs cluster for Google

| Point | Classic Google cluster | Answer engine cluster |
|---|---|---|
| Unit of success | A page ranks for a keyword | A passage is used in an answer and the brand is named |
| Starting input | Keywords and volume | Buyer prompts and their sub-questions |
| Winner | One URL per query | Several sources per answer |
| Off-site | Backlinks | Mentions on sites the engine quotes |
| Measure | Position, clicks | Mention rate, citation share, sentiment, across runs |
| What stays the same | Crawlable, indexed, useful, linked pages | Same |

All **[J]**, with the last row backed by Google: the same search basics apply to its AI features. **[P1][P2]** In a set of about 4M AI Overview URLs, 37.9% ranked in the top 10 for the typed query, 31.2% ranked 11 to 100 and 31.0% beyond 100 (March 2026). **[S21]** So ranking helps but is not the whole story.

## 3. Query fan-out

### 3.1 What platforms have said

| Who | Said | Label |
|---|---|---|
| Google | Fan-out is a set of concurrent, related queries the model generates to get more information. Its example: a lawn weed question also searches herbicides, chemical-free removal and prevention | [P1][P2] |
| Google | Publishes no typical number of sub-queries | [J] on what we read |
| OpenAI | ChatGPT rewrites the prompt into one or more targeted queries sent to search providers, and may use memory | [P7] |
| Microsoft | Bing shows a sample of "grounding queries" behind your citations | [P9] |

### 3.2 What studies found

| Study | Finding | Sample and date |
|---|---|---|
| Umoren QFO report | Average 4.23 sub-queries; ChatGPT 5.29, Gemini 3.34; long prompts got more (ChatGPT 9.03 vs 4.51) | 35,482 prompts, Feb to May 2026 **[T23]** |
| Peec | 2.3 to 2.8 ChatGPT sub-queries per prompt; length grew from about 6 to 12 words | 20M+ fan-outs, Oct 2025 to Jan 2026 **[S24]** |
| Ahrefs | Only 14.4% of ChatGPT responses showed fan-out queries | 66.6M responses, 2026 **[S25]** |
| Peec | ChatGPT often adds "best", "top", "comparison", "reviews", and sometimes "2026" (about 5%) | 5M fan-outs, April 2026 **[T26]** |
| Surfer | Pages ranking for more fan-out queries were cited more (correlation 0.77); 67.82% of citations were not in the top 10 | 10,000 keywords, 173,902 URLs, Nov 2025 **[S27]** |

The counts conflict because engines, models, prompt length and method differ, and they change with model releases. Plan for **3 to 10 sub-questions** per buyer prompt. **[J]**

### 3.3 Simulate it, step by step

1. Write the buyer prompt as a person would say it: "I need [service] in [city] for [case], around [budget]. Who should I call?" **[J]**
2. List sub-questions under 10 heads: what it is, cost, options, who it suits, how to choose, proof and reviews, risks, timing, local rules, what next. **[J]**
3. Ask ChatGPT, Gemini, Perplexity and Claude the prompt with search on. Note the sources and any searches shown. **[J]**
4. Run it 5 times per engine. Keep sub-topics seen in 2 or more runs. **[J]**, run count informed by **[S14]**
5. Search each sub-question in Google and Bing. Note page types that win. **[J]**
6. Add grounding queries from Bing Webmaster Tools if the site has them. **[P9]**
7. Add real questions from calls and Search Console (Guide 15 section 5). **[J]**
8. Merge duplicates. Target 8 to 25 sub-questions per cluster. **[J]**

This is an estimate. You cannot see Google's real fan-out queries. **[J]**

### 3.4 Map each sub-question to a page or a passage

| Sub-question is | Goes to |
|---|---|
| Its own decision with different proof (price, A vs B) | Own spoke page |
| A short fact used to decide (warranty length, hours) | Passage on the hub or service page |
| Same answer as another, different words | Same passage; use both wordings once |
| City or size variant with no new facts | A table row, not a new page |
| Outside what you sell | Nothing |

All **[J]**; the fourth row follows Google's doorway and scaled content rules. **[P3]**

## 4. Entity and attribute map

Do this once per business, before the first cluster. One sheet. **[J]**

| Entity | Attributes to record | Example shape |
|---|---|---|
| Business | Exact name, address or service area, phone, hours, founded, licences, owner | [Name], [city], since [year] |
| Service or product | Name buyers use, synonyms, price range, time, who it suits, who it does not, warranty | [Service]: [low]-[high], [n] days |
| Person | Name, role, credential, registration number, profile links | [Name], [credential] |
| Place | Cities, neighborhoods, postal areas served, travel fee | [n] neighborhoods |
| Audience | Segments and their worries | Owners of older homes: [worry] |
| Problem | Symptom words, causes, urgency | "[noise] when [event]" |
| Alternative | Other ways to solve it, including doing nothing | DIY, replace, wait |
| Proof | Job count, years, ratings (with source and date), photos, awards | [real number] jobs since [year] |
| Rules | Permits, codes, rebates, dates, official link | [Rule], changes [date] |

Rules: every value has a source and a "checked on" date. Unknown stays blank and the writer may not fill it. The same name and facts appear on the site, Google Business Profile, directories and social. **[J]** Google points local and shop businesses to Business Profile and Merchant Center data. **[P1]**

Cluster check: each spoke should cover one entity pair (service x attribute, or problem x audience). Two spokes with the same pair get merged. **[J]**

## 5. Prompt panel

A panel is the fixed list of questions you test. Keep it stable so changes mean something. **[J]**

### 5.1 Size and make-up

| Item | Small business default | Fuller |
|---|---|---|
| Core prompts | 20 | 40 to 60 |
| By intent (of 20) | price 4, compare or alternatives 4, local 5, problem 3, category 2, brand 2 | scale up |
| Wording variants | 3 for the top 5 prompts (short, chatty, detailed) | 3 to 5 for all |
| Personas | 2 (for example first-time buyer, budget-limited) on top 5 | 3 |
| Locations | Each served city named in text, max 3 | All main cities |
| Engines | ChatGPT, Gemini, Claude, Perplexity | plus AI Mode and Copilot |

All **[J]**. Real people word prompts very differently: 142 human-written prompts on one need had average semantic similarity of 0.081. **[S13]** So variants matter.

### 5.2 How many runs

| Evidence | Finding |
|---|---|
| SparkToro and Gumshoe, Nov to Dec 2025, 2,961 runs, 12 prompts, 600 volunteers (co-run with a vendor founder) | Under 1 in 100 chance of the same brand list twice; about 1 in 1,000 of the same order. How often a brand shows up is steadier **[S13]** |
| Schulte and others, arXiv, April 2026, German queries, 4 engines | About 65% of sources changed day to day. Per-brand detection margin: 1 run ±0.72, 3 ±0.37, 5 ±0.24, 7 ±0.158, 8 ±0.121. Authors suggest at least 7 runs per prompt per day and 2 to 4 week windows **[S14]** |
| Sielinski (vendor), arXiv, Aug 2026, 200 queries per topic | For a tight citation-share estimate: Gemini about 30 to 50 queries, Perplexity 90 to 100, SearchGPT 150+. Share gaps under about 5 to 7 points look like noise **[S15]** |

What to do **[J]**:

| Budget | Plan | Read it as |
|---|---|---|
| Low (the app today: 1 run, weekly) | Pool 4 weeks; report one mention rate across the panel | Direction only; never per prompt |
| Medium | 3 runs x 20 prompts x 4 engines, spread over a week | Per engine rate |
| High | 7+ runs on the 5 money prompts | Per prompt rate |

Our rough math, assuming runs were independent (they are not quite): at a 30% mention rate, 80 answers give about ±10 points and 320 answers about ±5 points. **[J]**

Test conditions: fresh chat, memory off, search on, same location wording, record model name and date. **[J]** API tests differ from what people see in the apps. **[J]**

## 6. Cluster size and depth

### 6.1 Evidence

| For | Against or limits |
|---|---|
| One vendor study found topic coverage correlated with AI Overview citations (0.51) far more than domain rating (0.09): 29,319 topics, 42 maps **[T20]** | Vendor, correlational, its own coverage score; no proven page count **[T20]** |
| Pages that rank for more sub-queries get cited more **[S27]** | Google: many pages do not make a site higher quality **[P1]** |
| Internal links correlate with search traffic up to a point **[S28]** | One strong page can cover several sub-questions **[J]** |

### 6.2 Size rules **[J]**

| Business | Hub + spokes to start | Ceiling for first year |
|---|---|---|
| One service, one city | 1 + 6 to 8 | 12 |
| Several services | 1 cluster per money service, 3 clusters | 6 clusters |
| Online store | 1 per category that sells | 10 pages each |
| B2B or software | 1 per problem you solve | 15 pages each |

Finish one cluster before starting the next.

### 6.3 One page or many

| Test | One page | Separate pages |
|---|---|---|
| Do the Google results for both questions share most URLs? | Yes | No |
| Same reader, same moment? | Yes | No |
| Can each have 3+ facts of its own? | No | Yes |
| Answer needs more than about 400 words? | No | Yes |
| Different action at the end? | No | Yes |

Three or more "separate" answers: split. Otherwise one page. **[J]**

## 7. Hub page spec

Length 1,200 to 2,000 words. All **[J]** unless labeled.

| Order | Block | Size | Heading form | Notes |
|---|---|---|---|---|
| 1 | H1 | under 60 characters | "[Service] in [city]: costs, options and how to choose" | Matches title |
| 2 | Direct answer | 40 to 60 words | none | What, who for, price range, next step |
| 3 | Byline and date | 1 line | none | Name, role, "checked [date]" |
| 4 | Key facts table | 5 to 8 rows | "At a glance" | Price, time, area, warranty, who it suits |
| 5 | Call to action | 1 button | verb + outcome | Once here, once at end |
| 6 | Options | 120 to 200 words + table | "Which [option] suits you?" | Link each option spoke |
| 7 | Cost | 100 to 150 words + table | "How much does [x] cost?" | Link price spoke |
| 8 | Process and time | 100 to 150 words, numbered | "What happens, step by step" | |
| 9 | Proof | 100 to 200 words | "What we have done" | Real numbers, own photos, consent |
| 10 | Risks and limits | 80 to 120 words | "When this is not the right choice" | Builds trust |
| 11 | Local or rules | 80 to 120 words | "[City] rules to know" | Official link |
| 12 | FAQ | 3 to 5, 40 to 60 words each | real questions | Visible text |
| 13 | All guides | list | "Read next" | One line per spoke |

Schema: Article or Service as fits, plus LocalBusiness or Organization site-wide, BreadcrumbList, Person for the author. Markup must match visible text. **[J]** Google says structured data is not required for AI features. **[P1]** FAQ rich results no longer show (since 2026-05-07), though Google says it still uses markup to understand pages. **[P5]** Change the visible date only when content changed. **[P4]**

## 8. Spoke page spec

600 to 1,400 words. One job. **[J]**

| Order | Block | Rule |
|---|---|---|
| 1 | H1 | The sub-question in buyer words |
| 2 | Answer | First 2 to 3 sentences, with the number or choice, and the condition it depends on |
| 3 | Byline, date | Real person; reviewer for health, money, safety **[P4]** |
| 4 | Body | 3 to 6 H2s, each a sub-question or claim; H3 only when needed |
| 5 | Section shape | First sentence answers the heading; 40 to 120 words; names the thing (not "it") |
| 6 | Table | 1 when comparing 2+ things; header row; units; max 5 columns |
| 7 | Evidence | 1+ own fact, 1+ official outside source when stating rules |
| 8 | FAQ | 2 to 4, only new questions |
| 9 | Links | Hub in the first third; 1 to 3 sibling spokes; 1 service page |
| 10 | Call to action | One, matched to intent ("Get a [city] quote") |

### 8.1 Passage writing and the evidence on chunks

| Claim | Evidence | Verdict |
|---|---|---|
| Put answers early | 44.2% of 18,012 ChatGPT citations came from the first 30% of the page; 31.1% middle; 24.7% last third **[T29]** | Do it |
| Clean heading order helps | 68.7% of cited pages had a clean hierarchy vs 23.9% of a Google set, about 12,000 URLs **[T29]** | Do it; cheap |
| Cut pages into tiny chunks | Google says no chunking is required **[P1]** | Do not |
| Write in a special AI style | Google says none is needed **[P1]** | Write for the buyer |

A good passage test: copy one section alone. It should still say who, what, where and the number. **[J]**

| Good | Bad |
|---|---|
| "A [repair] in [city] usually costs [low] to [high]. Age of the [unit] changes it most." | "Great question. Many factors can affect it, so read on." |

## 9. Internal links

| Rule | Number | Label |
|---|---|---|
| Hub links to every live spoke | all, once | [J] |
| Spoke links to hub | 1, in the first third | [J] |
| Spoke to siblings | 1 to 3 | [J] |
| Spoke to the money page | 1 | [J] |
| Older pages link to each new spoke | 2+ in the publish week | [J] |
| Body links per 1,000 words | 3 to 6 | [J] |
| Anchor | the target's topic, 2 to 8 words, varied | [J]; variety was the strongest signal in a study of 23M links on 1,800 sites **[S28]** |
| Placement | in a sentence, not only in a footer list | [J] |
| Never link a draft | live URLs only | [J] |

In that study, traffic rose with internal links to a page up to about 40 to 45, then fell. It is older and correlational. **[S28]**

## 10. What gets cited, by engine

### 10.1 Search index and crawler

| Engine | Where it searches | Allow | Label |
|---|---|---|---|
| ChatGPT | Third-party search providers and its own crawler | OAI-SearchBot (GPTBot is training only) | [P6][P7] |
| AI Overviews, AI Mode, Gemini search | Google's index | Googlebot; snippet allowed | [P2] |
| Perplexity | Own index | PerplexityBot | [T11] |
| Claude | Not officially named; reportedly Brave | Claude-SearchBot, Claude-User (ClaudeBot is training) | [T11] |
| Copilot | Bing | Bingbot | [P9] |

How much ChatGPT follows Bing or Google is disputed. A 2025 test found 87% of SearchGPT citations matched Bing's top results; another found only about 8% of ChatGPT citations in Google's top 10. **[T30]** Do the basics for both Bing and Google. Send changes through IndexNow. **[J]**

### 10.2 Sources they favor

| Finding | Sample and date | Label |
|---|---|---|
| Gemini top domains: Reddit 28.5%, YouTube 14.6%, Wikipedia 8.8% | Sept 2026 | [S16] |
| Perplexity: Reddit 21.6%, YouTube 20.8%, Wikipedia 6.3% | Sept 2026 | [S16] |
| ChatGPT: Reddit 16.8%, Wikipedia 7.0% | Sept 2026 | [S16] |
| ChatGPT Reddit share fell from 3.83% to 0.52% in mid August 2026 (86% drop); AI Overviews -11%, AI Mode -31% | Vendor tracker | [T17] |
| AI Overviews: YouTube 24.5% | Nov 2026 | [S16] |
| LinkedIn URL appeared in 14.3% of ChatGPT Search, 13.5% AI Mode, 5.3% Perplexity answers | 325,000 prompts, early 2026 | [T31] |

The Reddit figures conflict: one tracker shows a collapse in ChatGPT in August, another still lists Reddit at 16.8% in September. The metrics are probably different (share of citations vs share among top domains). Do not build a plan on one platform. **[J]** These are general-topic mixes, not your niche. **[J]**

### 10.3 Local questions

| Finding | Sample | Label |
|---|---|---|
| About 60% of Gemini citations went to business sites; Reddit 13.7% | 14,472 citations, 1,487 local queries | [S18] |
| 55% of cited sources were a business's site | 14,688 sources, Oct 2026 | [T19] |
| ChatGPT cited a directory, review site or "best" list in 84.2% of cited home-service answers | 34,742 answers, 2026 | [T32] |

So: own pages, plus accurate directory and review profiles. **[J]**

### 10.4 Freshness

AI assistants cited pages 25.7% younger than Google's organic results (16.975M URLs, mid 2025), while AI Overviews did not lean fresher. **[S33]** Keep facts current. Do not fake dates. **[P4]**

### 10.5 Content types

| Type | Note |
|---|---|
| Comparisons, price pages, how-to-choose | Match the words engines add to searches **[T26]** |
| Self-ranked "best" lists | Still cited about 11% in one 232,000-citation set; many such citations recommend someone else; reports of visibility loss **[T34]** |
| Original data and first-hand guides | Google asks for non-commodity content **[P1]** |

## 11. The off-site half

Plan it next to the pages, one partner piece per money spoke. **[J]**

| Surface | Piece | Effort | Guardrail |
|---|---|---|---|
| Google Business Profile | Services, hours, photos, posts. Google ended profile Q and A; its AI "Ask Maps" now answers from the profile, reviews and website, so put those answers there **[T35]** | Monthly | Real photos only |
| Directories (industry and local) | Same name, address, service list | Once, then quarterly | No fake listings |
| Reviews | Ask every customer the same way | Weekly | No gating, no rewards, no written-for-them reviews |
| YouTube | 3 to 8 minute real answer to a spoke question, captions, link back. Long-form was 94% of video citations in one 2026 study **[T31]** | 2 a month | Owner or staff; no AI people |
| LinkedIn | Article or post from a person on a B2B question | 1 a week | One image, 4 to 5 word headline |
| Reddit and forums | Honest answers with disclosure | When asked | No fake accounts or planted praise |
| Local press and associations | One data point or comment | Quarterly | Facts only |
| Partners and suppliers | Listed as installer or reseller | Once | Real relationship |

Google says seeking inauthentic mentions does not help. **[P1]** Brand mentions correlated with AI Overview presence more than backlinks did in an Ahrefs study (see research/seo-aeo-creators.md). TikTok is parked. **[J]**

## 12. Five worked clusters

Made-up shapes. Fill brackets with real facts. Page types in code style are the app's (`src/lib/page-types.ts`). All **[J]**. Titles with numbers need a real count.

### 12.1 Local service: roofing in [city]

Hub: "Roofing in [city]: cost, options and how to choose" (prompt: who should I hire for a roof in [city]). Off-site: Business Profile services and real job photos.

| Spoke title | Prompt served | Type | Off-site partner |
|---|---|---|---|
| How much does a new roof cost in [city]? | roof replacement price | `pricing` | YouTube: what changes the price |
| Asphalt vs metal roof in [region] | which material | `comparison` | Supplier listing |
| Repair or replace: how to decide | is it time | `how_to` | Forum answer |
| Why is my roof leaking around the [part]? | leak help | `how_to` | Short real repair video |
| How long does a roof replacement take? | timing | `post` | Profile services and description |
| Do you need a roofing permit in [city]? | rules | `post` | Local association |
| 7 quote red flags before you sign | avoid scams | `post` | Local press comment |
| What a roof warranty covers | warranty | `glossary` | Manufacturer page |
| [n] options after storm damage, including insurance | alternatives | `alternatives` | Profile post after storms |
| How we fixed a [problem] on a [home type] | proof | `case_study` | Review request |

### 12.2 Clinic: dental implants in [city]

Hub: "Dental implants in [city]: cost, steps and who they suit". Off-site: college or board register, Business Profile. A licensed clinician reviews every page.

| Spoke title | Prompt served | Type | Off-site partner |
|---|---|---|---|
| Dental implant cost in [city] | price | `pricing` | Benefits provider listing |
| Implant vs bridge vs denture | which option | `comparison` | YouTube by the dentist |
| Who is not a good candidate | am I eligible | `post` | Profile services and description |
| What happens at each implant visit | process | `how_to` | Short office video |
| How long does healing take? | timing | `post` | Aftercare sheet |
| Does insurance or [public plan] cover implants? | coverage | `post` | Insurer directory |
| Implant risks and warning signs | safety | `post` | Association patient page |
| Alternatives if you have bone loss | alternatives | `alternatives` | Referral partner |
| Caring for an implant | upkeep | `how_to` | Hygienist clip |
| Implant words explained | terms | `glossary` | none |

### 12.3 Restaurant: private events

Hub: "Private events at [restaurant] in [city]: rooms, menus and prices". Off-site: Business Profile, event venue directory.

| Spoke title | Prompt served | Type | Off-site partner |
|---|---|---|---|
| What does a private dinner for [n] cost? | price | `pricing` | Venue directory |
| Private room vs full buyout | which booking | `comparison` | Real room photos |
| Rehearsal dinner venue in [neighborhood] | wedding groups | `post` | Local planner listing |
| Holiday party booking dates for [year] | when to book | `post` | Profile post in August |
| Menus for [dietary need] groups | dietary | `post` | Social post with own photo |
| Parking, transit and access | logistics | `post` | Map listing details |
| Deposit and cancellation, explained | policy | `post` | none |
| Office lunch catering in [area] | catering | `pricing` | LinkedIn post |
| Questions to ask before booking a room | choosing | `how_to` | Forum answer |

Schema for the business: Restaurant and Menu as well as LocalBusiness. **[J]**

### 12.4 Online store: cookware

Hub: "How to choose a [pan type]" with a comparison table and product links. Off-site: Merchant Center feed, marketplace listings.

| Spoke title | Prompt served | Type | Off-site partner |
|---|---|---|---|
| [Material A] vs [Material B] pans | which material | `comparison` | YouTube side-by-side test |
| What size pan for [n] people? | size | `post` | Product Q and A |
| Will it work on induction? | compatibility | `post` | Spec in feed |
| How to clean [material] without damage | care | `how_to` | Short demo |
| Why does food stick? | problem | `how_to` | Forum answer, disclosed |
| How long should a pan last? | lifespan | `post` | Warranty page |
| Alternatives to nonstick coatings | alternatives | `alternatives` | Creator review, disclosed |
| Price guide: what changes between [low] and [high] | value | `pricing` | Feed prices |
| What our [n]-day test showed | proof | `statistics` | Video |
| Shipping to Canada: duties and timing | buying | `post` | Help page |

### 12.5 B2B software: scheduling for cleaning companies

Hub: "Scheduling software for cleaning companies: how to choose". Off-site: software directories, LinkedIn.

| Spoke title | Prompt served | Type | Off-site partner |
|---|---|---|---|
| Scheduling software pricing for [n] staff | price | `pricing` | Directory profile |
| Software vs spreadsheets for crews | switch? | `comparison` | LinkedIn article |
| Alternatives to paper route sheets | alternatives | `alternatives` | Forum answer |
| How to move your schedule without losing jobs | migration | `how_to` | YouTube walkthrough |
| How to cut missed visits | problem | `how_to` | Customer quote with consent |
| Overtime rules for crews in [state/province] | rules | `post` | Association newsletter |
| Questions to ask before you buy | choosing | `how_to` | none |
| No-show fee policy template | template | `post` | LinkedIn post |
| What [n] schedules taught us about travel time | data | `statistics` | Trade press |
| How a [size] firm saved [hours] | proof | `case_study` | Review site request |
| Scheduling terms explained | terms | `glossary` | none |

## 13. Order and timeline

| Week | Do | Label |
|---|---|---|
| 0 | Entity map, prompt panel, baseline runs, crawler access check | [J] |
| 1-2 | Fix service page; publish price spoke | [J] |
| 3 | Comparison spoke; off-site profiles | [J] |
| 4 | Hub (links only to live pages) | [J] |
| 5-10 | One spoke a week; link each from hub and 2 older pages | [J] |
| 8 | First re-check (directional) | [J] |
| 10-12 | Gap pass: prompts still missing; add passages | [J] |
| 16 | Call: continue, change or start cluster 2 | [J] |

Robots changes reach OpenAI search in about 24 hours. **[P6]** Indexing and citation take longer and are not promised. **[J]**

## 14. Refresh rules

| Trigger | Action | Label |
|---|---|---|
| Price, rule, staff, hours change | Same day | [J] |
| Money spoke | Check every 90 days | [J] |
| Other spoke and hub | Every 6 months | [J] |
| Clicks or impressions down 30% vs prior 28 days | Check season and results page, then edit | [J] |
| Named-rate down across 4 weeks of runs | Read the sources now cited; add what is missing | [J] |
| Core update rolling | Wait until it ends | [J] |
| January 2027 update | Freshness is named; refresh money pages | [P12] |

Change substance, then the date. **[P4]**

## 15. Measure a cluster

| Metric | How | Frequency | Noise note |
|---|---|---|---|
| Mention rate | Answers naming you / all panel answers | Weekly, read 4-week | ±10 points at 80 answers **[J]** |
| Citation share | Your cited URLs / all cited URLs | Monthly | Gaps under 5-7 points are noise **[S15]** |
| Sentiment or stance | Recommended, neutral, warned against | Monthly | Read samples by hand |
| Accuracy | Wrong facts about you | Monthly | Fix at the source |
| Google AI impressions | Search Console generative AI report | Monthly | Impressions only, no clicks **[P10]** |
| Bing citations | AI Performance: cited pages, grounding queries; citation share in preview | Monthly | Microsoft calls it observational **[P8][P9]** |
| Branded search | Branded filter in Search Console | Monthly | Season affects it |
| AI referrals | Analytics referrers from AI sites | Monthly | Many answers send no click |
| Assisted leads | "How did you hear about us?" plus page path | Monthly | Small counts; use 90 days |

Report to the owner: "Named in [x] of [y] answers, up from [a] of [b]. Too early to say why." Never claim the content caused it without more than one period. **[J]**

## 16. Myths

| Myth | Reality | Evidence |
|---|---|---|
| llms.txt gets you cited | 28% of 137,210 domains had one; 97% of those files got zero requests in May 2026 | [S22]; Google: not needed [P1] |
| FAQ schema wins AI answers | Rich result gone; no proof markup alone helps | [P1][P5] |
| You must chunk pages | Not required by Google | [P1] |
| Longer is better | No preferred word count | [P4] |
| Repeat the prompt word for word | Stuffing; no special phrasing needed | [P1][P3] |
| A page per fan-out query | Scaled content risk | [P1][P3] |
| Rank yourself first in a list | Mixed: still cited sometimes, often recommends others, trust risk | [T34] |
| One screenshot proves you rank in ChatGPT | Lists almost never repeat | [S13] |
| Schema is required for AI features | Not required | [P1] |

## 17. What works

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Money spokes first | Buyer value | [J] | Price, compare, choose |
| Answer at the top | Early text cited more | [T29] | 40-60 words |
| Sub-question coverage | More fan-out matches | [S27] | Map 8-25 questions |
| Accurate profiles and directories | Local answers use them | [T32] | Quarterly audit |
| Many-run tracking | Answers vary | [S13][S14] | 4-week pooling |
| First-hand facts | Asked for by Google | [P1] | Own numbers and photos |

## 18. What does not work

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Single-run scoring | Noise | [S14] | Pool runs |
| Variant pages | Spam policy | [P3] | Table rows |
| Planted mentions | Google says not helpful | [P1] | Earn them |
| Betting on one platform | Citation mix shifts fast | [T17] | 3+ surfaces |
| Blocking search bots by mistake | Removes you from answers | [P6] | Test robots.txt |

## 19. What is trending (H2 2026)

| Trend | Date | Evidence | Do this | Likely to last [J] |
|---|---|---|---|---|
| Reddit citations fell sharply in ChatGPT | Aug 2026 | [T17] | Do not over-invest in Reddit | Unknown |
| Search Console generative AI reports for all sites | By Aug 31 2026 | [P10] | Baseline now | Years |
| Bing adds intents, topics, citation share (preview) | June 2026 | [P8] | Use topics as cluster check | Years |
| Google publishes AI optimization guidance saying SEO basics apply | 2026 | [P1] | Drop AI-only hacks | Years |
| January 2027 core update: freshness, complex questions | Announced Dec 16 | [P12] | Deepen multi-part answers | 2027 |
| ChatGPT fan-outs getting longer | to Jan 2026 | [S24] | Cover detailed cases | Changes by model |

## 20. Micro-task tree

- Setup: entity sheet; source and date per fact; crawler check; Bing Webmaster and Search Console verified
- Panel: write 20 prompts; tag intent; add variants and personas; set cities; freeze; baseline
- Fan-out: run 5 times per engine; log sources; list sub-questions; merge; map to page or passage
- Cluster plan: hub; spokes; page type; prompt per page; off-site piece per money page; order
- Page build: answer block; byline; table; sections; FAQ; schema; links; call to action
- Off-site: profile; directories; reviews; video; LinkedIn; forum answers with disclosure
- Publish: index request; IndexNow; inbound links; log date
- Track: weekly run; 4-week rate; sources gained and lost; wrong facts
- Maintain: 90-day check; 6-month check; event refresh; merge duplicates

## 21. What the app does today

Paths under `src/lib/`.

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| Cluster planner (hub + spokes from real inputs) | DONE | clusters.ts, cluster-rules.ts (3 to 6 clusters, up to 10 articles, checked titles) | Page type per article; off-site piece; prompt per article |
| Publishing order and internal links | DONE | cluster-rules.ts (nextOf, linkTargets, anchorFor, withRelated) | Older-page inbound links; links to money page |
| Fan-out simulation and sub-question map | MISSING | none | Run, extract, map |
| Entity and attribute map | PARTIAL | learning/facts.ts and facts-rules.ts keep facts (hours, price, years, services, area, phone, team and more) with a source and date; site-facts.ts reads the site; every writer uses them | Per-service attributes (who it suits, who not, time, warranty); problem, alternative and rule entities; a re-check date |
| Prompt panel | PARTIAL | questions.ts (10 or 20 questions, 4 engines, weekly), prompt-intents.ts | Variants, personas, cities, repeat runs, frozen set |
| Grounded answers | PARTIAL | ai-engines.ts uses web search; falls back to no search on tool errors (lines 193, 268, 359) and still scores it | Flag ungrounded answers and leave them out of rates |
| Sources, sentiment, share | DONE | ai-sources.ts, ai-citations.ts | Confidence range on rates |
| Crawler rules and IndexNow | DONE | ai-bots.ts, connector/handoff.ts, connector/wordpress.ts | none |
| Hub and spoke specs | PARTIAL | content.ts, content-brief.ts, page-types.ts | Hub template; key facts table; byline and checked date on customer pages |
| Off-site plan per page | PARTIAL | niche-trends.ts, social/community.ts, backlinks/ | Link each to a spoke |
| Re-check | PARTIAL | seo/topic-recheck.ts (2, 4, 8 weeks, single run) | Pooled windows |
| Search Console AI impressions, Bing AI data | MISSING | none found | Import or manual entry |
| Photos, video, expert review | HUMAN | none | Ask flow |

## 22. Top 10 to build first

1. Mark ungrounded answers and exclude them from mention rates. `ai-engines.ts`, `questions.ts`.
2. Report a 4-week pooled mention rate with a plain range; stop judging single runs. `questions.ts`, `seo/topic-recheck.ts`.
3. Grow the fact memory into the entity map: per-service attributes and a re-check date. Extend `learning/facts-rules.ts` and `learning/facts.ts`.
4. Fan-out step for each cluster: sub-questions mapped to page or passage. New `fanout.ts`; call from `clusters.ts`.
5. Page type, prompt and off-site piece on every planned article. `cluster-rules.ts`, `clusters.ts`.
6. Hub template with answer block and facts table. `content.ts`, `page-types.ts`.
7. Panel variants and served cities for money prompts. `questions.ts`.
8. Extra runs on the 5 money prompts where plan allows. `questions.ts`, `ai-measure.ts`.
9. Add links from older pages to each new spoke. `cluster-rules.ts`, `seo/link-graph.ts`.
10. Update schema advice: FAQ "expanded result" promise in `crawler.ts` line 489 and HowTo in `page-types.ts` line 29.

## 23. Ready-to-use checklist

- [ ] Every spoke maps to a real sub-question and prompt
- [ ] No two spokes answer the same question
- [ ] Each spoke has 3+ backable facts
- [ ] Answer in first 2-3 sentences
- [ ] Each section stands alone
- [ ] Byline and real checked date
- [ ] Reviewer on health, money, safety pages
- [ ] Hub links all live spokes; spoke links hub in first third
- [ ] 2+ older pages link in
- [ ] Schema matches visible text
- [ ] OAI-SearchBot, Claude-SearchBot, PerplexityBot, Googlebot, Bingbot not blocked
- [ ] Off-site partner piece named for each money spoke
- [ ] Baseline runs saved with model and date
- [ ] No claim of guaranteed rankings or citations
- [ ] No stock or web images, AI people or invented reviews

## 24. Could not verify

- Claude's search provider, from an official source.
- How many sub-queries Google AI Mode uses. One test reported about 10 on a Gemini 3 model; we did not open the original.
- That topical authority causes citations, or any ideal page count.
- A tested ideal section length for citation.
- Whether Reddit blocking crawlers caused the August drop.
- Whether page-two freshness edits change citations (no controlled test found).
- Local recommendation-rate figures seen only in summaries without a source link were left out.

## 25. Sources

All read 2026-12-21. "(summary)" means read only through a search result summary.

1. Optimizing your website for generative AI features, Google, 2026. https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
2. AI features and your website, Google. https://developers.google.com/search/docs/appearance/ai-features
3. Spam policies for Google web search. https://developers.google.com/search/docs/essentials/spam-policies
4. Creating helpful, reliable, people-first content, Google. https://developers.google.com/search/docs/fundamentals/creating-helpful-content
5. FAQPage structured data, Google, 2026. https://developers.google.com/search/docs/appearance/structured-data/faqpage
6. OpenAI crawlers. https://developers.openai.com/api/docs/bots
7. ChatGPT search, OpenAI Help (summary). https://help.openai.com/en/articles/9237897-chatgpt-search
8. New AI visibility insights, Bing Webmaster blog, 2026-06. https://blogs.bing.com/search/2026/6/New-AI-Visibility-Insights-in-Bing-Webmaster-Tools-Intents-Topics-Citation-Share-Compare/
9. AI Performance report, Bing Webmaster help (summary). https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c
10. Generative AI performance reports, Google blog, 2026-06-03. https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports
11. Anthropic and Perplexity bots, Search Engine Journal, 2026 (summary). https://www.searchenginejournal.com/anthropic-claude-bots-robots-txt-ai-decisions/568253/
12. Google Search Status Dashboard incident feed. https://status.search.google.com/incidents.json
13. AI brand recommendations are inconsistent, SparkToro and Gumshoe, 2026. https://sparktoro.com/blog/new-research-ais-are-highly-inconsistent-when-recommending-brands-or-products-marketers-should-take-care-when-tracking-ai-visibility
14. Schulte and others, "Don't Measure Once", arXiv 2604.07585, 2026-04-08. https://arxiv.org/abs/2604.07585
15. Sielinski, IQRush, arXiv 2603.08924v3, 2026-08-26. https://arxiv.org/html/2603.08924v3
16. Most cited domains, Ahrefs, 2026 (summary). https://ahrefs.com/blog/most-cited-domains-ai-overviews/
17. ChatGPT stops citing Reddit, Promptwatch, 2026-08 (summary). https://promptwatch.com/blog/chatgpt-stop-citing-reddit
18. Business websites and Gemini citations, Search Engine Land on Steady Demand, 2026 (summary). https://searchengineland.com/business-websites-gemini-citations-local-ai-search-study-485506
19. Which websites does AI trust, Peekl, 2026-10 (summary). https://peekl.io/ai-visibility/guides/which-websites-does-ai-trust
20. Topical authority and AI citations research roundup, Vizible, 2026 (summary). https://vizibleai.com/en/blog/topical-authority-ai-citations-2026-research
21. AI Overview citations and top 10, Ahrefs, 2026-03 (summary). https://ahrefs.com/blog/ai-overview-citations-top-10/
22. llms.txt study, Ahrefs, 2026-06-15. https://ahrefs.com/blog/llmstxt-study/
23. Query fan-out research report, Umoren, 2026 (summary). https://umoren.ai/en/blog/press/qfo-research-report
24. 20 million search fan-outs, Peec AI, 2026 (summary). https://peec.ai/blog/country-analysis-20-million-search-qfos
25. Query fan-out in ChatGPT, Ahrefs, 2026 (summary). https://ahrefs.com/blog/query-fan-out-chatgpt/
26. Words ChatGPT adds to fan-outs, Peec AI, 2026-04 (summary). https://docs.peec.ai/research/words-chatgpt-adds-to-fanouts
27. Query fan-out impact, Surfer, 2025-11 (summary). https://surferseo.com/blog/query-fan-out-impact
28. Internal links study, Zyppy, older (summary). https://zyppy.com/seo/internal-links-study/
29. ChatGPT citations study, ALM Corp on Indig and AirOps, 2026 (summary). https://almcorp.com/blog/chatgpt-citations-study-44-percent-first-third-content/
30. Why ChatGPT skips Google top results, Velotro, with Seer and Ahrefs 2025 figures (summary). https://velotro.com/why-chatgpt-skips-google-top-results/
31. Where AI search gets answers, Breef roundup of Semrush, BrightEdge, Otterly, 2026 (summary). https://www.breef.com/breefingroom/articles/where-ai-search-gets-answers-reddit-youtube-linkedin
32. AI local recommendation factors, Cheers, 2026 (summary). https://www.cheers.tech/geo-academy/ai-local-recommendation-factors-2026
33. Do AI assistants prefer fresh content, Ahrefs, 2025 (summary). https://ahrefs.com/blog/do-ai-assistants-prefer-to-cite-fresh-content/
34. Google and self-promotional listicles, Search Engine Land, 2026-02 (summary). https://searchengineland.com/google-cracking-down-self-promotional-best-of-listicles-468227
35. Google Q&A replaced by Ask Maps, BrightLocal, 2026 (summary). https://www.brightlocal.com/learn/google-business-profile/optimization/google-q-and-a
