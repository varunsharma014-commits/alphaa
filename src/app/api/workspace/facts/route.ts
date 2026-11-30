export const dynamic = "force-dynamic"
export const maxDuration = 60

// "What I know about your business" (lib/learning/facts.ts): the facts every writer reads.
// GET = the store (a first visit starts reading the profile + website in the background);
// GET ?fresh=1 = facts learned in the background that the owner hasn't been told about yet
// (the "Saved for next time" toast). POST = add | edit | delete | date_add | date_delete | reread.
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { requireCan } from "@/lib/team/actor"
import { CHAT_ID, changeChatFact, getFactStore, isSeeding, saveFactStore, seedFacts, seedSoon, takeUntold } from "@/lib/learning/facts"
import { FACT_KINDS, addDate, editFact, removeDate, removeFact, upsertFact, validDate, type FactKind } from "@/lib/learning/facts-rules"

const kinds = FACT_KINDS.map((k) => k.kind) as [FactKind, ...FactKind[]]

export async function GET(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (new URL(req.url).searchParams.get("fresh")) {
    const fresh = await takeUntold(user.id).catch(() => [])
    return NextResponse.json({ learned: fresh.map((f) => ({ id: f.id, label: f.label, value: f.value })) })
  }
  const store = await getFactStore(user.id)
  if (!store.seededAt) seedSoon(user)
  return NextResponse.json({ facts: store.facts, dates: store.dates, reading: isSeeding(user.id), seededAt: store.seededAt ?? null })
}

const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("add"), kind: z.enum(kinds), label: z.string().trim().min(2).max(90), value: z.string().trim().min(1).max(300), answered: z.string().max(200).optional() }),
  z.object({ op: z.literal("edit"), id: z.string().min(2).max(40), label: z.string().trim().min(2).max(90).optional(), value: z.string().trim().min(1).max(300).optional() }),
  z.object({ op: z.literal("delete"), id: z.string().min(2).max(40) }),
  z.object({ op: z.literal("date_add"), label: z.string().trim().min(2).max(80), month: z.number().int().min(1).max(12), day: z.number().int().min(1).max(31), year: z.number().int().min(2024).max(2100).optional() }),
  z.object({ op: z.literal("date_delete"), id: z.string().min(2).max(40) }),
  z.object({ op: z.literal("reread") }),
])

export async function POST(req: Request) {
  { const denied = await requireCan("settings"); if (denied) return denied }
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "Add what it is and the fact itself." }, { status: 400 }) }
  // A fact confirmed in the chat lives in the chat's memory: change it there.
  if ((input.op === "edit" || input.op === "delete") && input.id.startsWith(CHAT_ID)) {
    if (input.op === "edit" && !input.value) return apiError("bad_request")
    const done = await changeChatFact(user.id, input.id, input.op === "edit" ? input.value ?? null : null)
    if (!done) return apiError("not_found")
    const now = await getFactStore(user.id)
    return NextResponse.json({ facts: now.facts, dates: now.dates, said: input.op === "edit" ? "Saved for next time." : "Deleted. I won’t use it again." })
  }
  let store = await getFactStore(user.id)
  let said = "Saved for next time."
  if (input.op === "add") {
    const r = upsertFact(store, { kind: input.kind, label: input.label, value: input.value, source: "owner", from: "Settings", ...(input.answered ? { answered: input.answered } : {}) })
    if (!r.fact) return NextResponse.json({ error: "I couldn’t save that. Check it isn’t empty or still in [brackets]." }, { status: 400 })
    store = r.store
  } else if (input.op === "edit") {
    const id = input.id
    if (!store.facts.some((f) => f.id === id)) return NextResponse.json({ error: "That fact isn’t here any more." }, { status: 404 })
    store = editFact(store, id, { label: input.label, value: input.value })
  } else if (input.op === "delete") {
    store = removeFact(store, input.id)
    said = "Deleted. I won’t use it again."
  } else if (input.op === "date_add") {
    if (!validDate(input.month, input.day, input.year)) return NextResponse.json({ error: "That date doesn’t exist. Check the day." }, { status: 400 })
    const next = addDate(store, input)
    if (next === store) return NextResponse.json({ error: "I couldn’t save that date." }, { status: 400 })
    store = next
    said = "Saved. I’ll plan around it two to three weeks ahead."
  } else if (input.op === "date_delete") {
    store = removeDate(store, input.id)
    said = "Deleted."
  } else {
    const r = await seedFacts(user, { force: true })
    store = await getFactStore(user.id)
    return NextResponse.json({ facts: store.facts, dates: store.dates, said: r.added ? `I read your website again and found ${r.added} ${r.added === 1 ? "fact" : "facts"}.` : "I read your website again. Nothing new." })
  }
  await saveFactStore(user.id, store)
  return NextResponse.json({ facts: store.facts, dates: store.dates, said })
}
