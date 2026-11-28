# Email: how customer emails send (setup for Varun)

Built 2026-11-28. Code: `src/lib/email-campaigns/domain*.ts`, `src/lib/email-integrations/`, `src/lib/email-mailbox/`, routes under `src/app/api/email/` + `src/app/api/webhooks/unipile`, UI `src/components/workspace/EmailSetup.tsx` (Email & Flows → "How it sends").

## 0. The three ways, in the owner's order (decision 2026-11-28)

One way per brand (agent settings `emailOutreach.method`; unset = the first one that is ready: own domain verified → mailbox connected → email tool connected). Sending stays blocked until the picked way is ready. Never from our domain. Approve and Autopilot rules are unchanged.

1. **Their email platform** (recommended when they use one): Mailchimp, Klaviyo, Constant Contact, Brevo, MailerLite, ActiveCampaign or Kit sends it (sections 2, 3 and 5 below). One platform per brand (a second connect is refused until the first is disconnected). Picking this way means I never send directly: the draft card offers "Send through <platform>".
2. **Their Google Workspace or Microsoft 365 mailbox, through Unipile** (section 4 below).
3. **Their own domain through Resend** ("for big lists", section 1 below). The card is highlighted when the list needs more than 3 days from the mailbox.

## 1. Send from the business's own domain (Resend)

Owner decision: customer email never goes out from alphaa.app. Until a brand's domain is verified, campaigns cannot send (Send says "Verify your domain first"; the cron keeps auto drafts as drafts; calendar scheduling refuses).

- Uses the `RESEND_API_KEY` already on Railway (service `alphaa`). Checked 2026-11-28 with a read-only `GET /domains`: the key is full access (it can list domains, so it can create/verify/delete them) and the account holds alphaa.app, gigaboost.ai, mail.gigaboost.ai (= the PAID team).
- **Domain limit**: every customer domain is one domain in that Resend team. Resend Pro allows 10 domains, Scale 1,000 (check the current plan at resend.com/settings/billing). With 3 used, Pro leaves room for 7 customers. Move to Scale before onboarding more than ~7 brands with their own domain. When the limit is hit, the owner sees "I can't add more sending domains right now" and the server logs `[email-domain] create … limit`.
- Webhook: nothing to change. Resend webhooks are account wide, so `/api/webhooks/resend` still gets bounces and complaints from customer domains; every campaign email carries the `alphaa_brand` / `alphaa_campaign` tags.
- Owner flow: type the address (hello@theirbusiness.com) → I recommend `mail.theirbusiness.com` (box to use the main domain instead) → DNS records with Copy buttons, "Send to my web person" (emails the stored records), "Check again" (+ auto re-check every 30 s while the page is open, and once a day from the email cron) → verified = From "Business" <hello@mail.theirbusiness.com>, reply-to hello@theirbusiness.com. "Remove this domain" deletes it from Resend.
- Refused: free mailboxes (gmail, outlook, …), our own domains, and any domain already in the Resend team (no takeovers between brands).

## 2. Mailchimp (OAuth 2), "Coming soon" until the keys exist

1. Log in to Mailchimp with the account that should own the app (the Alphaa one), open https://admin.mailchimp.com/account/oauth2/ and click **Register An App**.
2. Fill in:
   - App name: `Alphaa`
   - Description: `Imports a business's own subscribers and adds their approved emails as draft campaigns in their Mailchimp.`
   - Company / organization: `9629033 Canada INC` (Alphaa), website `https://alphaa.app`
   - Redirect URI: `https://alphaa.app/api/email/connect/mailchimp/callback`
   - App logo: the orb from `brand/color/`
3. Copy the **Client ID** and **Client Secret**.
4. Railway → service `alphaa` → Variables: `MAILCHIMP_CLIENT_ID=<id>`, `MAILCHIMP_CLIENT_SECRET=<secret>`. Redeploy.
5. The Mailchimp card on Email & Flows → Your list switches from "Coming soon" to "Connect".

Mailchimp OAuth tokens don't expire. Mailchimp has no app review for this. Scheduling needs the owner's paid Mailchimp plan (Mailchimp answers with an error on free plans; the owner sees it).

## 3. Klaviyo: works now, no app needed

Klaviyo connects with the owner's own **private API key** (Klaviyo, Settings → API keys → Create Private API Key, read: Accounts, Lists, Profiles; full: Campaigns, Templates). Stored encrypted (`encryptSecret`). API revision `2025-10-15` (`KLAVIYO_REVISION` in payloads.ts). Hide it with `KLAVIYO_ENABLED=0`.

Optional later (one click instead of a pasted key): Klaviyo OAuth needs a Klaviyo app (https://developers.klaviyo.com/en/docs/set_up_oauth), redirect URI `https://alphaa.app/api/email/connect/klaviyo/callback`, scopes `accounts:read lists:read profiles:read campaigns:write templates:write`, then `KLAVIYO_CLIENT_ID` / `KLAVIYO_CLIENT_SECRET`. Not built yet: the connect route only handles Mailchimp today.

## What each connection does

- **Import**: only people subscribed to email there (Mailchimp `status=subscribed`; Klaviyo consent `SUBSCRIBED`, can receive marketing, no suppression). Anyone who unsubscribed from the brand in Alphaa stays off. Logged as an `email_import` row with the consent text (CASL proof), same as paste/CSV.
- **Send through Mailchimp / Klaviyo**: the owner ticks "I've read this email" → a DRAFT campaign in their account (our template, their merge tags for first name and their own unsubscribe link, the brand's mailing address in the footer, reply-to = their address). Optional schedule only when the owner picks a time. Autopilot never pushes or schedules on its own. The Alphaa campaign is marked handed off (`via`) so it is never also sent through Resend.

## 5. More email platforms (built 2026-11-28)

Same flow as Mailchimp/Klaviyo, one adapter each (`src/lib/email-integrations/adapters.ts`, pure builders/parsers in `platforms/<name>.ts`, registry `types.ts`). UI: Email & Flows → How it sends → "1. Your email platform" = tiles (monogram tiles, no copied logos), tap one = connect sheet: list, From address, import, disconnect. "Don't see yours? Tell me" opens the chat. HubSpot is NOT offered (owner decision 2026-11-28).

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
4. Logo: the orb from `brand/color/`. Description: "Imports a business's own subscribers and adds their approved emails as draft campaigns in their Constant Contact."
5. Copy the **API Key** (client id) and generate the **Client Secret**.
6. Railway → service `alphaa` → Variables: `CONSTANT_CONTACT_CLIENT_ID=<api key>`, `CONSTANT_CONTACT_CLIENT_SECRET=<secret>`. Redeploy. The tile switches from "Coming soon" to connect.

Scopes asked: `account_read contact_data campaign_data offline_access`. Tokens: access token expires (expires_in, about 8 hours), the refresh token rotates on every refresh; I refresh 2 minutes before expiry, one refresh at a time, and always save the new refresh token. Scheduling needs the owner's user to have the campaign send privilege.

### What owners need (API key platforms)

- **Brevo**: profile menu → SMTP & API → API keys → Generate a new API key (`xkeysib-…`). The key has full account access (Brevo keys have no scopes). Sender must be verified/active in Brevo (Senders, Domains & Dedicated IPs).
- **MailerLite** (new MailerLite, not MailerLite Classic): Integrations → API → Generate new token. From address must be verified in MailerLite. Custom HTML content is not on every MailerLite plan: on a plan without it, MailerLite refuses and the owner sees MailerLite's own error.
- **ActiveCampaign**: Settings → Developer → API URL (https://<account>.api-us1.com) + API key. The URL is only accepted on `*.api-usN.com` / `*.activehosted.com` hosts (SSRF guard). The key has the user's permissions (needs lists, contacts, campaigns).
- **Kit**: Settings → Developer → Add a new **v4** API key (v3 keys don't work with `X-Kit-Api-Key`). The sender must be a verified sending address in Kit.

### What each one does (draft only, schedule only with the owner's time + confirm)

- **Constant Contact**: import `GET /v3/contacts?lists=<id>&status=active` (only `permission_to_send` implicit/explicit); draft = `POST /v3/emails` (custom code, format_type 5, `[[trackingImage]]` added, unique name) + `PUT /v3/emails/activities/<id>` with the list; schedule `POST …/schedules {scheduled_date}` (never "0" = send now). Constant Contact adds its own footer with unsubscribe + address, so our footer says "The unsubscribe link is at the very bottom." First name `[[FIRSTNAME OR "there"]]`.
- **Brevo**: import `GET /contacts/lists/<id>/contacts` (skips `emailBlacklisted`, `listUnsubscribed` containing the list, unsubscribed consent groups); draft = `POST /emailCampaigns` without `scheduledAt` (sender by id, `{{ unsubscribe }}`, `{{ contact.FIRSTNAME|default:"there" }}`); schedule `PUT /emailCampaigns/<id> {scheduledAt}`.
- **MailerLite**: import `GET /groups/<id>/subscribers?filter[status]=active` (cursor); draft = `POST /campaigns` type regular (`{$unsubscribe}`, `{$name|default('there')}`); schedule `POST /campaigns/<id>/schedule` delivery `scheduled` with the UTC timezone id from `GET /timezones` (never `instant`).
- **ActiveCampaign** (API v3, campaign creation IS possible): `POST /api/3/messages` → `POST /api/3/campaign` (type single) → `PUT /api/3/campaigns/<id>/edit {listIds}` → `POST /api/3/campaignMessages`; it stays a draft. Schedule = edit `scheduledDate` + `PUT …/enable` (a 200 with `succeeded: 0` is treated as a refusal). `%UNSUBSCRIBELINK%`; greeting "Hi there," (`%FIRSTNAME%` has no fallback).
- **Kit**: import `GET /v4/tags/<id>/subscribers?status=active`; draft = `POST /v4/broadcasts` with `send_at: null`, `public: false`, filter = the tag; schedule `PUT /v4/broadcasts/<id> {public: true, send_at}` (Kit's docs say public is needed to schedule; check whether that also shows it on a public Kit profile). `{{ unsubscribe_url }}`, `{{ subscriber.first_name | strip | default: "there" }}`.
- Every push marks the Alphaa campaign handed off (`via`), so it can't be pushed twice or also sent through Resend/mailbox. Every import writes the `email_import` consent row.

### Not tested live (no accounts, no real campaigns)

Tested on doc-shaped fixtures (`scripts/fixtures/email-integrations/platforms.json`, `npx tsx scripts/test-email-integrations.ts`). Not verified against a live account: the exact deep links (Brevo, MailerLite, Kit, Constant Contact open the campaigns list page; ActiveCampaign `https://<account>.activehosted.com/app/campaigns`), MailerLite custom HTML on the free plan, ActiveCampaign's `scheduledDate` format (ISO with offset, as in its examples), Kit's `public: true` on schedule, Constant Contact's automatic unsubscribe footer on custom code emails. First live run to watch per platform: connect, pick list, import a small list, push one draft, look at it in the platform, schedule one test send to yourself only.

## 4. Business mailbox through Unipile (Google Workspace / Microsoft 365), off until the keys exist

Uses Unipile API v2 (the license shared with GIGABOOST; same API as `gigaboost-replit/server/unipile/client.ts`). The card says "Opens soon" until the key is set.

**What Varun must set** (Railway → service `alphaa` → Variables; never copy GIGABOOST's values):
1. In the Unipile dashboard, create a **separate API key for Alphaa** (ideally a separate Scope too: Settings → Scopes, then put its id in `UNIPILE_ACCOUNT_SCOPE_ID`, so Alphaa's key only reaches Alphaa's mailboxes). Set `UNIPILE_API_KEY=<key>`.
2. `UNIPILE_DSN` is NOT needed (v2 is one fixed host, api.unipile.com). If set, only `api.unipile.com` is used; a v1 DSN (apiNN.unipile.com:port) is ignored.
3. Webhook: create an endpoint `https://alphaa.app/api/webhooks/unipile` with events `email.new.bounce`, `account.add`, `account.status.disconnected`, `account.status.running`, `account.status.errored`, `account.remove`, `account.locked` (NOT `email.new`: we never read their mail). Put its signing secret in `UNIPILE_WEBHOOK_SECRET`. GIGABOOST accounts' events also arrive there and are ignored (unknown account ids).
4. Optional: `UNIPILE_AUTH_DOMAIN` = a hosted-auth hostname verified by Unipile (e.g. connect.alphaa.app), else auth.unipile.com is shown.
5. Redeploy.

**Billing**: every connected mailbox counts against the SHARED Unipile plan (50-account cap across GIGABOOST + Alphaa, billed on the month's peak). Refused mailboxes are deleted straight away; Disconnect deletes the Unipile account. Google connects through Unipile's own verified Google app (included in the per-account price, no CASA for us).

**Hard rule, business mailboxes only** (`lib/email-mailbox/rules.ts` `gateMailbox`, run in the callback AND before every sending run): refused = consumer domains (gmail, googlemail, outlook.*, hotmail.*, live.*, msn, yahoo.*, icloud, me, mac, aol, proton.me, protonmail, pm.me, gmx.*, zohomail/zoho.com), IMAP accounts, a failed MX lookup, Google without Google MX (aspmx.l.google.com / smtp.google.com / *.google.com), Microsoft without `*.mail.protection.outlook.com`. Unipile's account object has no Workspace flag, so MX decides. Refusal = the Unipile account is deleted at once and the owner sees "I can only send from a business email on your own domain (Google Workspace or Microsoft 365), not a personal Gmail or Outlook." The callback only accepts an account created after that brand's signed sign-in state (so nobody can attach, or make us delete, another app's existing account).

**Sending** (`lib/email-campaigns/send.ts` `runMailbox`): From = the mailbox (display name = business), one recipient per call, 2.5 s apart, signed unsubscribe link + mailing address footer + `List-Unsubscribe` / `List-Unsubscribe-Post` headers (Unipile `custom_headers`, supported on direct sends). Caps (rolling 24 h, hourly buckets on the mailbox row): Google Workspace 1,500/day (Google's limit 2,000, trial ~500), Microsoft 365 1,000/day (limit 10,000 recipients and 30 a minute), each spread over at least 12 hours (125 / 84 an hour). At the cap the campaign pauses (`pausedUntil`) and `/api/cron/due` (every 10 min) resumes it, across days. 429 = pause 1 h, 5xx = 15 min (nothing skipped), auth errors = mailbox marked broken + the send stops (no fallback), 10 rejections in a row = stop. The owner sees "Your 1,200 contacts go out over 1 day from hello@theirbusiness.com." Bounces: `email.new.bounce` → opted out of that brand (reason bounced) + counted on the campaign. Replies land in their own inbox.

## Not tested live

Mailbox sending: no Unipile call was made (no key in this environment). Tested on doc-shaped fixtures (`scripts/fixtures/email-integrations/fixtures.json`, from the v2 OpenAPI spec and the send guide): the domain/MX gate, caps, pacing across days, estimates, the hosted-auth and send request bodies, account/sent/webhook parsers, webhook signatures, the signed state. First live run to watch: connect one Workspace mailbox and one Microsoft 365 mailbox, try a personal Gmail (must be refused and disappear from the Unipile dashboard), send a test copy, then a small list.

### Earlier (domain + tools)

No real emails were sent and no domain was created. Tested: DNS record parsing on a real Resend record set (read-only), Mailchimp/Klaviyo payload builders and parsers on doc-shaped fixtures (`npx tsx scripts/test-email-integrations.ts`). First live run to watch: one real Resend domain create + verify, one Mailchimp connect + draft, one Klaviyo key + draft.
