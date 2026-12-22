// The customer's style profile and what they have approved: kept in their agent settings (no migration).
import { ensureBrandKit } from "@/lib/brand-kit"
import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { applyEdit, deriveProfile, isLayoutId, type DirectionId, type LayoutId, type StyleProfile } from "./profile"
import type { Stats } from "./packs"

export type StyleState = { profile?: StyleProfile; stats?: Stats; recent?: LayoutId[]; count?: number }

const state = async (userId: string): Promise<StyleState> => (await getAgentSettings(userId)).images?.look ?? {}
const put = async (userId: string, next: StyleState) => {
  const images = (await getAgentSettings(userId)).images ?? { style: "card" as const }
  await saveAgentSettings(userId, { images: { ...images, look: next, at: new Date().toISOString() } })
}

/** Their profile: brand data + the kind of business + what they edited by hand. */
export async function loadProfile(userId: string): Promise<StyleProfile> {
  const [u, brand, settings, st] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true } }),
    ensureBrandKit(userId).catch(() => null),
    getAgentSettings(userId),
    state(userId),
  ])
  const style = (settings.voice as { style?: string } | undefined)?.style ?? null
  return deriveProfile({ name: u?.businessName ?? "", businessType: u?.businessType ?? "", brand: brand as never, voice: { style }, stored: st.profile ?? null })
}

export async function saveProfile(userId: string, patch: Parameters<typeof applyEdit>[1]): Promise<StyleProfile> {
  const next = applyEdit(await loadProfile(userId), patch)
  await put(userId, { ...(await state(userId)), profile: next })
  return next
}

export async function styleContext(userId: string): Promise<{ profile: StyleProfile; stats: Stats; recent: LayoutId[]; count: number }> {
  const [profile, st] = await Promise.all([loadProfile(userId), state(userId)])
  return { profile, stats: st.stats ?? {}, recent: st.recent ?? [], count: st.count ?? 0 }
}

/** Remember which layout was just used (newest first) so the next post never repeats it. */
export async function noteUsed(userId: string, layout: LayoutId): Promise<void> {
  const st = await state(userId)
  await put(userId, { ...st, recent: [layout, ...(st.recent ?? [])].slice(0, 8), count: (st.count ?? 0) + 1 })
}

/** An approval or a rejection counts for the layout and for the style direction, so later picks lean toward what they like. */
export async function recordImageFeedback(userId: string, f: { layout?: string | null; direction?: DirectionId | string | null; approved: boolean }): Promise<void> {
  const st = await state(userId)
  const stats: Stats = { ...(st.stats ?? {}) }
  const bump = (k: string) => { const c = stats[k] ?? { up: 0, down: 0 }; stats[k] = f.approved ? { ...c, up: c.up + 1 } : { ...c, down: c.down + 1 } }
  if (f.layout && isLayoutId(f.layout)) bump(`layout:${f.layout}`)
  if (f.direction) bump(`style:${f.direction}`)
  await put(userId, { ...st, stats })
}

/** Feedback for a stored post image, read from the layout it recorded. */
export async function feedbackForImage(userId: string, imageId: string, approved: boolean): Promise<void> {
  const row = await db.mockActivity.findFirst({ where: { id: imageId, userId, type: "post_image" }, select: { metadata: true } })
  const m = row?.metadata as { styled?: { layout?: string; direction?: string } } | null
  if (m?.styled) await recordImageFeedback(userId, { layout: m.styled.layout, direction: m.styled.direction, approved })
}
