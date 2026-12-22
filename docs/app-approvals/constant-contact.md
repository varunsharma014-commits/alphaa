# Constant Contact app: ready to register

Status 2026-12-22: never registered; `CONSTANT_CONTACT_CLIENT_ID` unset on Railway. No demo video is asked for at registration.
Console: a Constant Contact developer account (none recorded in the repo or memory). Legal entity: 18355355 Canada INC.

## Form answers (https://app.constantcontact.com/pages/dma/portal/ > New Application)
| Field | Value |
|---|---|
| Application name | Agent Winnie |
| OAuth2 flow | Authorization Code Flow |
| Refresh tokens | Rotating Refresh Tokens |
| Redirect URI | `https://alphaa.app/api/email/connect/constantcontact/callback` |
| Scopes requested by the app | `account_read contact_data campaign_data offline_access` |
| Website / privacy / terms | https://agentwinnie.ai, /privacy, /terms |
| Description | Agent Winnie writes marketing emails for a small business. The owner approves each one before it is placed in their Constant Contact account. |

## Reviewer test instructions (only if asked)
Sign in at https://agentwinnie.ai/login on a Pro account, open `/dashboard/email?tab=flow#sender`, choose Constant Contact, sign in and approve.

## Demo video (not required; use to verify)
1. Pick Constant Contact in the sender settings.
2. Consent screen, approve.
3. Connected state.
4. Approve a draft; show it in Constant Contact.
5. Disconnect.

## Owner-only checklist
1. Create the application; copy the API key and secret.
2. Set `CONSTANT_CONTACT_CLIENT_ID` and `CONSTANT_CONTACT_CLIENT_SECRET` on Railway.
3. Run the five steps with a list containing only your own address.
