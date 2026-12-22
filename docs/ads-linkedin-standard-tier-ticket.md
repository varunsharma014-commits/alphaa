# LinkedIn Advertising API: Standard tier support ticket and screencast (DRAFT for Varun to send)

Prepared 2026-12-15. Not sent. Owner: Varun. Company: 18355355 Canada INC, product Agent Winnie. Context in `docs/linkedin-advertising-api-application.md`. Standard tier is requested through LinkedIn Developer Support, not a portal button, and only after Development tier works on a test ad account.

## Before sending

- Advertising API product approved on the main app, `LINKEDIN_ADS=1` and the ads client id and secret set on Railway, redirect URL `https://agentwinnie.ai/api/linkedin-ads/callback` added. DONE 2026-12-16: Advertising API (Development tier) is on the Agent Winnie app, LINKEDIN_ADS=1 on Railway, the app uses LINKEDIN_CLIENT_ID (same app), the redirect and the r_ads/rw_ads/r_ads_reporting scopes are listed.
- LinkedIn Company Pages need their own app (Community Management API must be the only product on it). If the pages app was rejected, a new app is needed; that is separate from this ticket.
- A test ad account built and the first paused campaign checked in Campaign Manager. Verify the bidding fields live: CPM cost type and MAX_IMPRESSION optimization are not yet checked against a real account.
- `LINKEDIN_ADS_VERSION` on Railway should be unset or `202611`. If an older value is set, remove it.
- Give the reviewer a test login in the ticket's private field only. Rotate after review.

- **Targeting is in the product since 2026-12-16** (Ads > LinkedIn tab, li_build takes the targeting fields). Earlier note, now resolved: the targeting step (titles, seniority, size, exclusions) and the audience size check exist as tested builders (`src/lib/linkedin-ads/targeting.ts`, `LiPromoSpec.targeting`) but no screen or API route passes them yet. Either build that step before recording, or delete step 4 of the script and the targeting sentence in the ticket. Do not claim it until it is on screen.

## Ticket text (paste)

> **Subject:** Advertising API, request upgrade from Development to Standard tier. Client ID: 86xpmyxap73oxg (app "Agent Winnie", app id 264295075)
>
> Hello. We are 18355355 Canada INC, operating Agent Winnie, an AI marketing assistant for small businesses. Please review our app for the Standard tier of the Advertising API.
>
> **Use case.** A business owner connects their own LinkedIn company Page and their own LinkedIn ad account. Agent Winnie shows which of their published Page posts performed best, using the Page's own statistics, and builds a Sponsored Content campaign for the post the owner picks. Optionally the owner adds who to reach: locations, job titles, seniority, company size, industry, and lists to exclude (their own employees, competitor companies, current customers). Every campaign and creative is created paused. Nothing spends until the owner taps "Turn it on". Daily budget is at least LinkedIn's minimum and inside the owner's monthly ad limit; the end date is the one the owner chose. The owner can pause or disconnect at any moment. On disconnect we pause running promotions, revoke the token and delete stored account data.
>
> **Endpoints used.** Ad accounts and users (read), campaign groups, campaigns and creatives (create, update status), audience counts for the size check before launch, ad analytics for results. Scopes: r_ads, rw_ads, r_ads_reporting. Version 202611.
>
> **What we do not do.** No ads for accounts whose owner did not connect them. No management for third parties without their own login. No sensitive targeting. No political ads (the owner confirms not political). No member data collected: we store only the encrypted token, ad account ids and names, and the campaigns we built.
>
> **Volume.** About 1 campaign build per business per approval and one results read per business per day. Well under limits.
>
> **Attached.** Screen recording of the full flow in Development tier, and test login (password in the private field). Contact: Varun, account owner.

## Screencast script (1080p, captions on screen, 4 to 5 min, one take, test business only)

1. Sign in to the test business. Ads page shows "LinkedIn ads". Press connect; LinkedIn's consent screen shows r_ads, rw_ads, r_ads_reporting. Pause 5 seconds. Allow.
2. Pick the test ad account and the Page. Show the account name and currency on screen.
3. "Promote a post": the ranked list of Page posts with LinkedIn's own stats. Choose one.
4. Targeting step: set locations, a job title list and seniority, company size, then add an exclusion (own employees, competitor companies). Show the audience size check; with too few people the build is blocked, with enough it passes.
5. Set daily budget and end date (3, 7 or 14 days). Tick the not-political confirmation. Press "Build it paused".
6. Open Campaign Manager: campaign group ACTIVE, campaign PAUSED, creative references the post, budget and end date correct, targeting facets and exclusions shown. Landing URL (if the post links out) shows UTM parameters.
7. Back in the app "Turn it on". Campaign Manager shows Active. Then "Pause it". Campaign Manager shows Paused. (Turning on can spend: only with Varun's OK for that recording. Otherwise skip and say in the ticket that the test stayed paused.)
8. Results card: spend, impressions, clicks, same as Campaign Manager.
9. Disconnect: confirm dialog, then show promotions paused, account removed from the app.
Captions to show: "Created paused. Spends only after the owner turns it on. Owner can pause or disconnect at any time."

## Only Varun can do

- Get the Advertising API product approved, set the Railway values, run the Development-tier check on a test ad account, record the video, send the ticket from the developer account.
