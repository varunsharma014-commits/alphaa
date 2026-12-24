// "Each connection pays off immediately."
//
// Before connecting, promise(user, key) says what I do the moment it is connected, with a real
// count when I already have one (never an invented one). Right after connecting, the callback
// calls startPayoff(userId, key): the work runs in the background and its result is kept as a
// MockActivity row ("setup_payoff", newest per key), so the page the owner returns to can show
// it (GET /api/agent/setup → `payoffs`, the setup card, and the chat via connect-notice).
//
// Nothing here publishes or sends anything: review replies are drafts that wait for the owner.
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { agent, type Block, type Chip, type Message } from "@/lib/agent/types"
import { hasMarketing } from "@/lib/billing"
import { runAsUser } from "@/lib/usage"
import { emailPayoff } from "@/lib/agent/payoff-words"
import { releasedLine } from "@/lib/needs-rules"

export type PayoffKey = "google" | "gsc" | "site" | "social" | "email"
export const PAYOFF_KEYS: PayoffKey[] = ["google", "gsc", "site", "social", "email"]
export const isPayoffKey = (k: unknown): k is PayoffKey => typeof k === "string" && (PAYOFF_KEYS as string[]).includes(k)

export type Payoff = {
  key: PayoffKey
  status: "running" | "done" | "failed"
  at: string
  /** One line: what I did (or am doing). */
  title: string
  /** Plain sentences with real numbers only. */
  lines: string[]
  /** Real rows: a review I drafted a reply to, a search you almost rank for, a failed site check. */
  items?: { name: string; detail?: string }[]
  /** Where the result lives. */
  act?: { label: string; href?: string; topic?: string }
}

const TYPE = "setup_payoff"
const RUNNING_MAX_MS = 4 * 60_000
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

async function save(userId: string, p: Payoff): Promise<void> {
  await db.mockActivity.create({ data: { userId, type: TYPE, title: p.title.slice(0, 180), metadata: p as unknown as object } })
}

/** Newest result per key (a "running" one older than a few minutes reads as failed). */
export async function latestPayoffs(userId: string, keys: PayoffKey[] = PAYOFF_KEYS, maxAgeMs = 7 * 86_400_000): Promise<Payoff[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: TYPE, createdAt: { gte: new Date(Date.now() - maxAgeMs) } }, orderBy: { createdAt: "desc" }, take: 40, select: { metadata: true } })
  const out: Payoff[] = []
  for (const k of keys) {
    const p = rows.map((r) => r.metadata as unknown as Payoff).find((m) => m?.key === k)
    if (!p) continue
    out.push(p.status === "running" && Date.now() - Date.parse(p.at) > RUNNING_MAX_MS ? { ...p, status: "failed", title: RUNNING_TITLE[k].failed, lines: ["That took longer than it should. I’ll finish it in my next check."] } : p)
  }
  return out
}

const RUNNING_TITLE: Record<PayoffKey, { running: string; failed: string }> = {
  google: { running: "I’m reading your Google reviews and checking your listing now.", failed: "Your Google listing is connected." },
  gsc: { running: "I’m pulling your Google searches now.", failed: "Search Console is connected." },
  site: { running: "I’m checking your site now.", failed: "Your website is connected." },
  social: { running: "I’m lining up your posts.", failed: "Your social account is connected." },
  email: { running: "I’m checking your email platform.", failed: "Your email platform is connected." },
}

/**
 * Start the payoff for one or more connections and return at once. Google listing + Search
 * Console share one sync, so they run together. A run already going is left alone.
 */
export async function startPayoff(userId: string, keys: PayoffKey[]): Promise<void> {
  const live = await latestPayoffs(userId, keys, RUNNING_MAX_MS)
  const todo = keys.filter((k) => !live.some((p) => p.key === k && p.status === "running"))
  if (!todo.length) return
  const at = new Date().toISOString()
  await Promise.all(todo.map((k) => save(userId, { key: k, status: "running", at, title: RUNNING_TITLE[k].running, lines: [] })))
  void runAsUser(userId, () => runPayoffs(userId, todo)).catch((e) => console.error("[payoff]", todo.join(","), e instanceof Error ? e.message : e))
}

/** Do the work now and keep each result. Exported for callbacks that can afford to wait (social, email: one read). */
export async function runPayoffs(userId: string, keys: PayoffKey[]): Promise<Payoff[]> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return []
  if (keys.includes("google") || keys.includes("gsc")) await syncGoogle(userId)
  // Anything the owner approved while this wasn't connected goes out now, as planned (lib/needs.ts).
  const released = await import("@/lib/needs").then((m) => m.releaseWaiting(userId, keys)).catch((e) => { console.error("[payoff] release", e instanceof Error ? e.message : e); return { sent: 0, kept: 0, byKind: {} } })
  // Said once, on the first card of this round trip (lib/needs-rules.ts releasedLine).
  const RELEASES: PayoffKey[] = ["social", "google", "site", "email"]
  const line = released.sent ? releasedLine(released.byKind) : null
  const out: Payoff[] = []
  for (const k of keys) {
    let p: Payoff
    try {
      p = await RUN[k](user)
    } catch (e) {
      console.error("[payoff]", k, e instanceof Error ? e.message : e)
      p = { key: k, status: "failed", at: new Date().toISOString(), title: RUNNING_TITLE[k].failed, lines: ["I couldn’t finish the first check just now. I’ll run it again in my next check."] }
    }
    if (line && k === keys.find((x) => RELEASES.includes(x))) p = { ...p, lines: [line, ...p.lines] }
    await save(userId, p)
    out.push(p)
  }
  return out
}

/** The same first sync a new Google connection always got (reviews + searches), awaited. */
async function syncGoogle(userId: string): Promise<void> {
  const base = process.env.NEXT_PUBLIC_APP_URL
  if (!base || !process.env.CRON_SECRET) return
  await fetch(`${base}/api/integrations/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-internal-user-id": userId, Authorization: `Bearer ${process.env.CRON_SECRET}` },
    signal: AbortSignal.timeout(90_000),
  }).catch((e) => console.error("[payoff] google sync", e instanceof Error ? e.message : e))
}

const done = (key: PayoffKey, rest: Omit<Payoff, "key" | "status" | "at">): Payoff => ({ key, status: "done", at: new Date().toISOString(), ...rest })
const DRAFTS_AT_CONNECT = 3

const RUN: Record<PayoffKey, (user: User) => Promise<Payoff>> = {
  // Google listing: reviews are synced; reply drafts for the newest unanswered ones (Pro and up,
  // never posted here); the listing's own details checked for gaps.
  async google(user) {
    const integ = await db.integration.findUnique({ where: { userId: user.id } })
    if (!integ?.gmbLocationId) {
      return done("google", { title: "Google is connected, but I couldn’t match a listing to your business.", lines: ["Pick your listing and I’ll read your reviews straight away."], act: { label: "Pick my listing", href: "/dashboard/settings/integrations" } })
    }
    const [total, open] = await Promise.all([
      db.gmbReview.count({ where: { userId: user.id } }),
      db.gmbReview.findMany({ where: { userId: user.id, reply: null }, orderBy: { publishedAt: "desc" }, select: { id: true, authorName: true, rating: true }, take: 50 }),
    ])
    const lines: string[] = []
    const items: Payoff["items"] = []
    lines.push(total ? `I read ${plural(total, "review")} on ${integ.gmbLocationName ?? "your listing"}. ${open.length ? `${open.length === 1 ? "1 has" : `${open.length} have`} no reply yet.` : "Every one has a reply."}` : `I’m connected to ${integ.gmbLocationName ?? "your listing"}. Google returned no reviews yet.`)
    if (open.length && hasMarketing(user)) {
      const { draftReviewReply, savedReviewDraft } = await import("@/lib/approvals")
      let written = 0
      for (const r of open.slice(0, DRAFTS_AT_CONNECT)) {
        try {
          const text = (await savedReviewDraft(user.id, r.id)) ?? (await draftReviewReply(user.id, r.id))
          if (!text) continue
          written++
          items.push({ name: `${r.authorName} · ${plural(r.rating, "star")}`, detail: text.length > 160 ? `${text.slice(0, 157)}…` : text })
        } catch (e) {
          console.error("[payoff] review draft", e instanceof Error ? e.message : e)
        }
      }
      if (written) lines.push(`I drafted ${written === 1 ? "a reply" : `replies to ${written}`}${open.length > written ? " to start with" : ""}. Nothing is posted until you say so.`)
    } else if (open.length) {
      lines.push("Writing the replies for you comes with the Pro plan.")
    }
    const { getLocationInfo } = await import("@/lib/gmb")
    const loc = await getLocationInfo(integ).catch(() => null)
    if (loc) {
      const missing = [!loc.phone && "a phone number", !loc.website && "a website link", !loc.categories.length && "a category"].filter(Boolean) as string[]
      lines.push(missing.length ? `Listing check: it has no ${missing.join(" and no ")}. That’s worth fixing in Google.` : "Listing check: your phone, website and category are all there.")
    }
    return done("google", { title: open.length && items.length ? `Your Google listing is connected, and ${items.length === 1 ? "a reply is" : `${items.length} replies are`} drafted.` : "Your Google listing is connected.", lines, items, act: open.length ? { label: items.length ? "See the replies" : "See your reviews", topic: "reviews" } : undefined })
  },

  // Search Console: three real searches where you sit just off the top spots.
  async gsc(user) {
    const integ = await db.integration.findUnique({ where: { userId: user.id }, select: { gscSiteUrl: true } })
    if (!integ?.gscSiteUrl) {
      return done("gsc", { title: "Google is connected, but I couldn’t find your site in Search Console.", lines: ["If your site is verified under another Google account, connect that one. Otherwise pick the site and I’ll pull your searches."], act: { label: "Pick my site", href: "/dashboard/settings/integrations" } })
    }
    const newest = await db.keywordRanking.findFirst({ where: { userId: user.id }, orderBy: { date: "desc" }, select: { date: true } })
    if (!newest) return done("gsc", { title: "Search Console is connected.", lines: ["Google hasn’t reported any searches for your site in the last 28 days. I check again every morning."] })
    const [count, near] = await Promise.all([
      db.keywordRanking.count({ where: { userId: user.id, date: newest.date } }),
      db.keywordRanking.findMany({ where: { userId: user.id, date: newest.date, position: { gt: 3, lte: 20 }, impressions: { gt: 0 } }, orderBy: { impressions: "desc" }, take: 3, select: { query: true, position: true, impressions: true, clicks: true } }),
    ])
    if (!near.length) return done("gsc", { title: "Search Console is connected.", lines: [`I read ${plural(count, "search", "searches")} from the last 28 days. None of them sit in spots 4 to 20 right now, so there’s no near win to chase yet.`], act: { label: "See your searches", href: "/dashboard/research" } })
    return done("gsc", {
      title: `${near.length === 1 ? "Here’s a search" : `Here are ${near.length} searches`} you almost rank for.`,
      lines: [`From ${plural(count, "search", "searches")} Google reported in the last 28 days. A better page for each can move you into the top spots.`],
      items: near.map((k) => ({ name: `“${k.query}”`, detail: `Spot ${Math.round(k.position * 10) / 10} · ${plural(k.impressions, "time", "times")} shown · ${plural(k.clicks, "click")}` })),
      act: { label: "See all your searches", href: "/dashboard/research" },
    })
  },

  // Website: read it the way AI does (the same checks as the Website thread), name the first fix.
  async site(user) {
    if (!user.websiteUrl) return done("site", { title: "Your website is connected.", lines: ["Tell me your website address in Settings and I’ll check it."], act: { label: "Open Settings", href: "/dashboard/settings" } })
    const { checkSite } = await import("@/lib/site-check")
    const { CHECK_IMPACT, CHECK_SHORT } = await import("@/lib/site-check-labels")
    const cached = await db.mockActivity.findFirst({ where: { userId: user.id, type: "site_check", createdAt: { gte: new Date(Date.now() - 86_400_000) } }, orderBy: { createdAt: "desc" } })
    let check = (cached?.metadata ?? null) as unknown as Awaited<ReturnType<typeof checkSite>>
    if (!check) {
      check = await Promise.race([checkSite(user.websiteUrl, { isLocal: !!user.city?.trim(), city: user.city ?? "" }), new Promise<null>((r) => setTimeout(() => r(null), 60_000))])
      if (check) await db.mockActivity.create({ data: { userId: user.id, type: "site_check", title: `Read ${check.domain} the way AI does: ${check.passed} of ${check.total} checks pass`, metadata: check as unknown as object } })
    }
    if (!check) return { key: "site", status: "failed", at: new Date().toISOString(), title: "Your website is connected.", lines: ["Your site took too long to answer my first check. I’ll try again shortly."], act: { label: "Check it now", topic: "site" } }
    const failed = check.checks.filter((c) => c.ok === false).sort((a, b) => (CHECK_IMPACT[b.key] ?? 0) - (CHECK_IMPACT[a.key] ?? 0))
    if (!failed.length) return done("site", { title: `I checked ${check.domain}: all ${check.total} checks pass.`, lines: ["Nothing to fix right now. I check again every week."], act: { label: "See the check", topic: "site" } })
    return done("site", {
      title: `I checked ${check.domain}: ${check.passed} of ${check.total} checks pass.`,
      lines: [`Your first fix is lined up: ${CHECK_SHORT[failed[0].key] ?? failed[0].label}. Nothing changes on your site until you approve it.`],
      items: failed.slice(0, 3).map((c) => ({ name: c.label, detail: c.detail })),
      act: { label: "See the first fix", topic: "site" },
    })
  },

  // Social: the posts already written for this brand, ready to schedule.
  async social(user) {
    const { listAccounts, listPosts } = await import("@/lib/social/store")
    const { PLATFORM_NAME } = await import("@/lib/social/types")
    const [accounts, posts] = await Promise.all([listAccounts(user.id), listPosts(user.id, 30)])
    const names = Array.from(new Set(accounts.filter((a) => a.status === "active").map((a) => PLATFORM_NAME[a.platform])))
    const drafts = posts.filter((p) => p.status === "draft").length
    const where = names.length ? names.join(" and ") : "your account"
    return done("social", {
      title: drafts ? `${drafts === 1 ? "Your first post is" : `Your first ${drafts} posts are`} ready to schedule.` : `I’m connected to ${where}.`,
      lines: [drafts ? `I’m connected to ${where}. Pick a day for each post, or let me choose the best times.` : "I haven’t written a post for you yet. Ask me to run your week and the posts show up ready to schedule."],
      act: drafts ? { label: "Schedule them", href: "/dashboard/social" } : { label: "Run my marketing for this week", topic: "week" },
    })
  },

  // Email platform: connected, and the honest next step (I never send; the owner does, from their
  // platform). No list yet = pick the list. List picked = "Put this month's email in as a draft"
  // (the owner still reads it and confirms: nothing is put anywhere from here).
  async email(user) {
    const { listIntegrations } = await import("@/lib/email-integrations/store")
    const { PROVIDER_NAME } = await import("@/lib/email-integrations/types")
    const { listCampaigns } = await import("@/lib/email-campaigns/store")
    const [integs, camps] = await Promise.all([listIntegrations(user.id), listCampaigns(user.id, 10).catch(() => [])])
    const c = integs[0] ?? null
    const name = c ? PROVIDER_NAME[c.provider] : "your email platform"
    const drafts = camps.filter((x) => x.c.status === "draft").length
    return done("email", emailPayoff({ name, provider: c?.provider ?? null, list: c?.list ? { name: c.list.name, count: c.list.count ?? null } : null, drafts }))
  },
}

/**
 * What I promise before the owner connects. Counts come from data I already hold (the public
 * listing check, drafts already written); with no data the sentence carries no number.
 */
export async function promise(user: User, key: PayoffKey): Promise<string> {
  if (key === "google") {
    const { cachedCheck } = await import("@/lib/checks/run")
    const listings = await cachedCheck<{ reviews?: { site: string; count: number | null }[] }>(user.id, "listings", 45 * 86_400_000).catch(() => null)
    const n = listings?.data.reviews?.find((r) => /google/i.test(r.site) && typeof r.count === "number" && r.count > 0)?.count ?? null
    if (!hasMarketing(user)) return `The moment it’s connected, I check your listing${n ? ` and its ${plural(n, "review")}` : ""} against what the AIs say about you.`
    return n
      ? `Your listing shows ${plural(n, "review")}. The moment it’s connected, I draft replies to the ones with no answer and check your listing.`
      : "The moment it’s connected, I draft replies to your unanswered reviews and check your listing."
  }
  if (key === "gsc") return "The moment it’s connected, I show you three searches you almost rank for."
  if (key === "site") return "The moment it’s connected, I check your site and line up your first fix."
  if (key === "social") {
    const { listPosts } = await import("@/lib/social/store")
    const drafts = (await listPosts(user.id, 30).catch(() => [])).filter((p) => p.status === "draft").length
    return drafts ? `${drafts === 1 ? "Your first post is" : `Your first ${drafts} posts are`} written and ready to schedule the moment you connect.` : "The moment it’s connected, your posts are ready to schedule instead of copy and paste."
  }
  return "The moment it’s connected, I put this month’s email in your platform as a draft. You press send there, never me."
}

/** A result as chat blocks (the setup card and the "back from connecting" message share it). */
export function payoffBlocks(p: Payoff): Block[] {
  const blocks: Block[] = [{ kind: "text", text: `${p.title}${p.status === "done" && !/[.?!]$/.test(p.title) ? "." : ""}`, big: true }]
  if (p.status === "running") blocks.push({ kind: "steps", items: ["Working on it"], done: 0 })
  for (const l of p.lines) blocks.push({ kind: "text", text: l })
  if (p.items?.length) blocks.push({ kind: "sources", items: p.items.map((i) => ({ name: i.name, detail: i.detail, status: "", ok: true })) })
  if (p.act) {
    const chip: Chip = p.act.topic === "week"
      ? { label: p.act.label, primary: true, action: { type: "ask", text: "Run my marketing for this week" } }
      : p.act.topic ? { label: p.act.label, primary: true, action: { type: "thread", topic: p.act.topic } } : { label: p.act.label, primary: true, action: { type: "link", href: p.act.href ?? "/dashboard" } }
    blocks.push({ kind: "chips", items: [chip] })
  }
  return blocks
}

export const payoffMessage = (p: Payoff): Message => agent(payoffBlocks(p), `payoff-${p.key}`)
