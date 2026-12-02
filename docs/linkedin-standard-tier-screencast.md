# LinkedIn Community Management API: Standard tier screencast

Updated 2026-12-02 for the current UI (Social Studio) and the review findings.

LinkedIn moves an app from Development to Standard after reviewing a screen recording that shows
every permission in use, end to end, in the real product. Record this once the Development tier
is approved and a company Page is connected.

## Read first: a rejected app can't be re-reviewed

LinkedIn does not re-review a Community Management API application it has rejected, and does not
take appeals on the same app. If the app that applied (for us: "Alphaa Pages", client id
86i9jxzk9ilc4n) was rejected, the only way forward is:

1. **A new developer app** with the Community Management API as its ONLY product.
2. Created and applied for with a **business email on the company's own domain** (an @alphaa.app
   address, not Gmail), for the legal entity on the application (9629033 Canada INC, to be
   confirmed by the owner: see `docs/meta-app-review-submission.md` "Legal entity").
3. **Page verification by a super admin** of the LinkedIn company Page the app is associated with
   (the verification link LinkedIn gives in the app's Settings; a content admin can't do it).
4. Then put the new client id and secret in `LINKEDIN_PAGES_CLIENT_ID` /
   `LINKEDIN_PAGES_CLIENT_SECRET` on Railway and add the redirect URL
   `https://alphaa.app/api/social/callback/linkedin_pages` on the new app.

Don't resubmit the rejected app with new wording. OWNER TO CONFIRM the current state of "Alphaa
Pages" (approved for Development, pending, or rejected) before recording anything.

## Before recording
- A test business on alphaa.app on Pro or Growth, signed in.
- Admin access to a LinkedIn company Page you can post to (the Alphaa Page). Never a client's Page.
- One company Page post already published from Alphaa at least a day old, so stats show real numbers.
- LinkedIn company Page NOT connected yet in that test business (so the full consent screen shows).
- 1920x1080, one browser window, no other tabs, no notifications, no other people's data.
- 3 to 5 minutes, one take, on-screen captions in English (no voice-over needed).

## Test credentials (give these to LinkedIn with the video)

> Test account for reviewers: https://alphaa.app/login, email `linkedin-review@alphaa.app`,
> password sent in the application's private field. The account is a test business on the Pro
> plan. Steps: sign in → left sidebar "Social Studio" → "Connect an account" → "Connect LinkedIn
> company page".

OWNER: create that login (a comped test account; add the address to `NO_EMAIL_ADDRESSES` on Railway
so it gets transactional email only), enter the password only in LinkedIn's form, and rotate it
after the review.

## Statement to show on screen and paste into the application

> Alphaa does not read, store or display member comments, and shows no personal data of commenters
> or of any other LinkedIn member. For each company Page post it published, Alphaa reads only
> aggregate counts for that post (views, likes, comments, reposts, clicks) from the Page's own
> share statistics. It never reads who liked or commented, never reads comment text, and never
> messages or contacts members.

(True in code: `src/lib/social/stats.ts` calls `organizationalEntityShareStatistics` only. No
socialActions, comments or reactions endpoint is called anywhere.)

## Shot list (one take)

Labels are the real ones (`src/components/workspace/SocialView.tsx`,
`src/lib/agent/social-narration.ts`).

1. **Intro (15 s).** alphaa.app homepage. Caption: "Alphaa is a marketing agent for small
   businesses. Owners connect their LinkedIn company Page so Alphaa can publish the posts they
   approve and show how each post did."
2. **Sign in and open Social Studio (15 s).** Sign in with the test credentials. Left sidebar →
   "Social Studio". Press "Connect an account" (it reads "Manage accounts" if something is already
   connected). The panel opens on the right; show the "Connect LinkedIn company page" button.
3. **OAuth consent (30 s).** Press it. LinkedIn's consent screen lists the three scopes; hold it
   5 s. Captions:
   - `rw_organization_admin`: find which Pages this person administers, and read each Page's name.
   - `w_organization_social`: publish the posts the owner approved, as the Page.
   - `r_organization_social`: read each published post's counts to report results.
   Press Allow. Back on Social Studio a card says the account is connected and the Page shows as a
   chip at the top; "Manage accounts" lists it under "Your social accounts." as "LinkedIn ·
   Connected".
4. **Draft and approval (45 s).** In the panel, under "Ready for your OK, and what’s going out
   next", show a waiting post with its image and its buttons "Approve", "Post now", "Delete".
   Caption: "Nothing is posted until the owner presses a button." (No draft waiting: type "run my
   marketing for this week" and wait about two minutes, off camera.)
5. **Publish (30 s).** Press "Post now". It answers "Posted." Under "Recently posted" press "See it
   on LinkedIn": the post is live on the company Page, author = the Page.
6. **Stats (30 s).** Back on Social Studio → "Posted": the older post shows its views, likes and
   comments counts. Open the same post on LinkedIn (admin view) to show the numbers match. Show
   the statement above as a full-screen caption for 5 s: counts only, no member comments, no
   commenter personal data.
7. **Control and disconnect (20 s).** "Manage accounts" → "Disconnect <Page name>" →
   "Disconnected. I won’t post there any more." Caption: "Tokens are encrypted, used only for this
   Page, and deleted on disconnect." Show alphaa.app/privacy.
8. **Close (10 s).** Caption: "Alphaa only posts what the owner approves, only to Pages they
   administer, and only reads aggregate counts for those posts."

## What not to show
- API keys, Railway, or the LinkedIn developer portal's secrets.
- Other businesses' data or real customer names.
- Comment threads, reactions lists or messaging (those scopes aren't requested and the app has no
  such screen).
- The "Connect LinkedIn profile" flow: it belongs to the other app (see below) and confuses the
  review of this one.

## Wording to keep straight: personal profiles

Do NOT say "Alphaa never posts to personal profiles". Alphaa does post to the owner's own LinkedIn
profile when they connect it, through the separate app "Alphaa" (Share on LinkedIn + Sign In with
LinkedIn, `w_member_social`). The accurate sentence for THIS app's review:

> Through this app (Community Management API) Alphaa posts only to company Pages the member
> administers. It never posts to a member's personal profile with these permissions, never sends
> messages or connection requests, and never reads member data.

## Submit
Developer portal → the Pages app → Products → Community Management API → request Standard tier.
Upload the video (or an unlisted link), the test credentials line and the statement above, and use
the same use case wording as the Development form: Platform, Page management + Page analytics.

## Code facts the reviewer may ask about
- API version header: `LinkedIn-Version: 202611` (default in `src/lib/social/providers/linkedin.ts`
  since 2026-12-02; the old default "202509" was sunset. `LINKEDIN_VERSION` overrides).
- Company Pages connect ONLY through the second app: provider `linkedin_pages`, env
  `LINKEDIN_PAGES_CLIENT_ID` / `LINKEDIN_PAGES_CLIENT_SECRET`. **`LINKEDIN_ORG_SCOPES` must stay
  unset**: it is the retired single-app path (it would add the Page scopes to the "Alphaa" app,
  which LinkedIn does not allow next to other products).
- Stored per Page: the organization URN, name, vanity name, an encrypted access token (60 days, no
  refresh token) and its expiry; per published post: its URN, link and the aggregate counts.
