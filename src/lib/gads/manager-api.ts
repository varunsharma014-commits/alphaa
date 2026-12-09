// Agency-style access (docs/ads-agency-access.md): the owner links their Google Ads account to
// Agent Winnie's manager account (MCC) instead of signing in with Google. Pure request builders and
// parsers for the manager link (no database, no env), tested in scripts/test-gads-manager.ts.
//
// Google Ads API, CustomerClientLinkService (called ON the manager account, login-customer-id =
// the manager): create a link with status PENDING = send the invitation; the client's admin
// accepts in Google Ads; update the link to INACTIVE = remove our access; CANCELED = withdraw a
// pending invitation. Link states are read with GAQL from customer_client_link.
import { digits, gadsCall, gaqlString, searchStream, type CallOpts } from "./api"

export type LinkStatus = "PENDING" | "ACTIVE" | "INACTIVE" | "REFUSED" | "CANCELED" | "UNKNOWN"
export type ManagerLink = { resourceName: string; clientId: string; managerLinkId: string; status: LinkStatus }

/** "123-456-7890", "123 456 7890" or "1234567890" → "1234567890". Null for anything else. */
export function parseCustomerId(raw: string): string | null {
  const t = raw.trim()
  if (!/^[\d\s-]+$/.test(t)) return null
  const d = digits(t)
  return d.length === 10 ? d : null
}
/** "1234567890" → "123-456-7890" (how Google Ads shows it). */
export const formatCustomerId = (id: string) => { const d = digits(id); return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d }

/** customerClientLinks:mutate body that sends the invitation (one operation, not a list). */
export const inviteBody = (clientId: string, validateOnly = false) => ({
  operation: { create: { clientCustomer: `customers/${digits(clientId)}`, status: "PENDING" } },
  ...(validateOnly ? { validateOnly: true } : {}),
})
/** customerClientLinks:mutate body that ends a link: INACTIVE removes access, CANCELED withdraws a pending invitation. */
export const linkStatusBody = (resourceName: string, status: "INACTIVE" | "CANCELED", validateOnly = false) => ({
  operation: { update: { resourceName, status }, updateMask: "status" },
  ...(validateOnly ? { validateOnly: true } : {}),
})
export const linkQuery = (clientId: string) =>
  `SELECT customer_client_link.resource_name, customer_client_link.client_customer, customer_client_link.manager_link_id, customer_client_link.status FROM customer_client_link WHERE customer_client_link.client_customer = ${gaqlString(`customers/${digits(clientId)}`)}`

type LinkRow = { customerClientLink?: { resourceName?: string; clientCustomer?: string; managerLinkId?: string | number; status?: string } }
const STATES: LinkStatus[] = ["PENDING", "ACTIVE", "INACTIVE", "REFUSED", "CANCELED"]
// One client can have several rows with this manager over time (an old refused one, a new pending one).
const RANK: Record<LinkStatus, number> = { ACTIVE: 5, PENDING: 4, REFUSED: 3, CANCELED: 2, INACTIVE: 1, UNKNOWN: 0 }

/** The link that matters now for one client: ACTIVE first, then PENDING, then the newest ended one. */
export function parseLinks(rows: unknown[]): ManagerLink | null {
  const links = (rows as LinkRow[]).map((r) => r.customerClientLink).filter((l): l is NonNullable<LinkRow["customerClientLink"]> => !!l?.resourceName).map((l) => ({
    resourceName: l.resourceName!,
    clientId: digits(l.clientCustomer ?? ""),
    managerLinkId: String(l.managerLinkId ?? l.resourceName!.split("~")[1] ?? ""),
    status: (STATES.includes(l.status as LinkStatus) ? l.status : "UNKNOWN") as LinkStatus,
  }))
  if (!links.length) return null
  return links.sort((a, b) => RANK[b.status] - RANK[a.status] || Number(b.managerLinkId) - Number(a.managerLinkId))[0]
}

/** The link between this manager and one client account, or null when there has never been one. */
export async function findLink(managerId: string, clientId: string, o: CallOpts): Promise<ManagerLink | null> {
  return parseLinks(await searchStream(managerId, linkQuery(clientId), { ...o, loginCustomerId: managerId }))
}

/** Sends the invitation from the manager account. Returns the new link's resource name ("" on validateOnly). */
export async function sendInvite(managerId: string, clientId: string, o: CallOpts & { validateOnly?: boolean }): Promise<string> {
  const r = await gadsCall<{ result?: { resourceName?: string } }>(`/customers/${digits(managerId)}/customerClientLinks:mutate`, { method: "POST", body: inviteBody(clientId, !!o.validateOnly) }, { ...o, loginCustomerId: managerId })
  return r?.result?.resourceName ?? ""
}

export async function setLinkStatus(managerId: string, resourceName: string, status: "INACTIVE" | "CANCELED", o: CallOpts & { validateOnly?: boolean }): Promise<void> {
  await gadsCall<unknown>(`/customers/${digits(managerId)}/customerClientLinks:mutate`, { method: "POST", body: linkStatusBody(resourceName, status, !!o.validateOnly) }, { ...o, loginCustomerId: managerId })
}

/** What the owner should hear for a failed invitation, or null when the error isn't about the link. */
export function linkErrorText(codes: string[], message = ""): string | null {
  const has = (...names: string[]) => codes.some((c) => names.some((n) => c.endsWith(`:${n}`)))
  if (has("INVALID_CUSTOMER_ID", "CUSTOMER_NOT_FOUND", "RESOURCE_NOT_FOUND") || /customer.*(not found|invalid)/i.test(message)) return "Google doesn’t know that account ID. Check the 10 digits at the top of your Google Ads screen and try again."
  if (has("ALREADY_MANAGED_BY_THIS_MANAGER", "ALREADY_MANAGED_IN_HIERARCHY", "DUPLICATE_CHILD_FOUND")) return "That account is already linked to me. Tap “I accepted” and I’ll pick it up."
  if (has("ALREADY_INVITED_BY_THIS_MANAGER")) return "My request is already waiting in that account. Accept it in Google Ads, then tap “I accepted”."
  if (has("ACCOUNTS_NOT_COMPATIBLE_FOR_LINKING", "TEST_ACCOUNT_LINKS_TOO_MANY_HOPS_TO_LIVE_ACCOUNT")) return "Google won’t let me link that kind of account (for example a test account or a manager account). Give me the ID of the ad account your ads run in."
  if (has("CLIENT_HAS_TOO_MANY_MANAGERS", "TOO_MANY_MANAGERS")) return "That account already has the most managers Google allows. Remove one under Admin, Access and security, Managers, then try again."
  if (has("TOO_MANY_INVITES", "CLIENT_HAS_TOO_MANY_INVITES")) return "That account has too many open manager requests. Decline the old ones under Admin, Access and security, Managers, then try again."
  if (has("CANNOT_HAVE_MANAGER_OR_CLIENT_AS_DESCENDANT", "CANNOT_LINK_TO_SELF", "MANAGER_CANNOT_LINK_TO_ITSELF")) return "That ID is a manager account. Give me the ID of the ad account your ads run in."
  if (has("CUSTOMER_NOT_ENABLED", "CUSTOMER_NOT_ACTIVE")) return "That ad account isn’t active in Google Ads yet. Finish its setup (billing) on ads.google.com, then try again."
  if (has("CANNOT_UNLINK_ACCOUNT_WITHOUT_ACTIVE_USER")) return "Google won’t remove my access because nobody else can sign in to that account. Add yourself as an admin in Google Ads first."
  if (has("USER_PERMISSION_DENIED", "ACTION_NOT_PERMITTED", "NOT_AUTHORIZED_AS_MANAGER")) return "I couldn’t send the request from my manager account just now. Nothing was changed. Write to hi@agentwinnie.ai and I’ll sort it out."
  return null
}

/** Where the owner accepts (Google Ads → Admin → Access and security → Managers). */
export const ACCEPT_URL = "https://ads.google.com/aw/accountaccess/managers"
