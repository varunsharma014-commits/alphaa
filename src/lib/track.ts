import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { ownerRequest } from "@/lib/usage"

// Product events (retention audit #15): a server-side log of what owners DO, for the founders'
// admin pages only (/dashboard/admin/health). One MockActivity row of type "event" per event;
// never shown to customers (the ledger is an allowlist, and the feed skips this type).
//
//   track(userId, "draft_approved", { kind: "gbp" })
//
// Best-effort and never awaited by callers that must not slow down: a failed write is logged and
// dropped. `once` (a key) keeps a noisy event (autosave) to one row per brand + key per 6 hours.

export const EVENT_TYPE = "event"

/** The names in use. Activation = the first of connected / draft_approved / published per brand. */
export type EventName =
  | "connected" // { what: google | gsc | site | social | email | ads | script }
  | "draft_approved" // { kind: review | gbp | site | social }
  | "draft_edited" // { kind, id }
  | "draft_deleted" // { kind, id }
  | "published" // { kind, by: owner | autopilot }
  | "setup_skipped" // { key }
  | "cancel_started" | "cancel_reason" | "cancel_offer_shown" | "cancel_confirmed" | "cancel_undone" | "cancel_kept"
  | "offer_accepted" // { offer: discount | pause | downgrade | annual, reason }
  | "pause_resumed" | "plan_ended" | "reactivated"
  | "payment_failed" | "payment_recovered"

const recent = new Map<string, number>()
const SIX_HOURS = 6 * 3_600_000

export function track(userId: string | null | undefined, name: EventName, props: Record<string, unknown> = {}, opts: { once?: string } = {}): Promise<void> {
  if (!userId) return Promise.resolve()
  if (opts.once) {
    const k = `${userId}:${name}:${opts.once}`
    const at = recent.get(k)
    if (at && Date.now() - at < SIX_HOURS) return Promise.resolve()
    recent.set(k, Date.now())
    if (recent.size > 5000) for (const [key, t] of recent) if (Date.now() - t > SIX_HOURS) recent.delete(key)
  }
  return db.mockActivity
    .create({ data: { userId, type: EVENT_TYPE, title: name, metadata: { name, ...props } as Prisma.InputJsonValue } })
    .then(() => undefined, (e) => { console.error(`[track] ${name}`, e instanceof Error ? e.message : e) })
}

/**
 * Something went live. Always a "published" event; when a signed-in person did it (not a cron and
 * not Autopilot), also the "draft_approved" that goes with it.
 */
export function wentLive(userId: string, kind: "review" | "gbp" | "site" | "social"): void {
  const owner = ownerRequest()
  void track(userId, "published", { kind, by: owner ? "owner" : "autopilot" })
  if (owner) void track(userId, "draft_approved", { kind })
}
