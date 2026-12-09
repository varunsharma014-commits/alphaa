// The Agent Winnie script for sites that aren't on WordPress / Webflow / Shopify / Wix: the same
// /tag.js lead-tracking tag (see app/tag.js/route.ts). One line in the site's <head>; it adds the
// business's structured data (JSON-LD) to every page and, on Pro, the lead tracking.
//
// "Seen" = a browser on the owner's own domain fetched /api/tag/schema for this brand (the tag
// does that on every page load). Recorded at most every 15 min per brand per process, and only
// when the request's Origin matches the brand's website (a stray copy elsewhere doesn't count).
// Written with jsonb_set so it can never overwrite a settings change made at the same moment.
import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings, type AgentSettings } from "@/lib/agent/settings"
import { inspectSite } from "@/lib/tracking"

const APP = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"

export const tagSnippet = (userId: string) => `<script async src="${APP()}/tag.js?id=${userId}"></script>`

const bare = (h: string) => h.toLowerCase().replace(/^www\./, "").replace(/\.$/, "")
export function hostOf(u: string | null | undefined): string | null {
  if (!u?.trim()) return null
  try {
    return bare(new URL(/^https?:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`).hostname)
  } catch {
    return null
  }
}

/** Same site: equal, or one is a subdomain of the other (shop.example.com vs example.com). */
export function sameSite(a: string | null, b: string | null): boolean {
  if (!a || !b) return false
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`)
}

const lastWrite = new Map<string, number>()
const THROTTLE_MS = 15 * 60_000

/** Called by /api/tag/schema. Never throws, never slows the response (caller doesn't await). */
export async function noteTagSeen(userId: string, websiteUrl: string | null, origin: string | null): Promise<void> {
  try {
    const host = hostOf(origin)
    const own = hostOf(websiteUrl)
    if (!host || host === hostOf(APP()) || host === "localhost") return
    if (own && !sameSite(host, own)) return
    const prev = lastWrite.get(userId) ?? 0
    if (Date.now() - prev < THROTTLE_MS) return
    lastWrite.set(userId, Date.now())
    const seen = JSON.stringify({ at: new Date().toISOString(), host })
    await db.$executeRaw`UPDATE "MockActivity" SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{tagSeen}', ${seen}::jsonb) WHERE id = (SELECT id FROM "MockActivity" WHERE "userId" = ${userId} AND type = 'agent_settings' ORDER BY "createdAt" DESC LIMIT 1)`
  } catch (e) {
    console.error("[tag-seen]", e instanceof Error ? e.message : e)
  }
}

export type ScriptState = {
  snippet: string
  /** The script ran on the site (a visitor's browser loaded it). */
  seenAt: string | null
  seenHost: string | null
  /** The last check found the line in the homepage HTML. */
  checkedAt: string | null
  inHtml: boolean
  live: boolean
}

export function scriptState(userId: string, s: AgentSettings): ScriptState {
  const seenAt = s.tagSeen?.at ?? null
  const inHtml = !!s.tagCheck?.inHtml
  return { snippet: tagSnippet(userId), seenAt, seenHost: s.tagSeen?.host ?? null, checkedAt: s.tagCheck?.at ?? null, inHtml, live: !!seenAt || inHtml }
}

/** "Check it's installed": read the homepage HTML (the same check lead tracking uses). */
export async function checkScript(userId: string, websiteUrl: string | null): Promise<ScriptState & { reachable: boolean; noSite?: boolean }> {
  const s = await getAgentSettings(userId)
  const siteUrl = s.wp?.siteUrl ?? s.site?.siteUrl ?? websiteUrl
  if (!siteUrl) return { ...scriptState(userId, s), reachable: false, noSite: true }
  const check = await inspectSite(siteUrl, userId)
  const next = await saveAgentSettings(userId, { tagCheck: { at: check.at, inHtml: check.ours, reachable: check.reachable } })
  return { ...scriptState(userId, next), reachable: check.reachable }
}
