# Shopify resubmission, 2026-12-15 (rename to Agent Winnie)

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
