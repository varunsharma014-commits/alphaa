// Customer emails (Pro and up since 2026-11-26). Owner decision 2026-11-28: Agent Winnie WRITES the
// emails and hands them to the business's own email platform; it never sends them itself.
// No schema change, all MockActivity rows per brand:
//   email_campaign  one row per email, metadata Campaign
//   email_optout    people who unsubscribed through a signed link (lib/unsubscribe.ts), kept for the record
//   email_contacts  older row from when Agent Winnie kept its own list (only optOut still touches it)
import { createHash } from "crypto"
import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"

export type Campaign = {
  v: 1
  /** draft = waiting for the owner; handed = put in their email platform (`via`), which sends it. */
  status: "draft" | "handed" | "deleted"
  subject: string
  preview: string
  paragraphs: string[]
  cta?: { label: string; url: string }
  topic?: string
  auto?: boolean // drafted by the monthly cron
  /** When it was handed to their platform. */
  startedAt?: string
  /** When their platform sends it (the time the owner picked). */
  sentAt?: string
  error?: string
  touchedAt?: string // last write (MockActivity has no updatedAt)
  /** Handed to the owner's own email platform (lib/email-integrations). `scheduledFor` = the time the
   *  owner picked; none = a draft waiting in their platform. */
  via?: { provider: import("@/lib/email-integrations/types").Provider; remoteId: string; listName: string; at: string; url: string | null; scheduledFor?: string }
}

export const fingerprint = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex")

/** Records an opt-out for this business (signed unsubscribe link). Idempotent. */
export async function optOut(userId: string, fp: string, reason: "unsubscribed" | "bounced" | "complained" = "unsubscribed"): Promise<boolean> {
  const already = await db.mockActivity.findFirst({ where: { userId, type: "email_optout", metadata: { path: ["to"], equals: fp } }, select: { id: true } })
  const title = reason === "bounced" ? "An address on your list doesn’t exist any more" : reason === "complained" ? "A customer marked your email as spam" : "A customer unsubscribed from your emails"
  if (!already) await db.mockActivity.create({ data: { userId, type: "email_optout", title, metadata: { to: fp, reason } } })
  // An older Agent Winnie-kept list (before 2026-11-28) drops the address too.
  const row = await db.mockActivity.findFirst({ where: { userId, type: "email_contacts" }, orderBy: { createdAt: "desc" } })
  const contacts = (row?.metadata as { contacts?: { e: string }[] } | null)?.contacts
  if (row && Array.isArray(contacts)) {
    const left = contacts.filter((c) => fingerprint(c.e) !== fp)
    if (left.length !== contacts.length) await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { contacts: left } as unknown as Prisma.InputJsonValue } })
  }
  return !already
}

export type CampaignRow = { id: string; createdAt: Date; updatedAt: Date; c: Campaign }

export async function listCampaigns(userId: string, take = 10): Promise<CampaignRow[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "email_campaign" }, orderBy: { createdAt: "desc" }, take: take + 10 })
  return rows
    .map((r) => { const c = r.metadata as unknown as Campaign; return { id: r.id, createdAt: r.createdAt, updatedAt: c?.touchedAt ? new Date(c.touchedAt) : r.createdAt, c } })
    .filter((r) => r.c && r.c.status !== "deleted")
    .slice(0, take)
}

export async function getCampaign(userId: string, id: string): Promise<CampaignRow | null> {
  const r = await db.mockActivity.findFirst({ where: { id, userId, type: "email_campaign" } })
  if (!r) return null
  const c = r.metadata as unknown as Campaign
  return c && c.status !== "deleted" ? { id: r.id, createdAt: r.createdAt, updatedAt: c.touchedAt ? new Date(c.touchedAt) : r.createdAt, c } : null
}

export async function createCampaign(userId: string, c: Campaign): Promise<CampaignRow> {
  const r = await db.mockActivity.create({ data: { userId, type: "email_campaign", title: c.subject.slice(0, 180), metadata: c as unknown as Prisma.InputJsonValue } })
  return { id: r.id, createdAt: r.createdAt, updatedAt: r.createdAt, c }
}

export async function updateCampaign(id: string, patch: Partial<Campaign>): Promise<Campaign | null> {
  const r = await db.mockActivity.findUnique({ where: { id } })
  if (!r) return null
  const next = { ...(r.metadata as unknown as Campaign), ...patch, touchedAt: new Date().toISOString() }
  await db.mockActivity.update({ where: { id }, data: { metadata: next as unknown as Prisma.InputJsonValue, ...(patch.subject ? { title: patch.subject.slice(0, 180) } : {}) } })
  return next
}
