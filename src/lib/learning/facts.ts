// The business facts memory (agent settings `facts`): what the owner told me, what their profile
// says and what their own website says, owner first. Every writer reads it (lib/content.ts
// factsOf + lib/voice.ts voiceFor), so a gap the owner filled once never comes back as a
// [placeholder]. Pure rules: lib/learning/facts-rules.ts.
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { readSiteFacts, siteFactsText } from "@/lib/site-facts"
import { listTestimonials } from "@/lib/reputation/testimonials"
import { testimonialsBlock } from "@/lib/reputation/testimonials-rules"
import { EMPTY_STORE, FACT_KINDS, bracketFills, factsBlock, factsNumbersText, kindOf, upsertFact, verifiedSiteFacts, type Fact, type FactInput, type FactKind, type FactStore } from "./facts-rules"

const anthropic = claudeFor("facts")

// Two places hold facts and they read as ONE list: my store (settings `known`: learned from bracket
// fills, corrections, Settings, the profile and the website) and the chat's confirmed "Remember
// this?" facts (settings `facts`, lib/chat/memory.ts, free text). Chat facts join the list as the
// owner's (ids "chat:<id>"); they are never copied into `known`, so the chat stays their one writer.
export const CHAT_ID = "chat:"
type ChatFact = { id?: unknown; text?: unknown; at?: unknown }
export function chatFactsOf(list: unknown): Fact[] {
  return (Array.isArray(list) ? (list as ChatFact[]) : []).flatMap((f) => {
    if (!f || typeof f.id !== "string" || typeof f.text !== "string" || !f.text.trim()) return []
    const text = f.text.replace(/\s+/g, " ").trim().slice(0, 300)
    const words = text.split(" ")
    return [{ id: `${CHAT_ID}${f.id}`, kind: kindOf(text), label: words.length > 6 ? `${words.slice(0, 6).join(" ")}…` : "You told me", value: text, source: "owner" as const, from: "our chat", at: typeof f.at === "string" ? f.at : new Date(0).toISOString() }]
  })
}

export async function getFactStore(userId: string): Promise<FactStore> {
  const s = await getAgentSettings(userId)
  const f = s.known
  const base = f ? { ...EMPTY_STORE, ...f, facts: f.facts ?? [], dates: f.dates ?? [] } : EMPTY_STORE
  const chat = chatFactsOf(s.facts)
  return chat.length ? { ...base, facts: [...base.facts, ...chat] } : base
}

// factsOf() is synchronous and runs inside every writer, so the prompt text is kept per brand in
// memory: primed by voiceFor() / the guardrail wrapper before a writer runs, dropped on every save.
const cache = new Map<string, { at: number; block: string; numbers: string }>()
const TTL = 5 * 60_000

export async function saveFactStore(userId: string, store: FactStore): Promise<void> {
  // Chat facts live in their own settings key (see getFactStore): never written into `known`.
  await saveAgentSettings(userId, { known: { ...store, facts: store.facts.filter((f) => !f.id.startsWith(CHAT_ID)) } })
  cache.set(userId, { at: Date.now(), block: factsBlock(store), numbers: factsNumbersText(store) })
}

/** Load the brand's facts into memory for the writers that run next. Never throws. */
export async function primeFacts(userId: string | null | undefined): Promise<string> {
  if (!userId) return ""
  const hit = cache.get(userId)
  if (hit && Date.now() - hit.at < TTL) return hit.block
  try {
    const store = await getFactStore(userId)
    // Customer quotes saved with the customer's OK are the only customer words a writer may quote.
    const quotes = testimonialsBlock(await listTestimonials(userId, 40).catch(() => []))
    const base = factsBlock(store)
    const block = base ? `${base}\n\n${quotes}` : quotes
    if (cache.size > 2000) cache.clear()
    cache.set(userId, { at: Date.now(), block, numbers: factsNumbersText(store) })
    return block
  } catch {
    return ""
  }
}
/** The prompt block if it is in memory (see primeFacts); a miss starts a load for the next call. */
export function factsCached(userId: string | null | undefined): string {
  if (!userId) return ""
  const hit = cache.get(userId)
  if (hit && Date.now() - hit.at < TTL) return hit.block
  void primeFacts(userId)
  return hit?.block ?? ""
}
/** The facts as plain text, for a number check's allowed sources. */
export async function factsNumbersFor(userId: string | null | undefined): Promise<string> {
  if (!userId) return ""
  await primeFacts(userId)
  return cache.get(userId)?.numbers ?? ""
}

/** Save facts (one settings write). Returns the ones that are new or changed. */
export async function learnFacts(userId: string, inputs: FactInput[]): Promise<Fact[]> {
  if (!inputs.length) return []
  let store = await getFactStore(userId)
  const learned: Fact[] = []
  for (const i of inputs) {
    const r = upsertFact(store, i)
    store = r.store
    if (r.fact && r.result !== "kept") learned.push(r.fact)
  }
  if (learned.length) await saveFactStore(userId, store)
  return learned
}

/**
 * The owner changed a draft: every [placeholder] they replaced becomes a fact of theirs, with the
 * placeholder it answered. `from` says where ("a blog draft"). Never throws (it runs beside saves).
 */
export async function learnFromFills(userId: string, before: string, after: string, from: string): Promise<Fact[]> {
  try {
    const fills = bracketFills(before, after)
    if (!fills.length) return []
    return await learnFacts(userId, fills.map((f) => ({ kind: f.kind, label: f.label, value: f.value, source: "owner" as const, answered: `[${f.placeholder}]`, from, untold: true })))
  } catch (err) {
    console.error("[facts] learn failed", err instanceof Error ? err.message : err)
    return []
  }
}

/** Facts learned in the background that the owner hasn't been told about yet ("Saved for next time"); marks them told. */
export async function takeUntold(userId: string): Promise<Fact[]> {
  const store = await getFactStore(userId)
  const fresh = store.facts.filter((f) => f.untold)
  if (!fresh.length) return []
  await saveFactStore(userId, { ...store, facts: store.facts.map((f) => { if (!f.untold) return f; const { untold: _u, ...rest } = f; void _u; return rest }) })
  // Only recent ones are worth a toast.
  return fresh.filter((f) => Date.now() - Date.parse(f.at) < 15 * 60_000)
}

// ── Seeding from the profile, the locations and the owner's own website ───────────────────────

const Extract = z.object({
  facts: z.array(z.object({
    kind: z.enum(FACT_KINDS.map((k) => k.kind) as [FactKind, ...FactKind[]]),
    label: z.string().describe("What the fact is, 2 to 6 words, e.g. 'Opening hours', 'Price of a furnace tune-up', 'Owner'"),
    value: z.string().describe("The fact, copied from the page, under 200 characters"),
    quote: z.string().describe("The exact words from the page that state it, copied character for character, under 240 characters"),
  })),
})

type SeedUser = { id: string; websiteUrl: string | null; businessName: string | null }

/**
 * Read what's already known: the profile's locations (hours, phone, address) and the website
 * (homepage, pricing, About; one Haiku call, every fact must quote the page word for word).
 * Owner facts are never overwritten. At most once per 25 days unless forced.
 */
export async function seedFacts(user: SeedUser, opts: { force?: boolean } = {}): Promise<{ added: number; skipped?: "fresh" }> {
  const s = await getAgentSettings(user.id)
  const store0 = s.known ? { ...EMPTY_STORE, ...s.known } : EMPTY_STORE
  if (!opts.force && store0.seededAt && Date.now() - Date.parse(store0.seededAt) < 25 * 86_400_000) return { added: 0, skipped: "fresh" }
  const inputs: FactInput[] = []
  const locs = s.locations ?? []
  for (const l of locs) {
    const where = locs.length > 1 || l.name ? ` (${l.name || l.city})` : ""
    if (l.hours?.trim()) inputs.push({ kind: locs.length > 1 ? "other" : "hours", label: `Opening hours${where}`, value: l.hours, source: "profile", from: "your locations" })
    if (l.phone?.trim()) inputs.push({ kind: locs.length > 1 ? "other" : "phone", label: `Phone${where}`, value: l.phone, source: "profile", from: "your locations" })
    const addr = [l.street, l.city, l.state, l.zip].filter(Boolean).join(", ")
    if (l.street?.trim()) inputs.push({ kind: "other", label: `Address${where}`, value: addr, source: "profile", from: "your locations" })
  }
  if (user.websiteUrl?.trim()) {
    try {
      const site = await readSiteFacts(user.websiteUrl)
      const text = siteFactsText(site)
      if (text.length > 200) {
        const msg = await anthropic.messages.parse({
          model: "claude-haiku-4-5",
          max_tokens: 2500,
          output_config: { format: zodOutputFormat(Extract) },
          messages: [{
            role: "user",
            content: `These are the words on ${user.businessName ?? "a business"}'s own website. List the concrete facts a writer would otherwise have to ask the owner for: opening hours, prices (say what each price is for), the year they started or years in business, the services they offer (one fact, a short list), the area they serve, phone number, booking link, named team members and their roles, guarantees or policies, awards, licences and certifications.
Rules: only facts stated on the page. Copy each value from the page; never round, guess or combine. "quote" must be the exact words from the page that state it. Skip marketing claims ("best", "trusted", "top rated"), testimonials and anything about other companies. At most 20 facts. If nothing concrete is there, return an empty list.

PAGE TEXT
${text.slice(0, 9000)}`,
          }],
        })
        const found = msg.stop_reason === "refusal" ? [] : msg.parsed_output?.facts ?? []
        for (const f of verifiedSiteFacts(found, text).slice(0, 20)) inputs.push({ ...f, source: "site", from: "your website" })
      }
    } catch (err) {
      console.error("[facts] site read failed", err instanceof Error ? err.message : err)
    }
  }
  // Re-read the store: the owner may have saved something while the site was being read.
  let store = await getFactStore(user.id)
  let added = 0
  for (const i of inputs) {
    const r = upsertFact(store, i)
    store = r.store
    if (r.result !== "kept") added++
  }
  await saveFactStore(user.id, { ...store, seededAt: new Date().toISOString() })
  return { added }
}

/** Seed in the background the first time anything asks for the facts (Settings, the weekly learn run). */
const seeding = new Set<string>()
export function seedSoon(user: SeedUser): void {
  if (seeding.has(user.id)) return
  seeding.add(user.id)
  void seedFacts(user).catch(() => null).finally(() => seeding.delete(user.id))
}
export const isSeeding = (userId: string) => seeding.has(userId)

/** The brand row a seed needs. */
export const seedUser = (userId: string) => db.user.findUnique({ where: { id: userId }, select: { id: true, websiteUrl: true, businessName: true } })

/** Edit or delete a fact the owner confirmed in the chat (settings `facts`), from Settings. Returns false when it is gone. */
export async function changeChatFact(userId: string, id: string, value: string | null): Promise<boolean> {
  const s = await getAgentSettings(userId)
  const list = Array.isArray(s.facts) ? s.facts : []
  const raw = id.slice(CHAT_ID.length)
  if (!list.some((f) => f.id === raw)) return false
  const text = value?.replace(/\s+/g, " ").trim().slice(0, 300)
  await saveAgentSettings(userId, { facts: text ? list.map((f) => (f.id === raw ? { ...f, text, at: new Date().toISOString() } : f)) : list.filter((f) => f.id !== raw) })
  cache.delete(userId)
  return true
}
