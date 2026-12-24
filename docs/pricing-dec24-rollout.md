# New pricing: rollout runbook (2026-12-24)

Status: code is in a pull request. Nothing has been created, changed or archived in Stripe, Shopify, Wix or Webflow. The owner reviews the plan limits and the wording first.

## What changes

| Plan | Monthly | Yearly (two months free) | Per month, billed yearly |
|---|---|---|---|
| Free | $0 | none | none |
| Starter | $29 | $290 | $24 |
| Pro | $79 | $790 | $66 |
| Growth | $199 | $1,990 | $166 |

Same price on the site, Shopify, Wix and Webflow. The extra ad account add-on stays $200 a month ($2,040 a year). It is now dearer than Growth itself ($199): the owner decides whether to change it.

Limits per plan: one table, `src/lib/plan-limits.ts`. Prices: `PLAN_PRICES` in `src/lib/constants.ts`.

## Existing customers

- Anyone on $299 / $599 / $999 (or the older $99 / $499 / $799) keeps their plan and keeps paying what they pay. Their Stripe prices are not archived.
- Their plan is found from the env price id, then the price metadata `alphaa_plan`, then the product name (`planFromPrice` in `src/lib/stripe.ts`). None of that changed.
- Shopify: `shopifyPlanFor` still reads the old amounts (`LEGACY_PLAN_PRICES`, now a list of two older price sets).
- Nobody is moved down or up automatically. If a customer wants the new price they change plan or switch to yearly; the retention flows and the upgrade page now offer the new prices only. Decision for the owner: whether to write to the existing $299 customers and offer the lower price (this is a price cut of 90 percent for them).

## The Stripe prices to create (not created yet)

Products already exist (Agent Winnie Starter, Pro, Growth). Create new prices on them:

| Plan | Interval | USD | EUR / GBP / AED (monthly only) | Lookup key |
|---|---|---|---|---|
| Starter | month | 29 | 29 / 23 / 109 | `alphaa_starter_monthly_2026_12_24` |
| Starter | year | 290 | USD only | `alphaa_starter_yearly_2026_12_24` |
| Pro | month | 79 | 79 / 63 / 289 | `alphaa_pro_monthly_2026_12_24` |
| Pro | year | 790 | USD only | `alphaa_pro_yearly_2026_12_24` |
| Growth | month | 199 | 199 / 159 / 739 | `alphaa_growth_monthly_2026_12_24` |
| Growth | year | 1,990 | USD only | `alphaa_growth_yearly_2026_12_24` |

Every price carries metadata `alphaa_plan` (starter | pro | growth) and `interval` (month | year). The script `scripts/stripe-create-plan-prices.mjs` does this and reuses any price that already has the lookup key.

## Order of steps

1. Owner reviews the PR (plan limits, wording, the pricing page). Do not merge before step 2 is done.
2. Create the prices: `railway run --service alphaa -- node scripts/stripe-create-plan-prices.mjs --dry`, read the output, then run it again without `--dry`. (`--dry` still reads from Stripe; it creates nothing.)
3. Optional: set the six env ids on Railway (`STRIPE_STARTER_MONTHLY_PRICE_ID`, `STRIPE_STARTER_ANNUAL_PRICE_ID`, `STRIPE_PRO_MONTHLY_PRICE_ID`, `STRIPE_PRO_ANNUAL_PRICE_ID`, `STRIPE_GROWTH_MONTHLY_PRICE_ID`, `STRIPE_GROWTH_ANNUAL_PRICE_ID`) to the printed ids. Not required: checkout finds the new prices by lookup key. If an env id still points at an old price, checkout ignores it (its amount does not match the site) and uses the lookup key.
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

| Plan | Target | Normal month | Worst month (every cap used) |
|---|---|---|---|
| Free | $1 | about $0.86 | about $1.09 |
| Starter | $8 | about $7.84 | about $13.00 |
| Pro | $20 | about $20.02 | about $35.10 |
| Growth | $35 | about $34.42 | about $54.90 |

The Anthropic dollar caps (`ai_cost_usd`) are enforced by the usage meter. The assistant-check and image numbers are counted from the caps and assumed unit prices (`ENGINE_CHECK_USD` $0.02, `IMAGE_USD` $0.04): confirm them against the real invoices after one month. The "normal month" Anthropic figures for Pro and Growth are estimates, not measurements (Starter's is measured at about $3.20 on one paying brand).

Not included here: marketing cost per customer (CAC), payment fees (about 2.9% + $0.30 per charge) and support.

## Things to test after deploy (not done in the PR)

- Free account end to end on staging or production: sign up, finish setup, "Start free", first weekly check, first blog post, a blocked action showing the upgrade message.
- Upgrading Free to Starter through checkout, and a Shopify store moving from a Free listing to Starter.
- Anthropic model routing against the live API (cheaper model on the free plan and on routine paid work). It is covered by unit tests only.
