// One list of the crawlers that decide whether an AI assistant can read a site (AEO tree 1.1
// "Crawler access"). Used by the site crawl (lib/crawler.ts), the weekly site check
// (lib/site-check.ts) and the fix note below. Pure: no network, no database.
//
// Three kinds:
//   search   fetches pages to ANSWER a person (blocking it removes the site from that assistant's answers)
//   user     fetches one page because a person asked the assistant to open it (same effect)
//   training collects training data (blocking it is a legitimate choice and doesn't hide the site)
export type BotKind = "search" | "user" | "training"
export type AiBot = { agent: string; engine: string; kind: BotKind; note: string }

export const AI_BOTS: AiBot[] = [
  { agent: "OAI-SearchBot", engine: "ChatGPT", kind: "search", note: "ChatGPT search results" },
  { agent: "ChatGPT-User", engine: "ChatGPT", kind: "user", note: "pages a person asks ChatGPT to open" },
  { agent: "GPTBot", engine: "ChatGPT", kind: "training", note: "OpenAI model training" },
  { agent: "Claude-SearchBot", engine: "Claude", kind: "search", note: "Claude search results" },
  { agent: "Claude-User", engine: "Claude", kind: "user", note: "pages a person asks Claude to open" },
  { agent: "ClaudeBot", engine: "Claude", kind: "training", note: "Anthropic model training" },
  { agent: "anthropic-ai", engine: "Claude", kind: "training", note: "older Anthropic crawler" },
  { agent: "PerplexityBot", engine: "Perplexity", kind: "search", note: "Perplexity search results" },
  { agent: "Perplexity-User", engine: "Perplexity", kind: "user", note: "pages a person asks Perplexity to open" },
  { agent: "Googlebot", engine: "Google", kind: "search", note: "Google Search and AI Overviews" },
  { agent: "Google-Extended", engine: "Gemini", kind: "training", note: "Gemini training and grounding" },
  { agent: "Bingbot", engine: "Copilot", kind: "search", note: "Bing, which Copilot and ChatGPT search lean on" },
  { agent: "meta-externalagent", engine: "Meta AI", kind: "training", note: "Meta AI training" },
  { agent: "meta-externalfetcher", engine: "Meta AI", kind: "user", note: "pages a person shares with Meta AI" },
  { agent: "Applebot", engine: "Apple", kind: "search", note: "Siri and Spotlight answers" },
  { agent: "Applebot-Extended", engine: "Apple", kind: "training", note: "Apple model training" },
  { agent: "CCBot", engine: "Common Crawl", kind: "training", note: "open dataset many models train on" },
  { agent: "cohere-ai", engine: "Cohere", kind: "training", note: "Cohere" },
]

export const botsOfKind = (...kinds: BotKind[]) => AI_BOTS.filter((b) => kinds.includes(b.kind))
/** Bots whose block hides the site from an assistant's answers. */
export const ANSWER_BOTS = botsOfKind("search", "user").map((b) => b.agent)
export const TRAINING_BOT_NAMES = botsOfKind("training").map((b) => b.agent)

/**
 * What to paste into robots.txt so the given bots are let in (a rule per bot beats a blocking "*"
 * group). Returns plain text. `agents` default to every answer bot.
 */
export function robotsAllowSnippet(agents: string[] = ANSWER_BOTS): string {
  const list = [...new Set(agents)]
  return list.map((a) => `User-agent: ${a}\nAllow: /`).join("\n\n")
}

/** One plain sentence for the fix text of an AI-crawler finding. */
export function robotsFixNote(agents: string[]): string {
  const names = [...new Set(agents)]
  return `Add this to your robots.txt (a rule per assistant wins over a blanket block):\n\n${robotsAllowSnippet(names)}\n\nIf a developer manages your site, forward them this note.`
}
