# Mailchimp OAuth app: ready to register

Status 2026-12-22: never registered; `MAILCHIMP_CLIENT_ID` unset on Railway. No app review is needed, so no demo video is asked for.
Console: a Mailchimp account (none recorded in the repo or memory; use a company login). Legal entity: 18355355 Canada INC.

## Form answers (https://admin.mailchimp.com/account/oauth2/ > Register An App)
| Field | Value |
|---|---|
| App name | Agent Winnie |
| Company / organization | 18355355 Canada INC |
| App website | https://agentwinnie.ai |
| Redirect URI | `https://alphaa.app/api/email/connect/mailchimp/callback` |
| Description | Agent Winnie writes marketing emails for a small business. The owner approves each one, and Agent Winnie puts it in their Mailchimp account as a campaign or scheduled send. |

The redirect stays on alphaa.app (`OAUTH_BASE_URL`); the site forwards it to agentwinnie.ai.

## Reviewer test instructions (only if Mailchimp asks)
Sign in at https://agentwinnie.ai/login on a Pro account, open `/dashboard/email?tab=flow#sender`, choose Mailchimp, "Sign in to Mailchimp", approve. Scheduling needs a paid Mailchimp plan.

## Demo video (not required; use to verify)
1. `/dashboard/email?tab=flow#sender`, pick Mailchimp.
2. Mailchimp consent, approve.
3. Back in the app, connected.
4. Approve a drafted email; show it in Mailchimp.
5. Disconnect.

## Owner-only checklist
1. Register the app with the values above.
2. Set `MAILCHIMP_CLIENT_ID` and `MAILCHIMP_CLIENT_SECRET` on Railway (never in the repo or chat).
3. Run the five steps with a test audience containing only your own address.
