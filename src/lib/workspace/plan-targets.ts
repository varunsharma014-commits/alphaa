// Pure (type-only imports): which pieces of a week run "Approve this week's plan" covers.
import type { WeekRun } from "@/lib/agent/week"

export type PlanTarget = { kind: "social" | "gbp" | "site"; id: string; title: string }
/** This week's plan items that still wait for an OK (what "Approve this week's plan" covers). Pure. */
export function planTargets(run: Pick<WeekRun, "items">): PlanTarget[] {
  const out: PlanTarget[] = []
  for (const it of run.items ?? []) {
    if (it.kind === "social" && it.socialId && it.socialStatus === "draft") out.push({ kind: "social", id: it.socialId, title: it.title })
    else if (it.kind === "google" && it.postId && it.status === "ready") out.push({ kind: "gbp", id: it.postId, title: it.title })
    else if (it.kind === "blog" && it.draftId && it.status === "ready") out.push({ kind: "site", id: it.draftId, title: it.title })
  }
  return out
}

