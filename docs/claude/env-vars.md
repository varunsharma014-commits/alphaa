# Environment variables (full list)

_Moved out of CLAUDE.md on 2026-12-02 to keep every session's context small. Unchanged text; CLAUDE.md links here._

## 5. Environment Variables

All must be set in `.env.local`. Variables not in `.env.local` but required at runtime are noted.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (used by Prisma + PrismaPg adapter) |
| `ANTHROPIC_API_KEY` | Claude API — audits, GBP posts, schema gen, competitor analysis, content gaps, weekly summaries |
| `CLERK_SECRET_KEY` | Clerk server-side auth |
| `CLERK_WEBHOOK_SECRET` | Svix webhook signature verification for Clerk events |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk client-side key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/login` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/signup` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | Post-login redirect |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` | Post-signup redirect |
| `STRIPE_SECRET_KEY` | Stripe server-side billing |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signature verification |
| `STRIPE_STARTER_MONTHLY_PRICE_ID` | Stripe price ID for Starter monthly ($29, + EUR/GBP/AED options) |
| `STRIPE_STARTER_ANNUAL_PRICE_ID` | Stripe price ID for Starter annual ($290/yr = $24/mo) |
| `STRIPE_PRO_MONTHLY_PRICE_ID` | Stripe price ID for Pro monthly ($79, + EUR/GBP/AED options) |
| `STRIPE_PRO_ANNUAL_PRICE_ID` | Stripe price ID for Pro annual ($790/yr = $66/mo) |
| `STRIPE_GROWTH_MONTHLY_PRICE_ID` | Stripe price ID for Growth monthly ($199; not sold while early access) |
| `STRIPE_GROWTH_ANNUAL_PRICE_ID` | Stripe price ID for Growth annual ($1,990/yr = $166/mo) |
| `STRIPE_EXTRA_AD_ACCOUNT_MONTHLY_PRICE_ID` | Growth add-on "Extra ad account", $49/mo (+ EUR 49 / GBP 39 / AED 179 currency options); optional, checkout finds it by lookup key `alphaa_extra_ad_account_monthly_2026_12_24` |
| `STRIPE_EXTRA_AD_ACCOUNT_ANNUAL_PRICE_ID` | Same add-on yearly, $490/yr ($41/mo); lookup key `alphaa_extra_ad_account_yearly_2026_12_24` |
| `STRIPE_CREDITS_50_PRICE_ID` / `_120_` / `_300_` | Usage credit packs, one-time: 50 credits $25, 120 $50, 300 $100 (+ EUR/GBP/AED currency options) |
| `QUOTAS_JSON` | Optional. Overrides any plan quota without a deploy (lib/quota-rules.ts; team seats = kind `team_seat`, field `month`), e.g. `{"pro":{"content_piece:blog":{"month":12}},"*":{"sandbox_question":{"day":80}},"public":{"scan_ip_day":10}}`; `null` removes a period's limit |
| `ORIGINALITY_PROVIDER` | Optional. Originality check provider (lib/originality.ts). Unset/`self` = the self-built check; `copyleaks` / `originality_ai` are reserved for a paid API (not built yet; falls back to self) |
| `AI_DAILY_BUDGET_USD` | Optional (default 20). Platform-wide AI spend per UTC day; at 100% non-essential crons skip, at 80% the founders get one email |

New plan prices (Starter $29, Pro $79, Growth $199; yearly $290 / $790 / $1,990) and the add-on ($49 a month, $490 a year), proposed 2026-12-24, NOT yet created in Stripe: `scripts/stripe-create-prices-dec24.ts` (dry run by default, `--apply` creates; never archives or edits anything) creates them under lookup keys `alphaa_<plan>_<monthly|yearly>_2026_12_24` and `alphaa_extra_ad_account_<monthly|yearly>_2026_12_24`, with `transfer_lookup_key`, metadata `alphaa_plan` / `alphaa_addon` + `interval`. The earlier `…_2026_12` prices at $299 / $599 / $999 and `…_2026_11` at $99 / $499 / $799 (and the $200 add-on) stay in Stripe for existing subscribers and still map to their plan through that metadata. Checkout uses `verifiedPlanPrice()` and the add-on check in `api/stripe/checkout/route.ts`: the env id if the amount matches, else the active price with the lookup key, else it refuses ("This plan isn't available right now", nobody charged). Full order of steps: `docs/pricing-dec24-rollout.md`. The add-on product "Extra ad account" (product metadata `alphaa_addon: extra_ad_account`) was created 2026-11-27. Credit packs too (2026-11-27): product "Alphaa credits" (metadata `alphaa_credits_product: 1`), one-time prices, lookup keys `alphaa_credits_<50|120|300>_2026_11`, metadata `alphaa_credits`. The webhook maps a price to its plan with `planFromPrice()` in `lib/stripe.ts` (env ids, then metadata, then product name). Railway's `STRIPE_SECRET_KEY` is a LIVE restricted key; there is no Stripe test key anywhere (`.env.local` has a placeholder).
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe client-side key |
| `RESEND_API_KEY` | Resend: our own email to our users (welcome, briefing, nurture, invites, alerts). Never customer campaigns: those are handed to the business’s email platform (2026-11-28) |
| `RESEND_FROM_EMAIL` | Sender address (default: hello@alphaa.app) |
| `MAILCHIMP_CLIENT_ID` / `MAILCHIMP_CLIENT_SECRET` | Mailchimp OAuth app (approved customer emails handed to Mailchimp as drafts). Unset = "Coming soon". Redirect URI `https://alphaa.app/api/email/connect/mailchimp/callback` |
| `KLAVIYO_ENABLED` | `0` hides Klaviyo (it connects with the owner's own private key, nothing else needed) |
| `CONSTANT_CONTACT_CLIENT_ID` / `CONSTANT_CONTACT_CLIENT_SECRET` | Constant Contact OAuth app (API v3, rotating refresh tokens). Unset = "Coming soon". Redirect URI `https://alphaa.app/api/email/connect/constantcontact/callback` |
| `BREVO_ENABLED` / `MAILERLITE_ENABLED` / `ACTIVECAMPAIGN_ENABLED` / `KIT_ENABLED` | `0` hides that platform (each connects with the owner's own API key; ActiveCampaign also its API URL) |
| `NEXT_PUBLIC_APP_URL` | Canonical base URL (e.g. https://alphaa.app) — used in OAuth callbacks and email links |
| `GOOGLE_CLIENT_ID` | Google OAuth2 client ID (for GA/GSC/GMB integration) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth2 client secret |
| `OPENAI_API_KEY` | GPT-4o-mini for AI engine scan (optional — scan degrades gracefully if absent) |
| `GEMINI_API_KEY` | Gemini 1.5 Flash for AI engine scan (optional) |
| `PERPLEXITY_API_KEY` | Perplexity for AI engine scan (optional — uses OpenAI SDK compat) |
| `CRON_SECRET` | Bearer token protecting `/api/cron/*` endpoints from unauthorized invocation |
| `STRIPE_FULLSERVICE_MONTHLY_PRICE_ID` | Retired $299/mo Full Service (webhook mapping only; not sold since 2026-11-18) |
| `PAGESPEED_API_KEY` | Optional. Google PageSpeed Insights key (also used for the CrUX History API: enable "Chrome UX Report API" on the same Google project for the 25-week chart). **Without it the keyless quota 429s permanently: the speed page shows its honest failure state and Core Web Vitals say "switched off on my side".** NOT set on Railway as of 2026-11-28. |
| `GEMINI_GROUNDING` | Optional. `1` = Gemini answers with Google Search grounding (thinkingLevel low) and returns cited sources; Google bills grounded searches per query, not on our AI meter. Off by default |
| `AI_OVERVIEWS` | Optional. `0` turns off the weekly Google AI Overview check (DataForSEO results page, on the search + data_usd quotas) |
| `GADS_MANAGER_CUSTOMER_ID` / `GADS_MANAGER_USER_ID` / `GADS_MANAGER_DRY_RUN` | Google Ads agency-style access (docs/ads-agency-access.md): Alphaa's manager account id (turns the manager link path on; prod candidate 6640836362), the brand row whose stored Google Ads sign-in acts for it (default: the Keyword Planner connection), and `1` = invitations/removals sent with validateOnly |
| `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` | DataForSEO API (Basic auth, `lib/dataforseo.ts`): Google results (free scan SERP, discovery, originality, AI Overviews), YouTube results (niche), Google Ads Transparency (ad plan), ratings (listings check). Optional: everything degrades to "not checked" without it |
| `SCRAPECREATORS_API_KEY` | ScrapeCreators (pay-per-use, `lib/scrapecreators.ts`, header `x-api-key`). **Setting it turns on** competitors' Facebook/Instagram + LinkedIn ads (Research → Competitors, ad plan, Ads "Competitor ads I'm watching"); unset = those parts stay hidden and the plan keeps the "Meta only shares political ads" note. Meant for the Instagram trending work too |
| `SCRAPECREATORS_USD_PER_CREDIT` | Optional (default 0.002). What one ScrapeCreators credit counts as on `data_usd` |
| `META_HASHTAG_SEARCH` | `1` = Instagram hashtag search in niche research (set once Meta approves "Instagram Public Content Access"; the token check alone can't see that feature) |
| `META_INSIGHTS_IN_LOGIN` | `1` = the Facebook Login for Business configuration asks for `instagram_manage_insights` + `read_insights`, so Social Studio offers "Reconnect to allow Instagram stats" (lib/social/meta-stats.ts) |
| `SHOPIFY_API_KEY` / `SHOPIFY_API_SECRET` | Shopify app client id + secret (OAuth, callback HMAC, webhook HMAC) |
| `SHOPIFY_APP_HANDLE` | Optional. App handle in the Shopify-hosted Managed Pricing URL (`admin.shopify.com/store/{store}/charges/{handle}/pricing_plans`). Default `alphaa`. |
| `COMPANY_MAILING_ADDRESS` | Physical mailing address in every marketing email footer (CAN-SPAM/CASL). **Unset = the nurture cron and abandoned-checkout email send nothing.** |
| `RESEND_WEBHOOK_SECRET` | Signing secret ("whsec_…") of the Resend webhook → `https://alphaa.app/api/webhooks/resend` (delivered, opened, clicked, bounced, complained). Unset = the route refuses everything and the health page says opens/clicks are not recorded |
| `NO_EMAIL_ADDRESSES` | Optional. Comma-separated addresses that get transactional email only (on top of the reviewer/test patterns in lib/email-rules.ts and the non-founder COMP_ACCESS_EMAILS logins) |
| `AD_REPORT_SECRET` | Optional. Signs shareable ad report links (`/w/ads/<token>`); falls back to `CRON_SECRET`. Changing it kills every live link |
| `LINKEDIN_ADS` | `1` = LinkedIn Ads (promote company Page posts) on, once LinkedIn grants the Advertising API (`r_ads`, `rw_ads`, `r_ads_reporting`). Uses `LINKEDIN_ADS_CLIENT_ID`/`_SECRET`, else `LINKEDIN_CLIENT_ID`/`_SECRET`; `LINKEDIN_ADS_VERSION` (default 202611). Apply: docs/linkedin-advertising-api-application.md |

---

- `WEBFLOW_LISTED` (2027-01-01): set to `1` once Webflow's Marketplace approves the app. Until then the Webflow tile says "Coming soon" to everyone except reviewer logins (`lib/connector/availability.ts`). When it is approved, also set the Webflow entry in `src/content/integrations.ts` back to live. Shopify's tile switches by itself when the listing is public (`SHOPIFY_LISTED` forces it).
