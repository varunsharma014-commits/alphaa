// Unlinked brand mentions: search the brand name (DataForSEO organic results; standard/queued in
// the monthly cron, live only when the owner is waiting), read each page, keep the ones that name
// the brand without linking to its site. Stored as MockActivity "link_mentions" (newest = current).
// A polite link request is drafted for the owner to send; Agent Winnie never emails a site.
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { googleSearch, dataforseoConfigured } from "@/lib/dataforseo"
import { hasPaidPlan, isComped } from "@/lib/billing"
import { fetchPage } from "@/lib/checks/fetch-page"
import { linksTo, mentionQuery, unlinked, worthAsking, linkRequestDraft, type Mention } from "./mentions-rules"

export const MENTIONS_TYPE = "link_mentions"
export type MentionSnapshot = { at: string; month: string; query: string; checked: number; unlinked: Mention[]; source: "cron" | "owner"; notes: string[] }

const hostOf = (u: string) => { try { return new URL(/^https?:/i.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, "").toLowerCase() } catch { return "" } }
const monthKey = (d = new Date()) => d.toISOString().slice(0, 7)

export async function latestMentions(userId: string): Promise<(MentionSnapshot & { id: string }) | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: MENTIONS_TYPE }, orderBy: { createdAt: "desc" }, select: { id: true, metadata: true } })
  return row ? { ...(row.metadata as unknown as MentionSnapshot), id: row.id } : null
}

export async function refreshMentions(user: User, source: "cron" | "owner"): Promise<{ snapshot: MentionSnapshot | null; skipped?: string }> {
  if (!isComped(user.email) && !hasPaidPlan(user)) return { snapshot: null, skipped: "plan" }
  const own = hostOf(user.websiteUrl ?? "")
  if (!own || !user.businessName?.trim()) return { snapshot: null, skipped: "no website or name" }
  if (!dataforseoConfigured()) return { snapshot: null, skipped: "not configured" }
  const prev = await latestMentions(user.id)
  if (prev && source === "cron" && prev.month === monthKey()) return { snapshot: null, skipped: "done this month" }
  if (prev && source === "owner" && Date.now() - new Date(prev.at).getTime() < 864e5) return { snapshot: prev, skipped: "once a day" }
  const query = mentionQuery(user.businessName, own)
  // Standard (queued) in the cron; live only when a person is waiting.
  const results = await googleSearch(query, { results: 30, mode: source === "owner" ? "live" : "standard", city: user.city, state: user.state, websiteUrl: user.websiteUrl })
  const notes: string[] = []
  if (!results.length) notes.push("Google gave me no pages that name you outside your own site this time.")
  const pages = results.filter((r) => worthAsking(hostOf(r.url)) && hostOf(r.url) !== own).slice(0, 15)
  const read = await Promise.all(pages.map(async (r): Promise<Mention> => {
    const page = await fetchPage(r.url, 8000).catch(() => null)
    return { url: r.url, host: hostOf(r.url), title: r.title, snippet: r.description ?? null, linked: page?.readable ? linksTo(page.html, own) : null }
  }))
  const unreadable = read.filter((m) => m.linked === null).length
  if (unreadable) notes.push(`I couldn’t read ${unreadable} of the pages, so I left them out.`)
  const snapshot: MentionSnapshot = { at: new Date().toISOString(), month: monthKey(), query, checked: read.length, unlinked: unlinked(read, own).slice(0, 12), source, notes }
  await db.mockActivity.create({ data: { userId: user.id, type: MENTIONS_TYPE, title: `Looked for pages that mention you without a link (${snapshot.unlinked.length} found)`, metadata: snapshot as object } })
  return { snapshot }
}

/** Link-request drafts for the newest snapshot, for the owner to send. */
export function requestsFor(user: Pick<User, "businessName" | "websiteUrl" | "fullName">, s: MentionSnapshot, n = 3) {
  const website = user.websiteUrl ?? ""
  return s.unlinked.slice(0, n).map((m) => ({ mention: m, ...linkRequestDraft(m, { business: user.businessName ?? "our business", owner: user.fullName ?? null, website }) }))
}
