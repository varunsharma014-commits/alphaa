# LinkedIn: company Pages (Community Management API)

Status 2026-12-22: not granted. Profile posting (app 1, 264295075) is approved (11-20).
Console: linkedin.com/developers (login not recorded in the repo or memory). Legal entity: 18355355 Canada INC.

## Findings (live authorization requests, before login, 12-22)
- `LINKEDIN_ORG_SCOPES=1` in production does **not** break profile connect: app 1 accepts each Page scope, `r_ads`, the profile scopes and the full set. Keep it at 1. Side effect: every profile connect also asks for Page-admin permissions. Consent after login was not tested.
- Pages app 2 (264619709) returns `invalid_scope_error` for **every** scope: the API is not granted. `LINKEDIN_PAGES_CLIENT_ID` is set, so the "Connect LinkedIn company page" button fails. Until approval, either unset that variable or accept the broken button.
- History: app 264290118 was denied 11-26 ("Business verification failed"); 264619709 requested 12-02, outcome unknown.

## Before applying
LinkedIn does not re-review a rejected app. If 264619709 is rejected, create a NEW app with Community Management API as its only product, using an @agentwinnie.ai email, and have a Page super admin verify it.

## Form answers
| Field | Value |
|---|---|
| App name | Agent Winnie Pages |
| Legal entity | 18355355 Canada INC (operating as Agent Winnie), 1000 Innovation Drive, Suite 500, Kanata, ON K2K 3E7, Canada |
| Website / privacy | https://agentwinnie.ai, https://agentwinnie.ai/privacy |
| Redirect URL | `https://alphaa.app/api/social/callback/linkedin_pages` (the code builds it on `OAUTH_BASE_URL`) and also add the agentwinnie.ai one |
| Use case | Page management and Page analytics |
| Scopes | `rw_organization_admin`, `w_organization_social`, `r_organization_social` |

Use case text:
```
Agent Winnie is a marketing agent for small businesses. An owner connects the company Page they administer. Agent Winnie drafts posts, the owner approves them, Agent Winnie publishes them to that Page and shows aggregate counts for the posts it published. It does not read member comments or member data, and never messages or contacts members.
```

## Reviewer test instructions, statement and shot list
`docs/linkedin-standard-tier-screencast.md` holds the full 8-shot script, the reviewer login text (`linkedin-review@agentwinnie.ai`, to create) and the on-screen statement. It is needed for the Standard tier, after Development access is granted.

Shots: intro > sign in, Social Studio, "Connect LinkedIn company page" > consent with the three scopes > draft waiting for approval > "Post now" and the live post > counts on the posted card > "Disconnect" > close on the approval statement.

## Owner-only checklist
1. Look up the state of 264619709 in the developer portal.
2. If rejected or unusable: create the new app and verify the Page, then set its id, secret on Railway.
3. Submit the access form; record the video after Development access.
4. Separate item: the Ads Standard tier ticket is drafted, not sent (`docs/ads-linkedin-standard-tier-ticket.md`).
