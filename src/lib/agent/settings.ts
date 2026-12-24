import { promiseFor } from "@/lib/plan-limits"
import { db } from "@/lib/db"

// Per-user agent settings, kept as JSON on a single MockActivity row
// (type "agent_settings") — the schema has no migrations directory.
export type AgentSettings = {
  /** "Email me the weekly briefing" for THIS brand (Settings → Your business). Unset = the default in lib/email-rules.ts weeklyEmailDefault: on for a paying brand and a founder's first brand, off for a founder's extra brands. */
  weeklyEmail?: boolean
  webPersonEmail?: string
  /** WordPress connector, set when the plugin checks in with its key. */
  wp?: {
    siteUrl: string; restUrl: string; version: string; connectedAt: string; lastSeenAt?: string
    /** The key version the site holds (= `wpKey.v` when it connected; none = 0). */
    keyV?: number
    /** true = the site still holds a key made from the earlier server secret (lib/connector/keys.ts); none = not on record yet. */
    legacy?: boolean
  }
  /** WordPress connection key version: goes up by one each time the owner taps "Reset the connection key". None = 0, the key every site got before resets existed. */
  wpKey?: { v: number; at: string }
  bingPlacesDone?: string // ISO date the owner said it's done
  appleConnectDone?: string
  reviewLink?: string // owner-supplied fallback when Google doesn't return one
  /** Customer questions tracked weekly across the four AIs. */
  questions?: string[]
  /** Extra locations (Pro: up to 3 including the main one). */
  locations?: Location[]
  /** Social/review profile URLs the owner confirmed or added. */
  profiles?: string[]
  /** Bing Webmaster Tools API key, encrypted (see lib/checks/bing-webmaster). */
  bingKeyEnc?: string
  bingSite?: string
  /** Webflow / Shopify / Wix connection (WordPress uses `wp`). */
  site?: import("@/lib/connector/types").SiteConnection
  /** The Shopify store this website was installed from. Kept after an uninstall, so a reinstall finds the same website and the account is never offered Stripe (lib/connector/shopify-attach.ts). */
  shopifyShop?: string
  /** What the Shopify install copied from the store onto the profile, so shop/redact can erase exactly that (lib/connector/shopify-redact-rules.ts). */
  shopifyCopied?: import("@/lib/connector/shopify-redact-rules").ShopifyCopied
  /** The Wix app instance (one install of the Agent Winnie app on one Wix site) this website is linked to. Kept after the app is removed, so a reinstall finds the same website (lib/connector/wix-attach.ts). */
  wixInstance?: string
  /** The Agent Winnie script (/tag.js) ran on the owner's own site: last page load seen (lib/connector/script.ts). */
  tagSeen?: { at: string; host: string | null }
  /** Last "Check it's installed": was the script in the homepage HTML. */
  tagCheck?: { at: string; inHtml: boolean; reachable: boolean }
  /** Free plan: what this month's one finished piece is (default blog). Chosen on the Reports page (api/plan/free-piece). */
  freePiece?: "blog" | "social"
  /** Pro: publish blog posts without asking (only drafts with no [placeholders]). */
  autoPublishPosts?: boolean
  /** What one new customer is worth: my estimate until the owner edits it (lib/customer-value.ts). */
  /** Owner-set expected value of one lead (customer value x close rate, lib/ad-strategy/economics.ts); sent as `value` on lead events. Never estimated. */
  leadValue?: { amount: number; currency: string }
  /** Owner-set economics for the ad plan (lib/ad-strategy/economics.ts): margin gives break-even ROAS; never estimated. */
  economics?: { marginPct?: number; closeRatePct?: number; customerValue?: number; /** Owner figures for CAC/LTV/payback (lib/customer-value-rules.ts) and the promotion floor (lib/calendar/promos.ts). Never estimated. */ monthlyRevenue?: number; monthlyChurnPct?: number; newCustomers30?: number; adSpend30?: number; marginFloorPct?: number }
  customerValue?: { amount: number; source: "estimate" | "owner"; basis?: string; at: string }
  /** ROAS: telling Google / Meta about won sales, owner opt-in per platform (lib/roas/uploads.ts). */
  roas?: { uploads?: import("@/lib/roas/payloads").UploadSettings & { googleActionName?: string | null; ga4Import?: { resourceName: string; name: string; primary: boolean } | null; at?: string } }
  /** Growth: GA4 + Meta Pixel the agent set up on the site (lib/tracking.ts). */
  tracking?: import("@/lib/tracking").Tracking
  /** How the business sounds: three options learned from the owner's own words + their choices (lib/voice.ts). */
  voice?: import("@/lib/voice").Voice
  /** What I do without asking (lib/agent/autopilot.ts). Blog/Google posts use autoPublishPosts. */
  autopilot?: Autopilot
  /** Banned words, mandatory hashtags/disclaimers, "always say" items, enforced in every writer (lib/guardrails.ts). */
  guardrails?: import("@/lib/guardrails").Guardrails
  /** Logo, colours and font read from the site, or set by the owner (lib/brand-kit.ts). */
  brand?: import("@/lib/brand-kit").BrandKit
  /** Google permissions granted on the last consent screen (lib/google-scopes.ts). Unset on connections made before 2026-11-29. */
  googleScopes?: string[]
  /** One-time note for the Social thread (the result of the last connect). */
  socialNote?: string
  /** When the owner last opened "What's working" (the briefing card shows weekly until then). */
  insightsSeenAt?: string
  /** The first-visit moment: the AI answer shown once, and when the owner saw it (lib/agent/first-answer.ts). */
  firstAnswer?: import("@/lib/agent/first-answer").FirstAnswer
  /** How social images look: the owner's photos with AI-made ones filling the gaps, only their photos, or their Canva template (lib/post-images.ts). */
  images?: import("@/lib/post-images").ImageSettings
  /** Guided first-run setup (lib/agent/setup.ts). */
  setup?: import("@/lib/agent/setup").SetupState
  /** Approvals that wait for a connection (lib/needs.ts): never lost, sent as planned once it's connected. */
  waiting?: import("@/lib/needs-rules").Waiting[]
  /** "Skip for now" on the Tracking & Setup next-step card (connection keys). */
  connectSkipped?: string[]
  /** "Where should I run your ads?" (Ads page): only the chosen platform's connect card shows. */
  adsPlatforms?: { choice: import("@/lib/needs-rules").AdsChoice; at: string }
  /** Brand library (Drive / Dropbox links): the video picked for the next post, a one-time note (lib/library). */
  library?: import("@/lib/library/types").LibrarySettings
  /** Retired 2026-11-27 (the old dashboard v2 flag); kept so stored settings still parse. */
  dashV2?: boolean
  /** "Auto-approve and post": the owner accepted the warning (lib/agent/auto-approve.ts). Unset = off. */
  autoApprove?: { acceptedAt: string; version: string; consentId: string }
  /** Customer emails: the mailing address in every footer. (Older rows may still carry `sender`/`method` from the retired own-domain and mailbox sending; nothing reads them.) */
  emailOutreach?: { address?: string; at?: string }
  /** Niche check per competitor host (lib/competitor-relevance.ts). */
  competitorRelevance?: Record<string, { ok: boolean; why?: string; at: string }>
  /** Does a niche post fit the business (lib/niche-fit.ts), per NicheItem id. */
  nicheFit?: Record<string, { ok: boolean; at: string }>
  /** Instagram hashtags looked up per IG account (Meta allows 30 unique a week; lib/social/meta-insights.ts). */
  igHashtags?: Record<string, import("@/lib/social/meta-insights").HashtagLog>
  /** Trustpilot / Tripadvisor rating tasks still running at DataForSEO, collected on the next check (lib/checks/ratings.ts). */
  ratingTasks?: Partial<Record<"trustpilot" | "tripadvisor", { id: string; key: string; at: string }>>
  /** Hook lines written for social ideas, per idea title (lib/workspace/research.ts). */
  ideaHooks?: Record<string, { hook: string; at: string }>
  /** Hosts the owner marked "Not a competitor". */
  competitorsDismissed?: string[]
  /** Billing add-ons, written by the Stripe webhook: extra ad accounts on top of Growth's 1 (lib/ad-accounts.ts). */
  billing?: { extraAdAccounts: number; subscriptionId?: string; at: string }
  /** Usage credits: "Use credits when I run out" (lib/credits.ts). On after the first purchase unless turned off. */
  credits?: { autoUse: boolean; at: string }
  /** Content calendar (lib/calendar): the owner's time zone and the cached "best time to post". */
  calendar?: { timezone?: string; tzAt?: string; /** "owner" = picked on the calendar (else the business address wins). */ tzBy?: "owner"; best?: import("@/lib/calendar/best-time").BestTimes; /** Google posts the owner OK'd on the calendar (GbpPost has no metadata). */ okGbp?: string[] }
  /** The owner's own ad rules (lib/ad-rules) and when the daily check last ran. */
  adRules?: import("@/lib/ad-rules/engine").AdRule[]
  adRulesRun?: { at: string }
  /** The plan picked before paying (and the scan to finish setup from), restored by any later link (lib/plan-intent.ts). */
  intent?: import("@/lib/plan-intent").PlanIntent
  /** Shareable ad report links + the optional monthly email (lib/ad-report). */
  adReports?: import("@/lib/ad-report/token").ReportLink[]
  adReportMail?: { monthly: boolean; to?: string | null; lastSent?: string | null; at: string }
  /** Research → Keywords "Add to topic plan": phrases the next Topic plan build must consider (lib/clusters.ts). */
  keywordPins?: { keyword: string; at: string }[]
  /** Facts memory: things the owner told me about the business and confirmed (lib/chat/memory.ts; the "Remember this?" chip). */
  facts?: import("@/lib/chat/memory").BusinessFact[]
  /** "What I know from our chats": standing preferences and corrections the owner confirmed (lib/chat/memory.ts). */
  chatMemory?: { notes: import("@/lib/chat/memory").ChatNote[]; at?: string }
  /** What I know about the business beyond the profile: hours, prices, team, policies, key dates. Owner facts win (lib/learning/facts.ts; it also shows the chat facts above in the same list). */
  known?: import("@/lib/learning/facts-rules").FactStore
  /** Last on-demand refresh of keyword data / backlinks (max once a day each). */
  seoData?: { keywordsAt?: string; backlinksAt?: string }
  /** Proof of value (lib/proof): the owner's own hourly rate for the "about N hours of work" line (default $40, a stated assumption), and when the daily proof pass last ran. */
  proof?: { hourlyRate?: number; ranAt?: string }
}

export type Autopilot = {
  reviews?: "ask" | "positive" | "all"
  social?: "ask" | "auto"
  email?: "ask" | "auto"
  ads?: "each" | "budget"
  /** Monthly ad budget cap the owner set, in their billing currency. */
  adBudget?: number
  at?: string
}

export type Location = { id: string; name: string; street: string; city: string; state?: string; zip?: string; phone?: string; hours?: string }

const TYPE = "agent_settings"

export async function getAgentSettings(userId: string): Promise<AgentSettings> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: TYPE }, orderBy: { createdAt: "desc" } })
  return (row?.metadata as AgentSettings | null) ?? {}
}

export async function saveAgentSettings(userId: string, patch: Partial<AgentSettings>): Promise<AgentSettings> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: TYPE }, orderBy: { createdAt: "desc" } })
  const next = { ...((row?.metadata as AgentSettings | null) ?? {}), ...patch }
  for (const k of Object.keys(next) as (keyof AgentSettings)[]) if (next[k] === undefined) delete next[k]
  if (row) await db.mockActivity.update({ where: { id: row.id }, data: { metadata: next as object } })
  else await db.mockActivity.create({ data: { userId, type: TYPE, title: "Agent settings", metadata: next as object } })
  return next
}

/** Pro and Growth cover 3 locations in total (the main business + 2). */
export const maxExtraLocations = (plan: string) => promiseFor(plan).locations - 1 // lib/plan-limits.ts
