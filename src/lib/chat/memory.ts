// What the chat keeps (owner decision 2026-11-30):
//   1. The thread: MockActivity rows of type "chat_thread", one per brand + person + UTC day
//      (metadata { who, day, messages }), kept 30 days, capped. Reloaded when the chat opens.
//      Each person on a team has their own thread.
//   2. "What I know from our chats": durable things the owner told me and CONFIRMED with the
//      "Remember this?" chip. A business fact goes to the facts memory (agent settings `facts`);
//      a standing preference or correction goes to the chat notes (settings `chatMemory.notes`)
//      and to the voice rules every writer follows (settings `voice.rules`, lib/voice.ts voiceText).
//      Both are given to every later chat.
// Nothing here is written from the model's say-so alone: saveMemory runs only from the confirm tap.
import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings, type AgentSettings } from "@/lib/agent/settings"
import type { Block, Message } from "@/lib/agent/types"

export const CHAT_THREAD = "chat_thread"
export const THREAD_DAYS = 30
const DAY_MS = 86_400_000
const PER_ROW = 60
const LOAD_MAX = 40
const TEXT_MAX = 6000

export type BusinessFact = { id: string; text: string; at: string; source: "chat" | "owner" | "site" }
export type ChatNote = { id: string; kind: "preference"; text: string; at: string }
export const FACTS_MAX = 60
export const NOTES_MAX = 30

export type StoredMessage = { id: string; role: "agent" | "user"; blocks: Block[]; at: string }

const clip = (s: string, n = TEXT_MAX) => (s.length > n ? `${s.slice(0, n)}…` : s)

/**
 * What is safe and useful to show again later. Confirm chips expire (and must never be replayed
 * from history), forms and progress steps are of the moment, long drafts are clipped. Pure.
 */
export function storable(blocks: Block[]): Block[] {
  const out: Block[] = []
  for (const b of blocks) {
    if (b.kind === "form" || b.kind === "steps" || b.kind === "email" || b.kind === "platforms") continue
    if (b.kind === "chips") {
      const items = b.items.filter((c) => c.action.type === "link" || c.action.type === "thread" || c.action.type === "live")
      if (items.length) out.push({ ...b, items })
      continue
    }
    if (b.kind === "cta") {
      if (b.chip.action.type === "link" || b.chip.action.type === "thread") out.push(b)
      continue
    }
    if (b.kind === "text") { if (b.text.trim()) out.push({ ...b, text: clip(b.text) }); continue }
    if (b.kind === "doc") { out.push({ ...b, text: b.text ? clip(b.text) : b.text, html: undefined, editable: false }); continue }
    out.push(b)
  }
  return out
}

/** The model's view of an earlier message: its words, plus a short note of what a card showed. Pure. */
export function plainText(m: Pick<StoredMessage, "blocks">): string {
  return m.blocks
    .map((b) => (b.kind === "text" ? b.text : b.kind === "doc" ? `[I showed a draft: ${b.title}]` : b.kind === "stat" ? `[I showed: ${b.label} ${b.value}]` : ""))
    .filter(Boolean)
    .join(" ")
    .slice(0, 1500)
}

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10)

/** Add one turn (the owner's message + my reply) to today's row for this person. Best effort. */
export async function saveTurn(userId: string, who: string, msgs: Message[]): Promise<void> {
  try {
    const add: StoredMessage[] = msgs.map((m) => ({ id: m.id, role: m.role, blocks: storable(m.blocks), at: new Date().toISOString() })).filter((m) => m.blocks.length)
    if (!add.length) return
    const day = dayKey()
    const row = await db.mockActivity.findFirst({ where: { userId, type: CHAT_THREAD, AND: [{ metadata: { path: ["who"], equals: who } }, { metadata: { path: ["day"], equals: day } }] }, orderBy: { createdAt: "desc" } })
    if (row) {
      const prev = ((row.metadata as { messages?: StoredMessage[] } | null)?.messages ?? []) as StoredMessage[]
      await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { who, day, messages: [...prev, ...add].slice(-PER_ROW) } as object } })
      return
    }
    await db.mockActivity.create({ data: { userId, type: CHAT_THREAD, title: "Chat", metadata: { who, day, messages: add.slice(-PER_ROW) } as object } })
    // A new day: drop this brand's threads older than 30 days.
    await db.mockActivity.deleteMany({ where: { userId, type: CHAT_THREAD, createdAt: { lt: new Date(Date.now() - THREAD_DAYS * DAY_MS) } } })
  } catch (err) {
    console.error("[chat] thread not saved:", err instanceof Error ? err.message : err)
  }
}

/** This person's thread on this brand: the newest messages of the last 30 days, oldest first. */
export async function loadThread(userId: string, who: string, max = LOAD_MAX): Promise<StoredMessage[]> {
  const rows = await db.mockActivity.findMany({
    where: { userId, type: CHAT_THREAD, createdAt: { gte: new Date(Date.now() - THREAD_DAYS * DAY_MS) }, metadata: { path: ["who"], equals: who } },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: { metadata: true },
  }).catch(() => [])
  const out: StoredMessage[] = []
  for (const r of rows.reverse()) for (const m of ((r.metadata as { messages?: StoredMessage[] } | null)?.messages ?? [])) if (m && Array.isArray(m.blocks)) out.push({ ...m, blocks: storable(m.blocks) })
  return out.slice(-max)
}

export type Memory = { facts: BusinessFact[]; notes: ChatNote[] }
export function memoryOf(s: Pick<AgentSettings, "facts" | "chatMemory">): Memory {
  const facts = (Array.isArray(s.facts) ? s.facts : []).filter((f): f is BusinessFact => !!f && typeof f.id === "string" && typeof f.text === "string")
  const notes = (Array.isArray(s.chatMemory?.notes) ? s.chatMemory!.notes : []).filter((n): n is ChatNote => !!n && typeof n.id === "string" && typeof n.text === "string")
  return { facts, notes }
}

/** The compact "what I know from our chats" block for the system prompt. Pure. */
export function memoryText(m: Memory): string {
  const lines: string[] = []
  if (m.facts.length) lines.push("Facts the owner told me (true; correct me with remember + replaces):", ...m.facts.slice(-FACTS_MAX).map((f) => `- [${f.id}] ${f.text}`))
  if (m.notes.length) lines.push("Standing preferences the owner gave me (always follow):", ...m.notes.slice(-NOTES_MAX).map((n) => `- ${n.text}`))
  return lines.join("\n") || "Nothing saved yet."
}

const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const same = (a: string, b: string) => a.trim().toLowerCase().replace(/[.!\s]+$/, "") === b.trim().toLowerCase().replace(/[.!\s]+$/, "")

/** Pure: the settings patch for one confirmed memory. */
export function memoryPatch(s: AgentSettings, m: { kind: "fact" | "preference"; text: string; replaces?: string | null }, now = new Date()): { patch: Partial<AgentSettings>; replaced: boolean; duplicate: boolean } {
  const text = m.text.replace(/\s+/g, " ").trim().slice(0, 300)
  const at = now.toISOString()
  const cur = memoryOf(s)
  if (m.kind === "fact") {
    const duplicate = cur.facts.some((f) => same(f.text, text))
    const hit = m.replaces ? cur.facts.findIndex((f) => f.id === m.replaces) : -1
    const facts = hit >= 0 ? cur.facts.map((f, i) => (i === hit ? { ...f, text, at, source: "chat" as const } : f)) : duplicate ? cur.facts : [...cur.facts, { id: newId("f"), text, at, source: "chat" as const }]
    return { patch: { facts: facts.slice(-FACTS_MAX) }, replaced: hit >= 0, duplicate: duplicate && hit < 0 }
  }
  const duplicate = cur.notes.some((n) => same(n.text, text))
  const notes = duplicate ? cur.notes : [...cur.notes, { id: newId("n"), kind: "preference" as const, text, at }]
  // Writers follow the voice rules in every prompt (lib/voice.ts voiceText), so a standing
  // preference reaches posts, Google updates, emails and the week plan, not only the chat.
  const rules = s.voice?.rules ?? []
  const voice = duplicate || rules.some((r) => same(r, text)) ? s.voice : ({ ...(s.voice ?? {}), rules: [...rules, text].slice(-40) } as AgentSettings["voice"])
  return { patch: { chatMemory: { notes: notes.slice(-NOTES_MAX), at }, ...(voice ? { voice } : {}) }, replaced: false, duplicate }
}

export async function saveMemory(userId: string, m: { kind: "fact" | "preference"; text: string; replaces?: string | null }): Promise<{ replaced: boolean; duplicate: boolean }> {
  const s = await getAgentSettings(userId)
  const r = memoryPatch(s, m)
  await saveAgentSettings(userId, r.patch)
  return { replaced: r.replaced, duplicate: r.duplicate }
}

/** Forget one saved fact or preference (the owner asks, or taps Undo right after saving). */
export async function forgetMemory(userId: string, id: string): Promise<boolean> {
  const s = await getAgentSettings(userId)
  const cur = memoryOf(s)
  const note = cur.notes.find((n) => n.id === id)
  if (!cur.facts.some((f) => f.id === id) && !note) return false
  const rules = note ? (s.voice?.rules ?? []).filter((r) => !same(r, note.text)) : null
  await saveAgentSettings(userId, {
    facts: cur.facts.filter((f) => f.id !== id),
    chatMemory: { notes: cur.notes.filter((n) => n.id !== id), at: new Date().toISOString() },
    ...(rules && s.voice ? { voice: { ...s.voice, rules } } : {}),
  })
  return true
}
