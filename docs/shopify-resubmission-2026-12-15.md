# Shopify resubmission, 2026-12-15 (rename to Agent Winnie)

> **Price change proposed 2026-12-24, not live yet.** The prices below ($299 / $599 / $999, yearly $3,050 / $6,110 / $10,190) are what this listing was submitted with. New prices are Starter $29, Pro $79, Growth $199 (yearly $290 / $790 / $1,990, two months free) plus a Free plan. Update the listing only in the order in `docs/pricing-dec24-rollout.md`.

The submission is paused until 2026-12-15 (rule 1.2.2, reference 138418). While it is paused the
listing is locked, so the steps below wait for that day. Everything that can be done ahead of time is done.

Ready now (2026-12-10):
- Listing (apps.shopify.com/services/partner-app-submissions/...): name "Agent Winnie: AI Marketing",
  every Alphaa/alphaa.app replaced, plan features 4 / 8 blog posts, Autopilot wording, new feature
  image + 4 screenshots (no browser bar: Shopify's screenshot rule) with alt texts. Saved, no issues flagged.
- App icon = orb (Dev Dashboard → Settings).
- In-app wording says Agent Winnie (`api/connect/shopify/*`, `lib/connector/shopify*`).
- `shopify-app/shopify.app.toml` name = "Agent Winnie". It reaches Shopify only on the next deploy.
- Listing images rebuilt with the new name and agentwinnie.ai: `brand/apps/listing/color/shopify/`
  (feature + 4 screenshots, 1600x900, no prices).
- Shopify CLI on this Mac is signed in (`shopify app info` works).

On the 15th, in this order (the app name and the listing name must match, so they change together):
1-2. Listing text, images and icon: DONE 2026-12-10 (the draft was editable while paused).
3. Managed Pricing: Starter $299/month, Pro $599/month (plan names must still contain
   "starter" / "pro"; see "Shopify billing" in CLAUDE.md). Yearly: $3,050 and $6,110.
4. `cd shopify-app && shopify app deploy` (sends the new name; also bump `api_version`, audit S15).
   Keep the URLs on alphaa.app: OAuth still runs there (`OAUTH_BASE_URL`).
5. Test on alphaa-test: install from a signed-out new account, the plan page, one blog post.
6. Ask Shopify support in writing about non-embedded (audit S10), record the new screencast,
   then Varun submits.

---

## Status 2026-12-15 (steps 3-6, prepared by Claude)

Code: `api_version` was already 2026-10 in `shopify.app.toml` and `SHOPIFY_API_VERSION` (latest stable on
shopify.dev today; 2027-01 is a release candidate until 2027-01-01). Webhook URIs, the 3 compliance topics,
scopes (`read_content,write_content`), billing mapping and shop/redact were re-checked. Audit S1-S15 re-marked.
Plan mapping (`shopifyPlanFor`) reads the plan NAME first (`starter`, `pro`, `growth`, `full`), then the price:
$299 / $3,050 = Starter, $599 / $6,110 = Pro, $999 / $10,190 = Growth, and the old $99/$499/$799 listings
still map to the same plans. An unknown name or price falls back to Starter.

Partner Dashboard: Chrome showed the Shopify account chooser (not signed in), so nothing was filled in.

### Varun, in order
1. Partners → app 429151420417 → Distribution / Pricing (Managed Pricing): plan "Starter" $299/month
   + yearly $3,050; plan "Pro" $599/month + yearly $6,110. Names must contain "Starter" / "Pro".
   Growth is not sold on Shopify (`NEXT_PUBLIC_SHOPIFY_PLANS` defaults to `starter,pro`).
2. Deploy (needs your Shopify CLI login; it sends the new name and 2026-10 webhooks):
   ```
   cd ~/alphaa/shopify-app && shopify auth logout; shopify auth login   # only if `shopify app info` fails
   shopify app info
   shopify app deploy        # confirm the diff: name Agent Winnie, api 2026-10, 5 webhooks
   shopify app versions list # check the new version is active
   ```
3. Railway check: `SHOPIFY_APP_HANDLE=alphaa-ai-agent`, `SHOPIFY_API_KEY`/`SHOPIFY_API_SECRET` set.
4. Run the checklist below on alphaa-test.
5. Send the support question (draft below), record the screencast, then submit.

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
