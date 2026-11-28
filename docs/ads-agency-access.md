# Google Ads: agency-style access (manager link)

Built 2026-11-29. The main "Connect your ads" path on Google. The business links its Google Ads
account to Alphaa's manager account (MCC), the way an agency is given access. The owner never
signs in to Google through Alphaa, so Google's "unverified app" screen is never shown, and no
token of the owner's is stored. The owner's own Google sign-in ("Sign in with Google instead")
stays as the second option, gated exactly as before (`GOOGLE_ADS_ENABLED=1` or a founder).

## What the customer does

1. Ads page (or Tracking & Setup → Google Ads account → Connect): type the Google Ads account ID
   (10 digits, `123-456-7890`, top of the Google Ads screen) and tap **Send my request**.
2. In Google Ads: **Admin → Access and security → Managers** tab, find the request from Alphaa's
   manager account (the card shows its ID) and tap **Accept**. Google also emails the account's
   admins. Deep link: https://ads.google.com/aw/accountaccess/managers
   Only an admin of the ad account can accept. That acceptance is the proof it's their account.
3. Back in Alphaa: tap **I accepted** (the card also checks every 15 seconds for about 10 minutes
   while it's open). Once Google says the link is ACTIVE the account is connected.

To leave: Ads page card → **Remove Alphaa's access** (or the same chip in the Ads thread). The link
is set INACTIVE in Google Ads and the connection is cleared. Campaigns stay in the account as they
are; a running one keeps running until the owner pauses it. The owner can also remove the manager
directly in Google Ads (Admin → Access and security → Managers).

There is no "send the request yourself" option: Google Ads only lets the manager account start a
link. The client account can only accept or decline.

## What Varun must set (Railway, service `alphaa`)

| Variable | What |
|---|---|
| `GADS_MANAGER_CUSTOMER_ID` | The manager account's ID, digits only. Turns the manager path on. Found 2026-11-29: `6640836362` ("JGJ - Manager Account", CAD, enabled), the only live manager the founder's Google Ads login reaches. |
| `GADS_MANAGER_USER_ID` | Optional. The brand row (User.id) whose stored Google Ads sign-in acts for the manager; that Google login must be an admin of the manager account. Default: `GADS_PLANNER_USER_ID`, else the newest active founder connection (the same one Keyword Planner uses). |
| `GADS_MANAGER_DRY_RUN` | Optional. `1` = invitations and removals go to Google with `validateOnly` (checked, nothing created or changed). |

Things to know:
- Owners see the manager account's NAME in Google Ads on the request. Today that is "JGJ - Manager
  Account". Rename it in Google Ads (Admin → Account settings → Account name) to "Alphaa" so the
  request is recognisable.
- The founder's Google Ads sign-in in Alphaa must stay connected: it is the login behind every
  manager call. If it's disconnected or revoked, every linked brand's Google Ads stops until it is
  connected again. (`scripts/gads-find-manager.ts` shows what that login reaches.)
- Access level: Alphaa's Google Cloud project has Basic access, which covers link management,
  reads and writes on linked accounts (15,000 operations a day across all accounts).

## How it works in code

- `lib/gads/manager-api.ts` (pure, tested): `parseCustomerId`, `inviteBody` (CustomerClientLink
  create, status PENDING, called on the manager with `login-customer-id` = manager), `linkQuery` /
  `parseLinks` / `findLink` (GAQL on `customer_client_link`), `linkStatusBody` / `setLinkStatus`
  (INACTIVE = remove access, CANCELED = withdraw a pending request), `linkErrorText` (owner copy
  per Google error), `ACCEPT_URL`.
- `lib/gads/manager.ts`: `managerState`, `requestLink`, `checkLink`, `cancelRequest`,
  `removeAccess`. A waiting request is a MockActivity `gads_link` row. When the link is ACTIVE the
  brand's `gads_account` row becomes `{ kind: "manager", managerId, linkResource, customerId, … }`
  with no refresh token.
- `lib/gads/client.ts`: `managerId()`, `managerOpts()` (the manager login's token + login id),
  `callOpts(userId, acc)`. `accessToken` and `gadsFor` use them, so every existing Google Ads call
  (plan, build paused, enable/pause, weekly tune-up, reports, ROAS, owner rules, shared report,
  sales uploads, the brand's own keyword ideas) works for a linked brand with
  `login-customer-id` = the manager and the customer = the client account.
- `/api/gads/manager`: GET = state from stored data; POST ops `request` | `check` | `cancel` |
  `remove` (Growth plan, `requireCan("connect")`, `checkAdAccount` before a request is sent).
- UI: `components/workspace/GoogleManagerCard.tsx` inside `AdsConnect.tsx` at the top of the Ads
  tab (`/dashboard/ads?connect=google` scrolls to it). Tracking & Setup's Google Ads row and the
  "Connect Google Ads" chips go there.
- Gates: `gadsAvailable(user)` = manager configured OR the gated sign-in; `gadsOAuthAvailable`
  guards `/api/gads/connect` and `/api/gads/callback`. Plan gates are unchanged (Growth or comped;
  Growth is still early access while `NEXT_PUBLIC_GROWTH_ON_SALE` isn't `1`), and so are the ad
  account allowance, Autopilot consent, the monthly limit and "everything is built paused".

## Edge cases handled

| Case | What happens |
|---|---|
| Wrong ID / not 10 digits | Refused in the card before anything is sent; an unknown ID comes back from Google as `RESOURCE_NOT_FOUND` → "Google doesn't know that account ID". |
| Request already waiting | The existing PENDING link is reused, nothing new is sent. |
| Already linked (ACTIVE) | Picked up only by the brand that asked for it, or a founder. Anyone else is told to write to hi@alphaa.app. |
| Another brand already asked for / holds that account | Refused (founders excepted), so an account is never handed to a second business. |
| Declined in Google Ads (REFUSED) | Request cleared, "was declined… send it again". |
| Withdrawn / removed (CANCELED, INACTIVE) | Request cleared, "no longer open". |
| The ID is a manager account | Google refuses the link (`ACCOUNTS_NOT_COMPATIBLE_FOR_LINKING`) or, if it links, I end the link and ask for the ad account's ID. |
| Too many managers / invites on the account | Told where to remove one. |
| Plan covers no more ad accounts | `checkAdAccount` → 402 with the usual message, before the request. |

## Support steps

- "I don't see the request": it's under Admin → Access and security → **Managers** tab (not
  Users). They must be an admin of that ad account. Check the ID they typed (the card shows it).
- "It says still waiting": they accepted on a different account, or didn't press Accept. Have
  them open the deep link while signed in to the right Google account.
- "Google Ads stopped working for a linked brand": the owner removed the manager in Google Ads,
  or the founder's sign-in expired. Check with
  `railway run --service alphaa -- sh -c 'DATABASE_URL=$DATABASE_BUILD_URL npx tsx scripts/probe-gads-manager.ts <clientId>'`
  (read-only; its invitation check uses `validateOnly`). If the link is gone, the owner uses
  Remove Alphaa's access, then links again.
- Find or re-check the manager account: `scripts/gads-find-manager.ts` (read-only).

## Tested

- `npx tsx scripts/test-gads-manager.ts`: builders, parsers, error copy (mocked fetch).
- Live, read-only, 2026-11-29: the founder's login reads manager 6640836362; a `validateOnly`
  invitation to a real ad account was accepted by Google (nothing sent); an unknown ID and a
  manager ID returned the errors mapped above.
- NOT tested live: a real invitation, acceptance, the ACTIVE pickup, and removal. The first real
  customer link (or Varun linking one of his own ad accounts) is the first end-to-end run.

---

# Meta (Facebook & Instagram): agency-style access (partner access)

Built 2026-11-29. The main "Connect your ads" path on Meta. UI: `MetaPartnerCard` inside
`src/components/workspace/AdsConnect.tsx` (Ads page) and on Tracking & Setup.


Code: `src/lib/metaads/partner-rules.ts` (pure: ids, request shapes, parsing, ownership checks),
`src/lib/metaads/partner.ts` (Graph calls), `src/app/api/workspace/meta-partner/route.ts`,
`src/components/workspace/MetaPartnerCard.tsx`. Tests: `npx tsx scripts/test-meta-partner.ts`.

### What Varun does once

Already done (2026-11-29, Meta Business Settings):

- **Our Business portfolio** is "GT", id `574311160209067` (it owns app `29091869270477242`;
  docs/meta-app-review.md). This is the value for `META_PARTNER_BUSINESS_ID`. Customers see the
  portfolio name **"GT"** when they add us as a partner; the card and the hand-off email read the
  name from Meta and say so ("Meta shows the partner as “GT”"), so nobody is confused. Renaming
  the portfolio in Meta changes what they show, no code change.
- **Admin system user** "alphaaads" (id `61597157335303`) exists in that portfolio with the Alphaa
  app (Manage app), the Alphaa.app ad account (Manage campaigns) and the Alphaa AI Agent Page
  (Ads, Insights, Leads). Admin matters: an admin system user can be assigned to client assets by API.

Still to do (Varun):

1. **Generate the token.** business.facebook.com → Settings → Users → System users → "alphaaads"
   → **Generate token** → app Alphaa (`29091869270477242`) → token expiry **Never** → tick exactly:
   - `ads_management`
   - `ads_read`
   - `business_management`
   - `pages_read_engagement`
   - `pages_manage_ads`
   - `leads_retrieval`
   - `pages_show_list`
   - `pages_manage_metadata` (if offered)
   - `instagram_basic` (if offered)
   A permission the app doesn't have yet is simply not in the list: generate with what is there.
   "Never" is recommended: a 60-day token would silently stop every partner connection when it
   runs out. Copy the token once; Meta doesn't show it again.
2. **Set two variables on Railway** (project alphaa → service `alphaa` → Variables), then let it redeploy:
   - `META_PARTNER_BUSINESS_ID` = `574311160209067`
   - `META_SYSTEM_USER_TOKEN` = the token from step 1 (paste it only there, never in chat, a doc or a commit)
   Until BOTH are set, customers see "Opening soon" on the card and founders see which one is
   missing (names only). The token is never printed, logged or sent to the browser.

### What a customer does (about 3 minutes)

1. Ads page (or Tracking & Setup) → **Connect your ads** → the sheet shows our Business ID with Copy.
2. In Meta Business Settings → Users → **Partners** (`https://business.facebook.com/settings/partners`)
   → Add → "Give a partner access to your assets" → paste the Business ID (Meta then shows the
   partner as **"GT"**, which is Alphaa's portfolio; the sheet says so) → share:
   - the ad account with **Manage campaigns**
   - the Facebook Page with **Ads** and **Leads**
   - the dataset (pixel) and the Instagram account, if they use them
   "Send these steps to my ads person" emails the same steps (replies go to the owner).
3. Back in Alphaa: paste the **ad account ID** → "Find it" → "I can see: <account name>" → pick the
   Page (and pixel) → **Check access**. Alphaa reads the account (name, currency, status) and the
   Page, assigns our system user to both if needed, and stores the connection on the brand as kind
   `partner`. Nothing is built and nothing spends.

"Connect with Facebook instead" (Facebook Login for Business, config "Alphaa connect v2") stays as
the second option whenever `META_LOGIN_CONFIG_ID` is set.

### How it works

- Shared assets appear on our business: `GET /{business-id}/client_ad_accounts`, `/client_pages`
  (ad-account pixels: `GET /act_{id}/adspixels`). Founders (admin / comped emails) may also pick an
  ad account our own business owns (`owned_ad_accounts`), for testing.
- Assigning our system user when a read is refused: `POST /act_{id}/assigned_users`
  (`user`, `tasks` MANAGE/ADVERTISE/ANALYZE) and `POST /{page-id}/assigned_users`
  (`user`, `tasks` ADVERTISE/ANALYZE, `business` = our id).
- Stored on the brand: the existing `meta_ads_account` row with `kind: "partner"`, `tokenEnc: ""`,
  the one ad account, its pixels, `picks`, and `partner {businessId, source, ownerBusiness, pages,
  igs}`. Ids only. `decToken(access)` (lib/metaads/store.ts) returns the system user token for a
  partner connection, so EVERY existing Meta ads call (plan, build paused, turn on/pause, tune-ups,
  insights, ROAS, fatigue, rules, promote a post, reports) runs unchanged. Lead forms and lead
  polling use a Page token read with the system user (`GET /{page-id}?fields=access_token`,
  10-minute memo, never stored).
- Unchanged: Growth plan gate, `checkAdAccount` (1 ad account + add-ons), Autopilot consent,
  monthly cap, everything built paused, the ad-change quota.

### Safety

- A brand can only take an ad account our system user really sees (client list), and only if no
  other Alphaa brand holds it (any connection kind). Same for the Page.
- The owner must type the ad account ID. Alphaa never shows a customer the list of other clients'
  accounts. Pages are offered only when Meta says they belong to the same business as the ad
  account; otherwise the owner types the Page ID, which gets the same checks.
- All checks run on the server on every step (`find` and again in `connect`).
- A later Facebook login for posting does not replace a partner connection.

### Disconnect

"Stop access" (card or ads chat): running campaigns are paused first, then Alphaa drops the client
ad account and Page from our business (`DELETE /{business-id}/ad_accounts adaccount_id=…`,
`DELETE /{business-id}/pages page_id=…`, best effort, never for an asset our own business owns),
clears the stored connection, and tells the owner how to remove the partner on their side
(Business Settings → Users → Partners → Remove). Only the owner can remove the partner relationship
itself.

### Verify on the first real account

Written from Meta's docs and tested with mocked requests only; nothing was run against a live
account. Check these on the first real customer (or our own second portfolio):

1. **Access level.** With Standard access to Ads Management, the app can manage ad accounts owned
   by or shared with our business. Confirm the app has Standard access (App Dashboard → App Review
   → Permissions and features → Ads Management Standard Access) and that a shared client account
   can be read and built in. If Meta answers `(#200)` / "development access", that is the gap.
2. `client_ad_accounts` / `client_pages` list the shared assets for the system user token, and the
   `business{id,name}` field is filled on both (it drives the Page suggestions).
3. The `assigned_users` calls succeed for an Admin system user on client assets.
4. `GET /{page-id}?fields=access_token` returns a Page token (needs the Page shared with Ads +
   Leads), a lead form can be created with it, and leads can be read (`leads_retrieval`; the Page's
   Leads Access Manager may need our business added if the customer customised it).
5. The two `DELETE` calls on disconnect really drop the asset from our business.
6. Instagram: the ad uses the Page's linked `instagram_business_account`. If Meta refuses it for a
   partner, the customer must also share the Instagram account under Partners.

### Support notes

- "I can’t see that ad account yet": not shared with the right Business ID, shared from a different
  portfolio, or still syncing (a minute). A personal ad account (not inside a Business portfolio)
  can't be shared with a partner: the owner first adds it to their portfolio (Accounts → Ad
  accounts → Add), or uses "Connect with Facebook instead".
- "Already connected to another Alphaa business": the ad account or Page sits on another brand.
  Disconnect it there first.
- "I’m not allowed to work in it yet": shared with view-only access. They edit the partner and turn
  on Manage campaigns (ad account) / Ads + Leads (Page).
- Rotating the token: generate a new one on the system user, replace `META_SYSTEM_USER_TOKEN`,
  redeploy. Every partner connection uses it immediately; nothing is stored per brand.
