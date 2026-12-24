# Webflow Marketplace (Data Client app): ready to submit

> **Price change proposed 2026-12-24, not live yet.** The prices below ($299 / $599 / $999, yearly $3,050 / $6,110 / $10,190) are what this listing was submitted with. New prices are Starter $29, Pro $79, Growth $199 (yearly $290 / $790 / $1,990, two months free) plus a Free plan. Update the listing only in the order in `docs/pricing-dec24-rollout.md`.

Status 2026-12-22: changes requested 10-07 (double authorization), not approved.
Console login: Webflow account the owner login (see the private account ownership map) (Mariya), owner of GT's Workspace. 2FA must be on.
Listing owner of record: 9629033 Canada INC (operating as Agent Winnie).

## Owner-only checklist
1. Merge and deploy the `fix/app-approvals` PR first.
2. Support ticket #1210247: ask for the app name to change from Alphaa to Agent Winnie.
3. Create login `webflow-review@agentwinnie.ai`, add it to `COMP_ACCESS_EMAILS`, connect it to https://alphaa-test-blog.webflow.io. Type the password only into Webflow's form.
4. Check the Creator name, workspace name and workspace icon match the listing.
5. Record the video below, upload as YouTube Unlisted, paste the form, press Submit.

## The double sign-in
Cause: the install URL on alphaa.app set the state cookie there, the callback ran on agentwinnie.ai, so the first approval was discarded. Fixed in this PR; the install URL below is on agentwinnie.ai, which avoids it either way (redirect URI stays `https://alphaa.app/api/connect/webflow/callback`).
Unverified: if the Marketplace "Install" button uses Webflow's own authorize link (no `state`), we still send the person round once more on purpose (CSRF protection). Test the real Install button before submitting.

### App info

| Field | Value |
|---|---|
| App Review Preflight receipt | Leave empty. After the Client ID is entered, the form should show "Not needed for this app" (Data Client, no Custom code scope). If it still insists, **don't type anything**: reply on Webflow support ticket #1210247 and quote the docs line "A Data Client App without that scope is not asked for one." |
| Submission type | **App Update** (the last submission on file). If the form refuses it, use New App. |
| App name | `Agent Winnie` (the form showed the old name `Alphaa` as locked: ask to have it renamed on support ticket #1210247 before submitting) |
| App client ID | `20063146a855b9ebf2dece522d03fdf3d1cb9b5f7852ae229a8091e207e38441` (public: it is in the install URL). Then click **Check Client ID**. |
| App capabilities | **Data Client** |
| Scopes | **Sites: read** · **CMS: write** (read + write) · **Pages: write** (read + write). Add nothing else. Never Custom code. |
| Install URL (if asked) | `https://agentwinnie.ai/api/connect/webflow/start` (redirects straight to Webflow's authorize screen with this client_id and exactly these 5 scopes, plus a state nonce) |
| Does your app run server-side code? | **Yes** |
| App icon image | `brand/apps/listing/color/webflow/Agent Winnie orb logo.png` (900x900 PNG, 37.7 KB, opaque white background, orb logomark, no text). The file name is the alt text, as the form asks. |
| App icon image alt text | `Agent Winnie orb logo` |
| Pricing | **Paid** (no ongoing free tier) |
| Marketplace visibility | **Public** |

### Creator info

| Field | Value |
|---|---|
| Creator name | `Agent Winnie` |
| Webflow account email | The email of the Webflow account you are signed in with: the owner of GT's Workspace, where the app is registered. |
| Review contact email | `hi@agentwinnie.ai` (a Cloudflare catch-all that forwards to Varun's Gmail) |

### App details

**App category** (max 2): **AI**, **SEO**

**App preview description (short)** (98 of 100 characters):
```
AI marketing agent that writes the pages your customers search for and publishes them to your CMS.
```

**App detail description** (paste as is; Markdown):
```
Agent Winnie is an AI marketing agent for small businesses. Every week it checks what ChatGPT, Gemini, Claude and Perplexity tell your customers, finds the questions they ask, and writes the pages that answer them. With the Webflow app, those pages go straight into your Webflow CMS after you approve them, and every change has an Undo.

## What Agent Winnie does on your Webflow site
- **Blog posts and FAQ pages:** published as items in your blog collection (title, slug, body, summary and featured image mapped to your fields). Required fields in your collection, like a category or a date, are filled automatically.
- **Page titles and descriptions:** updates the SEO title and meta description of your static pages when you approve a new one. Webflow shows them on your live site the next time you publish.
- **Undo on everything:** Undo unpublishes a post and keeps it in your CMS as a draft, or puts a page title and description back to what they were. Agent Winnie never deletes your content.
- **Sites that aren't published yet:** posts are saved in your CMS and go live with your next site publish.

## You stay in control
Nothing goes live until you approve it in Agent Winnie. On the Pro plan you can turn on auto-publish for blog posts; it only publishes posts that have no missing facts, and each one still has Undo. You can check, reconnect or disconnect the connection any time in Agent Winnie under Settings, Website connection. Disconnecting revokes Agent Winnie's Webflow access and deletes its token.

## Permissions and why
- **Sites: read** to find your site and its public address, so links to new posts are right.
- **CMS: read and write** to find your blog collection and its fields, publish the posts you approve, and unpublish them on Undo.
- **Pages: read and write** to match a page to its Webflow page and save the title and description you approve, and to put them back on Undo.

Agent Winnie adds no custom code or scripts to your site, doesn't change your designs, forms or site settings, and never publishes your whole site. You need a CMS collection with a rich-text field (like a Blog) for posts.

## Setup
1. Install Agent Winnie from the Webflow Marketplace.
2. Choose your site and click Authorize.
3. Create your Agent Winnie account (or sign in). You authorize Webflow only once.
4. Approve your first post and it goes live on your site.

## Plans
Billed monthly on agentwinnie.ai (15% off yearly), cancel online any time. There is no free plan; the free AI check on agentwinnie.ai shows what AI says about your business before you pay.
- **Starter, $299/month:** AI search. Weekly checks on ChatGPT, Gemini, Claude and Perplexity, wrong facts corrected, website fixes, 4 blog posts a month.
- **Pro, $599/month:** everything except ads. Starter plus social media posts, Google Business posts and review replies, email to your customers, 8 blog posts a month, auto-publish.
- **Growth, $999/month (early access):** Pro plus Google or Meta ads.

All three plans publish to Webflow.

## Data and privacy
Agent Winnie stores your site's ID and address, the CMS collection it publishes to and its field names, and an access token encrypted with AES-256-GCM on our servers. The token is never sent to your browser, and it is deleted when you disconnect, uninstall or delete your account. Full details are in our privacy policy.

Agent Winnie works in English. Support: hi@agentwinnie.ai.
```

**App promo video URL** (optional): leave empty. The existing mp4 shows the old name and old prices ($99 / $499 / $799); do not upload it or its poster image (`alphaa-webflow-listing-poster.png` also reads "Alphaa for Webflow"). The four screenshots are current.

**App screenshots** (4 required, all 1280x846 PNG, under 2 MB), in this order:

| # | File | Alt text |
|---|---|---|
| 1 | `brand/apps/listing/color/webflow/alphaa-webflow-1.png` | Agent Winnie dashboard briefing showing what ChatGPT, Claude, Perplexity and Gemini tell customers about an example dental practice, next to the headline "Your AI marketing agent". |
| 2 | `brand/apps/listing/color/webflow/alphaa-webflow-2.png` | Agent Winnie Social Studio with branded social posts ready to publish in one tap, using example data. |
| 3 | `brand/apps/listing/color/webflow/alphaa-webflow-3.png` | Agent Winnie Research and Ideas page suggesting a "Family dentist FAQ" page to publish to the Webflow CMS, using example data. |
| 4 | `brand/apps/listing/color/webflow/alphaa-webflow-4.png` | Agent Winnie plans: Starter $299 per month, Pro $599 per month, Growth $999 per month in early access. |

**Source map artifact:** leave empty (Data Client only; no bundle).

**Features overview** (5):
1. `Publishes the blog and FAQ posts you approve to your Webflow CMS collection`
2. `Undo on every change: posts go back to draft, page titles go back`
3. `Updates page SEO titles and descriptions you approve`
4. `Checks what ChatGPT, Gemini, Claude and Perplexity say about you weekly`
5. `Nothing goes live without your OK; Pro can auto-publish complete posts`

**Website URL:** `https://agentwinnie.ai/integrations/webflow`

**Additional Notes** (reviewer notes; no credentials here):
```
HOW TO TEST (about 10 minutes)
Please use the review login in the credentials field (full access, no payment). Labels below are the exact words on screen.

Install and OAuth
1. In a private window, open the install URL: https://agentwinnie.ai/api/connect/webflow/start
   It goes straight to Webflow's authorization screen (scopes: sites:read cms:read cms:write pages:read pages:write) with a one-time state value tied to your browser. The callback refuses any arrival without that state.
2. Deny: click Cancel. Agent Winnie shows the page "Webflow isn't connected": "You cancelled the Webflow connection, so nothing was connected and Agent Winnie has no access to your site." with a "Try again" button. No token is requested or stored.
3. Approve: click "Try again", choose ONE site that has a CMS collection with a rich-text field (a Blog), and authorize. Agent Winnie then shows its sign-up page. Click "Sign in" and use the review login. You authorize Webflow exactly once: the code is exchanged at the callback and the token waits on our server (encrypted) for up to 60 minutes while you sign in. Signing in, or creating a new account, brings you straight back to finish the connection.
4. You land on the Briefing with the chat open: "I'm connected to your Webflow site." Sidebar > More > Website > "Website connection" (https://agentwinnie.ai/dashboard/settings/website, the Settings tab "Your website") shows "Connected to <your site>".
   If you authorize several sites at once and none is the website on the Agent Winnie account, Agent Winnie connects one of them, names it on the connection page, and you can Disconnect and authorize only the site you want.

Plans (before the first publish)
5. A new Agent Winnie account picks a plan (Starter, Pro or Growth) during setup, before anything can be published. The review login is comped: every feature is unlocked and there is no payment step. Signing up with marketplaceteam@webflow.com gets the same access.

Publish and Undo
6. Sidebar > More > Website > "Website posts & pages" (or https://agentwinnie.ai/dashboard?ask=content). The chat opens on the posts thread. Click "Write a post now", wait for the draft, then click "Publish it to my site".
7. Agent Winnie answers "Done. It's live on your website." with the live address and two buttons: "Open it" and "Undo". "Open it" shows the post on the .webflow.io site in the site's own Collection template.
8. Click "Undo": "Undone. It's off your site and kept there as a draft in case you want it back." The item is unpublished and stays in the CMS as a draft (never deleted). Reload the live address: it is gone.
   If the Webflow site was never published, Agent Winnie says "Done. It's saved on your website." and the item goes live with the next site publish.

Page titles
9. The weekly website checks suggest page title and description fixes in the same chat. "Publish it to my site" saves them to the page's SEO settings (staged until you publish in Webflow); "Undo" restores the previous title and description.

Disconnect, reconnect, uninstall
10. Sidebar > More > Website > "Website connection": "Check again" runs a live check. "Disconnect" (then confirm "Disconnect") calls Webflow's revoke_authorization and deletes the stored token at once. "Reconnect or switch" > Webflow runs the same install flow.
11. Uninstalling Agent Winnie in Webflow revokes the token. Webflow sends apps no uninstall event, so Agent Winnie deletes the stored token the first time Webflow refuses it (any request, plus a daily check of every connection).
    Agent Winnie adds no custom code or scripts, so uninstalling leaves nothing in the site's code. Posts the owner approved stay in the CMS as their content; the docs page explains how to remove them (Undo, or delete the item in the CMS).

TESTING SITE
The published testing site has Agent Winnie installed and connected to the review login. It shows one post Agent Winnie published and one it published and then undid (now a draft in the CMS).

KNOWN LIMIT
Webflow workspaces hosted in the EU data region are not supported yet (they use separate OAuth hosts). Please test with a site in a standard workspace.

PRICING
Billed on agentwinnie.ai through Stripe: Starter $299, Pro $599, Growth $999 (early access) per month, 15% off yearly. A plan is chosen during account setup, before the first publish. No in-app purchases inside Webflow. All plans can publish to Webflow. The review login is comped with every feature unlocked and it stays active.

DATA HANDLING
Stored per connection: site ID and address, the target CMS collection ID and field slugs, and the OAuth access token. Attestations:
- The Webflow OAuth token is encrypted at rest (AES-256-GCM, key held only on our server).
- It is stored server-side only: never in browser storage, cookies, client code, logs or API responses. During a signed-out install it waits encrypted in our database for at most 60 minutes and can be claimed once; the browser holds only an encrypted random handle in an httpOnly cookie. A token nobody claims is revoked at Webflow and deleted.
- It is deleted on disconnect, on uninstall/revocation (first 401 from Webflow, plus a daily check), and on account deletion (where it is also revoked at Webflow).
OAuth codes are exchanged immediately and never stored or logged, and only after the state check passes. Error text from Webflow is logged on our server and never shown to users. Every Data API call has a 20 s timeout; 429s are retried with exponential backoff (1 s, 2 s, 4 s, max 3 retries). All endpoints are HTTPS on agentwinnie.ai; every endpoint that uses the token requires the signed-in Agent Winnie session (Clerk, SameSite cookies, no CORS allowances).

Documentation: https://agentwinnie.ai/integrations/webflow  ·  Privacy: https://agentwinnie.ai/privacy (section 6)  ·  Support: hi@agentwinnie.ai
```

### App Access Credentials

| Field | Value |
|---|---|
| Published testing site | `https://alphaa-test-blog.webflow.io` |
| App Access Credentials (max 2,000 chars) | see the block below |
| "I confirm…" checkbox | tick (the login has the highest tier and stays active) |

```
Agent Winnie review login (every plan feature unlocked, including the highest tier; no payment; stays active)
Sign in: https://agentwinnie.ai/login
Email: webflow-review@agentwinnie.ai
Password: <VARUN TYPES IT HERE>
No one-time code is asked at sign-in.

This login is already connected to the published testing site.
To test the install yourself, open https://agentwinnie.ai/api/connect/webflow/start (signed in or not) and authorize ONE Webflow site of your own; connecting a new site replaces the current one for this login.

Alternative: sign up at https://agentwinnie.ai/signup with marketplaceteam@webflow.com. That address gets the same full access automatically, with no payment step.
```

### Support info

| Field | Value |
|---|---|
| Review Team Demo Video URL | The YouTube Unlisted (or Loom) link of the recording from §4 |
| Documentation URL | `https://agentwinnie.ai/integrations/webflow` |
| Privacy Policy URL | `https://agentwinnie.ai/privacy` |
| How can users reach support? | **Email** |
| Support email | `hi@agentwinnie.ai` |
| Terms and Conditions URL | `https://agentwinnie.ai/terms` |
| Acknowledgements | tick |

All of these URLs were checked on 2026-11-27: they returned 200, or 307 to Webflow for the install URL.

---


## Demo video: shot list (target 3:00, hard limits 2:00 to 5:00)

**Setup before recording**
- Chrome, a **new guest/incognito window** at 1440x900, zoom 100%, bookmarks bar hidden. Close other tabs and silence notifications (Focus mode).
- Signed **out** of agentwinnie.ai in that window. In a second normal tab, be signed in to Webflow with the account that owns the test site.
- Test site from §5 published. **Disconnect** it in the reviewer login first (sidebar More, Website, Website connection, Disconnect), so the recording starts from "not connected".
- Record with ⌘⇧5, "Record Selected Portion", over the browser window. No microphone. Add on-screen captions afterwards: iMovie titles, or YouTube's subtitle editor with the caption text below. English captions satisfy "English or English subtitles".

| # | Time | Do this (exact clicks) | Caption |
|---|---|---|---|
| 1 | 0:00-0:10 | Show the published test site's home page (`https://alphaa-test-blog.webflow.io`) and its blog page. | "Test site: a published Webflow site with a Blog CMS collection." |
| 2 | 0:10-0:25 | In the incognito tab, paste `https://agentwinnie.ai/api/connect/webflow/start`. Webflow's authorization screen opens. Hover over the permissions list. | "Install starts Webflow OAuth. Agent Winnie asks for Sites read, CMS read/write, Pages read/write." |
| 3 | 0:25-0:40 | **Deny:** click **Cancel**. The Agent Winnie page **"Webflow isn’t connected"** appears ("You cancelled the Webflow connection, so nothing was connected…"). Hold 3 seconds. | "Deny: nothing is connected and no token is requested." |
| 4 | 0:40-1:05 | **Approve:** click **Try again**, select ONLY the test site, click **Authorize App**. The Agent Winnie sign-up page appears (with the plan panel beside the form). Click **Sign in**, then type `webflow-review@agentwinnie.ai` and the password (blur or crop the password field; never show it). | "Approve: pick the site, authorize once, then sign in to Agent Winnie." |
| 5 | 1:05-1:15 | You land on the **Briefing** with the chat open: **"I’m connected to your Webflow site. ✓"**. No second Webflow screen. | "Connected after one authorization. New accounts pick a plan in setup first; this review login has full access." |
| 6 | 1:15-1:25 | In the sidebar click **More**, then under **Website** click **Website connection**. The Settings tab **Your website** shows **"Connected to alphaa-test-blog.webflow.io"**. | "The connection page: More, Website, Website connection." |
| 7 | 1:25-1:50 | Sidebar **More**, **Website**, **Website posts & pages**. The chat opens on the posts thread. Click **Write a post now**, wait for the draft, scroll it, click **Publish it to my site**. Show **"Done. It’s live on your website."** with the address under "Live at". | "Nothing is published until the owner approves." |
| 8 | 1:50-2:00 | Click **Open it**. The post is live on the .webflow.io site in the site's own template. | "Published as a live item in the blog collection." |
| 9 | 2:00-2:10 | In the Webflow tab, open the site's CMS, then Blog Posts. Show the new item as Published. | "It's a normal CMS item the owner can edit." |
| 10 | 2:10-2:25 | Back in Agent Winnie, click **Undo**. Read **"Undone. It’s off your site and kept there as a draft in case you want it back."** Reload the live address: 404. In the Webflow CMS, the item now shows as Draft. | "Undo unpublishes and keeps a draft. Agent Winnie never deletes content." |
| 11 | 2:25-2:40 | **More**, **Website**, **Website connection**. Click **Check again**. Click **Disconnect**, then **Disconnect** in the confirmation ("Disconnect your Webflow site?"). | "Disconnect revokes Agent Winnie's Webflow access and deletes the token." |
| 12 | 2:40-2:55 | In Webflow, open the workspace's Apps & Integrations, Installed apps: Agent Winnie is gone or shows no access. Then on the same Agent Winnie page click **Webflow** in the platform list and authorize once, to leave the test site connected for reviewers. | "Uninstalling in Webflow also revokes access; Agent Winnie deletes the token when Webflow refuses it." |
| 13 | 2:55-3:00 | End on `agentwinnie.ai/integrations/webflow`. | "Docs: agentwinnie.ai/integrations/webflow · Support: hi@agentwinnie.ai" |

If a label on screen differs from this list on recording day, trust the screen and tell me, so the reviewer notes in §2 are changed to match before you submit.

Re-record if anything shows: a real customer's data, any client site, the password, other browser tabs, or another Agent Winnie account in the site switcher.

---
