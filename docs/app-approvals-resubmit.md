# App approvals: resubmission checklist

Written 2026-12-22. Status is what the repo records; no console was opened. Full field values, paste text and shot lists are in `docs/app-approvals/`.

All platforms: legal entity **9629033 Canada INC** (operating as Agent Winnie), 1000 Innovation Drive, Suite 500, Kanata, ON K2K 3E7. Website https://agentwinnie.ai, privacy `/privacy`, terms `/terms`, support hi@agentwinnie.ai.
Reviewer logins are `<platform>-review@agentwinnie.ai` on the comp list unless noted. The owner creates them and types passwords only into the platform's form, never into the repo or a chat.
Every recording: fresh window, URL bar visible, our own test data only, no passwords or client data on screen.

## Do now (ready once the release is live)

### Webflow: changes requested 10-07
- Reviewer's reason: owner had to authorize twice. Fixed in this release (install starts on agentwinnie.ai).
- Submit: install URL `https://agentwinnie.ai/api/connect/webflow/start`, redirect stays `https://alphaa.app/api/connect/webflow/callback`, test site https://alphaa-test-blog.webflow.io, login `webflow-review@`. All fields in `webflow.md`.
- Recording (about 3 min): deny, approve once, publish, open the live post, Undo, disconnect.
- Owner only: ticket #1210247 to rename the app, create the login, test the real Marketplace Install button, record, press Submit.

### Shopify: paused 11-30 to 12-15, not resubmitted (on standby by owner)
- Reviewer's reason: rule 1.2.2 (billing), ref 138418. Billing sync was already fixed; this release fixes the second approval on install.
- Submit: listing draft saved 12-10, scopes `read_content, write_content`, reviewer text in `shopify.md`.
- Recording (about 3 min): install, grant, sign up, test charge, plan change, publish, uninstall, reinstall.
- Owner only: decide whether to lift standby, set Managed Pricing (Starter, Pro), `shopify app deploy`, run the test list on `alphaa-test`, send the support question, record, Submit.

### WordPress.org: never submitted
- Fixed in this release: one-click connect return (broken since the 12-09 rename), plugin 1.8.2 and zip.
- Submit: `public/downloads/agent-winnie-connector.zip` at https://wordpress.org/plugins/developers/add/ with the text in `wordpress.md`. No video unless asked.
- Owner only: create the wordpress.org account, decide the slug (permanent on approval), set `Contributors:` and rebuild the zip, test one connect on a real site, upload.

### Wix: never submitted
- Fixed in this release: the install start route runs on agentwinnie.ai.
- Submit: Dev Center fields, permissions, webhooks and pricing in `wix.md`; dashboard iframe `https://alphaa.app/wix/dashboard`; login `wix-review@`.
- Recording (2.5 to 3.5 min): add to site, consent, connect, buy a plan, publish, Undo, remove.
- Owner only: confirm `WIX_PUBLIC_KEY` on Railway, payout and company info, test run, screenshots, record, Submit and Publish.

## Waiting on the reviewer (do not edit or duplicate)

### Meta round 2 (ads): in review since 12-22
- Reviewer's reason: none yet. Round 1 (11-19) is probably approved, unconfirmed.
- Nothing to submit. If rejected: per-permission text and recording takes in `meta-round2.md`, login `review@agentwinnie.ai`.
- Owner only: check App Review for both rounds, confirm the login works. Round 1 named 18355355: correct to 9629033 when edits are allowed.

### Google OAuth: in review (a reply was reportedly sent 12-22, unverified)
- Reviewer's last reason: 12-11, scopes were not revealed on camera.
- If asked for a video: 12-shot script and reply text in `google-oauth-branding.md`, login `google-review@`. Click the "services" link on the consent screen.
- Owner only: check the existing thread and Verification Center, confirm the consent screen says Agent Winnie, reply on that thread only. The submission is recorded as naming 18355355.

### Canva: submitted 11-20, outcome unknown
- Reviewer's reason: none recorded.
- Submit if needed: fields in `canva.md`, redirects `https://alphaa.app/api/canva/callback` AND `https://agentwinnie.ai/api/canva/callback` (without the second, connecting fails), login `canva-review@`.
- Recording (2 to 3 min): consent, use a design, edit and bring back, disconnect. The 11-20 video shows the old brand.
- Owner only: check the portal, add the redirect, rename, fix the image's "brand template" wording, record.

## Needs a portal check or registration

### LinkedIn company Pages: not granted
- Reviewer's reason: app 264290118 denied 11-26, "Business verification failed". App 264619709 (requested 12-02) returns no scopes, outcome unknown.
- Submit: form answers in `linkedin-pages.md`, redirect `https://alphaa.app/api/social/callback/linkedin_pages`. Video (`docs/linkedin-standard-tier-screencast.md`) only after Development access.
- Owner only: check 264619709; if rejected, create a new app and have a Page super admin verify it.
- LinkedIn Ads Standard tier ticket: drafted, not sent. Profile posting is approved.

### Mailchimp: never registered (no review)
- Register with `mailchimp.md`, redirect `https://alphaa.app/api/email/connect/mailchimp/callback`.
- Owner only: register, set `MAILCHIMP_CLIENT_ID` and `MAILCHIMP_CLIENT_SECRET` on Railway, test with your own address.

### Constant Contact: never registered (no review)
- Register with `constant-contact.md`, redirect `https://alphaa.app/api/email/connect/constantcontact/callback`.
- Owner only: register, set `CONSTANT_CONTACT_CLIENT_ID` and `CONSTANT_CONTACT_CLIENT_SECRET` on Railway, test with your own address.
