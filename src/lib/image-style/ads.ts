// One ad concept in every size Meta places it in: 1:1 and 4:5 (feed), 9:16 (stories/reels, inside the one safe zone
// in image-formats.ts) and 1.91:1 (link/landscape). Same words, palette and layout in each; the landscape uses the
// nearest wide layout. Words are set in code, never by an image model.
import { AD_SIZES, type AdSize } from "@/lib/image-formats"
import type { Content } from "./kit"
import type { Stats } from "./packs"
import type { LayoutId, StyleProfile } from "./profile"
import { renderStyled, type RenderIn } from "./render"

export const AD_SIZE_ORDER: AdSize[] = ["portrait", "square", "story", "landscape"]
export type AdImages = Partial<Record<AdSize, { jpeg: Buffer; layout: LayoutId }>>

export async function renderAdSizes(i: { profile: StyleProfile; content: Content; recent?: string[]; stats?: Stats; count?: number; look?: boolean }): Promise<AdImages> {
  const base: Omit<RenderIn, "size"> = { profile: i.profile, content: i.content, recent: i.recent, stats: i.stats, count: i.count, look: i.look }
  const main = await renderStyled({ ...base, size: "portrait" })
  if (!main) return {}
  const out: AdImages = { portrait: { jpeg: main.jpeg, layout: main.layout } }
  const same = { ...base, mode: main.mode as RenderIn["mode"] }
  for (const size of AD_SIZE_ORDER.slice(1)) {
    const r = size === "landscape"
      ? await renderStyled({ ...same, size, writer: null, recent: [...(i.recent ?? [])] })
      : await renderStyled({ ...same, size: size === "story" ? "storyAd" : size, force: main.layout })
    if (r) out[size] = { jpeg: r.jpeg, layout: r.layout }
  }
  return out
}
export { AD_SIZES }
