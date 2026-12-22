// One place that makes the picture for a social post, in the style the owner picked in
// "Your brand & voice" → "How your images look":
//   card   automatic, the default: one of their own photos when a good one fits the post, else an
//          AI-made photo (lib/post-photo.ts). "card" is its old name, kept because it's stored.
//   photo  only their own photos (Google listing, website, uploads, library)
//   ai     an AI-made photo every time (no people, text or logos), only with OPENAI_API_KEY
//   canva  their Canva brand template, filled with the headline (and a photo) via autofill
// The headline, or a cut of it, is set on the photo where the photo is calm enough (lib/photo-type.ts).
// Anything that fails falls back to the words on their brand colour, so a post always gets an image.
// Never drawings or clip art (coverage guide 11).
import { quotaHere } from "@/lib/quotas"
import { db } from "@/lib/db"
import { imageUrl } from "@/lib/images"
import { ensureBrandKit, sampleCard } from "@/lib/brand-kit"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import type { Visual } from "@/lib/creative/hooks"
import { normalizePhoto, SIZE_PX, type ImageSize } from "@/lib/photo-render"
import { fontFor, isPostFont, isSpot, renderPhotoPost, renderWordsPost, type PostFont, type Spot } from "@/lib/photo-type"
import { aiImagesAvailable, lookAtOwnPhoto, photoForPost, safeWords } from "@/lib/post-photo"
import { noteUsed, styleContext } from "@/lib/image-style/store"
import { photoBrief } from "@/lib/image-style/profile"
import { renderStyled } from "@/lib/image-style/render"
import { patternContent } from "@/lib/image-style/pattern"
import type { Content } from "@/lib/image-style/kit"
import { listPhotos, nextPhoto, photoBytes, photoChoices, refreshPhotos } from "@/lib/brand-photos"

export { aiImagesAvailable }
export type ImageStyle = "card" | "photo" | "ai" | "canva"
export type ImageSettings = {
  style: ImageStyle
  /** Old text cards' look (lib/social-card.ts CARD_STYLES); still used to redraw them. */
  cardStyle?: import("@/lib/social-card").CardStyle
  /** The post's own picture size (square 1080×1080 or tall 1080×1350). Each platform still gets its own size at posting (lib/image-variants.ts). */
  size?: ImageSize
  /** One sample per style (post_image ids) for the panel. */
  samples?: Partial<Record<ImageStyle, string | null>>
  /** The Canva brand template to fill (style "canva"). */
  canvaTemplate?: { id: string; title: string; textField: string; imageField?: string | null } | null
  /** Pictures the owner picked from Canva for their next posts (post_image ids), used first. */
  canvaNext?: string[]
  photosSyncedAt?: string
  /** The brand's style profile, what they approved, and the layouts used lately (lib/image-style/store.ts). */
  look?: import("@/lib/image-style/store").StyleState
  /** One sample per style direction (post_image ids); cleared whenever the profile changes. */
  dirSamples?: Partial<Record<"bold" | "clean" | "editorial" | "photo", string>>
  /** One-time note for the brand thread: how the last Canva connect went. */
  canvaNote?: string | null
  at?: string
}

/** The posts' own size: 4:5 fills the most screen in every feed (coverage guide 11). */
export const DEFAULT_SIZE: ImageSize = "portrait"
/** In automatic, one of their photos rests this long before it's used again. */
const REST_DAYS = 21
export const SAMPLE_HEADLINE = "Your posts will look like this"

export async function imageSettings(userId: string): Promise<ImageSettings> {
  return (await getAgentSettings(userId)).images ?? { style: "card" }
}
export async function saveImageSettings(userId: string, patch: Partial<ImageSettings>): Promise<ImageSettings> {
  const next: ImageSettings = { ...(await imageSettings(userId)), ...patch, at: new Date().toISOString() }
  await saveAgentSettings(userId, { images: next })
  return next
}

/** Keep a finished JPEG as a post image (served signed by /api/img/[id]). `extra` = format / recipe (lib/image-variants.ts). */
export async function storePostImage(userId: string, jpeg: Buffer, alt: string, kind: string, extra: Record<string, unknown> = {}): Promise<{ id: string; url: string }> {
  const a = alt.trim().replace(/\s+/g, " ").slice(0, 120)
  const row = await db.mockActivity.create({ data: { userId, type: "post_image", title: `Made an image for “${a}”`, metadata: { b64: jpeg.toString("base64"), mime: "image/jpeg", alt: a, kind, ...extra } as object } })
  return { id: row.id, url: imageUrl(row.id) }
}

/** The background picture behind a photo / AI image, kept once so other sizes can be drawn from it. */
async function keepSource(userId: string, photo: Buffer): Promise<string | null> {
  const clean = await normalizePhoto(photo, 1920).catch(() => null)
  if (!clean) return null
  const row = await db.mockActivity.create({ data: { userId, type: IMAGE_SOURCE, title: "Picture behind a post image", metadata: { b64: clean.jpeg.toString("base64"), mime: "image/jpeg", w: clean.w, h: clean.h } } })
  return row.id
}
export const IMAGE_SOURCE = "image_source"

type Who = { businessName: string | null; businessType: string | null; city: string | null }
const whoIs = (userId: string): Promise<Who | null> => db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true, city: true } })

/** IMAGE_STYLES=off puts the old single look back without a deploy. */
const stylesOn = () => process.env.IMAGE_STYLES !== "off"

/**
 * The customer's own look (lib/image-style): a layout picked for this post and their business, drawn in their palette and
 * typeface, checked, and kept. The layout never repeats the last one. Null = fall back to the old renderers.
 */
async function styledPost(userId: string, o: { content: Content; size: ImageSize; writer?: string | null; kind: string; alt: string; scene?: string }): Promise<{ id: string; url: string } | null> {
  if (!stylesOn()) return null
  try {
    const ctx = await styleContext(userId)
    const r = await renderStyled({ profile: ctx.profile, content: o.content, size: o.size, recent: ctx.recent, stats: ctx.stats, writer: o.writer ?? null, count: ctx.count })
    if (!r) return null
    const kept = await storePostImage(userId, r.jpeg, o.alt, o.kind, { format: o.size, ...(o.scene ? { scene: o.scene } : {}), styled: { layout: r.layout, mode: r.mode, direction: ctx.profile.direction, retried: r.retried, verdict: r.verdict.ok } })
    await noteUsed(userId, r.layout).catch(() => null)
    return kept
  } catch (err) {
    console.error("[post-images] styled", err instanceof Error ? err.message : err)
    return null
  }
}

/** Set the words on a photo and keep it, with what's needed to draw the other sizes. */
async function keepPhotoPost(userId: string, o: { photo: Buffer; words: string; font: PostFont; spot: Spot | null; size: ImageSize; alt: string; kind: "photo_card" | "ai_scene"; scene?: string }): Promise<{ id: string; url: string } | null> {
  const clean = await normalizePhoto(o.photo, 1920)
  if (!clean) return null
  const made = await renderPhotoPost({ photo: clean.jpeg, px: { w: clean.w, h: clean.h }, words: o.words, font: o.font, spot: o.spot, size: o.size })
  const sourceId = await keepSource(userId, clean.jpeg)
  const recipe = sourceId ? { v: 1, src: "photo", headline: o.alt, sourceId, words: made.worded ? o.words : "", font: o.font, spot: made.spot, ink: made.ink } : null
  return storePostImage(userId, made.jpeg, o.kind === "ai_scene" ? `AI-made picture: ${o.alt}` : o.alt, o.kind, { format: o.size, ...(o.scene ? { scene: o.scene } : {}), ...(recipe ? { recipe } : {}) })
}

/** New words on the same photo ("Try another headline"): quick, and no new picture to pay for. Null when there's no photo kept behind it. */
export async function reletter(userId: string, imageId: string, headline: string): Promise<{ id: string; url: string } | null> {
  const row = await db.mockActivity.findFirst({ where: { id: imageId, userId, type: "post_image" }, select: { metadata: true } })
  const m = row?.metadata as { kind?: string; format?: ImageSize; scene?: string; recipe?: { src?: string; sourceId?: string; font?: unknown; spot?: unknown } } | null
  const r = m?.recipe
  if (r?.src !== "photo" || !r.sourceId || !isPostFont(r.font)) return null
  const src = await db.mockActivity.findFirst({ where: { id: r.sourceId, userId, type: IMAGE_SOURCE }, select: { metadata: true } })
  const b64 = (src?.metadata as { b64?: string } | null)?.b64
  if (!b64) return null
  return keepPhotoPost(userId, { photo: Buffer.from(b64, "base64"), words: safeWords(headline, headline), font: r.font, spot: isSpot(r.spot) ? r.spot : null, size: m?.format ?? DEFAULT_SIZE, alt: headline, kind: m?.kind === "ai_scene" ? "ai_scene" : "photo_card", scene: m?.scene })
}

/** Words alone on the brand's colour: a customer's quote, or when there's no photo to use. */
export async function wordsPost(userId: string, words: string, o: { size?: ImageSize; businessType?: string | null } = {}): Promise<{ id: string; url: string } | null> {
  const brand = await ensureBrandKit(userId).catch(() => null)
  const font = fontFor(o.businessType ?? null), bg = brand?.primary ?? "#15120f", size = o.size ?? DEFAULT_SIZE
  const text = words.trim().replace(/\s+/g, " ")
  const styled = await styledPost(userId, { content: { headline: text }, size, kind: "words_post", alt: text })
  if (styled) return styled
  const jpeg = await renderWordsPost({ words: text, font, bg, size })
  return jpeg ? storePostImage(userId, jpeg, text, "words_post", { format: size, recipe: { v: 1, src: "words", words: text, font, bg } }) : null
}

/** One of their own photos for this post. `only` = the owner wants nothing but their photos, so a poor fit still beats none. */
export async function ownPhoto(userId: string, headline: string, topic: string, only: boolean): Promise<{ bytes: Buffer; spot: Spot | null } | null> {
  await refreshPhotos(userId).catch(() => null)
  let list = await photoChoices(userId, topic, { restDays: REST_DAYS })
  if (!list.length && only) list = await photoChoices(userId, topic)
  const seen = await Promise.all(list.map(async (c) => ({ c, look: await lookAtOwnPhoto(c.bytes, headline).catch(() => null) })))
  await Promise.all(seen.map(({ c, look }) => (look && !look.usable && !c.chosen ? c.skip?.() : undefined)))
  // "Use this next" is the owner's own choice, so it wins whatever I think of it.
  const pick = seen.find((x) => x.c.chosen) ?? seen.find((x) => x.look?.usable && x.look.fits) ?? (only ? seen.find((x) => !x.look || x.look.usable) : undefined)
  if (!pick) return null
  await pick.c.use()
  return { bytes: pick.c.bytes, spot: pick.look?.spot ?? null }
}

/** What the last AI pictures showed, so the next one is different. */
async function recentScenes(userId: string): Promise<string[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "post_image", metadata: { path: ["kind"], equals: "ai_scene" } }, orderBy: { createdAt: "desc" }, take: 6, select: { metadata: true } })
  return rows.map((r) => (r.metadata as { scene?: string } | null)?.scene ?? "").filter(Boolean)
}

/** One AI-made photo, on the brand's picture quota (lib/quotas.ts image_gen). Null = out of room, no key, or no good take. */
export async function aiPhoto(userId: string, who: Who | null, input: { headline: string; topic: string; direction?: string | null; shape?: "tall" | "square" | "wide" }) {
  if (!aiImagesAvailable()) return null
  const q = await quotaHere("image_gen")
  if (!q.allowed) { console.warn("[post-images] quota", q.userId, q.period); return null }
  const look = photoBrief((await styleContext(userId)).profile)
  return photoForPost({ palette: look.palette, mood: look.mood, businessName: who?.businessName ?? null, businessType: who?.businessType ?? null, city: who?.city ?? null, headline: input.headline, topic: input.topic, direction: input.direction, recent: await recentScenes(userId).catch(() => []), shape: input.shape ?? "tall" })
}

type For = {
  headline: string
  topic: string
  /** The writer's picture idea for this headline (creative.picked.visual). */
  visual?: Visual | null
  /** Words that are the picture themselves, like a customer's review: set on the brand's colour, no photo. */
  quote?: string | null
}
export type PostImage = { id: string; url: string; kind: ImageStyle | "canva_design" }

/** The picture for a social post, in the owner's style. Null only if even the words can't be drawn. */
export async function postImageFor(userId: string, input: For): Promise<PostImage | null> {
  const [s, who] = await Promise.all([imageSettings(userId), whoIs(userId)])
  const size = s.size ?? DEFAULT_SIZE
  const headline = input.headline.trim() || input.topic
  const font = fontFor(who?.businessType ?? null)

  // 1. A design the owner picked from Canva for their next post.
  while (s.canvaNext?.length) {
    const id = s.canvaNext[0]
    await saveImageSettings(userId, { canvaNext: s.canvaNext.slice(1) })
    s.canvaNext = s.canvaNext.slice(1)
    const ok = await db.mockActivity.count({ where: { id, userId, type: "post_image" } })
    if (ok) return { id, url: imageUrl(id), kind: "canva_design" }
  }

  // 2. Their Canva template.
  if (s.style === "canva" && s.canvaTemplate) {
    try {
      const { autofillJpeg } = await import("@/lib/canva/client")
      const photo = s.canvaTemplate.imageField ? (await nextPhoto(userId))?.bytes ?? null : null
      const { jpeg } = await autofillJpeg(userId, s.canvaTemplate, { headline, title: input.topic, photo })
      const clean = await normalizePhoto(jpeg, 1350)
      if (clean) return { ...(await storePostImage(userId, clean.jpeg, headline, "canva_template")), kind: "canva" }
    } catch (err) {
      console.error("[post-images] canva", err instanceof Error ? err.message : err)
    }
  }

  // 3. A customer's own words are the picture.
  if (input.quote?.trim()) {
    const q = (await styledPost(userId, { content: { headline: headline, quote: { text: input.quote.trim() } }, size, kind: "words_post", alt: input.quote.trim().slice(0, 120) })) ?? (await wordsPost(userId, input.quote, { size, businessType: who?.businessType }).catch(() => null))
    if (q) return { ...q, kind: "card" }
  }

  // 3b. A stop-scroll pattern whose picture is the words themselves (cross-out, notification, blank, before/after, a quote).
  const drawn = patternContent(headline, input.visual)
  if (drawn) {
    const p = await styledPost(userId, { content: drawn, size, writer: input.visual?.layout, kind: "words_post", alt: [input.visual?.parts?.wrong, input.visual?.parts?.from, headline].filter(Boolean).join(": ").slice(0, 120) })
    if (p) return { ...p, kind: "card" }
  }

  // 4. Their own photo, then an AI-made one.
  if (s.style !== "ai") {
    try {
      const own = await ownPhoto(userId, headline, input.topic, s.style === "photo")
      const clean = own ? await normalizePhoto(own.bytes, 1920).catch(() => null) : null
      const styledOwn = clean ? await styledPost(userId, { content: { headline, photo: clean.jpeg }, size, writer: input.visual?.layout, kind: "photo_card", alt: headline }) : null
      if (styledOwn) return { ...styledOwn, kind: "photo" }
      const kept = own ? await keepPhotoPost(userId, { photo: own.bytes, words: safeWords(headline, headline), font, spot: own.spot, size, alt: headline, kind: "photo_card" }) : null
      if (kept) return { ...kept, kind: "photo" }
    } catch (err) {
      console.error("[post-images] photo", err instanceof Error ? err.message : err)
    }
  }
  if (s.style !== "photo") {
    try {
      const t = await aiPhoto(userId, who, { headline, topic: input.topic, direction: input.visual?.direction, shape: size === "square" ? "square" : size === "link" ? "wide" : "tall" })
      const cleanAi = t ? await normalizePhoto(t.photo, 1920).catch(() => null) : null
      const styledAi = cleanAi && t ? await styledPost(userId, { content: { headline, photo: cleanAi.jpeg }, size, writer: input.visual?.layout, kind: "ai_scene", alt: `AI-made picture: ${headline}`, scene: t.scene }) : null
      if (styledAi) return { ...styledAi, kind: "ai" }
      const kept = t ? await keepPhotoPost(userId, { photo: t.photo, words: t.words, font, spot: t.spot, size, alt: headline, kind: "ai_scene", scene: t.scene }) : null
      if (kept) return { ...kept, kind: "ai" }
    } catch (err) {
      console.error("[post-images] ai", err instanceof Error ? err.message : err)
    }
  }

  // 5. The words on their colour.
  const card = await wordsPost(userId, headline, { size, businessType: who?.businessType }).catch(() => null)
  return card ? { ...card, kind: "card" } : null
}

/**
 * A sample of one style for the panel (saved in settings so it's drawn once). Photo samples use
 * the first photo without counting it as used; AI samples cost one image, so only on request.
 */
export async function styleSample(userId: string, style: ImageStyle, opts: { force?: boolean } = {}): Promise<string | null> {
  const s = await imageSettings(userId)
  // Samples from the old drawn cards (until 2026-12-22) are redone in today's look.
  const current = async (id: string | null | undefined) => (id && (await db.mockActivity.count({ where: { id, userId, NOT: { metadata: { path: ["kind"], equals: "social_card" } } } })) ? id : null)
  const had = opts.force ? null : await current(s.samples?.[style])
  if (had) return had
  const who = await whoIs(userId)
  const size = s.size ?? DEFAULT_SIZE, font = fontFor(who?.businessType ?? null)
  let id: string | null = null
  if (style === "photo" || style === "card") {
    const first = (await listPhotos(userId)).find((p) => !p.unfit)
    // No stored photos: a brand library one (Drive / Dropbox), without counting it as used.
    const bytes = first ? await photoBytes(userId, first.id) : (await import("@/lib/library/pick").then((m) => m.nextLibraryPhoto(userId, "", { peek: true })).catch(() => null))?.bytes ?? null
    if (bytes) {
      const look = await lookAtOwnPhoto(bytes, SAMPLE_HEADLINE).catch(() => null)
      id = (await keepPhotoPost(userId, { photo: bytes, words: SAMPLE_HEADLINE, font, spot: look?.spot ?? null, size, alt: SAMPLE_HEADLINE, kind: "photo_card" }))?.id ?? null
    }
  }
  if (style === "ai" || (style === "card" && !id && opts.force)) {
    const t = await aiPhoto(userId, who, { headline: SAMPLE_HEADLINE, topic: `What a ${who?.businessType || "local business"} does every day` })
    if (t) id = (await keepPhotoPost(userId, { photo: t.photo, words: SAMPLE_HEADLINE, font, spot: t.spot, size, alt: SAMPLE_HEADLINE, kind: "ai_scene", scene: t.scene }))?.id ?? null
  } else if (style === "canva" && s.canvaTemplate) {
    try {
      const { autofillJpeg } = await import("@/lib/canva/client")
      const { jpeg } = await autofillJpeg(userId, s.canvaTemplate, { headline: SAMPLE_HEADLINE, title: "Agent Winnie sample" })
      const clean = await normalizePhoto(jpeg, 1350)
      if (clean) id = (await storePostImage(userId, clean.jpeg, SAMPLE_HEADLINE, "canva_template")).id
    } catch (err) {
      console.error("[post-images] canva sample", err instanceof Error ? err.message : err)
    }
  }
  if (id) await saveImageSettings(userId, { samples: { ...(s.samples ?? {}), [style]: id } })
  if (id || style !== "card") return id
  const kit = await ensureBrandKit(userId).catch(() => null)
  const kept = await current(kit?.sampleId)
  if (kept) return kept
  const made = await sampleCard(userId, { primary: kit?.primary ?? null }).catch(() => null)
  if (made) await saveImageSettings(userId, { samples: { ...(s.samples ?? {}), card: made } })
  return made
}

export { SIZE_PX }
