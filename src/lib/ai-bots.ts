// One list of the crawlers that decide whether an AI assistant can read a site (AEO tree 1.1
// "Crawler access"). Used by the site crawl (lib/crawler.ts), the weekly site check
// (lib/site-check.ts) and the fix note below. Pure: no network, no database.
//
// Four kinds:
//   search   fetches pages to ANSWER a person (blocking it removes the site from that assistant's answers)
//   user     fetches one page because a person asked the assistant to open it (same effect)
//   training collects training data (blocking it is a legitimate choice and doesn't hide the site)
//   ads      checks the landing pages of ads you run there (blocking it can stop those ads, not the answers)
export type BotKind = "search" | "user" | "training" | "ads"
export type AiBot = { agent: string; engine: string; kind: BotKind; note: string }

export const AI_BOTS: AiBot[] = [
  { agent: "OAI-SearchBot", engine: "ChatGPT", kind: "search", note: "ChatGPT search results" },
  { agent: "ChatGPT-User", engine: "ChatGPT", kind: "user", note: "pages a person asks ChatGPT to open" },
  { agent: "GPTBot", engine: "ChatGPT", kind: "training", note: "OpenAI model training" },
  { agent: "OAI-AdsBot", engine: "ChatGPT", kind: "ads", note: "checks landing pages of ChatGPT ads" },
  { agent: "Claude-SearchBot", engine: "Claude", kind: "search", note: "Claude search results" },
  { agent: "Claude-User", engine: "Claude", kind: "user", note: "pages a person asks Claude to open" },
  { agent: "ClaudeBot", engine: "Claude", kind: "training", note: "Anthropic model training" },
  { agent: "anthropic-ai", engine: "Claude", kind: "training", note: "older Anthropic crawler" },
  { agent: "PerplexityBot", engine: "Perplexity", kind: "search", note: "Perplexity search results" },
  { agent: "Perplexity-User", engine: "Perplexity", kind: "user", note: "pages a person asks Perplexity to open" },
  { agent: "Googlebot", engine: "Google", kind: "search", note: "Google Search and AI Overviews" },
  { agent: "Google-Extended", engine: "Gemini", kind: "training", note: "Gemini training and grounding" },
  { agent: "Bingbot", engine: "Copilot", kind: "search", note: "Bing, which Copilot and ChatGPT search lean on" },
  { agent: "meta-webindexer", engine: "Meta AI", kind: "search", note: "Meta AI search results" },
  { agent: "meta-externalagent", engine: "Meta AI", kind: "training", note: "Meta AI training" },
  { agent: "meta-externalfetcher", engine: "Meta AI", kind: "user", note: "pages a person shares with Meta AI" },
  { agent: "meta-externalads", engine: "Meta AI", kind: "ads", note: "checks pages linked from Meta ads" },
  { agent: "Applebot", engine: "Apple", kind: "search", note: "Siri and Spotlight answers" },
  { agent: "Applebot-Extended", engine: "Apple", kind: "training", note: "Apple model training" },
  { agent: "Amzn-SearchBot", engine: "Alexa", kind: "search", note: "Alexa and Amazon search answers" },
  { agent: "Amzn-User", engine: "Alexa", kind: "user", note: "pages a person asks Alexa about" },
  { agent: "Amazonbot", engine: "Alexa", kind: "training", note: "Amazon crawler, may be used for training" },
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

// ── robots.txt: which answer crawlers does it shut out? ──
const AI_CRAWLERS: { userAgent: string; engine: string }[] = botsOfKind("search", "user").map((b) => ({ userAgent: b.agent, engine: b.engine }))

type RobotsGroup = { agents: string[]; disallow: string[]; allow: string[] }

function parseRobots(txt: string): RobotsGroup[] {
  const groups: RobotsGroup[] = []
  let current: RobotsGroup | null = null
  let lastWasAgent = false
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim()
    if (!line) continue
    const idx = line.indexOf(":")
    if (idx === -1) continue
    const field = line.slice(0, idx).trim().toLowerCase()
    const value = line.slice(idx + 1).trim()
    if (field === "user-agent") {
      // Consecutive user-agent lines share the following rule block.
      if (!current || !lastWasAgent) {
        current = { agents: [], disallow: [], allow: [] }
        groups.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
    } else if (field === "disallow") {
      if (current) current.disallow.push(value)
      lastWasAgent = false
    } else if (field === "allow") {
      if (current) current.allow.push(value)
      lastWasAgent = false
    } else {
      lastWasAgent = false
    }
  }
  return groups
}

function groupForAgent(groups: RobotsGroup[], agent: string): RobotsGroup | null {
  const a = agent.toLowerCase()
  const specific = groups.find((g) => g.agents.includes(a))
  if (specific) return specific
  return groups.find((g) => g.agents.includes("*")) ?? null
}

// "Disallow: /" with no overriding "Allow: /" = the whole site is blocked.
function isFullyBlocked(group: RobotsGroup | null): boolean {
  if (!group) return false
  const blocksRoot = group.disallow.some((d) => d === "/")
  const allowsRoot = group.allow.some((a) => a === "/")
  return blocksRoot && !allowsRoot
}

/** Answer crawlers a robots.txt shuts out, by assistant. Exported for tests. */
export function aiBlocksIn(txt: string): { engine: string; agents: string[] }[] {
  const groups = parseRobots(txt)
  const byEngine = new Map<string, string[]>()
  for (const { userAgent, engine } of AI_CRAWLERS) {
    if (isFullyBlocked(groupForAgent(groups, userAgent))) byEngine.set(engine, [...(byEngine.get(engine) ?? []), userAgent])
  }
  return Array.from(byEngine, ([engine, agents]) => ({ engine, agents }))
}
