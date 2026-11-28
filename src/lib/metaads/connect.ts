// Called from the Meta connect step (lib/social/providers/meta.ts): keeps the business token
// (encrypted) plus the ad accounts and pixels the owner shared, so ads can run on the same login
// as posting. Never throws: a failure here must not break connecting Pages and Instagram.
import { providerConfigured } from "@/lib/social/types"
import { listAccounts } from "@/lib/social/store"
import { listAdAccounts, listPixels, type Pixel } from "./graph"
import { getAccess, saveAccess } from "./store"
import { cleanBusinessId } from "./partner-rules"

/** The Facebook-login path: the Meta app keys and the Facebook Login for Business configuration (its permissions include ads_management). */
export const metaLoginConfigured = () => providerConfigured("meta") && !!process.env.META_LOGIN_CONFIG_ID
/** The partner-access path (agency style): our Business portfolio id + a system user token of that business. */
export const metaPartnerConfigured = () => !!cleanBusinessId(process.env.META_PARTNER_BUSINESS_ID) && !!process.env.META_SYSTEM_USER_TOKEN?.trim()
/** Meta ads can be connected one way or the other. */
export const metaAdsConfigured = () => metaLoginConfigured() || metaPartnerConfigured()

export async function saveMetaAdsAccess(userId: string, token: string): Promise<number> {
  // A partner connection stays: logging in with Facebook for posting must not replace it.
  if ((await getAccess(userId).catch(() => null))?.kind === "partner") return 0
  try {
    const adAccounts = await listAdAccounts(token)
    const pixels: Record<string, Pixel[]> = {}
    for (const a of adAccounts.slice(0, 10)) pixels[a.id] = await listPixels(token, a.id).catch(() => [])
    await saveAccess(userId, { token, adAccounts, pixels })
    return adAccounts.length
  } catch (err) {
    console.error("[metaads] connect", err instanceof Error ? err.message : "failed")
    // Keep the token anyway, so a later fix can list the ad accounts without another login.
    await saveAccess(userId, { token, adAccounts: [], pixels: {} }).catch(() => null)
    return 0
  }
}

/** Facebook Pages and Instagram accounts already connected for posting (the ad identities). */
export async function adIdentities(userId: string) {
  const all = (await listAccounts(userId)).filter((a) => a.status === "active")
  const pages = all.filter((a) => a.platform === "facebook")
  const igs = all.filter((a) => a.platform === "instagram")
  return { pages, igs }
}
