# Google Ads API: Standard access application (DRAFT for Varun to submit)

Prepared 2026-12-15. Not submitted. Applicant: Agent Winnie, run by 18355355 Canada INC. Google Cloud project `alphaa-497512` (number 501685903093). Current access: **Basic** (15,000 operations a day). API version v26 over REST. Manager account 664-083-6362. Design document: `docs/google-ads-design.md` (attach, updated copy below).

## Honest status before applying

Standard access is judged against Required Minimum Functionality for a full service tool. Today Basic is granted. The design doc (section 6) lists what is built and what is not. Two things on 2026-12-15:
- Built since then: UTM final URLs, enhanced conversion payloads (`uploadConversionAdjustments`, ENHANCEMENT, hashed email and phone, `validateOnly`), lead value on events. Not yet called live.
- Still not built: conversion action creation (C.65), callout and other assets (C.75), target CPA and target ROAS (C.96, C.97, M.96, M.97), edit Maximize Conversions (M.98), pause or remove an ad (M.130), ad group ad, keyword and search term tables for the owner (R.40, R.50, R.70), bidding report (R.130).
- No paying customer runs Google Ads through the product yet, and no live manager-link request has been accepted end to end (design doc section 7).

Recommendation: apply for Standard only after the real manager link and one real campaign have run, and after C.65, C.75, C.96, C.97, M.130 are built. If Varun applies sooner, expect a request for the missing rows. The text below says only what is true today.

## Application text (paste)

> **Who we are.** Agent Winnie is an AI marketing agent for small businesses in the United States and Canada, operated by 18355355 Canada INC. Each customer owns their own Google Ads account and pays Google directly. We never create ad accounts, never handle billing, never resell or mark up ad spend.
>
> **How we reach an account.** The owner types their account ID. Our manager account (664-083-6362) sends a link request, and an admin of the owner's account accepts it inside Google Ads. Customers can instead sign in with Google and grant the adwords scope. Both paths get the same features and safeguards.
>
> **What the tool does.** It plans one Search campaign from the business's own website using Keyword Planner volumes, shows the plan, and after the owner approves the plan and a daily budget, creates the campaign PAUSED (budget, campaign, location and language targeting, ad group, keywords, 15 responsive search ad headlines and 4 descriptions, three themed negative lists). The campaign final URL carries UTM parameters. The owner turns it on with one tap. Weekly the tool reads search terms, keywords and conversion actions, adds negative keywords, pauses keywords with spend and no conversions, and lowers or moves budget inside the owner's monthly cap. Conversions the owner marks as won are uploaded as offline click conversions. (Enhanced conversion adjustments with hashed email or phone are built and tested with validateOnly but have no live caller yet. Delete this sentence from the paste text if that is still true when you apply.) Reports show clicks, cost, impressions, conversions and conversion value for 7 and 30 days.
>
> **Safeguards.** Everything is created paused. The owner sets one monthly limit across Google, Meta and LinkedIn that no rule can exceed. Changes made without asking need the owner's recorded Autopilot consent. Every write is logged and shown to the owner, with an undo. One change per campaign per 24 hours. Ad copy is checked so it contains no invented prices, offers or guarantees.
>
> **Volume.** One campaign create is about 40 to 60 operations. A weekly tune-up is 4 reads and at most 3 mutate calls per account. Well under Basic's daily limit per business.
>
> **Data.** Customer data stays in the owner's account; we store the account ID, campaign IDs we created, and daily results. Customer lists are hashed with SHA-256 before upload and never stored in the clear by us beyond the lead the owner already received. Deletion on request; tokens deleted on disconnect.

## What to attach

1. `docs/google-ads-design.md` (design document), with the RMF table in section 6 refreshed to show what is built on the day.
2. Screencast showing the manager link, plan, create paused, turn on, tune-up and report, using the shot list in `docs/google-ads-oauth-demo-video.md`. Add one shot of an offline conversion upload with `validateOnly` on (shows the enhanced conversion payload).
3. Contact: Varun, the account owner.

## Extra shot list for the Standard video

1. Manager link: owner types ID, request sent, accepted in Google Ads, link ACTIVE in the app.
2. Plan: keywords with volumes, three negative lists, daily budget against the monthly cap.
3. Build: campaign created paused; in Google Ads show campaign, group, keywords and the ad with the UTM final URL.
4. Turn on, then Pause.
5. Weekly tune-up: negative added, keyword paused, each shown in "What I changed".
6. Report: 7 and 30 day table matches Google Ads.
7. Offline conversion: mark a lead won, dry-run upload response shown.

## Only Varun can do

- Decide when to apply (see recommendation), record the video, submit the form in the Google Ads API Center, and answer Google's follow-up questions.
- Accept a real manager link request with a test account so section 7 of the design doc can be updated.
