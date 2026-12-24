// The first-run job set: what I start the moment a customer pays. Pure state machine (no database,
// no network), so the order, retries and resume-after-a-deploy rules are testable on their own.
// The runner and the step bodies are in lib/first-run.ts. Tested in scripts/test-first-run.ts.

export const STEP_KEYS = ["import", "ai_scan", "site_check", "competitors", "brand", "week", "keywords"] as const
export type StepKey = (typeof STEP_KEYS)[number]
export type StepStatus = "waiting" | "running" | "done" | "skipped" | "failed"

/** Owner-facing, first person. */
export const STEP_LABEL: Record<StepKey, string> = {
  import: "Bringing over what I made in your free AI check",
  ai_scan: "Asking the four AIs your customers’ questions",
  site_check: "Checking your website",
  competitors: "Finding your competitors",
  brand: "Reading your logo, colours and voice",
  week: "Writing your first week",
  keywords: "Building your topic plan",
}
export const STEP_HREF: Record<StepKey, string> = {
  import: "/dashboard",
  ai_scan: "/dashboard/citations",
  site_check: "/dashboard/tracking?tab=health",
  competitors: "/dashboard/research?tab=competitors",
  brand: "/dashboard/settings/business",
  week: "/dashboard/social/calendar",
  keywords: "/dashboard/research?tab=plan",
}

/**
 * What each step waits for. The free check comes in first (the brand read and the competitor step
 * use it); the topic plan needs the questions and competitors; the week is written last so it can
 * use all of it. A step waits until everything before it has ENDED (done, skipped or failed).
 */
export const NEEDS: Record<StepKey, StepKey[]> = {
  import: [],
  brand: ["import"],
  ai_scan: ["import"],
  site_check: ["import"],
  competitors: ["import"],
  keywords: ["ai_scan", "competitors"],
  week: ["import", "brand", "ai_scan", "site_check", "competitors", "keywords"],
}

export const MAX_TRIES = 3
/** A running step with no heartbeat for this long was cut off (deploy restart): it goes back to waiting. */
export const STALE_MS = 4 * 60_000
/** After this long, whatever is still waiting is left to the weekly checks. */
export const GIVE_UP_MS = 72 * 3_600_000

export type Step = {
  key: StepKey
  status: StepStatus
  /** One real fact for the owner, set when the step ends. */
  detail?: string
  href?: string
  tries: number
  startedAt?: string
  finishedAt?: string
  /** Not before this time (a quota or the day's AI budget ran out). */
  notBefore?: string
  /** Internal note for logs, never shown. */
  note?: string
  /** The week run row this step started. */
  ref?: string
}
export type FirstRunState = {
  v: 1
  source: "checkout" | "shopify" | "wix" | "comped" | "catchup" | "manual"
  startedAt: string
  finishedAt: string | null
  steps: Step[]
  /** Heartbeat of the process running it, and which process. */
  beat: string | null
  runner: string | null
}

export const ended = (s: StepStatus) => s === "done" || s === "skipped" || s === "failed"

export function newState(source: FirstRunState["source"], now = new Date()): FirstRunState {
  return { v: 1, source, startedAt: now.toISOString(), finishedAt: null, steps: STEP_KEYS.map((key) => ({ key, status: "waiting", tries: 0 })), beat: null, runner: null }
}

export const stepOf = (s: FirstRunState, key: StepKey) => s.steps.find((x) => x.key === key)!
const patch = (s: FirstRunState, key: StepKey, p: Partial<Step>): FirstRunState => ({ ...s, steps: s.steps.map((x) => (x.key === key ? { ...x, ...p } : x)) })

/** A step that was sent to wait for tomorrow (quota or the day's AI budget) no longer holds up the steps after it. */
export const LONG_WAIT_MS = 30 * 60_000
export const isLongWait = (x: Step, now: Date) => x.status === "waiting" && !!x.notBefore && Date.parse(x.notBefore) - now.getTime() > LONG_WAIT_MS

/**
 * Steps that may start now: waiting, everything they need has ended (or is waiting for tomorrow, so
 * one step that ran out of quota cannot keep the first week from being written), and not before their retry time.
 */
export function runnable(s: FirstRunState, now = new Date()): StepKey[] {
  if (s.finishedAt) return []
  return s.steps
    .filter((x) => x.status === "waiting" && (!x.notBefore || Date.parse(x.notBefore) <= now.getTime()) && NEEDS[x.key].every((k) => ended(stepOf(s, k).status) || isLongWait(stepOf(s, k), now)))
    .map((x) => x.key)
}

/** The sentence a step ends on when I still don't know what the business sells (the owner answers on the first-run screen). */
export const ASK_TYPE_DETAIL = "Tell me what you sell and I’ll do this right away."
/** The steps that need to know what the business sells; answering reopens them. */
export const TYPE_STEPS: StepKey[] = ["ai_scan", "competitors", "keywords"]

/** The owner answered: the steps that were waiting on the answer go back to waiting; a closed run reopens. */
export function reopenForType(s: FirstRunState): FirstRunState {
  let next = s
  for (const k of TYPE_STEPS) {
    const st = stepOf(next, k)
    if (st.status === "skipped" && st.detail === ASK_TYPE_DETAIL) next = patch(next, k, { status: "waiting", detail: undefined, finishedAt: undefined, tries: 0, notBefore: undefined, note: undefined })
  }
  return next === s ? s : { ...next, finishedAt: null }
}

/** Does the screen still owe the owner the "what do you sell" question? */
export const asksForType = (s: FirstRunState) => TYPE_STEPS.some((k) => stepOf(s, k).detail === ASK_TYPE_DETAIL && stepOf(s, k).status === "skipped")

export function begin(s: FirstRunState, key: StepKey, now = new Date()): FirstRunState {
  const st = stepOf(s, key)
  return patch(s, key, { status: "running", tries: st.tries + 1, startedAt: now.toISOString(), notBefore: undefined })
}

export type StepResult =
  | { status: "done" | "skipped"; detail?: string; ref?: string }
  /** Try again later (quota, the day's AI budget, a service that didn't answer). */
  | { status: "retry"; note: string; afterMs?: number; ref?: string }
  | { status: "failed"; note: string }

/** Skipped steps say this when I ran out of tries: the weekly checks pick the work up. */
export const LATER = "I’ll pick this up in my weekly check."

export function finish(s: FirstRunState, key: StepKey, r: StepResult, now = new Date()): FirstRunState {
  const st = stepOf(s, key)
  const at = now.toISOString()
  let next: FirstRunState
  if (r.status === "retry") {
    next = st.tries >= MAX_TRIES
      ? patch(s, key, { status: "skipped", detail: LATER, note: r.note, finishedAt: at, ...(r.ref ? { ref: r.ref } : {}) })
      : patch(s, key, { status: "waiting", note: r.note, notBefore: new Date(now.getTime() + (r.afterMs ?? 10 * 60_000)).toISOString(), ...(r.ref ? { ref: r.ref } : {}) })
  } else if (r.status === "failed") {
    next = st.tries >= MAX_TRIES ? patch(s, key, { status: "failed", note: r.note, finishedAt: at }) : patch(s, key, { status: "waiting", note: r.note, notBefore: new Date(now.getTime() + 5 * 60_000).toISOString() })
  } else {
    next = patch(s, key, { status: r.status, finishedAt: at, note: undefined, ...(r.detail ? { detail: r.detail } : {}), ...(r.ref ? { ref: r.ref } : {}) })
  }
  return close(next, now)
}

/** Finished when every step has ended. */
export function close(s: FirstRunState, now = new Date()): FirstRunState {
  if (s.finishedAt || !s.steps.every((x) => ended(x.status))) return s
  return { ...s, finishedAt: now.toISOString(), beat: null, runner: null }
}

/**
 * Called before a process takes the run over: steps left "running" by a process that died (no
 * heartbeat for STALE_MS, or `force` when this process knows it isn't running them) go back to
 * waiting. A step that already used its tries ends as skipped. Past GIVE_UP_MS everything left ends.
 */
export function recover(s: FirstRunState, now = new Date(), force = false): FirstRunState {
  if (s.finishedAt) return s
  const stale = force || !s.beat || now.getTime() - Date.parse(s.beat) > STALE_MS
  let next = s
  if (stale) {
    for (const st of s.steps) {
      if (st.status !== "running") continue
      next = st.tries >= MAX_TRIES ? patch(next, st.key, { status: "skipped", detail: LATER, note: "cut off", finishedAt: now.toISOString() }) : patch(next, st.key, { status: "waiting", note: "cut off" })
    }
  }
  if (now.getTime() - Date.parse(s.startedAt) > GIVE_UP_MS) {
    for (const st of next.steps) if (!ended(st.status) && (stale || st.status === "waiting")) next = patch(next, st.key, { status: "skipped", detail: LATER, finishedAt: now.toISOString() })
  }
  return close(next, now)
}

/** Does another process hold this run right now? */
export function heldElsewhere(s: FirstRunState, me: string, now = new Date()): boolean {
  return !!s.runner && s.runner !== me && !!s.beat && now.getTime() - Date.parse(s.beat) <= STALE_MS
}

/** When the tick should look again (the earliest retry time), or null when nothing is waiting on time. */
export function nextWake(s: FirstRunState): Date | null {
  const times = s.steps.filter((x) => x.status === "waiting" && x.notBefore).map((x) => Date.parse(x.notBefore!))
  return times.length ? new Date(Math.min(...times)) : null
}

/** Until tomorrow's quota opens (UTC midnight + 5 min). */
export function msToTomorrow(now = new Date()): number {
  const t = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 5)
  return t - now.getTime()
}

// ── The contract the first-run screen reads (GET /api/workspace/first-run) ───────────────────
export type FirstRunStep = { key: StepKey; label: string; status: StepStatus; detail?: string; href?: string; /** Waiting for tomorrow (quota or budget): not work in progress. */ parked?: boolean }
export type FirstRunMade = { kind: "page" | "social" | "google" | "email" | "idea"; id: string; title: string; thumb?: string; href: string; fromFreeCheck: boolean; /** Already went out (real status, lib/first-run.ts). */ live?: boolean; url?: string | null }
export type FirstRun = { active: boolean; startedAt: string | null; finishedAt: string | null; steps: FirstRunStep[]; made: FirstRunMade[]; dismissedAt: string | null; /** I still need to know what the business sells. */ askType?: boolean }

export const NO_FIRST_RUN: FirstRun = { active: false, startedAt: null, finishedAt: null, steps: [], made: [], dismissedAt: null }
/** The screen stays available this long after the run started (until dismissed). */
export const ACTIVE_MS = 14 * 86_400_000

/** What a step that waits for tomorrow says. */
export const PARKED_DETAIL = "I’ll try this again tomorrow."

export function publicSteps(s: FirstRunState, now = new Date()): FirstRunStep[] {
  return STEP_KEYS.map((key) => {
    const st = stepOf(s, key)
    const parked = isLongWait(st, now)
    return { key, label: STEP_LABEL[key], status: st.status, ...(parked ? { parked: true, detail: PARKED_DETAIL } : st.detail ? { detail: st.detail } : {}), ...(st.status === "done" ? { href: STEP_HREF[key] } : {}) }
  })
}
