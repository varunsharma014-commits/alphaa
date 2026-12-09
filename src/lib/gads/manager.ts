// Agency-style Google Ads access, the main "Connect your ads" path (docs/ads-agency-access.md).
// The owner gives their Google Ads account ID, I send a manager link request from Agent Winnie's manager
// account, they accept it in Google Ads, and from then on every Google Ads call for the brand
// goes through the manager's login with login-customer-id = the manager (lib/gads/client.ts).
// No Google sign-in by the owner, and no token of theirs is stored.
//
// GADS_MANAGER_DRY_RUN=1: invitations and removals are sent with validateOnly (Google checks the
// request, nothing is created or changed).
import type { User } from "@prisma/client"
import { isComped } from "@/lib/billing"
import { customerInfo, GadsError } from "./api"
import { adsErrorText, forgetToken, managerId, managerOpts } from "./client"
import { findLink, formatCustomerId, linkErrorText, parseCustomerId, sendInvite, setLinkStatus } from "./manager-api"
import { gadsManagerConfigured, gadsOAuthAvailable } from "./oauth"
import { clearLinkRequest, getGadsAccount, getLinkRequest, linkedElsewhere, logChange, removeGadsAccount, saveGadsAccount, saveLinkRequest } from "./store"

const dryRun = () => process.env.GADS_MANAGER_DRY_RUN === "1"

export type ManagerState = {
  /** The manager path is set up (GADS_MANAGER_CUSTOMER_ID). */
  available: boolean
  /** My manager account id, as Google shows it (so the owner recognises the request). */
  managerId: string | null
  /** The owner's own Google sign-in is offered as the second option. */
  oauth: boolean
  step: "start" | "pending" | "connected"
  /** How the connected account is reached. */
  kind: "manager" | "oauth" | null
  customerId: string | null
  customerName: string | null
  requestedAt: string | null
  /** A direct sign-in exists but it expired or no ad account is picked yet. */
  needs: "reconnect" | "pick" | null
}
export type ManagerResult = { ok: boolean; message: string; state: ManagerState }

export async function managerState(user: Pick<User, "id" | "email">): Promise<ManagerState> {
  const [acc, req] = await Promise.all([getGadsAccount(user.id), getLinkRequest(user.id)])
  const mid = managerId()
  const base = { available: gadsManagerConfigured(), managerId: mid ? formatCustomerId(mid) : null, oauth: gadsOAuthAvailable(user) }
  if (acc?.status === "active" && acc.customerId) return { ...base, step: "connected", kind: acc.kind === "manager" ? "manager" : "oauth", customerId: formatCustomerId(acc.customerId), customerName: acc.customerName ?? null, requestedAt: null, needs: null }
  if (req) return { ...base, step: "pending", kind: null, customerId: formatCustomerId(req.customerId), customerName: null, requestedAt: req.requestedAt, needs: null }
  return { ...base, step: "start", kind: null, customerId: null, customerName: null, requestedAt: null, needs: acc ? (acc.status !== "active" ? "reconnect" : "pick") : null }
}

const done = async (user: Pick<User, "id" | "email">, ok: boolean, message: string): Promise<ManagerResult> => ({ ok, message, state: await managerState(user) })
const failText = (err: unknown) => (err instanceof GadsError ? linkErrorText(err.codes, err.message) : null) ?? adsErrorText(err)

/** Step 1 → 2: send the manager link request to the owner's ad account. */
export async function requestLink(user: Pick<User, "id" | "email">, rawId: string): Promise<ManagerResult> {
  const id = parseCustomerId(rawId)
  if (!id) return done(user, false, "That doesn’t look like a Google Ads account ID. It has 10 digits, like 123-456-7890, at the top of your Google Ads screen.")
  const mid = managerId()
  if (!mid) return done(user, false, "Linking through my manager account isn’t set up yet.")
  if (id === mid) return done(user, false, "That’s my own manager account ID. Give me the ID of your ad account.")
  // An ad account another business already linked or asked for is never handed to a second one.
  if (!isComped(user.email) && (await linkedElsewhere(user.id, id))) return done(user, false, "That ad account is already linked under another business. Write to hi@agentwinnie.ai and I’ll sort it out.")
  try {
    const o = await managerOpts()
    const link = await findLink(mid, id, o)
    if (link?.status === "ACTIVE") {
      // Already under my manager account. Only the brand that asked for it (or a founder) picks it up.
      const mine = (await getLinkRequest(user.id))?.customerId === id
      if (!mine && !isComped(user.email)) return done(user, false, "That ad account is already linked to my manager account. Write to hi@agentwinnie.ai so I can confirm it’s yours.")
      await saveLinkRequest(user.id, { customerId: id, managerId: mid, resourceName: link.resourceName, requestedAt: new Date().toISOString() })
      return checkLink(user)
    }
    if (link?.status === "PENDING") {
      await saveLinkRequest(user.id, { customerId: id, managerId: mid, resourceName: link.resourceName, requestedAt: new Date().toISOString() })
      return done(user, true, "My request is already waiting in that account. Accept it in Google Ads and I’ll pick it up.")
    }
    if (dryRun()) {
      await sendInvite(mid, id, { ...o, validateOnly: true })
      return done(user, true, "Dry run: Google accepted the request, but nothing was sent.")
    }
    const resourceName = await sendInvite(mid, id, o)
    await saveLinkRequest(user.id, { customerId: id, managerId: mid, resourceName, requestedAt: new Date().toISOString() })
    return done(user, true, `Request sent to ${formatCustomerId(id)}. Accept it in Google Ads and I’ll pick it up.`)
  } catch (err) {
    console.error("[gads/manager] request", err instanceof Error ? err.message : err)
    return done(user, false, failText(err))
  }
}

/** Step 3: has the owner accepted? ACTIVE → the brand's Google Ads connection becomes this account, through the manager. */
export async function checkLink(user: Pick<User, "id" | "email">): Promise<ManagerResult> {
  const req = await getLinkRequest(user.id)
  if (!req) return done(user, false, "There’s no request waiting. Enter your Google Ads account ID to start.")
  try {
    const o = await managerOpts()
    const link = await findLink(req.managerId, req.customerId, o)
    const shown = formatCustomerId(req.customerId)
    if (!link || link.status === "CANCELED" || link.status === "INACTIVE" || link.status === "UNKNOWN") {
      await clearLinkRequest(user.id)
      return done(user, false, `The request to ${shown} is no longer open. Send it again when you’re ready.`)
    }
    if (link.status === "REFUSED") {
      await clearLinkRequest(user.id)
      return done(user, false, `The request to ${shown} was declined in Google Ads. If that was a mistake, send it again.`)
    }
    if (link.status === "PENDING") return done(user, true, `Still waiting. In Google Ads, open Admin, then Access and security, then the Managers tab, and accept the request from ${formatCustomerId(req.managerId)}.`)
    // ACTIVE: read the account through the manager.
    const info = await customerInfo(req.customerId, o)
    if (info?.manager) {
      if (!dryRun()) await setLinkStatus(req.managerId, link.resourceName, "INACTIVE", o).catch(() => {})
      await clearLinkRequest(user.id)
      return done(user, false, "That ID is a manager account, not an ad account. I removed my link. Give me the ID of the ad account your ads run in.")
    }
    const prev = await getGadsAccount(user.id)
    const same = prev?.customerId === req.customerId
    forgetToken(user.id)
    await saveGadsAccount(user.id, {
      kind: "manager", managerId: req.managerId, linkResource: link.resourceName,
      refreshEnc: "", scope: "manager", connectedAt: new Date().toISOString(), status: "active",
      customerId: req.customerId, customerName: info?.name ?? `Account ${shown}`, currency: info?.currency ?? "USD", timeZone: info?.timeZone, test: info?.test ?? false,
      choices: undefined,
      // Keep the campaign I built if it's the same ad account as before.
      ...(same ? {} : { campaign: undefined }),
    })
    await clearLinkRequest(user.id)
    await logChange(user.id, `Linked Google Ads account ${shown} to my manager account`, { op: "note", customerId: req.customerId, resources: [link.resourceName], ops: 0, by: "owner" })
    return done(user, true, `Linked. I can now work in ${info?.name ?? shown}. Everything I build starts paused.`)
  } catch (err) {
    console.error("[gads/manager] check", err instanceof Error ? err.message : err)
    return done(user, false, failText(err))
  }
}

/** Withdraw a request that hasn't been accepted yet. */
export async function cancelRequest(user: Pick<User, "id" | "email">): Promise<ManagerResult> {
  const req = await getLinkRequest(user.id)
  if (!req) return done(user, true, "Nothing was waiting.")
  try {
    const o = await managerOpts()
    const link = await findLink(req.managerId, req.customerId, o)
    if (link?.status === "ACTIVE") return checkLink(user)
    if (link?.status === "PENDING") await setLinkStatus(req.managerId, link.resourceName, "CANCELED", { ...o, validateOnly: dryRun() })
  } catch (err) {
    console.error("[gads/manager] cancel", err instanceof Error ? err.message : err)
    return done(user, false, failText(err))
  }
  await clearLinkRequest(user.id)
  return done(user, true, "Request withdrawn. Nothing was linked.")
}

/** "Remove Agent Winnie's access": the link goes INACTIVE in Google Ads and the brand's connection is cleared. */
export async function removeAccess(user: Pick<User, "id" | "email">): Promise<ManagerResult> {
  const acc = await getGadsAccount(user.id)
  if (!acc || acc.kind !== "manager" || !acc.customerId) return done(user, false, "This account isn’t linked through my manager account.")
  const mid = acc.managerId ?? managerId()
  let note = ""
  try {
    if (!mid) throw new Error("no manager")
    const o = await managerOpts()
    const link = await findLink(mid, acc.customerId, o)
    if (link?.status === "ACTIVE") await setLinkStatus(mid, link.resourceName, "INACTIVE", { ...o, validateOnly: dryRun() })
    else if (link?.status === "PENDING") await setLinkStatus(mid, link.resourceName, "CANCELED", { ...o, validateOnly: dryRun() })
  } catch (err) {
    console.error("[gads/manager] remove", err instanceof Error ? err.message : err)
    // Never keep a connection the owner asked to remove: clear it here and say how to finish in Google Ads.
    note = " I couldn’t confirm it with Google, so also check Admin, then Access and security, then Managers in Google Ads and remove me there."
  }
  await logChange(user.id, `Removed my access to Google Ads account ${formatCustomerId(acc.customerId)}`, { op: "note", customerId: acc.customerId, resources: acc.linkResource ? [acc.linkResource] : [], ops: 0, by: "owner" })
  await removeGadsAccount(user.id)
  await clearLinkRequest(user.id)
  forgetToken(user.id)
  return done(user, true, `Done. I no longer have access to that ad account. Your campaigns stay in it exactly as they are.${note}`)
}
