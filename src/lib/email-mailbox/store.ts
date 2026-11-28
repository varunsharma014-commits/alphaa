// The brand's connected mailbox: one MockActivity "email_mailbox" row per brand (looked up by
// Unipile account id for webhooks). No tokens are stored here: Unipile holds the OAuth session,
// we keep only its account id. Plus the signed connect state.
import { db } from "@/lib/db"
import type { MailboxProvider, SendWindow } from "./rules"

const TYPE = "email_mailbox"

export type Mailbox = {
  accountId: string
  provider: MailboxProvider
  email: string
  domain: string
  status: "ok" | "broken"
  error?: string
  connectedAt: string
  checkedAt?: string
  /** Sends in the last 24 hours, per clock hour (rules.ts). */
  window?: SendWindow
}

export async function getMailbox(userId: string): Promise<(Mailbox & { id: string }) | null> {
  const r = await db.mockActivity.findFirst({ where: { userId, type: TYPE }, orderBy: { createdAt: "desc" } })
  const m = r?.metadata as Mailbox | null
  return r && m?.accountId ? { ...m, id: r.id } : null
}

export async function mailboxByAccount(accountId: string): Promise<{ userId: string; rowId: string; m: Mailbox } | null> {
  const r = await db.mockActivity.findFirst({ where: { type: TYPE, metadata: { path: ["accountId"], equals: accountId } }, select: { id: true, userId: true, metadata: true } })
  return r ? { userId: r.userId, rowId: r.id, m: r.metadata as unknown as Mailbox } : null
}

export async function saveMailbox(userId: string, m: Mailbox): Promise<void> {
  const cur = await getMailbox(userId)
  if (cur) await db.mockActivity.update({ where: { id: cur.id }, data: { metadata: m as object } })
  else await db.mockActivity.create({ data: { userId, type: TYPE, title: `Connected ${m.email}`, metadata: m as object } })
}

export async function patchMailbox(userId: string, patch: Partial<Mailbox>): Promise<void> {
  const cur = await getMailbox(userId)
  if (!cur) return
  const { id, ...m } = cur
  await db.mockActivity.update({ where: { id }, data: { metadata: { ...m, ...patch } as object } })
}

export async function removeMailboxRow(userId: string): Promise<void> {
  await db.mockActivity.deleteMany({ where: { userId, type: TYPE } })
}

/** What the browser may see. */
export function mailboxView(m: Mailbox | null) {
  return m ? { provider: m.provider, email: m.email, domain: m.domain, status: m.status, error: m.error ?? null, connectedAt: m.connectedAt } : null
}
export type MailboxView = NonNullable<ReturnType<typeof mailboxView>>

export { signMailboxState, readMailboxState, type MailboxState } from "./state-token"
