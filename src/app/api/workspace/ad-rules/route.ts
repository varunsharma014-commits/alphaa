export const dynamic = "force-dynamic"
export const maxDuration = 120

import { friendlyError } from "@/lib/errors"
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasGrowth } from "@/lib/billing"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { describeRule, MAX_RULES, PRESETS, validateRule, type AdRule } from "@/lib/ad-rules/engine"
import { rulesView, runAdRules, undoRuleChange } from "@/lib/ad-rules/run"
import { breakEvenRoas, leadEventValue } from "@/lib/ad-strategy/economics"
import { quotaBody, isQuotaError } from "@/lib/quotas"
import { requireCan } from "@/lib/team/actor"

// The owner's ad rules (Ads → Your rules): list + presets (GET), save / delete / switch on-off,
// "Check now" (a dry run: decides, changes nothing) and Undo of a change a rule made.
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("save"), rule: z.record(z.string(), z.unknown()) }),
  z.object({ op: z.literal("delete"), id: z.string().min(4).max(40) }),
  z.object({ op: z.literal("toggle"), id: z.string().min(4).max(40), on: z.boolean() }),
  z.object({ op: z.literal("check") }),
  // Owner-set economics (empty field = clear it). Margin gives break-even ROAS; nothing is estimated.
  z.object({ op: z.literal("economics"), marginPct: z.number().min(1).max(100).nullable().optional(), closeRatePct: z.number().min(0.1).max(100).nullable().optional(), customerValue: z.number().min(1).max(10_000_000).nullable().optional() }),
  z.object({ op: z.literal("undo"), key: z.string().min(4).max(40) }),
])

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasGrowth(user)) return NextResponse.json({ error: "Ad rules come with the Growth plan." }, { status: 403 })
  return NextResponse.json({ ...(await rulesView(user)), presets: PRESETS })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasGrowth(user)) return NextResponse.json({ error: "Ad rules come with the Growth plan." }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  { const denied = await requireCan(input.op === "check" ? "create" : "ads"); if (denied) return denied } // teams (lib/team)
  const s = await getAgentSettings(user.id)
  const rules: AdRule[] = s.adRules ?? []
  const view = async (said: string, extra: Record<string, unknown> = {}) => NextResponse.json({ said, ...(await rulesView(user)), presets: PRESETS, ...extra })

  try {
    switch (input.op) {
      case "save": {
        const v = validateRule(input.rule as Partial<AdRule>)
        if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 })
        const i = rules.findIndex((r) => r.id === v.rule.id)
        if (i < 0 && rules.length >= MAX_RULES) return NextResponse.json({ error: `That’s ${MAX_RULES} rules already. Delete one first.` }, { status: 400 })
        const next = i >= 0 ? rules.map((r, j) => (j === i ? { ...v.rule, createdAt: r.createdAt } : r)) : [...rules, v.rule]
        await saveAgentSettings(user.id, { adRules: next })
        return view(`Saved. ${describeRule(v.rule)} I check it once a day.`)
      }
      case "delete": {
        await saveAgentSettings(user.id, { adRules: rules.filter((r) => r.id !== input.id) })
        return view("Deleted. I won’t use that rule any more.")
      }
      case "toggle": {
        await saveAgentSettings(user.id, { adRules: rules.map((r) => (r.id === input.id ? { ...r, on: input.on } : r)) })
        return view(input.on ? "On. I check it once a day." : "Off. I won’t act on it.")
      }
      case "check": {
        const r = await runAdRules(user, { dryRun: true })
        return view(r.ran ? (r.actions.length ? `If I checked now, ${r.actions.length} ${r.actions.length === 1 ? "rule would act" : "rules would act"}. Nothing changed.` : "If I checked now, no rule would act. Nothing changed.") : r.reason ?? "Nothing to check.", { preview: r.actions.map((a) => ({ ruleId: a.ruleId, kind: a.kind, why: a.why })), waiting: r.checks.filter((c) => c.result === "not_enough_data").length, errors: r.errors })
      }
      case "economics": {
        const next: { marginPct?: number; closeRatePct?: number; customerValue?: number } = { ...(s.economics ?? {}) }
        for (const k of ["marginPct", "closeRatePct", "customerValue"] as const) { const v = input[k]; if (v === null) delete next[k]; else if (v !== undefined) next[k] = v }
        const patch: Parameters<typeof saveAgentSettings>[1] = { economics: next }
        // A lead is worth customer value x close rate: only when the owner gave both. Sent as `value` on lead events.
        const lv = leadEventValue({ customerValue: next.customerValue ?? null, closeRatePct: next.closeRatePct ?? null })
        if (lv) patch.leadValue = { amount: lv, currency: s.leadValue?.currency ?? (await rulesView(user)).currency }
        await saveAgentSettings(user.id, patch)
        const be = breakEvenRoas(next.marginPct ?? null)
        return view(be ? `Saved. You need ${be}x back on ad spend to break even.` : "Saved.", { economics: next })
      }
      case "undo": {
        const r = await undoRuleChange(user, input.key)
        if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status ?? 409 })
        return view(r.said)
      }
    }
  } catch (err) {
    if (isQuotaError(err)) { const [b, o] = quotaBody(err); return NextResponse.json(b, o) }
    console.error("[ad-rules]", input.op, err instanceof Error ? err.message : err)
    return NextResponse.json({ error: friendlyError(err, "That didn’t work. Nothing changed. Try again in a minute.") }, { status: 502 })
  }
}
