// The writer's stop-scroll pattern (lib/creative/hooks.ts PATTERNS) as content the layouts can draw. Pure: no fonts, no network.
import type { Visual } from "@/lib/creative/hooks"
import type { Content } from "./kit"

/**
 * What the image maker draws for the writer's stop-scroll pattern (lib/creative/hooks.ts PATTERNS).
 * Null = the pattern is a photo or a plain line, or its extra words are missing: the usual picture.
 */
export function patternContent(headline: string, v: Visual | null | undefined): Content | null {
  const p = v?.parts, t = (s: string | null | undefined) => s?.trim() || ""
  switch (v?.pattern) {
    case "cross_out": return t(p?.wrong) ? { headline, swap: { wrong: t(p?.wrong) } } : null
    case "familiar_object": return t(p?.from) ? { headline, notice: { from: t(p?.from) } } : null
    case "fill_blank": return { headline: headline.replace(/[\s_.…]+$/, ""), blank: true }
    case "before_after_split": return t(p?.before) && t(p?.after) ? { headline, before: { text: t(p?.before) }, after: { text: t(p?.after) } } : null
    case "their_words": return { headline, said: true }
    default: return null
  }
}
