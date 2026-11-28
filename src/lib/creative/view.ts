// What the UI shows for a reviewed creative ("Why this works" chips with the trigger and the
// share/save score, the picture idea, the runner-ups as one-tap swaps, a waiting "Improve this
// post" version). Client-safe: built on the server from the stored CreativeReview, image ids
// already turned into URLs by the caller.
import { LAYOUT_NAME, triggerName, type VisualLayout } from "./hooks"
import { topChips, type CreativeReview } from "./types"

export type CreativeView = {
  total: number
  chips: { label: string; score: number }[]
  /** The hook trigger that won ("Loss aversion & warning"), or null. */
  trigger: string | null
  /** "Worth saving or sending" 1-10, null on reviews from before it was scored. */
  share: number | null
  /** "Picture idea": the layout + one-sentence direction (for Canva or a photo of their own). */
  visual: { layout: string; direction: string } | null
  reason: string
  belowBar: boolean
  regenerated: boolean
  /** Runner-ups, best first (index = the `option` the swap API takes). */
  options: { headline: string; hook: string | null; total: number; why: string; trigger?: string | null }[]
  improved: { headline: string; text: string; image: string | null; total: number; chips: { label: string; score: number }[]; reason: string; trigger: string | null; share: number | null } | null
}

const shareOf = (s: { shareSave?: number } | null | undefined) => (typeof s?.shareSave === "number" && s.shareSave > 0 ? s.shareSave : null)

export function creativeView(c: CreativeReview | null | undefined, imageUrl: (id: string) => string): CreativeView | null {
  if (!c?.picked) return null
  const scored = c.picked.total > 0
  const imp = c.improved
  const v = c.picked.visual
  return {
    total: c.picked.total,
    chips: scored ? topChips(c.picked) : [],
    trigger: triggerName(c.picked.hookType),
    share: scored ? shareOf(c.picked.scores) : null,
    visual: v?.direction ? { layout: LAYOUT_NAME[v.layout as VisualLayout] ?? v.layout, direction: v.direction } : null,
    reason: c.reason,
    belowBar: scored && c.belowBar,
    regenerated: c.regenerated,
    options: (c.options ?? []).map((o) => ({ headline: o.headline, hook: o.hook ?? null, total: o.total, why: o.why, trigger: triggerName(o.hookType) })),
    improved: imp ? { headline: imp.headline, text: imp.text, image: imp.imageId ? imageUrl(imp.imageId) : null, total: imp.review.picked.total, chips: imp.review.picked.total > 0 ? topChips(imp.review.picked) : [], reason: imp.review.reason, trigger: triggerName(imp.review.picked.hookType), share: imp.review.picked.total > 0 ? shareOf(imp.review.picked.scores) : null } : null,
  }
}
