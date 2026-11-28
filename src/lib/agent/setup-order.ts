// The order of the guided setup (pure, tested by scripts/test-setup-order.ts).
//
// 1. The delightful, zero-effort steps first: voice ("I wrote three ways to sound like you"),
//    then brand ("Here's your brand as I read it"). Nothing to connect, something to look at.
// 2. Connections, one at a time, ordered by what pays off first for this business:
//    a local business starts with its Google listing, an online one with its website.
// 3. What I do without asking, on plans where something can go out on its own (not Starter).
// 4. Optional extras that never block "all set": email platform (Pro and up), ads access
//    (Growth), and the Google listing for an online business that may not have one.
export type SetupStepKey = "voice" | "brand" | "google" | "site" | "search" | "social" | "tracking" | "autopilot" | "email" | "ads"
export const SETUP_STEP_KEYS: SetupStepKey[] = ["voice", "brand", "google", "site", "search", "social", "tracking", "autopilot", "email", "ads"]
export type PlanTier = "starter" | "pro" | "growth"

export function setupOrder(o: { tier: PlanTier; local: boolean }): { core: SetupStepKey[]; optional: SetupStepKey[] } {
  const pro = o.tier !== "starter"
  const core: SetupStepKey[] = ["voice", "brand"]
  if (o.local) core.push("google", "site", ...(pro ? (["social"] as const) : []), "search")
  else core.push("site", "search", ...(pro ? (["social"] as const) : []))
  if (pro) core.push("tracking", "autopilot")
  const optional: SetupStepKey[] = []
  if (!o.local) optional.push("google")
  if (pro) optional.push("email")
  if (o.tier === "growth") optional.push("ads")
  return { core, optional }
}

export type SetupPick = {
  /** The one step to show now (null = nothing left to ask). */
  next: SetupStepKey | null
  /** The step shown is an optional extra: core setup is finished or parked. */
  nextOptional: boolean
  /** Core steps only; "opening soon" ones aren't counted. */
  done: number
  total: number
  /** Every counted core step is done. Optional extras never hold this back. */
  complete: boolean
}

/**
 * One step at a time: the first core step that isn't done or skipped; then optional extras;
 * then the core steps the owner skipped (asked again, still skippable).
 */
export function pickNext(order: { core: SetupStepKey[]; optional: SetupStepKey[] }, st: { ok: Iterable<SetupStepKey>; skipped?: Iterable<SetupStepKey>; soon?: Iterable<SetupStepKey> }): SetupPick {
  const ok = new Set(st.ok), skipped = new Set(st.skipped ?? []), soon = new Set(st.soon ?? [])
  const counted = order.core.filter((k) => !soon.has(k))
  const open = counted.filter((k) => !ok.has(k))
  const fresh = open.find((k) => !skipped.has(k)) ?? null
  const extra = fresh ? null : order.optional.find((k) => !ok.has(k) && !skipped.has(k) && !soon.has(k)) ?? null
  const next = fresh ?? extra ?? open[0] ?? null
  return { next, nextOptional: !!extra && next === extra, done: counted.length - open.length, total: counted.length, complete: open.length === 0 }
}
