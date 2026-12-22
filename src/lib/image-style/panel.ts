// "Your look" in the images thread: four style directions drawn with the brand's own colours and typeface,
// plus a small editor for the profile. Approving a direction teaches later picks (store.ts).
import { agent, type Block, type Chip, type Message } from "@/lib/agent/types"
import { imageUrl } from "@/lib/images"
import { imageSettings, saveImageSettings, storePostImage } from "@/lib/post-images"
import { db } from "@/lib/db"
import { DIRECTION_NAMES, styleSamples } from "./directions"
import { DIRECTIONS, MOTIFS, type DirectionId } from "./profile"
import { loadProfile } from "./store"

const op = (body: Record<string, string>, label: string, on = false): Chip => ({ label: on ? `✓ ${label}` : label, primary: on, action: { type: "agent-op", endpoint: "voice", body } })

/** The sample ids for each direction, drawn once and kept until the profile changes. */
async function samples(userId: string, headline: string): Promise<Partial<Record<DirectionId, string>>> {
  const s = await imageSettings(userId)
  const have = s.dirSamples ?? {}
  const ok = await Promise.all(DIRECTIONS.map(async (d) => [d, have[d] && (await db.mockActivity.count({ where: { id: have[d], userId, type: "post_image" } })) ? have[d] : null] as const))
  if (ok.every(([, id]) => id)) return have
  const profile = await loadProfile(userId)
  const made: Partial<Record<DirectionId, string>> = {}
  for (const r of await styleSamples(profile, headline)) made[r.direction] = (await storePostImage(userId, r.jpeg, headline, "style_sample", { format: "portrait", styled: { layout: r.layout, direction: r.direction } })).id
  await saveImageSettings(userId, { dirSamples: made })
  return made
}

export async function lookMessages(userId: string): Promise<Message[]> {
  const profile = await loadProfile(userId)
  const ids = await samples(userId, "Your posts, in your style").catch((err) => { console.error("[look] samples", err instanceof Error ? err.message : err); return {} as Partial<Record<DirectionId, string>> })
  const blocks: Block[] = [{ kind: "text", text: "Pick your style" }, { kind: "text", text: "Same words, four looks, all in your colours and typeface. Pick the one that feels like you. I learn from what you approve and skip." }]
  for (const d of DIRECTIONS) {
    const id = ids[d]
    blocks.push({ kind: "doc", title: DIRECTION_NAMES[d].name, meta: profile.direction === d ? "using this" : "", text: DIRECTION_NAMES[d].blurb, ...(id ? { image: imageUrl(id), square: false } : {}) })
  }
  blocks.push({ kind: "chips", items: DIRECTIONS.map((d) => op({ op: "img-direction", value: d }, DIRECTION_NAMES[d].name, profile.direction === d)) })
  blocks.push({ kind: "text", text: `Your colours: ${profile.colors.primary} main, ${profile.colors.secondary} support, ${profile.colors.accent} for buttons and badges only. Your typeface: ${profile.font.head ?? "one of mine that suits your trade"}.` })
  blocks.push({ kind: "chips", items: [
    { label: "Change my colours, typeface or mood", action: { type: "agent-op", endpoint: "voice", body: { op: "img-look" }, form: {
      text: "Colours are hex codes like #0f766e. Leave a field as it is to keep it.",
      fields: [
        { name: "primary", label: "Main colour (60% of the image)", type: "text", value: profile.colors.primary },
        { name: "secondary", label: "Support colour (30%)", type: "text", value: profile.colors.secondary },
        { name: "accent", label: "Accent for buttons and badges (10%)", type: "text", value: profile.colors.accent },
        { name: "font", label: "Headline typeface (a Google Fonts name)", type: "text", value: profile.font.head ?? "" },
        { name: "mood", label: "The feeling of your photos", type: "textarea", value: profile.mood },
        { name: "motif", label: `Background pattern: ${MOTIFS.join(", ")}`, type: "text", value: profile.motif },
      ],
      cta: "Save my look",
    } } },
  ] })
  return [agent(blocks, "vc-look")]
}
