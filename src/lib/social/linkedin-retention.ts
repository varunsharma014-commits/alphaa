// How long LinkedIn-sourced data may be kept (LinkedIn API Terms of Use, storage limits):
//   member profile data   8 weeks, unless refreshed from LinkedIn
//   social activity data  6 months (likes, comments, reposts on a post)
//   reporting data        1 year  (views, clicks)
// Pure rules, no database (the daily pass is lib/social/linkedin-purge.ts, test scripts/test-linkedin-retention.ts).
//
// What I hold that comes from LinkedIn:
//   - a personal profile's name and picture on its `social_account` row      → profile data
//   - the numbers on a published post's result (`PostResult.stats`)           → activity + reporting
// A post's numbers are stored as one object, so the shorter limit (6 months) applies to all of it.
// Never touched: the owner's own post text, links to their posts, tokens, the author id needed to
// post, and a company Page's name (an organization, not a member). LinkedIn Ads rows hold the ad
// account list and my own promotion settings, no LinkedIn reporting numbers.
import type { PostResult, SocialAccount, SocialPost } from "./types"

const DAY = 86_400_000
export const LI_PROFILE_DAYS = 56
/** Try to refresh a week early, so one failed call never costs the owner their name on the screen. */
export const LI_PROFILE_REFRESH_DAYS = 49
export const LI_ACTIVITY_DAYS = 182
export const LI_REPORTING_DAYS = 365
/** The same words the LinkedIn connect uses when LinkedIn gives no name. */
export const LI_BLANK_NAME = "Your LinkedIn profile"

type Acc = Pick<SocialAccount, "platform" | "name" | "avatar" | "extra" | "connectedAt"> & { profileAt?: string | null }

const ageDays = (iso: string | null | undefined, now: number): number => {
  const t = Date.parse(iso ?? "")
  return Number.isFinite(t) ? (now - t) / DAY : Infinity // no date = treat as too old
}

/**
 * What to do with a stored LinkedIn member profile today.
 * keep = nothing; refresh = read it again from LinkedIn (and keep it if that works);
 * `blankIfNotRefreshed` = it is past 8 weeks, so without a fresh read the name and picture go.
 */
export function profileAction(acc: Acc, now = Date.now()): { action: "keep" } | { action: "refresh"; blankIfNotRefreshed: boolean } {
  if (acc.platform !== "linkedin" || acc.extra?.kind === "organization") return { action: "keep" }
  if (acc.name === LI_BLANK_NAME && !acc.avatar) return { action: "keep" } // nothing of the member's is stored
  const age = ageDays(acc.profileAt ?? acc.connectedAt, now)
  if (age < LI_PROFILE_REFRESH_DAYS) return { action: "keep" }
  return { action: "refresh", blankIfNotRefreshed: age >= LI_PROFILE_DAYS }
}

/** The account row without the member's name and picture. Token, ids and status are untouched. */
export function blankProfile<A extends { name: string; avatar?: string | null }>(acc: A): A {
  return { ...acc, name: LI_BLANK_NAME, avatar: null }
}

const statsExpired = (r: PostResult, now: number) => r.platform === "linkedin" && !!r.stats && ageDays(r.stats.at, now) >= LI_ACTIVITY_DAYS

/**
 * The post with LinkedIn numbers older than the limit removed, or null when nothing has to change.
 * Only `stats` on LinkedIn results is dropped: text, picture, links and other platforms' numbers stay.
 */
export function stripOldLinkedInStats<P extends { results?: PostResult[] | null }>(post: P, now = Date.now()): P | null {
  const results = post.results ?? []
  if (!results.some((r) => statsExpired(r, now))) return null
  return {
    ...post,
    results: results.map((r) => {
      if (!statsExpired(r, now)) return r
      const { stats: _old, ...rest } = r
      void _old
      return rest
    }),
  }
}
