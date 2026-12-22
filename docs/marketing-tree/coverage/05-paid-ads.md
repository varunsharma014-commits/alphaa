# Coverage: 05 Paid advertising

Audit of `docs/marketing-tree/05-paid-ads.md` against the code in `src/` (read-only, static read; nothing was run live).
All paths are under `src/` unless stated. Status key: DONE / PARTIAL / MISSING / HUMAN.
Platform reality: Google Search and Meta (leads, traffic, promote-a-post) are built and create everything PAUSED; LinkedIn is built only as "promote a company Page post" behind `LINKEDIN_ADS=1`.

## 1. Shared work (every ad platform)

### 1.1 Strategy

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Goal | PARTIAL | `lib/metaads/plan.ts` (goal OUTCOME_LEADS or OUTCOME_TRAFFIC), `lib/roas/rules.ts` (ROAS as the sales number), `lib/ad-strategy/generate.ts` | app installs; awareness; sign-ups as a chosen goal; owner-set "one main number" is implied, not stored |
| Economics | PARTIAL | `lib/customer-value.ts` (customer value estimate), `lib/ad-strategy/playbook.ts` THRESHOLDS (1x kill, 2x scale ROAS) | target cost per customer; break-even ROAS from margin; payback time; margin |
| Budget | DONE | `lib/ad-strategy/rules.ts` testingPlan (split by platform, judge-spend per creative), `lib/ad-accounts.ts`, monthly cap shared by Meta and Google (`lib/metaads/plan.ts` metaMonthlyCommitment, `lib/gads/rules.ts`), `lib/metaads/rules.ts` and `lib/gads/tune.ts` (never raise budget; 20% shift; no-sale pause) | split by funnel stage (minor) |
| Audience plan | PARTIAL | `lib/metaads/graph.ts` targetingFor (local radius, age), `lib/gads/plan.ts` (location, language) | warm; hot; customer audiences; exclusions |
| Offer | PARTIAL | `lib/ad-strategy/rules.ts` and `lib/gads/rules.ts` copyProblem (blocks invented offers, prices, numbers) | the plan does not choose or structure an offer: deadline; guarantee; bonus; who it is for |
| Funnel | PARTIAL | `lib/roas/leads.ts` (ad click to site lead to won), `lib/metaads/leads.ts` (instant-form leads), `lib/tracking-events.ts` | follow-up step after the action (the product does not follow up leads); one path per campaign is not enforced |

### 1.2 Tracking

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Pixels and tags | DONE | `lib/tracking.ts` (GA4 + Meta Pixel via WordPress plugin or /tag.js), `lib/tracking-health.ts` (test lead verified by GA4 realtime and CAPI answer), `lib/consent-script.ts`, `app/api/cron/tracking-health` | Google Ads consent mode signals (only the site banner consent exists) |
| Server-side events | PARTIAL | `lib/tracking-events.ts` (Meta Conversions API with event id dedupe) | enhanced conversions (Google); event match quality read-back |
| Events | PARTIAL | `lib/tracking-events.ts` (lead: phone, email, form, hubspot, typeform, calendly), `lib/roas/woo.ts` (store orders) | page view and view content as ad events; add to cart; start checkout; sign-up; value passed on lead events |
| UTMs | PARTIAL | `lib/metaads/graph.ts` line ~267 (Meta website ads carry UTMs with the campaign name), `lib/roas/rules.ts` (reads UTM) | UTMs on Google and LinkedIn final URLs; content and term; naming rules |
| Attribution | PARTIAL | `lib/roas/rules.ts` (one revenue source per platform, labelled, never summed), `lib/roas/sources.ts` | window settings; platform vs analytics comparison view; first-party "how did you hear" survey |
| Offline conversions | PARTIAL | `lib/roas/uploads.ts` and `lib/roas/payloads.ts` (won lead uploaded to Google and Meta; dry run unless `ROAS_UPLOADS=live`), `lib/roas/leads.ts` | call tracking; qualified-lead events; CRM upload (only owner-marked "won"); Google GA4 import is a TODO in `lib/tracking-health.ts` |

### 1.3 Creative

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Research | DONE | `lib/ad-strategy/competitor-ads.ts` (Google Transparency via DataForSEO, Meta and LinkedIn via ScrapeCreators), `lib/ad-strategy/competitor-ad-rows.ts` (active ads, dates), `lib/competitor-intel.ts`, `components/workspace/CompetitorPaidPanel.tsx` | Meta ads only when `SCRAPECREATORS_API_KEY` is set |
| Concepts | PARTIAL | `lib/ad-strategy/generate.ts` (two angles with a reason), `lib/ad-strategy/playbook.ts` | systematic pain/outcome/proof/comparison/demo/story/founder/customer voice/price set; only two angles |
| Hook bank | DONE | `lib/creative/hooks.ts`, `lib/ad-strategy/playbook.ts` (hook types), `lib/ad-strategy/creative.ts` (review plus swaps), `lib/creative/checks.ts` | none material (lessons are not written back, see 8) |
| Formats | PARTIAL | `lib/ad-strategy/generate.ts` (scripts, statics), `lib/metaads/plan.ts` (image ads), `lib/metaads/graph.ts` (lead forms) | carousel; collection; text-only ad build; user-style video; videos are scripted, not rendered |
| Copy | DONE | `lib/metaads/plan.ts` (primary, headline, description), `lib/gads/plan.ts` (15 headlines, 4 descriptions), `lib/ad-strategy/generate.ts` | variants per audience |
| Exact phrases | PARTIAL | `lib/guardrails.ts` (owner banned words and brand rules), `lib/gads/rules.ts` copyProblem | buyer-word mining; offer phrase; guarantee phrase; CTA phrase library; platform-banned word list |
| Every ad | PARTIAL | `lib/creative/checks.ts` (headline length and one-message checks), `lib/metaads/plan.ts` (4-5 word image headline), `lib/ad-strategy/generate.ts` | CTA spoken and on screen and end card are not checked in code on video scripts (prompt level only, not verified) |
| Sizes | PARTIAL | `lib/ad-strategy/playbook.ts` FORMATS and LIMITS, `lib/post-images.ts` | per-placement sizes; safe zones; captions-on check |
| Testing | DONE | `lib/ad-strategy/rules.ts` (3-4 concepts per set, spend before judging), `lib/ad-strategy/playbook.ts` THRESHOLDS, `lib/metaads/fatigue.ts` | one-variable-at-a-time is advice only |
| Policy check | PARTIAL | `lib/gads/rules.ts` copyProblem, `lib/metaads/rules.ts` (special categories), `lib/guardrails.ts` (vertical and owner rules), `lib/ad-strategy/rules.ts` | trademark; before/after rules; landing page match; no check against platform policy text |

### 1.4 Landing page

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Message match | MISSING | none found | headline equals ad promise; same offer; same image |
| Speed, mobile, one CTA, form, proof, nav | PARTIAL | `app/api/cron/site-vitals` (site speed in general, not ad landing pages) | mobile layout review; one CTA; form length; proof near CTA; no nav leaks |
| Variants, A/B, thank-you page | MISSING | none found | variants per audience or keyword; A/B tests; thank-you page next step |

### 1.5 Launch and run

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Build | DONE | `lib/gads/create.ts` (paused), `lib/metaads/graph.ts` buildPaused, `lib/metaads/ops.ts` setLive, `lib/linkedin-ads/ops.ts` | end date / schedule not set |
| Daily | PARTIAL | `app/api/cron/ad-rules`, `lib/ad-rules/engine.ts` and `run.ts` (spend and budget guards), `lib/metaads/tune.ts` | disapprovals; broken links; comment moderation |
| Weekly | DONE | `app/api/cron/ads-tune`, `lib/gads/tune.ts` (negatives, pause no-conversion keywords), `lib/metaads/tune.ts` (20% shift, pause), `lib/metaads/fatigue.ts` | placements review; new creative auto-added |
| Monthly | PARTIAL | `lib/ad-report/*`, `app/api/cron/ad-report`, `app/api/cron/monthly-recap`, cross-campaign shift in `lib/metaads/tune.ts` | budget shift across platforms (only within Meta); audience refresh; offer test |

### 1.6 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Numbers | DONE | `lib/ads-kpis.ts`, `lib/ad-report/summary.ts`, `lib/roas/*` | none material |
| Cuts | PARTIAL | `lib/ad-report/data.ts` (campaign table, top ads) | by audience; placement; device; day |
| Waste | PARTIAL | `lib/gads/tune.ts` (no-conversion keywords, negative terms), `lib/ad-rules/engine.ts` | bad placements; overlap |
| Incrementality | MISSING | none found | geo holdout; pause test; lift study |

## 2. Meta ads (Facebook, Instagram)

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Account | PARTIAL | `lib/metaads/connect.ts`, `lib/metaads/partner.ts` (agency access), `lib/tracking.ts` (pixel), `lib/tracking-events.ts` (CAPI) | domain verification; Instagram link check; Business portfolio creation (payment is owner-only) |
| Campaign types | PARTIAL | `lib/metaads/plan.ts` (leads, traffic), `lib/metaads/promote.ts` (engagement from posts) | sales; awareness; app; Advantage+ sales |
| Budget | PARTIAL | `lib/metaads/graph.ts` (daily budget), `lib/metaads/rules.ts` | campaign vs ad set choice; lifetime budgets; learning-phase handling in code |
| Audiences | PARTIAL | `lib/metaads/graph.ts` targetingFor (broad local radius, age, Advantage audience off) | interests; lookalikes; custom audiences; exclusions |
| Placements | MISSING | none found (platform default placements) | Advantage+ placements choice; feed/stories/reels; per-placement creative |
| Creative | PARTIAL | `lib/metaads/plan.ts` (image ads), `lib/metaads/graph.ts` (lead forms) | reels 9:16 build; carousel; partnership ads; dynamic catalogue ads |
| Lead forms | PARTIAL | `lib/metaads/graph.ts`, `lib/metaads/leads.ts` (polled, encrypted, counted as conversions) | higher-intent setting; thank-you screen tuning; CRM sync |
| Retargeting | MISSING | none found | 7/30/90/180 windows; cart leavers; 50% video viewers |
| Checks | PARTIAL | `lib/metaads/fatigue.ts` (frequency above 3 plus CTR drop 30%), `lib/ad-rules/engine.ts` (cost rules) | comment health |
| Policy | DONE | `lib/metaads/rules.ts`, `lib/metaads/plan.ts` (HOUSING, EMPLOYMENT, FINANCIAL_PRODUCTS_SERVICES; 18-65 age), `lib/guardrails.ts` | politics category |

## 3. Google Ads

### 3.1 Search

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Keyword research | DONE | `lib/gads/plan.ts` (Keyword Planner volumes and bids), `lib/ad-strategy/competitor-ads.ts` (competitor terms), three themed negative lists | brand-term handling; match type choices are fixed, not planned |
| Structure | PARTIAL | `lib/gads/plan.ts` (one Search campaign, themed groups) | multiple campaigns by theme; brand split from non-brand |
| Ads | DONE | `lib/gads/plan.ts`, `lib/gads/rules.ts` (15 headlines up to 30 chars, 4 descriptions up to 90, 2 paths) | pins; ad strength read-back |
| Assets | MISSING | none found (no sitelink, callout, snippet, call, price code) | sitelinks; callouts; structured snippets; call; location; price; promotion; image; lead form |
| Bidding | PARTIAL | `lib/gads/create.ts` (Maximize Conversions when conversions exist, else clicks) | target CPA; target ROAS; manual start |
| Quality score | MISSING | none found | expected CTR; ad relevance; landing page experience |
| Search terms | PARTIAL | `lib/gads/tune.ts` (weekly negatives, pauses no-conversion keywords) | add winners as keywords |
| Settings | PARTIAL | `lib/gads/api.ts` (search partners, content network off), `lib/gads/plan.ts` (radius, language) | schedule; devices; presence-only location option unverified |

### 3.2 Other Google campaign types

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Performance Max | MISSING | none found | all |
| Shopping | MISSING | none found | all |
| Display | MISSING | none found | all |
| Demand Gen | MISSING | only named as advice in `lib/ad-strategy/rules.ts` launch text | build; image and video; lookalike segments |
| YouTube | MISSING | none found | all |
| Local | MISSING | none found | Local Services Ads; call assets (Google call ads are retired); location assets |
| App | MISSING | none found | all |

### 3.3 Google tracking

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Conversion actions and import | PARTIAL | `lib/gads/report.ts` conversionActions (read), `lib/roas/uploads.ts` (offline click conversion upload), `lib/tracking.ts` (GA4) | primary vs secondary setup; enhanced conversions; GA4 import (TODO in `lib/tracking-health.ts`); call conversions; consent mode |

## 4. LinkedIn ads (hidden behind LINKEDIN_ADS=1; promote a Page post only)

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Account | PARTIAL | `lib/linkedin-ads/ops.ts` (connect, pick account), `lib/linkedin-ads/api.ts` (campaign group, company Page) | insight tag; Conversions API |
| Targeting | MISSING | `lib/linkedin-ads/api.ts` sets locations and locale only | job title; function; seniority; company size; industry; company list; skills; groups; matched audiences; exclusions |
| Formats | PARTIAL | `lib/linkedin-ads/api.ts` (Sponsored Content from an existing post) | video; carousel; document; text; spotlight; message; conversation; lead gen form; thought leader; event |
| Bidding | PARTIAL | `lib/ad-strategy/rules.ts` (LinkedIn $10/day floor), `lib/linkedin-ads/api.ts` (daily budget) | manual bid; max delivery; cost cap |
| Creative | PARTIAL | `lib/ad-strategy/types.ts` and `generate.ts` (LinkedIn intro plus headline statics) | role in first line enforced; one stat; document ads |
| Lead forms | MISSING | none found | all |
| Measurement | PARTIAL | `lib/ad-report/summary.ts` and `lib/roas/rules.ts` (LinkedIn platform slot) | cost per lead; lead quality; company list reach; pipeline |

## 5. TikTok ads

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Account | MISSING | none found (TikTok discarded per owner) | ads manager; pixel; events API |
| Formats | MISSING | none found | in-feed; Spark ads; carousel; shopping |
| Creative | PARTIAL | `lib/ad-strategy/generate.ts` (short video scripts, first-second hooks, captions) | TikTok-specific build; creator-style; sound-on checks |
| Targeting | MISSING | none found | all |
| Measurement | MISSING | none found | thumb-stop; hold rate; cost per result |

## 6. Other paid channels

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Microsoft Ads | MISSING | none found | all |
| X ads | MISSING | none found | all |
| Reddit ads | MISSING | none found | all |
| Pinterest ads | MISSING | none found | all |
| Amazon ads | MISSING | none found | all |
| ChatGPT ads and AI placements | MISSING | none found | all |
| Podcast and newsletter sponsorship | HUMAN | n/a | deals need people |
| Retail media and marketplaces | MISSING | none found | all |
| Out of home, radio, TV, streaming TV | HUMAN | n/a | buying and local deals |
| Affiliate and paid partnerships | MISSING | none found in ads code (tree says see 07) | all |
| Direct mail | HUMAN | n/a | physical print and mailing |

## 7. Retargeting and audiences (cross-platform)

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| First-party lists | MISSING | none found (no customer list held) | customers; leads; trial users; churned; by plan; by value |
| Site audiences | MISSING | none found | all |
| Engagement audiences | MISSING | none found | video viewers; profile engagers; form openers |
| Sequencing | MISSING | none found | problem, proof, offer sequence |
| Exclusions | MISSING | none found | buyers; staff; recent converters |
| Frequency caps, burn-out, refresh, consent | PARTIAL | `lib/metaads/fatigue.ts` (burn-out), `lib/roas/leads.ts` (skips visitors with Global Privacy Control) | frequency caps; list refresh schedule |

## 8. Paid ads micro-task drill example

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Audience | PARTIAL | `lib/metaads/graph.ts` targetingFor | segment; stage; exclusion |
| Research | DONE | `lib/ad-strategy/competitor-ads.ts` (up to 40 newest ads, active dates, hooks, gaps) | none material |
| Angle | DONE | `lib/ad-strategy/generate.ts` (angle with a reason) | proof picked is implicit |
| Hook | DONE | `lib/creative/hooks.ts`, `lib/ad-strategy/creative.ts`, `lib/metaads/plan.ts` | none |
| Exact phrases | PARTIAL | `lib/guardrails.ts` | buyer pain phrase; offer phrase; CTA phrase |
| Format | PARTIAL | `lib/ad-strategy/playbook.ts` | placement; ratio per placement; length chosen per ad |
| Build | PARTIAL | `lib/metaads/plan.ts` (2-3 ads, CTA), `lib/metaads/graph.ts` (UTMs on Meta) | 3 copy variants as a rule; UTMs on Google and LinkedIn; video build |
| Checks | PARTIAL | `lib/gads/rules.ts`, `lib/guardrails.ts`, `lib/tracking-health.ts` (pixel firing) | landing page match |
| Launch | DONE | `lib/metaads/ops.ts` setLive, `lib/gads/create.ts`, budget cap in `lib/ad-accounts.ts` | end date |
| Judge | PARTIAL | `lib/ad-strategy/playbook.ts` THRESHOLDS, `lib/metaads/tune.ts`, `lib/ad-rules/engine.ts` | log lesson in hook bank (no write-back) |

## Totals

Totals (bullets): DONE 16, PARTIAL 46, MISSING 33, HUMAN 3 (98 bullets).

## Update 2026-12-15 (branch ads/meta-google-linkedin)

Built as pure, tested modules (`scripts/test-ads-gaps.ts`, 12 tests, no network or database). "Wired" = a live code path now uses it. "Module" = the builder and tests exist, no cron or screen calls it yet.

| Task group | New status | Evidence | Still missing |
|---|---|---|---|
| 1.1 Economics | PARTIAL (module) | `lib/ad-strategy/economics.ts`: break-even ROAS, target cost per customer and per lead, lead event value, payback, learning budget; null when an input is missing, never guessed | owner screen to enter margin, close rate; `settings.leadValue` is stored but nothing sets it yet |
| 1.1 Audience plan | PARTIAL (module) | `lib/ad-strategy/audiences.ts` audiencePlan: cold, warm, hot, customer layers, windows 7/30/90/180, exclusions | a screen and a build step that creates the audiences |
| 1.1 Offer | PARTIAL (module) | `economics.ts` checkOffer (what, who for, fake urgency, past deadline) | the plan does not choose an offer; owner supplies it |
| 1.1 Funnel | PARTIAL (module) | `economics.ts` checkFunnel (one landing page, one CTA per campaign) | call from the build step |
| 1.2 Server-side events | PARTIAL (wired) | `lib/roas/payloads.ts` googleEnhancementBody (uploadConversionAdjustments ENHANCEMENT, hashed email and phone, validateOnly), metaSaleEvent match keys | no caller for the Google enhancement upload yet; event match quality read-back |
| 1.2 Events | PARTIAL (wired) | `lib/tracking-events.ts` sendCapi sends value and currency from `settings.leadValue` (owner-set only); `app/api/tag/event/route.ts` | page view, add to cart, checkout events |
| 1.2 UTMs | DONE (wired) | `lib/utm.ts`; Google final URL in `lib/gads/create.ts`; LinkedIn `liLandingUrl` in `lib/linkedin-ads/api.ts`; Meta unchanged | none |
| 1.3 Concepts | PARTIAL (module) | `lib/ad-strategy/concepts.ts`: 9 concepts, pickConcepts (3 to 5, only those the owner has material for), hookVariants (3 per concept) | `generate.ts` still writes two angles |
| 1.3 Sizes | PARTIAL (module) | `concepts.ts` PLACEMENT_SIZES with ratio, pixels, safe zone per placement | captions-on check |
| 1.3 Policy check | PARTIAL (module) | `concepts.ts` policyIssues (personal attributes, before and after, absolutes, superlatives, all caps, owner-named trademarks) | call from the build step |
| 1.4 Message match | PARTIAL (module) | `concepts.ts` landingMatch and pageFacts (headline and offer words on the page, viewport, form length, long menu) | fetch the page and block launch under 0.5 |
| 1.5 Daily | PARTIAL (module) | `lib/ad-strategy/run-rules.ts` dailyChecks (disapprovals, broken links, spend over twice budget, unanswered comments) | cron reads statuses and calls it |
| 1.5 Weekly | PARTIAL (module) | `run-rules.ts` weeklyReview (one week of patience, scale 20% proposals, frequency, negatives and winning terms) | cron wiring |
| 1.5 Monthly | PARTIAL (module) | `run-rules.ts` monthlyShift (across platforms, max 20% of weakest, total unchanged), monthlyRefresh (audiences older than 30 days, offer test) | cron wiring; owner approves every shift |
| 1.6 Cuts | PARTIAL (module) | `lib/ad-report/cuts.ts` cutBy (campaign, audience, creative, placement, device, day, platform; ROAS first) | rows fetched per dimension in `lib/ad-report/data.ts` |
| 1.6 Waste | PARTIAL (module) | `cuts.ts` wasteFindings (no-conversion spend, bad placements, low ROAS, audience overlap) | feed it platform rows |
| 1.6 Incrementality | PARTIAL (module) | `cuts.ts` pauseTestLift, geoHoldoutPlan | owner runs the test; nothing automatic |
| 2 Audiences | PARTIAL (wired) | `audiences.ts` metaWebsiteAudience, metaCustomerListPayload (hashed only), metaLookalike (1%), metaAudienceTargeting (exclusions win); `lib/metaads/graph.ts` targetingFor accepts audience | creating audiences through the API (needs ads_management on live data) |
| 2 Placements | PARTIAL (wired) | `audiences.ts` placementTargeting; `targetingFor` accepts placement | per-placement creative build |
| 2 Retargeting | PARTIAL (module) | `audiences.ts` windows and message sequence | build and screen |
| 4 Targeting | PARTIAL (wired) | `lib/linkedin-ads/targeting.ts` liTargetingCriteria (titles, seniority, function, company size, industry, matched audiences, employer and segment exclusions); `LiPromoSpec.targeting` in `api.ts`; competitorExclusions, audienceSizeCheck (min 300) | typeahead lookups in the UI; company lists |
| 4 Bidding | PARTIAL (module) | `targeting.ts` liBidding (max delivery until 15 conversions) | wire into campaign body |
| 4 Lead forms | PARTIAL (module) | `targeting.ts` leadFormCheck (3 to 5 fields, email required) | form creation |
| 7 Exclusions, first-party lists, sequencing | PARTIAL (module) | `audiences.ts` | owner list upload screen |
| 8 Judge | PARTIAL (module) | `run-rules.ts` lessonFrom (winner or loser lesson once judged) | write to hook bank |

Honest total change: 1 group moved to DONE (UTMs), about 24 moved from MISSING or PARTIAL to PARTIAL with a tested module, 8 of those are wired into a live path. Nothing here spends money, and every campaign stays PAUSED.

## Top 15 gaps to build first

1. Retargeting and custom audiences (site visitors, engagers, exclusions): add `lib/metaads/audiences.ts` that creates custom audiences from the pixel and excludes converters in `buildPaused`.
2. Google ad assets (sitelinks, callouts, call, location, price): add asset generation to `lib/gads/plan.ts` and creation in `lib/gads/create.ts`.
3. Landing page message match check: add `lib/ad-strategy/landing-match.ts` that fetches the page and compares headline and offer to the ad lines before launch.
4. Daily disapproval and broken-link monitor: extend `lib/ad-rules/run.ts` to read Meta effective_status and Google policy summary, then note the owner.
5. UTMs on Google and LinkedIn URLs plus a naming rule: add a shared `lib/utm.ts` used by `lib/gads/create.ts` and `lib/linkedin-ads/api.ts`.
6. Enhanced conversions and GA4 conversion import for Google: finish the TODO in `lib/tracking-health.ts` and add the call in `lib/roas/uploads.ts`.
7. Lookalike audiences and interest targeting on Meta: extend `targetingFor` in `lib/metaads/graph.ts` once custom audiences exist.
8. Google bidding options (target CPA, target ROAS) and add-winning-search-terms: extend `lib/gads/tune.ts` and `lib/gads/create.ts`.
9. LinkedIn job-title, seniority and company targeting plus lead gen forms: extend `lib/linkedin-ads/api.ts` targetingCriteria.
10. Meta placement control, reels and carousel formats: add to `lib/metaads/plan.ts` and `graph.ts`.
11. Sales and awareness campaign types with catalogue and Advantage+ sales on Meta: new `lib/metaads/plan-sales.ts`.
12. Comment moderation and comment health: add `lib/metaads/comments.ts` run from `app/api/cron/ad-rules`.
13. Performance Max and Demand Gen: new `lib/gads/pmax.ts` building asset groups from the existing ad-strategy copy.
14. Incrementality (pause test, geo holdout) and cuts by placement, device and day: extend `lib/ad-report/data.ts`.
15. Lesson write-back into the hook bank after each judged ad: store winner and loser hooks from `lib/metaads/tune.ts` into `lib/creative/hooks.ts` data.

### Update 2026-12-15 (wiring, branch ads/meta-google-linkedin)
| Item | Status |
|---|---|
| Run-rules (weekly/monthly), cuts and waste in the ad report | WIRED as proposals only (`lib/ad-report/recommend.ts`, `AdReport.recommendations`, shown read-only on /w/ads). Never applies or raises a budget. Daily checks (`dailyChecks`) stay a module: no disapproval/link feed in the report path yet |
| Break-even ROAS next to ROAS | WIRED (report tile, summary sentence, Ads page). Owner sets margin, close rate, customer value under "Your numbers" (settings JSON `economics`, no schema change) |
| Lead value on lead events | WIRED (`/api/tag/event` passes `settings.leadValue`; the economics op fills it from customer value x close rate when both are set) |
| Google enhanced-conversion upload | WIRED behind `ROAS_UPLOADS` (validate-only unless `live`); contact typed when marking a lead won, never stored. Meta gets hashed match keys the same way |
| LinkedIn targeting in promote route/UI | NOT WIRED. Needs new route fields and UI; module `lib/linkedin-ads/targeting.ts` is used by `liPromoRequests` once a spec carries `targeting` |

## Build status 2026-12-16 (branch gaps/ads)

| Item | Status | Where |
|---|---|---|
| 1.3 Concepts drive the ad writer | WIRED | `generate.ts` picks 3 to 5 concepts from the owner's facts (`conceptBrief`: 2 with no extra material, more only when a real price, review or quote is in the facts), puts them and their hook types in the plan prompt, tags hooks and statics with `concept`, saves `AdStrategy.concepts`. It still writes two angles. |
| 1.3 Policy check | WIRED (writer) | `policyIssues` now filters Meta, LinkedIn and Google lines before the claims check; flagged lines never reach the plan |
| 1.2 Google enhanced conversions | Already wired 12-15 (`roas/uploads.ts`), unchanged; still `ROAS_UPLOADS=live` to send, validate-only otherwise |
| GA4 conversion import (TODO in `tracking-health.ts`) | DONE read-only | `lib/roas/ga4-import.ts`: finds the owner's GA4-imported lead action (Google lets nobody create it by API), stored at Turn-on in `settings.roas.uploads.ga4Import`, shown as "Google Ads counting leads" in the Tracking list, warns to keep sale uploads Secondary so a customer is not counted twice. Only after the owner opts into Google uploads. |

Tests: `scripts/test-ads-gaps.ts` (15, adds concepts/policy and GA4 import; fixtures only, no Google calls). Meta, strategy and ROAS tests pass.

Skipped (not small or code-only): audiences creation through the API (needs ads_management on live data), landing-page fetch and launch block, daily/weekly cron wiring, LinkedIn promote route/UI fields, owner screens. No schema change.

Follow-up (branch gaps/adsx): Meta audiences and the LinkedIn ad screens are built.
- Meta: on "Approve and build it (paused)" I make "Winnie · ..." audiences first (src/lib/metaads/audiences.ts, audience-ops.ts): site visitors 30 and 180 days from the pixel, a customer-list audience only from a list the owner gave (SHA-256 hashes only are stored), and a 1% lookalike once the source has 100+ people. Ids are recorded on the plan and the account, reused on a later build, and the customers audience is excluded on the ad set. Skipped on special ad categories. If anything fails the ads still build without audiences and the owner gets one plain line (custom audience terms not accepted, or the #31 checkpoint). Owner UI: "Your audiences" card under Ads, route /api/workspace/meta-audiences.
- Needs on Meta's side: ads_management on the token, and the account owner must accept the custom audience terms in Ads Manager (Audiences). I do not work around that.
- LinkedIn: new LinkedIn tab under Ads, shown only when LINKEDIN_ADS is on (src/components/workspace/LinkedInAds.tsx). It uses the existing promote route (li_build now takes titles, functions, seniority, company size, industries, places, excluded companies via src/lib/linkedin-ads/resolve.ts). A name LinkedIn can't match stops the build. Always built PAUSED; Turn it on is a separate tap. Needs rw_ads on the LinkedIn login.
- Still skipped: LinkedIn audience size check, typeahead suggestions in the form, retargeting audiences attached to ad sets.
- Tests: scripts/test-adsx.ts (mocked fetch).
