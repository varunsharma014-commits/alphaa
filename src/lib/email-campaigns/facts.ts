// The real material a customer email may be built from (rules: ./facts-rules.ts): the owner's
// note, the linked page, posts really published on their site in the last 45 days, the next date
// on their calendar (holidays, busy seasons, their own key dates), what customers praise in their
// Google reviews, and the services they confirmed. DB reads only, no AI. Never throws.
import { db } from "@/lib/db"
import { countryFor } from "@/lib/dataforseo-parse"
import { upcomingSeasons } from "@/lib/learning/seasons"
import type { Angle } from "./facts-rules"

export type PublishedPost = { title: string; url: string }

export async function publishedPosts(userId: string, max = 4): Promise<PublishedPost[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "post_draft", createdAt: { gte: new Date(Date.now() - 45 * 86_400_000) } }, orderBy: { createdAt: "desc" }, take: 20, select: { title: true, metadata: true } })
  const out: PublishedPost[] = []
  for (const p of rows) {
    const m = p.metadata as { status?: string; url?: string; title?: string } | null
    if (m?.status === "published" && m.url && /^https:\/\//.test(m.url) && out.length < max && !out.some((l) => l.url === m.url)) out.push({ title: (m.title ?? p.title).replace(/^Drafted a post:?\s*/i, "").slice(0, 120), url: m.url })
  }
  return out
}

export async function emailAngles(userId: string, opts: { topic?: string; context?: string; linkLabel?: string } = {}): Promise<Angle[]> {
  const [user, store, themes, posts] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessType: true, city: true, state: true, websiteUrl: true } }).catch(() => null),
    // Loaded when asked for: the review themes module reaches the social writer and our own mailer.
    import("@/lib/learning/facts").then((m) => m.getFactStore(userId)).catch(() => null),
    import("@/lib/learning/reviews").then((m) => m.latestThemes(userId)).catch(() => null),
    publishedPosts(userId).catch(() => []),
  ])
  const angles: Angle[] = []
  if (opts.topic?.trim()) angles.push({ kind: "note", text: opts.topic.trim().slice(0, 600) })
  if (opts.context?.trim()) angles.push({ kind: "page", text: `${opts.linkLabel ? `${opts.linkLabel}. ` : ""}${opts.context.trim().slice(0, 1500)}` })
  // The soonest date within five weeks: an email goes out once a month, so it may plan a little further ahead than a post.
  const season = user ? upcomingSeasons({ country: countryFor(user), businessType: user.businessType, ownerDates: store?.dates ?? [], lead: 35, max: 2 })[0] : null
  if (season) angles.push({ kind: "season", text: season.text })
  if (posts[0]) angles.push({ kind: "post", text: `“${posts[0].title}” ${posts[0].url}` })
  // A theme, never a customer's words or name: an email to the whole list doesn't quote one reviewer.
  const theme = themes?.themes[0]
  if (theme) angles.push({ kind: "review", text: `${theme.count} of the last ${theme.of} Google reviews with a comment praise the ${theme.theme}.` })
  const services = (store?.facts ?? []).filter((f) => f.kind === "services").map((f) => f.value.trim()).filter(Boolean).slice(0, 3)
  if (services.length) angles.push({ kind: "services", text: services.join("; ").slice(0, 400) })
  return angles
}
