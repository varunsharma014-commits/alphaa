# Wix App Market: ready to submit

> **Price change proposed 2026-12-24, not live yet.** The prices below ($299 / $599 / $999, yearly $3,050 / $6,110 / $10,190) are what this listing was submitted with. New prices are Starter $29, Pro $79, Growth $199 (yearly $290 / $790 / $1,990, two months free) plus a Free plan. Update the listing only in the order in `docs/pricing-dec24-rollout.md`.

Status 2026-12-22: never submitted. App ID `35414b9a-4b0b-4441-aead-0b8dba40802b`.
Console: Wix Dev Center (https://manage.wix.com/account/custom-apps). Test site the Wix test site, which points to the owner login (see the private account ownership map) (confirm).
Legal entity: 9629033 Canada Inc.

## Owner-only checklist
1. Merge and deploy the `fix/app-approvals` PR first.
2. Check `WIX_PUBLIC_KEY` is set on Railway.
3. Create login `wix-review@agentwinnie.ai`; type its password only into the review notes.
4. Dev Center: the fields below, pricing plans (Starter, Pro), payout account, company info, keywords, 3 contact emails and phone.
5. Run the test run on the Wix test site with a published blog post and buy each plan.
6. Record the video, upload screenshots from `brand/apps/listing/color/wix/` (icon `agent-winnie-icon-1000.png`, `alphaa-wix-1..5*.png`, `agent-winnie-banner-540x360.jpg`), Submit & Publish.

Callback, webhook and iframe URLs stay on alphaa.app on purpose. The internal route stays `alphaa`.

## 2. Dev Center fields

### Basics

| Field | Value |
|---|---|
| App name | `Agent Winnie` |
| Company / developer name | `Agent Winnie` (legal entity: 9629033 Canada INC) |
| Support email | `hi@agentwinnie.ai` |
| Website | `https://agentwinnie.ai` |
| Privacy policy | `https://agentwinnie.ai/privacy` |
| Terms of use | `https://agentwinnie.ai/terms` |
| Required Wix apps (dependencies) | **Wix Blog** |
| Authentication | OAuth (client credentials by app instance). There is no App URL / Redirect URL to enter: the legacy "custom authentication" fields are closed to new apps. If your app still shows them, leave them empty. |

### Dashboard page (Extensions → Dashboard page, self-hosted / iframe)

| Field | Value |
|---|---|
| Name (internal) | `Agent Winnie dashboard` |
| Page name (shown to the site owner) | `Agent Winnie` |
| iFrame URL | `https://alphaa.app/wix/dashboard` |
| Relative route | `alphaa` |
| Show in sidebar | On |
| Searchable + page description | On. `See what Agent Winnie is doing for this site, open your Agent Winnie workspace and manage your plan.` |

What the page does: Wix loads it inside the site's dashboard with a signed `instance` query parameter. The page trusts only that (HMAC with the app secret, at most one day old, a signed-in Wix user) and no cookie. It shows the linked business, the plan, the last post Agent Winnie published and what the plan includes. Every button opens a new tab: **Open Agent Winnie** (agentwinnie.ai), **See plans / Change plan** (Wix's own plan page, site owner only), **Finish setting up** (first visit only). The page sets no cookies and loads no analytics or ad scripts. It may be framed only by Wix (`Content-Security-Policy: frame-ancestors`), and no other Agent Winnie page can be framed by another site at all.

### After install (where Wix sends the owner)

Set the post-install destination to **the app's dashboard page** (the default for an app with a dashboard page). **UNCONFIRMED:** the exact name of this setting in the Dev Center.

### External install link (our own "Connect Wix" button)

Agent Winnie's button opens `https://www.wix.com/app-installer?appId=<WIX_APP_ID>&postInstallationUrl=https://alphaa.app/api/connect/wix/callback?state=…` (plus `shareUrlId` while the app is unlisted). If the Dev Center asks you to allow a post-installation URL or domain, enter `https://alphaa.app/api/connect/wix/callback`. **UNCONFIRMED:** whether that allowlist exists.

---

## 3. Permissions (add exactly these)

| Permission | Scope id | Why (paste into the "why" box if asked) |
|---|---|---|
| Manage Blog | `SCOPE.DC-BLOG.MANAGE-BLOG` | Create a draft post, publish it once the owner approves, update it, and unpublish it when the owner taps Undo. |
| Read Blog | `SCOPE.DC-BLOG.READ-BLOGS` | Read published posts so a post can be refreshed, and to find the blog's author. |
| Read Draft Blog Posts | `SCOPE.DC-BLOG.READ-DRAFT-POSTS` | Read back a draft Agent Winnie made before updating it. **UNCONFIRMED:** Manage Blog may already include this. If the Dev Center says it is redundant, remove it (the guidelines ask for no redundant permissions). |
| Manage Media Manager | `SCOPE.DC-MEDIA.MANAGE-MEDIAMANAGER` | Import the cover image for a post Agent Winnie publishes. |
| Read Members | `SCOPE.DC-MEMBERS.READ-MEMBERS` | Wix Blog needs an author (a site member) for every post. Agent Winnie looks up the owner's member record once at setup. |
| Manage Your App | `SCOPE.DC.MANAGE-YOUR-APP` | Read this install's own details (site address, plan) and receive the install, removal and plan events. |
| Read Site Owner Email | (listed under that name) | Match the site owner to their member record so posts get the right author. Not used for marketing. |
| SEO: item tags | **UNCONFIRMED name** | Set the meta description and structured data on a post Agent Winnie publishes (`item-seo-tags` API). Find the permission the Dev Center offers for "SEO tags" / "Manage SEO settings". If none is added, posts still publish; only the description and structured data are skipped. |

Nothing else. No contacts, no orders, no site visitors' data, no payments.

---

## 4. Webhooks

Callback URL for every event: `https://alphaa.app/api/webhooks/wix`

| Event (App Instance) | What Agent Winnie does |
|---|---|
| App Instance Installed | A site we already know (a reinstall) is connected again at once. A new site waits for its owner to finish setting up. |
| App Instance Removed | The connection and the stored Wix token for that install are deleted, and the Wix-paid state is cleared. The Agent Winnie login, drafts and history stay. |
| Paid Plan Purchased | Re-reads the install from Wix and turns the plan on. |
| Paid Plan Changed | Same re-read; the plan follows what Wix reports. |
| Paid Plan Auto Renewal Cancelled | Same re-read. The plan stays on until Wix stops reporting the package (the end of the paid period). |
| Plan Converted to Paid, Plan Reactivated, Plan Transferred (add if offered) | Same re-read. |

The body is a JWT; Agent Winnie verifies it with `WIX_PUBLIC_KEY` (RS256 only) and answers 200. An event it doesn't use is answered 200 and ignored. **UNCONFIRMED:** the exact `eventType` strings Wix sends. The code matches loosely on "installed", "removed" and "plan", so `AppInstalled` and `app_instance_installed` both work; check the first real deliveries in the Dev Center's webhook log.

---

## 5. Pricing (Wix Billing)

Wix requires every app that takes money to use the Wix Billing System. A Wix site owner never sees Stripe or Agent Winnie's own price list: every plan button in Agent Winnie opens Wix's plan page for their site (`https://www.wix.com/apps/upgrade/<app id>?appInstanceId=<instance id>`), and credits can't be bought (the sheet says "Upgrade your plan in Wix").

| Setting | Value |
|---|---|
| Business model | **Premium** (paid plans only, no free plan). Agent Winnie has no free plan and no free trial. |
| Free trial | **Off** |
| Pricing page | **Wix pricing page** (Wix hosts it). Not an external pricing page. |

Plans (names are also how the code tells them apart, so keep the words Starter, Pro, Growth in the plan name or id):

| Plan name | Monthly | Yearly | Benefits (max 4, paste as written) |
|---|---|---|---|
| `Starter` | $299 | $3,050 a year ($254 a month) | Weekly checks of what ChatGPT, Gemini, Claude and Perplexity say about you · 10 customer questions put to AI every week · 4 blog posts a month, published to your Wix Blog after your OK · Monday report by email |
| `Pro` | $599 | $6,110 a year ($509 a month) | Everything in Starter · Social posts and Google posts written and scheduled for you · Replies to your Google reviews, in your voice · 8 blog posts a month and 20 customer questions a week |
| `Growth` | $999 | $10,190 a year ($849 a month) | Everything in Pro · Google or Meta ads for 1 ad account |

- **Owner decision needed on Growth.** Growth is early access on agentwinnie.ai (no checkout until ads are approved). Recommended: create only **Starter** and **Pro** in Wix now and add Growth when it goes on sale. The code already maps a "Growth" plan if you add one.
- **UNCONFIRMED:** whether Wix's yearly price field takes the yearly total or the per-month figure. Enter it so the buyer pays $3,050 / $6,110 a year.
- **UNCONFIRMED:** what Wix returns as the plan id (`billing.packageName` / `vendorProductId`). If it is the plan name, nothing more is needed. If it is an opaque id, set on Railway: `WIX_PLAN_IDS={"<starter id>":"starter","<pro id>":"pro","<growth id>":"growth"}`. An id nobody mapped is treated as Starter, so a mistake never gives away a bigger plan.
- **UNCONFIRMED:** whether the Premium model makes the owner pick a plan during install. Either way works: with no plan the dashboard page says "Pick a plan to start" with a "See plans" button, and Agent Winnie's own pages send the owner to Wix's plan page.
- Wix's plan page handles upgrades. A Wix owner cancels under **Subscriptions** in their Wix account; Agent Winnie's cancel screen says so and links to `https://manage.wix.com/account/subscriptions` (**UNCONFIRMED** address: open it once while signed in to Wix).
- The 90-day guarantee for a Wix-billed customer is not automatic: the code emails a to-do to the founders a to-do to give one month back through Wix. **UNCONFIRMED:** how a developer issues a refund or credit in Wix (ask Wix developer support before the first customer reaches day 90).

---

## 6. Market listing

Live in the Dev Center as of 2026-12-11 (App Profile → App Info). Positioning: Agent Winnie runs the WHOLE marketing; never lead with AI search alone. Wix rejects the word "Wix" in the full description.

| Field | Text |
|---|---|
| App name | `Agent Winnie` |
| Teaser (max 48) | `Your entire marketing, run by Agent Winnie` |
| Category | Marketing |

**Features (4)**

```text
Social posts, Google posts and blog posts, written for you
Review replies, review requests and customer emails
AI search, SEO fixes and lead tracking in one place
You approve everything, and get a Monday report every week
```

**Full description (max 1200)**

```text
Agent Winnie is an AI marketing agent that runs your entire marketing, so you can run your business.

Every week it handles your social posts, Google posts on your Google listing, blog posts published to your blog, replies to your Google reviews and review requests, customer emails for your own email platform, lead tracking and an ad plan. It checks what ChatGPT, Gemini, Claude and Perplexity say about you and fixes what stops AI and Google from reading your site. Every Monday you get a report of what was done and what changed.

Nothing goes out without your OK. You read each draft, edit it if you like, and approve it. Published blog posts can be undone in one tap. On Pro you can turn on Autopilot and turn it off any time.

Built for local businesses such as dentists, clinics, salons, restaurants, contractors and law firms. No technical skills needed.

Requires an Agent Winnie plan. Starter covers AI search: weekly AI checks, website fixes and blog posts. Pro adds social, Google posts, reviews, email and lead tracking. Cancel any time.
```

**Images.** App icon: must be exactly 1000x1000: `brand/apps/listing/color/wix/agent-winnie-icon-1000.png`. Screenshots: none exist for Wix yet. Take them during the test run (§7): (1) the Agent Winnie page inside the Wix dashboard, connected; (2) the Briefing with the four AI cards; (3) a blog draft waiting for approval; (4) the published post on the Wix site. Real screens only, with the test site's own data. No stock or AI-made images, no people.

### Security and privacy form

| Question (as the form words it, roughly) | Answer |
|---|---|
| Does the app collect or store site visitors' personal data? | **No.** Agent Winnie adds no code to the live Wix site and reads nothing about its visitors. |
| What does it store about the site owner? | The owner's Agent Winnie login (name, email), the Wix app instance id, the site's address and name, the blog author's member id, and the posts Agent Winnie wrote. The site owner's email is read once to find the blog author. |
| Where is data stored? | Agent Winnie's database and servers (hosted on Railway, United States). **Varun: confirm the region before pasting.** |
| Are access tokens stored securely? | Wix access tokens are short-lived (4 hours), made on the server from the app instance id, and stored encrypted (AES-GCM). The app secret and keys live only in server environment variables. |
| Data deletion | On uninstall the Wix connection and token are deleted at once. The owner can delete their Agent Winnie account and data by writing to hi@agentwinnie.ai; requests are answered within 30 days. |
| Third parties | Text is generated with AI model providers (Anthropic, OpenAI, Google, Perplexity) as listed in the privacy policy. No data is sold. |
| Cookies on the Wix dashboard page | None. |

---

## 7. Reviewer notes, test run, demo video

### Reviewer notes (paste into the review notes box)

```text
Agent Winnie is an AI agent for small businesses. It checks what AI assistants say about a business and publishes blog posts to the Wix Blog once the owner approves them.

HOW TO TEST
1. Use a Wix site that has the Wix Blog added, is published, and has at least one published blog post (Wix Blog needs an author for posts made by an app).
2. Install Agent Winnie. After the consent screen you land on the Agent Winnie page in the site's dashboard. It says "You’ve added Agent Winnie. One step left."
3. Click "Finish setting up". A new tab opens on agentwinnie.ai. Create a login with any email (or sign in), then click "Connect this Wix site". This one confirming click links the Wix site to the login.
4. You are taken to Wix's pricing page for Agent Winnie. Pick a plan (a test purchase is fine).
5. Go back to the Wix dashboard tab. The Agent Winnie page now shows the business, the plan, and "Open Agent Winnie".
6. Click "Open Agent Winnie" to see the workspace: the weekly AI checks, drafts waiting for approval, and reports. The first drafts take a few minutes to appear after a plan is on.
7. Approve a blog draft. It is published to the site's Wix Blog. "Undo" takes it back to a draft.
8. Remove the app from the site. Agent Winnie deletes its connection for that site. Add it again and the same Agent Winnie account is connected again, with nothing lost.

WHY A SEPARATE LOGIN
Agent Winnie is a full workspace used across a business's website, social accounts and email, and one login can run several businesses. The Wix dashboard page identifies the site only by Wix's signed app instance and never by cookies. It does not sign anyone in to agentwinnie.ai by itself, so that a site collaborator can't open the owner's whole Agent Winnie account. Each Wix site is its own business in Agent Winnie with its own plan.

BILLING
All plans for Wix sites are sold through Wix Billing. Agent Winnie shows no other way to pay to a Wix site owner: every plan button opens Wix's pricing page for the site.

DEMO LOGIN (if you prefer not to create one)
Email: wix-review@agentwinnie.ai
Password: <Varun: create this login and paste the password here only, never in the repo>

CONTACT
hi@agentwinnie.ai
```

Reviewer login: create `wix-review@agentwinnie.ai` in Clerk. Do **not** add it to `COMP_ACCESS_EMAILS` unless you want it to skip payment on non-Wix paths; on the Wix path a comped login is still shown Wix's plan page, on purpose, so the reviewer sees what a customer sees. The address pattern already gets transactional email only (`lib/email-rules.ts` reviewer patterns; check `wix-review@` is covered, else add it to `NO_EMAIL_ADDRESSES`).

### Test run (do this once before submitting, and write down what differs)

1. Signed out of Agent Winnie, in a private window: install from the test/share link on a Wix site with a published blog post. Expect: Wix consent → Agent Winnie page in the Wix dashboard → "Finish setting up" → sign up → "Connect this Wix site" → Wix pricing page.
2. Buy a plan (use Wix's test purchase if offered). Back in the Wix dashboard, the Agent Winnie page shows the plan. On agentwinnie.ai, Settings → Plan & billing says "Billed through Wix" and shows no Stripe button; Plans shows "In Wix" on every card.
3. In the Dev Center's webhook log, confirm the Installed and Paid Plan Purchased events were delivered with 200. Note their exact `eventType`.
4. Approve a blog draft and check it on the site. Tap Undo.
5. From agentwinnie.ai (signed in, a different business with no website connected): Settings → Your website → Wix → connect. Expect Wix's installer, then straight back to Agent Winnie, connected, with no second question.
6. Remove the app in Wix. Expect: the webhook is delivered, Settings → Your website shows not connected, the account still opens. Add the app again: same business, connected, drafts intact.
7. Open the Wix dashboard page as a site collaborator (not the owner): no plan and no plan button are shown.
8. Open `https://alphaa.app/wix/dashboard` directly with no `instance`: it says to open it from the Wix dashboard and shows nothing else.
9. In the browser's network tab, confirm `/wix/dashboard` answers with `Content-Security-Policy: frame-ancestors …wix.com…` and no `X-Frame-Options`, and that it renders inside the Wix dashboard. If Wix frames it from a host not in the list (`*.wix.com`, `*.editorx.com`, `*.wixstudio.com`), add that host in `next.config.mjs` (`WIX_FRAME_ANCESTORS`).

### Demo video shot list (2:30 to 3:30, screen recording, no voice needed, captions optional)

| # | Shot | On screen |
|---|---|---|
| 1 | 0:00 | The Wix App Market page (or the test link) for Agent Winnie. Click **Add to Site**, pick the test site. |
| 2 | 0:10 | Wix's consent screen with the permission list. Click **Agree & Add**. |
| 3 | 0:20 | The Agent Winnie page inside the Wix dashboard: "You’ve added Agent Winnie. One step left." Click **Finish setting up**. |
| 4 | 0:30 | New tab: agentwinnie.ai sign-up. Create the login. |
| 5 | 0:50 | "Connect “<site name>” to Agent Winnie?" Click **Connect this Wix site**. |
| 6 | 1:00 | Wix's pricing page for Agent Winnie. Pick Starter, complete the (test) purchase. |
| 7 | 1:20 | Back in the Wix dashboard: the Agent Winnie page shows the business, "Starter", and what the plan includes. |
| 8 | 1:35 | Click **Open Agent Winnie**. The Briefing: the four AI cards with real answers for the test business. |
| 9 | 1:55 | Open a blog draft. Scroll it. Click **Approve** / **Publish**. |
| 10 | 2:15 | The post live on the Wix site's blog. Back in Agent Winnie, click **Undo**; show it is a draft again in the Wix Blog. |
| 11 | 2:35 | Agent Winnie → Settings → Plan & billing: "Billed through Wix", **Change plan in Wix**. |
| 12 | 2:50 | In Wix: Manage apps → remove Agent Winnie. Then Agent Winnie → Settings → Your website shows it disconnected, account intact. |

---
