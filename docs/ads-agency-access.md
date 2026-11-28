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
