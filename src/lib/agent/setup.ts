// Guided setup: the essentials, asked one at a time right after paying (owner decision 2026-11-29).
//
// Order (lib/agent/setup-order.ts): pick your voice (1 tap), confirm your brand (1 tap), then ONE
// key connection: the Google listing for a local business, the website for an online one. That is
// all setup ever asks for. Then: "You're set. I'll ask for anything else when I need it."
// Everything else (social, searches, lead tracking, what I do without asking, the email platform,
// ads access) is asked at the moment of need, beside the work it unlocks (lib/needs.ts), and
// listed as "When you're ready" in the folded list of this card and on Tracking & Setup.
//
// Every connection says what I do the moment it is connected (lib/agent/payoff.ts promise) and
// shows the result right after (latestPayoffs). Every "done" is read from real state, except
// the brand check, which only the owner can confirm. Steps waiting on us (no social app keys)
// show "Opening soon" and aren't counted. Progress ("2 of 3") is a quiet line, never the headline.
import { db } from "@/lib/db"
import { agent, type Block, type Chip, type Message } from "@/lib/agent/types"
import { getAgentSettings, saveAgentSettings, type AgentSettings } from "@/lib/agent/settings"
import { hasGrowth, hasMarketing, hasPro } from "@/lib/billing"
import { listAccounts } from "@/lib/social/store"
import { PROVIDERS, providerConfigured } from "@/lib/social/types"
import { latestPayoffs, payoffBlocks, promise, type Payoff, type PayoffKey } from "@/lib/agent/payoff"
import { pickNext, setupOrder, type PlanTier, type SetupStepKey } from "@/lib/agent/setup-order"
import type { User } from "@prisma/client"

export type { SetupStepKey } from "@/lib/agent/setup-order"
export type SetupState = { done?: Partial<Record<SetupStepKey, string>>; skipped?: SetupStepKey[]; completedAt?: string; dismissedAt?: string }

type Step = {
  key: SetupStepKey
  name: string
  /** Why it matters, in owner words. */
  why: string
  /** Connections only: what I do the moment it's connected (real counts or none). */
  payoff?: string
  /** The payoff result this step produces once connected. */
  payoffKey?: PayoffKey
  ok: boolean
  /** Not available yet: shown, not counted, never "next". */
  soon?: boolean
  optional?: boolean
  chips: Chip[]
}

const op = (body: Record<string, string>, label: string, primary = false): Chip => ({ label, primary, action: { type: "agent-op", endpoint: "setup", body } })
const link = (label: string, href: string): Chip => ({ label, primary: true, action: { type: "link", href } })
/** Google asks only for what the button promises (lib/google-scopes.ts); the callback returns to the page it was tapped on. */
export const GOOGLE_LISTING_HREF = "/api/integrations/google/connect?go=1&want=listing"
export const GOOGLE_SEARCH_HREF = "/api/integrations/google/connect?go=1&want=search"

export const tierOf = (user: { plan: string; email?: string | null }): PlanTier => (hasGrowth(user) ? "growth" : hasPro(user) ? "pro" : "starter")
/** A business with a city serves people nearby: its Google listing pays off first. */
export const isLocal = (user: { city?: string | null }) => !!user.city?.trim()

async function steps(user: User, s: AgentSettings): Promise<Step[]> {
  const pro = hasPro(user), growth = hasGrowth(user), marketing = hasMarketing(user)
  const [integ, accounts, emails, ads] = await Promise.all([
    db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gscSiteUrl: true } }),
    marketing ? listAccounts(user.id).catch(() => []) : Promise.resolve([]),
    pro ? import("@/lib/email-integrations/store").then((m) => m.listIntegrations(user.id)).catch(() => []) : Promise.resolve([]),
    growth ? adsConnected(user.id) : Promise.resolve(false),
  ])
  const st = s.setup ?? {}
  // A custom site with the Agent Winnie script live counts too (lib/connector/script.ts).
  const site = !!(s.wp || s.site?.platform || s.tagSeen || s.tagCheck?.inHtml)
  const anyApp = PROVIDERS.some(providerConfigured)
  const t = s.tracking
  const brandBits = [s.brand?.logo && "your logo", s.brand?.primary && `${s.brand.primary} as your main colour`, s.brand?.font && `${s.brand.font} as your font`].filter(Boolean) as string[]
  const [pGoogle, pSearch, pSite, pSocial, pEmail] = await Promise.all([
    integ?.gmbLocationId ? "" : promise(user, "google"),
    integ?.gscSiteUrl ? "" : promise(user, "gsc"),
    site ? "" : promise(user, "site"),
    marketing && anyApp && !accounts.length ? promise(user, "social") : "",
    pro && !emails.length ? promise(user, "email") : "",
  ])

  const all: Record<SetupStepKey, Step> = {
    voice: {
      key: "voice",
      name: s.voice ? "Pick the voice that sounds like you" : "Let me write three ways to sound like you",
      why: s.voice
        ? "I read your website and wrote three versions of your voice. Pick one and every post reads like you wrote it."
        : "I’ll read your website and write three versions of your voice. You pick the one that sounds like you.",
      ok: !!s.voice?.pickedAt || !!st.done?.voice,
      chips: [{ label: s.voice ? "Show me the three" : "Write them", primary: true, action: { type: "thread", topic: "voice" } }, ...(s.voice ? [op({ op: "done", step: "voice" }, "Use your closest match")] : [])],
    },
    brand: {
      key: "brand",
      name: brandBits.length ? "Here’s your brand as I read it" : "Show me your brand",
      why: brandBits.length
        ? `From your website I took ${brandBits.join(", ").replace(/, ([^,]*)$/, " and $1")}. I match your posts to them. One tap if it looks right.${libraryHint()}`
        : `Show me your logo and colours once and I match your posts to them.${libraryHint()}`,
      ok: s.brand?.source === "owner" || !!st.done?.brand,
      chips: [{ label: "Show me", primary: true, action: { type: "thread", topic: "voice" } }, ...(brandBits.length ? [op({ op: "done", step: "brand" }, "Looks right")] : [])],
    },
    google: {
      key: "google",
      name: "Connect your Google listing",
      why: marketing ? "One tap and I’ll reply to your reviews and publish Google posts for you. I ask Google for your listing only." : "One tap and I’ll check what Google shows about you against what the four AIs say. I ask Google for your listing only.",
      payoff: pGoogle,
      payoffKey: "google",
      ok: !!integ?.gmbLocationId,
      chips: [link("Connect my Google listing", GOOGLE_LISTING_HREF)],
    },
    site: {
      key: "site",
      name: "Connect your website",
      why: "Connect it and I’ll publish your approved pages and fixes for you. WordPress takes a couple of minutes, with no passwords. Shopify, Webflow and Wix are coming soon.",
      payoff: pSite,
      payoffKey: "site",
      ok: site,
      chips: [{ label: "Connect my website", primary: true, action: { type: "wp-connect" } }],
    },
    search: {
      key: "search",
      name: "Show me your Google searches",
      why: "Search Console shows me what people type to find you, so I write the pages they’re looking for. I only read it.",
      payoff: pSearch,
      payoffKey: "gsc",
      ok: !!integ?.gscSiteUrl,
      chips: [link("Connect Search Console", GOOGLE_SEARCH_HREF)],
    },
    social: {
      key: "social",
      name: "Connect your social accounts",
      why: anyApp
        ? "Connect Facebook, Instagram or LinkedIn and I’ll post for you on the days that work best."
        : "Posting straight to Facebook, Instagram and LinkedIn opens as each platform approves my app. Until then I write each post and you copy it with one tap.",
      payoff: anyApp ? pSocial : undefined,
      payoffKey: "social",
      ok: accounts.some((a) => a.status === "active"),
      soon: !anyApp,
      chips: [{ label: "Connect", primary: true, action: { type: "thread", topic: "social" } }],
    },
    tracking: {
      key: "tracking",
      name: "Count your leads",
      why: t?.on
        ? "Tracking is on. Run a one minute test and I’ll confirm every call, email and form is counted."
        : "Turn it on and you’ll see every call, email and form your marketing brings in.",
      ok: !!t?.on && t?.test?.result?.beacon === "yes",
      chips: [{ label: t?.on ? "Run the test" : "Set it up", primary: true, action: { type: "thread", topic: "tracking" } }],
    },
    autopilot: {
      key: "autopilot",
      name: "Choose what I do without asking",
      why: "Decide once what I post on my own and what waits for your OK. You can change it any time.",
      ok: !!s.autopilot?.at || !!st.done?.autopilot,
      chips: [{ label: "Choose", primary: true, action: { type: "thread", topic: "autopilot" } }, op({ op: "done", step: "autopilot" }, "Ask me before anything goes out")],
    },
    email: {
      key: "email",
      name: "Connect your email platform",
      why: "I write your emails and put them in the platform you already use, ready to send. Mailchimp, Klaviyo and five others.",
      payoff: pEmail,
      payoffKey: "email",
      ok: emails.length > 0,
      optional: true,
      chips: [link("Connect my email platform", "/dashboard/email?tab=flow&from=%2Fdashboard#sender")],
    },
    ads: {
      key: "ads",
      name: "Give me access to your ads",
      why: "When your ad plan is ready, add me as a partner on your ad account, the way you’d add an agency. No passwords, and nothing spends without a monthly limit you set.",
      ok: ads,
      optional: true,
      chips: [link("Open Ads", "/dashboard/ads")],
    },
  }
  const order = setupOrder({ tier: tierOf(user), local: isLocal(user) })
  return [...order.core.map((k) => all[k]), ...order.optional.map((k) => ({ ...all[k], optional: true }))]
}

async function adsConnected(userId: string): Promise<boolean> {
  const [meta, gads] = await Promise.all([
    import("@/lib/metaads/store").then((m) => m.getAccess(userId)).catch(() => null),
    import("@/lib/gads/store").then((m) => m.getGadsAccount(userId)).catch(() => null),
  ])
  return !!meta || !!gads?.customerId
}

type View = { all: Step[]; next: Step | null; nextOptional: boolean; done: number; total: number; complete: boolean; skipped: Set<SetupStepKey> }
async function view(user: User, s: AgentSettings): Promise<View> {
  const all = await steps(user, s)
  const skipped = new Set(s.setup?.skipped ?? [])
  const pick = pickNext(
    { core: all.filter((x) => !x.optional).map((x) => x.key), optional: all.filter((x) => x.optional).map((x) => x.key) },
    { ok: all.filter((x) => x.ok).map((x) => x.key), skipped, soon: all.filter((x) => x.soon).map((x) => x.key) },
  )
  return { all, next: all.find((x) => x.key === pick.next) ?? null, nextOptional: pick.nextOptional, done: pick.done, total: pick.total, complete: pick.complete, skipped }
}

const statusOf = (x: Step, v: View) => (x.ok ? "Done" : x.soon ? "Opening soon" : v.skipped.has(x.key) ? "Saved for later" : x.optional ? "When you’re ready" : x === v.next ? "Next" : "Coming up")
/** A connection made in the last half hour: its result leads the card ("pays off immediately"). */
const FRESH_MS = 30 * 60_000
const fresh = (p: Payoff[]) => p.filter((x) => Date.now() - Date.parse(x.at) < FRESH_MS).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null

export async function setupMessages(user: User): Promise<Message[]> {
  const s = await getAgentSettings(user.id)
  const st = s.setup ?? {}
  const [v, payoffs] = await Promise.all([view(user, s), latestPayoffs(user.id).catch(() => [])])
  const rows = v.all.map((x) => ({ name: x.name, status: statusOf(x, v), ok: x.ok }))
  const just = fresh(payoffs)
  const lead: Block[] = just ? [...payoffBlocks(just), { kind: "divider", text: v.next ? "Next" : "Setup" }] : []
  const quiet = v.done ? `${v.done} of ${v.total} done` : `${v.total} quick things, one at a time`

  if (v.complete && !st.completedAt) await saveAgentSettings(user.id, { setup: { ...st, completedAt: new Date().toISOString() } })
  if (!v.next) {
    return [agent([
      ...lead,
      { kind: "text", text: "You’re set.", big: true },
      { kind: "text", text: "I’ll ask for anything else right beside the work it unlocks. Ready for your first week? Tap below and I’ll plan and write it." },
      { kind: "chips", items: [
        { label: "Run my marketing for this week", primary: true, action: { type: "ask", text: "Run my marketing for this week" } },
        { label: "See what I can connect later", action: { type: "link", href: "/dashboard/tracking" } },
        op({ op: "dismiss" }, "Not now"),
      ] },
      { kind: "sources", title: quiet, collapseOk: true, items: rows },
    ], "setup")]
  }

  const n = v.next
  return [agent([
    ...lead,
    { kind: "text", text: n.name, big: true },
    { kind: "text", text: n.why },
    ...(n.payoff && !n.ok ? [{ kind: "text", text: n.payoff } as Block] : []),
    { kind: "chips", items: [...n.chips, op({ op: "skip", step: n.key }, "Do it later")] },
    { kind: "sources", title: quiet, collapseOk: true, items: rows },
  ], "setup")]
}

/** Shown on the dashboard until every step is done (or the owner closes it after finishing). */
export async function setupPending(user: User): Promise<boolean> {
  const st = (await getAgentSettings(user.id)).setup
  return !st?.dismissedAt
}

export async function setupOp(user: User, body: { op?: string; step?: string }): Promise<Message[]> {
  const s = await getAgentSettings(user.id)
  const st: SetupState = { ...(s.setup ?? {}) }
  const step = body.step as SetupStepKey | undefined
  if (body.op === "skip" && step) st.skipped = Array.from(new Set([...(st.skipped ?? []), step]))
  if (body.op === "done" && (step === "brand" || step === "voice" || step === "autopilot")) st.done = { ...(st.done ?? {}), [step]: new Date().toISOString() }
  if (body.op === "reset") st.skipped = []
  if (body.op === "dismiss") st.dismissedAt = new Date().toISOString()
  await saveAgentSettings(user.id, { setup: st })
  if (body.op === "dismiss") return [agent([{ kind: "text", text: "All set. Say “run my marketing for this week” whenever you’re ready." }], "setup")]
  return setupMessages(user)
}

/** The brand step mentions the brand library once Drive or Dropbox is on (lib/library). */
function libraryHint(): string {
  const where = [process.env.GOOGLE_PICKER_API_KEY && "Google Drive", process.env.NEXT_PUBLIC_DROPBOX_APP_KEY && "Dropbox"].filter(Boolean)
  return where.length ? ` You can also link your brand book, photos and videos from ${where.join(" or ")}.` : ""
}

/** The next step for the Briefing ("one question at a time") and the shell. `done`/`total` count core steps only. */
export type SetupNext = { key: SetupStepKey; name: string; why: string; /** What I do the moment it's connected. */ payoff: string | null; optional: boolean; n: number; chip: Chip | null }
export type SetupProgress = { done: number; total: number; complete: boolean; next: SetupNext | null }
export async function setupProgress(user: User): Promise<SetupProgress | null> {
  const s = await getAgentSettings(user.id)
  if (s.setup?.dismissedAt) return null
  const v = await view(user, s)
  const counted = v.all.filter((x) => !x.soon && !x.optional)
  const n = v.next
  return {
    done: v.done,
    total: v.total,
    complete: v.complete,
    next: n ? { key: n.key, name: n.name, why: n.why, payoff: n.payoff || null, optional: !!n.optional, n: n.optional ? v.total : counted.indexOf(n) + 1, chip: n.chips[0] ?? null } : null,
  }
}

/** Everything a first-run surface needs in one read (GET /api/agent/setup): each step in order with its promise, and what each connection already paid off. */
export type SetupStepView = { key: SetupStepKey; name: string; why: string; payoff: string | null; payoffKey: PayoffKey | null; status: string; ok: boolean; optional: boolean; soon: boolean; chip: Chip | null }
export async function setupOverview(user: User): Promise<{ progress: SetupProgress | null; steps: SetupStepView[]; payoffs: Payoff[] }> {
  const s = await getAgentSettings(user.id)
  const [v, payoffs, progress] = await Promise.all([view(user, s), latestPayoffs(user.id).catch(() => []), setupProgress(user)])
  return {
    progress,
    payoffs,
    steps: v.all.map((x) => ({ key: x.key, name: x.name, why: x.why, payoff: x.payoff || null, payoffKey: x.payoffKey ?? null, status: statusOf(x, v), ok: x.ok, optional: !!x.optional, soon: !!x.soon, chip: x.chips[0] ?? null })),
  }
}

/**
 * The essentials' one connection (the Google listing for a local business, the website for an
 * online one) while it isn't made, skipped or waiting on us, with what I promise to do the moment
 * it is connected (lib/agent/payoff.ts). Null once it's in place: nothing else is asked upfront.
 */
export type NextConnection = { key: SetupStepKey; name: string; why: string; payoff: string | null; payoffKey: PayoffKey; chip: Chip | null }
export async function nextConnection(user: User): Promise<NextConnection | null> {
  const s = await getAgentSettings(user.id)
  const v = await view(user, s)
  const x = v.all.find((st) => !st.optional && st.payoffKey && !st.ok && !st.soon && !v.skipped.has(st.key))
  return x?.payoffKey ? { key: x.key, name: x.name, why: x.why, payoff: x.payoff || null, payoffKey: x.payoffKey, chip: x.chips[0] ?? null } : null
}

/**
 * The essentials flow for the first-run screen: the three steps with their real state, and the one
 * to do now. `quick` = the one-tap way to finish a step that needs no connection (POST
 * /api/agent/setup { op: "done", step }). `next` null = "You're set."
 */
const SHORT: Partial<Record<SetupStepKey, string>> = { voice: "Pick your voice", brand: "Confirm your brand", google: "Connect your Google listing", site: "Connect your website" }
export type Essentials = {
  steps: { key: SetupStepKey; label: string; ok: boolean; skipped: boolean }[]
  done: number
  total: number
  next: { key: SetupStepKey; name: string; why: string; payoff: string | null; payoffKey: PayoffKey | null; chip: Chip | null; quick: { label: string; step: SetupStepKey } | null } | null
}
export async function setupEssentials(user: User): Promise<Essentials> {
  const s = await getAgentSettings(user.id)
  const v = await view(user, s)
  const core = v.all.filter((x) => !x.optional && !x.soon)
  const n = v.next
  const quickChip = n?.chips.find((c) => c.action.type === "agent-op" && (c.action.body as { op?: string } | undefined)?.op === "done") ?? null
  return {
    steps: core.map((x) => ({ key: x.key, label: SHORT[x.key] ?? x.name, ok: x.ok, skipped: v.skipped.has(x.key) })),
    done: v.done,
    total: v.total,
    next: n ? { key: n.key, name: n.name, why: n.why, payoff: n.payoff || null, payoffKey: n.payoffKey ?? null, chip: n.chips[0] ?? null, quick: quickChip ? { label: quickChip.label, step: n.key } : null } : null,
  }
}
