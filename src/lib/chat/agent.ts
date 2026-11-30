// The chat's tool loop. PURE: the model call is passed in (`turn`; the real one is lib/chat/model.ts,
// tests pass a scripted one), tools run through lib/chat/exec.ts with injected deps.
//
// One owner message = at most MAX_TURNS model calls. Each call may ask for tools; their results go
// back as data and the loop goes on until the model answers in words. The owner sees, in order:
// the words as they stream, a short status line while a tool works, and the blocks each tool
// returns (draft cards, tiles, confirm chips).
import type Anthropic from "@anthropic-ai/sdk"
import type { Block } from "@/lib/agent/types"
import { runTool, type ChatCtx, type Deps } from "./exec"
import type { ToolDef } from "./tools"

export const MAX_TURNS = 8
/** Writers cost real money and time: this many new drafts per owner message, then the model is told to stop. */
export const MAX_WRITES = 3

export type ChatEvent =
  /** `n`: these words start a new paragraph (a new text block). */
  | { t: "text"; d: string; n?: boolean }
  | { t: "status"; s: string }
  | { t: "blocks"; b: Block[] }
  | { t: "done"; turns: number; tools: number }
  | { t: "error"; error: string; quota?: boolean }

export type SystemBlock = { type: "text"; text: string; cache_control?: { type: "ephemeral" } }
export type TurnInput = { system: SystemBlock[]; tools: ToolDef[]; messages: Anthropic.MessageParam[]; onText: (delta: string) => void }
export type TurnOutput = Pick<Anthropic.Message, "content" | "stop_reason">
export type Turn = (i: TurnInput) => Promise<TurnOutput>

export type ChatRun = {
  /** Everything I said, in order (for the saved thread and for reading aloud). */
  text: string
  /** The reply as the owner saw it: words and tool blocks in order. */
  blocks: Block[]
  turns: number
  calls: { name: string; ok: boolean }[]
  stopped: "end" | "max_turns" | "refusal" | "max_tokens"
}

const STATUS: Record<string, string> = {
  get_numbers: "Pulling your numbers",
  list_waiting: "Checking what’s waiting for you",
  write_draft: "Writing it",
  update_draft: "Rewriting it",
  schedule_item: "Checking the schedule",
  brand_rule: "Updating your rules",
}
const statusFor = (name: string, input: unknown) =>
  name === "write_draft" && (input as { kind?: string } | null)?.kind === "blog" ? "Writing your post. This takes about a minute" : STATUS[name] ?? null

/** Tool results are data for the model: JSON, never bare prose that could read as an instruction. */
const asResult = (r: unknown) => JSON.stringify(r).slice(0, 12_000)

export async function runChat(o: {
  ctx: ChatCtx
  deps: Deps
  turn: Turn
  system: SystemBlock[]
  tools: ToolDef[]
  history: { role: "user" | "assistant"; text: string }[]
  message: string
  emit: (e: ChatEvent) => void
  maxTurns?: number
}): Promise<ChatRun> {
  const max = Math.max(1, Math.min(o.maxTurns ?? MAX_TURNS, MAX_TURNS))
  const messages: Anthropic.MessageParam[] = o.history.filter((h) => h.text.trim()).map((h) => ({ role: h.role, content: h.text }))
  // The API needs the conversation to start with the owner.
  while (messages.length && messages[0].role !== "user") messages.shift()
  messages.push({ role: "user", content: o.message })

  const blocks: Block[] = []
  const calls: ChatRun["calls"] = []
  let said = ""
  let writes = 0
  let turns = 0
  let stopped: ChatRun["stopped"] = "end"
  // Words and cards stay in the order they happened: text streams into the open text block.
  let open = false
  // After a tool, my next words start a new text block (a new paragraph on screen).
  let gap = false
  const onText = (d: string) => {
    if (!d) return
    const last = blocks[blocks.length - 1]
    const joins = open && !gap && last?.kind === "text"
    gap = false
    if (joins) last.text += d
    else { blocks.push({ kind: "text", text: d }); open = true }
    said += `${joins || !said ? "" : "\n\n"}${d}`
    o.emit(joins ? { t: "text", d } : { t: "text", d, n: true })
  }
  const addBlocks = (b: Block[]) => {
    if (!b.length) return
    blocks.push(...b)
    open = false
    o.emit({ t: "blocks", b })
  }
  const say = (s: string) => { gap = true; onText(s) }

  while (turns < max) {
    turns++
    const before = said.length
    const msg = await o.turn({ system: o.system, tools: o.tools, messages, onText })
    if (msg.stop_reason === "refusal") { stopped = "refusal"; if (said.length === before) say("I can’t help with that one. Is there something else for your marketing I can do?"); break }
    if (msg.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: msg.content as Anthropic.ContentBlockParam[] }); continue }
    const uses = msg.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
    if (!uses.length) { stopped = msg.stop_reason === "max_tokens" ? "max_tokens" : "end"; break }
    // A tool input cut off at the token limit can still parse: never run it.
    if (msg.stop_reason === "max_tokens") { stopped = "max_tokens"; say("That got too long for me. Ask me for one thing at a time and I’ll do it."); break }

    messages.push({ role: "assistant", content: msg.content as Anthropic.ContentBlockParam[] })
    const results: Anthropic.ToolResultBlockParam[] = []
    for (const u of uses) {
      const status = statusFor(u.name, u.input)
      if (status) o.emit({ t: "status", s: status })
      let out
      if (u.name === "write_draft" && ++writes > MAX_WRITES) out = { ok: false, result: { error: `That is enough new drafts for one message (${MAX_WRITES}). Tell the owner which ones are done and offer the rest next.` }, blocks: [] as Block[] }
      else out = await runTool(o.ctx, o.deps, u.name, u.input)
      calls.push({ name: u.name, ok: out.ok })
      addBlocks(out.blocks)
      results.push({ type: "tool_result", tool_use_id: u.id, content: asResult(out.result), ...(out.ok ? {} : { is_error: true }) })
    }
    // Every tool result of the turn goes back in ONE user message.
    messages.push({ role: "user", content: results })
    gap = true
    if (turns >= max) { stopped = "max_turns"; say("That’s as far as I got in one go. Tell me what to do next and I’ll carry on."); break }
  }
  if (!said.trim() && !blocks.length) say("I’m not sure what you’d like me to do with that. Tell me a bit more?")
  o.emit({ t: "done", turns, tools: calls.length })
  return { text: said.trim(), blocks, turns, calls, stopped }
}
