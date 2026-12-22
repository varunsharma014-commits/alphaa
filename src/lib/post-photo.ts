// The photo behind a social post when the owner has no photo of their own that fits:
// plan the shot (Claude) → take it (OpenAI images) → look at it (Claude) → retake once if it's flawed.
// It is always a mood or topic picture: never people, and never passed off as the owner's own work,
// staff, products or premises (coverage guide 11). lib/photo-type.ts sets the words on it.
import OpenAI from "openai"
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { claudeFor } from "@/lib/claude"
import { normalizePhoto } from "@/lib/photo-render"
import { SPOTS, type Spot } from "@/lib/photo-type"

const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-sunburst"
const BACKUP = "gpt-image-2.6-flare"
const EYE = "claude-sonnet-5-5"

export const aiImagesAvailable = () => !!(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY)

/** The look every picture shares. Tuned against the samples Varun approved (Dec 2026). */
export const PHOTO_LOOK = "Look: shot on a full-frame camera for a leading brand's Instagram. Bold crop with the subject large in the frame, strong directional natural light with real shadows, rich but true colour. Real photographic texture and natural imperfections, not exaggerated, not HDR. Believable physics. One clear subject. Not a render, not stock, not glossy CGI. No people, no faces, no hands. No text, letters, numbers, logos, labels or watermarks anywhere."

/** Ways to frame a shot. One is suggested per picture so a feed doesn't settle into one composition. */
const FRAMES = [
  "a huge crop: the subject enters from one side or corner, larger than the frame, against a deep, dark or strongly coloured background",
  "from directly above: a lived-in table or surface with the subject large and off to one side, long hard window shadows beside it, and one whole corner of the surface bare and evenly lit",
  "a still life beside a window: the subject large on one side, hard sun throwing its long shadow across a plain coloured wall",
  "low and close, at the subject's own level, with a softly blurred real place behind it at dusk or early morning",
  "edge to edge: one beautiful texture or material from the trade fills the whole frame, with the light raking across it",
]

/** The colour of the plain background. Left to itself the planner picks teal nearly every time. */
const GROUNDS = ["warm terracotta", "deep plum", "mustard yellow", "soft clay pink", "dark chocolate brown", "bright morning white", "cobalt blue", "forest green", "pale butter", "charcoal", "brick red", "a real place, softly out of focus"]
const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]

type Shape = "tall" | "square" | "wide"
const PX = { tall: "1024x1536", square: "1024x1024", wide: "1536x1024" } as const

/** One picture from the image model, with the faster model as the backup. Costs about 4 cents. Null on failure. */
/** Which service draws the photos: IMAGE_PROVIDER=openai|gemini, else whichever key is set (OpenAI first). Text is never drawn by the model: it is set in code afterwards. */
export type PhotoProvider = "openai" | "gemini"
export function photoProvider(): PhotoProvider | null {
  const want = (process.env.IMAGE_PROVIDER ?? "").toLowerCase()
  if (want === "gemini" && process.env.GEMINI_API_KEY) return "gemini"
  if (want === "openai" && process.env.OPENAI_API_KEY) return "openai"
  if (process.env.OPENAI_API_KEY) return "openai"
  if (process.env.GEMINI_API_KEY) return "gemini"
  return null
}

const GEMINI_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image"
const GEMINI_RATIO: Record<Shape, string> = { tall: "3:4", square: "1:1", wide: "3:2" }

async function geminiPhoto(prompt: string, shape: Shape): Promise<Buffer | null> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({ contents: [{ parts: [{ text: `${prompt.trim()}\n\n${PHOTO_LOOK}` }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: GEMINI_RATIO[shape] } } }),
      signal: AbortSignal.timeout(70_000),
    })
    if (!res.ok) { console.error("[post-photo] gemini", res.status); return null }
    const j = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data?: string }; inline_data?: { data?: string } }[] } }[] }
    const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data || p.inline_data?.data)
    const b64 = part?.inlineData?.data ?? part?.inline_data?.data
    return b64 ? Buffer.from(b64, "base64") : null
  } catch (err) {
    console.error("[post-photo] gemini", err instanceof Error ? err.message : err)
    return null
  }
}

export async function takePhoto(prompt: string, shape: Shape, provider: PhotoProvider | null = photoProvider()): Promise<Buffer | null> {
  if (!provider) return null
  if (provider === "gemini") return geminiPhoto(prompt, shape)
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 0 })
  for (const [model, timeout] of [[MODEL, 70_000], [BACKUP, 40_000]] as const) {
    try {
      const res = await client.images.generate({ model, prompt: `${prompt.trim()}\n\n${PHOTO_LOOK}`, size: PX[shape], quality: "high", output_format: "jpeg", output_compression: 92, n: 1 }, { timeout })
      const b64 = res.data?.[0]?.b64_json
      if (b64) return Buffer.from(b64, "base64")
    } catch (err) {
      console.error("[post-photo]", model, err instanceof Error ? err.message : err)
    }
  }
  return null
}

const Shot = z.object({
  photo: z.string().describe("The photograph, in 50-90 words: the one subject and how large it is in the frame, an ordinary imperfect detail, where the hard light comes from, two or three named colours, and which corner is left calm and empty."),
  scene: z.string().describe("The subject in 3-8 plain words, e.g. 'a drip hanging from an old tap'"),
  words: z.string().describe("The words set on the photo: the headline, or a shorter cut of it (2-5 words). Empty string when the photo says it better alone."),
  spot: z.enum(SPOTS).describe("The empty corner the words go in"),
})

export type Brief = {
  businessName: string | null
  businessType: string | null
  city: string | null
  headline: string
  topic: string
  /** The writer's picture idea. */
  direction?: string | null
  /** Subjects used lately, so the feed doesn't repeat itself. */
  recent?: string[]
  shape?: Shape
  /** The brand's palette and photo mood (image-style/profile.ts photoBrief): the picture is shot in these colours. */
  palette?: string | null
  mood?: string | null
}

const numbers = (s: string): string[] => s.match(/\d+(?:[.,]\d+)*/g) ?? ([] as string[])
const wordsOf = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) ?? ([] as string[])

/** The words may only be the headline or a cut of it: nothing the owner's facts didn't already say. */
export function safeWords(words: string, headline: string): string {
  const w = words.trim().replace(/\s+/g, " ").replace(/^["“]|["”]$/g, "").replace(/\.$/, "")
  if (!w) return ""
  const have = new Set(wordsOf(headline))
  const fits = wordsOf(w).every((x) => have.has(x)) && numbers(w).every((n) => numbers(headline).includes(n))
  const kept = fits ? w : headline.trim().replace(/\.$/, "")
  return wordsOf(kept).length <= 7 ? kept : ""
}

async function planShot(b: Brief, fix?: string | null): Promise<z.infer<typeof Shot> | null> {
  const msg = await claudeFor("social").messages.parse({
    model: EYE,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(Shot) },
    messages: [{ role: "user", content: `You are the photo director for a small business's Instagram. Plan ONE photograph for this post. The bar is the best brand accounts: one real thing, shot close, in beautiful light, that a person stops for.

Business: ${b.businessType || "local business"}${b.city ? ` in ${b.city}` : ""}
Post headline: ${b.headline}
What the post is about: ${b.topic.slice(0, 300)}
${b.palette ? `The brand's colours: ${b.palette}. Let the photo's colours sit with them (never as flat fills, never teal unless that is the brand's colour).` : ""}
${b.mood?.trim() ? `The feeling of the brand's pictures: ${b.mood.trim().slice(0, 240)}` : ""}
${b.direction?.trim() ? `The writer's picture idea (improve it, or replace it if it is a cliché): ${b.direction.trim().slice(0, 300)}` : ""}
${b.recent?.length ? `Used lately, so pick another subject from this same trade, in a different colour: ${b.recent.slice(0, 6).join("; ")}` : ""}
${b.shape === "wide" ? "The frame is wide (3:2)." : b.shape === "square" ? "The frame is square." : "The frame is tall (2:3). The top and bottom tenth may be trimmed, so keep the subject clear of them."}

Three that worked, for the level of detail and boldness (never reuse their subjects):
- "Macro photo of a single swollen water drop about to fall from the spout of an old brushed-steel kitchen tap, crisp highlight inside the drop, plain deep bottle-green wall behind, out of focus, cool side light. Tap enters from the top right. The lower left is empty smooth green."
- "Overhead photo of a sunlit worn oak cafe table after breakfast: a half-drunk flat white, a torn croissant with flakes scattered everywhere, crumpled linen napkin, long hard window-frame shadows crossing the table. Cream, caramel and oak tones."
- "Low close-up of a car's front winter tyre pressed into fresh snow at blue hour, deep tread packed with snow, warm glow of the headlight just above. The upper left is calm dark blue."

How to plan it:
- Frame it like this, unless the subject clearly needs another way: ${any(FRAMES)}.
- Where there is a plain background, make it ${any(GROUNDS)}, or the colour that belongs to the subject. Never teal or blue-green.
- One specific thing from this trade or from the customer's own life that makes the headline land in two seconds. Someone who sees the photo and the headline together must get the link at once: a pretty object that has nothing to do with the topic is a failure. It is LARGE: it fills half the frame or more. A small object alone in front of a big empty wall is the most common failure.
- Beautiful to look at, even when the topic isn't. For health, money, law or bad news, show the pleasant everyday side of it (a toothbrush in a glass in hard morning sun, a coffee going cold beside a pen), never the problem itself: no blood, stains, dirt, mould, pests, wounds, litter.
- Something ordinary and imperfect in it: a crumb, a drip, wear, a crease.
- Strong light with a direction and a time of day. Real colour: name it. Not beige on grey, not dim, not flat.
- One corner stays plain and empty for the words: about half the width and a third of the height, one smooth colour, with no part of the subject reaching into it. Say which corner, and say what plain thing is there. An edge-to-edge shot doesn't need one: leave the words empty then.
- Simple physics the camera model can't get wrong: still objects, at most one drop or a wisp of steam. No reflections that must match, no mechanisms with small parts (clips, hinges, chains, gears), no thin strands, no maps, screens, documents with writing, signs, clocks or packaging.

Never: people, hands or faces; anything written; brand names; a fake shop, team, finished job or product that could be taken for this business's own; clichés (light bulbs, handshakes, arrows, puzzle pieces, megaphones, a laptop on a desk, floating objects, piles of coins).

Words on the photo: use the headline as it is, or cut it to its strongest 2-5 words. Use only words that are in the headline, in the same order. Give an empty string only if the photo truly says it alone.${fix ? `\n\nThe last photo was rejected: ${fix}. Plan a simpler one that can't go wrong that way.` : ""}` }],
  })
  return msg.parsed_output ?? null
}

const Look = z.object({
  flaws: z.array(z.enum(["impossible_physics", "melted_or_warped_object", "text_or_logo", "person_or_hand", "looks_like_cg_or_stock", "unclear_subject", "unappealing", "nothing_to_do_with_the_post", "could_be_taken_for_their_own_shop"])).describe("Only flaws an ordinary person would notice scrolling. Empty if it's good."),
  why: z.string().describe("The worst flaw in one short sentence, or empty"),
  spot: z.enum([...SPOTS, "none"]).describe("The corner where large words would cover nothing that matters. none if every corner has something in it."),
})
export type Verdict = z.infer<typeof Look>

const jpegBlock = (jpeg: Buffer) => ({ type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: jpeg.toString("base64") } })

/** Look at a made photo the way a picky photo editor would. */
export async function judgePhoto(photo: Buffer, scene: string, headline: string): Promise<Verdict | null> {
  const small = await normalizePhoto(photo, 900)
  if (!small) return null
  const msg = await claudeFor("social").messages.parse({
    model: EYE,
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(Look) },
    messages: [{ role: "user", content: [jpegBlock(small.jpeg), { type: "text", text: `You are a picky photo editor at a brand people admire. This photo is meant to show: ${scene}. It goes on a business's social feed with the headline "${headline.slice(0, 120)}". Look closely at liquids, handles, edges, stems, joins and shadows. Would it embarrass the business? Name real flaws only; a good, imperfect photo has none. Unappealing means dim, flat, dirty-looking, or a small thing lost in an empty frame: something people scroll past. It has nothing to do with the post only if people would wonder why it is there (a pear for a post about invoices).` }] }],
  })
  return msg.parsed_output ?? null
}

const OwnLook = z.object({
  usable: z.boolean().describe("false if the photo is blurry, very dark, a screenshot, a flyer or logo file, or already has large words designed onto it"),
  fits: z.boolean().describe("true if the photo makes sense next to this headline. A photo of the business, its work, place or team fits most posts; false if it shows something else than the headline talks about and would confuse people."),
  room_for_words: z.enum([...SPOTS, "none"]).describe("The corner where large words would cover no face, product or detail that matters. none if there isn't one."),
})

/** One of the owner's own photos: can it carry this post, and where could words sit? */
export async function lookAtOwnPhoto(photo: Buffer, headline: string): Promise<{ usable: boolean; fits: boolean; spot: Spot | null } | null> {
  const small = await normalizePhoto(photo, 800)
  if (!small) return null
  const msg = await claudeFor("social").messages.parse({
    model: EYE,
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(OwnLook) },
    messages: [{ role: "user", content: [jpegBlock(small.jpeg), { type: "text", text: `A small business owner's own photo. Can it be the picture for a social post with the headline "${headline.slice(0, 120)}", and is there a corner with room for large words? Phone photos are fine: real beats perfect. Don't guess who anyone is.` }] }],
  })
  const o = msg.parsed_output
  return o ? { usable: o.usable, fits: o.fits, spot: o.room_for_words === "none" ? null : o.room_for_words } : null
}

export type Taken = { photo: Buffer; words: string; spot: Spot | null; scene: string; tries: number }

/** Matters of taste: worth one retake, but not worth going without a picture. The rest are never used. */
const TASTE = ["looks_like_cg_or_stock", "unappealing"]

/** Plan → take → check, with one retake. Null if it can't be done or both takes are really flawed. */
export async function photoForPost(b: Brief): Promise<Taken | null> {
  if (!aiImagesAvailable()) return null
  let fix: string | null = null
  let spare: Taken | null = null
  const started = Date.now()
  for (let tries = 1; tries <= 2; tries++) {
    // A retake only if there's time for it: callers have 120-180 s in all.
    if (tries > 1 && Date.now() - started > 65_000) return spare
    const shot = await planShot(b, fix)
    if (!shot) return spare
    const photo = await takePhoto(shot.photo, b.shape ?? "tall")
    if (!photo) return spare
    const seen = await judgePhoto(photo, shot.scene, b.headline).catch((err) => { console.error("[post-photo] judge", err instanceof Error ? err.message : err); return null })
    // Not looked at = not used: a warped picture on a customer's feed is worse than a plain one.
    if (seen && seen.flaws.every((f) => TASTE.includes(f))) {
      const taken: Taken = { photo, words: safeWords(shot.words, b.headline) || (seen.spot === "none" ? "" : safeWords(b.headline, b.headline)), spot: seen.spot === "none" ? null : seen.spot, scene: shot.scene.trim().slice(0, 100), tries }
      if (!seen.flaws.length) return taken
      spare ??= taken
    }
    fix = seen ? `${seen.flaws.join(", ")}${seen.why ? ` (${seen.why})` : ""}` : "it could not be checked"
    console.warn("[post-photo] retake", fix)
  }
  return spare
}
