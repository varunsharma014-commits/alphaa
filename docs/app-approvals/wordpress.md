# WordPress.org plugin directory: ready to submit

Status 2027-01-02: 1.9.0 pended again by the automated check (AUTO T2, P0TDX437204HGN): tracking ignored the WP Consent API, and the request signature did not name the endpoint. Fixed in 1.9.1: Google Analytics, lead events and the visitor count wait for "statistics" consent, the Meta Pixel and ad-click cookie for "marketing" (and stop when withdrawn); requests carry `X-Agent-Winnie-Signature-V2` (time, one-time number, endpoint, body) and every endpoint is single use. The server sends the old signature too, for sites on 1.9.0 or earlier. Tested on WordPress 7.2 with WP_DEBUG, WP Consent API and Plugin Check (no errors). Next: after the deploy, upload the 1.9.1 zip and reply on the email thread.

Status 2026-12-30: submitted 12-24, pended 12-29 (automated pre-review P0TDX437204HGN): tracking was on by default, and the readme contradicted itself about the connect link. Fixed in 1.9.0: two opt-in checkboxes, both off by default (`agent_winnie_visits`, `agent_winnie_leads`), all visitor data gated behind them, readme rewritten. Plugin Check (all categories) passes with no errors on WordPress 7.2. Next: upload the 1.9.0 zip on the Add your plugin page and reply on the review email thread.

Status 2026-12-22: never submitted. Plugin 1.8.2, slug `agent-winnie-connector`, zip `public/downloads/agent-winnie-connector.zip`.
Console: a wordpress.org account (none recorded in the repo or memory; owner creates it with a company email). Legal entity: 9629033 Canada Inc.

Renamed 2026-12-24 (owner decision: "we no longer use alphaa"): slug, folder, main file, text domain, menu slug (`agent-winnie`), REST namespace (`agent-winnie/v1`), option/function prefix (`agent_winnie_`), constants (`AGENT_WINNIE_`), headers (`X-Agent-Winnie-*`). The slug becomes permanent on approval. Sites that installed the old `alphaa-connector` plugin keep working (the server still sends the old headers too), but there is no migration: they install the new plugin and click Connect once. The old zip URL redirects to the new one.

## Form answers (https://wordpress.org/plugins/developers/add/)
| Field | Value |
|---|---|
| Plugin zip | `public/downloads/agent-winnie-connector.zip` |
| Name (from the header) | Agent Winnie Connector |
| Requires / Tested up to / PHP | 5.7 / 7.2 / 7.4 (verify "Tested up to" against the current release) |
| License | GPLv2 or later |

Additional information (paste):
```
Agent Winnie Connector links a WordPress site to the owner's Agent Winnie account (https://agentwinnie.ai), a paid marketing service run by 9629033 Canada Inc. The plugin publishes only what the owner approves (FAQ pages, posts, titles, structured data, llms.txt) and every change can be undone. Nothing is sent until the site owner clicks Connect. All external requests are listed in the readme under "External services".
```

`readme.txt` has `Contributors: agentwinnie` (must be the real wordpress.org username: create the account with exactly that name). "Tested up to" is 7.1; the current WordPress release is 7.2 (api.wordpress.org, 2026-12-24), so test on 7.2 and update it before uploading.

Rebuild after any change: `cd wordpress && rm ../public/downloads/agent-winnie-connector.zip && zip -qr ../public/downloads/agent-winnie-connector.zip agent-winnie-connector -x '*.DS_Store'`.

## Listing copy
Short description: "Lets your Agent Winnie agent publish what you approve — FAQ pages, structured data, llms.txt and AI-crawler access — with one-tap undo."
Long description, external services and privacy: taken from `wordpress/agent-winnie-connector/readme.txt`.

## Reviewer test instructions
```
1. Install and activate. Settings > Agent Winnie.
2. Without an account nothing is sent anywhere.
3. To test the connection, use the login in this email: click "Connect to Agent Winnie", sign in, confirm the account shown, click "Connect to <account>".
4. In Agent Winnie, approve a draft; it appears on the site. Undo moves it to Trash or restores the earlier version.
```
The team reviews code by email and may not need a login. If asked, create `wordpress-review@agentwinnie.ai` (comp list) whose website is the test site, and send the password by reply only.

## Demo video
WordPress.org does not ask for one. If a reviewer does, record:
1. Upload the zip, Activate.
2. Settings > Agent Winnie, show the two visitor-data checkboxes (both unticked).
3. "Connect to Agent Winnie", sign in, confirm screen, connect.
4. Approve a post in Agent Winnie, show it live.
5. Undo, show it in Trash.
6. Deactivate.

## Owner-only checklist
1. Merge and deploy the PR (fixes the one-click connect return, broken since the 12-09 rename).
2. Create the wordpress.org account with the username `agentwinnie`.
3. Test on WordPress 7.2 (update "Tested up to"), rebuild the zip, test one connect on a real WordPress site.
4. Upload, then answer review emails.
