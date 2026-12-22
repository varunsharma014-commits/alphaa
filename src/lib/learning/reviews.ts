// Reviews as content. The Google reviews already synced for replies are also the best proof a
// local business has: (a) what customers keep praising (themes) feeds the week plan, (b) a real
// review becomes a quote card: the customer's own words, word for word, with their first name
// only (these are public Google reviews; nothing is ever invented or reworded).
// Pure helpers first; the DB + model parts below them.
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { getGuardrails } from "@/lib/guardrails"
import { hasPro } from "@/lib/billing"

import { gateThemes, quoteCards, quotePost, type QuoteCard, type Theme, type ThemeRow } from "./reviews-rules"
export * from "./reviews-rules"

const anthropic = claudeFor("review-themes")
export const REVIEW_THEMES = "review_themes"

// ── DB + model ─────────────────────────────────────────────────────────────────────────────────

const Schema = z.object({
  themes: z.array(z.object({
    theme: z.string().describe("What customers praise, 1 to 4 plain words, lower case, no numbers, e.g. 'fast response', 'friendly staff', 'clear pricing'"),
    reviews: z.array(z.number()).describe("The numbers of the reviews that praise it (at least 2)"),
    quote: z.string().describe("One short phrase or sentence copied character for character from one of those reviews"),
    quoteFrom: z.number().describe("The number of the review the quote is from"),
  })),
})

async function praise(userId: string) {
  const rows = await db.gmbReview.findMany({ where: { userId, rating: { gte: 4 }, comment: { not: null }, publishedAt: { gte: new Date(Date.now() - 540 * 86_400_000) } }, orderBy: { publishedAt: "desc" }, take: 40, select: { id: true, authorName: true, rating: true, comment: true, publishedAt: true } })
  return rows.filter((r) => (r.comment ?? "").trim().length >= 20)
}

export async function latestThemes(userId: string): Promise<ThemeRow | null> {
  const r = await db.mockActivity.findFirst({ where: { userId, type: REVIEW_THEMES }, orderBy: { createdAt: "asc" }, select: { metadata: true } })
  return (r?.metadata as ThemeRow | null) ?? null
}

/** Weekly: what customers praise, from the synced reviews. One Haiku call; needs 5+ reviews with a comment. Pro and up. */
export async function refreshThemes(user: { id: string; plan: string; email?: string | null }, opts: { force?: boolean } = {}): Promise<ThemeRow | null> {
  if (!hasPro(user)) return null
  const old = await db.mockActivity.findFirst({ where: { userId: user.id, type: REVIEW_THEMES }, orderBy: { createdAt: "asc" } })
  const cur = (old?.metadata as ThemeRow | null) ?? null
  if (!opts.force && cur && Date.now() - Date.parse(cur.at) < 6 * 86_400_000) return cur
  const reviews = await praise(user.id)
  if (reviews.length < 5) return cur
  const g = await getGuardrails(user.id).catch(() => null)
  let themes: Theme[] = []
  try {
    const msg = await anthropic.messages.parse({
      model: "claude-haiku-4-5",
      max_tokens: 1500,
      output_config: { format: zodOutputFormat(Schema) },
      messages: [{
        role: "user",
        content: `These are real customer reviews of one business. List what customers praise again and again: only things that at least 2 different reviews mention. For each, give the review numbers and one short quote copied exactly from one of them. Up to 5 themes, most mentioned first. If nothing repeats, return an empty list. Never invent or reword a quote.

${reviews.map((r, i) => `[${i}] ${r.rating} stars: ${(r.comment ?? "").replace(/\s+/g, " ").slice(0, 600)}`).join("\n")}`,
      }],
    })
    themes = gateThemes(msg.stop_reason === "refusal" ? [] : msg.parsed_output?.themes ?? [], reviews, g?.banned ?? [])
  } catch (err) {
    console.error("[learning] review themes failed", err instanceof Error ? err.message : err)
    return cur
  }
  const row: ThemeRow = { themes, of: reviews.length, at: new Date().toISOString() }
  if (old) await db.mockActivity.update({ where: { id: old.id }, data: { metadata: row as object } })
  else await db.mockActivity.create({ data: { userId: user.id, type: REVIEW_THEMES, title: "Read what your customers praise in their reviews", metadata: row as object } })
  return row
}

/** Quote cards the owner can turn into a post, newest reviews first. */
export async function quoteCardsFor(userId: string, max = 6): Promise<QuoteCard[]> {
  const [reviews, g] = await Promise.all([praise(userId), getGuardrails(userId).catch(() => null)])
  return quoteCards(reviews, g?.banned ?? [], max)
}

/**
 * Turn one review into a social post DRAFT (a quote card + caption). It waits in Social Studio
 * for the owner's approval like any other draft; brand rules are applied again at publish.
 */
export async function makeQuotePost(user: { id: string; plan: string; email?: string | null; businessName: string | null }, reviewId: string): Promise<{ ok: true; postId: string; headline: string; text: string; image: string | null; accounts: number } | { ok: false; error: string }> {
  if (!hasPro(user)) return { ok: false, error: "Posts from your reviews come with the Pro plan." }
  const r = await db.gmbReview.findUnique({ where: { id: reviewId }, select: { id: true, userId: true, authorName: true, rating: true, comment: true, publishedAt: true } })
  if (!r || r.userId !== user.id) return { ok: false, error: "That review isn’t here any more." }
  const g = await getGuardrails(user.id).catch(() => null)
  const card = quoteCards([r], g?.banned ?? [], 1)[0]
  if (!card) return { ok: false, error: "I can’t quote that review: it needs 4 or 5 stars and a line I can use word for word." }
  const { headline, text } = quotePost(card, user.businessName)
  const [{ postImageFor }, { createPost, listAccounts }] = await Promise.all([import("@/lib/post-images"), import("@/lib/social/store")])
  const img = await postImageFor(user.id, { headline, topic: "A customer review", quote: `“${card.quote}”` }).catch(() => null)
  const accounts = (await listAccounts(user.id)).filter((a) => a.status === "active" && (img || a.platform !== "instagram"))
  const post = await createPost(user.id, { text, imageId: img?.id ?? null, accountIds: accounts.map((a) => a.id), status: "draft", scheduledFor: null, source: "manual", title: headline })
  await db.mockActivity.create({ data: { userId: user.id, type: "draft_written", title: `Made a post from ${card.name ?? "a customer"}’s review`, metadata: { topic: headline, text, kind: "social", imageId: img?.id ?? null, reviewId: r.id } } })
  return { ok: true, postId: post.id, headline, text, image: img?.url ?? null, accounts: accounts.length }
}
