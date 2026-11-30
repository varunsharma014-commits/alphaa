// The agent UI speaks in messages made of typed blocks. Both the public
// /start conversation and the signed-in dashboard feed render this same
// shape, so the two surfaces look and behave identically by construction.

export type EngineKey = "chatgpt" | "claude" | "gemini" | "perplexity"

export const ENGINE_LABEL: Record<EngineKey, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  perplexity: "Perplexity",
}

export type VerdictState = "found" | "partial" | "missing" | "unknown"

export type ChipAction =
  | { type: "link"; href: string }
  | { type: "thread"; topic: string } // pull a topic's thread into the conversation
  | { type: "say"; text: string } // canned agent reply, no network
  | { type: "ask"; text: string } // send to the chat endpoint as the user
  | { type: "live"; question: string } // ask the four AIs right now
  | { type: "review-draft"; reviewId: string }
  | { type: "review-post"; reviewId: string; text: string; docId?: string }
  | { type: "post-publish"; postId: string }
  | { type: "post-delete"; postId: string }
  | { type: "dismiss" }
  | { type: "copy"; text: string; done?: string } // copy to clipboard, confirm in-thread
  | { type: "draft"; topic: string; competitor?: string; mode?: "faq" | "post" | "meta" | "location" | "gbp" | "social"; url?: string; locationId?: string } // agent writes something: FAQ, blog post, page title, location page
  | { type: "run"; task: Task } // agent runs a job right now
  | { type: "wp-connect"; direct?: boolean } // connect a website; direct = skip the platform choice and go to WordPress
  | { type: "wp-push"; op: SiteOp; title?: string; text?: string; docId?: string; url?: string; locationId?: string; draftId?: string } // publish an approved change to the connected site
  | { type: "wp-undo"; changeId: string }
  | { type: "handoff"; what: SiteOp; title?: string; text?: string; docId?: string; url?: string; locationId?: string; draftId?: string } // email it to the owner's web person
  | { type: "setting"; key: "bingPlacesDone" | "appleConnectDone" | "autoPublishPosts"; value: boolean; done: string }
  | { type: "connect"; platform: "wordpress" | "webflow" | "shopify" | "wix" } // start connecting that kind of site
  | { type: "review-ask" } // open the "ask a customer for a review" form
  | { type: "profile-add" } // form: a profile URL the owner has
  | { type: "location-add" } // form: another location
  | { type: "bing-connect" } // form: Bing Webmaster API key
  | { type: "questions-edit" } // form: the tracked customer questions
  | { type: "questions-run" } // ask all tracked questions now
  | { type: "tracking-setup"; ga4?: string; pixel?: string } // form: GA4 Measurement ID + Meta Pixel ID (Growth)
  | { type: "tracking-off" } // remove the tracking the agent set up
  | { type: "chat-confirm"; token: string } // the chat's "Post it now?" / "Remember this?": the signed action runs only on this tap (lib/chat/confirm.ts)
  | { type: "growth-waitlist" } // /start: the Growth early access form, in the conversation
  // Generic owner choice: POST body to /api/agent/<endpoint>, which answers with the thread's
  // updated messages (they replace the old ones with the same id). `form` asks for values first.
  | { type: "agent-op"; endpoint: AgentOpEndpoint; body: Record<string, string | number | boolean>; form?: { text: string; fields: FormField[]; cta: string; fine?: string } }

export type AgentOpEndpoint = "voice" | "autopilot" | "social" | "niche" | "canva" | "tracking" | "setup" | "ads" | "library" | "metaads" | "city" | "email" | "adplan" | "repurpose"
export type SiteOp = "page" | "schema" | "llms" | "robots" | "post" | "meta" | "sitemap" | "headers"
export type Task = "site-check" | "schema" | "security" | "profiles" | "listings" | "bing" | "tracking" | "voice" | "insights"

export type FormField = {
  name: string
  label: string
  type: "text" | "email" | "tel" | "url" | "checkbox" | "textarea" | "file"
  placeholder?: string
  value?: string
  required?: boolean
  /** "file": the files are POSTed (multipart "file") to `upload` first; the value sent on is the returned ids, comma-joined. */
  accept?: string
  multiple?: boolean
  upload?: string
}

export type Chip = { label: string; action: ChipAction; primary?: boolean }

export type Block =
  | { kind: "text"; text: string; big?: boolean }
  | { kind: "steps"; items: string[]; done?: number; ticker?: string[][] } // done = how many are finished; the next one spins. ticker[i] = live status lines cycled under step i while it runs
  | { kind: "verdicts"; items: { engine: EngineKey; state: VerdictState; note?: string }[] }
  | {
      kind: "answer"
      engine: EngineKey
      query: string
      answer: string
      appeared: boolean
      mentioned: string[]
      businessName: string
      sources?: string[]
    }
  | { kind: "sources"; title?: string; collapseOk?: boolean; limit?: number; fold?: boolean; items: { name: string; detail?: string; status: string; ok: boolean; mark?: "some"; href?: string }[] } // mark "some": partly true (half-filled mark, neither ✓ nor ✕); collapseOk: fold passing rows behind "N already right"; fold: the whole list sits behind its title line ("Show") until opened
  | { kind: "stat"; value: string; label: string }
  | { kind: "doc"; title: string; meta?: string; text?: string; html?: string; docId?: string; editable?: boolean; markdown?: boolean; image?: string; square?: boolean; draftId?: string; clamp?: boolean } // markdown: show text formatted, edit as text; draftId: a saved post_draft, "Edit" opens the saved editor (components/editor); clamp: a long draft shows its first lines with "Show more"
  | { kind: "diff"; beforeLabel: string; afterLabel: string; before: string[]; after: string[]; highlight?: string }
  | { kind: "receipt"; title: string; sub?: string; items: string[] }
  | { kind: "chips"; items: Chip[] }
  | { kind: "cta"; chip: Chip; sub?: string } // the one big button a message ends on
  | { kind: "divider"; text: string }
  | { kind: "log"; title: string; sub?: string; open?: boolean; items: { text: string; at: string; href?: string | null }[] } // what the agent did, Claude-style: one line, opens to every step
  | { kind: "email"; label: string; placeholder: string; cta: string; fine: string; optIn?: string; askName?: boolean } // askName: an optional first-name field next to the address
  | { kind: "form"; formId: string; fields: FormField[]; cta: string; fine?: string }
  | { kind: "platforms"; items: { platform: import("@/lib/connector/types").Platform; available: boolean }[] } // "connect your website" picker with logos; unavailable = Coming soon

export type Message = {
  id: string
  role: "agent" | "user"
  blocks: Block[]
}

let counter = 0
export function mid(prefix = "m"): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter}`
}

export const agent = (blocks: Block[], id?: string): Message => ({ id: id ?? mid("a"), role: "agent", blocks })
export const user = (text: string, id?: string): Message => ({ id: id ?? mid("u"), role: "user", blocks: [{ kind: "text", text }] })
