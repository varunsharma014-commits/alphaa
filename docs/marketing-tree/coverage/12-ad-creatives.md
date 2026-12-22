# Guide 12: Ad creatives

Researched 2026-12-21. Covers ad images and video for Meta, Google and LinkedIn: systems, specs, diversity, fatigue, formats, layouts, testing, policy, metrics, brief. Skips ad headline and body copy (Guides 13 and 14), account setup, bidding and targeting (coverage/05), creator hiring formats (research/paid-ads-creators.md sections 3, 4b, 4c, 5), and image basics such as color and type (Guide 11).

Labels: [P] platform stated. [S] study with a named sample. [T] practitioner or vendor claim. [J] our judgement. [P3] means platform source 3 in section 25. Vendor data shows correlation, not cause. "Search only" in the sources means we saw a search summary, not the full page.

## 1. The short version

- The creative now does much of the targeting. Meta's retrieval system picks from tens of millions of ads, so give it different ads, not copies. [P1] [P3]
- Meta groups ads that share a key visual or theme as versions of one creative. A new button or color is not a new idea. [P3]
- At small budgets, run one campaign, one ad set, 3 ads with 3 different ideas. [J] from [P11]
- Most small businesses cannot reach about 50 conversions a week. "Learning limited" is normal at $20 to $100 a day. [P11] [J]
- Build three sizes per idea: 4:5, 9:16 and 1.91:1 (plus 1:1 for Google and carousels). [P6] [P7] [P20]
- Vertical ads: nothing important in the top 14%, bottom 35% or 6% sides. [P7]
- Do not put text on Google search or display images. [P16] [P17]
- In video, show the subject and brand inside 5 seconds, caption everything, end on one action. [P18] [J]
- Do not judge an ad before 1,500 impressions and about $60 on Meta, or about $250 on LinkedIn (app playbook thresholds). [J]
- Refresh on falling results, not on the calendar. Watch frequency, click rate and cost per result together. [P13] [T44]
- Switch AI enhancements off unless the owner previews and approves each result. Set them explicitly; some are on by default. [P9]
- Real customers, real staff, real work only. No AI people, stock photos or invented testimonials (owner rule).
- Every ad has one CTA, and the landing page repeats the ad's promise and picture. [J]
- ROAS is the number one metric. Use cost per lead where there is no sales value. Never promise results.

## 2. How the three systems treat creative

### 2.1 Meta (Andromeda, GEM, Advantage+)

| Fact | Label |
|---|---|
| Andromeda (announced December 2024) is the first filtering step: tens of millions of ads down to a few thousand candidates | [P1] |
| Meta reported +6% recall and +8% ad quality in selected segments | [P1] |
| In October 2026 Meta said the system scores over 1 billion ads a second and reported +2.4% conversions on Facebook since 2025 | [P2] |
| Advantage+ creative: 22% higher ROAS for first-time users (Meta's figure) | [P1] [P3] |
| Meta's image generation: +11% click rate, +7.6% conversion rate (Meta's figure) | [P3] |
| Meta says vary theme, message and visuals | [P4] |
| Meta is testing fatigue and creative similarity flags | [P3] |

GEM is Meta's ranking model family. We did not read a GEM source this session, so no claims about it here.

What it means [J]: the ad is a signal about who should see it. A price ad finds price shoppers. A "how we do it" ad finds careful buyers. Ten near-copies give the system one signal.

### 2.2 Google

| Campaign | What it builds from | Creative need | Label |
|---|---|---|---|
| Performance Max | your text, images, logos, video, plus feed | many assets per ratio; wait 2-3 weeks before replacing low performers | [P15] |
| Demand Gen | images, carousels, video on YouTube, Discover, Gmail | 4 ratios; video 5 seconds or longer | [P19] |
| Responsive display | images, headlines, descriptions | clean images, little or no text | [P17] |
| Search image assets | images beside text ads | no text or logo overlays | [P16] |
| YouTube and Shorts | video | ABCD: attention, branding, connection, direction | [P18] |

If a Performance Max asset group has no video, Google may make one. [P15] Upload your own so you control it. [J]

### 2.3 LinkedIn

| Fact | Label |
|---|---|
| Single image, video, carousel, document and thought leader ads are the main feed formats | [P20] [P21] [P22] |
| Thought leader ads sponsor a person's real post (text, image, video, article) | [P22] |
| Vendor data puts thought leader ads far ahead on click rate (section 16) | [T46] |

We read no 2026 LinkedIn engineering note on creative ranking. Do not claim how its model weighs creative.

## 3. Spec tables

### 3.1 Meta

| Placement | Make | Length | File | Safe zone | Label |
|---|---|---|---|---|---|
| Feed image | 1440x1800 (4:5), min width 600 | n/a | JPG, PNG, 30 MB | 96 px at 1080 scale | [P6] [J] |
| Feed video | 1440x1800 (4:5) | keep 15-30 s | MP4, MOV, H.264; captions recommended | 10% edges | [P6] [J] |
| Reels image | 1440x2560 (9:16), min width 500 | n/a | JPG, PNG, 30 MB | top 14%, bottom 35%, sides 6% | [P7] |
| Reels video | 1440x2560 (9:16) | 0 s to 15 min allowed; we use 6-30 s | MP4, MOV, 4 GB; H.264; AAC 128 kbps+ | top 14%, bottom 35%, sides 6% | [P8] |
| Carousel, feed | 1080x1080 (1:1), 2-10 cards | video cards 1 s to 240 min | JPG, PNG 30 MB; video 4 GB | 96 px | [P10] |

Reels ads cannot use licensed music, GIFs, camera effects or product tags. Use original audio or royalty-free tracks. [P8]

At 1080x1920 the 14/35/6 zone means: top 269 px, bottom 672 px, sides 65 px. Safe box x 65-1015, y 269-1248.

### 3.2 Google

| Asset | Size | Count | File | Label |
|---|---|---|---|---|
| Landscape image | 1200x628 (min 600x314) | PMax 4-20 | JPG, PNG, 5,120 KB | [P15] |
| Square image | 1200x1200 (min 300x300) | PMax 4-20 | same | [P15] |
| Portrait image | 960x1200 (min 480x600) | PMax 2-20, optional | same | [P15] |
| Vertical image (Demand Gen, display) | 1080x1920 or 900x1600 | as offered | same | [P17] [P19] |
| Square logo | 1200x1200 (min 128) | 1-5 | same | [P15] |
| Wide logo | 1200x300 (min 512x128) | optional | same | [P15] |
| PMax video | 16:9, 9:16, 1:1 | at least 1, max 15 | 10-60 s | [P15] |
| Demand Gen video | 16:9 1920x1080, 1:1, 4:5 1080x1350, 9:16 | as offered | 5 s or longer; under 10 s not eligible in-stream | [P19] [P12] |
| Demand Gen carousel | one ratio throughout | 2-10 cards | | [P19] |
| Shorts | 9:16 | | under 60 s recommended, up to 3 min; keep clear top 10%, bottom 25%, right 10% | [P18] |

Keep key content in the center 80% of images. [P16]

### 3.3 LinkedIn

| Format | Size | Length or count | File | Label |
|---|---|---|---|---|
| Single image | 1200x628, 1200x1200, 720x900 (4:5 is mobile only) | | JPG, PNG, GIF; 5 MB | [P20] |
| Video | 1920x1080, 1:1, 1080x1350, 9:16 | 3 s to 30 min; 15-30 s suggested | MP4; 75 KB to 500 MB (an older help page says 200 MB) | [P23] |
| Carousel | 1080x1080 | 2-10 cards, no video | JPG, PNG, static GIF; 10 MB each | [P24] |
| Document | PDF, PPT, DOC | up to 300 pages; under 10 suggested | 100 MB; lead gen needs PDF | [P21] |
| Thought leader | the source post's image or video | | must meet image or video ad specs | [P22] |

An image under 401 px wide shows as a small thumbnail. [P20]

## 4. Creative diversity: what counts as different

Meta separates iteration (same visuals, say a different CTA) from diversification (a different look, storyline, message or format). [P3]

| Change | Counts as new? | Label |
|---|---|---|
| Button text, border color, font | no | [P3] [J] |
| Same photo, new headline | no, mostly | [J] from [P3] |
| Same script, new first 3 seconds | partly; good hook test | [J] |
| Price angle to proof angle with new visual | yes | [P4] |
| Static to founder video | yes | [P3] |
| Studio product shot to phone demo | yes | [J] |
| Different person on camera telling a different story | yes | [J] |

A diversity test a person or code can run. Two ads are different when at least 2 of these 4 differ [J]:
1. Concept (pain, outcome, proof, comparison, demo, story, founder, customer voice, price).
2. Main visual (different subject or scene).
3. Format (static, video, carousel).
4. Speaker or viewpoint.

The app already has those 9 concepts (`src/lib/ad-strategy/concepts.ts`).

## 5. How many ads, and when to refresh

| Daily budget | Ad sets | Live ads | New ideas per month | Label |
|---|---|---|---|---|
| $20 | 1 | 3 | 1-2 | [J] |
| $50 | 1 | 3-4 | 3-4 | [J] |
| $100+ | 1-2 | 4-6 | 6-8 | [J] |

- Meta publishes no official number of ads per ad set. [P3]
- Meta gives a formula for ad sets: weekly budget divided by (cost per result x 50). [P11]
- One vendor account spending $200 a day with 55 ads saw spend pile into one ad (see research/paid-ads-creators.md). More ads do not mean more testing.
- Large brands post far higher volumes (one Meta example went from 3-4 to about 50 new ads a week). [P4] Do not copy that at small budgets. [J]

## 6. Fatigue: signals and thresholds

Meta says falling performance with rising frequency suggests fatigue, and gives no threshold on the help page. [P13]

| Evidence | Finding | Label |
|---|---|---|
| Meta developer docs | consider refresh around frequency 3-4; rotate every 2-4 weeks (from games guidance) | [P14] |
| 368 creatives, 15 online brands, 48.45M impressions, April to August 2026 | click rate down 5.5% in first 250k impressions; cost per acquisition up 19.6% by 500k-1M; 80% of ads never reached 100k impressions; median run 18 days | [T43] |
| 10 high-spend US accounts, $22M, July to October 2026 | click rate softened past frequency 2-2.5; about 15% below typical at 2.5-4; no sharp break point | [T44] |

Sources differ (2-2.5 versus 3-4). Use two levels [J]:

| Level | Trigger (last 7 days against first 7 days) | Action |
|---|---|---|
| Watch | frequency 2.5+ and link click rate down 15%+ | start making the next idea |
| Act | frequency 3+ and click rate down 30%+, or cost per result up 40%+ | add a new concept; pause the old one only after the new one delivers |

The "Act" numbers match the app (`src/lib/metaads/rules.ts` line 156). The app logs a note and never pauses (`metaads/fatigue.ts`). Keep it that way.

Also check: 50+ results needed for a stable cost trend; below 10 results a week, one bad day is noise. [J] Small local audiences hit high frequency fast, so plan refreshes by frequency, not weeks. [J]

## 7. Formats head to head

| Format | Best for | Evidence | Verdict [J] |
|---|---|---|---|
| Static image | offer, price, one point; cheapest to vary | vendor hit rates on about 550K Meta ads put simple text-style statics high (11.6%) (app playbook, vendor data) | start here |
| Carousel | several products, steps, before and after sets | Buffer (52M+ posts) and Socialinsider (35M) show more organic engagement; organic is not ads [T45] | use for catalogs and steps |
| Short video | showing work, demos, people | hit rates vary; needs production | one per month minimum |
| UGC style (real customer or staff, phone) | trust, service results | creator evidence in research file | real people only, with consent |
| Founder or owner video | local and B2B trust | no controlled study found | high value, low cost |
| Demo (screen or hands) | software, products, trades | app playbook: demo 8.11% hit rate (vendor) | strong for "how it works" |
| Testimonial | proof stage | no sourced lift figure | real, dated, permitted quotes only |
| Catalog | online stores with 4+ products | Meta product extensions exist [P9] | yes for retail |
| Partnership ads | creator or partner handle | Meta-attributed: 19% lower cost per acquisition, 13% higher click rate (via eMarketer); agency study against licensed UGC: +19% click rate, +10% conversion rate, -5% CPA, but Stories CPA +25% [T35] [T36] | test when you have a real partner |
| LinkedIn document | B2B guides, checklists | 0.43% median click rate, close to single image 0.42% [T46] | good for reading depth |
| LinkedIn thought leader | B2B founder or expert posts | 2.68% median all-click rate; landing page clicks about 0.46% [T46] | best LinkedIn test, but judge on site clicks and leads |

ZenABM data: 161,256 ads, 211 companies. Another vendor reports thought leader 1.12% and document 0.94%. Definitions differ. Judge on your own cost per lead. [T46]

## 8. Video, second by second

### 8.1 15 seconds (default)

| Time | Screen | Sound and text |
|---|---|---|
| 0.0-1.5 | the problem or result, close up, moving | caption the hook, 4-5 words |
| 1.5-3 | face or hands of the real person; brand visible (logo, truck, sign, screen) | say what this is |
| 3-9 | show how: 2-3 cuts | one point per cut |
| 9-12 | one proof: real number, real review, real result | on-screen |
| 12-15 | end card | CTA spoken and written |

### 8.2 30 seconds

0-3 hook and brand; 3-8 who it is for and the problem; 8-20 demonstration in 3 steps; 20-25 proof; 25-30 offer and end card. [J]

### 8.3 6 to 10 seconds cutdown

0-2 result; 2-6 how; 6-10 CTA. The app playbook already asks for 15-25 s plus a 6-10 s cut.

### 8.4 Rules

| Item | Rule | Label |
|---|---|---|
| First 5 seconds | earn attention; show the brand. Google reports +4% conversions for brand in first 5 s (US, July 2026) | [P18] |
| Shots | 2 or more in first 5 seconds | [P25] |
| Sound | design for off, reward on. LinkedIn video autoplays silent | [P23] [J] |
| Voice and supers | human voice and on-screen text help | [P18] |
| Captions | 2-4 words at a time, white with dark stroke, 70-90 px at 1080 wide, y 1000-1150 | app playbook [J] |
| Caption highlight | one yellow (#FFD400) word on dark stroke; contrast 14.7:1 on black, 1.4:1 on white | computed |
| Loudness | about -14 LUFS | app playbook [J] |
| Frame rate | 30 fps fixed; under 30 for LinkedIn pages that require it | [P8] [P23] |
| End card | 4-5 s in a 25-30 s video, about 3 s in a 15 s one: offer in 4-5 words, CTA, logo, inside safe box | [J] |
| LinkedIn captions | SRT file, or burned in | [P23] |

Length by placement [J]: Reels, Stories, Shorts 9-20 s. Feed 15-30 s. In-stream and LinkedIn 15-30 s. Skippable YouTube 15-30 s with the point made before second 5.

## 9. Static ad layouts (1080x1350; for 9:16 keep all inside x 65-1015, y 269-1248)

Image headline is 4-5 words. The CTA is the platform button. An on-image CTA pill is off by default, to respect the headline rule. All positions [J].

| Layout | Composition (x,y,width x height) | Good headline shape | Bad | Use |
|---|---|---|---|---|
| Offer card | solid color; accent bar 96,200,88x10; headline 96,260,888x420 at 120 px; photo strip 0,740,1080x460; logo 96,1230 | "[Service] for [price] flat" | "Amazing deals inside" | price known |
| Problem photo | full photo; solid block 0,900,1080x450; headline 96,950,888 at 96 px | "[Problem] before winter hits" | five bullets on photo | local service |
| Proof card | headline top 96,96; real review text as image only if it is 1 short line, else use the caption; name and date 36 px | "Rated by [real number] neighbors" | invented quote | clinic, restaurant, trades |
| Before and after | 2 equal panels 888x400 at y 320 and y 760; labels on solid tags | "Same [room], one day" | different angles or light | home, cleaning, detailing |
| Product hero | product 60-70% of frame on plain color; headline 96,96 | "Fits [use], ships [days]" | collage | online store |
| Screenshot demo | headline 96,96; phone or screen 140,360,800x900; one accent ring | "[Task] in [number] taps" | full desktop, tiny text | software |
| Comparison | two columns 432 wide, 3 rows max, ticks plus words | "[Option A] or [option B]" | naming or attacking a rival | considered buys |
| Owner photo | owner at work, eyes to camera or task; headline on block | "Meet your [city] [trade]" | stock model | trust |

Google versions of these: photo only, no words, no logo. [P16]

## 10. Concept by awareness stage

| Stage | Person thinks | Concept | Format | CTA | Where |
|---|---|---|---|---|---|
| Unaware | nothing is wrong | warning sign, surprising true fact | short video | Learn more | Meta, YouTube |
| Problem aware | "this is annoying" | pain, shown | video, problem photo | Learn more | Meta |
| Solution aware | "who does this?" | how we do it, demo | video, carousel, document | See how | Meta, Demand Gen, LinkedIn |
| Product aware | "are you any good?" | proof, comparison, founder | testimonial, comparison | Get quote | retargeting |
| Ready | "what does it cost?" | price, offer, availability | offer card, search text ad | Book, Call, Shop | Search, retargeting |

All [J]. At $20 a day, start at product aware and ready.

## 11. Concept by business type

| Business | First 3 concepts | Formats | Avoid | Platforms first |
|---|---|---|---|---|
| Local service | price, pain, before and after | problem photo, owner video | stock vans | Meta, Google Search |
| Clinic | what to expect, meet the provider, booking ease | real staff video, checklist | before and after for weight or wrinkles; "are you" lines | Google Search, Meta |
| Restaurant | dish close-up, how it is made, this week's item | vertical video, photo | menu as image | Meta, Google Business (organic) |
| Retail shop | new arrival, staff pick, local pickup | carousel | sale stickers everywhere | Meta |
| Online store | product in use, real review, comparison | catalog, video, carousel | white-label stock shots | Meta, PMax |
| B2B and software | one-task demo, founder view, one number | thought leader, document, screenshot | abstract 3D art | LinkedIn, Google Search |

All [J].

## 12. Automatic enhancements (Meta)

Set in `degrees_of_freedom_spec.creative_features_spec` with `OPT_IN` or `OPT_OUT`. `standard_enhancements` is deprecated since API v22.0. AI features must be created paused and previewed. [P9]

| Feature | Recommendation [J] | Why |
|---|---|---|
| adapt_to_placement (default opt-in [P9]) | OFF until you supply 9:16 and 4:5; then optional | crops can cut headline |
| add_text_overlay | OFF | breaks headline rule |
| creative_stickers | OFF | unapproved claims |
| image_templates (AI) | OFF | changes design |
| image_background_gen (AI) | OFF | invents places |
| image_uncrop, video_uncrop (AI) | OFF for people and work photos; preview for product shots | invented pixels |
| image_animation (AI) | OFF | odd motion |
| image_touchups | preview only | may crop |
| image_brightness_and_contrast | ON is low risk | small change |
| video_auto_crop | OFF if captions are burned in | cuts text |
| video_filtering | preview | color shift |
| text_optimizations | OFF unless owner approves all text | moves text between fields |
| description_automation | OFF for regulated trades | unapproved text |
| enhance_cta | preview | adds phrases |
| text_translation, image_text_translation, translate_voiceover | OFF unless a fluent person checks | wrong French or Spanish |
| inline_comment | OFF for regulated trades | shows a comment on the ad |
| product_extensions | ON for stores with a clean catalog | adds products |
| music | OFF unless chosen | brand fit; send empty audio list |

Evidence against blanket opt-out: Meta reports 22% higher ROAS for first-time Advantage+ creative users. [P3] That is Meta's own figure across a bundle. Keep our default off for safety, and test one low-risk feature at a time. [J]

Google: check the automatically created asset and video settings in each campaign, and upload your own video. [P15] [J]

## 13. AI-made creative

| Rule | Label |
|---|---|
| Meta may label ads created or significantly edited with AI "AI info"; minor edits are exempt; third-party AI detection since June 1, 2026 | [P26] |
| Social issue and political ads need self-disclosure on Meta | [P26] |
| Google lets advertisers add AI labels (July 2026) and may label its own tools' output; election ads keep the synthetic content checkbox | [P27] |
| LinkedIn shows a C2PA content credentials icon | [P28] |
| Purely AI works likely get no US copyright (Supreme Court declined review, March 2026) | [P29] |

Our rules (owner and [J]): no AI people, voices posing as customers, fake places, or fake results. AI is fine for background cleanup, resizing and drafts a person checks. Never make an AI image of "our work".

## 14. Policy traps that block creatives

| Trap | Meta | Google | LinkedIn | Safe version |
|---|---|---|---|---|
| Personal attributes | no asking or implying the viewer's race, religion, age, health, money trouble, etc. "Do you have diabetes?" fails; describing the service is fine [P30] | health and other sensitive interests cannot be targeted with your own audiences [P31] | no discrimination or sensitive targeting [P32] | "[Service] for [condition], [city]" |
| Before and after | no side by side for weight loss (fitness class exception) or wrinkle treatments; cosmetic procedures allowed without negative self-image [P33] | not reviewed this session | no before and after weight loss or exaggerated beauty results [P34] | show process, room, staff |
| Body focus | no fat pinching; 18+ for diet, weight, cosmetic [P33] | | medical ads not to under 18 [P34] | full, respectful shots |
| Time-framed results | needs qualifiers [P33] | | no misleading health claims [P34] | describe the service |
| Housing, jobs, credit | declare special ad category (app does) | US and Canada: no age, gender, marital or parental status, or ZIP targeting [P31] | certify before age or gender targeting [P32] | declare first, then build |
| Text on image | allowed, no 20% limit since 2020 [T37] | search images: no overlays; display: avoid [P16] [P17] | allowed | clean crop for Google |
| Landing page | reviewed | reviewed [P31] | reviewed | match the ad; no hidden terms |

Exempt from Meta's before and after rule: fitness clubs, food, makeup, teeth whitening. The page showed two versions of the wording, so check it before a clinic campaign. [P33]

Finance, alcohol, gambling and cannabis have extra rules we did not review.

## 15. Testing by budget

### 15.1 The math

Conversions per week = daily budget x 7 / cost per result. To reach Meta's 50 [P11]:

| Daily budget | Weekly | Cost per result needed for 50 |
|---|---|---|
| $20 | $140 | $2.80 |
| $50 | $350 | $7 |
| $100 | $700 | $14 |

So do not split small budgets. Meta's Peak Season 2026 post said ad sets under the threshold ran about 28% more expensive per purchase. [P11]

### 15.2 Plan

| Budget | Setup | Test one thing | Read after | Kill rule | Winner rule |
|---|---|---|---|---|---|
| $20/day | 1 campaign, 1 ad set, 3 concepts, static | concept | 14 days | $60+ and 1,500+ impressions with click rate under 0.6% | lowest cost per lead with 5+ leads; call it "leading", not proven |
| $50/day | 1 ad set, 3-4 ads, add one video | concept, then hook | 10-14 days | same, or 2x target cost with no result | 10+ results and 20% cheaper |
| $100+/day | 1 test ad set plus 1 proven, 4-6 ads | concept, format, hook in turn | 7-14 days | same | 20-30 results per ad before trusting differences |

All thresholds [J], built on the app playbook (kill under 0.6% link click rate, scale at 1%+, ROAS under 1x kill, 2x+ scale).

- Change nothing for 5-7 days. [J]
- Raise budget about 20% every 3-4 days (vendor practice cited in the app playbook). [J]
- Move the winner, do not edit it; editing restarts learning. [J]
- Spend splits unevenly inside an ad set, so a low-spend ad is untested, not a loser. [J]
- Use each platform's A/B test tool when a true answer matters. [J]
- LinkedIn under $50 a day buys few clicks; run 2 ads and judge after about $250. [J]

## 16. Metrics and benchmarks

| Metric | Formula | App threshold (kill / scale) | Outside benchmark |
|---|---|---|---|
| Hook rate (thumbstop) | 3-second views / impressions | under 20% / 30%+ | median 20.9% across 479 video ads, 17 US accounts, $10.1M, June to August 2026 [T38]; 25.44% average across 88,329 ads, H1 2026 (search only) [T39] |
| Hold rate, app | 15-second views / 3-second views | under 15% / 25%+ | none comparable |
| Hold rate, Biddy | ThruPlays / impressions | | median 4.6% [T38] |
| Link click rate | link clicks / impressions | under 0.6% / 1%+ | LinkedIn single image 0.42% all clicks [T46] |
| Google search click rate | clicks / impressions | n/a | 6.64% average, updated June 2026 [T40]; another vendor says 3-5% [T41] |
| Google search conversion rate | conversions / clicks | | 8.18% [T40] |
| Google search cost per lead | spend / leads | | $66.69 [T40] |
| CPC | spend / clicks | | $5.42 [T40] against $2-4 [T41] |
| Meta CPM | spend / 1,000 impressions | | median $18.73 [T38] |
| CPA | spend / results | 2x target with none | |
| ROAS | tracked revenue / ad spend | under 1x / 2x+ | break-even ROAS = 1 / gross margin [J] |

Cautions:
- "Hold rate" has two definitions. Always store the formula with the number. [J]
- In the Biddy sample, CPM explained about 20% of cost per purchase differences and click rate almost none. Do not optimize for clicks. [T38]
- LinkedIn all-click rates include profile and "see more" clicks. Use landing page clicks. [T46]
- Benchmarks are averages across unlike businesses. Your own last 30 days is the real bar. [J]

## 17. Landing page match

| Item | Ad and page must share | Label |
|---|---|---|
| Promise | same words in the page headline | [J] |
| Offer and price | visible without scrolling | [J] |
| Picture | same photo or same subject | [J] |
| CTA | same verb on the button | [J] |
| Speed | loads fast on a phone | [J] |
| Form | 6 fields or fewer (app flags more than 6) | code |
| Distractions | few menu links (app flags more than 6) | code |
| Policy | claims, terms and privacy link present | [P31] [J] |

`landingMatch` exists in `src/lib/ad-strategy/concepts.ts` but is not wired into launch (coverage/05 update 2026-12-15).

## 18. Naming and brief

### 18.1 Names

- Campaign: `[goal]_[offer]_[area]_[yyyymm]`. Example: `leads_[service]_[city]_202612`
- Ad set: `[audience]_[placements]_[daily budget]`. Example: `broad-25mi_auto_20`
- Ad: `[concept]_[format]_h[hook number]_[ratio]_v[version]`. Example: `price_static_h2_4x5_v1`
- Put the ad name, slugged, in `utm_content` (`src/lib/utm.ts` turns underscores into hyphens). Also keep the platform ad ID.
- Never put customer names or health terms in names or URLs. [J]

Today the app names campaigns by business, goal and date, and ads "ad 1", "ad 2" (`metaads/graph.ts` line 280). That cannot show which concept won.

### 18.2 Brief template

```
Goal (one number):            [leads | sales] at [target cost] or ROAS [x]
Offer:                        [what, price, real limit if any]
Audience and stage:           [who], [stage from section 10]
Concept:                      [one of 9]
Single point:                 [one sentence]
Image headline (4-5 words):   [ ]
Proof (real, dated, source):  [ ]
CTA button:                   [ ]
Format and ratios:            [static | video | carousel], 4:5, 9:16, 1.91:1
Assets:                       [library files], consent: [yes/no]
Video beats (if any):         0-3 / 3-9 / 9-12 / 12-15
Landing page:                 [URL], matching line: [ ]
Policy flags:                 [special category? health?]
AI used:                      [none | what]
Name:                         [per 18.1]
Judge on:                     [date], after [impressions] and [spend]
```

## 19. What works, what does not, what is trending

### What works

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Distinct concepts | more signals to the system | [P3] [P4] | 3 different ideas |
| Vertical versions | fits Reels and Stories | [P7] | make 9:16 separately |
| Early brand and subject | memory and action | [P18] | first 5 s |
| Real people and partners | trust; partnership data | [T35] | consented staff and customers |
| Few ad sets | more data per set | [P11] | one ad set |
| Matched landing page | fewer lost clicks | [J] | repeat promise and photo |

### What does not work

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Color or button variants as "tests" | counted as the same creative | [P3] | change the idea |
| Many ads on a tiny budget | spend concentrates | research/paid-ads-creators.md | 3 ads |
| One ad forever | fatigue | [P13] [T44] | two-level watch |
| Text posters on Google image slots | policy | [P16] | clean photo |
| Square only | weak in vertical placements | [P7] [J] | three ratios |
| Editing a winner daily | restarts learning | [P11] [J] | copy, then change |
| "Are you struggling with..." | personal attributes | [P30] | name the service |

### Trending (second half 2026)

| Item | Why | Evidence | Do this | How long [J] |
|---|---|---|---|---|
| Video made from static images in Meta tools | generally available | [P5] (search only) | preview; prefer real clips | permanent |
| Partnership and creator-handle ads | platform push | [P4] [T35] [T36] | one real partner | 2+ years |
| Phone-native, unpolished video | reaction to AI gloss | [T42] | film on site | 1-2 years |
| Screenshot and notes-app statics | looks organic | [T42] | real content only | 6-12 months |
| Thought leader ads | strong vendor numbers | [T46] | sponsor the owner's best post | 1-2 years |
| AI-labeled ads | rules and detection | [P26] [P27] | disclose; keep real media | permanent |

Wearing out [J]: the fake iPhone message thread, "POV:" openers on everything, AI voiceover over stock clips, green-screen reaction over an article, giant yellow arrows, fake countdown timers (also banned by our rules), generic "3 reasons why" carousels.

TikTok is parked. Vertical masters made here can be reused there later.

## 20. Micro-task tree

- Brief: set goal; set offer; pick stage; pick concept; collect proof; flag policy
- Assets: search library; check consent; check size; request missing shot
- Concept set: draft 3; run diversity test; approve
- Static: choose layout; render 4:5; render 9:16; render 1.91:1; make text-free Google crop
- Video: write hook variants; script beats; film or pick clip; cut 15 s and 6 s; caption; loudness; end card
- Carousel and document: split points; render cards; export PDF
- Quality: safe zone; contrast; weight; claims; policy words; AI origin
- Build: name; set UTMs; set enhancement flags; attach per placement; create paused; preview every placement
- Landing: compare promise, offer, picture, CTA; check form and speed
- Launch: owner approval; turn on; lock edits 7 days
- Read: pull hook, hold, link click rate, conversion rate, CPA, ROAS; apply minimums
- Decide: keep, watch, kill, scale; record why
- Refresh: detect fatigue; queue next concept; retire old

## 21. What the app does today

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| Concepts and hooks | PARTIAL | `ad-strategy/concepts.ts` (9 concepts, 3-5 picks, 3 hooks), wired in `generate.ts` | diversity test across live ads |
| Static review | DONE | `ad-strategy/creative.ts`, `creative/checks.ts` | |
| Ad image sizes | PARTIAL | `metaads/plan.ts` line 148 asks for images with no format, so square | 4:5, 9:16, 1.91:1 sets |
| Placement assets | MISSING | `metaads/graph.ts` line 284 sends one `link_data` image | `asset_feed_spec` placement rules |
| Video ads | MISSING | scripts only; no `video_data` | upload, caption, end card |
| Carousel, catalog, partnership, document | MISSING | none found in `metaads/`; LinkedIn uses standard update | builders |
| Enhancement control | MISSING | no `degrees_of_freedom_spec` in `graph.ts` | explicit opt in and out, preview |
| Safe zones | PARTIAL | `playbook.ts` line 48, `concepts.ts` line 40, `image-formats.ts` line 24 disagree | one shared ad zone |
| Policy checks | PARTIAL | `concepts.ts` `policyIssues` | image checks (before and after), Google text rule |
| Google image rule | MISSING | `concepts.ts` line 47 allows text up to 20% | require text-free |
| Landing match | PARTIAL | `landingMatch` built, not wired | block or warn at launch |
| Fatigue | DONE | `metaads/rules.ts` 156-205, `fatigue.ts` | watch level, concept queue |
| Thresholds | PARTIAL | `playbook.ts` lines 70-90 | enforce minimum spend before any verdict in code |
| Hook and hold metrics | MISSING | only in playbook text | pull video fields, store formulas |
| Naming and UTMs | PARTIAL | `utm.ts`; names "ad 1" | structured names |
| Special categories | DONE | `metaads/plan.ts` | |
| Other platforms | PARTIAL | `linkedin-ads/`; Google PMax, Demand Gen, YouTube missing (coverage/05) | |
| Approval | HUMAN | ads built paused | |

## 22. Top 10 to build first

1. Three ratios per ad, attached per placement. `metaads/plan.ts`, `metaads/graph.ts`, `image-variants.ts`.
2. One shared ad safe zone. `image-formats.ts`, used by `playbook.ts` and `concepts.ts`.
3. Explicit enhancement flags with preview. `metaads/graph.ts`.
4. Structured ad names carrying concept, format, hook. `metaads/graph.ts`, `utm.ts`.
5. Text-free Google images and fix the 20% line. `ad-strategy/concepts.ts`, `image-variants.ts`.
6. Verdict gate: no kill or winner before minimum spend and impressions. `ad-strategy/run-rules.ts`.
7. Wire `landingMatch` into launch. `metaads/plan.ts`.
8. Diversity check before launch and on refresh. `ad-strategy/concepts.ts`, `metaads/fatigue.ts`.
9. Short video builder from real library clips. `creative/reel.ts`, `library/pick.ts`.
10. Video metrics (3-second, 15-second views) with formulas. `metaads/report.ts`, `metaads/sync.ts`.

## 23. Ready-to-use checklist

| # | Check | Pass when |
|---|---|---|
| 1 | Goal | one metric and target written |
| 2 | Concepts | 3 ads differ on 2+ of concept, visual, format, speaker |
| 3 | Ratios | 4:5, 9:16, 1.91:1 (and 1:1 where needed) |
| 4 | Safe zone | vertical text inside x 65-1015, y 269-1248 |
| 5 | File | within section 3 type, size and length |
| 6 | Headline | 4-5 words on image |
| 7 | Google images | no text, no logo |
| 8 | Video | subject in 1.5 s, brand in 5 s, captions, end card |
| 9 | Audio | no licensed music in Reels |
| 10 | CTA | exactly one, button matches page |
| 11 | Truth | every number and quote has a source and consent |
| 12 | People | real, consented; no AI people |
| 13 | Policy | no personal attribute lines; health and special category checked |
| 14 | AI | origin recorded; disclosure set |
| 15 | Enhancements | each set on or off; previewed |
| 16 | Landing | promise, price and picture match; loads on phone |
| 17 | Name and UTM | follow section 18 |
| 18 | Status | created paused; owner approved |
| 19 | Judging | date, impressions and spend minimums written |
| 20 | No promises | no guaranteed results, best or #1 |

## 24. Could not verify

- Any official Meta figure for ads per ad set, or a fixed fatigue frequency.
- GEM details, and how LinkedIn's model weighs creative.
- Meta's special ad category targeting limits on an official page this session (the app code declares them).
- Full text of Meta's AI label help page.
- Google before and after rules, and finance, alcohol, gambling and cannabis rules on any platform.
- Canada-specific advertising law (Competition Act, Quebec language rules) and FTC endorsement rules. Not researched; get legal review for testimonials.
- Controlled tests of founder video or UGC against static for small businesses.
- A direct page for the Billo hook rate figure.
- Thought leader ad file specs.
- LinkedIn video size cap (500 MB or 200 MB) and carousel intro text limit.
- Vendor statement that about 1 in 20 ads wins (app playbook).

## 25. Sources

All read 2026-12-21.

1. Meta Andromeda, Meta Engineering, 2024-12-02. https://engineering.fb.com/2024/12/02/production-engineering/meta-andromeda-advantage-automation-next-gen-personalized-ads-retrieval-engine/
2. Andromeda GPU co-design, Meta Engineering, 2026-10-28. https://engineering.fb.com/2026/10/28/ml-applications/meta-andromeda-next-gen-ads-retrieval-gpu-co-design/
3. Demystifying creative diversification, Meta for Business, 2025-12-16. https://business.meta.com/news/demystifying-creative-diversification/
4. The creative advantage, Meta for Business, 2025-04-22. https://business.meta.com/news/the-creative-advantage-unlocking-the-power-of-diversification-with-meta-andromeda/
5. Advertising Week New York 2026, Meta for Business, 2026 (search only). https://business.meta.com/news/advertising-week-new-york-2026/
6. Facebook Feed image and video specs, Meta Ads Guide, current (search only). https://www.facebook.com/business/ads-guide/update/image
7. Instagram Reels image ad specs, Meta Ads Guide, current. https://www.facebook.com/business/ads-guide/update/image/instagram-reels
8. Instagram Reels video ad specs, Meta Ads Guide, current. https://www.facebook.com/business/ads-guide/update/video/instagram-reels
9. Advantage+ creative, Meta Marketing API docs, current. https://developers.facebook.com/docs/marketing-api/creative/advantage-creative/get-started/
10. Carousel ad specs, Meta Ads Guide, current. https://www.facebook.com/business/ads-guide/update/carousel
11. Learning limited help page and "brief the auction" post, Meta, 2026 (search only). https://en-gb.facebook.com/business/help/269269737396981 and https://business.meta.com/news/you-dont-beat-the-auction-you-brief-it/
12. Demand Gen asset specs, second page, Google Ads Help (search only). https://support.google.com/google-ads/answer/17140672
13. Ad frequency help, Meta (search only). https://en-gb.facebook.com/business/help/1546570362238584
14. Meta developer guidance on refresh and frequency (search only; exact page URL not captured).
15. Performance Max asset group best practices, Google Ads Help. https://support.google.com/google-ads/answer/14528220
16. Image assets format requirements, Google Ads Policy. https://support.google.com/adspolicy/answer/10347108
17. Responsive display best practices, Google Ads Help (search only). https://support.google.com/google-ads/answer/9823397
18. YouTube Shorts ads and video creative guidance, Google, 2026 (search only). https://business.google.com/us/ad-solutions/youtube-ads/shorts-ads/ and https://support.google.com/google-ads/answer/18061165
19. Demand Gen asset specs, Google Ads Help (search only). https://support.google.com/google-ads/answer/13704860
20. Single image ads specifications, LinkedIn Help. https://www.linkedin.com/help/lms/answer/a426534
21. Document ads specifications, LinkedIn Help (search only). https://www.linkedin.com/help/lms/answer/a493903
22. Thought leader ads, LinkedIn Help (search only). https://www.linkedin.com/help/lms/answer/a1399568
23. Video ads specifications, LinkedIn Help (search only). https://www.linkedin.com/help/lms/answer/a424737
24. Carousel ads specifications, LinkedIn Help (search only). https://www.linkedin.com/help/linkedin/answer/a427022
25. YouTube creative playbook, Think with Google (search only; exact page URL not captured).
26. AI labels in ads, Meta Help (search only). https://www.meta.com/help/artificial-intelligence/355108217670024/
27. Updates to AI labeling requirements, Google Ads Policy, July 2026. https://support.google.com/adspolicy/answer/17257106
28. Content Credentials, LinkedIn Help (search only). https://www.linkedin.com/help/linkedin/answer/a6282984
29. Supreme Court declines AI authorship case, Holland & Knight, 2026-03. https://www.hklaw.com/en/insights/publications/2026/03/the-final-word-supreme-court-refuses-to-hear-case-on-ai-authorship
30. Privacy violations and personal attributes, Meta Transparency Center. https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/
31. Personalized advertising policy, Google Ads (search only). https://support.google.com/adspolicy/answer/143465
32. LinkedIn advertising policies (search only). https://www.linkedin.com/legal/ads-policy and https://www.linkedin.com/help/lms/answer/a416948
33. Health and wellness ad standards, Meta, version 2026-07-22. https://transparency.meta.com/policies/ad-standards/restricted-goods-services/health-wellness/
34. LinkedIn health ad guidelines (search only). https://www.linkedin.com/help/lms/answer/a1592695
35. Meta partnership ads coverage, eMarketer (search only). https://www.emarketer.com/content/meta-expands-partnership-ads-turn-creator-content-performance
36. Agentio partnership ads study, Tubefilter, 2026-08-13 (search only). https://tubefilter.com/2026/08/13/agentio-study-meta-partnership-ads-creator-marketing
37. Facebook removes the 20% text limit, Search Engine Journal, 2020-09-23. https://www.searchenginejournal.com/facebook-removes-the-20-text-limit-on-ad-images/381844/
38. Meta ads statistics, Biddy Co, 2026. https://www.biddyco.com/blog-posts/meta-ads-statistics
39. Billo hook rate data, H1 2026 (search summary only; direct URL not captured).
40. Google Ads benchmarks, WordStream, updated June 2026 (search only). https://www.wordstream.com/blog/google-ads-benchmarks-2026
41. Google Ads benchmarks, WebFX (search only). https://www.webfx.com/blog/ppc/google-ads-benchmarks/
42. 2026 design trends, Adobe Express (search only). https://www.adobe.com/express/learn/blog/design-trends-2026

Vendor data sources (numbered after the platform list):
- T43: ad fatigue 2026 report, genyad.com, 2026 (search only; exact URL to confirm). https://genyad.com/reports/ad-fatigue-2026
- T44: creative fatigue, Biddy Co, 2026. https://www.biddyco.com/blog-posts/creative-fatigue-meta-ads
- T45: carousel engagement summary (search only). https://oakgen.ai/blog/do-carousels-perform-better-what-2026-data-says
- T46: LinkedIn ads benchmarks, ZenABM, 2026. https://zenabm.com/blog/linkedin-ads-benchmarks-2026
