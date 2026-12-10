// The Wix install, with no dead end whichever door the owner comes through:
//   A. Wix App Market → Wix's own consent screen → the app's dashboard page inside Wix
//      (/wix/dashboard, proven by the signed `instance` only). Not linked yet: "Finish setting up"
//      opens /api/connect/wix/link in a new tab with a short-lived signed token → sign up or sign
//      in → /wix/connect asks once which Alphaa business gets this Wix site → /finish attaches.
//   B. "Connect Wix" inside Alphaa → /start (signed state + nonce cookie) → Wix's installer →
//      /callback (signedInstance + state). Signed in: attach now. Signed out: the verified
//      install waits in an encrypted cookie through sign-up, then /finish attaches.
// Wix has no auth code to exchange: tokens are made server-side from the instanceId
// (client credentials), so nothing secret is ever parked in the browser.
// attachWix() is the one place a Wix site is connected and its Wix plan is read.
import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { encryptSecret } from "@/lib/checks/bing-webmaster"
import { hasPaidPlan, wixSubMarker } from "@/lib/billing"
import { wixAppInstance, wixExchange, wixSetup } from "@/lib/connector/wix"
import { afterWixRemoved, isInstanceId, wixUpgradeUrl, type WixInstanceInfo } from "@/lib/connector/wix-app"
import { applyWixPlan, clearWixPaid, wixInstanceOf, wixRowsFor } from "@/lib/connector/wix-billing"
import { MAX_SITES, newSiteIdentity, ownerClerkId, sitePrefix } from "@/lib/sites"
import { startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"

const host = (url: string | null | undefined) =>
  (url ?? "").replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/^www\./, "").toLowerCase() || null

type Row = { id: string; clerkId: string; email: string; fullName: string | null; websiteUrl: string | null; stripeSubscriptionId: string | null; onboardingCompleted: boolean }

/** The Alphaa website row a Wix install is linked to, with the login that owns it. Null = not linked yet. */
export async function wixLinkedRow(instanceId: string) {
  const rows = await wixRowsFor(instanceId)
  for (const r of rows) {
    const user = await db.user.findUnique({ where: { id: r.userId } })
    if (user) return { user, settings: r.settings, owner: ownerClerkId(user.clerkId) }
  }
  return null
}

/**
 * Which of the login's websites a Wix site belongs to (one login, many websites, lib/sites.ts).
 * 1. A website already billed through or linked to this install → that one.
 * 2. A website whose address is the Wix site's own address.
 * 3. The open website if it's still blank (a fresh sign-up straight from Wix).
 * 4. Otherwise a new website for this Wix site, under the same login and on its own plan.
 * Never another business the owner already runs in Alphaa.
 */
export async function siteForWix(ownerClerk: string, active: Row, instanceId: string, siteHost: string | null): Promise<{ id: string; created: boolean }> {
  const rows: Row[] = await db.user.findMany({
    where: { OR: [{ clerkId: ownerClerk }, { clerkId: { startsWith: sitePrefix(ownerClerk) } }] },
    select: { id: true, clerkId: true, email: true, fullName: true, websiteUrl: true, stripeSubscriptionId: true, onboardingCompleted: true },
    orderBy: { createdAt: "asc" },
  })
  rows.sort((a, b) => Number(b.id === active.id) - Number(a.id === active.id))

  const settings = new Map<string, Awaited<ReturnType<typeof getAgentSettings>>>()
  for (const r of rows) {
    if (r.stripeSubscriptionId === wixSubMarker(instanceId)) return { id: r.id, created: false }
    const s = await getAgentSettings(r.id)
    settings.set(r.id, s)
    if (wixInstanceOf(s) === instanceId) return { id: r.id, created: false }
  }
  if (siteHost) {
    const same = rows.find((r) => host(r.websiteUrl) === siteHost)
    if (same) return { id: same.id, created: false }
  }
  const a = settings.get(active.id)
  if (!host(active.websiteUrl) && !a?.site && !a?.wp && !active.onboardingCompleted) return { id: active.id, created: false }
  if (rows.length >= MAX_SITES) return { id: active.id, created: false }

  const id = newSiteIdentity({ clerkId: ownerClerk, email: active.email })
  const site = await db.user.create({
    data: { clerkId: id.clerkId, email: id.email, fullName: active.fullName, websiteUrl: siteHost, subscriptionStatus: "none" },
    select: { id: true },
  })
  return { id: site.id, created: true }
}

export const WIX_OTHER_LOGIN = "This Wix site is already linked to a different Agent Winnie login. Sign in with that login, or write to hi@agentwinnie.ai and I’ll help you move it."

type AttachUser = NonNullable<Awaited<ReturnType<typeof db.user.findUnique>>>
export type WixAttachResult =
  | { ok: true; to: "pricing"; url: string; rowId: string; note: string | null }
  | { ok: true; to: "app"; first: boolean; rowId: string; note: string | null }
  | { ok: false; error: string }

/**
 * Link the Wix install `instanceId` to this account row, connect the blog when the site is ready
 * for it, and read the plan Wix says the site pays for. `note` = the site is linked but I can't
 * publish yet (not published, or no blog author); the Wix dashboard page tries again on each visit.
 */
export async function attachWix(user: AttachUser, instanceId: string): Promise<WixAttachResult> {
  if (!isInstanceId(instanceId)) return { ok: false, error: "Wix didn’t say which site this is, so nothing changed. Open Agent Winnie from your Wix dashboard to try again." }
  // One Wix site = one Alphaa website. A site linked to someone else's login is never taken over.
  const linked = await wixLinkedRow(instanceId)
  if (linked && linked.owner !== ownerClerkId(user.clerkId)) return { ok: false, error: WIX_OTHER_LOGIN }
  if (linked && linked.user.id !== user.id) user = linked.user // already one of this login's websites: keep it there

  let info: WixInstanceInfo
  let tokens: Awaited<ReturnType<typeof wixExchange>>
  try {
    tokens = await wixExchange("", instanceId)
    info = await wixAppInstance(instanceId)
  } catch (e) {
    console.error("[wix attach] read install", e instanceof Error ? e.message : e)
    return { ok: false, error: "I couldn’t read that Wix site, so nothing changed. Open Agent Winnie from your Wix dashboard (Apps → Manage apps) to try again." }
  }

  // First thing: this row belongs to a Wix site, whatever happens next. A site that isn't ready
  // for posts (or has the app removed later) must still be sent to Wix's plan page, never to Stripe.
  const settings = await getAgentSettings(user.id)
  const already = settings.site?.platform === "wix" && settings.site.config?.instanceId === instanceId
  await saveAgentSettings(user.id, { wixInstance: instanceId })

  let note: string | null = null
  const setup = await wixSetup({ ...tokens, instanceId })
  if ("error" in setup) {
    note = setup.error
  } else {
    // One website per account: connecting Wix replaces any WordPress connection.
    await saveAgentSettings(user.id, {
      wp: undefined,
      site: { platform: "wix", siteUrl: setup.siteUrl, label: setup.label, tokenEnc: encryptSecret(JSON.stringify(tokens)), config: setup.config, connectedAt: already ? settings.site?.connectedAt ?? new Date().toISOString() : new Date().toISOString() },
    })
    if (!already) {
      await db.mockActivity.create({ data: { userId: user.id, type: "site_connected", title: `Connected your Wix site ${setup.label}`, metadata: { platform: "wix", siteUrl: setup.siteUrl, label: setup.label, instanceId } } })
    }
  }
  // Owners arriving from the Wix App Market skip the agent setup, so fill the website and name
  // from the Wix site when the profile has none (stored without protocol).
  const siteHost = host(info.site?.url)
  const name = info.site?.siteDisplayName?.trim()
  const data = { ...(!user.websiteUrl && siteHost ? { websiteUrl: siteHost } : {}), ...(!user.businessName?.trim() && !user.websiteUrl && name ? { businessName: name.slice(0, 120) } : {}) }
  if (Object.keys(data).length) await db.user.update({ where: { id: user.id }, data })

  // Billing (Wix Billing): a paid Alphaa plan on this site makes the account paid. No plan →
  // Wix's own pricing page (comped review logins too, so the review sees the owner's path).
  const paidViaWix = await applyWixPlan(user, instanceId, info)
  const fresh = await db.user.findUnique({ where: { id: user.id }, select: { subscriptionStatus: true, stripeSubscriptionId: true } })
  if (!paidViaWix && fresh && !hasPaidPlan(fresh)) return { ok: true, to: "pricing", url: wixUpgradeUrl(instanceId), rowId: user.id, note }
  if (!user.onboardingCompleted && fresh && hasPaidPlan(fresh)) await db.user.update({ where: { id: user.id }, data: { onboardingCompleted: true } })
  if (!already && !note) {
    await startPayoff(user.id, ["site"]).catch(() => null)
    void track(user.id, "connected", { what: ["site"], platform: "wix" })
  }
  return { ok: true, to: "app", first: !already && !note, rowId: user.id, note }
}

/**
 * Wix told us the app was removed from a site. The connection for that install goes and so does
 * its Wix-paid state. The account, its drafts and its history stay, and the row remembers the
 * install (Wix keeps the instanceId), so adding the app again lands on the same website.
 */
export async function wixRemoved(instanceId: string): Promise<{ disconnected: number; unpaid: number }> {
  let disconnected = 0
  for (const r of await wixRowsFor(instanceId)) {
    const { dropped } = afterWixRemoved(r.settings, instanceId)
    if (!dropped) continue
    await saveAgentSettings(r.userId, { site: undefined, wixInstance: instanceId })
    await db.mockActivity.create({ data: { userId: r.userId, type: "site_disconnected", title: "Agent Winnie was removed from your Wix site, so I disconnected it", metadata: { platform: "wix", instanceId, reason: "app removed" } } })
    disconnected++
  }
  const unpaid = await clearWixPaid(instanceId, "app removed from the Wix site")
  return { disconnected, unpaid }
}

/** Wix told us the app was added (again). A site we already know is connected again at once; a new one waits for its owner to finish setting up. */
export async function wixInstalled(instanceId: string): Promise<"reattached" | "new" | "failed"> {
  const linked = await wixLinkedRow(instanceId)
  if (!linked) return "new"
  const r = await attachWix(linked.user, instanceId)
  return r.ok ? "reattached" : "failed"
}
