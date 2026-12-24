# Wix App Market submission: Agent Winnie

> **Price change proposed 2026-12-24, not live yet.** The prices below ($299 / $599 / $999, yearly $3,050 / $6,110 / $10,190) are what this listing was submitted with. New prices are Starter $29, Pro $79, Growth $199 (yearly $290 / $790 / $1,990, two months free) plus a Free plan. Update the listing only in the order in `docs/pricing-dec24-rollout.md`.

> **STATUS 2026-12-15 (read this first).** Built and live on main: dashboard page extension, install with no dead end, Wix Billing mapping (Starter / Pro by plan name; yearly vs monthly read from `billingCycle`), 7 webhooks, uninstall cleanup. Added 12-15: Wix Blog required-app notice (§11 #120), duplicated-site hint (#122), 5th listing screenshot of the dashboard page, 540x360 banner, requirement table (§11) and the live-test checklist (§12). Dev Center: dashboard page, permissions, 7 webhooks, listing copy and icon are set (12-02 / 12-11). **Still open: a real run on a Wix test site with a blog and a plan (§12), pricing plans + payout account, the 7 listing blockers, reviewer login, video, upload screenshots, Submit & Publish.** Customer-facing text on the Wix pages now says Agent Winnie; internal identifiers keep "alphaa". The §2/§6 tables below that still say `Alphaa` for the page name should be entered as **Agent Winnie** (the listing is already renamed).

Prepared 2026-12-02 against Wix's developer docs as read that day (links in §9). Everything below is paste-ready. Nothing has been submitted, and **nothing here has been run against a real Wix app yet**: the code was written from the docs and tested with pure tests only (`scripts/test-wix-install.ts`). Lines marked **UNCONFIRMED** are things the docs did not settle; check each one in the Dev Center or on the first real install (§8 lists them all).

Audit rows closed by this work: X1 (dashboard page), X2 (install with no dead end), X3 (Wix Billing), X4 (webhooks + uninstall cleanup) in `docs/app-review-audit-2026-12-02.md`.

---

## 1. What only Varun can do (in order)

1. **Deploy this branch** to alphaa.app first. The Dev Center checks the URLs you enter, and the reviewer installs against production.
2. Open the app in the Wix Dev Center: https://manage.wix.com/account/custom-apps (the app whose ID is in Railway as `WIX_APP_ID`).
3. **OAuth / keys.** In the app's **OAuth** page ("View ID and keys"): copy the **App ID** and **App Secret Key** (already on Railway as `WIX_APP_ID`, `WIX_APP_SECRET`; confirm they match), and copy the **Public key**. Add it to Railway as `WIX_PUBLIC_KEY` (paste it whole, with the BEGIN/END lines; `\n` in place of line breaks is fine). Without it every webhook is refused.
4. **Permissions.** Add exactly the list in §3. Remove anything else.
5. **Extensions → Dashboard page.** Add one, with the fields in §2 "Dashboard page".
6. **Webhooks.** Add the events in §4, all pointing at `https://alphaa.app/api/webhooks/wix`.
7. **Pricing.** Set the business model and the plans in §5. Then copy each plan's id. If the ids are not the plain names (Starter / Pro / Growth), set `WIX_PLAN_IDS` on Railway (§5).
8. **Payout account.** Wix won't publish a paid app until the payout details are filled in (Dev Center → the account's payment settings).
9. **App dependency.** Mark **Wix Blog** as required (§2). Alphaa publishes to the Wix Blog and can't do its job on a site without it.
10. **Test on a real site before submitting** (§7 "Test run"). Use a free Wix site with the Blog added and one post published. Install through the app's test/share link.
11. **Market listing.** Paste §6. Upload the icon and screenshots.
12. **Security & privacy form.** Answers in §6 "Security and privacy".
13. **Record the demo video** (§7 shot list), upload it as Unlisted on YouTube, and paste the link plus the reviewer notes (§7) into the review notes.
14. **Submit & Publish.** Wix runs an automated review first and shows blockers in the dashboard; fix and resubmit. Keep the test site, the reviewer login and alphaa.app unchanged while the review runs.
15. After approval: set `NEXT_PUBLIC_WIX_LISTING_URL` to the real App Market address, remove `WIX_SHARE_URL_ID`, and flip `/integrations/wix` from "coming soon" to live (that page is deliberately untouched until then).

---

## 2. Dev Center fields

### Basics

| Field | Value |
|---|---|
| App name | `Alphaa` |
| Company / developer name | `Agent Winnie` (legal entity: 9629033 Canada INC) |
| Support email | `hi@alphaa.app` |
| Website | `https://alphaa.app` |
| Privacy policy | `https://alphaa.app/privacy` |
| Terms of use | `https://alphaa.app/terms` |
| Required Wix apps (dependencies) | **Wix Blog** |
| Authentication | OAuth (client credentials by app instance). There is no App URL / Redirect URL to enter: the legacy "custom authentication" fields are closed to new apps. If your app still shows them, leave them empty. |

### Dashboard page (Extensions → Dashboard page, self-hosted / iframe)

| Field | Value |
|---|---|
| Name (internal) | `Alphaa dashboard` |
| Page name (shown to the site owner) | `Alphaa` |
| iFrame URL | `https://alphaa.app/wix/dashboard` |
| Relative route | `alphaa` |
| Show in sidebar | On |
| Searchable + page description | On. `See what Alphaa is doing for this site, open your Alphaa workspace and manage your plan.` |

What the page does: Wix loads it inside the site's dashboard with a signed `instance` query parameter. The page trusts only that (HMAC with the app secret, at most one day old, a signed-in Wix user) and no cookie. It shows the linked business, the plan, the last post Alphaa published and what the plan includes. Every button opens a new tab: **Open Alphaa** (alphaa.app), **See plans / Change plan** (Wix's own plan page, site owner only), **Finish setting up** (first visit only). The page sets no cookies and loads no analytics or ad scripts. It may be framed only by Wix (`Content-Security-Policy: frame-ancestors`), and no other Alphaa page can be framed by another site at all.

### After install (where Wix sends the owner)

Set the post-install destination to **the app's dashboard page** (the default for an app with a dashboard page). **UNCONFIRMED:** the exact name of this setting in the Dev Center.

### External install link (our own "Connect Wix" button)

Alphaa's button opens `https://www.wix.com/app-installer?appId=<WIX_APP_ID>&postInstallationUrl=https://alphaa.app/api/connect/wix/callback?state=…` (plus `shareUrlId` while the app is unlisted). If the Dev Center asks you to allow a post-installation URL or domain, enter `https://alphaa.app/api/connect/wix/callback`. **UNCONFIRMED:** whether that allowlist exists.

---

## 3. Permissions (add exactly these)

| Permission | Scope id | Why (paste into the "why" box if asked) |
|---|---|---|
| Manage Blog | `SCOPE.DC-BLOG.MANAGE-BLOG` | Create a draft post, publish it once the owner approves, update it, and unpublish it when the owner taps Undo. |
| Read Blog | `SCOPE.DC-BLOG.READ-BLOGS` | Read published posts so a post can be refreshed, and to find the blog's author. |
| Read Draft Blog Posts | `SCOPE.DC-BLOG.READ-DRAFT-POSTS` | Read back a draft Alphaa made before updating it. **UNCONFIRMED:** Manage Blog may already include this. If the Dev Center says it is redundant, remove it (the guidelines ask for no redundant permissions). |
| Manage Media Manager | `SCOPE.DC-MEDIA.MANAGE-MEDIAMANAGER` | Import the cover image for a post Alphaa publishes. |
| Read Members | `SCOPE.DC-MEMBERS.READ-MEMBERS` | Wix Blog needs an author (a site member) for every post. Alphaa looks up the owner's member record once at setup. |
| Manage Your App | `SCOPE.DC.MANAGE-YOUR-APP` | Read this install's own details (site address, plan) and receive the install, removal and plan events. |
| Read Site Owner Email | (listed under that name) | Match the site owner to their member record so posts get the right author. Not used for marketing. |
| SEO: item tags | **UNCONFIRMED name** | Set the meta description and structured data on a post Alphaa publishes (`item-seo-tags` API). Find the permission the Dev Center offers for "SEO tags" / "Manage SEO settings". If none is added, posts still publish; only the description and structured data are skipped. |

Nothing else. No contacts, no orders, no site visitors' data, no payments.

---

## 4. Webhooks

Callback URL for every event: `https://alphaa.app/api/webhooks/wix`

| Event (App Instance) | What Alphaa does |
|---|---|
| App Instance Installed | A site we already know (a reinstall) is connected again at once. A new site waits for its owner to finish setting up. |
| App Instance Removed | The connection and the stored Wix token for that install are deleted, and the Wix-paid state is cleared. The Alphaa login, drafts and history stay. |
| Paid Plan Purchased | Re-reads the install from Wix and turns the plan on. |
| Paid Plan Changed | Same re-read; the plan follows what Wix reports. |
| Paid Plan Auto Renewal Cancelled | Same re-read. The plan stays on until Wix stops reporting the package (the end of the paid period). |
| Plan Converted to Paid, Plan Reactivated, Plan Transferred (add if offered) | Same re-read. |

The body is a JWT; Alphaa verifies it with `WIX_PUBLIC_KEY` (RS256 only) and answers 200. An event it doesn't use is answered 200 and ignored. **UNCONFIRMED:** the exact `eventType` strings Wix sends. The code matches loosely on "installed", "removed" and "plan", so `AppInstalled` and `app_instance_installed` both work; check the first real deliveries in the Dev Center's webhook log.

---

## 5. Pricing (Wix Billing)

Wix requires every app that takes money to use the Wix Billing System. A Wix site owner never sees Stripe or Alphaa's own price list: every plan button in Alphaa opens Wix's plan page for their site (`https://www.wix.com/apps/upgrade/<app id>?appInstanceId=<instance id>`), and credits can't be bought (the sheet says "Upgrade your plan in Wix").

| Setting | Value |
|---|---|
| Business model | **Premium** (paid plans only, no free plan). Alphaa has no free plan and no free trial. |
| Free trial | **Off** |
| Pricing page | **Wix pricing page** (Wix hosts it). Not an external pricing page. |

Plans (names are also how the code tells them apart, so keep the words Starter, Pro, Growth in the plan name or id):

| Plan name | Monthly | Yearly | Benefits (max 4, paste as written) |
|---|---|---|---|
| `Starter` | $299 | $3,050 a year ($254 a month) | Weekly checks of what ChatGPT, Gemini, Claude and Perplexity say about you · 10 customer questions put to AI every week · 4 blog posts a month, published to your Wix Blog after your OK · Monday report by email |
| `Pro` | $599 | $6,110 a year ($509 a month) | Everything in Starter · Social posts and Google posts written and scheduled for you · Replies to your Google reviews, in your voice · 8 blog posts a month and 20 customer questions a week |
| `Growth` | $999 | $10,190 a year ($849 a month) | Everything in Pro · Google or Meta ads for 1 ad account |

- **Owner decision needed on Growth.** Growth is early access on alphaa.app (no checkout until ads are approved). Recommended: create only **Starter** and **Pro** in Wix now and add Growth when it goes on sale. The code already maps a "Growth" plan if you add one.
- **UNCONFIRMED:** whether Wix's yearly price field takes the yearly total or the per-month figure. Enter it so the buyer pays $3,050 / $6,110 a year.
- **UNCONFIRMED:** what Wix returns as the plan id (`billing.packageName` / `vendorProductId`). If it is the plan name, nothing more is needed. If it is an opaque id, set on Railway: `WIX_PLAN_IDS={"<starter id>":"starter","<pro id>":"pro","<growth id>":"growth"}`. An id nobody mapped is treated as Starter, so a mistake never gives away a bigger plan.
- **UNCONFIRMED:** whether the Premium model makes the owner pick a plan during install. Either way works: with no plan the dashboard page says "Pick a plan to start" with a "See plans" button, and Alphaa's own pages send the owner to Wix's plan page.
- Wix's plan page handles upgrades. A Wix owner cancels under **Subscriptions** in their Wix account; Alphaa's cancel screen says so and links to `https://manage.wix.com/account/subscriptions` (**UNCONFIRMED** address: open it once while signed in to Wix).
- The 90-day guarantee for a Wix-billed customer is not automatic: the code emails hi@alphaa.app a to-do to give one month back through Wix. **UNCONFIRMED:** how a developer issues a refund or credit in Wix (ask Wix developer support before the first customer reaches day 90).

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

**Images.** App icon: must be exactly 1000x1000: `brand/apps/listing/color/wix/agent-winnie-icon-1000.png`. Screenshots: none exist for Wix yet. Take them during the test run (§7): (1) the Alphaa page inside the Wix dashboard, connected; (2) the Briefing with the four AI cards; (3) a blog draft waiting for approval; (4) the published post on the Wix site. Real screens only, with the test site's own data. No stock or AI-made images, no people.

### Security and privacy form

| Question (as the form words it, roughly) | Answer |
|---|---|
| Does the app collect or store site visitors' personal data? | **No.** Alphaa adds no code to the live Wix site and reads nothing about its visitors. |
| What does it store about the site owner? | The owner's Alphaa login (name, email), the Wix app instance id, the site's address and name, the blog author's member id, and the posts Alphaa wrote. The site owner's email is read once to find the blog author. |
| Where is data stored? | Alphaa's database and servers (hosted on Railway, United States). **Varun: confirm the region before pasting.** |
| Are access tokens stored securely? | Wix access tokens are short-lived (4 hours), made on the server from the app instance id, and stored encrypted (AES-GCM). The app secret and keys live only in server environment variables. |
| Data deletion | On uninstall the Wix connection and token are deleted at once. The owner can delete their Alphaa account and data by writing to hi@alphaa.app; requests are answered within 30 days. |
| Third parties | Text is generated with AI model providers (Anthropic, OpenAI, Google, Perplexity) as listed in the privacy policy. No data is sold. |
| Cookies on the Wix dashboard page | None. |

---

## 7. Reviewer notes, test run, demo video

### Reviewer notes (paste into the review notes box)

```text
Alphaa is an AI agent for small businesses. It checks what AI assistants say about a business and publishes blog posts to the Wix Blog once the owner approves them.

HOW TO TEST
1. Use a Wix site that has the Wix Blog added, is published, and has at least one published blog post (Wix Blog needs an author for posts made by an app).
2. Install Alphaa. After the consent screen you land on the Alphaa page in the site's dashboard. It says "You’ve added Alphaa. One step left."
3. Click "Finish setting up". A new tab opens on alphaa.app. Create a login with any email (or sign in), then click "Connect this Wix site". This one confirming click links the Wix site to the login.
4. You are taken to Wix's pricing page for Alphaa. Pick a plan (a test purchase is fine).
5. Go back to the Wix dashboard tab. The Alphaa page now shows the business, the plan, and "Open Alphaa".
6. Click "Open Alphaa" to see the workspace: the weekly AI checks, drafts waiting for approval, and reports. The first drafts take a few minutes to appear after a plan is on.
7. Approve a blog draft. It is published to the site's Wix Blog. "Undo" takes it back to a draft.
8. Remove the app from the site. Alphaa deletes its connection for that site. Add it again and the same Alphaa account is connected again, with nothing lost.

WHY A SEPARATE LOGIN
Alphaa is a full workspace used across a business's website, social accounts and email, and one login can run several businesses. The Wix dashboard page identifies the site only by Wix's signed app instance and never by cookies. It does not sign anyone in to alphaa.app by itself, so that a site collaborator can't open the owner's whole Alphaa account. Each Wix site is its own business in Alphaa with its own plan.

BILLING
All plans for Wix sites are sold through Wix Billing. Alphaa shows no other way to pay to a Wix site owner: every plan button opens Wix's pricing page for the site.

DEMO LOGIN (if you prefer not to create one)
Email: wix-review@alphaa.app
Password: <Varun: create this login and paste the password here only, never in the repo>

CONTACT
hi@alphaa.app
```

Reviewer login: create `wix-review@alphaa.app` in Clerk. Do **not** add it to `COMP_ACCESS_EMAILS` unless you want it to skip payment on non-Wix paths; on the Wix path a comped login is still shown Wix's plan page, on purpose, so the reviewer sees what a customer sees. The address pattern already gets transactional email only (`lib/email-rules.ts` reviewer patterns; check `wix-review@` is covered, else add it to `NO_EMAIL_ADDRESSES`).

### Test run (do this once before submitting, and write down what differs)

1. Signed out of Alphaa, in a private window: install from the test/share link on a Wix site with a published blog post. Expect: Wix consent → Alphaa page in the Wix dashboard → "Finish setting up" → sign up → "Connect this Wix site" → Wix pricing page.
2. Buy a plan (use Wix's test purchase if offered). Back in the Wix dashboard, the Alphaa page shows the plan. On alphaa.app, Settings → Plan & billing says "Billed through Wix" and shows no Stripe button; Plans shows "In Wix" on every card.
3. In the Dev Center's webhook log, confirm the Installed and Paid Plan Purchased events were delivered with 200. Note their exact `eventType`.
4. Approve a blog draft and check it on the site. Tap Undo.
5. From alphaa.app (signed in, a different business with no website connected): Settings → Your website → Wix → connect. Expect Wix's installer, then straight back to Alphaa, connected, with no second question.
6. Remove the app in Wix. Expect: the webhook is delivered, Settings → Your website shows not connected, the account still opens. Add the app again: same business, connected, drafts intact.
7. Open the Wix dashboard page as a site collaborator (not the owner): no plan and no plan button are shown.
8. Open `https://alphaa.app/wix/dashboard` directly with no `instance`: it says to open it from the Wix dashboard and shows nothing else.
9. In the browser's network tab, confirm `/wix/dashboard` answers with `Content-Security-Policy: frame-ancestors …wix.com…` and no `X-Frame-Options`, and that it renders inside the Wix dashboard. If Wix frames it from a host not in the list (`*.wix.com`, `*.editorx.com`, `*.wixstudio.com`), add that host in `next.config.mjs` (`WIX_FRAME_ANCESTORS`).

### Demo video shot list (2:30 to 3:30, screen recording, no voice needed, captions optional)

| # | Shot | On screen |
|---|---|---|
| 1 | 0:00 | The Wix App Market page (or the test link) for Alphaa. Click **Add to Site**, pick the test site. |
| 2 | 0:10 | Wix's consent screen with the permission list. Click **Agree & Add**. |
| 3 | 0:20 | The Alphaa page inside the Wix dashboard: "You’ve added Alphaa. One step left." Click **Finish setting up**. |
| 4 | 0:30 | New tab: alphaa.app sign-up. Create the login. |
| 5 | 0:50 | "Connect “<site name>” to Alphaa?" Click **Connect this Wix site**. |
| 6 | 1:00 | Wix's pricing page for Alphaa. Pick Starter, complete the (test) purchase. |
| 7 | 1:20 | Back in the Wix dashboard: the Alphaa page shows the business, "Starter", and what the plan includes. |
| 8 | 1:35 | Click **Open Alphaa**. The Briefing: the four AI cards with real answers for the test business. |
| 9 | 1:55 | Open a blog draft. Scroll it. Click **Approve** / **Publish**. |
| 10 | 2:15 | The post live on the Wix site's blog. Back in Alphaa, click **Undo**; show it is a draft again in the Wix Blog. |
| 11 | 2:35 | Alphaa → Settings → Plan & billing: "Billed through Wix", **Change plan in Wix**. |
| 12 | 2:50 | In Wix: Manage apps → remove Alphaa. Then Alphaa → Settings → Your website shows it disconnected, account intact. |

---

## 8. Everything UNCONFIRMED, in one place

1. Nothing was run against a real Wix app: install, dashboard page framing, token calls, plan reads, webhook deliveries.
2. The exact webhook `eventType` strings (matched loosely in `wixEventKind`).
3. Which hosts frame the dashboard page (`WIX_FRAME_ANCESTORS` in `next.config.mjs`).
4. What `billing.packageName` holds (plan name or opaque id) → `WIX_PLAN_IDS` if opaque.
5. Whether the Premium model forces a plan at install, and the name of the "after install go to" setting.
6. Whether an allowlist exists for the external install `postInstallationUrl`.
7. Whether Read Draft Blog Posts is redundant with Manage Blog; the name of the SEO tags permission.
8. Yearly price entry (total vs per month) and Wix's revenue share on these prices.
9. The Subscriptions address used on the cancel screen (`https://manage.wix.com/account/subscriptions`).
10. How a developer gives a Wix customer money back (the 90-day guarantee).
11. The App Market listing address (`NEXT_PUBLIC_WIX_LISTING_URL`; the default slug in code is a guess and nothing links to it yet).
12. Review item "open the app from Manage Apps without a second login": Alphaa's dashboard page opens with no login, but the workspace at alphaa.app needs the owner's Alphaa login. The reviewer notes explain why. If Wix insists on automatic sign-in, that is a product decision (a short-lived, owner-only sign-in link from the dashboard page), not built.
13. How often Wix retries a webhook that got a 500, and whether the sign date on `instance` refreshes while the dashboard page stays open (the page asks for a reload after a day).
14. Whether Clerk's middleware behaves inside a third-party iframe exactly as when signed out (expected: no cookies are sent, so the page just renders).

---

## 9. Docs relied on (read 2026-12-02)

- Authentication: https://dev.wix.com/docs/build-apps/develop-your-app/auth/about-authentication · https://dev.wix.com/docs/build-apps/develop-your-app/auth/authenticate-using-oauth · https://dev.wix.com/docs/rest/app-management/oauth-2/create-access-token
- App instances and the signed `instance`: https://dev.wix.com/docs/build-apps/develop-your-app/auth/app-instances/about-app-instances · https://dev.wix.com/docs/build-apps/develop-your-app/auth/app-instances/parse-the-app-instance-query-parameter · https://dev.wix.com/docs/rest/app-management/app-instance/get-app-instance
- Install: https://dev.wix.com/docs/build-apps/launch-your-app/app-distribution/install-your-app/about-app-installation · https://dev.wix.com/docs/build-apps/launch-your-app/app-distribution/install-your-app/about-the-external-install-flow · https://dev.wix.com/docs/build-apps/launch-your-app/app-distribution/install-your-app/set-up-the-external-install-flow
- Dashboard page: https://dev.wix.com/docs/build-apps/develop-your-app/develop-a-self-managed-app/supported-extensions/dashboard-extensions/add-self-managed-dashboard-page-extensions · …/guidelines-for-self-managed-dashboard-extensions · …/iframe-query-parameters-for-dashboard-extensions
- Billing: https://dev.wix.com/docs/build-apps/launch-your-app/pricing-and-billing/about-pricing-plans-and-business-models · …/set-up-a-premium-business-model · …/set-up-a-wix-pricing-page · …/set-up-an-external-pricing-page · …/identify-and-manage-app-users · …/the-app-purchase-lifecycle-in-wix
- Webhooks: https://dev.wix.com/docs/build-apps/develop-your-app/develop-a-self-managed-app/webhooks/handle-events-with-webhooks-for-self-hosting-without-the-java-script-sdk · https://dev.wix.com/docs/api-reference/articles/work-with-wix-apis/platform/about-the-structure-of-webhooks · https://dev.wix.com/docs/rest/app-management/app-instance/app-instance-installed · …/app-instance-removed · …/paid-plan-purchased · …/paid-plan-changed · …/paid-plan-auto-renewal-cancelled
- Submission and review: https://dev.wix.com/docs/build-apps/launch-your-app/app-distribution/app-market-guidelines · …/submit-your-first-app-version · …/common-reasons-for-app-rejection · …/add-security-and-privacy-information · https://github.com/wix/skills/blob/main/skills/wix-app/references/APP_MARKET_REVIEW.md
- GDPR: https://dev.wix.com/docs/build-apps/launch-your-app/legal-and-security/gdpr-compliance/about-gdpr-and-data-protection (no mandatory GDPR webhooks; answer data requests within 30 days)

---

## 10. Where the code is

| Piece | File |
|---|---|
| Pure rules (instance proof, state, link, parked install, plan mapping, webhook JWT, uninstall rule) | `src/lib/connector/wix-app.ts` |
| Attach, which website a Wix site belongs to, removed / installed handlers | `src/lib/connector/wix-attach.ts` |
| Wix Billing (marker `wix:<instanceId>`, `applyWixPlan`, `syncWixPlan`, `reconcileWixBilling`, `clearWixPaid`) | `src/lib/connector/wix-billing.ts` |
| Shopify-or-Wix picker used by the plan pages and billing routes | `src/lib/connector/store-billing.ts` |
| Install routes | `src/app/api/connect/wix/{start,callback,link,finish}/route.ts` |
| Confirm page ("Connect this Wix site") | `src/app/wix/connect/page.tsx` |
| Dashboard page framed by Wix | `src/app/wix/dashboard/page.tsx` |
| Webhooks | `src/app/api/webhooks/wix/route.ts` |
| Framing headers | `next.config.mjs` |
| Test | `CONNECTOR_SECRET=test-only-key npx tsx scripts/test-wix-install.ts` |

Env vars: `WIX_APP_ID`, `WIX_APP_SECRET` (existing), `WIX_SHARE_URL_ID` (existing, only while unlisted), **`WIX_PUBLIC_KEY`** (new, required for webhooks), `WIX_PLAN_IDS` (new, optional), `NEXT_PUBLIC_WIX_LISTING_URL` (new, optional). State and link signatures use `WIX_APP_SECRET`, else `CRON_SECRET`; the parked install is encrypted with `CONNECTOR_SECRET` (else `CLERK_SECRET_KEY`).


---

## 11. Requirements check (Wix App Market guidelines + technical review checklist, read 2026-12-15)

Sources: app-market-guidelines, submit-your-first-app-version, add-your-media, and Wix's `APP_MARKET_REVIEW.md` (item numbers are theirs).

| Requirement | Status |
|---|---|
| Dashboard page extension, not blank, full width (#54, #160, guidelines: width at least 1200px, responsive) | MET. `/wix/dashboard`, container now `max-w-5xl`, responsive grid. Live render proven on "Dev site 1" 12-02. |
| Identify by `instanceId`, verify signed instance server-side, reject `signDate` over 1 day (#74, #76, #115) | MET. HMAC with app secret, 24h, owner-only plan view. |
| Log users in automatically from Manage Apps (#118) | PARTIAL by design. The dashboard page needs no login; the workspace on agentwinnie.ai needs the owner's Agent Winnie login (explained in reviewer notes). A one-tap owner-only sign-in link is a product decision, not built. Biggest rejection risk: see §8 #12. |
| One account per site / multi-site (#117, #116) | MET. One Wix install = one website row with its own plan. |
| Site duplication links `originInstanceId`, copy settings (#122, #51) | PARTIAL. The signed instance carries `originInstanceId` and the dashboard now says "this looks like a copy of a site I already work on" and links it as its own site under the same login. Settings are not auto-copied; the owner re-confirms. |
| Required Wix apps: check and notify (#120) | MET 12-15. Dependency set to Wix Blog in the Dev Center; the dashboard shows "this site doesn't have the Wix Blog yet" when the site's app list is readable and lacks Blog. The Blog app id is **UNCONFIRMED** (`WIX_BLOG_APP_ID`); the check stays silent unless the list is made of app ids. |
| Wix Billing for all money, no other purchase links (#25, #29, #30) | MET. Every plan button on a Wix-billed site opens Wix's plan page; no Stripe, no credits purchase. Plans: Starter $299/mo or $3,050/yr, Pro $599/mo or $6,110/yr (Growth $999/$10,190 only when it goes on sale). Mapped in `wix-app.ts wixPlanFor` by plan name or `WIX_PLAN_IDS`. |
| Test checkout for each plan (#33), no direct downgrade through pricing page (#35) | OPEN: Varun buys each plan on a test site (§12). Downgrades go through Wix's plan page; our own pages never offer one. |
| Payout account complete before publishing a paid app | OPEN (Varun, Dev Center). |
| Webhooks return 200; Installed + Removed for provisioning/cleanup (#113, #114) | MET. 7 events to `/api/webhooks/wix`, RS256 verified, 200 on receipt, 500 only on our failure. |
| Permissions minimal, no redundant (#62, #111, #112) | OPEN check: Dev Center has Manage Blog, Media Manager, Manage SEO Settings, Read Members, site/business/email details, Manage Your App. Drop "Read Draft Blog Posts" if Wix says it is redundant. |
| HTTPS, secrets server-side, tokens encrypted, no sensitive data in cookies (#65, #69, #72) | MET (no cookies on the dashboard page; tokens made per call, stored AES-GCM). |
| XSS/CSRF (#64) | MET for the Wix pages: React escaping, signed state + nonce cookie on the install flow, framing limited to Wix hosts by CSP. |
| No forced login / personal data beyond need (#66) | MET. The dashboard page asks for nothing. The Agent Winnie login is needed because the workspace spans social, email and several businesses (reviewer note). |
| External links open in a new tab (#162), no `alert()`/`confirm()` (#45) | MET on the Wix pages (all `target="_blank"`, no dialogs). |
| No ads to site owners / visitors (#46, #47) | MET. Nothing is added to the live Wix site. |
| Demo data on first install (#37) | PARTIAL. Before setup the page shows what the agent does, no lorem ipsum; example data lives in the listing screenshots only. |
| Privacy policy + terms, support email, demo account kept active | Policy and terms live; support hi@agentwinnie.ai. Reviewer login still to create (§7). |
| Setup UI (#107), no localhost URLs (#108) | MET. Dashboard page is the setup UI; all URLs are production. |
| Listing: icon 1000x1000, 5-6 images at least 1200x900 4:3 JPG/PNG, first = main image with name + tagline, dashboard apps show 3-4 feature images, no sales text, video (YouTube), banner 540x360 JPG optional | MET in files (below). Video still to record. |
| Don't promote other platforms; no "Wix" in description | MET in the copy; screenshots show agentwinnie.ai only. |

### Assets (all in `brand/apps/listing/color/wix/`)

| File | Use |
|---|---|
| `agent-winnie-icon-1000.png` | App icon (1000x1000) |
| `alphaa-wix-1.png` (main image: name + tagline) | Listing image 1 |
| `alphaa-wix-2-ai-answers.png`, `alphaa-wix-3-content.png`, `alphaa-wix-4-social.png` | Listing images 2 to 4 (sample data, labelled EXAMPLE DATA) |
| `alphaa-wix-5-dashboard.png` | Listing image 5: the page inside the Wix dashboard (sample data from `/wix/dashboard?preview=1`, development builds only) |
| `agent-winnie-banner-540x360.jpg` | Optional promotional banner (colour only, no text, no logo, as Wix asks) |

All 1600x1200 PNG (4:3). Rebuild image 5: `npx next dev -p 3219`, then Chrome headless on `http://localhost:3219/wix/dashboard?preview=1` at 1440x900 @2x into `src/shots/wixdash.png`, then render `src/html/alphaa-wix-5-dashboard.html` at 1600x1200.

## 12. Live-test checklist for a Wix test site (Varun, about 45 minutes)

Prepare: a free Wix site, add **Wix Blog**, publish the site, publish one blog post. Install through the app's test/share link (Dev Center → Test your app). Deploy main to production first. Use a private window signed out of Agent Winnie for 1 to 3.

1. Install: Wix consent screen lists the permissions in §3 only. Click Agree & Add. PASS = you land on the Agent Winnie page inside the Wix dashboard: "You've added Agent Winnie. One step left."
2. Dashboard page: no blank area, no scrollbar trap, readable at full width and at a narrow window. In the Dev Center webhook log, App Installed shows SUCCESS (write down the exact `eventType`).
3. Click **Finish setting up**: new tab, sign up with a test email, click **Connect this Wix site**. PASS = redirected to Wix's plan page for Agent Winnie.
4. Plans: Starter and Pro both listed, monthly and yearly. Buy **Starter monthly** (test purchase), come back to the dashboard tab: plan shows Starter, "Paid through Wix, billed monthly". On agentwinnie.ai Settings → Plan & billing says "Billed through Wix" with no Stripe button. Note the webhook `eventType` and whether Wix sent a plan id or name.
5. Change to **Pro yearly** from "Change plan": plan shows Pro, "billed yearly". Then repeat on a second test site for **Starter yearly** and **Pro monthly** (Wix asks each plan be tested). If a plan shows as the wrong tier, set `WIX_PLAN_IDS` (§5).
6. Open Agent Winnie from the button: first drafts appear within a few minutes; approve a blog draft, check it on the site's Wix Blog, tap Undo, check it is a draft again.
7. Wix Blog missing: on a site without Wix Blog, the dashboard should show the "add Wix Blog" notice (if it does not, the Blog app id in `WIX_BLOG_APP_ID` is wrong; send the site's `installedWixApps` list and it gets fixed).
8. Collaborator: open the page as a site collaborator: no plan and no plan button.
9. Duplicate the site in Wix, install on the copy: page says it looks like a copy and links it as its own site.
10. Remove the app: webhook delivered with 200, Settings → Your website shows not connected, the account still opens. Add it again: same business, connected, drafts intact.
11. Direct open of `https://agentwinnie.ai/wix/dashboard` with no `instance`: only "Open this page from your Wix dashboard".
12. Headers: `/wix/dashboard` returns `Content-Security-Policy: frame-ancestors` with the Wix hosts and renders inside Wix.
13. Browser console on the dashboard page: no errors. Page loads quickly (Wix asks for about 400ms start).
14. Record what differed from this doc in §8.

## 13. Exact Dev Center steps left for Varun

1. App Profile → App Info: name Agent Winnie, teaser, description, category (already live 12-11); add keywords, company info, 3 contact emails + phone (these were the listing blockers on 12-02).
2. App Profile → Media: upload the icon, the 5 images in the order above (image 1 is the main image), optional banner, and the video link (YouTube, a promotional overview, not a tutorial; the demo video for reviewers goes in the review notes, §7).
3. Extensions → Dashboard page: change the page name shown to the owner from `Alphaa` to `Agent Winnie` (URL stays `https://alphaa.app/wix/dashboard` until the domain move is done; update it then).
4. Pricing: Premium model, Wix pricing page, Starter and Pro (monthly + yearly, §5). Growth only when on sale. Set `WIX_PLAN_IDS` on Railway if plan ids are opaque.
5. Payout account details.
6. Permissions: remove any Wix flags as redundant (§11).
7. Dependencies: Wix Blog required.
8. Create the reviewer login (§7), keep the test site and login unchanged during review.
9. Run §12, fix anything, then **Submit & Publish** yourself. Wix's automated review lists new blockers in the dashboard; fix and resubmit.
10. After approval: `NEXT_PUBLIC_WIX_LISTING_URL`, remove `WIX_SHARE_URL_ID`, switch `/integrations/wix` from "coming soon" to live.
