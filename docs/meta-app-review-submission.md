# Meta App Review submission pack: Alphaa (App ID 29091869270477242)

Updated 2026-12-02 after the review findings (code + docs). Read "What changed on 2026-12-02" first.

Round 1 (decided 2026-11-19): **5 permissions, Page + Instagram posting only**: `pages_show_list`,
`pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`
(+ default `public_profile`). `ads_management`, `ads_read`, `business_management`,
`pages_manage_ads` and `leads_retrieval` move to round 2. Round 2 also adds Instagram data:
`instagram_manage_insights`, `read_insights` and the Instagram Public Content Access feature (see
"Round 2 additions").

History: prepared 2026-11-18, round 1 submitted 2026-11-19 (submission 29094602640203905). Reviewer
login: meta-review@alphaa.app (comped via COMP_ACCESS_EMAILS; password held by Varun, entered only
in "App verification details", rotated after review). Scripts and background:
`docs/meta-app-review.md`. Status: `docs/growth-platform-applications.md`.

## What changed on 2026-12-02 (review findings)

| Finding | Fix |
|---|---|
| The login asked for more than round 1 covers | Code: the fallback scope list is exactly the five (`ROUND1_SCOPES` in `src/lib/social/providers/meta.ts`), no `business_management`. **Owner: the Login configuration must also list exactly the five, see the next section.** |
| The callback read `/me/adaccounts` on every login | Code: ads access is saved only when the granted token really carries `ads_management` or `ads_read` (checked with `debug_token`). A posting-only login never touches ad accounts and its user token is not kept. |
| Disconnect didn't delete everything the privacy policy promises | Code: disconnecting the last Facebook/Instagram account also deletes the stored login token row, the follower snapshots, and calls `DELETE /{user}/permissions` (best effort). A partner connection is left alone. |
| No deauthorize / data deletion callbacks | Code: `POST /api/webhooks/meta/deauthorize` and `POST /api/webhooks/meta/data-deletion` (signed_request verified with the app secret; the second answers `{ url, confirmation_code }`). **Owner: enter both URLs in the app dashboard, see "Callbacks".** |
| Graph API version not listed (`v27.0`) / expiring (`v21.0`) | Code: one constant, `v24.0` (`src/lib/social/graph-version.ts`, listed until 2028-02-18; `META_GRAPH_VERSION` overrides). Ads, lead forms, the Conversions API and the Ad Library now use the Marketing version from the same file: `v26.0` (on both Meta's Graph versions page and the Marketing API changelog on 2026-12-02; `META_ADS_GRAPH_VERSION` overrides). Marketing `v24.0` has ended, so ads can't share the posting version. |
| Meta's own error text shown to owners | Code: owners read a sentence, the raw text goes to the server log. |
| Reviewer steps named screens that no longer exist | This file and `docs/meta-app-review.md`: steps rewritten for Social Studio. |

## Round 1 Login configuration: exactly the five permissions

Meta compares the login dialog in the recording with the permissions requested. The dialog shows
whatever the **Facebook Login for Business configuration** lists, not what the code asks for.

- `META_LOGIN_CONFIG_ID` pointed (2026-11-18) at "Alphaa connect v2" (id 1852075075984045), which
  lists **10** permissions including the ads ones and `business_management`, with ad accounts and
  pixels as assets. That is more than round 1 covers and is what the first videos show.
- **Owner to do:** developers.facebook.com → My Apps → Alphaa → Facebook Login for Business →
  Configurations → Create configuration "Alphaa connect round 1": access token = User access token
  (or System-user if Meta insists; then re-test), assets = **Pages and Instagram accounts only**,
  permissions = exactly `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
  `instagram_basic`, `instagram_content_publish`. Nothing else. Put its id in
  `META_LOGIN_CONFIG_ID` on Railway, then re-record (below).
- Alternative: remove `META_LOGIN_CONFIG_ID`; the code then sends `scope=` with exactly the five.
- Ads for customers do not depend on this login any more: the main path is partner access
  (`docs/ads-agency-access.md`). With a five-permission login no ad account is read or stored.
- Round 2 gets its own configuration (the five + the round 2 ones). Never edit the round 1
  configuration to add permissions while round 1 is in review.

## Callbacks (new 2026-12-02, owner enters them once)

App Dashboard → Alphaa → Facebook Login for Business → Settings:

| Field | Value |
|---|---|
| Deauthorize callback URL | `https://alphaa.app/api/webhooks/meta/deauthorize` |
| Data deletion request URL (choose "Data deletion callback URL", not "instructions URL") | `https://alphaa.app/api/webhooks/meta/data-deletion` |

What they do (`src/lib/social/meta-callbacks.ts`, `meta-disconnect.ts`, test
`npx tsx scripts/test-meta-callbacks.ts`):
- Both verify `signed_request` (HMAC-SHA256 with the app secret, constant-time compare) and answer
  401 on a bad signature.
- Deauthorize: every Facebook Page / Instagram connection that Meta user made is removed, in every
  business, with its tokens and follower snapshots; a business left with no Meta account also loses
  its stored login token row (never a partner connection).
- Data deletion: the same, plus the post statistics read from Meta for those accounts. Answers
  `{ "url": "https://alphaa.app/api/webhooks/meta/data-deletion?code=…", "confirmation_code": "…" }`;
  the url is a public status page (no personal data, the code is signed).
- Accounts are matched on the app-scoped user id stored at connect (`extra.metaUserId`, stored from
  2026-12-02; reconnecting stamps older rows). Rows from before that are matched by asking Meta
  whose token each one is.
- **Verify on the first real event** (not testable without Meta): with a system-user token login,
  check that the `user_id` Meta sends equals the id `/me` returned at connect. Test: connect the
  test business, then remove Alphaa in Facebook → Settings → Business Integrations and check the
  server log line `[webhooks/meta] deauthorize: removed N connection(s)` with N > 0.

## Recording rules (from the 2026-12-02 review findings)

- **One recording per permission.** Five permissions = five files. The same take may be cut into
  several files, but each file must show its own permission from login to result.
- 1080p (1920x1080), English UI, cursor visible, no audio needed: **captions on screen, not a
  voice-over**, saying which permission is in use at each step.
- Each file shows, in order: (1) signing in to Alphaa as the reviewer would, (2) the click that
  opens Facebook's dialog, (3) **the full Facebook login dialog**, every screen, with the permission
  list readable for 5 seconds, (4) the permission **in use** inside Alphaa, (5) the result on
  Facebook or Instagram where there is one.
- Our own test business only (Page "Alphaa AI Agent", Instagram @alphaa.ai.agent). No customer
  data, no other tabs, no desktop.
- The dialog must list exactly the five. If an ad account, a pixel or any other permission shows,
  stop and fix the Login configuration first.

## Reviewer steps (paste into "App verification details", current UI)

> 1. Go to https://alphaa.app/login and sign in with the test login in this box.
> 2. In the left sidebar choose "Social Studio".
> 3. Press "Connect an account" (it reads "Manage accounts" when an account is already connected).
>    A panel opens on the right. Press "Connect Facebook & Instagram".
> 4. Facebook's dialog opens. Choose the Page and the Instagram account, continue, and confirm.
> 5. You are back on Social Studio. The connected Page and Instagram account show as chips at the
>    top of the page (pages_show_list, pages_read_engagement, instagram_basic).
> 6. Press "Manage accounts". In the panel, under "Ready for your OK, and what’s going out next",
>    press "Post now" on a post. It answers "Posted." (pages_manage_posts,
>    instagram_content_publish).
> 7. Under "Recently posted" press "See it on Facebook" to open the published post. The same post
>    is first on the Instagram profile.
> 8. To remove access: "Manage accounts" → "Disconnect <account name>".
> If no post is waiting, type "run my marketing for this week" in the panel and wait about two
> minutes. Nothing is published without pressing a button.

## Shot lists, one recording per permission (current UI)

Labels are the real ones (`src/components/workspace/SocialView.tsx`,
`src/lib/agent/social-narration.ts`). Every file starts with the same opening (O) and then its own
part. Before recording: the test business is on Pro, one social post draft with an image is waiting,
and Facebook & Instagram are NOT connected (disconnect first so the full dialog shows).

**O. Opening, in every file (about 45 s)**
1. https://alphaa.app/login → sign in. Caption: "Signing in to Alphaa as the business owner."
2. Sidebar → "Social Studio". Press "Connect an account". The panel opens: "Connect your social
   accounts and I’ll post for you." Press "Connect Facebook & Instagram".
3. Facebook's dialog, every screen: continue as the test user, choose the Page "Alphaa AI Agent",
   choose Instagram @alphaa.ai.agent, then the review screen. Hold 5 s. Caption names the
   permission this file is about and where it appears in the list. Confirm.
4. Back on Social Studio. The payoff card says the account is connected and the account chips show
   at the top.

| File | After O, show | Caption |
|---|---|---|
| `1-pages_show_list.mp4` | The account chips at the top of Social Studio, then "Manage accounts" → the list "Your social accounts." with the Page name, "Facebook", "Connected". | "pages_show_list: Alphaa lists the Pages the owner shared, so they see where posts go." |
| `2-pages_read_engagement.mp4` | Same list: Page name and picture read from the Page. Then "Post now" on a post → "Posted." → "See it on Facebook". Then Social Studio → "Posted": open the post, its likes and comments line. | "pages_read_engagement: Alphaa reads the Page's name, picture and the likes and comments on posts it published." |
| `3-pages_manage_posts.mp4` | "Manage accounts" → the waiting post with its image → "Post now" → "Posted." → "See it on Facebook" → the live post on the Page, same text and image. | "pages_manage_posts: the post is published to the Page only after the owner presses Post now." |
| `4-instagram_basic.mp4` | Account chips: "@alphaa.ai.agent". "Manage accounts" → the row "@alphaa.ai.agent · Instagram · Connected" (username and picture). | "instagram_basic: Alphaa reads the Instagram professional account linked to the Page." |
| `5-instagram_content_publish.mp4` | "Post now" on a post → "Posted." → open instagram.com/alphaa.ai.agent: the post is first in the grid; open it to show the caption. | "instagram_content_publish: the approved image and caption are published to Instagram." |

Close every file with: "Manage accounts" → "Disconnect Alphaa AI Agent" → "Disconnected. I won’t
post there any more." Caption: "The owner can remove access at any time. Tokens are deleted at once."

The alternative approve path (also fine on camera): Social Studio → "Ready for your OK" → "Approve"
→ the card moves to "Going out soon" and posts about five minutes later.

### Old videos (2026-11-19): do not reuse as they are

`recordings/meta-review/a-…`, `b-…`, `c-…` are 1080p with captions, but each covers several
permissions, the dialog in them lists the ad account and the ads permissions ("Alphaa connect v2"),
they start with the dialog already open, and they show "Social accounts & posts" (a screen that no
longer exists). Re-record with the five-permission configuration and the shot lists above.

## OPEN QUESTION: Instagram publishing when the Page role comes only through a Business portfolio

Meta's Instagram content publishing docs say that when the app user's role on the Page was granted
**only through a Business portfolio** (Business Manager), not directly on the Page, the token also
needs `ads_management` **and** `ads_read`. Round 1 asks for neither. If true for our customers,
`POST /{ig-user-id}/media` fails with a permission error for exactly the owners who manage their
Page through a portfolio (most agencies, many small businesses).

**Test to run before relying on round 1 for Instagram** (owner + one tester, about 15 minutes):
1. Create (or use) a Facebook user who has NO direct role on a test Page; give them access to that
   Page only through a Business portfolio (Business Settings → Accounts → Pages → Add people, full
   control). The Page has a linked Instagram professional account.
2. Add that user as a Tester on the Meta app. Use the five-permission login.
3. In Alphaa: Social Studio → "Connect an account" → "Connect Facebook & Instagram" as that user.
   Check both accounts show.
4. "Manage accounts" → "Post now" on a post with an image.
5. Result A: "Posted." on Facebook and Instagram → no extra permission needed; note it here.
   Result B: Facebook posts and Instagram answers with the "didn’t let me do that" sentence; the
   server log line `[social/api] Facebook POST /v24.0/:id/media 4xx: …(#10)…` or `(#200)` confirms.
   Then Instagram publishing for portfolio-only roles needs `ads_management` + `ads_read` in round
   2, and until then the app should tell those owners to add themselves to the Page directly
   (Page → Settings → Page access).
Record which result happened, the date and the tester, in this section.

## Legal entity: ONE name everywhere (owner must confirm)

Two names were in use: **"18355355 Canada Inc."** (this file's Data Handling draft, and what the
2026-11-19 submission listed as the responsible entity) and **"9629033 Canada INC"** (the published
privacy policy, the LinkedIn applications, `docs/growth-platform-applications.md`). Meta compares
the entity in Data Handling with the privacy policy and Business Verification.

This file now uses **9629033 Canada INC** throughout, because that is what alphaa.app/privacy
publishes today. **OWNER MUST CONFIRM which corporation operates Alphaa.** If it is 18355355 Canada
Inc., change the privacy policy (sections 11 and the contact block), Terms, and the LinkedIn
applications to that name before resubmitting, and change it back here. Also confirm the verified
business on the Meta app (portfolio "GT", 574311160209067) is, or is owned by, that same
corporation; if "GT" is a different legal entity, say so in the Data Handling answer.

## Per permission

Paste text is tightened from `docs/meta-app-review.md`. Every permission's video also needs the
reviewer test login in "App verification details" (Varun enters the password; never paste it here).
Round 1 = the five marked (round 1). Everything else is round 2 and must NOT be in the round 1
request or its Login configuration.

### pages_show_list (round 1)
**Video:** `1-pages_show_list.mp4`
**Paste:**
> Alphaa is a marketing assistant for small local businesses. After the owner connects through
> Facebook Login for Business, Alphaa lists the Facebook Pages they chose to share (video: Social
> Studio shows the Page at the top, and "Manage accounts" lists "Alphaa AI Agent, Facebook,
> Connected"), so they can see which Page Alphaa posts to.

### business_management (round 2, not requested in round 1 and not in the round 1 login)
**Video:** the ads video once recorded
**Paste:**
> The owner connects through Facebook Login for Business and picks the business portfolio and
> the assets Alphaa may use (video: portfolio GT, Page, Instagram account, ad account). Alphaa
> uses business_management only to read the ad accounts and pixels the owner shared from that
> portfolio (GET /me/adaccounts, /act_{id}/adspixels) so the owner can choose which to use for
> their campaigns. Alphaa never changes business settings, users or roles.

### pages_manage_posts (round 1)
**Video:** `3-pages_manage_posts.mp4`
**Paste:**
> Alphaa writes social posts for the business in the owner's voice with an image in their brand
> colours. A post is published to the owner's Facebook Page only after the owner approves it in
> Alphaa (video: the owner presses "Post now") or after the owner turned on Autopilot for social
> posts and accepted its declaration. The video ends on the published post on the Page.

### pages_read_engagement (round 1)
**Video:** `2-pages_read_engagement.mp4`
**Paste:**
> Alphaa reads the Pages the owner connected (name, picture, Page access token and the linked
> Instagram account) to show them in Social Studio (video: "Alphaa AI Agent, Facebook, Connected")
> and to publish the posts the owner approved to that Page. For posts Alphaa published it reads the
> number of reactions, comments and shares, and the Page's follower count once a day, to show the
> owner how each post did.

(Round 2 will add to this text: "run approved ads from that Page" and the lead forms.)

### instagram_basic (round 1)
**Video:** `4-instagram_basic.mp4`
**Paste:**
> Alphaa reads the Instagram professional account linked to the owner's Page (id, username,
> profile picture) to show it in Social Studio (video: "@alphaa.ai.agent, Instagram, Connected")
> and to publish approved posts to it. For posts Alphaa published it reads the like and comment
> counts, and the account's follower count once a day, to show the owner how each post did.

### instagram_content_publish (round 1)
**Video:** `5-instagram_content_publish.mp4`
**Paste:**
> Alphaa publishes the posts the owner approved (an image with a caption) to their Instagram
> professional account, at the scheduled time or when the owner presses "Post now" (video). The
> video ends on the post on the Instagram profile.

See "OPEN QUESTION" above: portfolio-only Page roles may need the ads permissions for this call.

### ads_management (round 2)
**Video:** ads, pending new take
**Paste:**
> When the owner connects their ad account, Alphaa proposes one Facebook and Instagram campaign
> written from the business's own website and shows it for approval. Only after the owner
> approves the plan and daily budget does Alphaa create the campaign, ad set, images, creatives
> and ads in the owner's ad account, all paused; ads turn on only when the owner taps "Turn it
> on". Weekly, Alphaa proposes (or, if the owner allowed it, applies) small changes inside the
> owner's monthly cap: pausing an ad that spent without results and moving budget between the
> owner's campaigns. Every change is logged and shown to the owner. Alphaa never exceeds the
> owner's budget and never pays for or marks up ad spend.

### ads_read (round 2)
**Video:** ads, pending new take
**Paste:**
> Alphaa reads spend, impressions, clicks and leads for the campaigns it created in the owner's
> ad account to show the last 7 and 30 days of results and cost per lead in the dashboard, and to
> decide the weekly changes described for ads_management. It reads only campaigns Alphaa built
> for that owner.

### pages_manage_ads (round 2)
**Video:** ads, pending new take
**Paste:**
> Facebook and Instagram ads run from the owner's Page. After the owner approves a campaign in
> Alphaa, Alphaa uses pages_manage_ads to create the lead form (Instant Form) on that Page and
> ads whose identity is that Page.

### leads_retrieval (round 2)
**Video:** ads, pending new take
**Paste:**
> For lead campaigns Alphaa creates an Instant Form on the owner's Page and reads new leads from
> it every hour, so the owner sees them in the Alphaa dashboard and can call or email them
> quickly. Alphaa stores only the name, email and phone number the form collected, encrypted,
> uses them only to show them to the owner and count results, never adds them to Alphaa's own
> marketing, and deletes them on request.

### Notes for the reviewer (paste)
> Every action is started by the business owner inside Alphaa. Alphaa drafts posts and
> campaigns; nothing is published and no budget is spent until the owner approves it. The videos
> use our own test business (Page "Alphaa AI Agent", Instagram @alphaa.ai.agent), never a
> customer's. The owner can disconnect at any time in Social Studio → Manage accounts; Alphaa then
> deletes the tokens at once and asks Facebook to revoke its access.

## Round 2 additions: Instagram data (added 2026-11-28, Varun; BUILT 2026-11-28)

Goal: Instagram and Facebook data from Meta's own API: the owner's own post stats (reach, saves,
shares, views) and follower growth in Social Studio, the calendar and the Briefing; competitors'
Instagram (Business Discovery) and niche hashtags (hashtag search) in Research. Requirements checked
against Meta's docs on 2026-11-28. Graph version in code: `v24.0` (`src/lib/social/graph-version.ts`;
"v27.0" was never a listed version, corrected 2026-12-02).

### Final round 2 permission list

| Ask | Type | What Alphaa uses it for (in the app) |
|---|---|---|
| `ads_management`, `ads_read`, `business_management`, `pages_manage_ads`, `leads_retrieval` | permissions | the ads flow (script B in `docs/meta-app-review.md`); `ads_read` is also required by Business Discovery and IG media insights because our Page role comes through Business Manager |
| `instagram_manage_insights` | permission (new) | own IG post insights (reach, views, saves, shares) in Social Studio / calendar / Briefing, and Business Discovery of competitors' IG accounts in Research → Competitors |
| `read_insights` | permission (new) | Facebook Page post views, reach and clicks in Social Studio / calendar / Briefing |
| Instagram Public Content Access | feature (new) | hashtag search (`ig_hashtag_search` + `top_media`) for "What's working nearby"; max 30 unique hashtags per IG account per 7 days (counted in code) |
| `instagram_basic`, `pages_read_engagement`, `pages_show_list` | round 1 | required by all of the above; likes/comments counts and follower counts already work with these |

Not possible this way: other businesses' Facebook Page posts (Page Public Content Access, rarely
granted), personal Instagram accounts (Business Discovery covers Business/Creator only), Meta ads of
competitors outside politics in the US/CA.

### What the app does (code, so the paste text matches)
- `src/lib/social/meta-stats.ts`: per published post, IG `GET /{media-id}?fields=like_count,comments_count,...`
  (round 1) and, with `instagram_manage_insights`, `GET /{media-id}/insights?metric=reach,views,likes,comments,shares,saved,total_interactions`;
  FB `GET /{post-id}?fields=shares,reactions.summary,comments.summary` (round 1) and, with `read_insights`,
  `/{post-id}/insights?metric=post_media_view,post_total_media_view_unique,post_clicks`. No deprecated
  metric (impressions, plays, video_views, post_impressions*) is requested. Saved on `PostResult.stats`;
  refreshed daily (`/api/cron/social-stats` 04:00 UTC) and in the background when Social Studio opens.
  Followers: one `followers_count` snapshot per account per day (MockActivity `social_audience`).
- Granted permissions: `debug_token` on the brand's business token (cached 6h). Missing ones show
  "Reconnect to allow Instagram stats" in Social Studio (only with `META_INSIGHTS_IN_LOGIN=1`; before
  that: "Reach and saves are coming").
- `src/lib/social/meta-insights.ts` + `lib/niche-posts.ts`: Business Discovery of up to 2 competitors'
  IG usernames (from the Instagram link on their homepage) → stored as `rivalsIg` (followers, last 12
  posts' link + like/comment/view counts); hashtag top posts (only with `META_HASHTAG_SEARCH=1`).
  Captions and images of other accounts are never requested or stored.
- Best time to post (calendar): Instagram/Facebook posts with stats count as "Your data" once there
  are 6+ posts with numbers.

### Paste text (matched to the UI)

**instagram_manage_insights**
> Alphaa publishes Instagram posts the business owner approved. In Social Studio, each published post
> shows the numbers Instagram reports for it (video: "1,204 reached · 18 likes · 3 comments · 2 shares
> · 4 saves"), the account's follower count and growth is shown above the posts, and the Briefing shows
> "People reached · 30 days". The calendar uses these numbers to suggest the owner's best times to post
> ("Your data"). In Research → Competitors, Alphaa looks up the public Instagram Business accounts of the
> competitors the owner tracks (video: "Instagram @rival, 2,140 followers, last 12 posts: … likes, …
> comments", each post linked) so the owner can make their own original version of what works. Alphaa
> stores counts and post links only, never other accounts' captions or images.

**read_insights**
> For posts Alphaa published to the owner's Facebook Page, Social Studio shows the views, people reached
> and clicks Facebook reports for each post (video: "Facebook · 840 reached · 1,120 views · 12 reactions
> · 2 comments"), and the calendar uses them to suggest the owner's best times to post. Alphaa reads
> insights only for the Page the owner connected and only for posts it published.

**Instagram Public Content Access**
> In Research → "What's working nearby", Alphaa looks up a few hashtags for the owner's industry and
> city (video: "Instagram · #dentistottawa") and shows the top public posts' like and comment counts
> with a link to each post, so the owner sees which formats get engagement. "Make my version" writes an
> original post for the owner to approve. Alphaa stays under 30 hashtags per week per connected account,
> stores counts and links only, and never reposts other people's content.

### Recording script (round 2, Instagram data video; the ads take is script B in docs/meta-app-review.md)
Our own test business only: Page "Alphaa AI Agent", Instagram @alphaa.ai.agent, ad account
"Alphaa.app", signed in as the alphaa.app brand. Public Business accounts only for competitors.
Before recording: at least 6 posts published to @alphaa.ai.agent and the Page through Alphaa (for
"Your data" in the calendar), Social Studio opened the day before (follower growth needs 2 days of
snapshots), one competitor in Research whose homepage links an Instagram Business account, and
"Look now" run in "What's working nearby" after the reconnect.

Round 2 follows the same recording rules as round 1 (one file per permission, 1080p, captions, the
full dialog, the permission in use). The scenes below are the "in use" parts; cut one file per
permission, each starting with the connect scene.

1. **Connect (0:00-0:45).** Sign in → sidebar "Social Studio" → "Manage accounts" → "Reconnect
   Facebook & Instagram" (or the "Reconnect" button on the "allow Instagram stats" line). Facebook
   Login for Business with the ROUND 2 configuration: Page "Alphaa AI Agent", Instagram
   @alphaa.ai.agent. Hold the permissions screen 5 s so `instagram_manage_insights` and
   `read_insights` are readable. Confirm. Back on Social Studio: both account chips show.
2. **Social Studio, own Instagram stats (0:40-1:20).** Sidebar → Social Studio. Show the
   "Instagram followers · @alphaa.ai.agent" card (count, "+N since …", the line). Scroll to "Posted":
   a post with "1,… reached · … likes · … saves". Open it: "Numbers from the platform" → Instagram and
   Facebook lines. Cut to the same post's insights on Instagram so the numbers match.
3. **Facebook Page stats (1:20-1:40).** Same drawer: the Facebook line (reached, views, reactions,
   comments). Caption: "read_insights".
4. **Briefing + calendar (1:40-2:10).** Briefing tile "People reached · 30 days". Sidebar → Calendar:
   a published post chip with its numbers; open a draft's time picker: "Best times · Your data" with
   "Your data: from N of your Instagram posts, …".
5. **Competitors (2:10-2:45).** Research → Competitors: the card with "Instagram @rival, N followers,
   last 12 posts: … likes, … comments" and "Their Instagram ↗". Open the card: "Instagram post" rows
   with counts, each linked; click one to show it is the public post. "Make my version" (if shown).
6. **Hashtags (2:45-3:15).** Research → "What's working nearby": an Instagram card "Instagram ·
   #<tag>" with likes/comments and Source ↗; X-Ray; "Make my version" → the original draft. Caption:
   "Instagram Public Content Access: hashtag top posts, counts + links only".
7. **End (3:15).** Caption: "Alphaa stores counts and links only. Nothing is posted without the owner's
   approval."

### Varun's to-do (in this order)
1. **Make a ROUND 2 Login configuration** (only Varun's Meta account can), and only after round 1
   is approved: developers.facebook.com → My Apps → Alphaa (29091869270477242) → Facebook Login for
   Business → Configurations → Create "Alphaa connect round 2": the five round 1 permissions +
   `instagram_manage_insights` + `read_insights` (+ the ads ones only if the ads permissions are in
   the same submission). Never add permissions to the round 1 configuration while it is in review.
   Replace `META_LOGIN_CONFIG_ID` on Railway with the new id when round 2 is submitted.
2. **App Review → Permissions and features**: request Advanced access for `instagram_manage_insights`,
   `read_insights` and the "Instagram Public Content Access" feature (in the round 2 submission with
   the ads permissions).
3. **Railway (service alphaa)**: set `META_INSIGHTS_IN_LOGIN=1` (turns on the "Reconnect to allow
   Instagram stats" button) and `META_HASHTAG_SEARCH=1` (hashtag search; as an app admin it should work
   on our own account in development mode).
4. **Reconnect** in Alphaa (Social Studio → "Manage accounts" → "Reconnect Facebook & Instagram"), tick everything.
   Next day: check Social Studio shows "reached" and "saves" on our posts and Research shows the
   competitor's Instagram line. If not, the server log `[meta-stats]` / `[meta-insights]` lines say
   which call Meta refused.
5. **Record** the script above (and the ads take), edit like round 1 (1920x1080, captions bar,
   feeds blurred), and upload **one video per permission** (three files here), each with the full
   login dialog first.
6. **Paste** the text above per permission, add the reviewer test login, **submit**.

Live-verified on 2026-11-28: nothing yet (no token had the new permissions). Parsers are tested
against doc-shaped answers (`scripts/test-meta-insights.ts`, `scripts/fixtures/meta-insights/`).

## Data Handling questionnaire (draft answers)

Checked against the code on 2026-11-18 (`src/lib/social/`, `src/lib/metaads/`,
`src/lib/agent/`, `src/app/api/agent/chat/route.ts`) and https://alphaa.app/privacy (section 6a,
anchor `#meta-data-deletion`, and sections 4, 8, 11).

**Who is responsible for the Platform Data?**
9629033 Canada INC (operating as Alphaa), 1000 Innovation Drive, Suite 500, Kanata, ON
K2K 3E7, Canada (name and address as on the privacy page). **OWNER MUST CONFIRM** (see "Legal
entity" above): the 2026-11-19 submission said 18355355 Canada Inc.; the answer here, the privacy
policy and Business Verification must all carry the same corporation. The app is under the GT
business portfolio (574311160209067): confirm how GT relates to that corporation.

**Do you have data processors or service providers with access to Platform Data?** Yes:

| Processor | What Meta-derived data it sees | Basis in code |
|---|---|---|
| Railway (hosting + Postgres, United States) | All stored Platform Data: Page/Instagram/ad account IDs, names, handles, profile picture URLs; encrypted tokens (AES-256-GCM); posts and ads Alphaa created and their results; encrypted lead name/email/phone | everything runs and is stored there |
| Anthropic (Claude) | No Graph API responses, tokens or leads are put in prompts. The post and ad writers use the business profile, website facts, insights and public niche data (`lib/agent/week.ts`, `lib/metaads/plan.ts`). The dashboard chat (`api/agent/chat`) sends up to 2,500 characters of Alphaa's own activity ledger, which can include lines such as "Posted to Facebook, Instagram" and ad-change summaries (Page names, campaign changes). | grep 2026-11-18 |
| OpenAI | Only when the owner opts into "AI-made picture" images (`lib/post-images.ts`): a scene prompt from the post topic. No Platform Data. | |
| Resend (email) | The weekly briefing email to the owner can include the same ledger lines (published social posts, ad changes). Leads are not emailed (shown only in the dashboard). | `lib/agent/briefing.ts` ledger types include `social_published`, `ads_change` |

VARUN TO CONFIRM: whether to list Anthropic and Resend as processors of Platform Data given the
ledger lines above (safer answer: yes, list them). Clerk and Stripe see no Platform Data.

**Do you share Platform Data with third parties (other than processors)?** No. Not sold, not
shared, not used for Alphaa's own marketing or to train models (privacy 6a: "we do not sell or
share this data"). Lead data: Alphaa is the owner's processor.

**Data retention and deletion** (privacy 6a and 8):
- Kept while the account is active and the connection exists.
- Disconnect (Social Studio → "Manage accounts" → "Disconnect <account>") deletes the stored token,
  the connection and that account's follower snapshots immediately; disconnecting the last
  Facebook/Instagram account also deletes the stored login token and asks Meta to revoke the app's
  permissions (`DELETE /{user}/permissions`).
- Owner can also remove Alphaa in Facebook Settings → Business Integrations: Meta calls the
  deauthorize callback and the same deletion runs.
- Data deletion request through Facebook: the data deletion callback deletes the connections,
  tokens, follower snapshots and post statistics, and returns a confirmation code + status page.
- Full deletion of data received from Facebook/Instagram: email privacy@alphaa.app from the
  account email; deleted within 30 days and confirmed by email.
- Account deletion: personal information deleted or anonymised within 30 days.
- Leads: deleted on request or when the account closes.
- Posts already published stay on the owner's accounts until the owner removes them.
- Data deletion: callback URL `https://alphaa.app/api/webhooks/meta/data-deletion` (built
  2026-12-02; replaces the instructions URL https://alphaa.app/privacy#meta-data-deletion, which
  stays as the human-readable page). Deauthorize callback:
  `https://alphaa.app/api/webhooks/meta/deauthorize`. OWNER: enter both in the app dashboard.

**How is Platform Data protected?** Tokens encrypted with AES-256-GCM before saving, decrypted
only server-side when Alphaa acts, never sent to the browser; lead contact details encrypted;
HTTPS only; access limited to the founders. VARUN TO CONFIRM any formal controls Meta asks
about (staff access policy, incident response, audits): the code shows encryption only.

**Requests from public authorities / national security requests in the past 12 months?** None.
Policy for future requests: VARUN TO CONFIRM (suggested: review legality, challenge overbroad
requests, disclose the minimum, notify the user where lawful).

## Things to fix or check before submitting

- Privacy 6a says social and ad accounts are "On the Growth plan", but social posting is sold on
  Pro and up (CLAUDE.md). VARUN TO CONFIRM and fix the wording.
- Privacy 6a "Deleting your data" names "Social accounts & posts", a screen that no longer exists.
  Current path: Social Studio → "Manage accounts" → "Disconnect <account>". It also still lists
  TikTok (not offered since 2026-11-28) and says nothing about post statistics, daily follower
  counts or competitor Instagram counts (Business Discovery). Proposed paragraphs were handed to
  the owner on 2026-12-02 (the privacy page is the owner's wording).
- `src/lib/metaads/graph.ts` (`GRAPH_VERSION = "v27.0"`), `src/lib/tracking-events.ts` and
  `src/lib/niche-posts.ts` (`v21.0`, ends 2027-01-21) still hard-code other Graph versions.
- Privacy 6a lists "reading the comments ... replying to comments", which are round-2 features
  not built and not requested in round 1. Fine to keep, or soften to "when available".
- Privacy page uses both hi@alphaa.app and privacy@alphaa.app for privacy requests; pick one.
- Video a shows the dialog's "Dataset" set to Alphaa.app before it was cleared; harmless but
  visible.
