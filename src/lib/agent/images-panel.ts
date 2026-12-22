// "How your images look", inside the "Your brand & voice" thread: where the photo on
// each post comes from (their own first, AI-made, or a Canva template), a sample of each, and the
// owner's photo library. One tap to switch.
// Server only (reads the library and settings). Ops go to /api/agent/voice ("img-*").
import { agent, type Block, type Chip, type Message } from "@/lib/agent/types"
import { imageUrl } from "@/lib/images"
import { aiImagesAvailable, DEFAULT_SIZE, imageSettings, saveImageSettings, styleSample, type ImageStyle } from "@/lib/post-images"
import { lookMessages } from "@/lib/image-style/panel"
import { listPhotos, MAX_PHOTOS, type BrandPhoto } from "@/lib/brand-photos"
import { canvaConfigured } from "@/lib/canva/client"
import { getCanvaAccount } from "@/lib/canva/store"
import { canvaMessages } from "@/lib/canva/narration"
import { listAssets } from "@/lib/library/store"
import { libraryMessages } from "@/lib/library/narration"

/** Owner-only (signed-in) view of a library photo. */
const photoUrl = (id: string) => `/api/agent/photos/${id}`

const op = (body: Record<string, string>, label: string, on = false): Chip => ({ label: on ? `✓ ${label}` : label, primary: on, action: { type: "agent-op", endpoint: "voice", body } })

export function addPhotosChip(label = "Add my photos"): Chip {
  return { label, action: { type: "agent-op", endpoint: "voice", body: { op: "img-photo-added" }, form: {
    text: "Add photos of your work, your place or what you sell. JPG or PNG, up to 8 MB each. Only use photos you took or own.",
    fields: [{ name: "photos", label: "Photos", type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, upload: "/api/agent/photos", required: true }],
    cta: "Add them",
    fine: "I clean each photo before I keep it (location data from your phone is removed).",
  } } }
}

const NAME: Record<ImageStyle, string> = { card: "Automatic", photo: "Only my photos", ai: "Only AI-made photos", canva: "My Canva template" }

export async function imagesMessages(userId: string, opts: { growth?: boolean } = {}): Promise<Message[]> {
  const [s, photos, canva, lib] = await Promise.all([imageSettings(userId), listPhotos(userId), canvaConfigured() ? getCanvaAccount(userId) : Promise.resolve(null), listAssets(userId).catch(() => [])])
  const libPhotos = lib.filter((a) => a.kind === "photo" && a.status === "ok").length
  const style = s.style
  const canvaReady = !!(canva && s.canvaTemplate)
  // Samples: automatic always; a photo one when there are photos; AI and Canva once made.
  const photo = photos.length || libPhotos ? await styleSample(userId, "photo").catch(() => null) : null
  const card = photo ?? (await styleSample(userId, "card").catch(() => null))
  const ai = s.samples?.ai ?? null
  const canvaSample = canvaReady ? s.samples?.canva ?? null : null
  const tall = (s.size ?? DEFAULT_SIZE) === "portrait"

  const blocks: Block[] = [
    { kind: "text", text: "A great photo on every post" },
    { kind: "text", text: `Big, simple photos, with a few words only when they help. ${style === "card" ? "Right now I use your own photos first. When none fits the post, I make one with AI." : style === "photo" ? "Right now I use only your own photos, a different one each time." : style === "ai" ? "Right now I make a new photo with AI for each post." : "Right now I fill your Canva template."} Pick what fits you.` },
  ]
  const sample = (st: ImageStyle, id: string | null, meta: string, text: string) => blocks.push({ kind: "doc", title: NAME[st], meta: style === st ? `using this · ${meta}` : meta, text, ...(id ? { image: imageUrl(id), square: !tall } : {}) })
  sample("card", card, "your photos first", "Your real photo when one fits. If not, I make one with AI, and it never pretends to be your work, your team or your place.")
  sample("photo", photo, photos.length + libPhotos ? `${photos.length + libPhotos} of your photos` : "no photos yet", photos.length + libPhotos ? "Your real work, your real place. People stop for real photos." : "Add a few photos, or connect your Google listing, and I’ll use them.")
  if (aiImagesAvailable()) sample("ai", ai, "made for each post", "One close-up photo made by AI for each topic. No people, no logos, and it never pretends to be your own work.")
  if (canvaReady) sample("canva", canvaSample, s.canvaTemplate!.title, "Your own Canva brand template, filled with each post’s headline.")

  const chips: Chip[] = [op({ op: "img-style", value: "card" }, NAME.card, style === "card"), op({ op: "img-style", value: "photo" }, NAME.photo, style === "photo")]
  if (aiImagesAvailable()) chips.push(op({ op: "img-style", value: "ai" }, NAME.ai, style === "ai"))
  if (canvaReady) chips.push(op({ op: "img-style", value: "canva" }, NAME.canva, style === "canva"))
  blocks.push({ kind: "chips", items: chips })
  if (style !== "canva") {
    blocks.push({ kind: "text", text: "Shape" })
    blocks.push({ kind: "chips", items: [op({ op: "img-size", value: "square" }, "Square", !tall), op({ op: "img-size", value: "portrait" }, "Tall (fills more of the feed)", tall)] })
  }
  if (aiImagesAvailable() && !ai) blocks.push({ kind: "chips", items: [op({ op: "img-sample", value: "ai" }, "Show me an AI-made sample")] })
  const out: Message[] = [agent(blocks, "vc-images")]
  out.push(...(await lookMessages(userId).catch(() => [] as Message[])))
  out.push(photosMessage(photos))
  out.push(...(await libraryMessages(userId).catch((err) => { console.error("[images] library", err instanceof Error ? err.message : err); return [] as Message[] })))
  if (canvaConfigured()) {
    if (s.canvaNote) await saveImageSettings(userId, { canvaNote: null })
    out.push(...canvaMessages(canva, { growth: opts.growth ?? true, templates: !!canva?.templates, template: s.canvaTemplate?.title ?? null, note: s.canvaNote ?? null }))
  }
  return out
}

function photosMessage(photos: BrandPhoto[]): Message {
  const by = (src: BrandPhoto["source"]) => photos.filter((p) => p.source === src).length
  const parts = [by("google") && `${by("google")} from your Google listing`, by("website") && `${by("website")} from your website`, by("upload") && `${by("upload")} you added`, by("canva") && `${by("canva")} from your Canva`].filter(Boolean) as string[]
  const blocks: Block[] = [
    { kind: "text", text: photos.length ? `Your photos: ${photos.length}${parts.length ? ` (${parts.join(", ")})` : ""}. I pick one that fits the post, and rest it for 3 weeks after.` : "Add a few of your own photos and I’ll use them on your posts. I also look on your Google listing and your website." },
  ]
  // The newest few, each removable.
  for (const p of [...photos].reverse().slice(0, 4)) {
    blocks.push({ kind: "doc", title: p.source === "google" ? "From your Google listing" : p.source === "website" ? "From your website" : p.source === "canva" ? "From your Canva" : "You added this", meta: p.usedCount ? `used ${p.usedCount}×` : "ready to use", text: "", image: photoUrl(p.id), square: true })
    blocks.push({ kind: "chips", items: [op({ op: "img-photo-remove", id: p.id }, "Don’t use this one")] })
  }
  const chips: Chip[] = []
  if (photos.length < MAX_PHOTOS) chips.push(addPhotosChip(photos.length ? "Add more photos" : "Add my photos"))
  chips.push(op({ op: "img-photos-sync" }, "Look for my photos again"))
  blocks.push({ kind: "chips", items: chips })
  return agent(blocks, "vc-photos")
}
