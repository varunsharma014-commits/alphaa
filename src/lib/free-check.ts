// Carry the free check into the account (owner decision 2026-11-29): everything I made on /start
// becomes a real item in the paid account, once. The page draft → a website post draft waiting for
// approval; the teaser post and the demo week → social post / Google update drafts (Pro and up; on
// Starter they are kept in the record so an upgrade reveals them); the brand card → the brand kit
// when none is set; page ideas → Research ideas; rivals → handed to the competitor step, which reads
// their site before storing them (same relevance gate as discovery).
// Nothing is published, nothing uses a monthly content quota (no writer runs), demo images are not
// reused: each post's picture is drawn again in the account's own brand (postImageFor).
// Every text passes the placeholder check, the brand's banned words and the code creative checks;
// social posts also get the creative review when AI is available (truth is the hard gate).
// Idempotent: one MockActivity "free_check_import" row per brand settles each piece by key.
// Pure mapping + checks: lib/free-check-rules.ts. Tests: scripts/test-first-run.ts.
import { db } from "@/lib/db"
import { ownScanWhere } from "@/lib/scan-match"
import { hasPro } from "@/lib/billing"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { getGuardrails, finishBlog, finishGoogle, finishSocial } from "@/lib/guardrails"
import { blockedHost, dismissedHosts, nicheVerdicts } from "@/lib/competitor-relevance"
import { firstLine } from "@/lib/creative/checks"
import { BAR, passesBar, type CreativeReview, type Scores } from "@/lib/creative/types"
import { once } from "@/lib/draft-dedupe"
import { imageUrl } from "@/lib/images"
import { collect, emptyRecord, plan, postProblems, proseProblems, settle, FREE_CHECK, type FcPost, type ImportItem, type ImportRecord, type LeadLike } from "@/lib/free-check-rules"

export const IMPORT_TYPE = "free_check_import"
export const IDEA_TYPE = "free_check_idea"

type Review = { total: number; scores: Scores; why: string }
export type ImportDeps = {
  /** The post's picture in the account's brand. Default: postImageFor. */
  image?: (userId: string, input: { headline: string; topic: string }) => Promise<{ id: string; url: string } | null>
  /** The website post's cover. Default: blogCoverFor. */
  cover?: (userId: string, input: { title: string; topic: string }) => Promise<{ id: string; url: string } | null>
  /** The creative review for social posts, by post key. Throwing = not reviewed (code checks still apply). `null` = skip. */
  review?: ((user: { businessName: string | null; businessType: string | null; city: string | null }, facts: string, posts: FcPost[]) => Promise<Map<string, Review>>) | null
  /** Niche verdict per rival host (false = not a competitor). Default: nicheVerdicts (cached Haiku). */
  verdicts?: (hosts: { host: string; name: string }[]) => Promise<Record<string, { ok: boolean }>>
}

export async function importRecord(userId: string): Promise<{ id: string; record: ImportRecord } | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: IMPORT_TYPE }, orderBy: { createdAt: "asc" }, select: { id: true, metadata: true } })
  const m = row?.metadata as ImportRecord | null
  return row && m?.v === 1 ? { id: row.id, record: m } : null
}

/** The free checks that belong to this brand (linked at signup, or same email AND same website), newest first. */
export async function freeCheckLeads(user: { id: string; email: string; websiteUrl: string | null }): Promise<LeadLike[]> {
  return db.scanLead.findMany({
    where: { ...(await ownScanWhere(user)), visibilityScore: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { id: true, businessName: true, businessUrl: true, city: true, ogData: true, engineResponses: true },
  })
}

async function defaultReview(user: { businessName: string | null; businessType: string | null; city: string | null }, facts: string, posts: FcPost[]): Promise<Map<string, Review>> {
  const { reviewCandidates } = await import("@/lib/creative/review")
  const ids = new Map(posts.map((p, n) => [`p${n + 1}`, p.key]))
  const r = await reviewCandidates({
    platform: "Instagram / Facebook / LinkedIn post",
    platformNote: "A short post with one image headline and a first line that works above the fold.",
    business: `${user.businessType ? `a ${user.businessType}` : "a business"}${user.city ? ` in ${user.city}` : ""} called ${user.businessName ?? "this business"}`,
    facts,
    candidates: posts.map((p, n) => ({ id: `p${n + 1}`, headline: p.headline ?? p.title, hook: firstLine(p.text), extra: `the post: ${p.text.replace(/\s+/g, " ").slice(0, 900)}` })),
  })
  const out = new Map<string, Review>()
  for (const [id, rv] of r.byId) { const key = ids.get(id); if (key) out.set(key, { total: rv.total, scores: rv.scores, why: rv.why }) }
  return out
}

export type ImportResult = { found: boolean; imported: number; held: number; rejected: number; items: ImportItem[] }

const summary = (found: boolean, r: ImportRecord): ImportResult => ({
  found,
  imported: r.items.filter((i) => i.status === "imported" && i.kind !== "rival").length,
  held: r.items.filter((i) => i.status === "held").length,
  rejected: r.items.filter((i) => i.status === "rejected").length,
  items: r.items,
})

/** Import (or finish importing) the free check for one brand. Safe to call any number of times. */
export function importFreeCheck(userId: string, deps: ImportDeps = {}): Promise<ImportResult> {
  return once(`free-check:${userId}`, () => run(userId, deps))
}

async function run(userId: string, deps: ImportDeps): Promise<ImportResult> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return { found: false, imported: 0, held: 0, rejected: 0, items: [] }
  const leads = await freeCheckLeads(user)
  const bundle = collect(leads)
  const existing = await importRecord(userId)
  if (!bundle.scanIds.length && !existing) return { found: false, imported: 0, held: 0, rejected: 0, items: [] }

  let record = existing?.record ?? emptyRecord()
  let rowId = existing?.id ?? null
  const save = async () => {
    record = { ...record, scanIds: [...new Set([...record.scanIds, ...bundle.scanIds])] }
    if (rowId) await db.mockActivity.update({ where: { id: rowId }, data: { metadata: record as object } })
    else rowId = (await db.mockActivity.create({ data: { userId, type: IMPORT_TYPE, title: "Brought over your free check", metadata: record as object } })).id
  }
  const put = async (item: Omit<ImportItem, "at">) => { record = settle(record, { ...item, at: new Date().toISOString() }); await save() }

  const pro = hasPro(user)
  const { todo, hold } = plan(bundle, record, pro)
  const g = await getGuardrails(userId).catch(() => null)
  const rules = { banned: g?.banned ?? [], brand: user.businessName }
  const s = await getAgentSettings(userId)

  // Brand first, so every picture below is drawn in it. Only when nothing is set (the owner's kit wins).
  if (bundle.brand && !s.brand && !record.brandSeeded && (bundle.brand.logo || bundle.brand.colors.length)) {
    await saveAgentSettings(userId, { brand: { logo: bundle.brand.logo, colors: bundle.brand.colors, primary: bundle.brand.colors[0] ?? null, font: bundle.brand.font, source: "site", at: new Date().toISOString() } })
    record = { ...record, brandSeeded: true, tone: bundle.brand.tone }
    await save()
  }

  // The page draft → a website post draft, waiting for approval.
  if (todo.page) {
    const p = todo.page
    const bad = proseProblems(`${p.title}\n${p.markdown}`, rules)
    if (bad.length) await put({ key: p.key, kind: "page", status: "rejected", title: p.title, scanId: p.scanId, why: bad.join("; ") })
    else {
      const cover = await (deps.cover ?? (async (id, i) => (await import("@/lib/blog-cover")).blogCoverFor(id, i)))(userId, { title: p.title, topic: p.topic }).catch(() => null)
      const row = await db.mockActivity.create({
        data: {
          userId, type: "post_draft", title: `Drafted a post: “${p.title}”`,
          metadata: { title: p.title, markdown: finishBlog(p.markdown, g), excerpt: p.excerpt, topic: p.topic, status: "ready", imageId: cover?.id ?? null, source: FREE_CHECK, freeCheck: { scanId: p.scanId, jsonLd: p.jsonLd, dropped: p.dropped } },
        },
      })
      await put({ key: p.key, kind: "page", status: "imported", title: p.title, scanId: p.scanId, id: row.id, imageId: cover?.id ?? null })
    }
  }

  // Starter: social posts and Google updates wait in the record until the plan covers them.
  for (const p of hold) await put({ key: p.key, kind: p.kind, status: "held", title: p.headline ?? p.title, scanId: p.scanId, held: p })

  // Pro and up: checks, then the review, then real drafts.
  const passing: FcPost[] = []
  for (const p of todo.posts) {
    const bad = postProblems(p, bundle.facts || `${p.title}\n${p.why}`, rules)
    if (bad.length) await put({ key: p.key, kind: p.kind, status: "rejected", title: p.headline ?? p.title, scanId: p.scanId, why: bad.join("; ") })
    else passing.push(p)
  }
  const social = passing.filter((p) => p.kind === "social")
  let reviews = new Map<string, Review>()
  if (social.length && deps.review !== null) {
    reviews = await (deps.review ?? defaultReview)(user, bundle.facts, social).catch((err) => {
      console.warn("[free-check] creative review not run", err instanceof Error ? err.message : err)
      return new Map<string, Review>()
    })
  }
  for (const p of passing) {
    if (p.kind === "google") {
      const text = finishGoogle(p.text, g).text
      const post = await db.gbpPost.create({ data: { userId, content: text, postType: "UPDATE", status: "draft" } })
      await db.mockActivity.create({ data: { userId, type: "gbp_post_draft", title: "Wrote an update for your Google listing", metadata: { topic: p.title, postId: post.id, source: FREE_CHECK } } })
      await put({ key: p.key, kind: "google", status: "imported", title: p.title || "Google listing update", scanId: p.scanId, id: post.id })
      continue
    }
    const rv = reviews.get(p.key)
    // Truth is a hard gate whatever the total (lib/creative/types.ts BAR).
    if (rv && (rv.scores.truth ?? 0) < BAR.truth) { await put({ key: p.key, kind: "social", status: "rejected", title: p.headline ?? p.title, scanId: p.scanId, why: "the creative review found a claim the facts don’t support" }); continue }
    const headline = (p.headline ?? p.title).slice(0, 80)
    const img = await (deps.image ?? (async (id, i) => (await import("@/lib/post-images")).postImageFor(id, i)))(userId, { headline, topic: p.title || headline }).catch(() => null)
    const text = finishSocial(p.text, g).text
    const creative: CreativeReview | null = rv
      ? { v: 2, at: new Date().toISOString(), channel: "social", model: "creative-review", picked: { headline, hook: firstLine(text), hookType: null, total: rv.total, scores: rv.scores, why: rv.why }, reason: rv.why, options: [], belowBar: !passesBar(rv), regenerated: false, rejected: 0 }
      : null
    const { listAccounts, createPost } = await import("@/lib/social/store")
    const accounts = (await listAccounts(userId)).filter((a) => a.status === "active" && (img || (a.platform !== "instagram" && a.platform !== "tiktok")))
    const post = await createPost(userId, { text, imageId: img?.id ?? null, accountIds: accounts.map((a) => a.id), status: "draft", scheduledFor: null, source: FREE_CHECK, title: headline, creative })
    await db.mockActivity.create({ data: { userId, type: "draft_written", title: `Wrote a social post: “${headline}”`, metadata: { topic: p.title, text, kind: "social", imageId: img?.id ?? null, source: FREE_CHECK } } })
    await put({ key: p.key, kind: "social", status: "imported", title: headline, scanId: p.scanId, id: post.id, imageId: img?.id ?? null })
  }

  // Page ideas → Research ideas.
  for (const i of todo.ideas) {
    const bad = proseProblems(i.title, rules)
    if (bad.length) { await put({ key: i.key, kind: "idea", status: "rejected", title: i.title, scanId: i.scanId, why: bad.join("; ") }); continue }
    const row = await db.mockActivity.create({ data: { userId, type: IDEA_TYPE, title: `Page idea: “${i.title}”`, metadata: { title: i.title, why: i.why, format: "blog", source: FREE_CHECK, scanId: i.scanId } } })
    await put({ key: i.key, kind: "idea", status: "imported", title: i.title, scanId: i.scanId, id: row.id })
  }

  // Rivals: the same gate as discovery. The ones that pass wait for the competitor step to read their site.
  if (todo.rivals.length) {
    const dismissed = await dismissedHosts(userId).catch(() => new Set<string>())
    const open = todo.rivals.filter((r) => !blockedHost(r.host) && !dismissed.has(r.host))
    const verdicts = open.length
      ? await (deps.verdicts ?? ((hosts) => nicheVerdicts(user, hosts)))(open.map((r) => ({ host: r.host, name: r.name }))).catch(() => ({} as Record<string, { ok: boolean }>))
      : {}
    for (const r of todo.rivals) {
      const why = blockedHost(r.host) ? "not a business I can compare you with" : dismissed.has(r.host) ? "you said it isn’t a competitor" : verdicts[r.host]?.ok === false ? "not in your line of business" : null
      const has = !why && (await db.competitor.findFirst({ where: { userId, url: { contains: r.host } }, select: { id: true } }))
      await put({ key: r.key, kind: "rival", status: why ? "rejected" : "imported", title: r.name, scanId: r.scanId, ...(why ? { why } : has ? { id: has.id } : { rival: r }) })
    }
  }

  if (!rowId) await save()
  return summary(true, record)
}

/** Rivals from the free check that passed the gate and still need their site read (the competitor step). */
export async function pendingRivals(userId: string) {
  const r = await importRecord(userId)
  return (r?.record.items ?? []).filter((i) => i.kind === "rival" && i.status === "imported" && !i.id && i.rival).map((i) => i.rival!)
}

/** The competitor step stored this rival (or found it already tracked). */
export async function rivalStored(userId: string, host: string, competitorId: string | null): Promise<void> {
  const r = await importRecord(userId)
  const item = r?.record.items.find((i) => i.key === `rival:${host}`)
  if (!r || !item) return
  const next = settle(r.record, competitorId ? { ...item, id: competitorId, rival: undefined, at: new Date().toISOString() } : { ...item, status: "rejected", why: "I couldn’t read their site", rival: undefined, at: new Date().toISOString() })
  await db.mockActivity.update({ where: { id: r.id }, data: { metadata: JSON.parse(JSON.stringify(next)) } })
}

/** Does this brand still have posts held for an upgrade? (cheap; the Stripe webhook asks after a plan change) */
export async function hasHeldImports(userId: string): Promise<boolean> {
  const r = await importRecord(userId)
  return !!r?.record.items.some((i) => i.status === "held")
}

/** Page ideas carried from the free check that haven't been written yet, for Research → Ideas. */
export async function freeCheckIdeas(userId: string): Promise<{ id: string; title: string; why: string }[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: IDEA_TYPE }, orderBy: { createdAt: "asc" }, take: 6, select: { id: true, metadata: true } })
  return rows.flatMap((r) => {
    const m = r.metadata as { title?: string; why?: string } | null
    return m?.title ? [{ id: r.id, title: m.title, why: m.why ?? "" }] : []
  })
}

export type MadeItem = { kind: "page" | "social" | "google" | "email" | "idea"; id: string; title: string; thumb?: string; href: string; fromFreeCheck: boolean }
export const MADE_HREF: Record<MadeItem["kind"], string> = { page: "/dashboard/social/calendar", social: "/dashboard/social", google: "/dashboard/posts", email: "/dashboard/email", idea: "/dashboard/research?tab=ideas" }

/** What the import put in the account, in the first-run screen's shape. */
export function madeFromRecord(record: ImportRecord | null | undefined): MadeItem[] {
  return (record?.items ?? []).flatMap((i) => {
    if (i.status !== "imported" || i.kind === "rival" || !i.id) return []
    return [{ kind: i.kind, id: i.id, title: i.title, ...(i.imageId ? { thumb: imageUrl(i.imageId) } : {}), href: MADE_HREF[i.kind], fromFreeCheck: true }]
  })
}
