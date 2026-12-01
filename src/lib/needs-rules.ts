// "Ask at the moment of need" (owner decision 2026-11-29). Pure rules, no database, client-safe:
//   needFor(kind, state)    what this item needs that's missing (null = nothing, or not on the plan)
//   essentials(...)         the only three things the setup flow ever asks for
//   pickNextStep(...)       the ONE "Next step" card on Tracking & Setup → Connections
//   adsView(...)            which ad platform's connect card shows, and what "Both" costs
//   waiting list helpers    approvals that wait for a connection (never lost, released on connect)
// Server state lives in lib/needs.ts. Tests: npx tsx scripts/test-needs.ts
import type { PlanTier, SetupStepKey } from "@/lib/agent/setup-order"

/** A piece of work (or a number) the owner just reached. */
export type ItemKind = "social" | "gbp" | "review" | "calls" | "site" | "email" | "leads" | "searches" | "visits"
/** The connection it needs. */
export type NeedKey = "social" | "google" | "site" | "email" | "tracking" | "search" | "analytics"
export type SocialProviderKey = "meta" | "linkedin" | "linkedin_pages"
export type NeedChannel = "facebook" | "instagram" | "linkedin" | "google" | "web" | "email"

export type ConnState = {
  tier: PlanTier
  /** Team role may connect accounts (owner and admins). */
  canConnect: boolean
  /** An active social account. */
  social: boolean
  /** Platforms whose app is approved (connect buttons exist). */
  socialOpen: SocialProviderKey[]
  /** Google listing picked. */
  google: boolean
  /** A site I can publish to (WordPress, Webflow, Shopify, Wix). The custom script alone can't publish. */
  site: boolean
  email: boolean
  /** Lead tracking is on. */
  tracking: boolean
  search: boolean
  analytics: boolean
  /** Google lets me ask for Analytics (still in review for most accounts). */
  analyticsOpen: boolean
  /** Google permission already given but nothing matched: go pick instead of another consent screen. */
  pick?: { listing?: boolean; search?: boolean; analytics?: boolean }
}

/** `back`: how the page the owner is on rides along ("return" = signed by the start route, "from" = an app page with "Back to where I was"). */
export type NeedOption = { label: string; href?: string; topic?: string; channel: NeedChannel | null; back: "return" | "from" | null }
export type NeedAlt = "copy" | "download" | "handoff"
export type HandoffStep = "site" | "tracking" | "search"
export type Need = {
  key: NeedKey
  kind: ItemKind
  /** Before approving, or beside a number: "Connect your Google listing and I'll post it". */
  title: string
  /** Right after the owner approved: "Approved. Connect … and I'll post it." */
  approved: string
  /** The status the item carries until then. */
  waiting: string
  /** What gets connected, in words: "your Google listing". */
  thing: string
  /** Approved where the ask can't sit beside the work (the email link, the team queue): "Approved. It goes out as soon as your Google listing is connected." */
  held: string
  options: NeedOption[]
  alts: NeedAlt[]
  /** "Send this to my web person": which steps email goes out (null = nothing technical here). */
  handoff: HandoffStep | null
  /** A member without connect rights sees this instead of the buttons. */
  askOwner: string | null
  /** Waiting on a platform's approval of the app, not on the owner. */
  soon: boolean
}

export const WAITING_TEXT = "Approved, waiting for a connection"
const PRO_KINDS: ItemKind[] = ["social", "gbp", "review", "email", "leads"]
/** Plan gates are unchanged: a kind the plan doesn't include never asks for a connection. */
export const planCovers = (kind: ItemKind, tier: PlanTier) => tier !== "starter" || !PRO_KINDS.includes(kind)

export const NEED_OF: Record<ItemKind, NeedKey> = { social: "social", gbp: "google", review: "google", calls: "google", site: "site", email: "email", leads: "tracking", searches: "search", visits: "analytics" }
export const isConnected = (key: NeedKey, st: ConnState) => (key === "tracking" ? st.tracking : key === "search" ? st.search : key === "analytics" ? st.analytics : st[key])

/** The one sentence an approval gets when its connection is missing and the ask can't sit beside the work. */
export function heldLine(kind: ItemKind, thing: string, soon = false): string {
  if (soon) return "Approved. It goes out as soon as posting to your accounts opens."
  if (kind === "email") return `Approved. It goes into ${thing} as a draft as soon as one is connected.`
  if (kind === "review") return `Approved. Your reply is posted as soon as ${thing} is connected.`
  return `Approved. It goes out as soon as ${thing} is connected.`
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`)
const GOOGLE = "/api/integrations/google/connect?go=1&want="
const PICK = "/dashboard/settings/integrations"

function socialOptions(open: SocialProviderKey[]): { names: string[]; options: NeedOption[] } {
  const names: string[] = [], options: NeedOption[] = []
  if (open.includes("meta")) {
    names.push("Instagram", "Facebook")
    options.push({ label: "Connect Facebook & Instagram", href: "/api/social/connect/meta", channel: "facebook", back: "return" })
  }
  if (open.includes("linkedin") || open.includes("linkedin_pages")) {
    names.push("LinkedIn")
    if (open.includes("linkedin_pages")) options.push({ label: "Connect a LinkedIn company page", href: "/api/social/connect/linkedin_pages", channel: "linkedin", back: "return" })
    if (open.includes("linkedin")) options.push({ label: "Connect my LinkedIn profile", href: "/api/social/connect/linkedin", channel: "linkedin", back: "return" })
  }
  return { names, options }
}

/** What this item needs that's missing. Null = nothing to ask (connected, or the plan doesn't include it). */
export function needFor(kind: ItemKind, st: ConnState): Need | null {
  if (!planCovers(kind, st.tier)) return null
  const key = NEED_OF[kind]
  if (isConnected(key, st)) return null
  const make = (o: { thing: string; then: string; options: NeedOption[]; alts?: NeedAlt[]; handoff?: HandoffStep | null; verb?: string; soon?: boolean; title?: string }): Need => {
    const verb = o.verb ?? "Connect"
    const title = o.title ?? `${verb} ${o.thing} and I’ll ${o.then}`
    return {
      key, kind, title,
      approved: o.soon ? `Approved. ${title}` : `Approved. ${title}.`,
      waiting: WAITING_TEXT,
      thing: o.thing,
      held: heldLine(kind, o.thing, !!o.soon),
      options: st.canConnect ? o.options : [],
      alts: o.alts ?? [],
      handoff: st.canConnect ? o.handoff ?? null : null,
      askOwner: st.canConnect || o.soon ? null : `Ask your account owner to ${verb.toLowerCase()} ${o.thing}.`,
      soon: !!o.soon,
    }
  }
  if (kind === "social") {
    const { names, options } = socialOptions(st.socialOpen)
    if (!options.length) return make({ thing: "a social account", then: "post it", options: [], alts: ["copy"], soon: true, title: "Posting straight to your accounts opens as each platform approves my app. Until then, copy it with one tap and post it." })
    return make({ thing: list(names), then: "post it", options, alts: ["copy"] })
  }
  if (kind === "gbp" || kind === "review" || kind === "calls") {
    const option: NeedOption = st.pick?.listing ? { label: "Pick your listing", href: PICK, channel: "google", back: null } : { label: "Connect your Google listing", href: `${GOOGLE}listing`, channel: "google", back: "return" }
    return make({ thing: "your Google listing", then: kind === "review" ? "post your reply" : kind === "calls" ? "count the calls and direction requests it brings" : "post it", options: [option], alts: kind === "calls" ? [] : ["copy"] })
  }
  if (kind === "site") {
    return make({ thing: "your website", then: "publish it", options: [{ label: "Connect my website", href: "/dashboard/settings/website", channel: "web", back: "from" }], alts: ["copy", "handoff"], handoff: "site" })
  }
  if (kind === "email") {
    return make({ verb: "Pick", thing: "your email platform", then: "put it there as a draft", options: [{ label: "Pick my email platform", href: "/dashboard/email?tab=flow#platform", channel: "email", back: "from" }], alts: ["copy", "download"] })
  }
  if (kind === "leads") {
    return make({ verb: "Turn on", thing: "lead tracking", then: "count every call, email and form your marketing brings", options: [{ label: "Turn on lead tracking", topic: "tracking", channel: null, back: null }], handoff: "tracking" })
  }
  if (kind === "searches") {
    const option: NeedOption = st.pick?.search ? { label: "Pick your site", href: PICK, channel: "google", back: null } : { label: "Connect Search Console", href: `${GOOGLE}search`, channel: "google", back: "return" }
    return make({ thing: "Search Console", then: "show which searches you almost rank for", options: [option], handoff: "search" })
  }
  // Analytics is only asked for where Google has opened it to me.
  if (!st.analyticsOpen) return null
  const option: NeedOption = st.pick?.analytics ? { label: "Pick your property", href: PICK, channel: "google", back: null } : { label: "Connect Google Analytics", href: `${GOOGLE}analytics`, channel: "google", back: "return" }
  return make({ thing: "Google Analytics", then: "show your website visits, and the ones AI assistants sent", options: [option] })
}

/** A connect link with the page the owner is on, so the round trip lands back beside the work. */
export function withBack(o: NeedOption, path: string | null): string | null {
  if (!o.href) return null
  if (!o.back || !path || !path.startsWith("/dashboard")) return o.href
  const [base, hash] = o.href.split("#")
  const url = `${base}${base.includes("?") ? "&" : "?"}${o.back}=${encodeURIComponent(path)}`
  return hash ? `${url}#${hash}` : url
}

// ── Essentials: the only things setup asks for ──────────────────────────────
/** Voice (1 tap), brand (1 tap) and ONE key connection: the Google listing for a local business, the website for an online one. */
export function essentials(o: { local: boolean }): SetupStepKey[] {
  return ["voice", "brand", o.local ? "google" : "site"]
}

// ── Approvals that wait for a connection ────────────────────────────────────
export type WaitKind = "social" | "gbp" | "site" | "review" | "email"
export const WAIT_KINDS: WaitKind[] = ["social", "gbp", "site", "review", "email"]
export const isWaitKind = (v: unknown): v is WaitKind => typeof v === "string" && (WAIT_KINDS as string[]).includes(v)
export type Waiting = { kind: WaitKind; id: string; at: string; title?: string | null; /** Why it didn't go out when its connection was made (shown, retried on the next connect). */ problem?: string | null }
export const WAIT_NEED: Record<WaitKind, NeedKey> = { social: "social", gbp: "google", site: "site", review: "google", email: "email" }
/** The piece of work each waiting kind is (what `needFor` is asked about). */
export const WAIT_ITEM: Record<WaitKind, ItemKind> = { social: "social", gbp: "gbp", site: "site", review: "review", email: "email" }
const MAX_WAITING = 60

export function addWaiting(cur: Waiting[] | null | undefined, w: Waiting): Waiting[] {
  const rest = (cur ?? []).filter((x) => !(x.kind === w.kind && x.id === w.id))
  return [...rest, w].slice(-MAX_WAITING)
}
export const dropWaiting = (cur: Waiting[] | null | undefined, kind: WaitKind, id: string): Waiting[] => (cur ?? []).filter((x) => !(x.kind === kind && x.id === id))
export const isWaiting = (cur: Waiting[] | null | undefined, kind: WaitKind, id: string) => (cur ?? []).some((x) => x.kind === kind && x.id === id)
/** The waiting approvals a fresh connection can now send. */
export const releasable = (cur: Waiting[] | null | undefined, made: NeedKey[]): Waiting[] => (cur ?? []).filter((w) => made.includes(WAIT_NEED[w.kind]))
/** Waiting approvals whose connection is still missing (one that is connected again is no longer blocked by it). */
export const blocked = (cur: Waiting[] | null | undefined, st: ConnState): Waiting[] => (cur ?? []).filter((w) => !isConnected(WAIT_NEED[w.kind], st))

/** How many approved pieces a missing connection is holding back. */
export const waitingBlocked = (cur: Waiting[] | null | undefined, st: Pick<ConnState, "social" | "google" | "site" | "email">): number => (cur ?? []).filter((w) => !st[WAIT_NEED[w.kind] as "social" | "google" | "site" | "email"]).length

/**
 * The line on the connection's result card once the waiting approvals went out. Posts go on the
 * schedule, a review reply is posted, a customer email lands in their platform as a draft (never sent).
 */
export function releasedLine(sent: Partial<Record<WaitKind, number>>): string | null {
  const n = (k: WaitKind) => Math.max(0, sent[k] ?? 0)
  const posts = n("social") + n("gbp") + n("site"), replies = n("review"), emails = n("email")
  const total = posts + replies + emails
  if (!total) return null
  if (replies === total) return replies === 1 ? "The reply you approved is posted now." : `The ${replies} replies you approved are posted now.`
  if (emails === total) return emails === 1 ? "The email you approved is in your email platform as a draft now. You press send there, never me." : `The ${emails} emails you approved are in your email platform as drafts now. You press send there, never me.`
  if (posts === total) return total === 1 ? "The item you approved is on the schedule now." : `The ${total} items you approved are on the schedule now.`
  return `The ${total} items you approved are on their way now.`
}

/**
 * The sidebar badge on Tracking & Setup: only what blocks work the owner approved. Optional
 * connections never count. A login that expired counts once while posts are scheduled behind it.
 */
export function blockingCount(o: { waiting: number; brokenWithScheduled?: number }): number {
  return Math.max(0, o.waiting) + Math.max(0, o.brokenWithScheduled ?? 0)
}

// ── Tracking & Setup → Connections: one "Next step" card ────────────────────
export type StepCand = {
  key: string
  /** Not connected (or connected and broken). Connected, healthy rows are never a next step. */
  missing: boolean
  broken?: boolean
  /** Approved work waiting on it. */
  waiting?: number
  /** Work already made that it would send out (drafts, written emails). */
  made?: number
  /** The essential connection for this business. */
  essential?: boolean
  /** Never offered as a next step (ad accounts: asked on the Ads page when the ad plan is ready). */
  later?: boolean
}
/**
 * The single most valuable missing connection for what they've already done: approved work waiting
 * first, then a broken login, then the essential connection, then whatever has finished work
 * behind it, then the rest in the order given. Skipped ones are passed over ("Skip for now" shows
 * the next); when every candidate is skipped there is no card.
 */
export function pickNextStep(cands: StepCand[], skipped: Iterable<string> = []): string | null {
  const skip = new Set(skipped)
  // Strictly in that order: each tier outweighs everything below it.
  const score = (c: StepCand) => ((c.waiting ?? 0) > 0 ? 1_000_000 + Math.min(c.waiting ?? 0, 999) * 1000 : 0) + (c.broken ? 100_000 : 0) + (c.essential ? 10_000 : 0) + ((c.made ?? 0) > 0 ? 100 + Math.min(c.made ?? 0, 99) : 0)
  const open = cands.map((c, i) => ({ c, i })).filter(({ c }) => c.missing && !c.later && (!skip.has(c.key) || (c.waiting ?? 0) > 0))
  open.sort((a, b) => score(b.c) - score(a.c) || a.i - b.i)
  return open[0]?.c.key ?? null
}

// ── Ads: where should I run your ads? ───────────────────────────────────────
export type AdsChoice = "meta" | "google" | "both"
export const ADS_CHOICES: AdsChoice[] = ["meta", "google", "both"]
export const isAdsChoice = (v: unknown): v is AdsChoice => typeof v === "string" && (ADS_CHOICES as string[]).includes(v)
export const EXTRA_AD_ACCOUNT_COPY = "+$200/month per additional ad account (Google or Meta)"

export type AdsView = {
  /** Nothing chosen and nothing connected: ask "Where should I run your ads?". */
  ask: boolean
  /** The connect cards to show, in order. A platform that's already connected always shows. */
  show: ("meta" | "google")[]
  /** "Add Google Ads" / "Add Facebook & Instagram ads": the platform they haven't chosen. */
  add: "meta" | "google" | null
  /** Ad accounts the choice uses in total, against what the plan covers (lib/ad-account-rules.ts). */
  accounts: number
  allowed: number
  /** Extra ad accounts this choice needs beyond the plan (0 = covered). */
  extra: number
  /** The line under "Both" and beside "Add …": what the extra account costs. Null when covered. */
  note: string | null
}

/**
 * Only the chosen platform's connect card shows; the other never appears until they add it.
 * `allowed` = the plan's ad accounts in total (Growth: 1, plus each add-on; Infinity for comped).
 */
export function adsView(o: { choice: AdsChoice | null | undefined; connected: { meta: boolean; google: boolean }; allowed: number }): AdsView {
  const want = { meta: o.choice === "meta" || o.choice === "both" || o.connected.meta, google: o.choice === "google" || o.choice === "both" || o.connected.google }
  const show = (["meta", "google"] as const).filter((p) => want[p])
  const accounts = show.length
  const extra = Number.isFinite(o.allowed) ? Math.max(0, accounts - o.allowed) : 0
  const add = show.length === 1 ? (show[0] === "meta" ? "google" : "meta") : null
  return {
    ask: show.length === 0,
    show,
    add,
    accounts,
    allowed: o.allowed,
    extra,
    note: extra > 0 ? `Your plan covers ${o.allowed} ad account${o.allowed === 1 ? "" : "s"} in total, Google or Meta. Running both needs ${extra} more: ${EXTRA_AD_ACCOUNT_COPY}.` : null,
  }
}
/** What choosing "Both" (or adding the second platform) would cost, before they choose. */
export function bothNote(allowed: number): string {
  if (!Number.isFinite(allowed) || allowed >= 2) return "Both are covered by your plan."
  return `Your plan covers ${allowed} ad account${allowed === 1 ? "" : "s"} in total, so both means one extra ad account: ${EXTRA_AD_ACCOUNT_COPY}.`
}

// ── The chat ads thread follows the same choice ─────────────────────────────
/**
 * From the owner's choice on the Ads page ("Where should I run your ads?"): which platform's
 * messages the chat shows, whether to ask that question first, and what adding the other one costs.
 */
export type AdsThreadPlan = { ask: boolean; show: ("meta" | "google")[]; add: { platform: "meta" | "google"; label: string; line: string } | null; note: string | null; bothLine: string }
export const ADS_ADD_LABEL = { google: "Add Google Ads", meta: "Add Facebook & Instagram" } as const
const ADS_NAME = { meta: "Facebook & Instagram", google: "Google" } as const
export function adsThread(o: { choice: AdsChoice | null | undefined; connected: { meta: boolean; google: boolean }; allowed: number }): AdsThreadPlan {
  const v = adsView(o)
  return {
    ask: v.ask,
    show: v.show,
    add: v.add ? { platform: v.add, label: ADS_ADD_LABEL[v.add], line: `Only ${ADS_NAME[v.show[0]]} for now. ${bothNote(o.allowed)}` } : null,
    note: v.note,
    bothLine: bothNote(o.allowed),
  }
}
