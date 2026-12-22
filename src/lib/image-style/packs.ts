// Which layout comes next. Each kind of business has its own order of favourites, the chosen style
// direction leans the pick, what the owner approved or rejected moves it, and the newest layout is
// never repeated back to back. Pure: no database, no drawing.
import { LAYOUTS } from "./layouts"
import { LAYOUT_IDS, type DirectionId, type LayoutId, type PackId, type StyleProfile } from "./profile"
import type { Content } from "./kit"

/** Industry packs: the layouts that suit each kind of business, best first. */
export const PACK_LAYOUTS: Record<PackId, LayoutId[]> = {
  health: ["splitPhoto", "checklist", "statCard", "photoBand", "testimonial", "frameCard", "offerBadge", "typeOnly", "quoteCard", "beforeAfter", "archPhoto", "bandStack"],
  food: ["archPhoto", "photoBand", "offerBadge", "frameCard", "quoteCard", "testimonial", "typeOnly", "bandStack", "splitPhoto", "statCard", "checklist", "beforeAfter"],
  trades: ["bandStack", "offerBadge", "checklist", "statCard", "beforeAfter", "photoBand", "typeOnly", "splitPhoto", "testimonial", "quoteCard", "frameCard", "archPhoto"],
  retail: ["archPhoto", "frameCard", "offerBadge", "photoBand", "typeOnly", "splitPhoto", "quoteCard", "testimonial", "bandStack", "statCard", "checklist", "beforeAfter"],
  professional: ["frameCard", "quoteCard", "statCard", "typeOnly", "checklist", "testimonial", "splitPhoto", "bandStack", "photoBand", "archPhoto", "offerBadge", "beforeAfter"],
  fitness: ["bandStack", "statCard", "typeOnly", "offerBadge", "beforeAfter", "photoBand", "checklist", "splitPhoto", "testimonial", "quoteCard", "frameCard", "archPhoto"],
  beauty: ["archPhoto", "frameCard", "testimonial", "beforeAfter", "photoBand", "quoteCard", "offerBadge", "typeOnly", "splitPhoto", "statCard", "checklist", "bandStack"],
  general: ["typeOnly", "photoBand", "splitPhoto", "statCard", "checklist", "bandStack", "frameCard", "quoteCard", "testimonial", "offerBadge", "archPhoto", "beforeAfter"],
}

/** What each style direction leans toward. */
export const DIRECTION_LAYOUTS: Record<DirectionId, LayoutId[]> = {
  bold: ["bandStack", "typeOnly", "statCard", "offerBadge", "beforeAfter"],
  clean: ["checklist", "statCard", "splitPhoto", "typeOnly", "photoBand"],
  editorial: ["frameCard", "archPhoto", "quoteCard", "typeOnly", "testimonial"],
  photo: ["photoBand", "splitPhoto", "archPhoto"],
}

/** What I learned from approvals: `up`/`down` per layout and per style direction. */
export type Stats = Record<string, { up: number; down: number }>

export type PickIn = {
  profile: StyleProfile
  content: Content
  hasPhoto: boolean
  wide?: boolean
  /** Layouts used lately, newest first. */
  recent: (string | null | undefined)[]
  stats?: Stats
  /** The writer asked for this one (visual.layout); used when it can be drawn from this content. */
  wanted?: LayoutId | null
  /** Layouts that already failed on this post. */
  tried?: LayoutId[]
}

const eligible = (id: LayoutId, i: PickIn): boolean => {
  if (i.content.index && id !== "carouselCover" && id !== "carouselInner") return false
  const L = LAYOUTS[id]
  if (i.wide && !L.wide) return false
  if (L.photo && !i.hasPhoto) return false
  if (L.needs && !L.needs(i.content)) return false
  return true
}

const learned = (s: Stats | undefined, key: string) => {
  const v = s?.[key]
  return v ? (v.up - v.down) / (v.up + v.down + 2) : 0 // -1..1, shy of the extremes until there is evidence
}

/** Layouts that draw one stop-scroll pattern: only eligible when the post carries that pattern, so "used last time" never rules them out. */
const DRAWN: LayoutId[] = ["crossOut", "notification", "fillBlank", "saidCard"]

/** Layouts that can draw this post, best first. The first one is the pick; the rest are fallbacks for a retry. */
export function rank(i: PickIn): LayoutId[] {
  const order = PACK_LAYOUTS[i.profile.pack]
  const dir = DIRECTION_LAYOUTS[i.profile.direction]
  const newest = i.recent[0]
  const scored = LAYOUT_IDS.filter((id) => eligible(id, i) && !(i.tried ?? []).includes(id) && (id !== newest || DRAWN.includes(id))).map((id) => {
    let s = 10 - (order.indexOf(id) < 0 ? order.length : order.indexOf(id)) * 0.5
    if (dir.includes(id)) s += 3 - dir.indexOf(id) * 0.4
    if (i.profile.prefer.includes(id)) s += 4
    if (i.profile.avoid.includes(id)) s -= 8
    s += learned(i.stats, `layout:${id}`) * 5
    const age = i.recent.indexOf(id)
    if (age >= 0) s -= (6 - age) * 0.9 // used lately: less likely, never forbidden past the newest
    // Content the post really has points to its own layout.
    const c = i.content
    if ((c.items?.length ?? 0) >= 2 && id === "checklist") s += 9
    if (c.quote?.text && (id === "quoteCard" || id === "testimonial")) s += 9
    if (c.before && c.after && id === "beforeAfter") s += 9
    if (c.offer && id === "offerBadge") s += 9
    if (c.stat && id === "statCard") s += c.statDerived ? 3 : 9
    if (c.swap?.wrong && id === "crossOut") s += 30
    if (c.notice?.from && id === "notification") s += 30
    if (c.blank && id === "fillBlank") s += 30
    if (c.said && id === "saidCard") s += 30
    if (i.wanted === id) s += 6
    if (i.content.index && (id === "carouselCover" || id === "carouselInner")) s += 30
    if (i.content.photo && LAYOUTS[id].photo) s += 1.5 // real pictures first
    return { id, s }
  })
  return scored.sort((a, b) => b.s - a.s).map((x) => x.id)
}

/** The background mode for the next image: the brand's modes in turn, so the feed alternates light and dark. */
export function modeFor(p: StyleProfile, count: number) { return p.modes[count % p.modes.length] ?? "light" }

/** Words of the writer's `visual.layout` onto our layouts. */
export const FROM_WRITER: Record<string, LayoutId> = { big_number: "statCard", split_screen: "splitPhoto", before_after: "beforeAfter", checklist: "checklist", quote_card: "quoteCard", screen_recording: "typeOnly" }
