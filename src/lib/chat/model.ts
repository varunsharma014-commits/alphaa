// The real model call for the chat loop (lib/chat/agent.ts Turn): Claude Sonnet 5.5, adaptive
// thinking, streamed. Usage is metered like every other call (lib/usage.ts): the brand's AI
// ceiling is checked before the call leaves, and the streamed call's tokens are recorded when it
// ends (the meter only records non-streaming answers by itself).
import Anthropic from "@anthropic-ai/sdk"
import { claudeFor } from "@/lib/claude"
import { aiBlocked, meterStreamed } from "@/lib/usage"
import type { Turn } from "./agent"

const anthropic = claudeFor("chat")

export const CHAT_MODEL = "claude-sonnet-5-5"
const MAX_TOKENS = 6000

export const sonnetTurn: Turn = async ({ system, tools, messages, onText }) => {
  // Tool inputs stream as they are written (eager_input_streaming), so an input the SDK cannot
  // parse, or a dropped connection, rejects the turn: re-issue it once. API errors are rethrown.
  for (let attempt = 0; ; attempt++) {
    const over = aiBlocked()
    if (over) throw over
    let wrote = false
    const stream = anthropic.messages.stream({
      model: CHAT_MODEL,
      max_tokens: MAX_TOKENS,
      thinking: { type: "adaptive" },
      output_config: { effort: "low" },
      // The rules + this brand's facts are cached by their own breakpoints; this one caches the
      // growing conversation (and, inside one run, the tool calls so far).
      cache_control: { type: "ephemeral" },
      system,
      tools: tools.map((t) => ({ ...t, eager_input_streaming: true })) as Anthropic.Tool[],
      messages,
    })
    stream.on("text", (d) => { wrote = true; onText(d) })
    try {
      const msg = await stream.finalMessage()
      meterStreamed(CHAT_MODEL, msg.usage, "chat")
      return msg
    } catch (err) {
      // Words already on the owner's screen can't be taken back: don't write them twice.
      if (err instanceof Anthropic.APIError || wrote || attempt >= 1) throw err
    }
  }
}
