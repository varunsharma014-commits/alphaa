# Growth plan: platform applications (drafts for Varun to submit)

> **Price change proposed 2026-12-24, not live yet.** The prices below ($299 / $599 / $999, yearly $3,050 / $6,110 / $10,190) are what this listing was submitted with. New prices are Starter $29, Pro $79, Growth $199 (yearly $290 / $790 / $1,990, two months free) plus a Free plan. Update the listing only in the order in `docs/pricing-dec24-rollout.md`.

> **Updated 2026-12-02 (Meta + LinkedIn review findings).** The sections below are a dated log;
> where they disagree with this box, this box is right.
> - **Plans:** social posting is on Pro ($599/mo) and up; ads are Growth ($999/mo). The "$499
>   Growth plan" wording below is from 2026-11-17.
> - **Legal entity:** use ONE name on every application: **9629033 Canada INC** (as on
>   agentwinnie.ai/privacy). Agent Winnie stays on this company (owner, 2026-12-22). The
>   2026-11-19 Meta Data Handling answer named 18355355 Canada Inc. and needs correcting there.
> - **Meta round 1 = exactly five permissions** (`pages_show_list`, `pages_read_engagement`,
>   `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`). `business_management`
>   and the ads permissions are round 2. The Login configuration in `META_LOGIN_CONFIG_ID` must
>   list exactly those five for round 1 ("Alphaa connect v2" lists ten: make a round 1
>   configuration). One recording per permission, 1080p, captions not audio, full login dialog.
> - **Meta callbacks (new):** Deauthorize `https://alphaa.app/api/webhooks/meta/deauthorize`, Data
>   deletion `https://alphaa.app/api/webhooks/meta/data-deletion`. Enter both in Facebook Login for
>   Business → Settings.
> - **Open question:** Instagram publishing when the owner's Page role comes only through a
>   Business portfolio may need `ads_management` + `ads_read`. Test in the submission pack.
> - **Where owners connect now:** left sidebar "Social Studio" (`/dashboard/social`) → "Connect an
>   account" / "Manage accounts" → "Connect Facebook & Instagram", "Connect LinkedIn profile" or
>   "Connect LinkedIn company page"; disconnect = "Manage accounts" → "Disconnect <name>".
>   Connections also show on "Tracking & Setup" (`/dashboard/tracking`). "Social accounts & posts"
>   no longer exists.
> - **LinkedIn:** Alphaa DOES post to the owner's own profile (app "Alphaa", Share on LinkedIn);
>   company Pages go through the second app "Alphaa Pages" (`linkedin_pages`).
>   `LINKEDIN_ORG_SCOPES=1` is set in production: profile connect also asks for Page
>   permissions on app 1 (see `docs/app-approvals/linkedin-pages.md`). A rejected Community Management
>   application can't be re-reviewed: new app, business email on the company domain, Page verified
>   by a super admin. Advertising API Standard tier is requested by support ticket.
> - **TikTok and X are not offered** (owner decisions 2026-11-28 and 2026-11-18); their rows below
>   are history.
> - **Graph API:** posting and stats use `v24.0`; ads, lead forms, the Conversions API and the Ad
>   Library use the Marketing version `v26.0` (both in `src/lib/social/graph-version.ts`;
>   `META_GRAPH_VERSION` / `META_ADS_GRAPH_VERSION` override them).
> - **Google Ads: the main path is a manager link** (since 2026-11-29). The owner types their
>   Google Ads account ID, Alphaa's manager account (664-083-6362) sends a link request, the owner
>   accepts it in Google Ads. The owner does not sign in to Google for ads and no token of theirs
>   is stored. The owner's own Google sign in (`adwords` scope) is the second path only. Where
>   section 1 or the "access granted" notes below say otherwise, `docs/google-ads-design.md` and
>   `docs/ads-agency-access.md` are right. Alphaa is still a software tool, not a media buying
>   agency: it never pays for media and every campaign is approved by the owner.
> - **Canva:** the default login no longer asks for the two brand template scopes (section
>   "Canva" below).

Drafted 2026-11-17. Ads and social posting for the Growth plan ($499/mo) can't go live until
these are approved. Each one is submitted from the account that owns it (see the account
ownership memory). Nothing here has been submitted.

Shared facts used in every form:
- App / product: Alphaa (https://alphaa.app), an AI marketing agent for small businesses
- Company: 9629033 Canada Inc.
- Contact: hi@alphaa.app
- Privacy policy: https://alphaa.app/privacy · Terms: https://alphaa.app/terms
- Core rule, stated everywhere: **the business owner approves every post, campaign and budget
  before anything goes live or spends. Campaigns are created paused.**

---

## 1. Google Ads API access (Basic)

**Corrected 2026-12-02.** This section was drafted on 2026-11-17, before access was granted and
before the manager link was built. What is true now:
- Access is per Google Cloud project (`alphaa-497512`, Basic, granted 2026-11-18). There is no
  developer token to apply for any more.
- Alphaa HAS a manager account (664-083-6362) and uses it: the main way a customer's account is
  reached is a manager link the owner accepts in Google Ads (Admin → Access and security →
  Managers). Env `GADS_MANAGER_CUSTOMER_ID` turns it on. See `docs/ads-agency-access.md`.
- The owner's own Google sign in (scope `https://www.googleapis.com/auth/adwords`, a sensitive
  scope, verification submitted 2026-11-18) is the second path, for owners who can't or won't
  accept a manager link.
- The current text for Google's review is `docs/google-ads-design.md`. Use that, not the paste
  below, for any new form.

**Company type / tool type:** full service tool (creation, management and reporting) for external
advertisers. On the main path Alphaa acts as a manager with access the advertiser granted. It is
a software tool, not a media buying agency.

**Intended use (the 2026-11-17 draft, kept as history; it describes only the sign in path):**
> Alphaa is an AI marketing agent for small local businesses. With the business owner's
> OAuth consent, Alphaa connects to the owner's own Google Ads account and: (1) researches
> keywords and drafts Search campaigns, ad groups, responsive search ads and negative keyword
> lists; (2) creates them in a PAUSED state for the owner to review in Alphaa; (3) enables
> them only after the owner explicitly approves the campaign and daily budget; (4) reads
> performance reports weekly and proposes changes (pausing wasted keywords, adding negatives,
> refreshing ads, shifting budget between campaigns), each applied only after owner approval;
> (5) sets up conversion actions for phone calls, form submissions and website leads.
> Alphaa never pays for media: spend is billed by Google to the owner's own account.
> Alphaa does not manage accounts for businesses that haven't connected and approved.

**API services used:** GoogleAdsService (search/reporting), CampaignService,
CampaignBudgetService, AdGroupService, AdGroupAdService, AdGroupCriterionService,
KeywordPlanIdeaService, ConversionActionService, CustomerService (list accessible customers),
CustomerClientLinkService (send, check and end the manager link, from Alphaa's manager account).

**Design doc:** written: `docs/google-ads-design.md` (manager link first, then the sign in path,
with the screenshots it lists).

---

## 2. Meta: App Review (ads + Facebook/Instagram posting)

Where: developers.facebook.com → create the Alphaa Meta app first (none exists yet as of 2026-11-17; only the Pixel is set up) → App Review → Permissions and features.
Needs first: **Business Verification** for 9629033 Canada Inc. in Meta Business Manager,
the app in Live mode, privacy policy URL and data deletion instructions URL set.

**Permissions to request, and the use for each (paste per permission):**

| Permission | Use |
|---|---|
| `ads_management` | Create campaigns, ad sets and ads in the owner's ad account, created paused; enable only after the owner approves budget and creative in Alphaa. Apply approved weekly optimisations. |
| `ads_read` | Read campaign performance for the weekly report and to propose optimisations. |
| `business_management` | Round 2 only. List the ad accounts and Pixels the owner chooses to connect. Not asked for at login in round 1. |
| `pages_show_list` | Let the owner pick which Facebook Page Alphaa posts to. |
| `pages_manage_posts` | Publish a Page post the owner approved in Alphaa. |
| `pages_read_engagement` | Read likes/comments on posts Alphaa published, for the weekly report. |
| `instagram_basic` | Read the Instagram business account linked to the Page. |
| `instagram_content_publish` | Publish an Instagram post the owner approved in Alphaa. |

**Screencast (ONE PER PERMISSION, 1080p, captions not audio, the full login dialog shown; shot
lists in `docs/meta-app-review-submission.md`):** sign in → Social Studio → "Connect an account" →
"Connect Facebook & Instagram" → pick the Page and Instagram account → "Post now" on a draft →
the post on the Page;
and: Alphaa builds a paused campaign → owner approves budget → campaign shows Active in Ads
Manager. Recorded with a test Page and a test ad account, never a customer's.

**Notes for the reviewer (paste):**
> Every action is initiated by the business owner inside Alphaa. Alphaa drafts content and
> campaigns; nothing is published and no budget is spent until the owner taps Approve.
> Test login: [test account email, created for review] / password supplied in the
> review form (Varun enters it).

---

## 3. LinkedIn: Community Management API (company page posting)

Where: linkedin.com/developers → create app "Alphaa" (associated with the Alphaa LinkedIn
Page, which a Page admin must verify) → Products → request **Community Management API**.

**Scope:** `w_organization_social` (post as a company Page), `r_organization_social` (read
post stats), `rw_organization_admin` (list Pages the member administers).

**Use case (paste):**
> Alphaa is an AI marketing agent for small businesses. A business owner who administers a
> LinkedIn company Page connects it to Alphaa. Alphaa drafts Page posts in the owner's voice;
> each post is published to the Page only after the owner approves it in Alphaa. Alphaa reads
> post statistics (aggregate counts only: views, likes, comments, reposts, clicks) to show the
> owner how each post did. With these permissions Alphaa posts only to company Pages the member
> administers. It does not read, store or display member comments or any commenter's personal
> data, never sends messages or connection requests, and never scrapes member data.

(Corrected 2026-12-02: the old text said "never posts to personal profiles", which is not true of
the product: the separate "Alphaa" app posts to the owner's own profile with `w_member_social`.)

LinkedIn's review asks for a company LinkedIn Page, a privacy policy and a short demo video
of the approve-then-post flow. A rejected application can't be re-reviewed on the same app: it
takes a new app (Community Management API as its only product), a business email on the company
domain and Page verification by a super admin. Script, test credentials line and the
"no member comments" statement: `docs/linkedin-standard-tier-screencast.md`.

---

## Order and timing (typical, not promised)
1. Meta Business Verification (often days to 2 weeks), then App Review (often 1–3 weeks).
2. Google Ads Basic access: granted 2026-11-18 (see "Google Ads API: access granted" below).
3. LinkedIn Community Management (varies; can take weeks).

When an approval lands: build that feature's screens, record the screencast if the review
needs one, then set `NEXT_PUBLIC_GROWTH_ON_SALE=1` on Railway once ads + social are live.


---

## Social posting: what Varun sets up (built 2026-11-17)

The code to connect, schedule and publish is live (`src/lib/social/`). Each platform turns on
the moment its keys are on Railway; until then the dashboard says "coming soon".

| Platform | Create the app at | Callback URL to register | Railway env vars | Approval needed before customers (not just you) can use it |
|---|---|---|---|---|
| Facebook + Instagram | developers.facebook.com → the Alphaa app → add "Facebook Login for Business" | `https://alphaa.app/api/social/callback/meta` | `META_APP_ID`, `META_APP_SECRET` | Business Verification + App Review for `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish` (round 1, exactly these five; `business_management` is round 2). Works today for people with a role on the app. Also set the deauthorize + data deletion callback URLs (`/api/webhooks/meta/deauthorize`, `/api/webhooks/meta/data-deletion`). |
| LinkedIn | linkedin.com/developers → app "Alphaa" → Products: "Sign In with LinkedIn using OpenID Connect" + "Share on LinkedIn" (self-serve) | `https://alphaa.app/api/social/callback/linkedin` | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` (`LINKEDIN_ORG_SCOPES=1` adds the Page scopes to this app). Company Pages use the second app: callback `https://alphaa.app/api/social/callback/linkedin_pages`, `LINKEDIN_PAGES_CLIENT_ID`, `LINKEDIN_PAGES_CLIENT_SECRET` | Personal profiles: none. Company Pages: Community Management API on the Pages app (section 3 above). |
| TikTok | developers.tiktok.com → app → Login Kit + Content Posting API (Direct Post), verify the domain `alphaa.app` | `https://alphaa.app/api/social/callback/tiktok` | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` (+ `TIKTOK_AUDITED=1` after the audit) | Content Posting API audit. Until then posts are private ("only me"). |
| X | developer.x.com → project → app → User authentication: OAuth 2.0, Web App, read + write | `https://alphaa.app/api/social/callback/x` | `X_CLIENT_ID`, `X_CLIENT_SECRET` | None, but posting volume depends on the X API plan (the free tier is very limited). |

Google Business Profile posting already works through the existing Google connection.

## Extra brands

Every brand after the first on one login gets the Stripe coupon `EXTRA_BRAND_50` (50% off,
forever) at checkout. It exists in Stripe test mode (created 2026-11-17); checkout creates it
automatically in live mode the first time it's needed.

## Usage

Founders see what Alphaa did for each brand and the AI tokens it used at
`/dashboard/admin/usage`. To show estimated AI cost, set `AI_PRICES_JSON` on Railway, e.g.
`{"claude-opus-5-5":[in,out],"claude-sonnet-4-6":[in,out]}` in dollars per million tokens.

## Canva (2026-11-18)
Create a Connect API integration at canva.com/developers → Your integrations → Create. Redirect URL: `https://alphaa.app/api/canva/callback` (local testing needs `http://127.0.0.1:3000/api/canva/callback`, not localhost). Scopes: `design:meta:read design:content:read design:content:write asset:read asset:write profile:read` (the default since 2026-12-02). The two brand template scopes (`brandtemplate:meta:read brandtemplate:content:read`) are for Canva Enterprise and are left out of the first submission; to turn "Use my brand template" on later, tick both in the portal and set `CANVA_SCOPES` on Railway to the full list (`src/lib/canva/scopes.ts`). Set `CANVA_CLIENT_ID` and `CANVA_CLIENT_SECRET` on Railway. Until Canva reviews and makes the integration public, only the creating account's team can connect. Brand template autofill needs a Canva plan with brand templates.

## What's working in your niche
Needs `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` (set; YouTube results). Instagram comes through Meta's own API once round 2 is approved (`instagram_manage_insights` for rivals, Public Content Access + `META_HASHTAG_SEARCH=1` for hashtags). Optional `META_AD_LIBRARY_TOKEN` (Meta developer account with identity confirmed, facebook.com/ads/library/api; long-lived user token, rotate ~60 days). Outside the EU/UK the Ad Library API returns only political/issue ads.

## Tracking self-check
No new keys. The GA4 realtime check needs the `analytics.readonly` scope (founders only until `GA_SCOPE_ENABLED=1` after Google re-verifies the consent screen). Meta Conversions API uses each owner's own token from Events Manager → Settings → Conversions API.

## Meta app: created 2026-11-18
- App "Alphaa", App ID 29091869270477242, business portfolio GT (verified, id 574311160209067), contact hi@alphaa.app, category Business and pages.
- Use cases: Marketing API (ads), ad leads, Pages API, Instagram API.
- Domains alphaa.app; privacy https://alphaa.app/privacy; terms https://alphaa.app/terms; data deletion instructions https://alphaa.app/privacy#meta-data-deletion (since 2026-12-02 use the callback `https://alphaa.app/api/webhooks/meta/data-deletion` instead, plus the deauthorize callback `https://alphaa.app/api/webhooks/meta/deauthorize`).
- Facebook Login for Business redirect: https://alphaa.app/api/social/callback/meta
- Login configuration "Alphaa connect (business)", ID 1474632747934670: system-user token, never expires; assets Pages, ad accounts, pixels, Instagram (none required); 14 permissions: ads_management, ads_read, business_management, leads_retrieval, pages_manage_ads, pages_manage_engagement, pages_manage_posts, pages_read_engagement, pages_read_user_content, pages_show_list, instagram_basic, instagram_content_publish, instagram_manage_comments, instagram_manage_insights.
- Railway: META_APP_ID, META_LOGIN_CONFIG_ID (set by Claude), META_APP_SECRET (Varun pastes from App settings → Basic).
- Still to do: app icon (1024x1024), App Review per permission with screencasts, then switch the app to Live. A user-token config (unused) "Alphaa posting and ads" may exist and can be deleted.

## Google Ads API: access granted 2026-11-18
- Google dropped developer tokens: API access is now per Cloud project (Cloud Console → Google Ads API → Access levels).
- Project alphaa-497512: Google Ads API enabled; Explorer, then **Basic** granted the same minute (15,000 production ops/day, full API incl. campaign management). Standard (unlimited) = separate application, ~10-15 business days.
- Manager account JGJ (664-083-6362, varunsharma014@gmail.com) exists; its old API Center token (test level, company 9629033 Canada INC / growthturbine.com) is no longer needed.
- Since 2026-11-29 that manager account is how customers connect: Alphaa sends a manager link request to the Google Ads account ID the owner types, the owner accepts it in Google Ads, and every call uses the manager login with `login-customer-id` = the manager account (`GADS_MANAGER_CUSTOMER_ID`; `docs/ads-agency-access.md`). Not yet run end to end with a real invitation.
- The `https://www.googleapis.com/auth/adwords` scope on the OAuth consent screen (sensitive, verification submitted 2026-11-18) is only needed for the second path, "Sign in with Google instead".

## Brand library: Google Drive + Dropbox (built 2026-11-18)
Owners link a brand book (PDF), photos and videos from Google Drive or Dropbox ("Your brand & voice" → "Your brand library"). We store links, a ≤400px preview, tags and a one-line description, never the files. Both buttons stay hidden until their keys exist.

**Google Drive (Google Picker + `drive.file`)**
1. Cloud Console, in the project that owns `GOOGLE_CLIENT_ID` (its project number must be `GOOGLE_CLOUD_PROJECT_NUMBER`, default 501685903093, or picked files won't be readable): APIs & Services → Library → enable **Google Picker API** and **Google Drive API**.
2. Credentials → Create credentials → API key. Restrict it: Application restrictions = Websites, add `https://alphaa.app/*` and `https://docs.google.com/*` (without the second one, Google's docs say the Picker shows "API developer key is invalid"; add `http://localhost:3000/*` for local testing). API restrictions = Google Picker API only. Put it on Railway as `GOOGLE_PICKER_API_KEY` (it's a browser key, sent to the owner's browser).
3. OAuth consent screen → Data access: add `https://www.googleapis.com/auth/drive.file` (non-sensitive, so no verification or security review).
4. OAuth client (the existing web client) → Authorized redirect URIs: add `https://alphaa.app/api/library/drive/callback` (and `http://localhost:3000/api/library/drive/callback` for dev).
5. Optional: `GOOGLE_CLOUD_PROJECT_NUMBER` (the Picker's appId). The default is 501685903093.
This is a separate Google grant from Search Console / Business Profile (drive.file only, `include_granted_scopes=false`). The refresh token is stored encrypted (MockActivity `drive_account`).

**Dropbox (Chooser)**
1. dropbox.com/developers/apps → Create app → Scoped access → App folder or Full Dropbox (the Chooser works with either and asks for no scopes). Name it "Alphaa".
2. Settings → **Chooser / Saver / Embedder domains**: add `alphaa.app` (and `localhost` for dev).
3. Copy the App key to Railway as `NEXT_PUBLIC_DROPBOX_APP_KEY`. No secret is needed: the Chooser gives us shared preview links, and we read them with `dl=1` only when we need the file.
4. While the app is in development status, Dropbox may limit how many users can link it; apply for production status in the App Console when needed.

**Videos on Facebook / Instagram**: Meta pulls the video from `/api/asset/<id>?e=&s=` (HMAC-signed, 3 hours, streams from Drive/Dropbox with Range support, nothing stored). Instagram posts it as a Reel. TikTok's `PULL_FROM_URL` needs our domain verified in the TikTok developer portal (URL prefix `https://alphaa.app/api/asset/`), so TikTok isn't wired for videos yet.

## Meta App Review status (2026-11-18)
- Alphaa is a Tech Provider (irreversible, Varun clicked). Business verification: GT verified.
- First App Review draft (not submitted) requests 11: pages_manage_posts, pages_show_list, pages_manage_ads, instagram_content_publish, business_management, ads_read, pages_read_engagement, public_profile, leads_retrieval, ads_management, instagram_basic.
- Removed from round 1 (no feature to demo yet): Marketing API Access Tier (needs ~500 calls/15 days <15% errors), pages_read_user_content, pages_manage_engagement, instagram_manage_comments, instagram_manage_insights.
- DONE 2026-11-18: new login configuration "Alphaa connect v2" ID 1852075075984045 (system-user token, never expires; Pages/ad accounts/pixels/Instagram, none required; 10 permissions = round 1 minus public_profile which is automatic). META_LOGIN_CONFIG_ID on Railway now points to it. Old config 1474632747934670 (14 permissions) kept for reference; use it again or a v3 when round 2 (comments/insights) is approved.
- Still needed: one screencast per permission (scripts in docs/meta-app-review.md) + data-handling questions.

## Google OAuth verification submitted (2026-11-18)
- Scopes under review: adwords + analytics.readonly (sensitive; business.manage + webmasters.readonly already OK). Video https://youtu.be/1FGHQDpLSTE (Part 1 Ads, Part 2 Analytics; Part 2 shows "already has some access" because the test account had granted before — re-record with a fresh grant if Google asks).
- **New adwords demo video (2026-12-21, unlisted, 5:44): https://youtu.be/ABWJz7usCqA** Answers Google's Dec 11 email. It replaces the video above. The reply is a draft in Google's thread; Varun adds the test login and sends it.
- After approval: set GOOGLE_ADS_ENABLED=1 and GA_SCOPE_ENABLED=1 on Railway.


## LinkedIn apps (created 2026-11-20)
- **App 1 "Alphaa"** (id 264295075, client ID 86xpmyxap73oxg, Page "Alphaa AI Agent"): Share on LinkedIn + Sign In with LinkedIn (OpenID Connect), self-serve. Redirect `https://alphaa.app/api/social/callback/linkedin`. Railway: `LINKEDIN_CLIENT_ID` (set), `LINKEDIN_CLIENT_SECRET` (Varun pastes). Posts to the owner's personal profile.
- **App 2 "Alphaa Pages"** (company Pages): LinkedIn requires the Community Management API to be the ONLY product on its app, so Pages use a second app → provider `linkedin_pages`, redirect `https://alphaa.app/api/social/callback/linkedin_pages`, Railway `LINKEDIN_PAGES_CLIENT_ID` / `LINKEDIN_PAGES_CLIENT_SECRET`. Development tier first (works for Page admins added to the app), then the Standard tier review (screencast of connect → approve → post on a Page).
- `LINKEDIN_ORG_SCOPES=1` (set in production) adds the Page scopes to App 1. Checked 2026-12-22: LinkedIn accepts them on App 1 at authorization, so keep it. App 2 (264619709) rejected every scope that day.
- API version header for both apps: `202611` (default since 2026-12-02; "202509" was sunset). `LINKEDIN_VERSION` overrides.
