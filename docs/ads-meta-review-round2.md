# Meta App Review, round 2: ads permissions (DRAFT for Varun to submit)

Prepared 2026-12-15. Not submitted. App: Agent Winnie (App ID 29091869270477242). Legal entity: 18355355 Canada INC. Same format as round 1 in `docs/meta-app-review.md` and `docs/meta-app-review-submission.md`; the round 1 permissions (pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish) are not repeated here.

## Before you submit

- Round 1 must be approved first. The ads round uses its own Facebook Login for Business configuration (adds the ad account and the pixel as assets).
- Marketing API calls use `META_ADS_GRAPH_VERSION`, default `v26.0` (`src/lib/social/graph-version.ts`). v26.0 is the newest version Meta lists (checked 2026-12-15).
- Data deletion and deauthorize callbacks must be entered in Meta first: `/api/webhooks/meta/data-deletion` and `/api/webhooks/meta/deauthorize` on the app's domain. Varun registers them.
- Test account for the reviewer: a Growth-plan business with a Page, a linked Instagram account, an ad account and a pixel. Put the password only in "App verification details".
- Never record real customer data. Use the test business only. Ads are built PAUSED, so a take needs no spend. Turn-on in the video uses a daily budget of 1 and is paused again straight after.
- Recordings: 1080p, captions on screen (no audio needed), cursor visible, English UI, one recording per permission, each starting with sign in and Facebook's full permission dialog.

## Permissions, and exactly where the product uses each

| Permission | Where it is used (code) | Where the owner sees it |
|---|---|---|
| ads_management | `src/lib/metaads/graph.ts` (create campaign, ad set, creatives, ads, all PAUSED), `src/lib/metaads/ops.ts` (turn on, pause), `src/lib/metaads/tune.ts` and `rules.ts` (weekly budget moves and pauses inside the monthly cap), `src/lib/metaads/promote.ts` (promote an existing post), audiences in `src/lib/ad-strategy/audiences.ts` | Ads, "Plan my first campaign", "Approve and build it (paused)", "Turn it on", "Pause it", "What I changed this week" |
| ads_read | `src/lib/metaads/insights.ts`, `src/lib/ad-report/*`, `src/lib/roas/*` (spend, impressions, clicks, leads, purchase value on campaigns Agent Winnie built) | Ads results card (7 and 30 days), monthly report, ROAS view |
| pages_manage_ads | `src/lib/metaads/graph.ts` (Instant Form on the Page; ad identity is the Page) | Ads, plan, then the form under the Page's Instant Forms in Meta |
| leads_retrieval | `src/lib/metaads/leads.ts` (hourly poll of new form leads, stored encrypted) | Ads, leads list with Call and Email chips |
| business_management | `src/lib/metaads/partner.ts` (agency partner access: the owner adds our Business portfolio as a partner), pixel and ad account listing | Ads, connect card |

Request business_management only if the partner-access path is shown in the video (see decision below). Everything else here is requested and shown.

## Decision for Varun: which connection path the video shows

- Partner access (main path since 2026-11-29): owner adds our portfolio as a partner in Meta Business settings. No Facebook login by the owner for ads.
- Facebook login: owner connects ad account and pixel in the dialog.
Show the one a customer will actually use. If both, record both takes in the same video.

## Paste text (one per permission)

**ads_management**
> After the business owner connects their own ad account, Agent Winnie proposes one Facebook and Instagram campaign written from the business's own website and shows it for approval. Only after the owner approves the plan and daily budget does Agent Winnie create the campaign, ad set, creatives and ads in the owner's ad account, all paused. Ads turn on only when the owner taps "Turn it on". Weekly, Agent Winnie proposes, or if the owner allowed it applies, small changes inside the owner's monthly cap: pausing an ad that spent without results and moving budget between the owner's own campaigns. Every change is logged and shown to the owner. Agent Winnie never raises spend past the owner's limit, never pays for or marks up ad spend, and never touches an ad account the owner did not connect.

**ads_read**
> Agent Winnie reads spend, impressions, clicks, leads and purchase value for the campaigns it created in the owner's ad account. It shows the owner the last 7 and 30 days, cost per lead and return on ad spend, and uses the same numbers to propose the weekly changes described for ads_management. It reads only campaigns Agent Winnie built for that owner.

**pages_manage_ads**
> Ads run from the owner's Page. After the owner approves a campaign, Agent Winnie creates the Instant Form on that Page and ads whose identity is that Page.

**leads_retrieval**
> For lead campaigns Agent Winnie creates an Instant Form on the owner's Page and reads new leads from it every hour, so the owner sees them in the dashboard and can call or email them quickly. Agent Winnie stores only the name, email and phone number the form collected, encrypted, uses them only to show them to the owner and count results, never adds them to its own marketing, and deletes them on request.

**business_management** (only if partner path is shown)
> The owner adds Agent Winnie's business portfolio as a partner on their ad account and Page, the way they would add an agency. Agent Winnie then lists the ad accounts and pixels shared with it so the owner can pick one. It does not read or change anything else in the owner's business portfolio.

**Notes for the reviewer**
> Every action starts with the business owner inside Agent Winnie. Campaigns are created paused and nothing spends until the owner turns them on. The videos use our own test business, never a customer's. The owner can disconnect at any time and Agent Winnie then deletes tokens and asks Meta to revoke access.

## Screencast scripts (one take per permission)

Shared start for every take: sign in as the test business, Ads page, open the connect step, show Facebook's full permission dialog and pause 5 seconds so the permission is readable, confirm.

### Take 1: ads_management (3 to 4 min)
1. Ads, "Facebook & Instagram ads" card: ad account, Page, Instagram, pixel shown.
2. "Plan my first campaign". Show goal, who sees it, daily budget, 2 to 3 ads.
3. "Approve and build it (paused)", enter budget and privacy policy link, "Build it, paused".
4. Open Meta Ads Manager ("See it in Meta Ads Manager"): campaign, ad set, ads all Off.
5. Back in the app "Turn it on". Ads Manager shows On (In review).
6. Show "What I changed this week, and why" with "Make these changes", then apply one pause.
7. "Pause it". Ads Manager shows Off.
Caption: "ads_management: create, turn on and pause campaigns the owner approved."

### Take 2: ads_read (1 to 2 min)
1. Ads results card, last 7 and 30 days, spend, clicks, leads, cost per lead.
2. Open the report view with return on ad spend. Next to it open Ads Manager and show the same figures for the same campaign.
Caption: "ads_read: results for campaigns Agent Winnie built."

### Take 3: pages_manage_ads (1 min)
1. After building (Take 1 step 3), open the Page in Meta, Instant Forms: the form Agent Winnie created.
2. Open the ad in Ads Manager: identity is the Page.

### Take 4: leads_retrieval (2 min)
1. Submit a test lead with Meta's Lead Ads Testing Tool for that form.
2. Wait for the hourly poll (an engineer may trigger `/api/cron/meta-ads?job=leads`).
3. Ads: the lead shows with name, email and phone and Call and Email chips. State on screen: stored encrypted, deletable.

### Take 5: business_management (1 min, only if requested)
1. In Meta Business settings, add Agent Winnie's portfolio as a partner on the ad account (owner side).
2. Back in the app, the ad account and pixel appear in the picker. Pick them.

## Data handling answers that change in round 2

- Ads data stored: ad account id and name, campaign, ad set and ad ids built by Agent Winnie, daily results, leads (name, email, phone, encrypted). No other business data.
- Hashed data: customer list audiences and conversion matching send SHA-256 hashes only (`src/lib/ad-strategy/audiences.ts`, `src/lib/roas/payloads.ts`).
- Conversions API: events carry an event_id for dedupe and, only when the owner has set a lead value, a value and currency.

## Only Varun can do

- Register the callbacks in Meta, add the test login, record the five takes, press Submit.
- Decide the connection path shown (above).
- Confirm the legal entity name is 18355355 Canada INC everywhere (changed from 9629033 on 2026-12-22; correct it in Data Handling when Meta next allows edits).
