import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import type { RetentionState } from "./rules"

// ONE MockActivity "retention" row per brand: offers accepted, cancel reasons, the scheduled
// cancel, the pause, dunning and win-back progress (types in ./rules). No schema change.
// Writes go through `updateRetention`, one at a time per brand in this process (Agent Winnie runs one
// replica), so a webhook and a click can't overwrite each other.

export const RETENTION_TYPE = "retention"

export async function getRetention(userId: string): Promise<RetentionState> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: RETENTION_TYPE }, orderBy: { createdAt: "asc" }, select: { metadata: true } })
  return ((row?.metadata ?? {}) as RetentionState) || {}
}

const chain = new Map<string, Promise<unknown>>()

export async function updateRetention(userId: string, change: (s: RetentionState) => RetentionState | void): Promise<RetentionState> {
  const run = (chain.get(userId) ?? Promise.resolve()).catch(() => undefined).then(async () => {
    const row = await db.mockActivity.findFirst({ where: { userId, type: RETENTION_TYPE }, orderBy: { createdAt: "asc" }, select: { id: true, metadata: true } })
    const cur = structuredClone((row?.metadata ?? {}) as RetentionState)
    const next = change(cur) ?? cur
    const metadata = next as unknown as Prisma.InputJsonValue
    if (row) await db.mockActivity.update({ where: { id: row.id }, data: { metadata } })
    else await db.mockActivity.create({ data: { userId, type: RETENTION_TYPE, title: "Plan notes", metadata } })
    return next
  })
  const tail = run.catch(() => undefined).finally(() => { if (chain.get(userId) === tail) chain.delete(userId) })
  chain.set(userId, tail)
  return run
}

/** Every brand's state at once (crons, the health page). */
export async function allRetention(): Promise<Map<string, RetentionState>> {
  const rows = await db.mockActivity.findMany({ where: { type: RETENTION_TYPE }, orderBy: { createdAt: "desc" }, select: { userId: true, metadata: true } })
  const out = new Map<string, RetentionState>()
  for (const r of rows) out.set(r.userId, (r.metadata ?? {}) as RetentionState) // oldest row wins (the one getRetention reads)
  return out
}
