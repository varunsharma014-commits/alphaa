# Coverage: 07 Local, reviews, PR, backlinks, partnerships and events

Audit of `docs/marketing-tree/07-local-reviews-pr-partners.md` against the code in `src/` (static read, 2026-12-13, nothing run). Statuses: DONE, PARTIAL, MISSING, HUMAN. Paths are under `src/`. Blog and `(marketing)` pages are not counted as evidence.

Plan notes: review replies, review requests and Google posts are Pro+ (`lib/billing.ts` `hasPro`). Winnie never emails third parties or customers; it writes and hands off.

## 1. Local marketing

### 1.1 Google Business Profile

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Setup | PARTIAL | `lib/gmb.ts` `getLocationInfo` (reads name, address, phone, website, categories); `lib/checks/nap.ts` | claim; verify; set primary and extra categories; set address or service area; website with UTM; hours; holiday hours (all read-only, no write calls) |
| Details | MISSING | `lib/gmb.ts` has no write call for description, services, attributes | description; services list with prices; products; attributes; opening date; booking link; menu |
| Media | MISSING | `lib/gmb.ts` has no media calls | logo; cover; interior; exterior; team; work examples; videos; monthly new photos |
| Posts | DONE | `lib/gbp-poster.ts` `generateGbpPost` + `postToGmb` (UPDATE/OFFER/EVENT, placeholder block); `app/api/cron/gbp-posts` (4 per week); `lib/creative/*` | CTA button (summary and type only) |
| Q&A | MISSING | none | seed questions; answer new ones; watch for wrong answers |
| Messaging | MISSING | none | on or off; reply time |
| Reviews | DONE | `lib/approvals.ts` `draftReviewReply`; `lib/learning/review-ask.ts` (see section 2) | none |
| Checks | MISSING | `lib/checks/nap.ts` covers directories only | suggested edits; duplicate listings; suspension risks; competitor name stuffing report |
| Numbers | PARTIAL | `lib/gmb.ts` `getProfileActions` (calls, directions, website clicks); `lib/roi.ts` | searches; views; bookings |

### 1.2 Other listings

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Directory and platform listings (Apple, Bing, Yelp, Facebook, Nextdoor, BBB, and others) | PARTIAL | `lib/checks/profiles.ts` (finds profiles, names missing networks); `lib/checks/bing-webmaster.ts` | claiming or creating any listing (report only); Apple Business Connect, Bing Places, Nextdoor, chamber and city directories not specifically handled |
| NAP consistency | PARTIAL | `lib/checks/nap.ts` (compares name, address, phone across directory pages; report only) | fixing old addresses; removing duplicates |
| Data aggregators | MISSING | none | submit once; check spread |

### 1.3 Local site work

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Location pages | PARTIAL | `lib/schema/build.ts` (local schema per location, up to 3 locations); `lib/connector/publish.ts` can publish pages | unique location copy; local photos; map embed; hours; local reviews on page; directions; page per service area |
| Local keywords | PARTIAL | `lib/keywords/*`; city guard in prompts (`lib/gbp-poster.ts`) | "near me" intent; neighbourhood names |
| Local content | PARTIAL | blog and post pipeline uses city and facts (`lib/content.ts`, `lib/niche-posts.ts`) | local guides; event coverage; local case studies; community pages |
| Local links | PARTIAL | `lib/backlinks/run.ts` link-gap cards | sponsors; local press; schools and charities; partner businesses; local blogs (no local targeting) |

### 1.4 Local offline and community

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Events; sponsorships; flyers; signage with QR; direct mail; radio; neighbour partnerships | HUMAN | `lib/learning/review-ask.ts` makes a QR card only | physical work; people on site |

### 1.5 Local measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Local numbers | PARTIAL | `lib/gmb.ts` `getProfileActions`; `lib/checks/ratings.ts`; `lib/workspace/rivals.ts` | map pack rank by grid; bookings |

## 2. Reviews and reputation

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Platforms | PARTIAL | Google reply/post in `lib/gmb.ts`; other platforms read in `lib/checks/reviews-elsewhere.ts`, `lib/checks/ratings.ts` | replying or asking on Facebook, Yelp, Trustpilot, G2, Capterra, app stores; picking 2 or 3 to focus on |
| Asking | DONE | `lib/learning/review-ask.ts`; `app/api/workspace/review-ask/route.ts` (email, SMS, QR card, validated Google link, pushed as a draft via `lib/email-integrations`; neutral, no gating, no incentive) | timing after value; automatic single follow-up |
| Replying | DONE | `lib/approvals.ts` `draftReviewReply` (tone by stars, brand voice, same language, guardrails) and `approveReviewReply`; `app/api/cron/review-drafts/route.ts` (nightly, autopilot modes) | reply-within-days alert; moving disputes private |
| Negative reviews | PARTIAL | star-tiered apology in `lib/approvals.ts`; negatives never auto-post under "positive" mode (`review-drafts` cron) | fix the issue; ask for an update; flag fake or policy-breaking reviews |
| Use of reviews | PARTIAL | `lib/learning/reviews.ts`, `reviews-rules.ts` (verbatim quote posts, praise themes into the week plan) | site widgets; review schema; ads; sales decks |
| Testimonials and case studies | MISSING | none beyond review quote cards | ask; interview; approve; photo; video; case study writing |
| Monitoring | PARTIAL | review sync in `review-drafts` cron; rating trend `lib/checks/ratings.ts` | new-review alerts; brand mention alerts |
| Crisis plan | MISSING | none | who speaks; holding statement; channels; timeline; review after |
| Numbers | PARTIAL | `lib/gmb.ts` `getReviewsWithTotals`; `components/workspace/learning/ReviewGrowth.tsx`, `ReviewsView.tsx` | reply rate; reply time; complaint themes (praise themes only) |

## 3. PR

### 3.1 Foundations

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Story bank | MISSING | `lib/insights.ts` content ideas are not a story bank | founding story; data stories; customer stories; opinions; milestones |
| Press kit | MISSING | none | boilerplate; fact sheet; logos; photos; bios; contact |
| Media list | MISSING | none | outlets; journalists; beats; newsletters; podcasts; local and trade press |
| Spokespeople | HUMAN | none | a person must speak and be trained |

### 3.2 Tactics

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Press releases | MISSING | none | angle; headline; quote; facts; distribution |
| Pitches | MISSING | none (outreach is cards only by design) | one-journalist pitch; follow up once |
| Journalist request services | MISSING | none | daily check; quotable answers |
| Reactive comment | MISSING | `lib/trends.ts` watches trends but writes no comment | news watch; comment within hours |
| Data-led PR | MISSING | none | survey or dataset; method; findings; visuals; landing page |
| Bylines and guest articles | MISSING | blog pipeline posts to the owner's own site only | topic; outlet fit; draft; bio link |
| Podcasts | HUMAN | none | guest recording needs a person |
| Awards and lists | MISSING | none | find; deadlines; entry; badges |
| Speaking | HUMAN | none | a person on stage |

### 3.3 PR measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Coverage numbers | PARTIAL | `lib/backlinks/run.ts` (links earned); `lib/ga.ts` (referral traffic, AI referrals); `lib/ai-measure.ts` (AI mentions) | coverage count; outlet quality; branded search lift |

## 4. Backlinks and off-site

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Audit | DONE | `lib/backlinks/run.ts`, `view.ts` (summary, new and lost referring domains, top domains, top 3 competitors, link-gap list); `components/workspace/BacklinksPanel.tsx` | unlinked mentions |
| Assets that earn links | MISSING | none | research; statistics pages; tools; templates; guides; visuals |
| Outreach | PARTIAL | link-gap list as a prospect list (`lib/backlinks/run.ts`) | contact found; personal email; value offered; follow-up; result log (Winnie never emails a site) |
| Tactics | PARTIAL | suggested action cards (`lib/backlinks/rules.ts`) | resource pages; broken links; guest posts; round-ups; partner pages; testimonials; supplier pages worked beyond a card |
| Listings | PARTIAL | `lib/checks/profiles.ts` (missing directory profiles) | software directories; marketplace listings; alternatives sites; community listings |
| Rules | PARTIAL | `lib/backlinks/rules.ts`; cards-only policy | sponsored-tag checks on paid links |
| Handoff log | PARTIAL | cards in `app/api/workspace/backlinks/route.ts` | per-target status; next actor; blocker log (unverified) |
| Numbers | PARTIAL | monthly history in `lib/backlinks/run.ts` | link quality score; links live vs pitched |

## 5. Partnerships

### 5.1 Types

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Partner types | MISSING | none for customers (`(marketing)/refer` is Winnie's own) | all |

### 5.2 Programme build

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Programme build | MISSING | none | partner profile; offer; terms; agreement; tracking |

### 5.3 Recruiting

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Recruiting | MISSING | none | list building; warm contacts; outreach; calls; sign-up page; onboarding |

### 5.4 Running

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Activation | MISSING | none | first push; training; co-branded page |
| Co-marketing | MISSING | none | joint webinar; guest swaps; newsletter swap; bundle; joint case study |
| Integration marketing | MISSING | none | listing page; launch post; partner newsletter; in-app mention |
| Comms | MISSING | none | monthly update; leaderboard; assets |

### 5.5 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Partner numbers | MISSING | none | all |

## 6. Customer referral programme

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Reward design | MISSING | none for customers | give and get; reward type; caps |
| Mechanics | MISSING | none | link or code; share buttons; message; tracking; fraud checks; payout |
| Promotion | MISSING | none | in-app; post-purchase; email; invoice footer; page |
| Numbers | MISSING | none | share rate; referred sign-ups; conversion; cost |

## 7. Events, webinars and podcasts

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Webinars | MISSING | none | topic; page; promo emails; ads; reminders; run of show; follow-up |
| In-person events | HUMAN | none | a person must attend |
| Own events | HUMAN | none | venue and people |
| Own podcast | HUMAN | none | recording needs a host |
| Virtual summits and lives | HUMAN | none | live guests needed |
| Numbers | MISSING | none | registrations; attendance; leads; pipeline; cost |

## Totals

Bullets: 67. DONE 5 | PARTIAL 21 | MISSING 33 | HUMAN 8.

## Top 15 gaps to build first

1. Customer referral programme (section 6): add `lib/referrals/` plus `app/api/workspace/referrals/route.ts`; unique link per customer, tracked through the `/tag.js` click capture (`lib/roas/rules.ts`), reward card for the owner to approve.
2. GBP Q&A: seed and answer questions from site facts; add `lib/gmb-qa.ts` and a nightly step in `app/api/cron/review-drafts/route.ts`, owner approval first.
3. GBP details and hours write: description, categories, hours, services, using profile facts only; extend `lib/gmb.ts` with PATCH calls and a draft card in `GoogleListingView.tsx`.
4. GBP media: upload brand-library photos monthly; `lib/gbp-media.ts` reading `lib/library/*`, no stock images.
5. GBP post CTA button and UTM website link: add `callToAction` in `postToGmb` (`lib/gbp-poster.ts`).
6. Review alerts and reply-time tracking: store reply timestamps and email a notice on a new negative review; `lib/reviews-alerts.ts` hooked into the `review-drafts` cron.
7. Complaint themes and reply rate: extend `lib/learning/reviews.ts` with a complaint pass and show in `ReviewGrowth.tsx`.
8. Testimonial and case study kit: draft a case study from a 5-star review plus a consent request card; `lib/learning/testimonials.ts`.
9. PR kit: press kit, story bank, press release and pitch drafts from profile facts, handed off as text only; `lib/pr/` with a `/dashboard/pr` view.
10. Unlinked mentions in the backlink audit: search brand name via DataForSEO and list pages without links; `lib/backlinks/mentions.ts`.
11. Partner and affiliate programme kit: terms text, partner page and tracked links; `lib/partners/`.
12. Duplicate listing and suggested-edit watch: extend `lib/checks/nap.ts` to flag duplicates and name changes.
13. Location pages: draft unique pages per location via `lib/connector/publish.ts`; `lib/local/location-pages.ts`.
14. Crisis plan and holding statement template: generated once from brand voice; `lib/reputation/crisis.ts`.
15. Webinar kit: topic, landing copy, promo and reminder email drafts, handed to the owner's email platform; `lib/events/webinar.ts` using `lib/email-campaigns/write.ts`.

## Build status (branch tree/social-email-local-cro, 2026-12-15)

Tests: `scripts/test-marketing-checks.ts`.
- `lib/local/gbp-checks.ts` DONE (module): completeness check (description, categories, hours, holiday hours, services, photos, logo, cover, Q&A, post freshness, website, phone, duplicate) with `winnieWrites` marking what Winnie drafts vs what the owner uploads; `postBody` builds a Google post with a call-to-action link. NOT yet wired into `gbp-poster.ts` or fed from `gmb.ts`.
- `lib/local/review-alerts.ts` DONE (module): new low review alert, unanswered alert, who to ask next (neutral ask, 90 day gap). Not yet called from the review fetch.
- `lib/pr/kit.ts` DONE (module): press release, partner pitch, referral ask, webinar plan, testimonial permission ask, crisis reply. Facts only; missing facts become owner to-dos; Winnie sends nothing.
Not reached: wiring any of these into the weekly run or the UI, testimonial store, backlink mention search, duplicate listing watch in `nap.ts`. HUMAN: sending kits, replying publicly, legal check on a crisis, consent for recordings.

## Build status 2026-12-16

Built (branch gaps/local, no schema change; data lives in MockActivity):
- Testimonial store: `lib/reputation/testimonials-rules.ts` (pure) + `testimonials.ts` (type "testimonial"). Quote, source, date, consent (granted / asked / none), withdrawn flag. Writers see ONLY consented, non-withdrawn quotes through `primeFacts` (`learning/facts.ts`), and the block tells them not to invent others. `unstoredQuotes` catches a quote that is not in the store. API: `/api/workspace/testimonials` (GET, POST save, POST consent).
- Unlinked brand mentions: `lib/backlinks/mentions(-rules).ts`. DataForSEO search in Standard mode from the monthly backlinks cron, Live only when the owner asks. Checks each page for a link to the site and drafts a polite link request. The owner sends it; Winnie never emails a site.
- Duplicate listing watch: `duplicateWatch` in `checks/nap.ts`, run inside the listings check (`ListingsResult.duplicates`). Flags a directory listed twice, another spelling of the name, another phone, another address.
- Wiring: weekly run notes (`reputation/notes.ts` in `agent/week.ts`), cron route `/api/cron/backlinks`, chat tool `reputation` (topics testimonials, link_requests, pr_kit; kits from `pr/kit.ts`), read-only, paid plans, drafts only.
- Tests: `scripts/test-reputation.ts`.

Not built / flagged:
- No dashboard or Briefing card UI for testimonials, link requests or the PR kits yet; they show in chat and the weekly notes only.
- Saving a testimonial is an API call, not a chat tool (chat never writes without a confirm tap).
- Owner-triggered Live mention refresh has no route or button yet (the function supports it).

Screens added (gaps/screens):
- Customer quotes: `components/workspace/TestimonialsPanel.tsx` on `/dashboard/reviews` (list with consent state, source and date; add a quote; "They said yes"; Withdraw). Uses `/api/workspace/testimonials`.
- Link requests: `components/workspace/MentionsPanel.tsx` under `/dashboard/research?tab=links` (pages naming you without a link, drafted request with Copy, last searched, "Search again"). New route `/api/workspace/mentions` (GET stored; POST runs the Live mention search for the signed-in user, paid plans, once per 24 hours from the stored search time). View logic in `lib/backlinks/mentions-view.ts`, tests in `scripts/test-mentions-view.ts`.
- Still not built: PR kit screen and a Briefing card.
