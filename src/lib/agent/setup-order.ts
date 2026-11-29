// The guided setup (pure, tested by scripts/test-setup-order.ts). Owner decision 2026-11-29:
// "Don't spread setup over days. Ask for a FEW important things at the start; everything else is
// when you're ready."
//
// core      the essentials, the ONLY things setup ever asks for: pick your voice (1 tap), confirm
//           your brand (1 tap) and ONE key connection: the Google listing for a local business,
//           the website for an online one. Then "You're set. I'll ask for anything else when I
//           need it."
// optional  everything else. Never an upfront step: each one is asked for at the moment of need,
//           next to the work it unlocks (lib/needs-rules.ts), and listed folded under "When
//           you're ready" on Tracking & Setup. Ads access is asked on the Ads page only.
export type SetupStepKey = "voice" | "brand" | "google" | "site" | "search" | "social" | "tracking" | "autopilot" | "email" | "ads"
export const SETUP_STEP_KEYS: SetupStepKey[] = ["voice", "brand", "google", "site", "search", "social", "tracking", "autopilot", "email", "ads"]
export type PlanTier = "starter" | "pro" | "growth"

export function setupOrder(o: { tier: PlanTier; local: boolean }): { core: SetupStepKey[]; optional: SetupStepKey[] } {
  const pro = o.tier !== "starter"
  const core: SetupStepKey[] = ["voice", "brand", o.local ? "google" : "site"]
  const optional: SetupStepKey[] = o.local ? ["site"] : ["google"]
  if (pro) optional.push("social")
  optional.push("search")
  if (pro) optional.push("tracking", "autopilot", "email")
  if (o.tier === "growth") optional.push("ads")
  return { core, optional }
}

export type SetupPick = {
  /** The one step to show now (null = nothing left to ask). */
  next: SetupStepKey | null
  /** Always false since 2026-11-29 (optional steps are never asked upfront); kept for older callers. */
  nextOptional: boolean
  /** Core steps only; "opening soon" ones aren't counted. */
  done: number
  total: number
  /** Every counted core step is done. Optional extras never hold this back. */
  complete: boolean
}

/**
 * One step at a time, essentials only: the first core step that isn't done or skipped. Optional
 * steps are never "next" (they're asked at the moment of need), and a skipped essential isn't
 * asked again here (it stays one tap away under "When you're ready").
 */
export function pickNext(order: { core: SetupStepKey[]; optional: SetupStepKey[] }, st: { ok: Iterable<SetupStepKey>; skipped?: Iterable<SetupStepKey>; soon?: Iterable<SetupStepKey> }): SetupPick {
  const ok = new Set(st.ok), skipped = new Set(st.skipped ?? []), soon = new Set(st.soon ?? [])
  const counted = order.core.filter((k) => !soon.has(k))
  const open = counted.filter((k) => !ok.has(k))
  const next = open.find((k) => !skipped.has(k)) ?? null
  return { next, nextOptional: false, done: counted.length - open.length, total: counted.length, complete: open.length === 0 }
}
