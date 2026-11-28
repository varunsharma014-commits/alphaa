// What the UI shows for a reviewed creative ("Why this works" chips, the runner-ups as one-tap
// swaps, a waiting "Improve this post" version). Client-safe: built on the server from the stored
// CreativeReview, image ids already turned into URLs by the caller.
import { topChips, type CreativeReview } from "./types"

export type CreativeView = {
  total: number
  chips: { label: string; score: number }[]
  reason: string
  belowBar: boolean
  regenerated: boolean
  /** Runner-ups, best first (index = the `option` the swap API takes). */
  options: { headline: string; hook: string | null; total: number; why: string }[]
  improved: { headline: string; text: string; image: string | null; total: number; chips: { label: string; score: number }[]; reason: string } | null
}

export function creativeView(c: CreativeReview | null | undefined, imageUrl: (id: string) => string): CreativeView | null {
  if (!c?.picked) return null
  const scored = c.picked.total > 0
  const imp = c.improved
  return {
    total: c.picked.total,
    chips: scored ? topChips(c.picked) : [],
    reason: c.reason,
    belowBar: scored && c.belowBar,
    regenerated: c.regenerated,
    options: (c.options ?? []).map((o) => ({ headline: o.headline, hook: o.hook ?? null, total: o.total, why: o.why })),
    improved: imp ? { headline: imp.headline, text: imp.text, image: imp.imageId ? imageUrl(imp.imageId) : null, total: imp.review.picked.total, chips: imp.review.picked.total > 0 ? topChips(imp.review.picked) : [], reason: imp.review.reason } : null,
  }
}
