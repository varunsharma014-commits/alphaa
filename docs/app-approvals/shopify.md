# Shopify App Store: ready to resubmit (on standby by owner, 12-15)

> **Prices live since 2026-12-24:** Starter $29, Pro $79, Growth $199 a month (yearly $290 / $790 / $1,990). Shopify plan handles: `agent-winnie-starter`, `agent-winnie-pro`, `agent-winnie-growth`. Older figures further down this file are history.

Status 2026-12-22: paused 11-30 to 12-15 (rule 1.2.2, ref 138418), not resubmitted.
Console: Shopify Dev Dashboard, org 129714822, app 429151420417, handle `alphaa-ai-agent` (internal, keep). Login: see the private account ownership map (confirm at sign-in).
Legal entity: 9629033 Canada Inc.

## Rule 1.2.2 (billing)
Already fixed in code before this PR: `syncShopifyPlan` (`src/lib/connector/shopify-billing.ts`) reads the live active subscriptions from Shopify, so upgrades and downgrades follow Shopify. No code change; it still needs the live test-charge run below.

## Listing copy and form answers
Name `Agent Winnie: AI Marketing`. Text, icon and images were saved in the listing draft on 12-10. Images: `brand/apps/listing/color/shopify/`. Scopes `read_content, write_content`. API version 2026-10. URLs stay on alphaa.app.

Reviewer instructions (paste):
```
Agent Winnie is a non-embedded app using Shopify Managed Pricing. Install from the listing and approve the two content scopes, create an account (no card), pick Starter or Pro on Shopify's plan page, then approve a blog draft and publish it. The article appears in the store's blog. Settings > Website shows the connected store. Plan changes happen on Shopify's plan page. Uninstalling removes the connection and clears the plan.
Support: hi@agentwinnie.ai
```

## Owner-only checklist
1. Merge and deploy the `fix/app-approvals` PR first. It also fixes installs from the Shopify admin needing a second approval.
2. Managed Pricing: `Starter` $29/month, $290/year; `Pro` $79/month, $790/year; `Growth` $199/month, $1,990/year. Display names Starter / Pro / Growth.
3. `cd ~/alphaa/shopify-app && shopify app info && shopify app deploy && shopify app versions list`.
4. Confirm `SHOPIFY_APP_HANDLE=alphaa-ai-agent`, API key and secret on Railway.
5. Run the checklist below on store `alphaa-test`, send the support question, record the video, Submit.

### Test checklist on alphaa-test (use a signed-out browser for 1-4)
1. Open the app from the Shopify admin (or the install link). Shopify's grant screen shows FIRST, before any
   Agent Winnie login. Approve the two scopes (content).
2. Sign up with a new email. Expect: no Stripe screen, no "type your store address" form; you land on
   Shopify's plan page (admin.shopify.com/store/alphaa-test/charges/alphaa-ai-agent/pricing_plans).
3. Pick Starter. Approve the test charge. Expect: back in the app, Plan & billing says Starter at once;
   first-run work starts; welcome email arrives once.
4. Plans page: Starter and Pro both clickable, no prices of ours ("In Shopify"), no Growth card.
5. Change to Pro on Shopify's page, return: Plan & billing says Pro. Change back to Starter: it says Starter
   (downgrade shows, newest wins). Wait 30 s on the dashboard: still correct.
6. Core features: connect shows the store as connected; create a blog post and publish it; open the store's
   blog and confirm the article is live; edit a page title/meta description; confirm no blog = "News" blog is made.
7. Settings → Website: only "Open the Shopify App Store", never a store-address field.
8. Uninstall in Shopify admin (Settings → Apps). Expect within a minute: plan cleared, connection removed.
   Reinstall: same website (no new empty site), plan page shows again.
9. GDPR: run `scripts/test-shopify-webhooks.ts` (below). For the live app, in Partners → app → Compliance webhooks
   (or `shopify app webhook trigger --topic customers/data_request --address <uri> --api-version 2026-10 --client-secret ...`
   from your Mac; do not paste the secret in chat) fire each of the 3 topics and expect HTTP 200; send one unsigned
   curl and expect 401.
10. Only after 1-9 pass, record the video.

Local runs 2026-12-15 (all pass): `npx tsc --noEmit`; `CONNECTOR_SECRET=test-only-key npx tsx scripts/test-shopify-install.ts`
(state signing, pending token, plan mapping incl. legacy prices, downgrade, blog pick, shop/redact rules, toml/API version);
`npx tsx scripts/test-shopify-webhooks.ts` (HMAC good/bad/tampered/missing, 401 unsigned and 200 signed for the
GDPR topics, every toml webhook URI has a route and topic, scopes/URLs/embedded/handle match code).

### Draft support question (not sent)
Subject: Non-embedded app and review rule 2.2 (ref 138418)

Hello, our public app "Agent Winnie" (Dev Dashboard app 429151420417, handle alphaa-ai-agent) is a
non-embedded app with Managed Pricing. Merchants install from the App Store, approve scopes read_content and
write_content, pick a plan on Shopify's page, then use the app on our own site, where they review and publish blog
articles and page SEO to their store through the Admin API. Before we resubmit: (1) Is a non-embedded app
acceptable for the App Store, or is an embedded home page with App Bridge required under rules 2.2.2 and 2.2.3?
(2) If a Shopify-side home is needed, is a simple embedded page that links to our dashboard enough?
(3) Is anything else blocking the resubmission paused until 15 December? Thank you.

### Screencast script (about 3 minutes, narrate in plain words, show the browser URL bar; no client data)
1. 0:00 Shopify admin of alphaa-test, App Store listing "Agent Winnie: AI Marketing": click Add app.
2. Grant screen: show the two permissions, click Install. (App opens before any login.)
3. Sign-up page: create a new test account. Shopify plan page appears.
4. Plan page: pick Starter, approve the test charge. Land in the app: Plan & billing shows Starter.
5. Plans page: both plans open Shopify's page; pick Pro, approve; return, Plan & billing shows Pro. Change back to Starter; it shows Starter.
6. Briefing: Winnie's first tasks start; open a blog post draft, approve it, publish.
7. Open the store's blog in a new tab: the article is live. Edit one page's SEO title; show it on the storefront.
8. Settings → Website: shows the connected store and the "Open the Shopify App Store" button, no address form.
9. Shopify admin → Apps → uninstall Agent Winnie. Back in the app (refresh): plan cleared and store disconnected.
10. Reinstall from the App Store: same website returns, plan page shows again. End on the Agent Winnie name.


## Live test on the test store, 2026-12-24

Run as the reviewer login on `alphaa-test`, after the new prices went live.

**Required before any submission: IP allowlist.** Shopify blocks Admin API calls from public apps whose outbound addresses are not registered in a Dev Dashboard network policy. The app was delisted for this on 2026-11-20. Fixed 2026-12-24: static outbound addresses turned on in Railway, registered in the network policy "Agent Winnie", policy set to Enforced. If the Railway addresses ever change, update the policy first.

| Step | Result |
|---|---|
| Install shows the permission screen first | Pass |
| Pick Starter; Shopify and the app both show it | Pass |
| Switch Starter to Pro; app shows Pro with no action in the app | Pass |
| Switch Pro back to Starter | Not run yet |
| Publish a blog post; Undo hides it | Pass |
| Change a blog post's search title from chat, approve first | Pass after PR 28 (confirmed in Shopify's search listing) |
| Homepage title: Shopify does not allow it; app gives Copy and steps, never "Done" | Pass after PR 28 |
| Password-protected store is not read as the business website | Pass after PR 28 on a forced recheck. First-run on a brand new install not rerun. |
| Uninstall clears the connection and plan | Pass |
| Reinstall reconnects | Pass |
| Privacy webhooks reject unsigned calls (401) | Pass |
| Calls still work with the network policy Enforced | Pass |

Known leftovers on the test store from before PR 28: a blog draft about the store password and a stored "found 7 things to fix" line. Delete the draft or use a fresh install before recording.

Still to do before resubmitting: Pro to Starter switch, a fresh-install first run, a new review video (the listing still links the old one), listing images checked for old prices, and the support question about the non-embedded app rule.
