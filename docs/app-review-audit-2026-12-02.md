# App review audit (2026-12-02)

Why: Shopify paused the submission until 2026-12-15 (rule 1.2.2, reference 138418) and other apps
were rejected more than once. Five read-only reviews ran against each platform's current rules.
This file lists what was found, what is fixed in code, and what only Varun can do. Update the
status column as items close. No secrets here.

Status: FIXED = in code on main. OWNER = needs Varun in a dashboard. OPEN = not built yet.

## Shopify ("Alphaa: AI Search Visibility", paused to 2026-12-15)

Rejection text: "the app failed to reflect the correct updated pricing plan on the app UI, and
does not allow us to select other plans."

| # | Finding | Rule | Status |
|---|---|---|---|
| S1 | The plan was only updated by the webhook or a fresh install, so a reviewer who changed plan and came back saw the old one. | 1.2.2 | FIXED: `syncShopifyPlan` reads Shopify live on Plan & billing, Plans, onboarding and (every 30 s) the dashboard layout |
| S2 | A review login on the comp list saw "Full access" and every plan button disabled ("Included with your account"). | 1.2.2 / 1.2.3 | FIXED: a Shopify-billed account always shows its Shopify plan |
| S3 | Growth card was a disabled "Coming to Shopify" button. | 1.2.3 | FIXED: every card opens Shopify's plan page |
| S4 | "Highest plan wins" when two subscriptions overlap hid a downgrade. | 1.2.3 | FIXED: newest subscription wins |
| S5 | Plans page showed our $99/$499/$799 while Shopify's page may show other prices. | 4.2.1 | FIXED: Shopify stores see "In Shopify", no price of ours. OWNER: make Partner Dashboard plan names contain Starter / Pro / Growth |
| S6 | Plan page handle: code default `alphaa`, toml `alphaa-ai-agent`. Wrong env = 404 plan page. | 2.1.1 | FIXED (default now the toml value). OWNER: confirm Railway `SHOPIFY_APP_HANDLE` |
| S7 | Login / sign-up was shown BEFORE Shopify OAuth on install. | 2.3.2, 2.3.4 | FIXED: `/start` goes straight to Shopify's grant screen; the token waits in an encrypted cookie; `/api/connect/shopify/finish` attaches it after sign-up (`lib/connector/shopify-attach.ts`) |
| S8 | Sign-up race: new merchant can land in the generic onboarding with Stripe checkout. | 1.2.1, 2.3.3 | FIXED: `ensureRow` creates the account row when the Clerk webhook lags; middleware keeps `redirect_url` for signed-in visitors |
| S9 | The app asks merchants to type a myshopify.com address (Settings, chat, /integrations/shopify). | 2.3.1 | FIXED: forms replaced by "Open the Shopify App Store" (`SHOPIFY_LISTING_URL`). OWNER: confirm the listing address, or set `NEXT_PUBLIC_SHOPIFY_LISTING_URL` |
| S10 | `embedded = false`, no App Bridge. Rules 2.2.2 / 2.2.3 may require an embedded home. | 2.2 | OWNER: ask Shopify review support in writing before resubmitting; OPEN if they say embedded is required |
| S11 | OAuth state unsigned, nonce never checked; bad hmac on /start ignored. | security | FIXED: HMAC-signed state + nonce cookie + 60 min expiry; an unsigned hmac is refused |
| S12 | Reinstall on a custom-domain store creates a new empty website each time. | 1.2.2 | FIXED: settings `shopifyShop` survives an uninstall and `siteForShop` matches on it |
| S13 | Failed connect (no blog, token error) falls through to Stripe onboarding. | 1.2.1 | FIXED: the row is marked as this store's before setup, so a failed connect goes to Shopify's plan page, never Stripe. Still OPEN: a store with no blog gets the "add a blog" message |
| S14 | `shop/redact` leaves store name, city, description on the row. | privacy | FIXED: `redactShopifyShop` (`lib/connector/shopify-redact*.ts`, tested in `test-shopify-install.ts`); re-checked 2026-12-15 |
| S15 | API version 2026-07 is supported, not latest. | polish | FIXED in code: `SHOPIFY_API_VERSION` and toml `api_version` = 2026-10, the latest stable on shopify.dev (2027-01 is a release candidate until 2027-01-01; bump then). Re-checked 2026-12-15. Reaches Shopify only with `shopify app deploy` (OWNER) |

Dev stores since April 2026: subscriptions have price 0 and `test: false`, so plans are matched by
NAME first. Shopify redirects to each plan's "welcome link" after approval, with `plan_handle` and
`shop`; downgrades wait for the end of the cycle but `activeSubscriptions` shows the new plan at once.

Test: `CONNECTOR_SECRET=test-only-key npx tsx scripts/test-shopify-install.ts`.

Owner, before resubmitting on 2026-12-15: run the full path on a development store (install signed out → approve → sign up → plan page → pick a plan → app opens; change plan up and down → Plan & billing shows it; uninstall → reinstall → plan page again), then re-record the screencast.

## Google (OAuth verification + Ads API)

| # | Finding | Status |
|---|---|---|
| G1 | `docs/google-ads-design.md` and `growth-platform-applications.md` say "not an agency, no manager account". The main path is now a manager link. Google compares the tool with the application. | FIXED: `docs/google-ads-design.md` rewritten (manager link first, sign-in second, Tool Change section). OWNER: send the Tool Change form |
| G2 | Demo video script: "Connect Google Ads" now opens the manager card, so a reviewer never reaches a consent screen. | FIXED: 12-shot script in `docs/google-ads-oauth-demo-video.md`. OWNER re-records |
| G3 | Privacy policy: says tokens are encrypted (main Google tokens were plaintext); `adwords` scope missing from §5; AI sharing under-described (reviews, Search Console queries, Ads data go into prompts); GA uses beyond AI referrals not listed. | Tokens FIXED: new tokens stored encrypted (`enc.v1:`); old rows need `scripts/backfill-google-token-encryption.ts` (OWNER runs it once, dry run first). Text: OWNER approves wording (privacy page is protected wording) |
| G4 | Ads OAuth `include_granted_scopes: "true"`. | FIXED |
| G5 | Disconnect doesn't revoke at Google (main, Ads); Drive revoke may kill sibling grants. | FIXED: revoke only when it is the last Google sign-in for that login |
| G6 | Main OAuth state unsigned, nonce unchecked, session not checked. | FIXED: signed state bound to the session (`scripts/test-google-oauth-state.ts`) |
| G7 | RMF gaps: stay on Basic access until the "Planned" items exist. | OWNER: don't apply for Standard yet |
| G8 | Raw Google text shown to users in three callbacks. | FIXED |
| G9 | Reviewer login is `meta-review@alphaa.app` (odd for Google); manager account still named "JGJ - Manager Account". | OWNER |

Owner, Cloud Console: app name + logo match the site, homepage `https://alphaa.app`, privacy link
exact, domain verified, listed scopes = scopes in use (drop `analytics.readonly` unless submitted
with a video, add `drive.file`), one justification per scope, Business Profile API quota not 0.

## Meta

| # | Finding | Status |
|---|---|---|
| M1 | Reviewer steps and videos (recorded 2026-11-19) describe the old UI. | Docs FIXED. OWNER re-records, one video per permission, 1080p, captions |
| M2 | Login configuration asks for 10 permissions; round 1 covers 5. Fallback scopes include `business_management`. | Code FIXED (5 scopes). OWNER: round-1 Login configuration with exactly the 5 |
| M3 | Instagram publishing when the Page role comes only through a Business portfolio needs `ads_management` + `ads_read`. | OWNER: test with such a Page before submitting |
| M4 | Disconnect leaves the same token in the `meta_ads_account` row; no revoke; no deauthorize or data-deletion callback. | FIXED: disconnect clears + revokes; `/api/webhooks/meta/deauthorize` and `/api/webhooks/meta/data-deletion`. OWNER: register both URLs in the Meta dashboard |
| M5 | Legal entity mismatch: "18355355 Canada Inc." (Data Handling draft) vs "9629033 Canada INC" (privacy) vs portfolio "GT". | OWNER: one name everywhere |
| M6 | Graph versions: `v27.0` (not listed) and `v21.0` (expires 2027-01-21). | FIXED, verified 2026-12-15. Posting uses `META_GRAPH_VERSION` (v24.0); ads, promote, tracking events and niche posts use `META_ADS_GRAPH_VERSION` (v26.0, `lib/social/graph-version.ts`). No `v27.0` or `v21.0` left in code. Meta's version list shows v26.0 as newest (v24.0 expires 2028-02-18, v25.0 2028-07-29) |
| M7 | Privacy §6a misses insights, follower snapshots, competitors' Instagram counts, hashtag data, retention after disconnect; names an old menu; lists TikTok. | OWNER approves wording |
| M8 | Raw provider text reaches owners; `/me/accounts` unpaged. | FIXED (`lib/social/errors.ts`). OPEN: `lib/agent/social-narration.ts` still prints an old stored error |

## LinkedIn

| # | Finding | Status |
|---|---|---|
| L1 | Default API version `202509` is sunset: company Page connect fails. | FIXED (default 202611). OWNER: set `LINKEDIN_VERSION` if it is set to an old value on Railway |
| L2 | A rejected Community Management app can't be re-reviewed: new app, @alphaa.app email, legal name, Page super admin verification. | OWNER |
| L3 | Standard-tier screencast misses "no member comments / commenter data shown" and test credentials; use-case text says "never posts to personal profiles" (it does). | Docs FIXED |
| L4 | Storage limits (profile data 8 weeks, social activity 6 months, reporting 1 year) not enforced; no LinkedIn Ads disconnect. | FIXED, verified 2026-12-15: `disconnectLiAds` (`lib/linkedin-ads/ops.ts`) is wired to op `li_disconnect` in `app/api/workspace/promote/route.ts` and a Disconnect button with confirm in `components/workspace/AdsExtras.tsx`. Storage limits: still OPEN |
| L5 | Advertising API doc relies on `LINKEDIN_ORG_SCOPES=1`. | Docs FIXED |

## Webflow

| # | Finding | Status |
|---|---|---|
| W1 | Sign-up race drops the parked token: reviewer authorizes twice (the October rejection). Token also lived in memory only. | FIXED: token parked in an encrypted cookie, attached by `/api/connect/webflow/finish` |
| W2 | Reviewer notes and video shots describe UI that no longer exists. | Doc FIXED. OWNER re-records and runs the three live checks in doc §7 |
| W3 | Callback accepts a missing `state`. | FIXED |
| W4 | Wrong site picked when several are authorized; `websiteUrl` mismatch. | FIXED: matched by domain, else the owner is told which site was picked |
| W5 | A fresh install lands on a paywall: say "choose a plan" in the listing steps; reviewers use the comped login. | OWNER (listing) |
| W6 | EU-hosted workspaces unsupported. | OWNER: say so in the listing |

## Wix: not submittable as built

| # | Finding | Status |
|---|---|---|
| X1 | No dashboard page (required for OAuth apps; must auto sign in by `instanceId`). | OPEN |
| X2 | App Market install dead-ends (no state, login wall, no account creation path). | OPEN |
| X3 | Stripe billing: Wix requires the Wix Billing System unless approved as a Partner Billed App. | OWNER decides: Wix Billing or apply for Partner Billed |
| X4 | No install / removed webhooks, no uninstall cleanup. | OPEN |

Keep `/integrations/wix` as "coming soon" until X1 to X4 are done.

## WordPress plugin (wordpress.org rules)

| # | Finding | Status |
|---|---|---|
| P1 | readme "External services" misses Google (gtag), Meta Pixel script, IndexNow. | FIXED in plugin 1.8.0 |
| P2 | Inline scripts echoed, not enqueued; inline admin styles. | FIXED in plugin 1.8.0 |
| P3 | Stored XSS: JSON-LD `</script>` breakout. | FIXED in plugin 1.8.0 |
| P4 | Connect link can bind a site to the account of whoever made the link; codes replayable for 30 min (now 10 min, single use). | FIXED in plugin 1.8.0 |
| P5 | Per-page schema corrupted (no `wp_slash`). | FIXED in plugin 1.8.0 |
| P6 | Unescaped output, unsanitized superglobals. | FIXED in plugin 1.8.0 |
| P7 | Visitor tracking on by default, no consent hook; uninstall incomplete; posts with author 0; robots `Allow: /` overrides the site's rules. | FIXED in plugin 1.8.0 |
| P8 | The permanent key is derived, can't be rotated per site, and falls back to `CLERK_SECRET_KEY`. | OPEN. OWNER: set `CONNECTOR_SECRET` on Railway BEFORE customers connect (it changes every key) |
| P9 | `Contributors: alphaa` must be a real wordpress.org username; "Tested up to" current. | OWNER |

## Smaller apps

- TikTok (off): the Content Posting audit needs the user to choose privacy, see the creator name and
  the music / commercial-content text. Don't resubmit without that. OPEN.
- Canva: brand template scopes are likely Enterprise-only; consider dropping the two
  `brandtemplate:*` scopes for the first submission (`CANVA_SCOPES` env). OWNER.
- Constant Contact: refresh lock is in memory (fine with one server).
- `docs/email-integrations-setup.md` says `/api/webhooks/resend` is gone; it is live. Don't delete
  `RESEND_WEBHOOK_SECRET`.

## Checked on 2026-12-02

tsc, lint and build pass. Tests: test-shopify-install, test-google-oauth-state, test-webflow-install,
test-wp-connect, test-meta-callbacks, test-meta-insights, test-team. The plugin passes `php -l` and
`php scripts/wp-plugin-smoke.php wordpress/agent-winnie-connector '<options json>'` (stub WordPress).

## Done live on 2026-12-02 (after the code fixes)

- **Shopify** (dev store alphaa-test, signed-in path): open app, OAuth, dashboard; Starter to Pro and
  back on Shopify's plan page, Plan & billing showed the new plan at once; a blog post published to
  the store. Listing text and the 8-step testing instructions are saved, NOT submitted (locked to
  2026-12-15). Railway `SHOPIFY_APP_HANDLE` = `alphaa-ai-agent`. Code since: tokens shared across
  every account on one store, stale refresh token recovery, Growth hidden for Shopify stores
  (`NEXT_PUBLIC_SHOPIFY_PLANS`, default starter,pro), API 2026-10, `ensureBlog`, shop/redact cleanup.
  Still open: uninstall then reinstall, a signed-out install, `shopify app deploy` (the live app
  version is from Oct 6), ask Shopify about a non-embedded app, new screencast. Shopify sells Pro at
  $399; the site says $499 (change after approval).
- **Google**: token backfill run on prod (5 connections sealed, 0 failed). Cloud Console shows
  branding verified and data access under review ("Privacy policy requirements" step), so nothing in
  the console was touched. Privacy page rewritten (every scope and its use). Still open: Ads video,
  Tool Change form.
- **Meta**: App Review round 1 is still "in progress" (not rejected). New Login configuration
  "Alphaa connect round 1" id 2980076495687685 with exactly the 5 permissions; Railway
  `META_LOGIN_CONFIG_ID` now points at it (set by Claude on Varun's "do it"). Deauthorize and data
  deletion URLs registered in the app. Not yet tried with a real connect. Graph versions live in
  `lib/social/graph-version.ts` (posting v24.0, ads v26.0).
- **LinkedIn**: the old app (264290118) shows Community Management API "Access denied". New app
  "Alphaa Company Pages", app id 264619709, client id 86k0cwcqr8vynn, Page "Alphaa AI Agent"
  verified, redirect `https://alphaa.app/api/social/callback/linkedin_pages`. "Request access" for
  Community Management API now asks for a business email + code: Varun's step, then the form.
  After that: new client id and secret into Railway `LINKEDIN_PAGES_CLIENT_ID` / `_SECRET`.
- **Webflow**: live checks passed: install link goes straight to Webflow with the 5 scopes, a
  callback with no state is sent back to start (nothing exchanged), Cancel lands in the dashboard
  with "You cancelled the Webflow connection". Still open: the two signed-out brand-new-account
  installs (need a signed-out browser), new video.
- **WordPress**: plugin 1.8.1 run on real WordPress 7.1.5 / PHP 8.6 (142 checks, empty debug log),
  Plugin Check clean. Fixed a real bug (replay guard refused two signed calls in one second), added
  the signed `forget` route, key versions and "Reset the connection key". `CONNECTOR_SECRET` is set
  on Railway; keys made with the old secret stay accepted and 1.8.1 re-keys itself.
  Not run: WooCommerce installed, multisite uninstall, plugins before 1.8.0 against the new server.
- **Wix**: code built and live (dashboard page, install with no dead end, Wix Billing, webhooks;
  docs/wix-app-market-submission.md). In the Dev Center (app 35414b9a-4b0b-4441-aead-0b8dba40802b):
  dashboard page extension "Alphaa dashboard" → `https://alphaa.app/wix/dashboard` (route `alphaa`),
  permission "Manage Your App" added to the 5 already there (Manage Blog, Media Manager, Manage SEO
  Settings, Read Members, Read site/business/email details), 7 webhooks → `/api/webhooks/wix`
  (App Installed, App Removed, Paid Plan Purchased, Paid Plan Changed, Paid Plan Auto Renewal
  Cancelled, Plan Reactivated, Plan Transferred). Railway `WIX_PUBLIC_KEY` set (a public key).
  Tested on "Dev site 1 (Blank)": the page renders inside the Wix dashboard ("You've added Alphaa.
  One step left.") and App Installed was delivered with SUCCESS. NOT done: "Finish setting up"
  with a fresh Alphaa login, a site with a blog, pricing plans (Starter/Pro) and payout account,
  the 7 listing blockers (release a version, images, company info, 3 contact emails + phone,
  category, keywords), reviewer login, video.
- **Legal name**: Shopify and the site say "9629033 Canada INC"; older Meta/LinkedIn docs say
  "18355355 Canada Inc.". DECIDED 2026-12-02: 9629033 Canada Inc. everywhere.

## Shopify re-check 2026-12-15

S1-S9, S11-S15 re-read in code: all FIXED (S13 still shows the "add a blog" message only if `ensureBlog` fails). S10 stays OWNER: support question drafted in `docs/shopify-resubmission-2026-12-15.md`. Tests: `test-shopify-install.ts` and new `test-shopify-webhooks.ts`.
