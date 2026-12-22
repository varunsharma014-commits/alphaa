# Agent Winnie: Google Ads API design document

For Google's Google Ads API access review and the Required Minimum Functionality (RMF) check.
Google Cloud project: `alphaa-497512` (project number 501685903093). Access level today:
**Basic** (15,000 operations a day). **This version asks for Standard access.** Applicant:
Agent Winnie, run by 18355355 Canada INC. API version: **v26**, called over REST
(`https://googleads.googleapis.com/v26`).

Last updated: 2026-12-16. First version: 2026-11-18. What changed since then is in section 8.

---

## 1. The tool

**Name:** Agent Winnie ([agentwinnie.ai](https://agentwinnie.ai))

**What it is:** an AI marketing agent for small businesses (dentists, plumbers, salons, clinics,
small online businesses). Agent Winnie writes their website content, Google listing posts, review
replies, social posts and customer emails. Google Ads is part of the Growth plan.

**Who uses it:**

- **External users:** owners of small businesses in the United States and Canada, and the team
  members they invite. Each business has its own Google Ads account, owns it, and pays Google
  directly. Agent Winnie never pays for media, never resells ad spend and never creates Google Ads
  accounts.
- **Internal users:** Agent Winnie's founders, who run Agent Winnie's own Google Ads account and administer
  Agent Winnie's manager account.

**How Agent Winnie reaches a customer's account.** There are two paths. Both end with the same
features and the same safeguards.

1. **Manager link (the main path, since 2026-11-29).** Agent Winnie works the way an agency is given
   access. The owner types their 10 digit Google Ads account ID in Agent Winnie. Agent Winnie's manager
   account (**664-083-6362**) sends a link request to that account. An admin of the account
   accepts the request inside Google Ads (Admin, Access and security, Managers). From then on
   Agent Winnie calls the API with the manager login, `login-customer-id` set to the manager account,
   and the customer's account as the operating customer. The owner never signs in to Google
   through Agent Winnie on this path and Agent Winnie stores no token of theirs.
2. **Owner's own Google sign in (the second path).** The owner signs in on Google's OAuth consent
   screen and grants the `https://www.googleapis.com/auth/adwords` scope. Agent Winnie then calls the
   API with the owner's token on the account the owner picks. This path is for owners who cannot
   or do not want to accept a manager link. While Google's OAuth verification of the scope is
   pending it is open only to Agent Winnie's internal test logins.

**Tool type (RMF):** full service tool (creation, management and reporting) for external
advertisers. On the main path Agent Winnie acts as a manager with access the advertiser granted. It
is a software tool, not a media buying agency: every campaign is built by the product, shown to
the owner and approved by the owner.

**Keyword Planner use for all customers.** Agent Winnie also reads search volume for keyword research
across the product (not only for ads) through **Agent Winnie's own** Google Ads account. No customer
account is used for that. See 2.6.

---

## 2. How it works

### 2.1 Linking an account (manager link)

1. On the Ads page the owner picks Google and sees the Google Ads card. They type their account
   ID and tap **Send my request**.
2. Agent Winnie checks that the plan covers one more ad account, that no other business in Agent Winnie
   holds or has asked for that account, and then creates a `CustomerClientLink` with status
   `PENDING` on the manager account. An existing pending link is reused. Nothing new is sent.
3. The owner opens Google Ads and accepts the request from manager account 664-083-6362. Only an
   admin of the ad account can accept. That acceptance is our proof the account is theirs.
4. Back in Agent Winnie the owner taps **I accepted**. While the page is open Agent Winnie also checks every
   15 seconds for about 10 minutes. It reads `customer_client_link` with GAQL. When the status
   is `ACTIVE` the account is connected and Agent Winnie reads its name and currency.
5. The owner can tap **Withdraw the request** while it waits (link set to `CANCELED`), and
   **Remove my access** once linked (link set to `INACTIVE`). Campaigns stay in the account as
   they are. The owner can also remove the manager inside Google Ads at any time.

An ID that belongs to a manager account is refused. A declined request is cleared and the owner
is told. If someone else runs the owner's ads, the card can email them the accept steps. The
email holds steps only, never a key or a password.


### 2.2 Linking an account (owner's Google sign in)

1. On the same card the owner taps **Sign in with Google instead**.
2. Google's consent screen asks for the `adwords` scope only. Offline access is requested so the
   weekly check can run. Earlier grants are not folded in (`include_granted_scopes=false`).
3. Google returns to `https://alphaa.app/api/gads/callback` (our
   earlier domain, which forwards to agentwinnie.ai). The OAuth `state` is HMAC signed,
   bound to the signed in Agent Winnie account and valid for 60 minutes.
4. Agent Winnie calls `customers:listAccessibleCustomers`, reads each account's name, currency and
   status from `customer`, and leaves out manager accounts and closed accounts. One account is
   picked automatically. With several, the owner picks one.


### 2.3 Keyword planning and campaign creation

1. The owner taps **Plan my first campaign**.
2. Agent Winnie drafts **one Search campaign** from the business's real facts: its profile (name,
   type, city), the owner's chosen writing voice and brand rules, and the Google Search Console
   queries that already bring visitors.
3. Proposed keywords are checked with `KeywordPlanIdeaService.GenerateKeywordIdeas` (Google
   Search network, the business's city from `geoTargetConstants:suggest`, the owner's
   language), on the business's own account when it is connected, otherwise on Agent Winnie's own
   account. Keywords with zero searches are dropped. The monthly search volume is shown next to
   each keyword.
4. The plan shown to the owner holds: ad groups with phrase or exact match keywords, themed
   lists of campaign negative keywords, a responsive search ad (up to 15 headlines of 30
   characters and 4 descriptions of 90 characters), a radius around the business's city or
   postal code, the language, the bidding (Maximize Clicks, or Maximize Conversions when the
   account already records conversions) and a daily budget. Code rejects any ad line that is
   over the limit, uses a superlative or a claim that cannot be checked, uses a word the owner
   banned, or holds a number that is not in the business's own facts.
5. The owner taps **Create it (paused)** and confirms the daily budget. Agent Winnie creates the
   budget, campaign, location and language criteria, negatives, ad groups, keywords and ad in
   **one atomic** `googleAds:mutate` request, with the campaign status **PAUSED**.
6. Agent Winnie asks "Turn it on?". The campaign is enabled only when the owner taps **Turn it on**.
   No scheduled job ever enables a campaign.

Agent Winnie builds one campaign per connected account today. It tunes that one and does not add more.


### 2.4 Management

**Weekly tune up (Mondays).** For the campaign Agent Winnie built, over the last 30 days, Agent Winnie reads
`search_term_view`, `keyword_view`, the campaign's totals and whether the account has enabled
conversion actions. From those numbers it may:

- add a costly search term with no conversion as an exact match campaign negative keyword;
- pause a costly keyword with no conversion (some keywords are always left running);
- lower the daily budget when the owner's monthly limit no longer covers it.

The tune up never raises a budget. With no conversion tracking in the account it cuts nothing,
because zero conversions would mean "not measured", not "not working". By default Agent Winnie shows
the changes with the reason for each and waits for **Make these changes**. If the owner chose
"Run campaigns within my budget" and accepted the Autopilot declaration, Agent Winnie applies them
and reports them. An applied tune up can be undone in one tap (**Undo these changes**: the
negatives are removed and the keywords are enabled again).

**Owner rules (daily).** The owner can write rules such as "pause a campaign that spends with
no leads" or "raise the budget when leads are cheap". On Google a rule acts on the campaign
only. A rule can pause the campaign, change its daily budget by 1 to 50 percent up or down, or
only tell the owner. Guards in code:

- a rule needs a minimum of data before it can act (spend or impressions);
- only a campaign that is enabled in Google Ads is touched. Google's own status is read first;
- at most one change per campaign per 24 hours, whatever made the last change;
- a budget raise needs at least 3 leads in the window, a campaign that has been live for the
  whole window, a saved monthly limit, the Growth plan and the current Autopilot declaration.
  Without all of them the owner gets a note and nothing changes;
- every change is listed with the reason and an **Undo**. Undo checks the monthly limit again.

The owner can pause or turn on the campaign at any time.


### 2.5 Reporting

From GAQL on `customer` and `campaign`, Agent Winnie shows the owner cost, impressions, clicks, click
rate, cost per click, cost per 1,000 views, conversions, conversion rate and cost per lead for
the last 7 and 30 days, a table by campaign, and a log of every change Agent Winnie made (time, what
changed, why, who approved it).

**Return on ad spend.** Agent Winnie reads `metrics.conversions_value` and
`metrics.all_conversions_value` per campaign and the account's `conversion_action` settings, so
it can tell real tracked values from a fixed default value and label the number honestly
(tracked, estimate, or not revenue).

**Shareable report.** The owner can make a link to a read only report for a date range (it
expires and can be turned off) and can have last month's report emailed on the 1st. For Google
it shows the account's own totals and campaigns.

**Offline sales (owner opt in, dry run today).** The owner can mark a lead as won and switch on
"tell Google Ads". Agent Winnie then builds a click conversion upload (`uploadClickConversions`: one
click ID, value, currency, order ID) into an existing "import from clicks" conversion action in
the owner's account. Agent Winnie looks that action up read only and never creates one. **Today every
upload is sent with `validateOnly`, so Google checks it and records nothing.** Live uploads
need a server switch (`ROAS_UPLOADS=live`) that is off. Click IDs are never kept for visitors
who send Global Privacy Control.


### 2.6 Keyword research on Agent Winnie's own account

Outside ads, Agent Winnie shows search volume in its research pages, content briefs and topic plans
for every customer. Those numbers come from `GenerateKeywordHistoricalMetrics` and
`GenerateKeywordIdeas`, with the city from `geoTargetConstants:suggest`, called on **Agent Winnie's
own Google Ads account with Agent Winnie's own login**. No customer account or customer token is
used. Results are cached per business for 30 days. Volumes are shown to that business only, as
rounded numbers or as a range when Google returns a bucket.

---

## 3. API usage

| Purpose | Endpoint (v26 REST) | Read or write | Account called |
|---|---|---|---|
| Send, withdraw or end a manager link | `POST customers/{manager}/customerClientLinks:mutate` | Write | Agent Winnie's manager |
| Check a manager link | `googleAds:searchStream` on `customer_client_link` | Read | Agent Winnie's manager |
| List accounts after Google sign in | `GET customers:listAccessibleCustomers` | Read | Owner's login |
| Account name, currency, status | `googleAds:searchStream` on `customer` | Read | Customer |
| Reports (account, campaign) | `googleAds:searchStream` on `customer`, `campaign` | Read | Customer |
| Tune up reads | `googleAds:searchStream` on `search_term_view`, `keyword_view`, `conversion_action` | Read | Customer |
| Conversion action settings | `googleAds:searchStream` on `conversion_action` | Read | Customer |
| Keyword ideas for a campaign plan | `POST customers/{id}:generateKeywordIdeas` | Read | Customer, else Agent Winnie's own |
| Search volume for research | `POST customers/{id}:generateKeywordHistoricalMetrics`, `:generateKeywordIdeas` | Read | Agent Winnie's own |
| City for keyword numbers | `POST geoTargetConstants:suggest` | Read | Same login as the call it serves |
| Create the campaign (atomic, paused) | `POST customers/{id}/googleAds:mutate` (budget, campaign, campaign criteria, ad group, ad group criteria, ad group ad) | Write | Customer |
| Enable or pause the campaign | `POST customers/{id}/campaigns:mutate` | Write | Customer |
| Add or remove campaign negatives | `POST customers/{id}/campaignCriteria:mutate` | Write | Customer |
| Pause or enable keywords | `POST customers/{id}/adGroupCriteria:mutate` | Write | Customer |
| Change the daily budget | `POST customers/{id}/campaignBudgets:mutate` | Write | Customer |
| Offline click conversions | `POST customers/{id}:uploadClickConversions` | Write, `validateOnly` today | Customer |

**Not called:** account creation, billing or payment setup, user access management inside the
customer's account, conversion action creation, assets and extensions, audience lists, bidding
strategy objects, recommendations, Performance Max, Display, Video, Shopping.

**Headers.** `Authorization: Bearer <OAuth access token>`. For a linked account the token is
the manager login's and `login-customer-id` is the manager account. For an account connected by
the owner's own sign in the token is the owner's and no `login-customer-id` is sent. No
`developer-token` header is sent: access belongs to the Cloud project.

**Expected volume.** Creating a campaign is one request of about 40 to 60 operations. A weekly
tune up is 4 reads and at most 3 mutate requests. A daily rule check is one read per window per
campaign and at most one write per campaign per 24 hours. A link request is one write and a few
reads. Every mutate operation is counted per business per day in Agent Winnie's usage records, and
each business has a daily ceiling on ad changes.

---

## 4. Safeguards

- **Built paused.** Every campaign is created PAUSED. Only the owner's tap turns it on.
- **Monthly limit.** The owner sets one monthly ad limit across Google and Meta. A daily budget
  that would break it is refused, the tune up lowers a budget that no longer fits, and no rule
  or undo can raise spend past it.
- **Autopilot consent.** Anything applied without asking needs the owner's accepted, versioned
  Autopilot declaration (stored with time, text hash, IP and user agent). Only the account
  owner can accept it. A new version asks again.
- **Owner rules with Undo, one change per 24 hours.** See 2.4.
- **Approval by role.** Team members need the right role to connect, plan or change ads.
- **Ad account allowance.** The plan covers a set number of ad accounts in total. One more is
  refused before any request is sent. Pausing is never blocked.
- **One business per account.** An ad account linked or requested by one business is refused
  to another.
- **Claims check on ad copy.** See 2.3, step 4.
- **Audit log.** Every write is stored with what changed, why, and who or what approved it, and
  is shown to the owner.
- **Dry run switches.** Link requests can be sent with `validateOnly` (`GADS_MANAGER_DRY_RUN`).
  Offline conversion uploads are `validateOnly` unless `ROAS_UPLOADS=live`.

---

## 5. Data handling

**What we store**

- Manager link: the customer ID, the manager ID, the link's resource name, account name and
  currency. **No token of the owner's.**
- Owner's Google sign in: the OAuth refresh token, encrypted with AES-256-GCM at rest, never
  logged, never shown. Access tokens are kept in memory only.
- Agent Winnie's own login (manager account and Keyword Planner): one refresh token, stored the same
  way.
- The resource names of the campaign Agent Winnie built, the plan the owner approved, tune up
  results, rule results and the change log.
- Keyword volumes, difficulty and bids per business, cached for 30 days.
- For leads from an ad click: the click ID and UTM tags, never an IP address or user agent, and
  nothing for visitors who send Global Privacy Control.

**What we don't store:** the owner's Google password, payment details, data from accounts the
owner didn't link or pick, other advertisers' data.

**Use.** Only to plan, create, manage and report on the owner's own campaigns inside Agent Winnie,
and to show that owner keyword numbers. Google Ads data is not sold, not shared between
customers and not used to train models. The AI model that drafts a plan is sent the business's
own profile, its Search Console queries and Google's keyword volumes.

**Removing access and retention**

- Manager link: **Remove my access** sets the link INACTIVE in Google Ads and clears the stored
  connection. Campaigns are left as they are. A running one keeps running until the owner
  pauses it.
- Owner's sign in: **Disconnect Google Ads** deletes the stored token and account link. If this
  was the last Google sign in that login holds with Agent Winnie, Agent Winnie also revokes the grant at
  Google (`oauth2.googleapis.com/revoke`). If the same login still has another Google
  connection in Agent Winnie, the grant is shared and is kept until that one is removed too. Owners
  can also remove Agent Winnie at myaccount.google.com/permissions.
- After removal the change log, plans and tune up history stay in the business's Agent Winnie account
  as its record. There is no timed deletion today. Everything is deleted when the Agent Winnie
  account is deleted.

**Infrastructure:** Railway (application and PostgreSQL), TLS everywhere.
**Privacy policy:** https://agentwinnie.ai/privacy. **Terms (ad accounts):** https://agentwinnie.ai/terms

---

## 6. RMF status (full service tool)

Built = in the code today. Not built = not in the code yet. We list every row honestly. The
rows marked not built are next on our build list, in this order: C.65, C.75, C.96 and C.97
(with M.96 to M.98), M.130, then the owner facing tables R.40, R.50, R.70 and R.130. We will
send an updated version of this document as each one ships.

| RMF | Feature | Status |
|---|---|---|
| C.10 | Create campaign | Built (Search, one per account) |
| C.20 | Geo targeting | Built (proximity radius) |
| C.30 | Language targeting | Built |
| C.65 | Website or call conversion and code snippet | Not built. Agent Winnie reads conversion actions and never creates them |
| C.75 | Callout extensions | Not built |
| C.96 | Target CPA bidding | Not built |
| C.97 | Target ROAS bidding | Not built |
| C.98 | Maximize Conversions | Built (Maximize Clicks otherwise) |
| C.120 | Set budget | Built |
| C.190 | Create ad group | Built |
| C.260 | Add keyword | Built (at creation) |
| C.270 | Campaign negative keywords | Built |
| C.300 | Keyword match type | Built (phrase, exact) |
| M.10 | Edit campaign settings | Partly built: status, daily budget up or down. Other settings not built |
| M.96 / M.97 | Edit tCPA / tROAS | Not built |
| M.98 | Edit Maximize Conversions | Not built |
| M.110 | Pause, enable, remove campaign | Pause and enable built. Remove not built |
| M.130 | Pause, enable, remove ad | Not built |
| M.140 | Pause, enable, remove keyword | Pause and enable built. Remove not built |
| R.10 / R.20 | Customer and campaign reports | Built: clicks, cost, impressions, conversions, conversion value, 7 and 30 days, by campaign. An "all conversions" column is not shown |
| R.40 | Ad group ad report | Not built |
| R.50 | Keyword view report | Read for the tune up. No owner facing table |
| R.70 | Search term view report | Read for the tune up. No owner facing table |
| R.130 | Bidding strategy report | Not built |
| Other | Status columns, custom date range in the app, CSV download | Not built (the shareable report takes a date range and prints to PDF) |
| Other | Offline click conversion upload | Built, `validateOnly` only today |
| Other | Manager link (send, check, withdraw, end) | Built. Not yet run end to end with a real accepted request |

---

## 7. What has not been run live yet

Honest status on 2026-12-16: a real link request, its acceptance, the ACTIVE pickup and the
removal have been checked with `validateOnly` and with mocked responses, not with a real
customer account. Live offline conversion uploads are switched off. No paying customer runs
Google Ads through Agent Winnie yet. The Growth plan is an early access waitlist.

---

## 8. What changed since the first version (for the Tool Change form)

First version: 2026-11-18. This version: 2026-12-16.

1. **New main access path: manager link.** The first version said Agent Winnie "does not hold client
   accounts under its own manager account" and that `login-customer-id` is not needed. Both are
   no longer true. Agent Winnie's manager account 664-083-6362 now sends link requests
   (`CustomerClientLinkService`) that the advertiser accepts in Google Ads, and calls for linked
   accounts carry `login-customer-id` = the manager account.
2. **Owner's Google sign in is now the second path**, kept for owners who do not accept a
   manager link. Same scope, same screens after connecting.
3. **Keyword Planner on Agent Winnie's own account** for keyword research shown to all customers
   (`GenerateKeywordHistoricalMetrics`, `GenerateKeywordIdeas`).
4. **New reads:** conversion value and all conversions value per campaign, conversion action
   settings, a by campaign table.
5. **New writes:** owner rules can pause the campaign and move its daily budget up or down by 1
   to 50 percent, with guards and Undo. The first version said Agent Winnie never raises a budget.
   That now holds for the weekly tune up only.
6. **Offline click conversion upload** added, `validateOnly` only today.
7. **Shareable ad report** (public link the owner makes, and a monthly email).
8. **Users:** team members invited by the owner can now use the tool with role limits.
9. **Access level asked for:** Standard (this version, 2026-12-16).
10. **Name and domain:** the product is now Agent Winnie at agentwinnie.ai, run by 18355355
    Canada INC. OAuth still returns to the earlier domain, which forwards to agentwinnie.ai.
11. **UTM final URLs:** the campaign final URL now carries UTM tags so leads can be tied to ads.

Unchanged: campaigns are built paused, only the owner turns one on, the owner pays Google
directly, Search campaigns only, United States and Canada.

---

## 9. Contact

Varun Sharma, founder. Support: hi@agentwinnie.ai.
