export const dynamic = "force-dynamic"

// Feedback on a draft (lib/learning/store.ts): thumbs up / down, or the reason for a delete.
// One record per item. "Wrong fact" can carry the right one, which is saved to the facts so it
// never comes back wrong. Three rejections in a row write a flag for the founder health digest.
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { recordFeedback } from "@/lib/learning/store"
import { learnFacts } from "@/lib/learning/facts"
import { kindOf } from "@/lib/learning/facts-rules"

const body = z.object({
  kind: z.enum(["blog", "social", "gbp", "review", "email"]),
  itemId: z.string().min(2).max(60),
  verdict: z.enum(["up", "down", "deleted"]),
  reason: z.enum(["too_long", "wrong_tone", "wrong_fact", "not_relevant", "bad_timing", "other"]).optional(),
  note: z.string().max(300).optional(),
  topic: z.string().max(200).optional(),
  /** "Wrong fact": what it is and the right value. */
  fact: z.object({ label: z.string().trim().min(2).max(90), value: z.string().trim().min(1).max(300) }).optional(),
})

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return apiError("bad_request") }
  await recordFeedback(user.id, input)
  let learned: { label: string; value: string }[] = []
  if (input.fact) {
    const saved = await learnFacts(user.id, [{ kind: kindOf(input.fact.label), label: input.fact.label, value: input.fact.value, source: "owner", from: "a correction you made", answered: input.topic ? `Wrong fact in “${input.topic.slice(0, 120)}”` : "A wrong fact in a draft" }]).catch(() => [])
    learned = saved.map((f) => ({ label: f.label, value: f.value }))
  }
  return NextResponse.json({ ok: true, learned })
}
