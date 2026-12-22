# Google OAuth verification (branding and scopes)

Status 2026-12-22: in review; a reply was reportedly sent 12-22 (unverified). Do not open a new request.
The legal entity is 9629033 Canada INC. The submission is recorded as naming 18355355 Canada INC; if Google asks, say 9629033 and that it matches the privacy page.
Console: Google Cloud project `alphaa-497512` (project id cannot change), login the owner login (see the private account ownership map).

## Form answers
| Field | Value |
|---|---|
| App name | Agent Winnie |
| Home page | https://agentwinnie.ai/ |
| Privacy policy | https://agentwinnie.ai/privacy |
| Terms | https://agentwinnie.ai/terms |
| Authorized domain | agentwinnie.ai (Search Console Domain property added 12-16); keep alphaa.app while redirect URIs still use it |
| Developer / legal entity | 9629033 Canada INC (operating as Agent Winnie) |
| Scopes on the app | adwords, analytics.readonly, drive.file, business.manage, webmasters.readonly |

Check first: the 12-16 note says the consent screen already reads "Agent Winnie"; the 12-22 audit said it may still show "Alphaa". Open the consent screen and look.
Google Ads API Basic access is approved; `GOOGLE_ADS_ENABLED` stays unset until verification passes. The Business Profile API quota is a separate request with unknown status. Analytics still shows the unverified warning.

## Owner-only checklist
1. Check the existing email thread ("OAuth Verification Request Acknowledgement") and the Verification Center for an answer.
2. If a video is still wanted: create `google-review@agentwinnie.ai` (comp list), record the script below, reply on that thread only.

## What must be on before recording

- **The sign in path is gated.** The link "Sign in with Google instead" shows only when
  `gadsOAuthAvailable` is true: the Google OAuth client is configured AND (`GOOGLE_ADS_ENABLED`
  is `1` OR the login is on the comp list). Until Google verifies the scope, keep
  `GOOGLE_ADS_ENABLED` unset and record with a comp list login.
- **Reviewer login.** Do not use `meta-review@agentwinnie.ai`. Owner to do: create a neutral
  reviewer login, for example `google-review@agentwinnie.ai`, and add it to the comp list
  (`COMP_ACCESS_EMAILS`). A comp list login passes the Growth plan gate and the sign in gate,
  and gets transactional email only. Give that login a brand with a real profile: name, city,
  website, services.
- **Which card shows.** With the manager account configured, the card shows the three steps
  and, under them, the line "Prefer to sign in? **Sign in with Google instead**". With the
  manager account not configured, the same card shows one button, **Sign in with Google**. Both
  go to the same consent screen. This script assumes the first.
- **Google account.** Use a Google login that reaches **your own** Google Ads account (not a
  manager account, not a client's). Keep a second tab open on ads.google.com, Campaigns.
- **Fresh grant.** On this brand, Google Ads must not be connected and no manager link request
  may be waiting (the sign in link is hidden while a request waits). For shot 12, the reviewer
  login must have **no other Google connection** in Agent Winnie (no Google listing, no Drive), or
  the grant is shared and is not revoked on disconnect.
- **English.** Set the Google account language to English (United States) so the consent
  screen is in English.
- **Browser.** Full window with the **URL bar visible** the whole time. On the consent screen
  the URL must be readable so the `client_id` parameter can be seen. 1440x900 or larger,
  notifications off, no other brand's data on screen.
- **Budget.** Confirm the smallest daily budget the form accepts. The campaign is created
  PAUSED. Turning it on in shot 7 can spend, so pause it within the same minute.
- One take if possible, 6 to 8 minutes, English voice over or captions.

## Shot list

1. **Intro (15s).** agentwinnie.ai. Say: "Agent Winnie is a marketing agent for small businesses. Most
   owners link their Google Ads account to Agent Winnie's manager account. Owners who can't do that
   sign in with Google instead. This video shows that sign in and everything the Google Ads
   scope is used for."

2. **Open the card (20s).** Sign in to Agent Winnie as the reviewer login. Go to
   `https://agentwinnie.ai/dashboard/ads?connect=google`. The page scrolls to the **Google Ads**
   card, pill "Ready to connect", text "Link your account the way you'd add an agency, with no
   sign in and no password." Point at the three steps (**Give me your Google Ads account ID**,
   **Accept it in Google Ads**, **Come back and tap "I accepted"**) and say this is the manager
   link most customers use, and it uses no OAuth grant from the customer. Then scroll to the
   line under the steps: "Prefer to sign in? **Sign in with Google instead**". Click it.

3. **Consent screen (40s).** Google's account chooser, then the consent screen, in English.
   - Hold 3 seconds on the **URL bar**. Read out that the address is accounts.google.com and
     point at `client_id=` in it, and at `scope=` holding only
     `https://www.googleapis.com/auth/adwords`.
   - Show the app name "Agent Winnie". **Click the "# services" link** (for example "1 service")
     so the scope list opens, then expand the permission so the text is readable. Google's
     Dec 11 reply rejected round 3 for exactly this: the scopes were not revealed on camera.
     "See, edit, create, and delete your Google Ads accounts and data". Hold 3 seconds.
   - Say: "This is the only scope requested here. The Google Ads API has one scope. There is no
     read only or narrower one."
   - Click **Continue** (or **Allow**).

4. **Account pick (20s).** Google returns to Agent Winnie and the Ads chat opens
   (`/dashboard?ask=ads`). If it asks "Where should I run your ads?", tap **Google**. With one
   ad account it is picked for you and the chat says "Connected to (account name)." With
   several, the chat asks "Which ad account should I use?" and lists each as
   "(name) (currency)". Tap yours. Say: "Agent Winnie read the accounts this login can reach, their
   names and currencies. Manager accounts are left out." (Read.)

5. **Plan (45s).** Tap **Plan my first campaign**. If it asks for a city, add it. Show the
   plan: "Here's the campaign I'd run for you.", the **Searches** lists with monthly search
   counts, **Your ad**, **Searches I'll keep you out of**, and the budget line. Say: "The search
   counts come from Google's Keyword Planner through this scope. Nothing is created yet."
   (Read.)

6. **Create paused, shown in Google Ads (60s).** Tap **Create it (paused)**, confirm the
   "Daily budget" field and submit. The chat says "Built it in Google Ads, paused, at (amount)
   a day. Nothing is spent until you turn it on." Switch to the ads.google.com tab and refresh.
   Show the new campaign with status **Paused**. Open it and show its keywords, negative
   keywords, ad and location. (Write.)

7. **Turn on and pause, shown in Google Ads (40s).** In Agent Winnie the chat says "(campaign name)
   is ready and paused." Tap **Turn it on**. Refresh Google Ads and show **Enabled**. Back in
   Agent Winnie tap **Pause it**. Refresh Google Ads and show **Paused**. (Write.)

8. **Results and return on ad spend (40s).** In the Ads chat show the block "Your Google Ads,
   from (account name)" with the rows "Last 7 days" and "Last 30 days". Then open the Ads page,
   tab **Results**: the tiles, **Return on ad spend** with the 7 and 30 day switch, and **By
   campaign**. Say: "Agent Winnie reads cost, clicks, impressions, conversions and conversion value
   for the account and each campaign, and the account's conversion actions, to tell tracked
   sales from a default value." (Read.) A campaign made minutes ago shows zeros or "No clicks
   yet". That is expected. Say so. Do not use an account with numbers that aren't yours.

9. **Owner rules: pause and budget, with Undo (60s).** Ads page, tab **Automations**. Tap
   **New rule**, then **Start from one of mine**, pick "Pause a campaign that spends with no
   leads", tap **Save rule**. Tap **Check now** and show "If I checked now". Say: "Each day
   Agent Winnie reads the campaign's numbers and applies the owner's rules. On Google a rule can
   pause the campaign or move its daily budget by 1 to 50 percent, at most one change per
   campaign per day and never past the monthly limit." Under **What I changed**, show a change
   row and tap **Undo**, then show the campaign in Google Ads back as it was. (Read and write.)
   Honest note for the recorder: a rule only acts once the campaign has enough data (spend or
   impressions), so on a brand new campaign "Check now" will say nothing would change and there
   will be no row to undo. Either record this shot on your own account that already has spend
   history, or show the rule, "Check now" and the empty "Every change will show here" state and
   say what would happen. Never fake a row.

10. **Weekly tune up and undo (45s).** In the Ads chat, if a tune up is waiting it shows
    **What I'd change, and why** with the chips **Make these changes** and **Leave it as is**.
    Tap **Make these changes**, show the negative keyword or the paused keyword in Google Ads,
    then tap **Undo these changes** and show it gone or enabled again. Say: "Once a week Agent Winnie
    reads search terms and keywords and suggests adding a negative, pausing a keyword or
    lowering the budget. The tune up never raises a budget and never turns a campaign on."
    (Read and write.) If no tune up exists yet, say that sentence over the chat and move on.

11. **Offline sales switch (20s, optional).** Ads page, **Results**, open **Teach Google and
    Meta which clicks became customers** and point at the **Google Ads** switch. Say: "When the
    owner switches this on and marks a lead won, Agent Winnie prepares a click conversion upload into
    an import conversion action that already exists in the account. Today these are sent as
    validation only, so nothing is recorded in Google Ads." Do not claim live uploads.

12. **Disconnect and revoke (30s).** In the Ads chat tap **Disconnect Google Ads**. The chat
    says "Disconnected. Your campaign stays in your Google Ads account as it is; I won't touch
    it again." Open `https://myaccount.google.com/connections` in the same Google login and
    show that Agent Winnie is no longer listed. Say: "Agent Winnie deletes the encrypted token and revokes
    the grant at Google when this was the login's last Google sign in with Agent Winnie. The campaign
    is left untouched." Point to agentwinnie.ai/privacy.

## Scope use, one line each (for the reply)

| Feature | Uses the scope to | Shot |
|---|---|---|
| Account pick | Read the accounts the login reaches, their name, currency, status | 4 |
| Plan | Read Keyword Planner search counts and bids, and the city's geo target | 5 |
| Create | Create one Search campaign, paused, with budget, targeting, keywords, negatives, ad | 6 |
| Turn on, pause | Change the campaign's status | 7 |
| Results, return on ad spend | Read account and campaign metrics, conversion value, conversion actions | 8 |
| Owner rules | Read campaign metrics. Pause the campaign or change its daily budget. Undo | 9 |
| Weekly tune up | Read search terms and keywords. Add negatives, pause keywords, lower the budget. Undo | 10 |
| Offline sales | Find an import conversion action. Upload a click conversion (validation only today) | 11 |
| Disconnect | Nothing after this point. The grant is revoked | 12 |

## Reviewer question: "Most customers use the manager link. Why do you need the scope?"

> Most Agent Winnie customers will link their Google Ads account to our manager account and never see
> this consent screen. We still need the adwords scope for three reasons.
> 1. Some owners cannot accept a manager link. Accepting one needs admin access to the ad
>    account. An owner whose account was set up by a past agency or a freelancer often has
>    Standard access only. They can sign in with Google and use Agent Winnie on their own account,
>    with exactly the access their Google login already has.
> 2. Some owners do not want to add a manager to their account. Signing in with Google gives
>    them the same features with a grant they can remove in their own Google Account settings.
> 3. Our own manager account is operated through this same OAuth client and scope, with our
>    own Google login. Every call made for a linked customer account uses that grant.
> The Google Ads API has only this one scope. There is no read only or narrower scope.

## Reply to Google (paste with the new video link)

> Thank you for the review. Our app is now Agent Winnie at agentwinnie.ai (formerly Alphaa),
> and agentwinnie.ai is verified in Search Console. We've recorded a new video that shows every feature using the
> https://www.googleapis.com/auth/adwords scope:
> 1. Where the sign in starts in our app, and the consent screen in English with the URL bar,
>    the client ID and the single scope, revealed by clicking "1 service" as you asked on
>    Dec 11 (0:xx).
> 2. Reading the user's accessible Google Ads accounts (0:xx) and Keyword Planner search
>    volumes (0:xx).
> 3. Creating a paused Search campaign, then the same campaign in the user's Google Ads account
>    (0:xx).
> 4. Enabling and pausing it from Agent Winnie, with each status change shown in Google Ads (0:xx).
> 5. Reading performance, conversion value and conversion actions for the results and return
>    on ad spend screens (0:xx).
> 6. The owner's own rules, which can pause the campaign or change its daily budget, with Undo
>    (0:xx), and the weekly tune up with Undo (0:xx).
> 7. Disconnecting, which deletes our stored token and revokes the grant at Google (0:xx).
>
> On least privilege: the Google Ads API offers only the adwords scope, so this is the minimum
> for these features. Our app requests only this scope in this flow, as its own consent step.
>
> Most of our customers link their account to our Google Ads manager account instead and never
> see this screen. The sign in is for owners who can't or don't want to accept a manager link,
> and our own manager login uses the same client and scope.
>
> While verification is pending, the sign in is offered only to our internal test logins, not
> to production users.
>
> Test login: agentwinnie.ai, Sign in, [reviewer login] / [password]. No phone or card step. Steps:
> open https://agentwinnie.ai/dashboard/ads?connect=google, click "Sign in with Google instead"
> under the three steps, sign in with a Google account that has a Google Ads account, then in
> the chat: Plan my first campaign, Create it (paused).

## After recording

- Fill in the 0:xx times.
- Pause or remove the test campaign in Google Ads if you don't want it.
- Put the new video link and the date in `docs/growth-platform-applications.md`.
