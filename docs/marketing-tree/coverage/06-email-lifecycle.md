# Coverage: 06 Email, SMS, lifecycle and retention

Audit of `docs/marketing-tree/06-email-lifecycle.md` against the code in `src/` (read-only, static read; nothing was run live).
All paths are under `src/` unless stated.
Scope rule applied: only features that do the work for the CUSTOMER's business count. Winnie's own emails to its own users (`lib/marketing-email.ts`, `nurture.ts`, `welcome.ts`, `abandoned-checkout.ts`, `unsubscribe.ts`, `lib/retention/*`, the `/refer` program) were ignored.
What exists for customers: one monthly email written for the owner (`lib/email-campaigns/*`, cron `app/api/cron/email-campaigns`, every 28 days, Pro/Growth/Full), a review-request kit (`lib/learning/review-ask.ts`: email, 160-character text, QR card), chat-written one-off emails (`lib/chat/*`), and handoff as a DRAFT to the owner's platform (`lib/email-integrations/*`: Klaviyo, Mailchimp, Constant Contact, Brevo, MailerLite, ActiveCampaign, Kit). Winnie never sends customer email and holds no customer list. Nothing reads opens, clicks or revenue back from the platforms.

## 1. Email foundations

### 1.1 Deliverability

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Domain setup | HUMAN | n/a | DNS records owner-controlled |
| Sending identity | PARTIAL | `lib/email-integrations/client.ts` (remoteSenders, setSender) | reply-to that is read; marketing sub-domain; from-name guidance |
| Warm-up | HUMAN | n/a | platform controls sending volume |
| List health | HUMAN | n/a | platform owns the list |
| Monitoring | MISSING | grep for opens/clicks/bounces in `lib/email-integrations` found nothing | inbox placement; Postmaster Tools; bounce and complaint rate; blocklist checks |
| Content factors | PARTIAL | `lib/email-campaigns/render.ts` (HTML plus plain-text version, one button link) | text-to-image ratio; link domain check; URL shortener check |

### 1.2 List growth

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Sign-up points | MISSING | none found | all |
| Lead magnets | MISSING | none found | all |
| Form copy | MISSING | none found | all |
| Consent | MISSING | `docs/email-integrations-setup.md` (platform holds consent) | express vs implied; consent records; date and source |
| Welcome hand-off | MISSING | none found | instant delivery; tag by source; tag by interest |

### 1.3 Data and segments

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Fields | MISSING | none found (no customer list in Winnie) | all |
| Behaviour | MISSING | none found | all |
| Segments | MISSING | none found | all |
| Sync | MISSING | `lib/email-integrations/client.ts` (pickList only chooses the target list for a draft) | CRM; store; app events; ad platforms; duplicate clean-up |

### 1.4 Compliance

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| CAN-SPAM, CASL, GDPR | PARTIAL | `lib/email-campaigns/render.ts` (business, mailing address, platform unsubscribe tag or "reply" opt-out in footer), `app/api/cron/email-campaigns/route.ts` (needs mailing address), `lib/email-campaigns/write.ts` (honest-subject rules), `lib/guardrails.ts` finishEmail (owner disclaimer) | one-click unsubscribe header (platform side); honour-within-days check; GDPR basis; no-platform "reply unsubscribe" path is untested live |

## 2. Email types

### 2.1 Automated flows

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Welcome | MISSING | none found for customers | all 4 emails; timing |
| Lead nurture | MISSING | none found for customers | all |
| Onboarding | MISSING | none found for customers | all |
| Abandoned cart | MISSING | none found | all |
| Browse abandonment | MISSING | none found | all |
| Post-purchase | PARTIAL | `lib/learning/review-ask.ts` (review request only) | thank you; how to use; cross-sell; refill reminder |
| Trial | MISSING | none found for customers | all |
| Renewal and billing | MISSING | none found for customers | all |
| Re-engagement | MISSING | none found | all |
| Win-back | MISSING | none found for customers | all |
| Milestones | MISSING | none found | birthday; anniversary; usage milestones |
| Review and referral asks | PARTIAL | `lib/learning/review-ask.ts`, `app/api/workspace/review-ask/route.ts` (email, text, QR, Google review link; draft handoff; Pro only) | timing trigger after value (owner sends it by hand); referral link |

### 2.2 Campaigns

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Newsletter | DONE | `lib/email-campaigns/write.ts`, `facts.ts`, `facts-rules.ts`, `render.ts`, cron `email-campaigns` (reason to open or one question to owner, one story, one CTA, 28-day rhythm, draft in platform) | multiple sections (one idea by design) |
| Promotions | PARTIAL | `lib/email-campaigns/facts.ts` (season angle, 35-day lead), `lib/chat/*` (email on a topic) | launch, sale, last-call structure; offers are blocked unless the owner gave them |
| Announcements | PARTIAL | `lib/chat/*`, `lib/email-campaigns/facts.ts` (services angle) | price change; policy change; event; feature announcement flow |
| Content sends | DONE | `lib/email-campaigns/facts.ts` (posts from the last 45 days as the angle), `lib/email-campaigns/write.ts` | case study and report as distinct types |
| Surveys | MISSING | none found | NPS; feedback; research invite |

### 2.3 Transactional

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Receipts, shipping, resets, alerts, invoices | HUMAN | n/a | store or app system sends them |

### 2.4 Sales emails

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Proposal, follow-up ladder, recap, breakup | MISSING | none found for customers (the GrowthTurbine CRM is a separate product) | all |

## 3. Writing each email

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Subject line | PARTIAL | `lib/email-campaigns/write.ts` (schema max 60 characters, banned words, no clickbait rules) | target about 45; 2 variants; personal where true |
| Preview text | DONE | `lib/email-campaigns/write.ts` (max 100), `render.ts` (preheader) | none |
| From name | PARTIAL | `lib/email-integrations/client.ts` setSender | person vs brand guidance; consistency check |
| Opening line | DONE | `lib/email-campaigns/facts-rules.ts` (FILLER regex blocks "just checking in"), `write.ts` (opens from a real fact) | none |
| Body | DONE | `lib/email-campaigns/write.ts` (2-4 paragraphs, 70-150 words each, 40-200 total check, facts-only numbers whitelist) | niche-specific examples are only what the facts give |
| CTA | DONE | `lib/email-campaigns/write.ts` (one button, link index), `render.ts` | text link beside the button |
| PS | MISSING | `render.ts` states "no PS" | second CTA; dated news hook |
| Personalisation | PARTIAL | `lib/email-campaigns/render.ts` (first-name greeting or platform merge tag) | company; industry; behaviour; per-recipient facts |
| Hooks and phrases | PARTIAL | `lib/email-campaigns/facts-rules.ts` HOOK_KINDS (note, page, post, season, review, services; review themes carry customer words) | question subject; number; "quick question"; real deadline hook |
| Words to avoid | DONE | `lib/email-campaigns/write.ts` (BANNED regex, offer regex, invented number/price, dash, placeholder; reject and retry once) | none |
| Design | PARTIAL | `lib/email-campaigns/render.ts` (single column HTML plus text, footer with address) | dark-mode safe; alt text; brand header; live-text check |
| QA | PARTIAL | `lib/email-campaigns/write.ts` (placeholder and link checks, word count) | render tests; spam score; fallback values; seed-list send |

## 4. Sending and testing

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Timing | PARTIAL | `lib/email-integrations/client.ts` scheduleCampaign (owner-picked time plus confirm tick), 28-day cadence in `lib/email-campaigns/store.ts` | best day and hour; time zone; send-time suggestion |
| A/B tests | MISSING | none found | all |
| Throttling | HUMAN | n/a | platform batches sends |
| Suppression | HUMAN | n/a | platform owns suppression lists |

## 5. Email measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Numbers | MISSING | `lib/proof/measure.ts` and `lib/workspace/reports.ts` count handoffs only | delivery; opens; clicks; click-to-open; replies; conversion; revenue per send; unsubscribes; complaints |
| Flow health | MISSING | none found | revenue per flow; drop-off by step |
| List health | MISSING | none found | growth; churn; engaged share |
| Actions | MISSING | none found | weak subject, weak click, high unsubscribe responses |

## 6. SMS and messaging

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Consent | MISSING | none found | opt-in; records; quiet hours; STOP and HELP; 10DLC |
| Types | PARTIAL | `lib/learning/review-ask.ts` (review ask text) | welcome; cart; shipping; flash sale; appointment reminder; two-way support |
| Writing | PARTIAL | `lib/learning/review-ask.ts` (160 characters or fewer, one link) | brand name first check; other message types |
| WhatsApp | MISSING | none found | all |
| Push and in-app | MISSING | none found | all |
| Chat | MISSING | none found | greeting; bot flows; hand-off; lead capture |
| Measurement | MISSING | none found | all |

## 7. Lifecycle and retention

### 7.1 Stages

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Stages | MISSING | none found for customers | all stage definitions and key actions |

### 7.2 Onboarding

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Onboarding | MISSING | Winnie's own onboarding does not count | all for the customer's users |

### 7.3 Engagement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Engagement | MISSING | none found for customers | usage tracking; health score; adoption nudges; tips; weekly summary; milestones |

### 7.4 Churn prevention

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Risk signals | MISSING | `lib/retention/*` is Winnie's own subscribers (not counted) | all |
| Saves | MISSING | same | outreach; training; plan change; pause |
| Cancel flow | MISSING | same | reason question; offers; exit survey |
| Dunning | MISSING | same | retries; emails; grace period |

### 7.5 Expansion

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Upsell triggers, cross-sell, annual offer | MISSING | none found for customers | all |

### 7.6 Loyalty and advocacy

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Loyalty programme | MISSING | none found | all |
| Referral programme | MISSING | `/refer` is Winnie's own program (not counted) | reward; code; share tools; tracking; payout for the customer |
| Reviews | PARTIAL | `lib/learning/review-ask.ts` (ask), `lib/gmb.ts` (read reviews, post a reply), `app/api/cron/review-drafts/route.ts` (reply drafts) | platform choice beyond Google; ask timing automation |
| Customer stories | MISSING | none found | pick; interview; approve; publish |
| Customer events, community, early access | MISSING | none found | all |

### 7.7 Win-back

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Win-back | MISSING | none found for customers | lapsed list; reason groups; messages; offer; 30/60/90 timing |

### 7.8 Retention measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Retention measurement | MISSING | none found for customers | churn; cohorts; repeat rate; CLV; NRR; NPS; time to value; reasons for leaving |

## Totals

Totals (bullets): DONE 7, PARTIAL 17, MISSING 47, HUMAN 6 (77 bullets).

## Top 15 gaps to build first

1. Read results back from the owner's platform (opens, clicks, unsubscribes, revenue): add `lib/email-integrations/stats.ts` with one adapter method per platform, shown in `components/workspace/EmailView.tsx`.
2. Welcome flow (3-4 emails) written as drafts: new `lib/email-campaigns/flows/welcome.ts` reusing `write.ts` guardrails.
3. Abandoned cart and browse abandonment flow copy for store customers: `lib/email-campaigns/flows/cart.ts`, handed to the platform as a flow draft.
4. Lead nurture per industry (education, proof, ask): `lib/email-campaigns/flows/nurture.ts`.
5. Subject line A/B variants (2 per email) and a ~45 character target: extend the schema in `lib/email-campaigns/write.ts`.
6. Win-back and re-engagement flow copy: `lib/email-campaigns/flows/winback.ts`.
7. Post-purchase flow (thank you, how to use, review ask): `lib/email-campaigns/flows/post-purchase.ts` reusing `lib/learning/review-ask.ts`.
8. PS line with dated news hook: add an optional PS field in `write.ts` and `render.ts`.
9. Pre-send QA: spam score, link domain and shortener check, alt text, dark-mode safe markup: new `lib/email-campaigns/qa.ts`.
10. Promotion and announcement email types with owner-supplied offer: `lib/email-campaigns/types.ts` plus a form in `EmailView.tsx`.
11. Deliverability check (SPF, DKIM, DMARC lookup by DNS): new `lib/email-campaigns/dns-check.ts` that tells the owner what to fix.
12. Send-time and frequency suggestion per platform and time zone: `lib/email-campaigns/timing.ts`, used by scheduleCampaign.
13. Segment-aware copy via platform segment read (new, engaged, lapsed): extend `lib/email-integrations/client.ts` with remoteSegments.
14. SMS pack beyond review ask (appointment reminder, cart reminder, flash sale text): extend `lib/learning/review-ask.ts` into `lib/sms/write.ts`.
15. Survey and NPS email with a response form link: `lib/email-campaigns/flows/survey.ts`.

## Build status (branch tree/social-email-local-cro, 2026-12-15)

Built, pure and fixture-tested (`scripts/test-email-qa.ts`, `scripts/test-email-flows.ts`):
- Gap 9 DONE (module): `lib/email-campaigns/qa.ts` (subject, preview, spam words, link domain/shortener/http, alt text, text-to-image, dark mode, unsafe markup, unsubscribe, address, PS) and `checkSender` (free-mail from, no-reply, from-name, other domain).
- Gap 11 DONE (module): `lib/email-campaigns/dns-check.ts` (SPF, DKIM selectors, DMARC lookup, injectable resolver). HUMAN: the owner edits DNS; the module returns the exact record to add.
- Gap 12 DONE (module): `lib/email-campaigns/timing.ts` (day, hour, frequency, avoid list; own data first, typical otherwise).
- Gaps 2, 3, 4, 6, 7, 15 DONE (module): `lib/email-campaigns/flows/specs.ts` (welcome 4, nurture 4, post-purchase 3, abandoned cart 3, browse 2, win-back 3, re-engagement 2, survey 1, appointment 2), `flows/write.ts` (Claude writer, stored as `email_flow` rows, NeedsOwnerNote when facts are thin), `flows/rules.ts` (validator: numbers, offers, filler, dashes, placeholders, button, A/B subjects, QA). Owner wires the trigger and delays in their own platform (the pack carries a plain how-to).
- Gap 5 DONE inside flows (two subjects per email, ~45 characters); gap 8 DONE inside flows (PS only where the spec allows and the facts give a dated reason). The monthly email in `write.ts` is unchanged.
- Gap 14 DONE (module): `lib/sms/write.ts` (welcome, appointment, cart, flash sale with owner-given offer, shipping, follow-up; STOP wording, one link, quiet hours, 10DLC note).
Not reached: wiring flow writing into the cron/UI (`EmailView.tsx`), gap 1 (read results back), gap 10 (promotion types), gap 13 (segments), handoff of flow drafts through `pushCampaign`, consent and list-growth items. QA and DNS check are not yet called from `scheduleCampaign`.

### Wired (phase 2)
- QA, sender and DNS checks run inside pushCampaign and scheduleCampaign (lib/email-campaigns/preflight.ts): fixes block with a plain message; tips and partial DNS only show.
- Flows: /api/workspace/email-flows (write, push as draft) and an "Emails that run themselves" card on Email & Flows.
