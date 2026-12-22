# Email: I write, their email platform sends (setup for Varun)

Owner decision (Varun, 2026-11-28): "Our job is creating the best emails. We are not another email marketing software." Alphaa writes the customer emails; the business's own email platform sends them. Alphaa never sends customer email itself: the business mailbox (Unipile) and own-domain (Resend) sending were removed on 2026-11-28. Resend is still used for Alphaa's own email to OUR users (welcome, weekly briefing, nurture, invites, alerts).

Code: `src/lib/email-campaigns/` (write.ts, render.ts, store.ts, narration.ts), `src/lib/email-integrations/` (one adapter per platform), routes `src/app/api/email/integrations` + `src/app/api/email/connect/[provider]`, UI `src/components/workspace/EmailSetup.tsx` + `EmailView.tsx` (Email & Flows).

## 0. How it works for the owner

1. **Your email platform** (Email & Flows, `#platform`): Klaviyo, Mailchimp, Constant Contact, Brevo, MailerLite, ActiveCampaign or Kit (tiles; one platform per brand). "Don't see yours? Tell me" opens the chat. They pick the list and the From address there.
2. **I write** this month's email (one draft at a time, in their voice, only facts they gave me, their mailing address in the footer).
3. **Approve = hand off**: "Put it in <platform>" makes a DRAFT campaign in their account. Optional: a time the owner picks + "I've read this email" tick = their platform schedules it. Nothing else schedules or sends.
4. **Autopilot** `email: "auto"`: the monthly cron puts the new email in their connected platform as a DRAFT (never scheduled, never sent). Without a ready platform it stays a draft on Email & Flows.
5. **No platform**: "Copy the email" (formatted, pastes into Gmail, Outlook or any tool) or "Download HTML". This version greets "Hi there," and ends with "Reply “unsubscribe” and you won’t get them again." (no fake link), plus their mailing address.
6. **Calendar**: handed-off emails show as "Scheduled in <platform>" at the time picked there, or "In your email platform" at the hand-off. They can't be moved on the calendar (their platform owns the time).

There is no Alphaa customer list any more (paste/CSV and platform → Alphaa import were removed): the writer never used the list, and the list only existed for our own sending. Their platform holds the list, consent records and unsubscribes. Old `email_contacts` / `email_import` / `email_optout` rows stay in the database untouched; signed unsubscribe links from before still work (`lib/unsubscribe.ts`).

## What to tell a customer with no email tool

- "I write your emails; your email platform sends them. That keeps your list, unsubscribes and spam rules in a tool built for it."
- "No email tool yet? Brevo and MailerLite both have free plans (brevo.com/pricing, mailerlite.com/pricing). Sign up, import your customers there (both take a CSV), verify your sending address, then connect it on Email & Flows. It takes about 10 minutes."
- "A small list (a few dozen people)? Tap Copy the email and paste it into Gmail or Outlook, with the addresses in Bcc. People reply “unsubscribe” to opt out, so take them off your list by hand."
- Never offer to send it from Alphaa or to hold their list.

## 1. Mailchimp (OAuth 2), "Coming soon" until the keys exist

1. Log in to Mailchimp with the account that should own the app (the Alphaa one), open https://admin.mailchimp.com/account/oauth2/ and click **Register An App**.
2. Fill in:
   - App name: `Alphaa`
   - Description: `Adds a business's approved emails as draft campaigns in their own Mailchimp.`
   - Company / organization: `18355355 Canada INC` (Agent Winnie), website `https://agentwinnie.ai`
   - Redirect URI: `https://alphaa.app/api/email/connect/mailchimp/callback`
   - App logo: the orb from `brand/color/`
3. Copy the **Client ID** and **Client Secret**.
4. Railway → service `alphaa` → Variables: `MAILCHIMP_CLIENT_ID=<id>`, `MAILCHIMP_CLIENT_SECRET=<secret>`. Redeploy.
5. The Mailchimp tile on Email & Flows switches from "Coming soon" to connect.

Mailchimp OAuth tokens don't expire. Mailchimp has no app review for this. Scheduling needs the owner's paid Mailchimp plan (Mailchimp answers with an error on free plans; the owner sees it).

## 2. Klaviyo: works now, no app needed

Klaviyo connects with the owner's own **private API key** (Klaviyo, Settings → API keys → Create Private API Key, read: Accounts, Lists, Profiles; full: Campaigns, Templates). Stored encrypted (`encryptSecret`). API revision `2025-10-15` (`KLAVIYO_REVISION` in payloads.ts). Hide it with `KLAVIYO_ENABLED=0`.

Optional later (one click instead of a pasted key): Klaviyo OAuth needs a Klaviyo app (https://developers.klaviyo.com/en/docs/set_up_oauth), redirect URI `https://alphaa.app/api/email/connect/klaviyo/callback`, scopes `accounts:read lists:read campaigns:write templates:write`, then `KLAVIYO_CLIENT_ID` / `KLAVIYO_CLIENT_SECRET`. Not built yet: the connect route only handles Mailchimp and Constant Contact today.

## 3. The other platforms

Same flow, one adapter each (`src/lib/email-integrations/adapters.ts`, pure builders/parsers in `platforms/<name>.ts`, registry `types.ts`). Tap a tile = connect sheet: list, From address, disconnect. HubSpot is NOT offered (owner decision 2026-11-28).

| Platform | Connects with | Works now? | List word | From address |
|---|---|---|---|---|
| Constant Contact | OAuth 2 (our app) | **No: needs the app below** ("Coming soon" until the env vars exist) | contact list | owner picks one of their CONFIRMED account emails |
| Brevo | owner's API key | yes | list | owner picks one of their active Brevo senders |
| MailerLite | owner's API token | yes | group | owner types the address verified in MailerLite |
| ActiveCampaign | owner's API URL + key | yes | list | owner types it (default = their login email) |
| Kit | owner's v4 API key | yes | tag | owner picks one of their verified sending addresses |

Hide any key platform with `BREVO_ENABLED=0`, `MAILERLITE_ENABLED=0`, `ACTIVECAMPAIGN_ENABLED=0`, `KIT_ENABLED=0`.

### Constant Contact app (Varun)

1. Sign in at https://app.constantcontact.com/pages/dma/portal/ (Constant Contact developer portal) with the Alphaa account and choose **New Application**.
2. Name `Alphaa`, OAuth2 flow **Authorization Code Flow**, refresh tokens **Rotating Refresh Tokens**.
3. Redirect URI: `https://alphaa.app/api/email/connect/constantcontact/callback`.
4. Logo: the orb from `brand/color/`. Description: "Adds a business's approved emails as draft campaigns in their own Constant Contact."
5. Copy the **API Key** (client id) and generate the **Client Secret**.
6. Railway → service `alphaa` → Variables: `CONSTANT_CONTACT_CLIENT_ID=<api key>`, `CONSTANT_CONTACT_CLIENT_SECRET=<secret>`. Redeploy. The tile switches from "Coming soon" to connect.

Scopes asked: `account_read contact_data campaign_data offline_access` (`contact_data` is needed to read the lists). Tokens: access token expires (expires_in, about 8 hours), the refresh token rotates on every refresh; I refresh 2 minutes before expiry, one refresh at a time, and always save the new refresh token. Scheduling needs the owner's user to have the campaign send privilege.

### What owners need (API key platforms)

- **Brevo**: profile menu → SMTP & API → API keys → Generate a new API key (`xkeysib-…`). The key has full account access (Brevo keys have no scopes). Sender must be verified/active in Brevo (Senders, Domains & Dedicated IPs).
- **MailerLite** (new MailerLite, not MailerLite Classic): Integrations → API → Generate new token. From address must be verified in MailerLite. Custom HTML content is not on every MailerLite plan: on a plan without it, MailerLite refuses and the owner sees MailerLite's own error.
- **ActiveCampaign**: Settings → Developer → API URL (https://<account>.api-us1.com) + API key. The URL is only accepted on `*.api-usN.com` / `*.activehosted.com` hosts (SSRF guard). The key has the user's permissions (needs lists and campaigns).
- **Kit**: Settings → Developer → Add a new **v4** API key (v3 keys don't work with `X-Kit-Api-Key`). The sender must be a verified sending address in Kit.

### What each one does (draft only, schedule only with the owner's time + confirm)

- **Mailchimp**: `POST /campaigns` (regular, the picked audience) + `PUT /campaigns/<id>/content`; schedule on the quarter hour. `*|UNSUB|*`, `*|FNAME|*` with a fallback.
- **Klaviyo**: template (CODE) + campaign + assign; schedule = a send job at the owner's time. `{% unsubscribe_url %}`, `{{ first_name|default:"there" }}`.
- **Constant Contact**: draft = `POST /v3/emails` (custom code, format_type 5, `[[trackingImage]]` added, unique name) + `PUT /v3/emails/activities/<id>` with the list; schedule `POST …/schedules {scheduled_date}` (never "0" = send now). Constant Contact adds its own footer with unsubscribe + address, so our footer says "The unsubscribe link is at the very bottom." First name `[[FIRSTNAME OR "there"]]`.
- **Brevo**: draft = `POST /emailCampaigns` without `scheduledAt` (sender by id, `{{ unsubscribe }}`, `{{ contact.FIRSTNAME|default:"there" }}`); schedule `PUT /emailCampaigns/<id> {scheduledAt}`.
- **MailerLite**: draft = `POST /campaigns` type regular (`{$unsubscribe}`, `{$name|default('there')}`); schedule `POST /campaigns/<id>/schedule` delivery `scheduled` with the UTC timezone id from `GET /timezones` (never `instant`).
- **ActiveCampaign** (API v3): `POST /api/3/messages` → `POST /api/3/campaign` (type single) → `PUT /api/3/campaigns/<id>/edit {listIds}` → `POST /api/3/campaignMessages`; it stays a draft. Schedule = edit `scheduledDate` + `PUT …/enable` (a 200 with `succeeded: 0` is treated as a refusal). `%UNSUBSCRIBELINK%`; greeting "Hi there," (`%FIRSTNAME%` has no fallback).
- **Kit**: draft = `POST /v4/broadcasts` with `send_at: null`, `public: false`, filter = the tag; schedule `PUT /v4/broadcasts/<id> {public: true, send_at}` (Kit's docs say public is needed to schedule; check whether that also shows it on a public Kit profile). `{{ unsubscribe_url }}`, `{{ subscriber.first_name | strip | default: "there" }}`.
- Every push marks the Alphaa campaign `status: "handed"` + `via {provider, remoteId, listName, at, url, scheduledFor?}`, so it can't be pushed twice. Ledger row `email_campaign_handoff` (and `email_campaign_scheduled` when a time was picked).

## Env vars that are no longer used (safe to delete on Railway)

`UNIPILE_API_KEY`, `UNIPILE_DSN`, `UNIPILE_WEBHOOK_SECRET`, `UNIPILE_ACCOUNT_SCOPE_ID`, `UNIPILE_AUTH_DOMAIN` (none were set on Railway on 2026-11-28). Keep `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (our own email).

**Do NOT delete `RESEND_WEBHOOK_SECRET` or the Resend webhook endpoint** (corrected 2026-12-02; an earlier version of this page said both could go). The customer campaign webhook was removed on 2026-11-28, but `/api/webhooks/resend` was rebuilt on 2026-11-30 for OUR OWN email and is live: it records delivered / opened / clicked / bounced / complained in `EmailLog` and stops email to an inbox after a permanent bounce or a spam complaint (`lib/email-gate.ts`). Without `RESEND_WEBHOOK_SECRET` the route refuses every event and the health page says opens and clicks are not recorded. The endpoint in the Resend dashboard must point at `https://alphaa.app/api/webhooks/resend`.

No Resend domain was ever created for a customer (checked read-only 2026-11-28: the team holds alphaa.app, gigaboost.ai, mail.gigaboost.ai only; no brand has a stored `emailOutreach.sender`).

## Not tested live (no accounts, no real campaigns)

Tested on doc-shaped fixtures (`scripts/fixtures/email-integrations/*.json`, `RESEND_API_KEY=re_test npx tsx scripts/test-email-integrations.ts`). Not verified against a live account: the exact deep links (Brevo, MailerLite, Kit, Constant Contact open the campaigns list page; ActiveCampaign `https://<account>.activehosted.com/app/campaigns`), MailerLite custom HTML on the free plan, ActiveCampaign's `scheduledDate` format, Kit's `public: true` on schedule, Constant Contact's automatic unsubscribe footer on custom code emails. First live run to watch per platform: connect, pick list, push one draft, look at it in the platform, schedule one test send to yourself only. Copy the email: test the paste in Gmail and Outlook on the web (rich text via the Clipboard API; Safari falls back to plain text when it refuses).
