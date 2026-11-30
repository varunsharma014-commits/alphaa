// "Learn from edits", weekly per brand: compare what I wrote with what the owner published or
// approved (the edit records in lib/learning/store.ts) plus the reasons they gave for rejecting
// drafts, and distil up to 5 concrete style rules. Rules the numbers alone show are written in
// code (signalRules); ONE Sonnet structured call may add nuance ("you never say 'affordable'").
// Every rule, from either side, must pass the gate: 2+ real edits or feedback items behind it.
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { claudeFor } from "@/lib/claude"
import { getAgentSettings } from "@/lib/agent/settings"
import { MAX_RULES, evidenceText, gateRules, signalRules, type LearnedRule } from "./rules"
import { getLog, markRulesAt, saveLearnedRules } from "./store"

const anthropic = claudeFor("learn-edits")
const MODEL = "claude-sonnet-5-5"

const Schema = z.object({
  rules: z.array(z.object({
    rule: z.string().describe("One instruction for a writer, imperative, under 120 characters, e.g. \"Don't call the service 'affordable'.\""),
    noticed: z.string().describe("What you saw, said to the owner starting with 'You', under 140 characters, e.g. \"You replaced 'affordable' with 'fair' in 2 drafts.\""),
    evidence: z.array(z.string()).describe("The ids (EDIT … / FEEDBACK fb:…) that show it. At least 2 different ones."),
  })),
})

export type DistillResult = { added: LearnedRule[]; rules: LearnedRule[]; skipped?: "no_voice" | "fresh" | "too_few" }

/**
 * Run the weekly distillation for one brand. Skips (no AI call) when there is no voice to hang
 * rules on, when it ran in the last 6 days, or when fewer than 2 edits/rejections exist.
 */
export async function distillRules(userId: string, opts: { force?: boolean; noAi?: boolean } = {}): Promise<DistillResult> {
  const [s, log] = await Promise.all([getAgentSettings(userId), getLog(userId)])
  const existing = s.voice?.learned ?? []
  if (!s.voice) return { added: [], rules: existing, skipped: "no_voice" }
  if (!opts.force && log.rulesAt && Date.now() - Date.parse(log.rulesAt) < 6 * 86_400_000) return { added: [], rules: existing, skipped: "fresh" }
  const since = Date.now() - 120 * 86_400_000
  const edits = log.edits.filter((e) => Date.parse(e.at) >= since)
  const feedback = log.feedback.filter((f) => Date.parse(f.at) >= since)
  const styleFeedback = feedback.filter((f) => f.verdict !== "up" && f.reason && f.reason !== "wrong_fact" && f.reason !== "not_relevant" && f.reason !== "bad_timing")
  if (edits.length + styleFeedback.length < 2) { await markRulesAt(userId); return { added: [], rules: existing, skipped: "too_few" } }

  const proposals = signalRules(edits, feedback)
  const inUse = existing.filter((r) => r.status !== "off").length
  if (!opts.noAi && edits.length >= 2 && inUse < MAX_RULES) {
    try {
      const msg = await anthropic.messages.parse({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "low", format: zodOutputFormat(Schema) },
        messages: [{
          role: "user",
          content: `A business owner edits the drafts their marketing assistant writes. Below is what the assistant wrote and what the owner changed it to, plus drafts the owner rejected and why. Find the owner's STYLE preferences: patterns that show up in TWO OR MORE different edits or rejections.

Rules for you:
- Only patterns backed by at least 2 different ids. One edit is not a pattern. If nothing repeats, return an empty list.
- Style only: wording, tone, length, structure, punctuation, words they add or remove, things they never say. NOT facts (a price, a name, hours, an address) and NOT the topic.
- Each rule is one concrete instruction a writer can follow, e.g. "Don't use the word 'affordable'.", "Start with the customer's problem, not the business name.", "End with the phone number, not a question."
- No vague rules ("be more engaging", "improve the tone"). No numbers in a rule.
- At most ${MAX_RULES} rules. Plain words, no dashes.
${existing.length ? `- Already known (don't repeat these, in any wording): ${existing.map((r) => `"${r.rule}"`).join("; ")}\n` : ""}
${evidenceText(edits.slice(-24), styleFeedback.slice(-20))}`,
        }],
      })
      const out = msg.stop_reason === "refusal" ? null : msg.parsed_output
      for (const r of out?.rules ?? []) proposals.push({ rule: r.rule, noticed: r.noticed, evidence: r.evidence.map((e) => e.replace(/^(EDIT|FEEDBACK)\s+/i, "").trim()), by: "model" })
    } catch (err) {
      console.error("[learning] distill failed", err instanceof Error ? err.message : err)
    }
  }
  const { rules, added } = gateRules(existing, proposals, { edits, feedback })
  if (added.length || rules.some((r, i) => r !== existing[i])) await saveLearnedRules(userId, rules)
  await markRulesAt(userId)
  return { added, rules }
}
