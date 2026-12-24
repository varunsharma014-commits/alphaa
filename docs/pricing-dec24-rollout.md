# New pricing: rollout runbook (2026-12-24)

Status: code is in a pull request. Nothing has been created, changed or archived in Stripe, Shopify, Wix or Webflow. The owner reviews the plan limits and the wording first.

## What changes

| Plan | Monthly | Yearly (two months free) | Per month, billed yearly |
|---|---|---|---|
| Free | $0 | none | none |
| Starter | $29 | $290 | $24 |
| Pro | $79 | $790 | $66 |
| Growth | $199 | $1,990 | $166 |

Same price on the site, Shopify, Wix and Webflow. The extra ad account add-on is now $49 a month ($490 a year, $41 a month billed yearly); it was $200. Growth includes 2 ad accounts (Google and Meta together), so 3 accounts cost $199 + $49.

Limits per plan: one table, `src/lib/plan-limits.ts`. Prices: `PLAN_PRICES` in `src/lib/constants.ts`.

## Existing customers

- Anyone on $299 / $599 / $999 (or the older $99 / $499 / $799) keeps their plan and keeps paying what they pay. Their Stripe prices are not archived.
- Their plan is found from the env price id, then the price metadata `alphaa_plan`, then the product name (`planFromPrice` in `src/lib/stripe.ts`). None of that changed.
- Shopify: `shopifyPlanFor` still reads the old amounts (`LEGACY_PLAN_PRICES`, now a list of two older price sets).
- Nobody is moved down or up automatically. If a customer wants the new price they change plan or switch to yearly; the retention flows and the upgrade page now offer the new prices only. Decision for the owner: whether to write to the existing $299 customers and offer the lower price (this is a price cut of 90 percent for them).

## The Stripe prices to create (not created yet)

One script does all of it: `scripts/stripe-create-prices-dec24.ts`. It is a DRY RUN unless you pass `--apply`. It reads `STRIPE_SECRET_KEY` from the environment and never prints it.

| Item | Interval | USD | EUR / GBP / AED (monthly only) | Lookup key |
|---|---|---|---|---|
| Starter | month | 29 | 29 / 23 / 109 | `alphaa_starter_monthly_2026_12_24` |
| Starter | year | 290 | USD only | `alphaa_starter_yearly_2026_12_24` |
| Pro | month | 79 | 79 / 63 / 289 | `alphaa_pro_monthly_2026_12_24` |
| Pro | year | 790 | USD only | `alphaa_pro_yearly_2026_12_24` |
| Growth | month | 199 | 199 / 159 / 739 | `alphaa_growth_monthly_2026_12_24` |
| Growth | year | 1,990 | USD only | `alphaa_growth_yearly_2026_12_24` |
| Extra ad account | month | 49 | 49 / 39 / 179 | `alphaa_extra_ad_account_monthly_2026_12_24` |
| Extra ad account | year | 490 | USD only | `alphaa_extra_ad_account_yearly_2026_12_24` |

- The yearly add-on is not in the owner's list. It is needed: a yearly Growth plan with extra ad accounts must add them at a yearly price, or checkout cannot add them. Remove that row from `ROWS` if you do not want it.
- Each price carries metadata `alphaa_plan` (or `alphaa_addon: extra_ad_account`) and `interval`. Products are looked up by name (the add-on also by metadata) and reused.
- A price is created only when no active price holds that lookup key with the right amount and interval. Creation uses `transfer_lookup_key`, so a key held by an older price moves to the new one. The old price stays active, unarchived and unedited; existing subscribers keep what they pay.
- It never touches customers, subscriptions, invoices, coupons, credit packs or any price outside the table, and never archives anything.
- Free needs no Stripe object: no product, no price, no checkout. The plan is set in our database.
- It prints a final table: lookup key, price id, amount, interval, action.
- The old script `scripts/stripe-create-plan-prices.mjs` (live by default, still had the $200 add-on) is deleted. The credit packs it made on 2026-11-27 already exist in Stripe.

Env vars after the script: none are required. Checkout finds the plan prices and the add-on by lookup key (`verifiedPlanPrice` in `src/lib/stripe.ts`, `verifiedAddonPrice` in `src/app/api/stripe/checkout/route.ts`), and only returns a price whose amount and interval match the site. Optional, to skip one Stripe lookup per cold start: set `STRIPE_<STARTER|PRO|GROWTH>_<MONTHLY|ANNUAL>_PRICE_ID` and `STRIPE_EXTRA_AD_ACCOUNT_<MONTHLY|ANNUAL>_PRICE_ID` to the printed ids. An env id that still points at an old price is ignored (its amount does not match).

The yearly switch in the cancel/retention flow (`switchToAnnual`) now finds the yearly add-on by lookup key too, through the same `verifiedAddonPrice` in `src/lib/stripe.ts` (amount and interval must match the site).

## Order of steps

1. Owner reviews the PR (plan limits, wording, the pricing page). Do not merge before step 2 is done.
2. Create the prices. First the dry run, which reads Stripe and creates nothing: `railway run --service alphaa -- npx tsx scripts/stripe-create-prices-dec24.ts`. Read what it would create, then run it again with `--apply`.
3. Optional: set the env ids on Railway (the six plan ones, plus `STRIPE_EXTRA_AD_ACCOUNT_MONTHLY_PRICE_ID` and `STRIPE_EXTRA_AD_ACCOUNT_ANNUAL_PRICE_ID`) to the printed ids. Not required: checkout finds the new prices by lookup key. If an env id still points at an old price, checkout ignores it (its amount does not match the site) and uses the lookup key.
4. Merge and deploy.
5. Check on the live site: the pricing page shows Free, $29, $79, $199; start a checkout for each plan and confirm the amount on the Stripe page before paying (do not complete it). Start a Free account and confirm the dashboard opens without a card.
6. Shopify Partners, Managed Pricing: plans must have names containing Starter, Pro, Growth. Amounts $29 / $79 / $199 a month, $290 / $790 / $1,990 a year. Optional plan named "Free" at $0. The listing is locked while a review is open; change it when it unlocks. Until then the store charges the old amounts and the code still reads them.
7. Wix Billing packages: Starter $29, Pro $79, Growth $199 monthly; yearly $290 / $790 / $1,990. Optional Free package. Names must contain the plan name.
8. Webflow listing text and screenshot 4 ("Plans"): new prices, plus the Free plan.
9. Update the listing text in `docs/app-approvals/` and the submission docs once each store accepts the change.

## If something is wrong

- No Stripe price matches the site price: checkout answers "This plan isn't available right now" and nobody is charged. This is deliberate (the old behaviour for a mismatch). To fix it, create the missing price (step 2).
- Stripe errors are not cached. A "no matching price" answer is cached for five minutes per process.
- To switch the cheaper-model routing off without a deploy: set `MODEL_ROUTING=off` on Railway. To change any limit without a deploy: `QUOTAS_JSON`.

## What a customer on each plan costs us (our estimate, per month)

Ceilings set by the owner: Free $1, Starter $10, Pro $24, Growth $45 (normal month).

| Plan | Ceiling | Normal month | Worst month (every cap used) |
|---|---|---|---|
| Free | $1 | $0.86 | $1.09 |
| Starter | $10 | $9.10 | $14.74 |
| Pro | $24 | $20.02 | $35.10 |
| Growth | $45 | $41.42 | $62.90 |

Normal month = Anthropic base + weekly checks x $0.02 + images x $0.04 + data + email $0.10 (`typicalMonthUsd` in `src/lib/plan-limits.ts`). Worst month = every cap used (`worstMonthUsd`). Starter adds a social post and a Google post a week (4.3 weeks x ($0.15 + $0.05)) and 8 review replies at $0.03. Growth adds a second ad account ($3) and 2 more locations ($2 each). All unit costs are estimates, not invoices: confirm after one month. Even the worst month stays under each plan's price.

The Anthropic dollar caps (`ai_cost_usd`) are enforced by the usage meter: Starter $1.50 a day and $7 a month, Pro $3 and $16, Growth $6 and $36.

Not included here: marketing cost per customer (CAC), payment fees (about 2.9% + $0.30 per charge) and support.

## Things to test after deploy (not done in the PR)

- Free account end to end on staging or production: sign up, finish setup, "Start free", first weekly check, first blog post, a blocked action showing the upgrade message.
- Upgrading Free to Starter through checkout, and a Shopify store moving from a Free listing to Starter.
- Anthropic model routing against the live API (cheaper model on the free plan and on routine paid work). It is covered by unit tests only.
- Starter's new social posts, Google posts and review replies (`hasMarketing` gate) at API, page and cron level: sign up on staging, go through Starter and check each one works and a Free account is still blocked. The agent chat narration and some UI flags were not all reviewed.
- Checkout with an extra ad account on Growth, monthly and yearly, once the add-on prices exist.

## Added 2026-12-24 (Free extras, plan walk, job counts)

- **Free piece:** one finished piece a month, blog OR social (owner picks, default blog). `freePieceDecision` in `lib/quota-rules.ts` holds the pair to one in total; the social piece is copy and picture only (no direct posting). Choice route `POST /api/plan/free-piece`.
- **Free site summary:** `/api/cron/free-site-summary` (2nd of the month, 11:00 UTC) stores the top 3 findings and what fixing each would do (no AI). Shown on the Reports page. There is no Free report email, so none carries it.
- **Free question count:** the weekly check asks ONE question (that is what `cron/visibility-scan` runs). `promise.questions` for Free is now 1, so card, limits table and code agree. Cost is unchanged (the code already ran one).
- **Plan walk:** `scripts/walk-plans-local.ts` runs real route handlers against a local Postgres (refuses unless `WALK_TEST_DB=1` and a local DATABASE_URL). Clerk is stubbed, so it is not a browser run.
- **Job list:** `lib/plan-jobs.ts` is the one list behind the card counts and the "Everything I do for you" section on /pricing. `scripts/test-plan-jobs.ts` checks them.
- **Locations:** the add-location route refuses past 1 / 3 / 5 with an upgrade message (walk-tested).
- **Retention:** the yearly switch finds the add-on price by lookup key (`verifiedAddonPrice` in `lib/stripe.ts`).
