# Integration test report, 2026-12-15

Branch `tests/integrations`. No network to customer accounts, no DB, no email, nothing posted. Run with `npx tsx scripts/<name>.ts`.
`tsc --noEmit`, `next lint --quiet` and `next build` (RESEND_API_KEY placeholder) all pass.

## Results

| Area | Script | Result |
|---|---|---|
| Email platforms (7): payload builders and parsers | test-email-integrations | PASS (18) |
| Email "Coming soon" gating | test-integrations-fixtures (new) | PASS |
| Shopify install, billing mapping, redact rules | test-shopify-install | PASS |
| Shopify webhook and OAuth HMAC | test-integrations-fixtures (new) | PASS |
| Webflow | test-webflow-install | PASS (87) |
| Wix | test-wix-install | PASS |
| Meta callbacks, one Graph version | test-meta-callbacks | PASS (10) |
| Meta partner (ad account claims) | test-meta-partner | was FAIL (stale "Alphaa business" text), fixed, PASS (11) |
| Meta ads, insights | test-meta-ads, test-meta-insights | PASS (21, 11) |
| Meta round-1 scopes, login config, FB/IG connect and publish | test-integrations-fixtures (new) | PASS |
| Canva scopes | test-canva-scopes | PASS |
| LinkedIn retention | test-linkedin-retention | PASS |
| LinkedIn profile + company Pages (scopes, ACL, post shape, escaping) | test-integrations-fixtures (new) | PASS |
| Google Ads, email gate | test-gads, test-email-gate | PASS |

New fixture script: `scripts/test-integrations-fixtures.ts` (9 checks, mocked fetch with hand-built Graph and LinkedIn responses).

## Checks against current provider docs
- Brevo create campaign (sender id + name allowed, never id + email; recipients.listIds; previewText; scheduledAt): matches.
- Kit v4 broadcasts (required fields, send_at null = draft, subscriber_filter tag ids, X-Kit-Api-Key): matches.
- MailerLite campaigns and schedule (delivery scheduled, date/hours/minutes/timezone_id): matches.
- Constant Contact: schedule uses `scheduled_date`, activity fields and `campaign_data`/`account_read` scopes exist in the swagger. `offline_access` is an OIDC scope, not in the swagger: confirm live.
- Mailchimp OAuth URLs match. Mailchimp has no scopes.
- ActiveCampaign enable returns 200 with `succeeded` 0 on refusal: code already reads `succeeded`.
- Klaviyo: code uses revision 2025-10-15 and the older `campaign-messages` relationship shape. Docs now default to 2026-10-15 with a different `messages`/`audiences` shape. The old revision should stay supported, but the live test must be run on it.
- Webflow OAuth and token URLs, Canva authorize/token URLs and scope names: match.

## Meta round 1
- `ROUND1_SCOPES` is exactly pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish. No ads, business_management or insights scopes by default. Insights only with `META_INSIGHTS_IN_LOGIN=1`.
- With `META_LOGIN_CONFIG_ID` the dialog sends config_id and no scope, so the scope list is whatever configuration 2980076495687685 holds in the Meta dashboard. That cannot be verified from code: Varun must check that it lists exactly the five.
- Legal name in code is "9629033 Canada INC" (layout, privacy, terms, impressum). The Meta Data Handling answer still has to be fixed in the Meta console by hand (docs/meta-app-review-submission.md notes the old 18355355 entry). The code spelling "INC" vs "Inc." is cosmetic.

## Bugs
- Fixed: test-meta-partner asserted the old product name.
- Nothing else found in code. Not changed (other agents own them): shopify-app/, lib/connector/wix*, metaads, gads, linkedin-ads.

## Only testable live (needs a real account)
- Shopify: install on alphaa-test, Managed Pricing plan pick, subscription webhook, uninstall; real GDPR webhooks from Shopify's compliance check.
- Meta: real login with the config, the 5 grants, Page + IG post; per-permission review videos.
- LinkedIn: Company Pages app needs its own app approval; a real admin login, then a Page post. Ads Standard tier needs the support ticket.
- Canva: real token refresh and design export on the connected account.
- Webflow: publish to alphaa-test-blog.webflow.io, then the marketplace review.
- Email: Klaviyo, Brevo, MailerLite, ActiveCampaign, Kit with a real key and a draft campaign; Mailchimp and Constant Contact once app keys exist (OAuth round trip, rotating refresh token, scheduling).
