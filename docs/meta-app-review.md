# Meta App Review: Alphaa (App ID 29091869270477242)

What to paste into App Review → Permissions and features for each permission, and the screen
recording to make for it. All recordings use the real product at https://alphaa.app with a test
business (a Growth-plan account) that owns a Facebook Page, a linked Instagram professional
account, an ad account and a pixel. Checked against developers.facebook.com on 2026-11-18.
Updated 2026-12-02 for the current UI (Social Studio) and the review findings. Graph version for
posting and stats: `v24.0` (`src/lib/social/graph-version.ts`); "v27.0" is not a listed version
(newest listed on 2026-12-02: v26.0). Ads calls (`src/lib/metaads/graph.ts`), the Conversions API
and the Ad Library use the Marketing version from the same file, `v26.0`
(`META_ADS_GRAPH_VERSION` overrides it).

**Round 1 = five permissions only** (`pages_show_list`, `pages_read_engagement`,
`pages_manage_posts`, `instagram_basic`, `instagram_content_publish`). The submission pack, the
per-permission shot lists and the open questions are in `docs/meta-app-review-submission.md`.

## Before you start

- Business Verification for the business portfolio (GT, id 574311160209067) must be done.
- Data deletion callback: `https://alphaa.app/api/webhooks/meta/data-deletion`. Deauthorize
  callback: `https://alphaa.app/api/webhooks/meta/deauthorize` (both built 2026-12-02; enter them
  in Facebook Login for Business → Settings). Human-readable instructions:
  https://alphaa.app/privacy#meta-data-deletion. Privacy: https://alphaa.app/privacy.
- Login: Facebook Login for Business, configuration id in `META_LOGIN_CONFIG_ID`. **The round 1
  configuration must contain exactly the five permissions**, with Pages and Instagram accounts as
  the only assets (no ad accounts, no pixels, no `business_management`). The ads round uses its own
  configuration. Without a configuration the code asks for exactly the five by `scope=`.
- The reviewer needs a way in: give them a test account on the plan the feature needs (Pro for
  posting, Growth for ads; email + password in the "App verification details" box, never in a
  public field) and the numbered steps from the submission pack.
- Recording rules: **one recording per permission**, 1080p, **captions on screen, not audio**.
  Each one shows signing in, the click that opens Facebook's dialog, the **full login dialog** with
  the permission readable, then the app *using* that permission end to end, with the result
  visible on Facebook/Instagram. English UI, cursor visible.
- **Do not request a permission whose feature isn't live.** Meta rejects a request if the
  recording can't show it in use. Today that means: hold back `pages_read_user_content`,
  `pages_manage_engagement` and `instagram_manage_comments` until the comment-reply feature
  ships (marked NOT READY below). `instagram_manage_insights`, `read_insights` and Instagram
  Public Content Access are built (2026-11-28) and go in round 2: paste text and the recording
  script are in `docs/meta-app-review-submission.md` ("Round 2 additions").

## Shared recording A: connect (used by every permission)

1. Sign in at https://alphaa.app/login as the test business. The Briefing opens.
2. Left sidebar → "Social Studio" (`/dashboard/social`). Press "Connect an account" (it reads
   "Manage accounts" once something is connected). The chat panel opens on the right with "Connect
   your social accounts and I’ll post for you."
3. Press "Connect Facebook & Instagram". The Facebook Login for Business dialog opens.
4. Round 1: choose the Page and the Instagram account (the dialog offers nothing else). Ads round:
   also the ad account and the pixel. Pause 5 s on the permissions screen so every permission is
   readable. Confirm.
5. Back on Social Studio (the page the connect started from): a card says the account is
   connected, and the Page and @instagram show as chips at the top. "Manage accounts" lists them
   under "Your social accounts." with "Connected".
6. The same connection also shows on "Tracking & Setup" (`/dashboard/tracking`) → Connections,
   under "Connected (N)".

## Shared recording B: ads (ads_management, ads_read, business_management, pages_manage_ads, leads_retrieval)

NOT round 1. Since 2026-11-29 the main ads path for customers is partner access (the owner adds
our Business portfolio as a partner; `docs/ads-agency-access.md`), which needs no Facebook login
by the owner. Decide before the ads round which path the review shows, and re-check every label
below against `/dashboard/ads` on the day (this script was written for the 2026-11-18 screens).

1. After A, left sidebar → "Ads" (`/dashboard/ads`; Growth plan).
2. Show the "Facebook & Instagram ads" card: ad account, Page, Instagram, Meta Pixel. If asked,
   tap the ad account and Page to use.
3. Tap "Plan my first campaign". Show the plan: goal, who sees it (city + radius, adults 18+),
   daily budget, and the 2-3 ads with their images.
4. Tap "Approve and build it (paused)", enter the daily budget and the privacy policy link,
   tap "Build it, paused". The chat says it's built and paused.
5. Open Meta Ads Manager in another tab ("See it in Meta Ads Manager"): show the campaign,
   ad set and ads, all Off/Paused, and the lead form under the Page's Instant Forms.
6. Back in Alphaa, tap "Turn it on". Show Ads Manager: now On (In review).
7. Submit a test lead with Meta's Lead Ads Testing Tool
   (developers.facebook.com/tools/lead-ads-testing) for that form, wait for the hourly poll (or
   have an engineer trigger `/api/cron/meta-ads?job=leads`), reopen "Ads": the lead shows with
   name, email and phone, and "Call"/"Email" chips.
8. Show the results card ("Facebook & Instagram results", last 7 and 30 days) and, if a weekly
   check has run, "What I changed this week, and why" with "Make these changes".
9. Tap "Pause it". Show Ads Manager: Off.

## Shared recording C: posting (pages_manage_posts, instagram_content_publish)

1. After A, Social Studio lists waiting posts under "Ready for your OK". If none is waiting, press
   "Manage accounts", type "run my marketing for this week" in the panel and wait about two minutes.
2. Publish at once: "Manage accounts" → the post with its image → "Post now" → "Posted." (Or the
   scheduled way: "Approve" on the card under "Ready for your OK"; it moves to "Going out soon" and
   posts about five minutes later.)
3. In the panel, "Recently posted" → "See it on Facebook": the live post on the Page. Open the
   Instagram profile: the same post is first in the grid.
4. Social Studio → "Posted": the post with its likes and comments once the daily stats run.
5. Remove access: "Manage accounts" → "Disconnect <name>" → "Disconnected. I won’t post there any
   more." (tokens deleted at once; the last Facebook/Instagram account also revokes the app at Meta).

---

## Permissions

### ads_management
**How will you use it:**
Alphaa is a marketing assistant for small local businesses. When the business owner connects
their ad account, Alphaa proposes one Facebook and Instagram campaign written from the business's
own website, shows it in the Alphaa dashboard for approval, and only after the owner approves the
plan and daily budget creates the campaign, ad set, ad images, creatives and ads in the owner's ad
account, all paused. Ads are turned on only when the owner taps "Turn it on". Once a week Alphaa
reads the results and proposes (or, if the owner allowed it, applies) small changes inside the
owner's monthly budget cap: pausing an ad that spent without results and moving budget between
the owner's campaigns. Every change is logged and shown to the owner. Alphaa never exceeds the
budget the owner set and never pays for or marks up ad spend.
**Recording:** A, then B steps 1-6 and 9. (Round 2. Every "Recording:" line below names the
scenes for that permission's OWN file: one recording per permission, each starting with A.)

### ads_read
**How will you use it:**
Alphaa reads spend, impressions, clicks and leads for the campaigns it created in the owner's ad
account, to show the owner their last 7 and 30 days of results and cost per lead in the dashboard
and to decide the weekly optimisations described for ads_management. It only reads campaigns
Alphaa built for that owner.
**Recording:** A, then B step 8 (results card), cutting to Ads Manager to show the same numbers.

### business_management
**How will you use it:**
The owner connects through Facebook Login for Business and chooses which business assets
Alphaa may use. Alphaa uses business_management to read the ad accounts and pixels the owner
shared from their business portfolio (GET /me/adaccounts and /act_{id}/adspixels), so the owner
can pick the ad account and pixel for their campaigns. Alphaa does not change business settings,
users or roles.
**Recording:** A (asset picker), then B step 2 (the ad account and pixel listed in Alphaa).

### leads_retrieval
**How will you use it:**
For lead campaigns, Alphaa creates an Instant Form on the owner's Page and, every hour, reads new
leads from that form so the owner sees them in their Alphaa dashboard and can call or email them
quickly. Alphaa stores only the name, email and phone number the form collected, encrypted,
uses them only to show them to the owner and to count results, never adds them to Alphaa's own
marketing, and deletes them on request.
**Recording:** A, then B steps 4-5 (form created) and 7 (test lead appears in Alphaa).

### pages_manage_ads
**How will you use it:**
Ads on Facebook and Instagram run from the owner's Page. Alphaa uses pages_manage_ads to create
the lead form (Instant Form) on the owner's Page and to create ads whose identity is that Page,
after the owner approves the campaign in Alphaa.
**Recording:** A, then B steps 4-5 (form under the Page's Instant Forms; ads shown as the Page).

### pages_manage_posts
**How will you use it:**
Alphaa writes social posts for the business in the owner's voice, with an image in their brand
colours. Each post is published to the owner's Facebook Page only after the owner approves it in
Alphaa (or after the owner turned on Autopilot for social posts and accepted its declaration), at
the time shown.
**Recording:** A, then C.

### pages_read_engagement
**How will you use it:**
Round 1 text: Alphaa reads the Pages the owner connected (name, picture, Page access token, the
linked Instagram account) to show them in Social Studio and to publish approved posts to that
Page, and reads the reaction, comment and share counts of posts it published plus the Page's
follower count once a day. (The ads round adds: run approved ads from that Page and read the lead
and ad details of the forms Alphaa created.)
**Recording:** A step 5 (Page name and picture shown in Alphaa), then C steps 2-4.

### pages_show_list
**How will you use it:**
After the owner connects, Alphaa lists the Facebook Pages they chose to share so they can see
which Page Alphaa will post to. (The ads round adds: and pick the Page their ads come from.)
**Recording:** A step 5 (round 1). Ads round: also B step 2 (Page picker/summary).

### instagram_basic
**How will you use it:**
Alphaa reads the Instagram professional account linked to the owner's Page (id, username,
profile picture) to show it in Social Studio and publish approved posts to it, and reads the like
and comment counts of posts it published plus the follower count once a day. (The ads round adds:
use it as the Instagram identity of the owner's ads.)
**Recording:** A step 5 (@username shown). Ads round: also B step 2 (Instagram row).

### instagram_content_publish
**How will you use it:**
Alphaa publishes the social posts the owner approved (an image with a caption) to their Instagram
professional account, at the scheduled time or when the owner taps "Post now".
**Recording:** A, then C steps 2-3 (show the post on the Instagram profile).
**Open question:** when the owner's Page role comes only through a Business portfolio, Meta's docs
say publishing also needs `ads_management` + `ads_read`. The test to run is in
`docs/meta-app-review-submission.md` ("OPEN QUESTION").

### pages_read_user_content — NOT READY (comment replies not built)
**How will you use it (when built):**
Alphaa reads the comments people leave on the posts and ads it published to the owner's Page so
it can show them in the dashboard and draft replies for the owner to approve.
**Recording (when built):** A, then open the post in Alphaa, show the comments pulled in, approve a reply.

### pages_manage_engagement — NOT READY
**How will you use it (when built):**
Alphaa posts the replies to Page comments that the owner approved in the dashboard, as the Page.
**Recording (when built):** as above, then show the reply under the post on Facebook.

### instagram_manage_comments — NOT READY
**How will you use it (when built):**
Alphaa reads comments on the owner's Instagram posts it published and posts the replies the owner
approved in the dashboard.
**Recording (when built):** A, an Instagram post's comments in Alphaa, approve a reply, show it on Instagram.

### instagram_manage_insights, read_insights, Instagram Public Content Access — BUILT 2026-11-28
Round 2. Paste text per permission and the scene-by-scene recording script:
`docs/meta-app-review-submission.md` → "Round 2 additions: Instagram data".

---

## Marketing API access tier (was "Ads Management Standard Access")

Verified on developers.facebook.com/docs/marketing-api/overview/authorization, 2026-11-18:

- Meta renamed it: "Ads Management Standard Access" is now the **Marketing API Access Tier**
  feature. Levels: **Limited Access** (was Standard; default when you add the Marketing API
  product, "heavily rate-limited per ad account", for development only) and **Full Access**
  (was Advanced; "lightly rate limited per ad account"). No code change between them.
- To qualify for Full Access the app must have made **at least 500 successful Marketing API
  calls in the last 15 days** (lowered from 1,500) with an **error rate under 15% over the last
  500 calls**.
- Where: App Dashboard → App Review → Permissions and features → "Marketing API Access Tier" →
  "+Upgrade". The same screen shows the current level.
- How we get there: while in Limited Access, the app can manage ad accounts of people with a
  role on the app (admins, developers, testers) and their businesses. Run real campaigns on
  our own and test ad accounts through Alphaa (plan → build paused → turn on → reports →
  hourly lead polls → weekly check): the hourly lead poll and report reads add up fast, and keep
  errors low (fix any recurring Meta error before applying; a 15% error rate blocks the upgrade).
- Also needed for live advertisers: the permissions above approved for Advanced access, Business
  Verification, and the app switched to Live.

## Still unconfirmed

- Lead form params `privacy_policy {url, link_text}`, `follow_up_action_url`, `locale`: the
  Page leadgen_forms reference does not mark them required; we send them (Meta's form builder
  requires a privacy policy). Test on a real Page.
- `is_adset_budget_sharing_enabled=false` on campaign create (Meta's examples send it, the
  reference doesn't describe it).
- Zero-decimal currencies for budgets (JPY, KRW, CLP…) are from memory of Meta's currency table.
- `CREDIT` is still listed as a special category; we use `FINANCIAL_PRODUCTS_SERVICES` for
  credit, loans, insurance and other financial businesses, which Meta's special-category page
  now covers together.
