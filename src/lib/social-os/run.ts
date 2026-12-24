// The database side of the social gate: reads the owner's accounts, plan, Autopilot setting and recent posts, then asks client.ts.
// One call per step: gateSocialStep("schedule" | "publish", userId, post, { ownerOk, at }).
import type { User } from "@prisma/client"
import { listAccounts, listPosts } from "@/lib/social/store"
import { getAgentSettings } from "@/lib/agent/settings"
import { hasMarketing } from "@/lib/billing"
import { planKey } from "@/lib/plan-limits"
import type { SocialPost } from "@/lib/social/types"
import { db } from "@/lib/db"
import { firstFreeTime, gatePost, socialConfig, type SocialGate } from "./client"

export type Step = "schedule" | "publish"
const load = async (userId: string) => {
  const [user, accounts, posts, settings] = await Promise.all([
    db.user.findUnique({ where: { id: userId } }) as Promise<User | null>,
    listAccounts(userId).catch(() => []),
    listPosts(userId, 80).catch(() => []),
    getAgentSettings(userId),
  ])
  if (!user) return null
  const config = socialConfig({ plan: user.plan, planKeyOf: planKey, hasMarketing: hasMarketing(user), accounts, businessType: user.businessType, autopilotSocial: settings.autopilot?.social ?? null })
  return { user, accounts, posts, config, auto: settings.autopilot?.social === "auto" }
}

/**
 * Gate one social post for one step. `ownerOk`: the owner tapped approve or post now. `at`: when it goes out (default now).
 * A step the gate cannot load data for is never blocked (it returns null): an outage here must not stop the owner's posts.
 */
export async function gateSocialStep(step: Step, userId: string, post: SocialPost, o: { ownerOk?: boolean; at?: string | null } = {}): Promise<SocialGate | null> {
  const l = await load(userId).catch(() => null)
  if (!l) return null
  const at = o.at ?? (step === "publish" ? new Date().toISOString() : post.scheduledFor ?? new Date().toISOString())
  const ownerOk = o.ownerOk ?? post.ownerOk === true
  const workflow = step === "schedule" ? "schedule" : post.videoAssetId ? "video_publish" : "post_publish"
  return gatePost(workflow, post, l.config, { accounts: l.accounts, posts: l.posts, at, ownerOk, autopilot: l.auto })
}

/** For the week run: when a new post may go out without breaking the plan's weekly cap or the 36 hours. null = this week is full. */
export async function freeTimeFor(userId: string, post: SocialPost, want: Date): Promise<Date | null> {
  const l = await load(userId).catch(() => null)
  if (!l) return want
  return firstFreeTime(want, post, l.config, { accounts: l.accounts, posts: l.posts, ownerOk: true, autopilot: l.auto, initiator: "agent" })
}
