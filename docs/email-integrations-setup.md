# Email: own sending domain, Mailchimp and Klaviyo (setup for Varun)

Built 2026-11-28. Code: `src/lib/email-campaigns/domain*.ts`, `src/lib/email-integrations/`, routes under `src/app/api/email/`, UI `src/components/workspace/EmailSetup.tsx` (Email & Flows).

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

## Not tested live

No real emails were sent and no domain was created. Tested: DNS record parsing on a real Resend record set (read-only), Mailchimp/Klaviyo payload builders and parsers on doc-shaped fixtures (`npx tsx scripts/test-email-integrations.ts`). First live run to watch: one real Resend domain create + verify, one Mailchimp connect + draft, one Klaviyo key + draft.
