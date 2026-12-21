// The chat "Ads" thread follows the owner's choice on the Ads page ("Where should I run your ads?",
// settings `adsPlatforms`, lib/needs-rules.ts adsThread): only the chosen platform's messages show,
// nothing chosen yet = that same question first, and the other platform is one tap away with what
// the extra ad account costs. A platform that is already connected always shows (Google as soon as
// its sign-in is saved, before an ad account is picked, so the pick and its note are never hidden). The choice only
// decides what is offered: the ad account allowance is still enforced where accounts are picked
// (lib/ad-accounts.ts checkAdAccount), and plan gates, consent and team rights are unchanged.
import type { User } from "@prisma/client"
import { agent, type Chip, type Message } from "@/lib/agent/types"
import { hasGrowth } from "@/lib/billing"
import { getAgentSettings } from "@/lib/agent/settings"
import { adAccountAllowance } from "@/lib/ad-accounts"
import { adsThread, type AdsChoice, type AdsThreadPlan } from "@/lib/needs-rules"
import { adsMessages } from "@/lib/gads/thread"
import { getGadsAccount } from "@/lib/gads/store"
import { metaAdsMessages } from "@/lib/metaads/narration"
import { getAccess } from "@/lib/metaads/store"
import { can } from "@/lib/team/permissions"
import { getActor } from "@/lib/team/actor"

const where = (choice: AdsChoice, label: string, primary = false): Chip => ({ label, primary, action: { type: "agent-op", endpoint: "ads", body: { op: "where", choice } } })
const NAME: Record<AdsChoice, string> = { meta: "Facebook & Instagram", google: "Google", both: "Both" }

export async function adsPlan(user: User): Promise<AdsThreadPlan> {
  const [s, access, gacc, allowed] = await Promise.all([
    getAgentSettings(user.id),
    getAccess(user.id).catch(() => null),
    getGadsAccount(user.id).catch(() => null),
    adAccountAllowance(user).catch(() => 1),
  ])
  return adsThread({ choice: s.adsPlatforms?.choice, connected: { meta: !!access, google: !!gacc }, allowed })
}

/** "Where should I run your ads?": the same question as the Ads page, asked before anything else. */
export function whereMessage(plan: AdsThreadPlan, mayChoose: boolean): Message {
  if (!mayChoose) {
    return agent([
      { kind: "text", text: "Where should I run your ads?", big: true },
      { kind: "text", text: "Ask your account owner to choose where the ads run and give me access." },
    ], "ad-where")
  }
  return agent([
    { kind: "text", text: "Where should I run your ads?", big: true },
    { kind: "text", text: "Pick where you want to go live and I’ll show you how to give me access, the way you would add an agency. No passwords, and nothing spends without the monthly limit you set." },
    { kind: "text", text: `Both: ${plan.bothLine} You can add the other one later.` },
    { kind: "chips", items: [where("meta", NAME.meta, true), where("google", NAME.google), where("both", NAME.both)] },
  ], "ad-where")
}

/** Under the chosen platform: "Add Google Ads" / "Add Facebook & Instagram" with what it costs, or the extra-account note when both run. */
export function addMessage(plan: AdsThreadPlan, mayChoose: boolean): Message | null {
  if (plan.add && mayChoose) return agent([{ kind: "text", text: plan.add.line }, { kind: "chips", items: [where("both", plan.add.label)] }], "ad-add")
  if (plan.note) return agent([{ kind: "text", text: plan.note }], "ad-add")
  return null
}

export async function adsThreadMessages(user: User, said?: string | null): Promise<Message[]> {
  // The plan gate speaks first, exactly as before.
  if (!hasGrowth(user)) return [...(await adsMessages(user)), ...(await metaAdsMessages(user))]
  const [plan, actor] = await Promise.all([adsPlan(user), getActor().catch(() => null)])
  const mayChoose = actor ? can(actor, "ads") : true
  if (plan.ask) return [whereMessage(plan, mayChoose)]
  const out: Message[] = []
  // The answer takes the question's place in the thread (same id).
  if (said) out.push(agent([{ kind: "text", text: said }], "ad-where"))
  if (plan.show.includes("google")) out.push(...(await adsMessages(user)))
  if (plan.show.includes("meta")) out.push(...(await metaAdsMessages(user)))
  const foot = addMessage(plan, mayChoose)
  // Both chosen and covered: the "Add …" line from before is replaced by a plain confirmation.
  out.push(foot ?? agent([{ kind: "text", text: "I run your ads on Google and on Facebook & Instagram." }], "ad-add"))
  return out
}
