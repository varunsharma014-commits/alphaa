// Trigger rotation (pure, client-safe): across a brand's week the hook triggers rotate evenly.
// counts = how often each trigger won this brand's posts in the last 7 days (lib/creative/recent.ts).
// The writer is told which triggers to include (least used), and when the review is close the
// least-used trigger wins: an option within ROTATE_SLACK of the best total that also passes the bar.
import { HOOK_KEYS, triggerKey, type HookKey } from "./hooks"

export type TriggerCounts = Partial<Record<HookKey, number>>

/** How close (out of 10) a less-used trigger must be to the best option to win instead. */
export const ROTATE_SLACK = 0.5

export const countOf = (counts: TriggerCounts | null | undefined, k: string | null | undefined) => { const t = triggerKey(k); return t ? counts?.[t] ?? 0 : 0 }

/** The least-used triggers first (ties keep the playbook order). */
export function leastUsed(counts: TriggerCounts | null | undefined, n = 3): HookKey[] {
  return [...HOOK_KEYS].map((k, i) => ({ k, i, c: counts?.[k] ?? 0 })).sort((a, b) => a.c - b.c || a.i - b.i).slice(0, n).map((x) => x.k)
}

/** Tally the trigger keys of recent winners (legacy keys mapped to v2). */
export function tally(keys: (string | null | undefined)[]): TriggerCounts {
  const out: TriggerCounts = {}
  for (const k of keys) { const t = triggerKey(k); if (t) out[t] = (out[t] ?? 0) + 1 }
  return out
}

/**
 * The winner among ranked options (best first): the top one, unless a passing option within the
 * slack uses a trigger this brand used less this week. Returns the index into `ranked`.
 */
export function pickRotated<T extends { pass: boolean; total: number; hookType?: string | null }>(ranked: T[], counts: TriggerCounts | null | undefined, ok: (x: T) => boolean = () => true): number {
  const first = ranked.findIndex(ok)
  if (first < 0 || !counts || !Object.keys(counts).length) return first
  const top = ranked[first]
  if (!top.pass) return first
  let best = first
  for (let i = first + 1; i < ranked.length; i++) {
    const x = ranked[i]
    if (!x.pass || !ok(x) || top.total - x.total > ROTATE_SLACK) continue
    if (countOf(counts, x.hookType) < countOf(counts, ranked[best].hookType)) best = i
  }
  return best
}

/** Keep the first option of each trigger (the 5 options must use 5 different triggers). */
export function distinctTriggers<T>(items: T[], key: (t: T) => string | null | undefined): { kept: T[]; dropped: number } {
  const seen = new Set<string>()
  const kept: T[] = []
  for (const it of items) {
    const k = triggerKey(key(it)) ?? key(it) ?? ""
    if (k && seen.has(k)) continue
    seen.add(k)
    kept.push(it)
  }
  return { kept, dropped: items.length - kept.length }
}
