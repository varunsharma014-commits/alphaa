# Working rules for Alphaa (read first, every machine)

These are Varun's decisions and the lessons learned while building Alphaa, moved out of one Mac's
private Claude memory on 2026-12-02 so every machine and every Claude account works the same way.
`CLAUDE.md` = how the code works. `docs/voice-guide.md` = how every sentence reads. This file = how
to work, what's decided, and what's still open. When a decision changes, update this file in the
same commit.

No secrets in this file, ever. Keys live on Railway only.

## 1. How to work

- **Varun is the only person on this repo.** Push verified changes straight to `main` (that deploys
  to Railway prod). Don't ask before pushing; tell him after what went live. Still ask first for
  anything destructive: deleting data, DB schema changes beyond a normal migration, Stripe/billing
  changes, real charges.
- **Before starting:** `git checkout main && git pull origin main`. Two machines work on this repo:
  pull before every task, keep commits small, push soon. If a push is refused:
  `git pull --rebase origin main`. Never force push.
- **Verify before every push** (all three, run bare, never piped into `head`/`grep`, which hides a
  failure and once pushed a broken build):
  ```
  ./node_modules/.bin/tsc --noEmit > /tmp/tsc.log 2>&1 && echo TSC_OK
  npx next lint --quiet > /tmp/lint.log 2>&1 && echo LINT_OK
  RESEND_API_KEY=re_build_placeholder ./node_modules/.bin/next build > /tmp/build.log 2>&1 && echo BUILD_OK
  ```
  - Never `npm run build` locally: it runs `prisma migrate deploy` against the real DB.
  - Never `npx tsc` (downloads the wrong package).
  - Lint ERRORS fail the Railway build even when tsc passes. The usual one: an internal link must be
    `<Link href>` from `next/link`, never `<a href="/dashboard/...">`.
  - Fresh checkout: `npm install`, then `./node_modules/.bin/prisma generate`.
  - `next/font` "Cannot read properties of null (reading '1')" for Noto_Sans_Arabic = Google Fonts
    flake: `rm -rf .next` and build again.
- **After pushing,** watch the deploy until it's SUCCESS:
  `railway deployment list --service alphaa --json` (deploys can take 10 to 20 minutes). Then check
  the change on alphaa.app.
- **Secrets:** never print them, never paste them in chat, never copy `.env` files between machines
  or projects. Run scripts that need prod settings with `railway run --service alphaa -- <cmd>`.
  Varun adds or changes Railway variables himself.
- **Tests that touch the outside world:** no real charges, no customer emails, no publishing on real
  accounts. Railway's Stripe key is LIVE. The chat agent must not be told to publish on a real
  account during testing.
- **Background jobs** run inside the web process (`lib/cron-scheduler.ts`) and die on every deploy.
  New weekly jobs need an hourly catch-up window plus per-brand dedupe and a `running` flag
  (see CLAUDE.md "Cron Jobs").
- **Large work:** several agents in parallel is fine (Varun asked for it). Give each one its own
  git worktree created from this repo, and list the protected wording (section 3) in every copy brief.
- **Replies to Varun:** short. Bullets over paragraphs. Plain words.

## 2. Product decisions (don't reopen)

- **Name** is "Agent Winnie" (2026-12-09). **Markets:** US + Canada first; UK/DE/FR/IT/UAE = paid ads only. Organic posts on our own pages (LinkedIn, Facebook, Instagram) are English and for US/Canada only: the `m_<market>_w<n>` local-language posts in `brand/social/posts/` are retired, never post them. Every bio or About lists the whole marketing (all nine jobs), never AI search alone.
- **Plans** (new prices proposed 2026-12-24, not live until the owner approves the rollout; were $299 / $599 / $999 since 2026-12-04): Free $0 = one weekly check (one question), one finished piece a month (blog post or social post, the owner picks) and a monthly site summary, no card. Starter $29 = the weekly basics (4 blog posts, a social post and a Google post a week, review replies, AI checks; no paid plan is AI search only). Pro $79 = more of each, plus review requests, customer emails, lead tracking, competitors, 3 locations, 8 blog posts a month. Growth $199 = Pro +
  ads for 2 ad accounts, 5 locations, +$49 per extra ad account, early-access waitlist until Google and Meta ads
  access is approved. Yearly = two months free ($290 / $790 / $1,990 a year). Limits per plan live in one table, `src/lib/plan-limits.ts`. 30-day money-back on the
  first payment (`REFUND_LINE`; replaced the 7-day refund). Still no free trial; there is a Free plan (no card) and the free check. Existing subscribers stay on the Stripe price they bought (old prices are not archived
  by the script). The code refuses to sell a Stripe price whose amount is not in `PLAN_PRICES`, so
  the new price ids must be on Railway before this code deploys.
- **Guarantee:** "If AI names you in fewer than 1 in 10 answers after 90 days, your next month is
  free." Keep it that short.
- **Cancel flow:** ask the reason, then offer 50% off the next 3 months, a 1 or 2 month pause, or a
  move to Starter. Say honestly that results take time ("give me 3 months"). No 3-month plan.
- **Ads:** ROAS is THE number owners look at; show it first, tracked vs estimated labelled honestly.
  Meta, Google, LinkedIn only. TikTok is off everywhere (code stays behind a flag).
  Ads access is per platform (we charge per ad account): never show Google ads steps to someone who
  only runs Meta. Agency-style access is the main "Connect your ads" path (Google MCC link, Meta
  partner); our own app sign-in is the second option once approved.
- **Email:** Alphaa WRITES customer emails and hands them to the business's own platform as drafts
  (Klaviyo, Mailchimp, Constant Contact, Brevo, MailerLite, ActiveCampaign, Kit). Alphaa never sends
  customer email. No HubSpot, no Unipile, no Resend for customers. Resend is only for our own emails
  to our users. No platform = copy/download + Brevo or MailerLite free plans.
- **Review requests:** handed to their email platform too (plus QR code), never sent by us.
- **Our emails to users:** one briefing per PERSON a week (not per brand), max one non-transactional
  email per inbox per 20h, nothing to test or reviewer brands (`lib/email-gate.ts`).
- **Onboarding after payment:** three essentials only (voice, brand, one key connection), each with
  "Do it later". Everything else is asked at the moment it's needed, next to the work it unlocks, and
  only if not done yet. No day-by-day setup schedule. Tracking & Setup shows one card at a time.
- **First-day AI ceiling** $3 per brand for the first 24 hours.
- **Learned rules** from the owner's edits wait for the owner's Keep before they apply.
- **Ratings:** use Google's own rating. Starter gets one gentle Search Console email.
- **Data providers:** DataForSEO for all search data (Standard mode for crons, Live only when a
  person waits). Apify is gone, never add it back. ScrapeCreators (pay per use) for Instagram
  trending and competitors' Meta/LinkedIn ads, on once `SCRAPECREATORS_API_KEY` is set.
- **Ghost and HubSpot publishing:** not wanted.
- **Sales push** (100 licences a month, $5K ads): only AFTER the build is finished and app approvals
  are in. Outreach domains getalphaa.com and tryalphaa.com: warm-up only for now.

## 3. Copy

- Follow `docs/voice-guide.md` for every string in the app, and the Copy glossary in CLAUDE.md §13.
  `node scripts/check-ui.mjs <files>` flags retired words.
- First person "I" in the app, emails, homepage and /start. Blog and industry page bodies keep
  Varun's human voice and SEO words. Legal pages = "we".
- Lead with the outcome (customers found, time back), mechanics second or nowhere. No invented
  numbers, customers or results; real data only. No "best"/"#1"/guaranteed rankings. No dashes as
  punctuation.
- **Protected owner wording, never change in any sweep:** the homepage hero sentence (including
  "viral" and "$300K/year CMO"), the "Our Guarantee: … Guaranteed!" card, the final CTA
  "Running a business is hard. Alphaa can help!" on every marketing page, and `GUARANTEE_LINE`.
- Social creatives: 4-5 word headline on one image, go through `lib/creative` (5 options, code
  checks, AI review). Rules in `docs/creative-rules.md`.
- Legal safety: no stock, web or AI photos of people; no invented claims (see CLAUDE.md §12).

## 4. Brand look

Light only. Colourful orb logo + pastel blocks (pink, blue, yellow, green, purple), ink type
(`brand/color/`). Marketing nav says "Solutions". Never dark mode, never stock photos.

## 5. Accounts and where things live (no secrets)

- GitHub `varunsharma014-commits/alphaa`, Railway service `alphaa` (auto-deploys `main`).
- Stripe: Alphaa's own account, LIVE key on Railway. No test key exists.
- Google Cloud project `alphaa-497512` (OAuth, Google Ads API Basic access). Google Ads manager
  account 664-083-6362 (`GADS_MANAGER_CUSTOMER_ID`).
- Meta app "Alphaa" 29091869270477242 in business portfolio "GT" 574311160209067. App Review round 1
  (Page + Instagram posting) submitted 2026-11-19. Round 2 = ads + Instagram insights + hashtag
  search (docs/meta-app-review-submission.md). System user for partner access: "alphaaads".
- Reviewer login for app stores: review@agentwinnie.ai (comped; was meta-review@alphaa.app until 2026-12-11, same Clerk user and password). Never connect real client accounts
  or GT's Canva client designs to it.
- Shopify app and Webflow app: see docs; Shopify prices get updated to $29/$79/$199 only after
  Shopify approves (listing is locked during review). Until then the stores keep the old amounts;
  `shopifyPlanFor()` still maps them (`LEGACY_PLAN_PRICES` in constants.ts).
- alphaa.app mail = Cloudflare catch-all to Varun. DNS changes = Varun does them.

## 6. Open items (update as they close)

Varun to do:
- Generate the Meta system user token for "alphaaads"; set `META_SYSTEM_USER_TOKEN` and
  `META_PARTNER_BUSINESS_ID=574311160209067` on Railway.
- ScrapeCreators: sign up, set `SCRAPECREATORS_API_KEY` on Railway.
- Done 2026-12-06: Stripe webhook now gets `charge.refunded`; coupon `STAY_50_3MO` exists; Google
  manager account renamed to Alphaa. `ADMIN_EMAILS` is optional (Varun's address is built in).
- Varun (2026-12-06): Claude may create Stripe prices, change Stripe webhook events and set Railway
  variables for Alphaa. Still ask before a real charge or refund. Terms now say 30 days.
- Mailchimp and Constant Contact app registration; Meta round 2; LinkedIn Ads API application.
- Outreach domains: DNS for getalphaa.com / tryalphaa.com warm-up (Google Workspace limits to check).
- App resubmissions (what is done and what is left: docs/app-review-audit-2026-12-02.md, "Done live"):
  - Shopify (locked until 2026-12-15): Pro is $499 in Managed Pricing now (alphaa.app moved to
    $599 on 2026-12-04; change Shopify to $299 / $599 once the listing unlocks).
    Uninstall and reinstall on alphaa-test passed 2026-12-02 (same website, Starter, no Stripe).
    `shopify app deploy` done 2026-12-02 (version alphaa-ai-agent-4, webhooks on API 2026-10;
    Shopify CLI is on the second Mac now). Left: signed-out new-account install, ask about
    non-embedded, new screencast, then submit. Listing text is saved.
  - Google: review in progress, don't edit the console. Upload the new Ads video. The Tool Change
    form is filled in Chrome (design PDF: brand/apps/google-ads/); it needs the demo password, then Next.
  - Meta: round 1 still in review. Upload new videos as unlisted. Legal name everywhere:
    9629033 Canada Inc.
  - LinkedIn: Community Management API request sent by Varun 2026-12-02 (app 264619709). When
    approved, put the new client id and secret on Railway.
  - Webflow: two signed-out new-account installs; new video; resubmit. The form
    (developers.webflow.com/submit) now starts with "Sign in with Webflow" (Varun), then the
    fields in docs/webflow-marketplace-submission.md get pasted.
  - WordPress: real wordpress.org username, then submit plugin 1.8.1.
  - Wix (docs/wix-app-market-submission.md): filled 2026-12-02: company info + logo, contact
    emails, category Marketing, 5 keywords, Wix Blog required, 4 images
    (brand/apps/listing/color/wix, served from /apps/wix/), plans Starter $99 / $84 yearly and
    Pro $499 / $424 yearly on the Wix pricing page (to change to $299 / $254 and $599 / $509: prices
    moved on 2026-12-04). Version 2.0 (with the plans) released and
    the app profile updated 2026-12-02. 3 blockers left, all Varun's: payout account, phone
    number in Contact Info, the Security & Privacy answers + tick. Then Distribute > App
    distribution > "Submit to App Market". Video still to record.
- Claude may do dashboard work in Varun's signed-in Chrome (Varun, 2026-12-02: "its a lot faster
  this way"); Varun does final submissions, uploads, codes and secrets.

Code:
- Not yet tested with a real paying account: first-run screen, cancel flow and offers, chat publish.
  Plan: one Starter signup on a real card, refunded after (needs Varun's yes).
