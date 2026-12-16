// What the "Link requests" screen shows, pure (no DB, no network). Tests: scripts/test-mentions-view.ts
import { linkRequestDraft, type Mention } from "./mentions-rules"

export type MentionsViewSnapshot = { at: string; unlinked: Mention[]; checked: number; notes: string[] }
export type MentionRequest = { url: string; host: string; title: string; snippet: string | null; subject: string; body: string; todo: string[] }
export type MentionsView = {
  /** false = free plan: the screen explains instead of searching. */
  paid: boolean
  hasSite: boolean
  /** ISO time of the last search, null = never. */
  at: string | null
  checked: number
  requests: MentionRequest[]
  notes: string[]
  /** The owner can start a live search now (paid, has a site, not searched in the last 24 hours). */
  canSearch: boolean
  /** When the next owner search opens up, ISO, or null. */
  nextAt: string | null
}

export const SEARCH_GAP_MS = 864e5

export function mentionsView(
  user: { businessName: string | null; websiteUrl: string | null; fullName: string | null },
  snap: MentionsViewSnapshot | null,
  o: { paid: boolean; now?: number },
): MentionsView {
  const now = o.now ?? Date.now()
  const hasSite = !!(user.websiteUrl?.trim() && user.businessName?.trim())
  const last = snap ? new Date(snap.at).getTime() : null
  const open = last === null || Number.isNaN(last) || now - last >= SEARCH_GAP_MS
  const requests = (snap?.unlinked ?? []).slice(0, 12).map((m) => ({
    url: m.url, host: m.host, title: m.title, snippet: m.snippet,
    ...linkRequestDraft(m, { business: user.businessName ?? "our business", owner: user.fullName ?? null, website: user.websiteUrl ?? "" }),
  }))
  return {
    paid: o.paid, hasSite, at: snap?.at ?? null, checked: snap?.checked ?? 0, requests, notes: snap?.notes ?? [],
    canSearch: o.paid && hasSite && open,
    nextAt: !open && last !== null ? new Date(last + SEARCH_GAP_MS).toISOString() : null,
  }
}
