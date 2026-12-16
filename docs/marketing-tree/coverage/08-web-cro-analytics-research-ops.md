# Coverage: 08 Website and CRO, analytics, research, e-commerce, sales support, ops and legal

Audit of `docs/marketing-tree/08-web-cro-analytics-research-ops.md` against the code in `src/` (static read, 2026-12-13, nothing run). Statuses: DONE, PARTIAL, MISSING, HUMAN. Paths are under `src/`. Blog and `(marketing)` pages, and Winnie's own funnel files (`purchase-events.ts`, `pixel.ts`, `gtag.ts`, `abandoned-checkout.ts`), are not counted.

## 1. Website and conversion (CRO)

### 1.1 Site basics

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Pages | PARTIAL | `lib/site-check.ts` (checks about, FAQ, blog, pages depth); `lib/connector/publish.ts` publishes pages and posts | writing home, pricing, contact, legal, 404 pages |
| Navigation | MISSING | none | all |
| Trust | PARTIAL | `lib/site-check.ts` (reviews, about, facts checks); `lib/schema/*` | adding reviews or logos widgets; guarantees; security badges; photos |
| Accessibility | PARTIAL | `lib/crawler.ts` (`images_missing_alt`); `lib/onpage-grade.ts` alt text | contrast; keyboard use; labels; focus states; captions |
| Performance | DONE | `lib/seo/cwv-run.ts`, `site-vitals.ts` (Core Web Vitals, mobile); `lib/seo/links.ts`, `site-watch.ts` (broken links, fix drafts); `lib/tracking-health.ts` | uptime alerts; forms-working test |

### 1.2 Conversion points

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| CTAs | MISSING | no site CTA editing (GBP CTA also missing) | wording; position; one main per page |
| Forms | MISSING | `lib/tracking.ts` only tracks existing forms | all form changes |
| Checkout or sign-up | MISSING | none | all |
| Booking | MISSING | none | calendar embed; reminders; reschedule |
| Chat and call | PARTIAL | `lib/tracking-events.ts` (click-to-call, phone events); `lib/gmb.ts` calls | chat prompt; call tracking numbers; hours |
| Pop-ups | MISSING | none | all |
| Lead magnets | MISSING | none | placement; gating; delivery |

### 1.3 Landing pages

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| One-goal landing page build | MISSING | `lib/roas/leads.ts` records leads from ad site pages but no builder found | headline match; hero; proof; FAQ; CTA |
| Variants | MISSING | none | per ad group, audience, industry, city |

### 1.4 Pricing page

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Pricing page | MISSING | none for customers | all |

### 1.5 Testing

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Research | PARTIAL | `lib/ga.ts`, `lib/gsc.ts`, `lib/seo/page-stats.ts` | heatmaps; recordings; form analytics; user tests; on-page surveys |
| Hypothesis | MISSING | none | change; effect; reason; main number |
| Priority | MISSING | none (`lib/insights.ts` ranks ideas, not tests) | impact; confidence; ease |
| Tests | MISSING | no A/B or split URL code | all |
| Things to test | MISSING | none | all |
| After | MISSING | `lib/learning/*` learns from owner edits only | record result; ship winner; next test |

### 1.6 CRO measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| CRO numbers | PARTIAL | `lib/ga.ts` (sessions, bounce, sources); lead events `lib/tracking-events.ts` | rate by page and device; scroll depth; form start vs finish; cart abandonment |

## 2. Analytics and attribution

### 2.1 Setup

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Tools | DONE | `lib/tracking.ts` (GA4, Meta Pixel install; reads GTM); `lib/gsc.ts`; `lib/checks/bing-webmaster.ts`; `app/tag.js/route.ts` | call tracking; heatmap tool; CRM link |
| Events | DONE | `lib/tracking-events.ts` (consistent lead events, values, Meta CAPI dedupe id); `lib/tracking-health.ts` (self-test of GA4 realtime and Meta); `app/api/cron/tracking-health` | none material |
| Conversions | PARTIAL | `lib/roas/leads.ts` (mark won, amount); event dedupe | secondary conversions; automatic CRM matching |
| UTMs | PARTIAL | `lib/roas/rules.ts` (`META_URL_TAGS`, UTM + click id capture) | standard for all channels; link builder; internal-link check |
| Consent | PARTIAL | `lib/roas/rules.ts` honours Global Privacy Control; `lib/tracking.ts` defers to the site's banner | banner; consent mode on customer sites (`lib/consent-script.ts` is Winnie's own); cookie policy |
| Data quality | PARTIAL | `lib/tracking.ts` finds duplicate tag IDs; `lib/tracking-health.ts` | staff and bot filters; cross-domain; referral exclusions |

### 2.2 Reporting

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Dashboards | DONE | `components/workspace/RoasPanel.tsx`, `TrackingView.tsx`; `lib/workspace/reports.ts`; `lib/roi.ts` | funnel view |
| Rhythm | DONE | `app/api/cron/weekly`, `monthly-recap`, `ad-report`, `tracking-health` | quarterly plan |
| Report parts | DONE | `lib/agent/weekly-note.ts`; `lib/insights.ts`; `lib/proof/*` (baseline vs now) | none material |
| Channel numbers | DONE | `lib/roas/*` (ROAS, spend, leads, revenue per platform); `lib/ga.ts` | cost per customer |

### 2.3 Attribution

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Models | PARTIAL | click-id last-touch rules `lib/roas/rules.ts` | first click; data-driven; position-based |
| Checks | PARTIAL | `lib/roas/rules.ts` (one labelled revenue source per platform, never summed; platform vs GA4 vs won leads) | self-reported source question; holdout tests; mix modelling |
| Offline | DONE | `lib/roas/uploads.ts`, `payloads.ts` (offline conversions to Google and Meta, dry-run unless `ROAS_UPLOADS=live`); won leads with amount; GBP calls | in-store capture |

### 2.4 Customer numbers

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Customer numbers | PARTIAL | `lib/customer-value.ts` (estimated value, owner override) | cost per customer; LTV; payback; cohorts; funnel by stage |

## 3. Research

### 3.1 Market

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Market | PARTIAL | `lib/niche-*.ts`; `lib/trends.ts`; `components/workspace/ResearchView.tsx`, `TrendingPanel.tsx` | size; growth; regulation; pricing norms; buyer channels |

### 3.2 Competitors

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| List | DONE | `lib/discover-competitors.ts`; `lib/competitor-relevance.ts`; `app/api/competitors/*` | new entrants watch |
| Per competitor | PARTIAL | `lib/competitor-analyzer.ts` (positioning, site); `lib/ad-strategy/competitor-ads.ts` (Google, Meta, LinkedIn ads); `lib/ai-measure.ts`; `lib/scrapecreators.ts` (social); `lib/backlinks/run.ts` | price; offer; email |
| Outputs | PARTIAL | `lib/win-gap.ts`; `lib/content-gaps.ts`; `lib/workspace/rivals.ts` | battlecards; things to copy and avoid |
| Rhythm | PARTIAL | `app/api/cron/competitors` | alerts on changes (unverified) |

### 3.3 Customers

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Interviews | HUMAN | none | needs real conversations |
| Surveys | MISSING | none | all |
| Reviews mining | PARTIAL | `lib/learning/reviews.ts` (praise themes, exact quotes) | competitors' reviews; complaint themes |
| Sales and support data | MISSING | `lib/roas/leads.ts` stores won only | objections; lost reasons; churn reasons |
| Behaviour data | PARTIAL | `lib/ga.ts`; `lib/seo/page-stats.ts` | where they drop |
| Outputs | PARTIAL | `lib/questions.ts` (customer questions); `lib/voice.ts` | personas; JTBD; journey map; objection list |

### 3.4 Channel and message tests

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Small tests | MISSING | no experiment code (ad creative drafts only, `lib/ad-strategy/creative.ts`) | channel tests; message tests; smoke tests; price tests |

## 4. E-commerce and marketplaces

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Store | PARTIAL | `lib/connector/shopify.ts`, `publish.ts` (meta and content push); `lib/schema/*` | product titles; descriptions; collections; filters; shipping info |
| Product feed | MISSING | none | titles; GTINs; categories; stock sync; Merchant Center errors |
| Merchandising | MISSING | none | bundles; cross-sells; upsells; free-ship threshold |
| Promotions | MISSING | GBP OFFER posts only | calendar; codes; flash sales; margin rules |
| Marketplaces | MISSING | none | Amazon; Etsy; eBay; Walmart listings |
| App stores and marketplaces for software | MISSING | none for customers | listing copy; screenshots |
| Post-purchase | PARTIAL | `lib/learning/review-ask.ts` | order emails; inserts; reorder reminder |
| Numbers | PARTIAL | `lib/roas/woo.ts`, `sources.ts` (orders, GA4 purchase revenue) | AOV; repeat rate; return rate; by product |

## 5. Sales support

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Lead handling | PARTIAL | `lib/roas/leads.ts` (ad site and Meta instant-form leads, mark won) | routing; reply time; qualification; scoring; CRM stages |
| Assets | MISSING | none | one-pager; deck; proposal; pricing sheet; objection answers |
| Sequences | PARTIAL | `lib/email-campaigns/write.ts` (written here, sent from the owner's platform) | no-show; post-call; proposal follow-ups; closed-lost revisit |
| Meetings | MISSING | none | booking link; reminders; recap |
| Outbound | MISSING | none (no outreach by design) | list; research; messages |
| Feedback loop | MISSING | none | won/lost reasons into messaging |
| Numbers | PARTIAL | `lib/roas/*` (leads, won) | lead to meeting; proposal to close; cycle length |

## 6. Marketing operations

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Planning | PARTIAL | `lib/calendar/*`; `lib/agent/week.ts`; ad budget | yearly goals; quarterly priorities; budget by channel; owners |
| Workflow | DONE | `lib/team/*` (roles, approvals); `lib/agent/autopilot.ts`; `lib/agent/worklog.ts` | none material |
| Tools | PARTIAL | `lib/connector/*`; `lib/email-integrations/*` | login owner list |
| Automations | DONE | `docs/claude/cron-jobs.md` crons; `lib/agent/worklog.ts`; autopilot switch; `lib/tracking-health.ts` | none material |
| Assets | PARTIAL | `lib/library/*`; `lib/brand-kit.ts`; site-change undo `lib/connector/publish.ts` | naming; templates; version history of assets |
| Access | PARTIAL | `lib/team/*` roles | 2FA; password manager; offboarding review |
| Vendors | HUMAN | none | contracts and people |
| Docs | PARTIAL | `lib/guardrails.ts` brand rules; `lib/voice.ts` | playbooks; checklists; lessons log |

## 7. Legal and compliance

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Claims | DONE | `lib/guardrails.ts` `enforce`; `lib/email-campaigns/facts-rules.ts`; `lib/schema/rules.ts`; `lib/chat/prompt.ts` (refuses fake reviews, unbackable claims) | testimonial disclosure |
| Disclosures | PARTIAL | `lib/guardrails.ts` disclaimers per channel; `lib/ad-strategy/playbook.ts` (no fake people) | ad marking; affiliate and influencer tags; AI-content labels |
| Email and SMS law | PARTIAL | `lib/email-campaigns/render.ts` (handoff); `lib/learning/review-ask.ts` | CAN-SPAM and CASL footers and consent records for the owner's sends (`email-gate.ts` covers Winnie's own); TCPA |
| Privacy | PARTIAL | `lib/roas/rules.ts` Global Privacy Control | policy; cookie consent; data requests; processors list |
| IP | PARTIAL | no stock images (`lib/images.ts`); `lib/originality*.ts`; competitors in plain text | music rights; trademark checks |
| Regulated fields | PARTIAL | `lib/guardrails.ts` banned words and disclaimers | per-field rule packs; platform special categories |
| Platform terms | PARTIAL | neutral review ask; Meta and Google publish limits in `lib/social/*` | contest rules; automation limits per platform |
| Accessibility law; contests; records; review list | PARTIAL | `lib/team/*` approval gate | accessibility law check; contest and giveaway rules; record keeping; high-risk review list |

## Totals

Bullets: 79. DONE 12 | PARTIAL 38 | MISSING 27 | HUMAN 2.

## Top 15 gaps to build first

1. A/B and split-URL testing with a hypothesis log: `lib/cro/experiments.ts` plus a `/api/tag/variant` endpoint served by `app/tag.js/route.ts`, results in the Monday report.
2. Landing page builder per ad group, city or audience: `lib/landing/build.ts` publishing through `lib/connector/publish.ts`, tied to `lib/roas/leads.ts` for lead capture.
3. Form, CTA and click-to-call fixes on the owner's site: extend `lib/connector/*` with a CTA/form suggestion step and undo.
4. Customer-site cookie banner and consent mode: reuse `lib/consent-script.ts` in `app/tag.js/route.ts`.
5. UTM link builder and internal-link UTM check: `lib/utm.ts` plus a check in `lib/seo/site-watch.ts`.
6. Lead follow-up: reply-time alert, qualification questions and stages; `lib/leads/handling.ts` over `lib/roas/leads.ts`, drafts handed to the owner's email platform.
7. Won and lost reasons feeding messaging: add a reason field in `lib/roas/leads.ts`, read by `lib/insights.ts`.
8. Cost per customer, LTV and payback: extend `lib/customer-value.ts` and `components/workspace/RoasPanel.tsx`.
9. Product feed and Merchant Center error check: `lib/ecom/feed.ts` reading Shopify products via `lib/connector/shopify.ts`.
10. Accessibility checks (contrast, labels, focus): add to `lib/crawler.ts`.
11. Competitor price, offer and email tracking plus battlecards: extend `lib/competitor-analyzer.ts` and `components/workspace/ResearchView.tsx`.
12. Customer survey and complaint-theme mining (ours and competitors' reviews): `lib/learning/reviews.ts` extension.
13. Uptime and form-submission alerts: `app/api/cron/site-vitals` extension plus a test submit check in `lib/tracking-health.ts`.
14. Booking and pop-up tooling via the Winnie tag: `lib/connector/script.ts` and `app/tag.js/route.ts`.
15. Promotion calendar with margin rules: `lib/calendar/*` extension plus OFFER post generation in `lib/gbp-poster.ts`.

## Build status (branch tree/social-email-local-cro, 2026-12-15)

Tests: `scripts/test-marketing-checks.ts`.
- `lib/cro/page-check.ts` DONE and WIRED: new weekly check kind `cro` in `lib/checks/run.ts` (also `CHECK_STEPS`, the cron and `/api/agent/checks`): H1, button in the first screen, tap-to-call, form length/labels/submit, alt text, trust proof, viewport, title, search description, dead links. Result stored as `check_cro` with the lead qualifying questions for the business type.
- `lib/cro/experiments.ts` DONE (module): sample size, A/B verdict that never calls a winner early.
- `lib/analytics/hygiene.ts` DONE (module): conversion event, event naming, consent for EU, cross-domain, UTM, call tracking; marks owner-only fixes. Not yet fed from `tracking-health.ts`.
- `lib/leads/handling.ts` DONE (module): slow-lead alert, median reply time, qualifying questions, stages, close rate.
- `lib/utm.ts` shared with 04.
Not reached: CAC/LTV/payback in `customer-value.ts`, promotion calendar with margin rules, competitor offer/price diff, research ops, e-commerce and app-store sections (other agents). UI for the `cro` result is not built.

## Build status 2026-12-16
Built (branch gaps/cro):
- CAC, LTV, payback: `lib/customer-value-rules.ts` (pure) + `getUnitEconomics` in `lib/customer-value.ts`. Spend and customers from connected ad accounts and tracked sales, else the owner's own figures; value and churn only from the owner. Missing input returns "I need X", never a guess. Owner inputs saved in AgentSettings.economics JSON (no Prisma change) through `/api/workspace/economics`.
- Promotion calendar with margin rules: `lib/calendar/promos.ts` (+ `promos-server.ts`). Dates come from the existing season moments and the owner's key dates; each slot carries the biggest discount that keeps the owner's margin floor; `checkDiscount` refuses anything below it.
- Competitor offer and price diff: `lib/competitor-offers-rules.ts` + `lib/competitor-offers.ts`. Plain page reads (home, pricing, offers) with safeFetch, up to 5 competitors once a week from the weekly run (queued, no Live call, no DataForSEO needed). Snapshots stored as `competitor_offers` activity (hidden from the feed). First read is a baseline; only what the page shows is reported, names in plain text.
- Home page card: `components/workspace/HomePageCheck.tsx` in Tracking, with Check again button, fixes, tips and visitor questions.
- Research ops: share title/summary/picture, page language and accidental noindex added to `cro/page-check.ts`.
Wired: weekly run notes (`agent/week.ts`), chat `get_numbers` topics customer_economics, promotions, competitor_offers, team route table.
Tests: scripts/test-customer-economics.ts, test-competitor-offers.ts, extended test-marketing-checks.ts; test-chat-tools, test-calendar, test-weekly-note pass.
Skipped: e-commerce and app-store sections; a UI form for entering the owner numbers (API only); Briefing card. test-team.ts already fails on main for `/api/workspace/email-flows` (unclassified route), not from this work.

Screens added (gaps/screens): owner numbers form `components/workspace/OwnerNumbers.tsx` on `/dashboard/tracking?tab=numbers` ("Your numbers" tab). Edits ad spend, new customers, average sale, monthly payment, margin, churn and the promotion margin floor; shows cost per customer, worth, ratio, payback and "I need" lines. `/api/workspace/economics` now also accepts `customerValue` (average sale) and returns the saved `inputs`. `POST /api/workspace/email-flows` is now classified (publish), so test-team passes.
