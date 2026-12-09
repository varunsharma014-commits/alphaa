import Anthropic from "@anthropic-ai/sdk"
import { installPauseGuard } from "./ai-paused"
import { installUsageMeter, withFeature } from "./usage"

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})
installPauseGuard(anthropic)
installUsageMeter(anthropic)

/** Tags every call a client makes with a feature, for the usage meter (lib/usage.ts). */
export function tagClient(client: Anthropic, feature: string): Anthropic {
  const messages = new Proxy(client.messages, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver)
      return typeof v === "function" ? (...args: unknown[]) => withFeature(feature, () => v.apply(target, args)) : v
    },
  })
  return new Proxy(client, {
    get(target, prop, receiver) {
      return prop === "messages" ? messages : Reflect.get(target, prop, receiver)
    },
  })
}

/** The shared client, tagged by feature: `const anthropic = claudeFor("scan")`. */
export function claudeFor(feature: string): Anthropic {
  return tagClient(anthropic, feature)
}

export function buildAuditPrompt(businessName: string, city: string, websiteUrl: string) {
  return `You are Winnie's visibility audit engine. Analyze this business and generate a realistic visibility audit.

Business: ${businessName}
Location: ${city}
Website: ${websiteUrl}

Return ONLY valid JSON with this exact structure — no markdown, no explanation:
{
  "visibility_score": <integer between 30 and 72>,
  "issues": [
    {
      "severity": "critical" | "warning" | "improvement",
      "headline": "<6-10 word plain English issue title>",
      "explanation": "<2 sentences, no jargon, written for a 50-year-old business owner>",
      "fix_summary": "<1 sentence: what Agent Winnie will do to fix this>"
    }
  ],
  "competitor_insight": "<1-2 sentences about competitors getting found on searches when you aren't>",
  "ai_search_status": {
    "chatgpt": "not_appearing" | "occasionally" | "frequently",
    "perplexity": "not_appearing" | "occasionally" | "frequently",
    "google_ai": "not_appearing" | "occasionally" | "frequently",
    "gemini": "not_appearing" | "occasionally" | "frequently"
  },
  "industry": "<plain-English industry this business is in, e.g. \\"dental practice\\", \\"AI marketing software\\", \\"family law firm\\">",
  "is_local": <true if the business serves one local area (dentist, plumber, restaurant, clinic), false if it serves customers online, nationally, or B2B (SaaS, software, online store, national agency)>
}

Rules:
- Exactly 6 issues
- "industry" must describe what THIS business actually sells, in plain English a customer would use — never the word "business" alone
- Weight score toward 38-58 range to feel realistic, not too bad or too good
- Issues must be specific to the business type — mention it by name. If the business serves a local area, also reference the city by name; if it serves customers online, nationally, or B2B, focus on its audience and offering instead of a city
- NEVER use words: schema, AEO, LLM, entity, structured data, semantic, generative engine
- DO use: Google, ChatGPT, Maps, "your website", "your business profile", "people searching for what you offer"
- Always include at least: weak Google Business Profile activity, missing FAQ content, low AI search appearance, inconsistent business info across the web, thin or missing pages for your key services or offerings, no recent reviews
- Make it feel like a real audit, not a template`
}
