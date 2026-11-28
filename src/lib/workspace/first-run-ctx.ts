// Server side of the first-run screen: what the page knows about the account (name, plan, what can
// go out today, and the ONE connection worth offering). Real state only.
import type { User } from "@prisma/client"
import { PLAN_NAMES } from "@/lib/constants"
import { hasPaidPlan, hasPro } from "@/lib/billing"
import { getAgentSettings } from "@/lib/agent/settings"
import { listAccounts } from "@/lib/social/store"
import type { BriefingData } from "./briefing"
import type { FirstRunCtx } from "./first-run-view"

export async function firstRunCtx(user: User, data: BriefingData): Promise<FirstRunCtx> {
  const [s, accounts] = await Promise.all([
    getAgentSettings(user.id).catch(() => null),
    hasPro(user) ? listAccounts(user.id).catch(() => []) : Promise.resolve([]),
  ])
  const steps = data.connected.steps ?? []
  const google = steps.find((x) => x.key === "google")
  const site = steps.find((x) => x.key === "site")
  const pro = hasPro(user)
  // Local businesses on Pro and up (the plans with Google listing posts): the listing first. Everyone else: the website.
  const order = pro && user.city?.trim() ? [google, site] : [site, pro ? google : undefined]
  const pick = order.find((x) => x && !x.ok)
  const planKey = user.plan === "fullservice" ? "pro" : user.plan
  return {
    name: data.firstName || user.businessName?.trim() || null,
    planName: hasPaidPlan(user) && (planKey === "starter" || planKey === "pro" || planKey === "growth") ? PLAN_NAMES[planKey] : null,
    autopilot: data.autopilot,
    // A page needs a site I can publish to (the custom script alone can't publish).
    can: { page: !!(s?.wp || s?.site), google: !!google?.ok, social: accounts.length > 0 },
    next: !pick ? null : pick.key === "google"
      ? { key: "google", title: "Connect your Google listing", text: "The Google update I write can go out the moment you approve it, and I start counting the calls your listing brings in.", act: pick.act }
      : { key: "site", title: "Connect your website", text: "The page I drafted can go live on your site with one tap, and I can make my website fixes for you.", act: pick.act },
  }
}
