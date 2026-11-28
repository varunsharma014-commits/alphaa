// The first-run screen's view of `GET /api/workspace/first-run` (server: lib/first-run.ts
// `getFirstRun`). Client-safe: types, small helpers and the dev preview samples only.
import type { Act } from "./briefing"

export type FirstRunStepKey = "import" | "ai_scan" | "site_check" | "competitors" | "brand" | "week" | "keywords"
export type FirstRunStatus = "waiting" | "running" | "done" | "skipped" | "failed"
export type FirstRunStep = { key: FirstRunStepKey; label: string; status: FirstRunStatus; detail?: string; href?: string }
export type FirstRunMadeKind = "page" | "social" | "google" | "email" | "idea"
export type FirstRunMade = { kind: FirstRunMadeKind; id: string; title: string; thumb?: string | null; href: string; fromFreeCheck: boolean }
export type FirstRun = {
  active: boolean
  startedAt: string
  finishedAt: string | null
  steps: FirstRunStep[]
  made: FirstRunMade[]
  dismissedAt: string | null
}

/** What the page knows about the account, worked out on the server (dashboard/page.tsx). */
export type FirstRunCtx = {
  /** First name, else the business name, else null ("You're in."). */
  name: string | null
  /** "Starter" / "Pro" / "Growth", null when there is no paid plan to name. */
  planName: string | null
  autopilot: boolean
  /** Which kinds can go out today (their destination is connected). */
  can: { page: boolean; google: boolean; social: boolean }
  /** The one optional connection worth making now, null when it's already connected. */
  next: { key: "google" | "site"; title: string; text: string; act: Act } | null
}

/** Accepts whatever the endpoint sent and returns a safe FirstRun, or null when it isn't one. */
export function readFirstRun(raw: unknown): FirstRun | null {
  if (!raw || typeof raw !== "object") return null
  const r = raw as Partial<FirstRun>
  if (typeof r.active !== "boolean" || !Array.isArray(r.steps)) return null
  const str = (v: unknown) => (typeof v === "string" ? v : v instanceof Date ? v.toISOString() : null)
  return {
    active: r.active,
    startedAt: str(r.startedAt) ?? "",
    finishedAt: str(r.finishedAt),
    steps: r.steps.filter((s) => s && typeof s.key === "string" && typeof s.label === "string" && typeof s.status === "string"),
    made: Array.isArray(r.made) ? r.made.filter((m) => m && typeof m.id === "string" && typeof m.title === "string") : [],
    dismissedAt: str(r.dismissedAt),
  }
}

export const isOpen = (s: FirstRunStep) => s.status === "waiting" || s.status === "running"
/** Still working: something is waiting or running and the run has not been closed. */
export const isWorking = (fr: FirstRun) => !fr.finishedAt && fr.steps.some(isOpen)
export const weekStep = (fr: FirstRun) => fr.steps.find((s) => s.key === "week") ?? null
/** The first week is there to review: the run is over and its week step finished. */
export const weekReady = (fr: FirstRun) => !isWorking(fr) && weekStep(fr)?.status === "done"

// ── Dev preview samples (/preview?ws=firstrun, &tab=done|failed, &empty=1). Never shown to a customer. ──
const MADE: FirstRunMade[] = [
  { kind: "page", id: "sample-page", title: "Sample page: How much does teeth whitening cost in Kanata?", thumb: "/blog-covers/about-page-for-ai-search.jpg", href: "#", fromFreeCheck: true },
  { kind: "social", id: "sample-social", title: "Sample post: Three questions to ask before you whiten", thumb: null, href: "#", fromFreeCheck: true },
  { kind: "google", id: "sample-google", title: "Sample Google update: New patient hours this month", thumb: null, href: "#", fromFreeCheck: true },
  { kind: "idea", id: "sample-idea", title: "Sample idea: A page on whitening for sensitive teeth", thumb: null, href: "#", fromFreeCheck: false },
]
const step = (key: FirstRunStepKey, label: string, status: FirstRunStatus, detail?: string, href?: string): FirstRunStep => ({ key, label, status, detail, href })

export function sampleFirstRun(state: "running" | "done" | "failed", empty: boolean): FirstRun {
  const done = state === "done"
  const steps: FirstRunStep[] = [
    step("import", "Bringing in your free check", empty ? "skipped" : "done", empty ? "No free check to bring in (sample)" : "Brought in 1 page, 2 posts and your brand (sample)"),
    step("ai_scan", "Asking the AI assistants about you", "done", "ChatGPT named you in 3 of 10 answers (sample)", "#"),
    step("site_check", "Checking your website", state === "failed" ? "failed" : "done", state === "failed" ? "Your website didn’t answer (sample)" : "Checked 24 pages, 3 things to fix (sample)", "#"),
    step("competitors", "Finding your real competitors", done ? "done" : "running", done ? "Found 4 real competitors (sample)" : undefined),
    step("brand", "Reading your brand", done ? "done" : "waiting", done ? "Logo, 3 colours and your tone (sample)" : undefined),
    step("keywords", "Finding what customers search for", done ? "done" : "waiting", done ? "12 searches worth a page (sample)" : undefined),
    step("week", "Writing your first week", done ? "done" : "waiting", done ? "1 page and 2 posts, ready for your OK (sample)" : undefined),
  ]
  return {
    active: true,
    startedAt: new Date(Date.now() - 90_000).toISOString(),
    finishedAt: done ? new Date().toISOString() : null,
    steps,
    made: empty ? [] : MADE,
    dismissedAt: null,
  }
}

export const SAMPLE_CTX: FirstRunCtx = {
  name: "Sam",
  planName: "Pro",
  autopilot: false,
  can: { page: false, google: false, social: true },
  next: {
    key: "google",
    title: "Connect your Google listing",
    text: "The Google update I wrote can go out as soon as you approve it, and I start counting the calls your listing brings in.",
    act: { label: "Connect your Google listing", href: "#" },
  },
}
