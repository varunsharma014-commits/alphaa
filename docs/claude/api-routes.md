# API routes inventory

_Moved out of CLAUDE.md on 2026-12-02 to keep every session's context small. Unchanged text; CLAUDE.md links here._

## 7. API Routes Inventory

| Method | Path | Auth | What it does |
|---|---|---|---|
| POST | `/api/scan` | Public | Public visibility scan — runs Claude audit + AI engine scan + OG fetch in parallel; stores `ScanLead` |
| GET | `/api/scan/result` | Public | Poll for scan result by `scanId` |
| POST | `/api/dashboard/scan` | Clerk | Authenticated dashboard scan — saves `Audit` + `AiEngineResult` records |
| POST | `/api/crawl` | Clerk | Crawls user's `websiteUrl`, saves `CrawlResult` |
| GET | `/api/crawl/latest` | Clerk | Returns most recent `CrawlResult` for user |
| GET/POST | `/api/competitors` | Clerk | List competitors (GET) or analyze + save new competitor (POST) |
| GET/PUT/DELETE | `/api/competitors/[id]` | Clerk | Get, update, or delete single competitor |
| POST | `/api/content-gaps` | Clerk | Run content gap analysis vs a competitor URL, save `ContentGap` |
| POST | `/api/gbp/generate` | Clerk | Generate a GBP post draft with Claude, save as `GbpPost` status=draft |
| POST | `/api/gbp/generate-month` | Clerk | Bulk generate a month of GBP posts |
| GET | `/api/gbp/posts` | Clerk | List GBP posts for user |
| GET/PUT/DELETE | `/api/gbp/posts/[id]` | Clerk | CRUD single GBP post |
| POST | `/api/gbp/posts/[id]/publish` | Clerk | Publish draft post to GMB API |
| POST | `/api/gbp/reviews/[id]/reply` | Clerk | Post AI-generated reply to a GMB review |
| GET | `/api/integrations/google/connect` | Clerk | Generate Google OAuth URL + redirect |
| GET | `/api/integrations/google/callback` | Public (state-validated) | Handle OAuth callback, store tokens |
| POST | `/api/integrations/google/disconnect` | Clerk | Delete Integration record |
| GET | `/api/integrations/google/status` | Clerk | Return integration status + selected properties |
| GET | `/api/integrations/google/properties` | Clerk | List available GA properties + GSC sites + GMB locations |
| POST | `/api/integrations/google/save-properties` | Clerk | Save selected GA/GSC/GMB property IDs |
| POST | `/api/integrations/sync` | Clerk or internal header | Sync GSC keywords + GA snapshot + GMB reviews |
| POST | `/api/schema/generate` | Clerk | Generate JSON-LD schema markup with Claude, save `SchemaMarkup` |
| GET | `/api/schema/latest` | Clerk | Return most recent `SchemaMarkup` for user |
| POST | `/api/stripe/checkout` | Clerk | Create Stripe Checkout session for subscription |
| POST | `/api/stripe/portal` | Clerk | Create Stripe Customer Portal session |
| GET | `/api/stripe/trial-status` | Clerk | Return trial days remaining + subscription status |
| POST | `/api/user/onboarding-complete` | Clerk | Mark `onboardingCompleted = true` |
| GET | `/api/reports` | Clerk | List reports for user |
| POST | `/api/concierge` | Clerk | Retired 2026-11-18 (returns 410). `/dashboard/concierge` shows "no longer offered" |
| POST | `/api/sandbox/ask` | Clerk | Live multi-engine question. Rate-limited via `sandbox_query` activity rows; persists verdicts as `sandbox_result` rows (evidence source) |
| POST | `/api/webhooks/clerk` | Svix-verified | Handle Clerk user lifecycle events |
| POST | `/api/webhooks/stripe` | Stripe-verified | Handle Stripe billing events |
| GET | `/api/cron/weekly` | Bearer token | Generate weekly reports + send emails |
| GET | `/api/cron/gbp-posts` | Bearer token | Draft GBP posts on the plan's schedule (auto-publish only for Pro + `autoPublishPosts`) |
| GET/POST | `/api/credits` | Clerk | Credit balance, packs, costs, Shopify/comped flags (GET); "Use credits when I run out" switch (POST `{ autoUse }`) |
| POST | `/api/stripe/credits` | Clerk | One-time Checkout for a credit pack `{ pack: 50|120|300 }` (not for Shopify-billed or comped) |
| GET | `/api/usage` | Clerk | The owner's "This month" usage vs what the plan includes (lib/quotas.ts ownerUsage) |
| GET | `/api/cron/usage-alert` | Bearer token | Hourly; one founder email a day at 80%+ of a brand's AI ceiling or the platform budget |
| GET/POST | `/api/workspace/calendar` | Clerk | Content calendar items + best times for a range (GET); move one item / save the owner's time zone (POST) |
| GET | `/api/cron/due` | Bearer token | Every 10 min: due Google listing posts and calendar-scheduled emails (lib/calendar/due.ts) |
| GET/POST | `/api/team` | Clerk | Team list + seats + own role (GET); invite / role / remove / resend (owner, admin), briefing opt-in, leave (POST) |
| POST | `/api/team/accept` | Clerk (real login) | Accept a signed invite; the login's verified email must match |
| GET | `/api/team/open?id=` | Clerk (real login) | Open a brand the login is an active member of, then /dashboard |

---
