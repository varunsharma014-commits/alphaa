// Page types the writer can build (AEO tree 1.2 "Page types to build"; SEO tree "comparison and
// alternatives pages"). A blog post is the default; these are the page shapes AI assistants quote
// when a buyer asks "X vs Y", "alternatives to X", "how much does X cost", "what is X", "how many…".
// Pure: picks a type from the question and gives the writer its extra rules, the schema types the
// page should carry and the title patterns that work. Every rule keeps the facts-only promise.
export type PageType = "post" | "comparison" | "alternatives" | "best_of" | "pricing" | "glossary" | "statistics" | "case_study" | "how_to"

export const PAGE_TYPES: PageType[] = ["post", "comparison", "alternatives", "best_of", "pricing", "glossary", "statistics", "case_study", "how_to"]

/** The kind of page a question or topic calls for. */
export function detectPageType(topic: string): PageType {
  const t = topic.toLowerCase().trim()
  if (/\b(vs\.?|versus|compared (?:to|with)|difference between)\b/.test(t) || /\bor\b.+\?$/.test(t) && /\b(better|choose|which|should i)\b/.test(t)) return "comparison"
  if (/\b(alternatives? to|instead of|similar to|competitors? (?:of|to)|switch from)\b/.test(t)) return "alternatives"
  if (/\b(best|top \d*|top-rated|recommended)\b/.test(t)) return "best_of"
  if (/\b(how much|cost|price|pricing|prices|fees?|rates?|quote|affordable|cheap)\b/.test(t)) return "pricing"
  if (/^(what is|what are|what does|what's|define|meaning of)\b/.test(t) || /\bglossary\b/.test(t)) return "glossary"
  if (/\b(statistics|stats|how many|how often|percent(?:age)?|average|rates? of|trends?)\b/.test(t)) return "statistics"
  if (/\b(case study|success story|results? for|how we helped)\b/.test(t)) return "case_study"
  if (/^(how (?:to|do|can|should)|steps to|guide to)\b/.test(t)) return "how_to"
  return "post"
}

/** Schema.org types the page should carry (what the brief lists for the owner and the publisher). */
export function schemaTypesFor(type: PageType): string[] {
  switch (type) {
    case "pricing": return ["Article", "FAQPage", "Offer"]
    case "glossary": return ["DefinedTerm", "FAQPage"]
    case "how_to": return ["Article", "FAQPage"] // Google retired the HowTo rich result
    case "case_study": return ["Article"]
    case "best_of": return ["ItemList", "Article", "FAQPage"]
    default: return ["Article", "FAQPage"]
  }
}

/** Title patterns that win for this type. Numbers and years only when the facts have them. */
export function titlePatterns(type: PageType): string[] {
  switch (type) {
    case "comparison": return ["X vs Y: which fits [audience]", "X or Y for [audience]: what to know"]
    case "alternatives": return ["Alternatives to X for [audience]", "Looking beyond X: options for [audience]"]
    case "best_of": return ["How to choose a [category] in [city]", "What to look for in a [category]"]
    case "pricing": return ["How much does [service] cost in [city]", "[Service] prices: what you pay for"]
    case "glossary": return ["What is [term]?", "[Term] explained in plain words"]
    case "statistics": return ["[Topic] by the numbers"]
    case "case_study": return ["How [customer] got [result]"]
    case "how_to": return ["How to [task] without [pain]"]
    default: return ["[Question as a customer asks it]"]
  }
}

const NO_NUMBERS = "Use only numbers that appear in the facts."

/** Extra writer rules for the type (empty for a normal post). One block, plain sentences. */
export function pageTypeRules(type: PageType): string {
  switch (type) {
    case "comparison":
      return `This is a comparison page. Name only the options the question itself names. Put the choices side by side in one small table (rows = what a buyer weighs, columns = the options), using only facts given: where a fact about the other option isn't given, write "not stated here" rather than guess. Say who each option suits ("best for …"). Say plainly where the other option is the better choice when the facts show it, and where this business is. No attack language, no links to the other option. ${NO_NUMBERS}`
    case "alternatives":
      return `This is an alternatives page. Open by saying who looks for alternatives and why, from the question. Give 3 to 5 sections, each a kind of option (not invented company names) with who it suits and what to check. Present this business as one option, fairly, with facts only. No attack language. ${NO_NUMBERS}`
    case "best_of":
      return `This is a "how to choose" page, not a ranking. Never write "best", "#1" or "top". Give the 5 or so things a buyer should check, each with how to check it and what a good answer looks like. Say who this business suits and who it doesn't. ${NO_NUMBERS}`
    case "pricing":
      return `This is a price page. State the price or range first if the facts give one, with what it covers, in the opening answer. If the facts give no price, say what decides the price and how to get a quote, and don't give a number. Add a small table of what changes the price. Say what is and isn't included only if the facts say so. ${NO_NUMBERS}`
    case "glossary":
      return `This is a definition page. The first sentence is the definition in plain words: "[Term] is …", under 25 words, that stands on its own when quoted. Then why it matters to this business's customers, one example, and related terms as a short list. No jargon without a definition.`
    case "statistics":
      return `This is a numbers page. Every figure must come from the facts below, each in its own sentence with its unit and time frame ("in 2025", "per month") and where it comes from. If the facts hold fewer than three figures, write the page around what is known and say what can't be measured; never fill the gap with a general-knowledge statistic. Lead with the single most useful number.`
    case "case_study":
      return `This is a case study. Use only a customer story that appears in the facts. Sections: the situation, what was done, what changed, what the customer said (only a quote that is in the facts). If no customer story is in the facts, don't write one: write how the business approaches this kind of job, with no named customer and no result.`
    case "how_to":
      return `This is a how-to page. Number the steps, each one action in one sentence, then a line on what to expect. Say what the reader needs before they start and when to call a professional instead. ${NO_NUMBERS}`
    default:
      return ""
  }
}
