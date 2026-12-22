// Three or four style directions drawn with the customer's own colours and typeface, so they pick by looking.
import { DIRECTIONS, type DirectionId, type StyleProfile } from "./profile"
import { renderStyled } from "./render"
import type { Stats } from "./packs"

export const DIRECTION_NAMES: Record<DirectionId, { name: string; blurb: string }> = {
  bold: { name: "Bold", blurb: "Big words on strong colour. Stops the scroll." },
  clean: { name: "Clean", blurb: "Light, calm and tidy. Easy to read." },
  editorial: { name: "Editorial", blurb: "Framed, quiet and magazine-like." },
  photo: { name: "Photo-led", blurb: "Your pictures first, words on a panel." },
}

export type DirectionSample = { direction: DirectionId; name: string; blurb: string; jpeg: Buffer; layout: string }

/** The four directions, each drawn the way a real post would be in that direction. */
export async function styleSamples(profile: StyleProfile, headline: string, photo?: Buffer | null): Promise<DirectionSample[]> {
  const out: DirectionSample[] = []
  for (const [i, direction] of DIRECTIONS.entries()) {
    const p = { ...profile, direction, prefer: [], avoid: [] }
    const r = await renderStyled({ profile: p, content: { headline, photo: direction === "photo" ? photo ?? null : null }, size: "portrait", look: false, count: i, mode: direction === "bold" ? "brand" : direction === "clean" ? "light" : "dark" })
    if (r) out.push({ direction, ...DIRECTION_NAMES[direction], jpeg: r.jpeg, layout: r.layout })
  }
  return out
}

/** After a few approvals the direction they like most is the default (needs 3 votes and a clear lead). */
export function likedDirection(stats: Stats | undefined, current: DirectionId): DirectionId {
  const score = (d: DirectionId) => { const v = stats?.[`style:${d}`]; return v ? v.up - v.down : 0 }
  const best = [...DIRECTIONS].sort((a, b) => score(b) - score(a))[0]
  return score(best) >= 3 && score(best) > score(current) + 1 ? best : current
}
