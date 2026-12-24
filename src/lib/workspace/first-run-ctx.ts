// Server side of the first-run screen: what the page knows about the account (name, plan, what can
// go out today, and the ONE connection worth offering). Real state only.
//
// The one optional step is the essentials flow (lib/agent/setup.ts `setupEssentials`): pick your
// voice, confirm your brand, then the ONE key connection for this business, with the promise of
// what I do the moment it's connected (lib/agent/payoff.ts). Its result shows on the same screen
// after the round trip (?connected=&payoff=, components/workspace/PayoffCard). Nothing else is
// asked here: every other connection is asked at the moment of need (lib/needs.ts).
import type { User } from "@prisma/client"
import { PLAN_NAMES } from "@/lib/constants"
import { hasMarketing, hasPaidPlan, hasPro } from "@/lib/billing"
import { getAgentSettings } from "@/lib/agent/settings"
import { setupEssentials } from "@/lib/agent/setup"
import { mayConnect } from "@/lib/needs"
import { listAccounts } from "@/lib/social/store"
import type { BriefingData } from "./briefing"
import { NEXT_ICON, nextAct, type FirstRunCtx } from "./first-run-view"

export async function firstRunCtx(user: User, data: BriefingData): Promise<FirstRunCtx> {
  const pro = hasPro(user)
  const [s, accounts, ess, canConnect] = await Promise.all([
    getAgentSettings(user.id).catch(() => null),
    hasMarketing(user) ? listAccounts(user.id).catch(() => []) : Promise.resolve([]),
    setupEssentials(user).catch(() => null),
    mayConnect().catch(() => true),
  ])
  const next = ess?.next ?? null
  const google = (data.connected.steps ?? []).find((x) => x.key === "google")
  const planKey = user.plan === "fullservice" ? "pro" : user.plan
  return {
    name: data.firstName || user.businessName?.trim() || null,
    planName: hasPaidPlan(user) && (planKey === "starter" || planKey === "pro" || planKey === "growth") ? PLAN_NAMES[planKey] : null,
    // Starter has nothing that goes out on its own, so the screen never talks about Autopilot there.
    autopilot: pro && data.autopilot,
    // A page needs a site I can publish to (the custom script alone can't publish).
    can: { page: !!(s?.wp || s?.site), google: !!google?.ok, social: accounts.length > 0 },
    next: next ? { key: next.key, payoffKey: next.payoffKey, icon: NEXT_ICON[next.key] ?? null, title: next.name, text: next.why, promise: next.payoff, act: nextAct(next), quick: next.quick } : null,
    essentials: ess ? { steps: ess.steps, done: ess.done, total: ess.total } : undefined,
    canConnect,
  }
}
