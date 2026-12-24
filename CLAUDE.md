# CLAUDE.md — Alphaa Codebase Reference

> **Read `docs/working-rules.md` first** (how to work, Varun's decisions, open items) and `docs/voice-guide.md` before writing any copy. Two machines work on this repo: pull before every task.

> **The guides in `docs/marketing-tree/coverage/` are the rules for all marketing work** (Varun, 2026-12-21: "our holy guides. We will follow them"). Before building or changing anything that writes, draws, posts, audits or advertises, read the matching guide and follow it. If code, copy or a public page disagrees with a guide, the guide wins: fix the code or page. Only Varun's own later decision overrides a guide; then update the guide in the same commit. Never pad to the guide with invented facts.
> 01 AEO · 02 SEO · 03 content, copy, brand · 04 social, video, community · 05 paid ads · 06 email · 07 local, reviews, PR · 08 web, CRO, analytics · 09 hooks · 10 social channels (how often, per platform) · 11 images · 12 ad creatives · 13 ad headlines · 14 ad copy · 15 blog topics · 16 AEO topic clusters · 17 website technical checks

> **Detail lives in `docs/claude/`.** This file keeps the rules that apply to every task. Before working in an area below, read its doc first — nothing was deleted, only moved. A "§5", "§6" or "§7" reference elsewhere may point at a part that now lives in one of these files:
> - `docs/claude/env-vars.md` — adding, renaming or debugging an env var, or a deploy that fails on config
> - `docs/claude/cron-jobs.md` — touching anything in `src/app/api/cron/` or a scheduled job
> - `docs/claude/retention-and-onboarding.md` — checkout, first run, lifecycle emails, cancel/pause/dunning/win-back, proof of value, `src/lib/proof/`, `src/lib/retention/`, `src/lib/learning/`, ratings, or the weekly email
> - `docs/claude/workspace-shell.md` — any page inside the logged-in workspace, navigation, the dashboard home, or the ⌘K chat panel
> - `docs/claude/voice-autopilot-worklog.md` — the agent voice, autopilot, approvals, or the live work log
> - `docs/claude/teams-and-chat.md` — `src/lib/team/`, roles/permissions, or `src/lib/chat/`
> - `docs/claude/webhooks.md` — Stripe, Resend or any other incoming webhook
> - `docs/claude/api-routes.md` — adding or finding an API route
> - `docs/claude/workspace-design-system.md` — building or restyling UI with `components/workspace/ds/`

> **Name (2026-12-09): the product is "Agent Winnie", the agent calls itself "Winnie"** ("I'm Winnie"). Renamed from Alphaa (name conflict). Main domain agentwinnie.ai (agentwinnie.com forwards); alphaa.app forwards there once the domain move is done. Internal identifiers keep "alphaa" on purpose (cookies, Stripe lookup keys and metadata, events, file and folder names, the repo, Railway service): customers never see them and renaming them logs people out. The Shopify, Wix and Webflow app surfaces (`api/connect/{shopify,wix,webflow}`, `app/wix`, `lib/connector/{shopify,wix,webflow}*`, `brand/apps/`) keep "Alphaa" until each store approves the app, then switch. Never write "Alphaa" in new customer copy.

## Rule books (read before writing copy, emails, ads, posts or images)

The rules live in one place: `growth-ops/playbook/`. A read-only copy sits in `docs/playbook/` on our own machines only. It is git-ignored because this repo is public: never commit it. If it is missing, run the refresh command below.
- Read `docs/playbook/INDEX.md` first; it says which file covers what (email.md, voice.md, hooks.md, facts.md, legal.md, images.md, ads.md).
- Never edit `docs/playbook/` here. Change the rule in growth-ops, then refresh: `bash ~/growth-ops/playbook/vendor-playbook.sh <this repo> agent-winnie`.
- Check the copy is current: add `--check` to that command (exits 1 and prints STALE when it is behind).
- Changing live email copy or an AI writer prompt still needs Varun's review first.

## 1. Project Overview

Agent Winnie is an AI marketing agent that runs a business's **entire marketing**, not just SEO (Varun, 2026-12-10): social content, SEO and AI search (ChatGPT, Gemini, Claude, Perplexity), blog content, Google Business Profile posts, reviews (replies and requests), email campaigns (written here, sent from the customer's own email platform), lead tracking, growth strategy, tracking and technical setup, and ads (Google and Meta, early access). Homepage line: "Your entire marketing, run by Agent Winnie." Never describe the product as only local SEO or an SEO-agency replacement. Under the hood this includes visibility audits (anonymous public scan + authenticated dashboard scan), website crawling, schema markup, competitor and content gap analysis, rank tracking via Google Search Console, and weekly reports. Paid plans (owner decision 2026-11-26, max 3 plans; prices changed 2026-12-04 from $99 / $499 / $799, which stay in `LEGACY_PLAN_PRICES` only so a store listing that still charges them maps to the right plan; annual = 15% off, `ANNUAL_DISCOUNT_PERCENT`; 30-day money-back on the first payment, `REFUND_LINE` in `lib/offer-copy.ts`, shown beside the price on /pricing, the homepage plans, /signup, the pay step and /dashboard/upgrade): **Starter** $29/month ($24/mo billed yearly, $290/yr) = the weekly marketing basics (changed 2026-12-24, no paid plan is AI search only): weekly AI checks (ChatGPT, Gemini, Claude, Perplexity), 10 customer questions/week, wrong-fact corrections, NAP/profile/Bing checks, website fixes, 4 AI-answer blog posts/month, ONE social post and ONE Google post a week, replies drafted to every review, content gaps, weekly briefing, 1 location (gate `hasMarketing` in `lib/billing.ts`; Pro-only stays `hasPro`); **Pro** $79/month ($66/mo yearly, $790/yr) = everything except ads: Starter + social media (branded-image posts, one-tap publish, direct posting as platforms approve), Google Business Profile posts (2/week, 3 social posts/week), review replies + review requests, email campaigns, lead tracking, 8 blogs/month, 20 questions, up to 3 locations, auto-approve; **Growth** $199/month ($166/mo yearly, $1,990/yr) = Pro + Google AND Meta ads for 2 ad accounts IN TOTAL (changed 2026-12-24; was 1), up to 5 locations, +$49/month per additional ad account, Google or Meta (`EXTRA_AD_ACCOUNT_PRICE`, $41/mo yearly = $490/yr; was $200; the "Extra ad account" Stripe add-on, see §10 rule 16 and "Extra ad accounts" in §6; nothing sold while Growth is early access). Growth is an early-access waitlist (no checkout) until ads are approved: `GROWTH_ON_SALE` / `NEXT_PUBLIC_GROWTH_ON_SALE` in `src/lib/growth.ts`, button `GROWTH_CTA` "Join early access" → the in-page waitlist form (`components/common/GrowthWaitlist.tsx`; on /start a `form` block in the chat, chip action `growth-waitlist`; both POST `/api/growth/waitlist`). Homepage + /pricing cards run Growth → Pro (Recommended) → Starter with a Monthly/Annual toggle (`pricing-data.ts` `plans`, `components/marketing/home/HomePlans.tsx`). Full Service ($299) and the $149 setup are retired from sale (never had subscribers); `fullservice` rows still read as Pro-level. Plan prices live in `src/lib/constants.ts` `PLAN_PRICES`, feature lists in `src/lib/plan-features.ts`. There is no free trial — the free public scan is the trial (decided 2026-09-24).

---

## 2. Tech Stack

| Layer | Package / Version |
|---|---|
| Framework | Next.js ^15.5.29 (App Router) |
| Language | TypeScript ^5 |
| Auth | @clerk/nextjs ^7.3.7 |
| Database | PostgreSQL via Prisma ^7.10.1 + @prisma/adapter-pg ^7.10.1 |
| AI — primary | @anthropic-ai/sdk ^0.97.1 |
| AI — scan | openai ^6.39.0 (GPT-4o-mini + Perplexity via OpenAI-compat) |
| AI — scan | @google/generative-ai ^0.24.1 (Gemini 1.5 Flash) |
| Payments | stripe ^22.1.1 |
| Email | resend ^6.12.3 + @react-email/components ^1.0.12 |
| PDF | @react-pdf/renderer ^4.5.1 |
| Google APIs | googleapis ^172.0.0 |
| Crawler | cheerio ^1.2.0 |
| UI primitives | @radix-ui/* (accordion, dialog, progress, select, separator, switch, tabs, tooltip) |
| Icons | lucide-react ^1.16.0 |
| Styling | Tailwind CSS ^3.4.1 + tailwind-merge ^3.6.0 + clsx ^2.1.1 |
| Validation | zod ^4.6.7 |
| Toast | sonner ^2.0.7 |
| Webhooks | svix ^1.94.0 (Clerk webhook verification) |

---

## 3. Project Structure

```
alphaa/
├── prisma/
│   ├── schema.prisma          # All DB models
│   ├── migrations/            # Migration history
│   └── config.ts              # prisma.config.ts — datasource from DATABASE_URL
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root layout — ClerkProvider, Toaster, fonts
│   │   ├── globals.css        # CSS vars, glass-card, btn-orange, btn-ghost, .dot-grid, .serif-italic, .mono
│   │   ├── (auth)/            # /login, /signup — Clerk catch-all routes
│   │   ├── (marketing)/       # /, /pricing, /how-it-works, /scan, /scan/results, /case-studies, /terms, /privacy, /refer
│   │   ├── (dashboard)/       # /dashboard/* — requires auth
│   │   │   └── dashboard/
│   │   │       ├── page.tsx         # Home/overview
│   │   │       ├── visibility/      # AI engine status
│   │   │       ├── keywords/        # Search rankings (GSC)
│   │   │       ├── audit/           # Website issues (crawl)
│   │   │       ├── speed/           # Page speed
│   │   │       ├── posts/           # GBP posts
│   │   │       ├── reviews/         # GMB reviews
│   │   │       ├── content-plan/    # Content calendar
│   │   │       ├── content-gaps/    # Topic ideas vs competitors
│   │   │       ├── competitors/     # Competitor tracker
│   │   │       ├── reports/         # Reports history
│   │   │       └── settings/        # User settings + Google integration
│   │   ├── onboarding/        # Post-signup onboarding flow
│   │   └── api/               # All API routes (see §7)
│   ├── components/
│   │   ├── layout/
│   │   │   ├── DashboardSidebar.tsx
│   │   │   ├── DashboardTopBar.tsx
│   │   │   ├── MarketingNav.tsx
│   │   │   └── Footer.tsx
│   │   └── common/
│   │       ├── GlassCard.tsx
│   │       ├── HeadlineWithSerif.tsx
│   │       ├── MonoNumber.tsx
│   │       ├── OrangePillButton.tsx
│   │       ├── ScoreRing.tsx
│   │       └── SectionLabel.tsx
│   ├── emails/                # React Email templates
│   │   ├── WelcomeEmail.tsx
│   │   ├── WeeklyReportEmail.tsx
│   │   ├── AuditResultsEmail.tsx
│   │   └── PaymentFailureEmail.tsx
│   ├── lib/
│   │   ├── db.ts              # Prisma singleton (PrismaPg adapter)
│   │   ├── claude.ts          # Anthropic client + buildAuditPrompt()
│   │   ├── ai-engines.ts      # scanAllEngines() — Claude/GPT/Gemini/Perplexity in parallel
│   │   ├── crawler.ts         # crawlWebsite() — Cheerio-based site spider
│   │   ├── schema-generator.ts # generateSchemaMarkup() — Claude → JSON-LD
│   │   ├── competitor-analyzer.ts # analyzeCompetitor() — crawl + Claude
│   │   ├── content-gaps.ts    # analyzeContentGaps() — Claude
│   │   ├── gbp-poster.ts      # generateGbpPost() + postToGmb()
│   │   ├── google.ts          # OAuth2 flow, token refresh, getAuthenticatedClient()
│   │   ├── ga.ts              # Google Analytics data fetching
│   │   ├── gsc.ts             # Google Search Console keyword rankings
│   │   ├── gmb.ts             # GMB review fetching
│   │   ├── stripe.ts          # Stripe singleton (lazy), STRIPE_PRICE_IDS
│   │   ├── email.ts           # Resend wrappers (sendWelcomeEmail, etc.)
│   │   ├── resend.ts          # Low-level Resend sendEmail()
│   │   ├── engine-evidence.ts # getEngineEvidence() — merges weekly/scan/sandbox evidence per engine
│   │   ├── scan-insights.ts  # business profile, mention extraction, loss estimate, SERP
│   │   ├── constants.ts       # PLANS, PLAN_NAMES, PLAN_PRICES, SUPPORT_EMAIL
│   │   └── utils.ts           # cn(), formatCurrency(), formatDate(), slugify(), truncate()
│   └── types/
│       ├── user.ts            # AppUser interface
│       ├── audit.ts           # AuditResult, AuditIssue, IssueSeverity, AiSearchStatus
│       └── scan.ts            # ScanInput, ScanResult
├── next.config.mjs            # images.domains: clerk CDN
├── tailwind.config.ts
├── prisma.config.ts
├── tsconfig.json
└── package.json
```

---

## 4. Database Schema Summary

All models use `String @id @default(cuid())`. Cascade deletes on all child → User FK relationships.

| Model | Key Fields | Notes |
|---|---|---|
| **User** | clerkId (unique), email, businessName, businessType, city, state, zip, websiteUrl, voiceDescription, topicsToAvoid, onboardingCompleted, onboardingStep, stripeCustomerId, stripeSubscriptionId, subscriptionStatus, plan, trialEndsAt | Central entity; all others FK to this |
| **Audit** | userId, visibilityScore (Int), issues (Json), competitorInsight, aiSearchStatus (Json), rawResponse | Created by the dashboard audit scan |
| **AiEngineResult** | auditId, engine, query, response, appeared, position, snippet | Per-engine results within an Audit |
| **Integration** | userId (unique — one per user), accessToken, refreshToken, expiresAt, gaPropertyId, gscSiteUrl, gmbAccountId, gmbLocationId | Google OAuth tokens + selected properties |
| **KeywordRanking** | userId, query, clicks, impressions, ctr, position, date | Synced from GSC |
| **AnalyticsSnapshot** | userId, sessions, pageViews, bounceRate, avgSessionDuration, organicSessions, topPages (Json), trafficSources (Json), date | Synced from GA |
| **GmbReview** | userId, reviewId, authorName, rating, comment, reply, publishedAt | Unique on (userId, reviewId) |
| **CrawlResult** | userId, url, pagesScanned, issues (Json), schemaFound (String[]), schemaMissing (String[]), metaIssues (Json) | Output of crawlWebsite() |
| **Competitor** | userId, url, name, crawlData (Json), analyzedAt | crawlData includes aiSummary field |
| **ContentGap** | userId, competitorUrl, gaps (Json array of GapItem), summary | Claude-generated content gap analysis |
| **GbpPost** | userId, content, postType (UPDATE/OFFER/EVENT), status (draft/posted/failed/scheduled), gmbPostId, postedAt, scheduledFor | status "draft" until published to GMB |
| **SchemaMarkup** | userId, schemas (Json array of SchemaItem) | Generated JSON-LD, multiple types per record |
| **WeeklyReport** | userId, postsPublished, reviewsNew, visibilityDelta (Json), keywordMovers (Json), summary, emailSent | Created by /api/cron/weekly |
| **ScanLead** | email, businessName, businessUrl, visibilityScore, issues (Json), aiSearchStatus (Json), city, ogData (Json), engineResponses (Json), converted, userId? | Public scan results — no auth required |
| **MockActivity** | userId, type, title, description, metadata (Json) | Demo/placeholder activity feed |
| **Report** | userId, auditId?, type, pdfUrl, sentAt | Report records (PDF generation) |
| **TeamMember** | brandId (User.id), clerkId?, email (lowercased), name, role (admin/publisher/reviewer/creator), status (invited/active/removed), briefing, invitedBy, invitedAt, acceptedAt | Teams (2026-11-28). Unique (brandId, email). The owner is the brand's own User row, never a TeamMember. First table added by a migration (see "Teams and roles") |
| **EmailLog** | inbox, kind, status (sent/skipped, plus delivered/opened/clicked/bounced/soft_bounced/complained written by the Resend webhook), reason, subject, userId?, meta (Json), createdAt | Every email we send or hold (2026-11-30, lib/email-gate.ts): the shared per-inbox frequency cap reads it. No relation to User (leads have no row) |

---

## 5. Environment Variables → `docs/claude/env-vars.md`

**Read `docs/claude/env-vars.md` before** adding, renaming or debugging an env var, or a deploy that fails on config.

## 6. Key Architectural Patterns

### Authentication
- Clerk is the sole auth provider. `ClerkProvider` wraps the root layout.
- `src/middleware.ts` uses `clerkMiddleware` + `createRouteMatcher`. Everything except the public routes list is protected via `auth.protect()`.
- Public routes: `/`, `/pricing`, `/how-it-works`, `/case-studies/**`, `/scan/**`, `/login/**`, `/signup/**`, `/terms`, `/privacy`, `/api/scan/**`, `/api/webhooks/**`.
- In API route handlers: `const { userId: clerkId } = await auth()` then `db.user.findUnique({ where: { clerkId } })` to get the internal `User.id`. Never pass `clerkId` directly to child records — always resolve to `user.id` first.

### Database Access
- Single Prisma client singleton exported as `db` from `src/lib/db.ts`. Uses `PrismaPg` driver adapter (not the default Node.js driver).
- Dev hot-reload guard: `globalThis.prisma` caches the instance.
- Always import `db` from `@/lib/db` — never instantiate `PrismaClient` directly elsewhere.

### Server vs Client Components
- All API routes and data-fetching components are Server Components by default (Next.js App Router).
- Interactive components (sidebar active state, forms, buttons with onClick) must have `"use client"` at the top.
- Layout components `DashboardSidebar` and `DashboardTopBar` are client components.
- The root `layout.tsx` has no `"use client"` — it's a Server Component wrapping `ClerkProvider`.

### AI Usage
- All Claude calls go through the singleton in `src/lib/claude.ts` (`anthropic` export).
- Model usage: `claude-sonnet-4-6` for public scans and GBP posts/schema/competitor analysis/content gaps, `claude-opus-4-8` for weekly summaries and cron GBP posts, `claude-haiku-4-5` for AI engine scan check.
- All AI responses expect raw JSON; strip markdown fences before `JSON.parse`. Always have a fallback for parse failures.
- `scanAllEngines()` runs Claude + GPT-4o-mini + Gemini + Perplexity in `Promise.allSettled` — handles missing API keys gracefully with `status: "not_configured"`.

### Google OAuth Flow
- User initiates connect → `/api/integrations/google/connect` → redirect to Google OAuth URL.
- Google redirects to `/api/integrations/google/callback` → exchange code for tokens → upsert `Integration` record.
- State param is base64url-encoded JSON `{ userId: clerkId, nonce }`.
- Token refresh is handled in `getAuthenticatedClient()` in `src/lib/google.ts` — auto-refreshes if token expires within 60 seconds.

### Cron jobs → `docs/claude/cron-jobs.md`

**Read `docs/claude/cron-jobs.md` before** touching anything in `src/app/api/cron/` or a scheduled job.

### Retention, onboarding and proof of value → `docs/claude/retention-and-onboarding.md`

**Read `docs/claude/retention-and-onboarding.md` before** checkout, first run, lifecycle emails, cancel/pause/dunning/win-back, proof of value, `src/lib/proof/`, `src/lib/retention/`, `src/lib/learning/`, ratings, or the weekly email.

### Workspace shell and dashboard home → `docs/claude/workspace-shell.md`

**Read `docs/claude/workspace-shell.md` before** any page inside the logged-in workspace, navigation, the dashboard home, or the ⌘K chat panel.

### Voice, autopilot and the live work log → `docs/claude/voice-autopilot-worklog.md`

**Read `docs/claude/voice-autopilot-worklog.md` before** the agent voice, autopilot, approvals, or the live work log.

### Teams, roles and the chat that acts → `docs/claude/teams-and-chat.md`

**Read `docs/claude/teams-and-chat.md` before** `src/lib/team/`, roles/permissions, or `src/lib/chat/`.

### Webhooks → `docs/claude/webhooks.md`

**Read `docs/claude/webhooks.md` before** Stripe, Resend or any other incoming webhook.

## 7. API Routes Inventory → `docs/claude/api-routes.md`

**Read `docs/claude/api-routes.md` before** adding or finding an API route.

## 8. Shared Components Inventory

### Workspace design system → `docs/claude/workspace-design-system.md`

**Read `docs/claude/workspace-design-system.md` before** building or restyling UI with `components/workspace/ds/`.

### `src/components/layout/`
- **`DashboardSidebar`** — `"use client"`. Fixed 224px (`w-56`) sidebar. Nav groups: Getting Found, Your Reputation, Content, Research. Active state uses `bg-brand-orange/15 text-brand-orange`. Settings and Upgrade Plan links in bottom section.
- **`DashboardTopBar`** — `"use client"`. Receives `AppUser` prop. Shows business name, location, trial countdown badge (amber, only when ≤7 days left). Clerk `<UserButton>` themed orange.
- **`MarketingNav`** — Marketing site navigation.
- **`Footer`** — Marketing site footer.

### `src/components/common/`
- **`GlassCard`** — Wrapper div with `glass-card rounded-2xl p-6`. Props: `hover` (hover border/bg transition), `glow` (hover shadow-glow-sm), `className`, `style`.
- **`HeadlineWithSerif`** — Splits headline into plain text + one `serif-italic text-brand-orange` word. Props: `before`, `serifWord`, `after`, `as` (h1/h2/h3).
- **`MonoNumber`** — Wraps children in `font-geist-mono tabular-nums` span.
- **`OrangePillButton`** — Button or Link. Variants: `primary` (uses `.btn-orange`), `ghost` (uses `.btn-ghost`). Sizes: sm/md/lg. Has loading spinner. Renders `<Link>` if `href` passed, otherwise `<button>`.
- **`ScoreRing`** — SVG circular progress ring. Color: green (≥75), orange (≥50), red (<50). Props: `score`, `size` (default 88), `strokeWidth` (default 7).
- **`SectionLabel`** — `text-xs uppercase tracking-[0.18em] text-brand-orange` span.

### `src/emails/`
- **`WelcomeEmail`** — Sent on user.created. Props: `firstName`, `businessName`, `trialEndDate`.
- **`WeeklyReportEmail`** — Weekly summary with posts, reviews, keyword movers, visibility delta.
- **`AuditResultsEmail`** — Audit results with score + engine found count.
- **`PaymentFailureEmail`** — Payment failure with amount, retry date, update URL.

---

## 9. Styling Conventions

### Color System
Dark, warm palette. Primary background is near-black `#0A0806`. Brand accent is orange `#FF6B1A`.

```
bg-bg-primary   #0A0806   — page background
bg-bg-secondary #13100C   — sidebar, top bar, card surfaces
bg-bg-tertiary  #1F1812   — slightly lighter surface
brand-orange    #FF6B1A   — primary CTA, active nav, accent text
brand-orange-light #FF8845 — hover state
text-white/[opacity] — most text uses white with opacity (white/40, white/60, white/80, white/85)
text-muted / #A8A29E — secondary text color
cream / #F5EDE0 — used for light surface elements
```

Status colors (not in Tailwind config, use standard Tailwind): `text-green-500` (#22C55E), `text-amber-400`, `text-red-500` (#EF4444).

### Typography
- **Sans**: Inter Tight (loaded via Google Fonts). Body text default.
- **Serif italic**: Instrument Serif italic, via `.serif-italic` CSS class or `font-serif` + italic. Used for decorative headline words.
- **Mono**: Geist Mono via `.mono` CSS class or `font-mono`. For numbers and code.

### Component Patterns
- Cards: use `<GlassCard>` or raw `glass-card` CSS class (white/3% bg, white/8% border, backdrop-blur-12px).
- Buttons: `<OrangePillButton>` for CTAs. Raw classes: `.btn-orange` (filled orange pill), `.btn-ghost` (transparent orange border pill).
- Borders: `border-white/[0.06]` for structural dividers, `border-white/[0.08]` for card borders.
- Rounded: `rounded-2xl` for cards, `rounded-full` / `rounded-lg` for buttons and nav items.
- Glow effects: `shadow-glow` (40px), `shadow-glow-sm` (20px), `animate-pulse-glow`.
- Background texture: `.dot-grid` is a fixed radial-gradient dot pattern at 3% opacity — always present via root layout. `.radial-bg` / `bg-radial-warm` for warm gradient backgrounds on marketing pages.
- All transitions default to 200ms.

### Tailwind Usage
- Use `cn()` from `@/lib/utils` for conditional classes (clsx + tailwind-merge).
- Custom Tailwind tokens available: `bg-brand-orange`, `bg-bg-primary`, `bg-bg-secondary`, `bg-bg-tertiary`, `text-muted`, `shadow-glow`, `shadow-glow-sm`, `shadow-card`, `rounded-card` (24px), `font-sans`, `font-serif`, `font-mono`, `text-hero`, `text-section`, `bg-radial-warm`, `bg-radial-hero`, `animate-pulse-glow`, `animate-fade-up`, `animate-spin-slow`.

---

## 10. Important Rules and Gotchas

1. **Never use `clerkId` as the child-record FK.** Always resolve to `user.id` (internal DB ID). Pattern: `auth()` → `clerkId` → `db.user.findUnique({ where: { clerkId } })` → use `user.id`.

2. **Prisma uses PrismaPg adapter — not standard Node.js driver.** The `db` singleton in `src/lib/db.ts` must be used everywhere. Never import `PrismaClient` directly in route files.

3. **Stripe client is lazy-loaded.** Use `getStripe()` or the proxy `stripe` from `@/lib/stripe`. Do not call `new Stripe(...)` inline. `STRIPE_SECRET_KEY` may not exist at build time.

4. **All protected API routes need `export const dynamic = "force-dynamic"`.** Required for routes using `auth()`, `req.headers`, or `cookies()` to prevent Next.js from statically generating them.

5. **Long-running API routes need `export const maxDuration`.** Scan route: 90s. Crawl, schema gen, competitor analysis, content gaps: 60s. Cron routes: 300s.

6. **Cron endpoints are protected by `Authorization: Bearer <CRON_SECRET>` header**, not Clerk. Do not add Clerk auth to cron routes.

7. **Webhook routes (`/api/webhooks/*`) must NOT require Clerk auth.** They are in the public routes list in middleware and verified by their own signature mechanisms (Svix for Clerk, Stripe SDK for Stripe).

8. **`/api/scan` is fully public** (no auth). The `ScanLead` model is used — not `Audit`. Dashboard scans use the `Audit` model and require Clerk auth.

9. **AI response parsing:** Claude is instructed to return raw JSON, but always strip markdown fences before parsing: `.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "").trim()`. Always wrap in try/catch with a fallback.

10. **Google OAuth state param** is base64url-encoded JSON `{ userId: clerkId, nonce }`. Decode with `Buffer.from(state, 'base64url').toString()` on callback.

11. **`Integration` is one-per-user** (`userId @unique`). Use `upsert` when saving, not `create`.

12. **GbpPost `status` flow:** `draft` → `posted` (success) or `failed` (GMB API error). The publish endpoint checks `gmbAccountId` and `gmbLocationId` are set on Integration before calling GMB.

13. **Competitor `crawlData` JSON** stores an extra top-level `aiSummary` field alongside the typed crawl stats — it's not in the Prisma schema's comment type but is stored inline.

14. **`next.config.mjs` allowlists** `img.clerk.com` and `images.clerk.dev` for Next.js Image optimization. Add other image domains there if needed.

15. **There is no free trial, but there is a Free plan** (`plan: "free"`, no card, started from the pay step; limits in `src/lib/plan-limits.ts`; trial removed 2026-09-24; see `/api/stripe/checkout`). `TRIAL_DAYS`, `TrialEndingEmail` and `sendTrialEndingEmail` were deleted on 2026-10-27. `User.trialEndsAt` and the `trialing` status are legacy columns — never gate work on `trialing`.

16. **Plans:** `none` (no plan), `starter`, `pro`, `growth`, plus legacy `fullservice` (retired 2026-11-18, treated as Pro). Gates (plans set 2026-11-26) in `src/lib/billing.ts`: `hasPro(user)` (pro|fullservice|growth|comped) = everything except ads: social, Canva, Google listing posts (gbp-posts cron, `/api/gbp/*`, `approveGbpPost`, week run, draft mode gbp), review replies + review requests (review-drafts cron, `approveReviewReply`, reply route), email (`/api/agent/email*`, Email & Flows), lead tracking (`/api/agent/tracking`, `/api/tag/*`, tracking-health cron), setup social + tracking steps. Aliases `hasEmail`/`hasTracking`/`hasGoogleProfile` = hasPro. `hasGrowth(user)` = `hasAds` (growth|comped): Google Ads, Meta ads, ad budget. Starter = AI search only (visibility scans, questions, checks, site fixes, blog posts, content gaps, competitors, rankings). `PRO_RE` (plan only) for auto-publishing posts and 3 locations. Checkout (`/api/stripe/checkout`) takes `{ purchase: starter|pro|growth, annual, extraAdAccounts? }` and `verifiedPrice()` refuses any price id whose Stripe amount/interval doesn't match `PLAN_PRICES` (monthly, or `annualTotal` for yearly; so after a price change such as 2026-12-04 the six plan price ids on Railway must point at the new Stripe prices, lookup keys `alphaa_<plan>_<monthly|yearly>_2026_12`, BEFORE the code deploys, or checkout answers an error); `verifiedAddonPrice()` does the same for the "Extra ad account" add-on (`EXTRA_AD_ACCOUNT_PRICE`). Always read the plan from `planItem(sub.items)`, never `items.data[0]` (lib/stripe.ts). Shopify Managed Pricing plans/prices are set in the Shopify Partner dashboard, not code (names must contain starter/pro/growth, see Shopify billing). `User.subscriptionStatus` mirrors Stripe statuses: `trialing`, `active`, `cancelled`, plus custom `"none"` default.

17. **`src/lib/resend.ts` vs `src/lib/email.ts`:** `resend.ts` is a low-level `sendEmail({ to, subject, react })` function. `email.ts` is higher-level wrappers (sendWelcomeEmail, etc.) that render React Email templates and call `send()`. Use the typed wrappers in `email.ts` unless you need to send ad-hoc email.

18. **Engine verdicts must come from `getEngineEvidence()`** (`src/lib/engine-evidence.ts`), never from a single source. It merges the weekly Audit, public ScanLeads matched by email, and sandbox results, and returns `found | partial | missing | unknown`. **`unknown` (no data anywhere) must never render as "Not yet"** — "we don't know" and "you're not mentioned" are different claims to a paying customer.

19. **Never interpolate an empty `city` into a prompt or template.** An unset profile city produced "based right here in [City]" in a GBP draft and `Services in | Business` titles. Guard with `city.trim()` and branch the prompt. `containsPlaceholders()` in `src/lib/gbp-poster.ts` gates BOTH the autopilot cron and the manual publish route — bracket text must never reach Google.

20. **Generated schema must not invent facts.** Stored `SchemaMarkup` blocks are only shown, served (`/api/tag/schema`, `/api/schema/latest`), installed (WP push) or handed off through `trustedSchemas()` (lib/schema-generator.ts): older AI-made records (no `checked` flag, "My Business", invented FAQ answers) count as none and get rewritten. `lib/llms-txt.ts` writes only profile facts (no derived services or stock lines). Since 2026-11-28 `schema-generator.ts` `generateSchemaFor(user)` uses NO AI: the business block from the profile + locations + brand-kit logo (`lib/schema/build.ts` `businessLd`: most specific LocalBusiness subtype from the business type, Organization when there's no city), `addressCountry` only from the state/province (never a default), unknown fields omitted, FAQPage only from Q&A really on the site (`extractFaq`), no `sameAs` except own-domain links (`sanitizeNode`), and every block must pass `lib/schema/rules.ts` with zero errors (`onlyValid`) before it's offered. (The old prompt wrote "realistic FAQs" and services = invented facts.)

21. **`user.websiteUrl` is stored WITHOUT a protocol** ("growthturbine.com"). `new URL()` throws on it — this silently broke every crawl and every PageSpeed call. Always normalize with `https://` first (see `crawler.ts` and `lib/pagespeed.ts`).

22. **`POST /api/scan` returns immediately** and runs the pipeline in a background `processScan()` (safe on Railway's persistent process). The client redirects to `/scan/results` and polls. Failures write a fallback so polling always terminates.

23. **The `claude` engine is stored under the `google_ai` key** in `aiSearchStatus` (Audit + ScanLead) for legacy reasons. Every place that renders the key labels it "Claude" (fixed 2026-10-27). Never rename the storage key — existing rows use it.

24. **`src/app/api/audit/` directory exists** but there is no `route.ts` in it at the top level — audits are triggered from `/api/dashboard/scan`. Do not confuse the directory name with a standalone audit endpoint.

25. **One login, many websites (2026-11-12, `src/lib/sites.ts`).** Each website is its own `User` row with its own plan, Stripe customer/subscription, data and crons. Extra websites have `clerkId = "site:<ownerClerkId>:<tag>"` and email `name+as-<tag>@domain` (User.email is unique; no schema change). The open website is the `alphaa_site` cookie (a row id: only the owner's rows, or a brand the login is an active team member of, see "Teams and roles"). **Always import `auth` from `@/lib/auth`** (it swaps `userId` to the open website's clerkId); `realAuth()` gives the real Clerk id (sites API, Clerk webhook, middleware). **Never send mail to `user.email` raw**: the four send functions (`lib/resend.ts`, `lib/email.ts`, `lib/marketing-email.ts`, `lib/connector/mail.ts`) apply `realEmail()`; use `isComped(email)` / `compedEmailWhere()` instead of `FOUNDER_EMAILS.includes`. Switcher = `components/agent/SiteSwitcher.tsx`; API = `/api/sites` (GET list, POST add, DELETE unpaid extra) + `/api/sites/switch`.

---

## 11. Build and Dev Commands

**Dependency audit (2026-11-27):** `npm audit` = 0. `package.json` `overrides` pin `effect` ^3.22.5 (prisma 7.10's @prisma/config pins a vulnerable 3.20) and Next 15's own `postcss` to ^8.5.33 (Next 15.5.29 pins 8.4.31; Next 16 ships 8.5.x). Drop both when moving to Prisma 8 / Next 16.

```bash
# Install dependencies (also runs prisma generate via postinstall)
npm install

# Development server (http://localhost:3000)
npm run dev

# Production build (runs prisma migrate deploy then next build)
npm run build

# Start production server
npm start

# Lint
npm run lint

# Database: generate Prisma client after schema changes
npx prisma generate

# Database: create a new migration
npx prisma migrate dev --name <migration-name>

# Database: apply pending migrations (also runs in npm run build)
npx prisma migrate deploy

# Database: open Prisma Studio
npx prisma studio
```

---

## 12. Legal safety (images, claims, privacy)

All content follows `~/growth-ops/rules/legal-safety.md` (no stock or web images, no invented claims, securities and privacy rules). Read it before adding any page, post or image.

- **No stock, web-sourced or AI-generated images** on the marketing site and blog, and no photos of people (Copytrack claim against growthturbine.com, 2026-11). Brand visuals use the colour system (Varun, 2026-11-26; replaced black & white `brand/mono/`): the orb + "alphaa" wordmark, the site's pastel service tones (Social pink, Ads blue, Content yellow, SEO & AI search green, Email purple), ink #111114 and the final-CTA gradients. Text-only, typography and gradient art only: still no stock, web-sourced or AI photos and no photos of people. Kit, sizes and generators: `brand/color/README.md`; post images: `brand/social/base-color.css` + `brand/social/posts/build.py` (writes `brand/social/posts/color/`). `brand/mono/` and `base-mono.css` are retired (kept only for images already posted).
- **Site mark:** `.v3-orb` (v3.css) in the header (turns slowly, still under prefers-reduced-motion) and footer; favicon/icon/apple-icon/`public/logo.png`/the /og mark come from `node brand/color/make-site-icons.mjs`. The nav label for /services is "Solutions" (URLs and slugs stay /services/... for SEO).
- **Blog covers are generated:** `scripts/blog-covers.mjs` renders a colour-system title cover per post (since 2026-11-26: pastel service-tone block picked by topic → tag → slug hash via `toneFor()`, ink headline, orb + "alphaa"; was black & white) (`public/blog-covers/<slug>.jpg`, Inter OFL fonts, resvg) plus a text-free `_backdrop.jpg`. `src/content/blog/index.ts` sets every post's `meta.image` to its cover (hero, og:image, sitemap, RSS), so posts carry no `image` field; `npm run check:content` rejects one. `npm run build` makes any missing cover; `node scripts/blog-covers.mjs --slug <slug>` regenerates one, `--force` all.
- Page social cards come from the self-rendered `/og` route (colour card, orb mark from `src/app/og/orb.ts`); keep it text-only.

---

## 13. Copy glossary (language audit, 2026-11-30)

One name per thing, in every word a customer reads (app, chat, public pages, system messages). Voice: "I" (the agent), contracted ("I'm", "I'll", "I can't"), plain English, no dashes as punctuation, no invented claims. "We" only for the company on legal pages. `node scripts/check-ui.mjs <files>` flags the retired terms.

| Thing | Say | Never say |
|---|---|---|
| The switch that publishes without asking | **Autopilot** (capital A, only for that consented switch) | auto-approve, auto-publish, "on autopilot" meaning "the agent is working" |
| The Google Business Profile | **Google listing**. A public SEO page may say "Google Business Profile listing" on first mention; the connect step may name it once ("Google calls it your Business Profile") | Google profile, Business Profile, GBP, GMB |
| A post on the listing | **Google post** | Google update, Google listing update, Google profile post |
| What the AIs do (what I measure) | **name you** / "names you" | recommend you, cite, mention (as the measured result) |
| ChatGPT, Gemini, Claude, Perplexity | **the four AIs**; "AI assistants" when speaking generally | AI engines, AI crawlers, search bots |
| The service | **AI search** ("AEO" only on SEO landing pages built for that word) | AI visibility as a product name, "rank on AI" |
| The free public check | **free AI check** | free scan, visibility scan, AI Visibility Scan |
| The weekly email and its archive | **Monday report** / **Monday reports** (sidebar group, page, links; "recap" = month and playback) | weekly briefing, weekly report, Weekly Briefings, plain "Reports" as a label |
| The AI number | **AI answers that name you** "14 of 40" is THE primary number everywhere (`lib/ai-measure.ts`, read by `aiAnswersNow()` in lib/questions.ts: Briefing tile, AI search, Where AI gets its answers, Reports, recap, chat); **AIs that name you** "1 of 4" is the per-AI detail | AI answers naming you, Answers that name you, a bare "35%" as the headline |
| Approved, connection missing | **Approved. Goes out when connected** (`WAITING_TEXT`) | Approved, waiting for a connection |
| A connection that isn't made | **Ready to connect** / "Ready to turn on" | Not connected, Not set up |
| Who the AIs name today | "Who it names today" | "Named instead of you" |
| Competitors | **competitors** | rivals |
| Approving | "your OK" in sentences, **Approve** on buttons, **Stop**, **Delete** | your yes, Hold it, Discard (for a draft) |
| The site / the account | **website** / **business** | brand (for a website) |
| Whoever edits their site | **your web person** | your host, your developer |
| Limits | "what your plan includes", "monthly ad budget", **team members**, credits | team seats |
| The agent | **AI agent** | AI Agent (except in title-case page titles) |
| Next weekly run | "my next check", "my weekly check" | my next pass |

**Plan accuracy**: nothing Pro (review requests, customer emails, lead tracking, competitors, Autopilot, extra locations, ads) is shown beside the Starter $29 price or promised to Starter. Starter = the weekly basics (AI checks, website fixes, 4 blog posts, 1 social post and 1 Google post a week, review replies). The job counts on the pricing cards come from `lib/plan-jobs.ts` (one list, tested by `scripts/test-plan-jobs.ts`). The ad plan line everywhere: "I write your ad plan on Pro. Running the ads comes with Growth." One destination for "See plans": `/dashboard/upgrade` (`?plan=pro` for "See the Pro plan"). The guarantee line always carries "in my weekly checks" (`GUARANTEE_LINE` in `lib/offer-copy.ts`; third-person pages say "in the weekly checks").

**Quiet week (2026-12-01)**: a week where nothing went out gets its Monday note from code, not the model (`lib/agent/weekly-note.ts` `quietWeekNote`, facts `weekly-note-data.ts`): why, plus the ONE action ("2 posts are written and ready for your OK. Approve them and they go out this week." / "Connect your website and I'll publish the 2 pages I've written."); never "nothing went out" or "I will aim to". Used by `/api/cron/weekly`, the quiet briefing email (`quietNote`) and Reports (the newest old-style note is replaced). Test: `npx tsx scripts/test-weekly-note.ts`. Social Studio shows no stat row until there is a post.

**Zero and empty states**: never a bare "0 of 4", "Nothing yet" or "None of the AIs name you". At zero say what I'm doing about it plus one action ("No AI names you yet. That's normal at the start. I'm writing the pages that change it." + "See what I'm writing"). Honest numbers stay; the fraction shows from 1 up.

**Errors** (`lib/errors.ts`, pure + client-safe; `lib/api-error.ts` server): no "Unauthorized", "Bad request", "Failed to…" or provider text reaches a customer. Routes answer `apiError(code, { raw, tag })` → `{ error: <sentence>, code }` and the raw error goes to the server log; codes: signed_out, bad_request, not_found, no_account, role, no_listing, no_website, no_billing, google, google_post, meta, bing, wordpress, site, stripe, write, save, send, connect, offline, busy, unknown. The client shows `friendlyError(data.error ?? data, fallback)`: an owner sentence passes through, anything that reads like code or a provider payload becomes the fallback. Pattern for a new sentence: what happened in "I" voice, what is safe, one next step. Cron and webhook routes keep their machine answers.

**Error pages**: `app/error.tsx` (any page outside the workspace), `app/global-error.tsx` (root layout failed), `app/(dashboard)/error.tsx` and `app/(dashboard)/not-found.tsx` (inside the shell: Try again / Back to my Briefing / "Tell Alphaa" = `askAlphaa()` opens the chat / hi@alphaa.app); `app/(dashboard)/dashboard/[...missing]/page.tsx` sends unknown /dashboard addresses to that not-found. `app/not-found.tsx` = the public 404.

**Cancel screen**: Settings → Plan & billing → "Cancel my plan" shows real counts first (`lib/work-so-far.ts` `workSoFar(user)`: posts written, reviews answered, AI checks run, drafts waiting, AIs naming now; a zero line is left out), then OUR cancel flow (reason → one offer → cancel at period end with undo; `CancelFlow`, see "Keeping customers" in §6). Stripe's page is only for the card and invoices. A failed payment shows a sentence + "Update my card" on the same page.

**Left as is on purpose (OWNER'S OWN WORDING, never rewrite in a copy sweep)**: the homepage hero sentence; the guarantee card "Our Guarantee: … Guaranteed!"; the final CTA "Running a business is hard. Alphaa can help!" on every marketing page; the Autopilot consent declaration in `lib/auto-approve-text.ts` (any change bumps `CONSENT_VERSION` and re-prompts everyone); Terms and Privacy; email templates. `components/layout/DashboardTopBar.tsx` (trial pill), `components/dashboard/SetupHealth.tsx` and `ProgressCard.tsx` were deleted (no importers).
