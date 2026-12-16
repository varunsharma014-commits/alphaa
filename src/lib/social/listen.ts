// Social listening, V1: where the business name shows up on the open web (news, blogs, forums,
// review and directory pages) via the DataForSEO search helper. Standard (queued) mode for the
// weekly run, live only when a person waits. It does NOT read comments or DMs on social platforms.
// Winnie never replies to anyone: each mention is sorted (reply / thank / log / ignore) and the
// owner acts. Stored as MockActivity "mentions_scan". Tests: scripts/test-social-gaps.ts
import { db } from "@/lib/db"
import { googleSearch, type Mode, type SerpResult } from "@/lib/dataforseo"
import { classifyIncoming } from "./engage"

export type MentionAction = "reply" | "thank" | "log" | "ignore"
export type Mention = { title: string; url: string; host: string; snippet: string; about: "you" | "rival"; who: string; action: MentionAction; why: string; draft: string | null }
export type MentionsScan = { at: string; mentions: Mention[]; checked: number }

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase() } catch { return "" } }
const NOISE = /(^|\.)(facebook|instagram|linkedin|x|twitter|tiktok|youtube|pinterest)\.com$/ // social platforms are out of V1 scope
const LISTING = /(^|\.)(yelp|yellowpages|mapquest|bbb|trustpilot|tripadvisor|google|bing|manta)\.[a-z.]+$/

/** Quoted-name queries for the brand and up to 3 rivals. Pure. */
export function mentionQueries(business: string, rivals: string[] = []): { q: string; about: "you" | "rival"; who: string }[] {
  const b = business.trim()
  const out: { q: string; about: "you" | "rival"; who: string }[] = []
  if (b.length >= 3) { out.push({ q: `"${b}" -site:facebook.com -site:instagram.com`, about: "you", who: b }); out.push({ q: `"${b}" review OR reviews OR recommend`, about: "you", who: b }) }
  for (const r of [...new Set(rivals.map((x) => x.trim()).filter((x) => x.length >= 3))].slice(0, 3)) out.push({ q: `"${r}" review OR reviews OR complaint`, about: "rival", who: r })
  return out
}

/** Turn raw results into sorted mentions: own site and social platforms dropped, one per page, the name must really appear. Pure. */
export function sortMentions(results: { about: "you" | "rival"; who: string; items: SerpResult[] }[], ctx: { business: string; ownHost?: string | null; phone?: string | null }): Mention[] {
  const own = (ctx.ownHost ?? "").replace(/^www\./, "").toLowerCase()
  const seen = new Set<string>()
  const out: Mention[] = []
  for (const g of results) for (const r of g.items) {
    const h = host(r.url)
    if (!h || (own && (h === own || h.endsWith(`.${own}`))) || NOISE.test(h) || seen.has(r.url)) continue
    const text = `${r.title} ${r.description ?? ""}`
    if (!text.toLowerCase().includes(g.who.toLowerCase())) continue
    seen.add(r.url)
    const c = classifyIncoming(text, { business: ctx.business, phone: ctx.phone })
    let action: MentionAction = "log", why = "Someone wrote about them. I logged it."
    if (g.about === "you") {
      if (c.kind === "complaint") { action = "reply"; why = "Someone is unhappy about you in public. Reply once, calmly, and offer to talk in private." }
      else if (c.kind === "praise") { action = "thank"; why = "A kind word about you. A short thank you helps." }
      else if (LISTING.test(h)) { action = "log"; why = "A listing or review page that names you. Check it is right." }
      else { action = "log"; why = "You were named. Read it and decide if it needs an answer." }
    } else { action = "log"; why = c.kind === "complaint" ? "People are unhappy with this rival. Don't name them in your posts; do make your own strengths clear." : "A rival was named. I logged it." }
    out.push({ title: r.title.slice(0, 140), url: r.url, host: h, snippet: (r.description ?? "").slice(0, 220), about: g.about, who: g.who, action, why, draft: g.about === "you" && (action === "reply" || action === "thank") ? c.draft : null })
  }
  const rank: Record<MentionAction, number> = { reply: 0, thank: 1, log: 2, ignore: 3 }
  return out.sort((a, b) => rank[a.action] - rank[b.action] || (a.about === "you" ? -1 : 1))
}

/** One plain line for the weekly note / Briefing. null when there is nothing to say. */
export function mentionLine(m: Mention[]): string | null {
  const you = m.filter((x) => x.about === "you")
  const reply = you.filter((x) => x.action === "reply").length
  if (reply) return `${reply === 1 ? "A page online is" : `${reply} pages online are`} unhappy with you. I wrote a calm reply for you to post yourself.`
  const thank = you.filter((x) => x.action === "thank").length
  if (thank) return `${thank === 1 ? "Someone wrote" : `${thank} people wrote`} something kind about you online. A short thank you is waiting for you.`
  if (you.length) return `I found ${you.length} ${you.length === 1 ? "page" : "pages"} online that name you this week. Nothing needs an answer.`
  return null
}

/** Run the search and save the result. Standard mode by default (crons); pass "live" when a person waits. [] and no row when search is off. */
export async function scanMentions(user: { id: string; businessName: string | null; websiteUrl: string | null; city?: string | null; state?: string | null }, opts: { mode?: Mode; phone?: string | null } = {}): Promise<MentionsScan | null> {
  const name = user.businessName?.trim()
  if (!name) return null
  const comps = await db.competitor.findMany({ where: { userId: user.id }, select: { name: true }, take: 6 }).catch(() => [])
  const qs = mentionQueries(name, comps.map((c) => c.name ?? "").filter(Boolean))
  const groups = await Promise.all(qs.map(async (q) => ({ about: q.about, who: q.who, items: await googleSearch(q.q, { mode: opts.mode ?? "standard", results: 10, city: user.city, state: user.state, websiteUrl: user.websiteUrl }) })))
  if (groups.every((g) => g.items.length === 0)) return null
  const ownHost = user.websiteUrl ? host(/^https?:/.test(user.websiteUrl) ? user.websiteUrl : `https://${user.websiteUrl}`) : null
  const scan: MentionsScan = { at: new Date().toISOString(), mentions: sortMentions(groups, { business: name, ownHost, phone: opts.phone }).slice(0, 12), checked: qs.length }
  await db.mockActivity.create({ data: { userId: user.id, type: "mentions_scan", title: `Looked for mentions of ${name}`, metadata: scan as object } })
  return scan
}

export async function latestMentions(userId: string, maxAgeDays = 10): Promise<MentionsScan | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: "mentions_scan", createdAt: { gte: new Date(Date.now() - maxAgeDays * 86_400_000) } }, orderBy: { createdAt: "desc" }, select: { metadata: true } }).catch(() => null)
  const m = row?.metadata as unknown as MentionsScan | null | undefined
  return m?.mentions ? m : null
}
