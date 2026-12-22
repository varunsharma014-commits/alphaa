# App approvals status

Updated 2026-12-22. "Owner" means only the owner can do the next step. Deploy of PR `fix/app-approvals` comes first.

| Platform | Status | Blocker | Next action | Owner | Date |
|---|---|---|---|---|---|
| [Meta round 2](meta-round2.md) | In review | Data handling names 9629033 | Wait; do not edit. Correct the number when allowed | Owner | 2026-12-22 |
| Meta round 1 | Probably approved | Unconfirmed | Check App Review | Owner | 2026-12-22 |
| [Google OAuth](google-oauth-branding.md) | In review | Google's answer | Check the thread and Verification Center | Owner | 2026-12-22 |
| [Canva](canva.md) | Submitted 11-20, outcome unknown | agentwinnie.ai redirect may be unregistered; old-brand video | Check portal, add redirect | Owner | 2026-12-22 |
| [LinkedIn Pages](linkedin-pages.md) | Not granted | App 264619709 has no scopes | Check portal; new app if rejected | Owner | 2026-12-22 |
| [WordPress.org](wordpress.md) | Not submitted | wp.org account, slug decision | Account, Contributors line, upload | Owner | 2026-12-22 |
| [Wix](wix.md) | Not submitted | Test run, payout, video, reviewer login | Dev Center and test site | Owner | 2026-12-22 |
| [Mailchimp](mailchimp.md) | Not registered | No client id | Register, set variables | Owner | 2026-12-22 |
| [Constant Contact](constant-contact.md) | Not registered | No client id | Register, set variables | Owner | 2026-12-22 |
| [Webflow](webflow.md) | Changes requested 10-07 | Deploy, app name locked (ticket #1210247), video | Ticket, login, record | Owner (Mariya's login) | 2026-12-22 |
| [Shopify](shopify.md) | Paused, not resubmitted (standby) | Managed Pricing, deploy, live test, video | Run checklist | Owner | 2026-12-22 |

Not covered: LinkedIn Ads Standard ticket (drafted, not sent), Google Business Profile quota (unknown), Dropbox production status (app still named "Alphaa", low priority).

## Old name or number left on purpose
- Internal identifiers: cookies, `alphaa_clk`, Stripe lookup keys, env var names, DB names, `X-Alphaa-*` headers, plugin folder/slug/`page=alphaa`, zip file name, Wix route `alphaa`, Shopify handle, Google project id, image file names, code comments.
- alphaa.app OAuth redirect, webhook and app URLs registered in consoles.
- Historical records: `docs/app-review-audit-2026-12-02.md`, `docs/integration-test-report-2026-12-15.md`, `marketing/backlinks/daily/`.
- `docs/email-gallery.html` (generated, internal; still shows 9629033) and `scripts/render-all-emails.tsx` defaults.
- Older per-platform docs in `docs/` still say Alphaa in places; the packets here replace them.
