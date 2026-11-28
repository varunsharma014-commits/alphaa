// Connecting, checking and disconnecting the owner's business mailbox (Unipile hosted auth).
// Hard rule (owner, 2026-11-28): business mailboxes only. A refused mailbox is deleted from
// Unipile straight away so it never holds a slot on the shared plan (50 accounts, billed on peak).
import { promises as dns } from "dns"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { logActivity } from "@/lib/activity"
import { deleteAccount, getAccount, unipileEnabled } from "./client"
import { REFUSAL, gateMailbox, type SendMethod } from "./rules"
import { ACCOUNT_RE, accountUsable } from "./unipile"
import { getMailbox, mailboxByAccount, patchMailbox, removeMailboxRow, saveMailbox, type Mailbox } from "./store"

type R<T> = ({ ok: true } & T) | { ok: false; error: string }

/** MX exchanges for the domain; null = the lookup failed (refused, never assumed). */
export async function lookupMx(domain: string): Promise<string[] | null> {
  try {
    const rows = await dns.resolveMx(domain)
    return rows.map((r) => r.exchange)
  } catch (e) {
    const code = (e as { code?: string }).code
    return code === "ENODATA" || code === "ENOTFOUND" ? [] : null
  }
}

export async function setMethod(userId: string, method: SendMethod | undefined): Promise<void> {
  const s = await getAgentSettings(userId)
  await saveAgentSettings(userId, { emailOutreach: { ...s.emailOutreach, method } })
}

/**
 * Called by the hosted-auth callback (and the account.add webhook, when the owner closed the tab).
 * `issuedAt` = when this brand's signed state was made: the account must have been created after
 * it, so a signed-in owner can't attach (or make me delete) somebody else's existing account.
 */
export async function attachMailbox(userId: string, accountId: string, issuedAt: number): Promise<R<{ mailbox: Mailbox }>> {
  if (!unipileEnabled()) return { ok: false, error: "Mailbox sending isn’t switched on yet. Try again later." }
  if (!ACCOUNT_RE.test(accountId)) return { ok: false, error: "That sign-in didn’t come through. Try again." }
  const known = await mailboxByAccount(accountId)
  if (known) return known.userId === userId ? { ok: true, mailbox: known.m } : { ok: false, error: "That mailbox is already connected to another account." }
  const a = await getAccount(accountId).catch(() => null)
  if (!a) return { ok: false, error: "That sign-in didn’t come through. Try again." }
  const created = a.createdAt ? Date.parse(a.createdAt) : NaN
  if (!Number.isFinite(created) || created < issuedAt - 2 * 60_000 || created > Date.now() + 5 * 60_000) {
    console.error("[mailbox] attach refused: account not created by this sign-in", userId)
    return { ok: false, error: "That sign-in didn’t come from this page. Start again from Email & Flows." }
  }
  const scope = process.env.UNIPILE_ACCOUNT_SCOPE_ID
  if (scope && a.scopeId && a.scopeId !== scope) return { ok: false, error: "That sign-in didn’t come from this page. Start again from Email & Flows." }

  const domain = a.email?.split("@")[1] ?? ""
  const gate = gateMailbox({ email: a.email, provider: a.provider, mx: domain ? await lookupMx(domain) : [] })
  if (!gate.ok) {
    // Delete it now: a refused mailbox must not use a slot on the shared plan.
    await deleteAccount(accountId).catch((e) => console.error("[mailbox] delete refused", e instanceof Error ? e.message : e))
    console.log(`[mailbox] refused (${gate.reason}) for brand ${userId}`)
    return { ok: false, error: REFUSAL }
  }
  // One mailbox per brand: the old one is removed from Unipile too.
  const old = await getMailbox(userId)
  if (old && old.accountId !== accountId) await deleteAccount(old.accountId).catch(() => null)
  const mailbox: Mailbox = { accountId, provider: gate.provider, email: gate.email, domain: gate.domain, status: accountUsable(a) ? "ok" : "broken", ...(accountUsable(a) ? {} : { error: "The connection isn’t running yet" }), connectedAt: new Date().toISOString(), checkedAt: new Date().toISOString(), window: [] }
  await saveMailbox(userId, mailbox)
  await setMethod(userId, "mailbox")
  await logActivity(userId, "email_mailbox_connected", `Connected ${gate.email} to send your customer emails`, "")
  return { ok: true, mailbox }
}

/** The same gate again before every sending run, plus "is the connection still alive". */
export async function checkMailboxNow(userId: string): Promise<{ ok: true; mailbox: Mailbox } | { ok: false; error: string; temporary?: true }> {
  const m = await getMailbox(userId)
  if (!m) return { ok: false, error: "Connect your business mailbox first." }
  if (!unipileEnabled()) return { ok: false, error: "Mailbox sending isn’t switched on right now.", temporary: true }
  const a = await getAccount(m.accountId).catch(() => undefined)
  if (a === undefined) return { ok: false, error: "I couldn’t reach your mailbox. I’ll try again soon.", temporary: true }
  const fail = async (error: string) => { await patchMailbox(userId, { status: "broken", error, checkedAt: new Date().toISOString() }); return { ok: false as const, error } }
  if (!a) return fail("The mailbox connection was removed. Connect it again.")
  const mx = await lookupMx(m.domain)
  if (mx === null) return { ok: false, error: "I couldn’t check your domain’s mail records. I’ll try again soon.", temporary: true }
  const gate = gateMailbox({ email: a.email ?? m.email, provider: a.provider, mx })
  if (!gate.ok || gate.email !== m.email) return fail(REFUSAL)
  if (!accountUsable(a)) return fail("Your mailbox needs you to sign in again.")
  await patchMailbox(userId, { status: "ok", error: undefined, checkedAt: new Date().toISOString() })
  return { ok: true, mailbox: { ...m, status: "ok", error: undefined } }
}

/** Disconnect = delete the Unipile account (stops the slot) and forget it here. */
export async function disconnectMailbox(userId: string): Promise<void> {
  const m = await getMailbox(userId)
  if (m) await deleteAccount(m.accountId).catch((e) => console.error("[mailbox] delete", e instanceof Error ? e.message : e))
  await removeMailboxRow(userId)
  const s = await getAgentSettings(userId)
  if (s.emailOutreach?.method === "mailbox") await setMethod(userId, undefined)
}
