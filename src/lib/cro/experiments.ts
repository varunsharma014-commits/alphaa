// One test at a time, written down before it runs. Pure. Winnie logs the idea, the owner runs it
// in their own tool, Winnie reads the result. Tests: scripts/test-marketing-checks.ts
export type Experiment = { id: string; page: string; change: string; hypothesis: string; metric: "clicks" | "calls" | "forms" | "orders"; startedAt: string | null; a: { visits: number; wins: number }; b: { visits: number; wins: number } }

/** Visits needed per version to see a change from `base` rate to `base * lift` (95% / 80%, two-sided). */
export function sampleSize(baseRate: number, lift = 1.2): number {
  const p1 = Math.max(0.001, Math.min(0.95, baseRate)), p2 = Math.min(0.99, p1 * lift)
  const zA = 1.96, zB = 0.84, v = p1 * (1 - p1) + p2 * (1 - p2)
  return Math.ceil(((zA + zB) ** 2 * v) / ((p2 - p1) ** 2))
}

export type Verdict = { state: "keep_running" | "b_wins" | "a_wins" | "no_difference"; text: string }
/** Two-proportion z test. Never calls a winner before each side has `minVisits` visits. */
export function verdict(e: Pick<Experiment, "a" | "b">, minVisits = 200): Verdict {
  const { a, b } = e
  if (a.visits < minVisits || b.visits < minVisits) return { state: "keep_running", text: `Keep it running. Each version needs at least ${minVisits} visits (A has ${a.visits}, B has ${b.visits}).` }
  const pa = a.wins / a.visits, pb = b.wins / b.visits, pool = (a.wins + b.wins) / (a.visits + b.visits)
  const se = Math.sqrt(pool * (1 - pool) * (1 / a.visits + 1 / b.visits))
  const z = se === 0 ? 0 : (pb - pa) / se
  if (Math.abs(z) < 1.96) return { state: "no_difference", text: "No clear winner yet. Keep the simpler version, or run longer." }
  return z > 0 ? { state: "b_wins", text: "Version B is winning. Keep it." } : { state: "a_wins", text: "Version A is winning. Keep the original." }
}
