// The first-run screen's view of `GET /api/workspace/first-run` (server: lib/first-run.ts
// `getFirstRun`). Client-safe: types, small helpers and the dev preview samples only.
import type { Act } from "./briefing"
import type { Chip } from "@/lib/agent/types"

export type FirstRunStepKey = "import" | "ai_scan" | "site_check" | "competitors" | "brand" | "week" | "keywords"
export type FirstRunStatus = "waiting" | "running" | "done" | "skipped" | "failed"
export type FirstRunStep = { key: FirstRunStepKey; label: string; status: FirstRunStatus; detail?: string; href?: string; parked?: boolean }
export type FirstRunMadeKind = "page" | "social" | "google" | "email" | "idea"
export type FirstRunMade = { kind: FirstRunMadeKind; id: string; title: string; thumb?: string | null; href: string; fromFreeCheck: boolean; /** It already went out (the item's real status, read on the server). */ live?: boolean; /** Where it is live (the same URL the calendar's "Live post" opens). */ url?: string | null }
export type FirstRun = {
  active: boolean
  startedAt: string
  finishedAt: string | null
  steps: FirstRunStep[]
  made: FirstRunMade[]
  dismissedAt: string | null
  /** I still need to know what the business sells (the screen asks once). */
  askType?: boolean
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
  /**
   * The essentials flow (lib/agent/setup.ts setupEssentials), the only thing the screen ever asks
   * for: pick your voice, confirm your brand, ONE key connection. `next` = the one to do now, null
   * once they're done or put off ("You're set. I'll ask for anything else when I need it.").
   * `promise` = what I do the moment it's connected (real counts or none); `payoffKey` = the result
   * that shows here after the round trip (GET /api/agent/setup?payoff=); `quick` = finish it in one
   * tap (POST /api/agent/setup { op: "done", step }).
   */
  next: { key: string; payoffKey: string | null; icon: "google" | "web" | "email" | null; title: string; text: string; promise: string | null; act: Act; quick?: { label: string; step: string } | null } | null
  essentials?: { steps: { key: string; label: string; ok: boolean; skipped: boolean }[]; done: number; total: number }
  /** Team: may this person connect accounts (else "Ask your account owner…"). */
  canConnect?: boolean
}

/** Where the round trip comes back to (lib/connect-return.ts: app paths only). */
const HOME = "/dashboard"
export const NEXT_ICON: Record<string, NonNullable<FirstRunCtx["next"]>["icon"]> = { google: "google", search: "google", site: "web", email: "email" }

/** The setup step's own button, pointed back at the first-run screen. Pure (scripts/test-first-run.ts). */
export function nextAct(n: { key: string; chip: Chip | null }): Act {
  const label = n.chip?.label ?? "Connect"
  // The website and the email platform have a page of their own (pick the platform, the WordPress
  // steps, the list): they come back here once connected.
  if (n.key === "site") return { label, href: `/dashboard/settings/website?from=${encodeURIComponent(HOME)}` }
  if (n.key === "email") return { label, href: `/dashboard/email?tab=flow&from=${encodeURIComponent(HOME)}#sender` }
  const a = n.chip?.action
  // Google starts its own round trip and returns to the page the button was tapped on.
  if (a?.type === "link") return { label, href: a.href }
  if (a?.type === "thread") return { label, topic: a.topic }
  return { label, chip: n.chip ?? undefined, topic: n.chip ? undefined : "setup" }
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
    made: Array.isArray(r.made) ? r.made.filter((m) => m && typeof m.id === "string" && typeof m.title === "string").map((m) => ({ ...m, live: m.live === true, url: typeof m.url === "string" ? m.url : null })) : [],
    dismissedAt: str(r.dismissedAt),
    askType: r.askType === true,
  }
}

/** Kinds I can send out from this screen; email and ideas never wait for an OK here. */
const SENDABLE: FirstRunMadeKind[] = ["page", "social", "google"]
/**
 * The real status of one made item from its stored row (server: lib/first-run.ts). Pure.
 * page = post_draft metadata (status, url); social = social_post metadata (status, results);
 * google = GbpPost status. Same rules as the calendar (lib/calendar/items.ts).
 */
export function madeLiveState(kind: FirstRunMadeKind, row: { status?: string | null; url?: string | null; results?: { ok?: boolean; url?: string | null }[] | null } | null | undefined): { live: boolean; url: string | null } {
  if (!row) return { live: false, url: null }
  if (kind === "page") return row.status === "published" ? { live: true, url: row.url ?? null } : { live: false, url: null }
  if (kind === "social") return row.status === "published" || row.status === "partial" ? { live: true, url: (row.results ?? []).find((r) => r.ok && r.url)?.url ?? null } : { live: false, url: null }
  if (kind === "google") return row.status === "posted" ? { live: true, url: null } : { live: false, url: null }
  return { live: false, url: null }
}
/** How many made items still wait for the owner's OK. */
export const madeWaiting = (fr: FirstRun) => fr.made.filter((m) => SENDABLE.includes(m.kind) && !m.live).length
/** Everything I made that can go out has gone out: nothing asks for approval. */
export const allMadeLive = (fr: FirstRun) => fr.made.some((m) => m.live) && madeWaiting(fr) === 0

export const isOpen = (s: FirstRunStep) => s.status === "running" || (s.status === "waiting" && !s.parked)
/** Still working: something is waiting or running and the run has not been closed. */
export const isWorking = (fr: FirstRun) => !fr.finishedAt && fr.steps.some(isOpen)
export const weekStep = (fr: FirstRun) => fr.steps.find((s) => s.key === "week") ?? null
/** The first week is there to review: the run is over and its week step finished. */
export const weekReady = (fr: FirstRun) => !isWorking(fr) && weekStep(fr)?.status === "done"

// ── Dev preview samples (/preview?ws=firstrun, &tab=done|failed, &empty=1). Never shown to a customer. ──
const MADE: FirstRunMade[] = [
  { kind: "page", id: "sample-page", title: "Sample page: How much does teeth whitening cost in Kanata?", thumb: "/blog-covers/about-page-for-ai-search.jpg", href: "#", fromFreeCheck: true },
  { kind: "social", id: "sample-social", title: "Sample post: Three questions to ask before you whiten", thumb: null, href: "#", fromFreeCheck: true },
  { kind: "google", id: "sample-google", title: "Sample Google post: New patient hours this month", thumb: null, href: "#", fromFreeCheck: true },
  { kind: "idea", id: "sample-idea", title: "Sample idea: A page on whitening for sensitive teeth", thumb: null, href: "#", fromFreeCheck: false },
]
const step = (key: FirstRunStepKey, label: string, status: FirstRunStatus, detail?: string, href?: string): FirstRunStep => ({ key, label, status, detail, href })

export function sampleFirstRun(state: "running" | "done" | "failed", empty: boolean): FirstRun {
  const done = state === "done"
  const steps: FirstRunStep[] = [
    step("import", "Bringing over what I made in your free AI check", empty ? "skipped" : "done", empty ? "You came straight in, so I’m starting fresh (sample)" : "Brought in 1 page, 2 posts and your brand (sample)"),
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
  essentials: { steps: [{ key: "voice", label: "Pick your voice", ok: true, skipped: false }, { key: "brand", label: "Confirm your brand", ok: true, skipped: false }, { key: "google", label: "Connect your Google listing", ok: false, skipped: false }], done: 2, total: 3 },
  next: {
    key: "google",
    payoffKey: "google",
    icon: "google",
    title: "Connect your Google listing",
    text: "One tap and I’ll reply to your reviews and publish Google posts for you. I ask Google for your listing only.",
    promise: "The moment it’s connected, I draft replies to your unanswered reviews and check your listing. (sample)",
    act: { label: "Connect your Google listing", href: "#" },
  },
}
