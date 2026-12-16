// One LinkedIn login for posting AND ads. When LinkedIn Ads run on the same LinkedIn app as posting
// (no LINKEDIN_ADS_CLIENT_ID), a new login for one cancels the other's token (seen 2026-12-16:
// connecting the company Page made the ads token answer 401). So both logins ask for every scope,
// and whichever login happens last hands its token to the other side.
import { db } from "@/lib/db"
import { listAccounts, patchAccount } from "@/lib/social/store"

const LI_ADS_ACC = "li_ads_account" // same as lib/linkedin-ads/ops.ts

/** Ads and posting share one LinkedIn app. */
export const sharedLinkedInApp = () => process.env.LINKEDIN_ADS === "1" && !process.env.LINKEDIN_ADS_CLIENT_ID

export const LI_POST_SCOPES = () => ["openid", "profile", "w_member_social", ...(process.env.LINKEDIN_ORG_SCOPES === "1" ? ["w_organization_social", "r_organization_social", "rw_organization_admin"] : [])]
export const LI_AD_SCOPES = ["r_ads", "rw_ads", "r_ads_reporting"]

const has = (scope: string, ...want: string[]) => { const s = new Set(scope.split(/[\s,]+/)); return want.every((w) => s.has(w)) }

/** After an ads login: the posting accounts get the new token where it can post for them. */
export async function shareTokenToPosting(userId: string, tokenEnc: string, scope: string, expiresAt: string | null): Promise<number> {
  if (!sharedLinkedInApp()) return 0
  let n = 0
  for (const a of await listAccounts(userId)) {
    if (a.platform !== "linkedin") continue
    const org = a.extra?.kind === "organization"
    if (org ? !has(scope, "w_organization_social") : !has(scope, "w_member_social")) continue
    await patchAccount(userId, a.id, { tokenEnc, expiresAt, extra: { ...(a.extra ?? {}), scope } })
    n++
  }
  return n
}

/** After a posting login: the ads access gets the new token when it carries the ads scopes. */
export async function shareTokenToAds(userId: string, tokenEnc: string, scope: string, expiresAt: string | null): Promise<boolean> {
  if (!sharedLinkedInApp() || !has(scope, "r_ads", "rw_ads")) return false
  const row = await db.mockActivity.findFirst({ where: { userId, type: LI_ADS_ACC }, orderBy: { createdAt: "desc" } })
  if (!row) return false
  await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...(row.metadata as object), tokenEnc, scope, expiresAt } as object } })
  return true
}
