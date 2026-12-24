import type { User } from "@prisma/client"
import { hasMarketing } from "@/lib/billing"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { listAccounts, listPosts } from "./store"
import { refreshPostStats } from "./stats"
import { socialMessages } from "@/lib/agent/social-narration"

export async function socialThread(user: User, note?: string | null) {
  const [accounts, posts] = await Promise.all([listAccounts(user.id), listPosts(user.id)])
  // Numbers older than 6h refresh in the background; they show next time the thread opens.
  if (accounts.some((a) => a.extra?.kind === "organization" || a.platform === "facebook" || a.platform === "instagram")) void refreshPostStats(user.id).catch(() => {})
  return socialMessages({ growth: hasMarketing(user), accounts, posts, note })
}

/** The thread as opened from the menu: shows (and clears) the result of the last connect. */
export async function socialThreadFor(user: User) {
  const s = await getAgentSettings(user.id)
  if (s.socialNote) await saveAgentSettings(user.id, { socialNote: undefined })
  return socialThread(user, s.socialNote ?? null)
}
