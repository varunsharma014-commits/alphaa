// Server side of the first-run screen: what the page knows about the account (name, plan, what can
// go out today, and the ONE connection worth offering). Real state only.
//
// The one optional step comes from the guided setup (lib/agent/setup.ts `nextConnection`): the
// first connection in this brand's own order that isn't made yet, with the promise of what I do
// the moment it's connected (lib/agent/payoff.ts). Its result shows on the same screen after the
// round trip (?connected=&payoff=, components/workspace/PayoffCard).
import type { User } from "@prisma/client"
import { PLAN_NAMES } from "@/lib/constants"
import { hasPaidPlan, hasPro } from "@/lib/billing"
import { getAgentSettings } from "@/lib/agent/settings"
import { nextConnection } from "@/lib/agent/setup"
import { listAccounts } from "@/lib/social/store"
import type { BriefingData } from "./briefing"
import { NEXT_ICON, nextAct, type FirstRunCtx } from "./first-run-view"

export async function firstRunCtx(user: User, data: BriefingData): Promise<FirstRunCtx> {
  const pro = hasPro(user)
  const [s, accounts, next] = await Promise.all([
    getAgentSettings(user.id).catch(() => null),
    pro ? listAccounts(user.id).catch(() => []) : Promise.resolve([]),
    nextConnection(user).catch(() => null),
  ])
  const google = (data.connected.steps ?? []).find((x) => x.key === "google")
  const planKey = user.plan === "fullservice" ? "pro" : user.plan
  return {
    name: data.firstName || user.businessName?.trim() || null,
    planName: hasPaidPlan(user) && (planKey === "starter" || planKey === "pro" || planKey === "growth") ? PLAN_NAMES[planKey] : null,
    // Starter has nothing that goes out on its own, so the screen never talks about Autopilot there.
    autopilot: pro && data.autopilot,
    // A page needs a site I can publish to (the custom script alone can't publish).
    can: { page: !!(s?.wp || s?.site), google: !!google?.ok, social: accounts.length > 0 },
    next: next ? { key: next.key, payoffKey: next.payoffKey, icon: NEXT_ICON[next.key] ?? null, title: next.name, text: next.why, promise: next.payoff, act: nextAct(next) } : null,
  }
}
