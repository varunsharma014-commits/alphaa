// What a platform said vs what the owner reads. Pure and client-safe.
// The raw provider text (Graph "OAuthException (#190) …", LinkedIn JSON, an HTTP status) goes to the
// server log and stays on `ProviderError.raw`; the owner only ever gets one of the sentences below
// ("I" voice, what is safe, one next step, no dashes), through lib/errors.ts `friendlyError`.
import { friendlyError } from "@/lib/errors"

export type ProviderKind = "expired" | "permission" | "busy" | "billing" | "budget" | "checkpoint" | "leadterms" | "other"

const HOSTS: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)facebook\.com$/, "Facebook"],
  [/(^|\.)linkedin\.com$|(^|\.)licdn\.com$/, "LinkedIn"],
  [/(^|\.)tiktokapis\.com$|(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)x\.com$|(^|\.)twitter\.com$/, "X"],
]
/** "Facebook" for a graph.facebook.com URL, etc. Never the URL itself (it can carry a token). */
export function platformOfUrl(url: string): string {
  try {
    const h = new URL(url).hostname
    return HOSTS.find(([re]) => re.test(h))?.[1] ?? "That platform"
  } catch { return "That platform" }
}

/** What kind of refusal this is, from the status and the provider's own words. */
export function kindOf(status: number, raw: string): ProviderKind {
  const r = raw.toLowerCase()
  if (status === 401 || /\(#?190[)/]|\(#102[)/]|code["\s:]+190\b|invalid[_ ](access[_ ])?token|token (has )?expired|expired[_ ]token|session has (expired|been invalidated)|revoked_access_token|invalid_grant|has not authorized application/.test(r)) return "expired"
  if (/\/1815089\)|lead generation terms/.test(r)) return "leadterms"
  if (/no payment method|\/1359188\)|payment method/.test(r)) return "billing"
  if (/\(#31\/|pending action|authenticate your account/.test(r)) return "checkpoint"
  if (/budget is too low|\/1885272\)|budget must be (more|at least)/.test(r)) return "budget"
  if (status === 429 || /rate limit|too many|throttl|\(#(4|17|32|613)\)/.test(r)) return "busy"
  if (status === 403 || /permission|not authorized|access_denied|\(#(10|200)\)|insufficient/.test(r)) return "permission"
  return "other"
}

/** The sentence the owner reads for a refused call. */
export function providerSentence(platform: string, kind: ProviderKind): string {
  if (kind === "expired") return `My access to ${platform} ran out. Reconnect ${platform} and I’ll pick up where I left off.`
  if (kind === "permission") return `${platform} didn’t let me do that with the access I have. Reconnect ${platform} and allow everything it asks for.`
  if (kind === "billing") return `${platform} needs a payment method on that ad account first. Add one in Meta’s Billing and payments, then ask me to build it again. Nothing spends until you turn it on.`
  if (kind === "budget") return `${platform} needs a higher daily budget on that ad account. Raise it a little and build it again. Nothing spends until you turn it on.`
  if (kind === "leadterms") return `${platform} needs your Page to accept its Lead Ad Terms first. Open facebook.com/ads/leadgen/tos, choose your Page and accept them, then build it again. Nothing was spent.`
  if (kind === "checkpoint") return `${platform} wants you to confirm it’s you first. Open ${platform === "Facebook" ? "Meta Ads Manager" : platform}, finish its account check, then try again. Nothing was spent.`
  if (kind === "busy") return `${platform} asked me to slow down. Nothing was lost. I’ll try again shortly.`
  return `${platform} didn’t accept that just now. Nothing changed. Try again in a minute.`
}

/** Thrown for a refused provider call: `message` is the owner sentence, `raw` is for logs only. */
export class ProviderError extends Error {
  readonly raw: string
  readonly status: number
  readonly kind: ProviderKind
  readonly platform: string
  constructor(platform: string, status: number, raw: string) {
    const kind = kindOf(status, raw)
    super(providerSentence(platform, kind))
    this.name = "ProviderError"
    this.platform = platform
    this.status = status
    this.raw = raw.slice(0, 600)
    this.kind = kind
  }
}

/** The raw text of anything caught (for the server log and for token-expiry detection). */
export const rawOf = (err: unknown): string => (err instanceof ProviderError ? err.raw : err instanceof Error ? err.message : String(err))

/** True when the caught error means the stored login no longer works. */
export function isExpired(err: unknown): boolean {
  if (err instanceof ProviderError) return err.kind === "expired"
  return /expired|reconnect|invalid.*token|OAuthException/i.test(rawOf(err))
}

/**
 * The sentence to show the owner for anything a provider call threw: a ProviderError's
 * sentence (named for `platform`: an Instagram call goes through graph.facebook.com), a sentence one of my providers wrote on purpose ("Instagram posts need an image."),
 * else the platform fallback. Provider payloads never pass (lib/errors.ts looksFriendly).
 */
export function ownerError(err: unknown, platform: string, fallback?: string): string {
  if (err instanceof ProviderError) return providerSentence(platform, err.kind)
  const back = fallback ?? providerSentence(platform, isExpired(err) ? "expired" : "other")
  return friendlyError(err instanceof Error ? err.message : typeof err === "string" ? err : null, back)
}

/** What a platform's ?error= on the way back from its login means, in the owner's words. */
export function loginRefusal(name: string, error: string): string {
  return /denied|cancel/i.test(error)
    ? `You closed ${name} before it finished connecting. Nothing changed. Connect again when you’re ready.`
    : `${name} didn’t connect. Nothing changed. Try again in a minute.`
}
