// The chat agent's tools (owner decision 2026-11-30: "a chat that acts"). PURE: definitions, input
// validation and the role + plan gate. Nothing here touches the database, so
// scripts/test-chat-tools.ts can check every tool for every role and plan.
//
// Rules that hold for every tool:
//   - a tool maps to a server function a BUTTON already calls (lib/chat/exec.ts); it never has its
//     own way to write, schedule or publish;
//   - nothing is published from free text: `schedule_item` with action "approve" only ever returns
//     a confirm chip ("Post it now?"), and the tap on that chip is what approves it;
//   - a team member's role limits the tools (same matrix as the buttons, lib/team/permissions.ts);
//   - plan gates come first ("comes with Pro"), exactly as the routes answer.
import { z } from "zod"
import { can, roleMessage, type Action, type Role } from "@/lib/team/permissions"

export type PlanFlags = { /** Any paid plan (or a comped account). */ paid: boolean; pro: boolean; growth: boolean }
export type Who = { role: Role; plan: PlanFlags }

export const NUMBER_TOPICS = ["calls_leads", "ai_answers", "rankings", "reviews", "ads", "scheduled", "done_this_week", "customer_economics", "promotions", "competitor_offers"] as const
export type NumberTopic = (typeof NUMBER_TOPICS)[number]

export const DRAFT_KINDS = ["social", "google", "blog", "email"] as const
export const ITEM_KINDS = ["social", "google", "blog", "review", "email"] as const
export type ItemKind = (typeof ITEM_KINDS)[number]
export const SOCIAL_HELP = ["mentions", "creator_brief", "check_disclosure", "community", "community_answer"] as const
export const RULE_LISTS = ["banned_word", "always_say", "hashtag"] as const
export const REPUTATION_TOPICS = ["testimonials", "link_requests", "pr_kit"] as const
export const PR_KITS = ["press_release", "partner_pitch", "referral_ask", "webinar_plan", "testimonial_ask", "crisis_reply"] as const
export const MEMORY_KINDS = ["fact", "preference"] as const

/** Pages and threads the chat can open (existing topic chips and workspace pages only). */
export const PAGES = {
  briefing: { label: "Open the Briefing", href: "/dashboard" },
  research: { label: "Open Research & Ideas", href: "/dashboard/research" },
  social: { label: "Open Social Studio", href: "/dashboard/social" },
  calendar: { label: "Open the calendar", href: "/dashboard/social/calendar" },
  email: { label: "Open Email & Flows", href: "/dashboard/email" },
  ads: { label: "Open Ads", href: "/dashboard/ads" },
  tracking: { label: "Open Tracking & Setup", href: "/dashboard/tracking" },
  ai_search: { label: "See what the AIs say", href: "/dashboard/visibility" },
  citations: { label: "See where AI gets its answers", href: "/dashboard/citations" },
  reviews: { label: "Open your reviews", href: "/dashboard/reviews" },
  google_posts: { label: "Open your Google posts", href: "/dashboard/posts" },
  reports: { label: "Open your Monday reports", href: "/dashboard/reports" },
  brand_rules: { label: "Open your rules", href: "/dashboard/settings" },
  billing: { label: "Open plans and billing", href: "/dashboard/settings/billing" },
  team: { label: "Open your team", href: "/dashboard/settings" },
  website: { label: "Open your website connection", href: "/dashboard/settings/website" },
} as const
export type PageKey = keyof typeof PAGES
/** Chat threads (GET /api/agent/thread?topic=): the existing topic chips. */
export const THREADS = ["setup", "channels", "social", "insights", "voice", "autopilot", "work", "competitors", "reviews", "site", "content", "listings", "briefings", "answers", "email", "ads", "adplan", "niche", "tracking"] as const
export type ThreadKey = (typeof THREADS)[number]

const id = z.string().min(5).max(64).regex(/^[A-Za-z0-9_-]+$/)

export const INPUT = {
  get_numbers: z.object({ topic: z.enum(NUMBER_TOPICS) }),
  list_waiting: z.object({}),
  write_draft: z.object({ kind: z.enum(DRAFT_KINDS), topic: z.string().min(3).max(400) }),
  update_draft: z.object({ kind: z.enum(["social", "google", "review"]), id, text: z.string().min(10).max(4000) }),
  schedule_item: z.object({
    kind: z.enum(ITEM_KINDS),
    id,
    action: z.enum(["approve", "move", "hold", "resume"]),
    /** Local wall time "YYYY-MM-DDTHH:MM" in the owner's time zone (the server converts it). */
    when: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).nullish(),
  }),
  brand_rule: z.object({ op: z.enum(["add", "remove"]), list: z.enum(RULE_LISTS), value: z.string().min(1).max(200) }),
  remember: z.object({ kind: z.enum(MEMORY_KINDS), text: z.string().min(4).max(300), replaces: z.string().max(40).nullish() }),
  open_page: z.object({ page: z.enum(Object.keys(PAGES) as [PageKey, ...PageKey[]]).nullish(), thread: z.enum(THREADS).nullish(), draft_id: id.nullish(), search_title_url: z.string().url().max(500).nullish() }),
  reputation: z.object({
    topic: z.enum(REPUTATION_TOPICS),
    /** pr_kit only: which kit. */
    kit: z.enum(PR_KITS).nullish(),
    /** pr_kit only: the news in the owner's words, a partner's name, or a webinar topic. */
    detail: z.string().max(300).nullish(),
  }),
  ask_ais: z.object({ question: z.string().min(8).max(200) }),
  social_help: z.object({
    what: z.enum(SOCIAL_HELP),
    creator: z.string().max(80).nullish(),
    platform: z.enum(["instagram", "tiktok", "youtube", "facebook", "linkedin", "x"]).nullish(),
    deal: z.enum(["paid", "free_product", "affiliate", "ambassador"]).nullish(),
    message: z.string().max(400).nullish(),
    deliverables: z.string().max(300).nullish(),
    /** A draft caption to check (what = check_disclosure) or a group question to answer (what = community_answer). */
    text: z.string().max(2000).nullish(),
  }),
} as const
export type ToolName = keyof typeof INPUT
export type ToolInput<T extends ToolName> = z.infer<(typeof INPUT)[T]>
export const TOOL_NAMES = Object.keys(INPUT) as ToolName[]
export const isToolName = (n: string): n is ToolName => (TOOL_NAMES as string[]).includes(n)

export type ToolDef = { name: ToolName; description: string; input_schema: { type: "object"; properties: Record<string, unknown>; required: string[]; additionalProperties: false } }

const obj = (properties: Record<string, unknown>, required: string[]): ToolDef["input_schema"] => ({ type: "object", properties, required, additionalProperties: false })
const ID = { type: "string", description: "The item's id, exactly as a tool result gave it. Never guess one." }

export const TOOL_DEFS: ToolDef[] = [
  {
    name: "get_numbers",
    description:
      "Read this business's real numbers. Call it before stating any number; never answer a numbers question from memory. Topics: calls_leads (calls and leads over 30 days), ai_answers (the primary number, AI answers that name you (N of M), from my newest weekly check, then per AI: which of the four name the business, the question asked and who they name instead; always lead with the primary number and call it exactly that), rankings (Google searches from Search Console: clicks, impressions, position), reviews (count, average, how many wait for a reply), ads (spend, leads, return on ad spend), scheduled (what is going out soon, with ids), done_this_week (what I did in the last 7 days), customer_economics (cost per customer, lifetime value and payback from the owner's own numbers, or what I still need from them), promotions (the next shopping dates and the biggest discount that keeps their margin floor), competitor_offers (price and offer changes seen on competitors' own sites). The owner sees the numbers as tiles, so add one sentence of meaning, not a list of the same numbers.",
    input_schema: obj({ topic: { type: "string", enum: [...NUMBER_TOPICS] } }, ["topic"]),
  },
  {
    name: "list_waiting",
    description: "List finished drafts that wait for an OK (social posts, Google posts, website posts, review replies, the customer email), with their ids, kind and text. Call it before improving, scheduling, holding or approving something the owner refers to without an id ('that post', 'the Google one').",
    input_schema: obj({}, []),
  },
  {
    name: "write_draft",
    description:
      "Write a new draft on a topic the owner gives: a social post (with its picture), a Google post, a blog post for the website, or an email to their customers. Uses the business's voice, brand rules and real facts. It only writes a draft and shows it as a card; nothing is published. A blog post takes up to a minute. Pass the owner's topic in their own words; do not add facts, prices or offers they did not give.",
    input_schema: obj({ kind: { type: "string", enum: [...DRAFT_KINDS] }, topic: { type: "string", description: "What it should be about, in the owner's words (3 to 400 characters)." } }, ["kind", "topic"]),
  },
  {
    name: "update_draft",
    description:
      "Replace the text of a waiting social post, Google post or review reply with an improved, shorter or rewritten version YOU write. Only rephrase what is already there or use what the owner told you in this chat: never add a number, price, offer, name or claim that is not in the current text or the owner's message. Keep it in the business's voice and never use a banned word. Not for blog posts or customer emails (use open_page so they edit those in the editor).",
    input_schema: obj({ kind: { type: "string", enum: ["social", "google", "review"] }, id: ID, text: { type: "string", description: "The full new text." } }, ["kind", "id", "text"]),
  },
  {
    name: "schedule_item",
    description:
      "Act on one existing item. action 'hold' stops something scheduled (it goes back to a draft). 'resume' puts a held item back on the schedule. 'move' changes the time of something already scheduled. 'approve' is for publishing or scheduling a draft: it NEVER publishes; it shows the owner the item with a confirm chip (\"Post it now?\"), and only their tap sends it. Use 'approve' whenever the owner says post it, publish it, send it, approve it or schedule a draft. `when` is the local date and time the owner asked for (YYYY-MM-DDTHH:MM in their time zone); leave it out for 'as soon as possible' and for hold/resume. Customer emails go to the owner's own email platform as a draft; I never send them.",
    input_schema: obj({ kind: { type: "string", enum: [...ITEM_KINDS] }, id: ID, action: { type: "string", enum: ["approve", "move", "hold", "resume"] }, when: { type: ["string", "null"], description: "YYYY-MM-DDTHH:MM in the owner's time zone, or null." } }, ["kind", "id", "action"]),
  },
  {
    name: "brand_rule",
    description: "Add or remove one brand rule the owner states plainly: a banned word or phrase (I never write it), an 'always say' item (I include it), or a hashtag for every social post. Only when the owner asks for exactly that, e.g. 'never say cheap', 'stop using #yeg'.",
    input_schema: obj({ op: { type: "string", enum: ["add", "remove"] }, list: { type: "string", enum: [...RULE_LISTS] }, value: { type: "string" } }, ["op", "list", "value"]),
  },
  {
    name: "remember",
    description:
      "Offer to remember something durable the owner just told you: a business fact ('we open at 7', 'we don't do emergency calls', a price they state) or a standing preference or correction ('never post on Sundays', 'call us a studio, not a salon'). It does NOT save: it shows a \"Remember this?\" chip and saves only when they tap it. Write `text` as one short sentence in the owner's own words. To correct a fact I already hold, pass its id as `replaces`. Do not use it for one-off requests or for anything the owner did not say themselves.",
    input_schema: obj({ kind: { type: "string", enum: [...MEMORY_KINDS] }, text: { type: "string" }, replaces: { type: ["string", "null"], description: "The id of the saved fact this corrects, or null." } }, ["kind", "text"]),
  },
  {
    name: "open_page",
    description: "Offer a button that opens the right page or pulls the right detail thread into the chat, when the owner wants to see, edit or set up something. Give `page`, `thread`, `draft_id` or `search_title_url` (one of them). To edit a website post draft, pass its id as `draft_id` (from list_waiting): the draft card opens with its Edit button. To change the search title and description of a page or published article, pass its address as `search_title_url`: I write the new text and the owner approves it first. `page: website` is only the connection settings: never use it for editing a post.",
    input_schema: obj({ page: { type: ["string", "null"], enum: [...Object.keys(PAGES), null] }, thread: { type: ["string", "null"], enum: [...THREADS, null] }, draft_id: { type: ["string", "null"], description: "A website post draft id from list_waiting." }, search_title_url: { type: ["string", "null"], description: "Address of the page or article whose search title to change." } }, []),
  },
  {
    name: "reputation",
    description:
      "Reputation and off-site help, read-only. topic 'testimonials': the customer quotes the owner has saved, with the customer's consent state; only quotes marked consented may be used in copy or ads, and they are quoted word for word. 'link_requests': pages that name the business without linking to its site (from my last search) with a polite request draft for the owner to send. 'pr_kit': a plain-text kit built only from facts I hold (kit: press_release, partner_pitch, referral_ask, webinar_plan, testimonial_ask, crisis_reply; detail: the news, partner or webinar topic in the owner's words). I never send any of it; the owner does. Never invent a quote, review or fact.",
    input_schema: obj({ topic: { type: "string", enum: [...REPUTATION_TOPICS] }, kit: { type: ["string", "null"], enum: [...PR_KITS, null] }, detail: { type: ["string", "null"], description: "Owner's words for the kit." } }, ["topic"]),
  },
  {
    name: "ask_ais",
    description: "Offer a button that asks ChatGPT, Gemini, Claude and Perplexity one customer question right now and shows who they name. Use when the owner wants a live check.",
    input_schema: obj({ question: { type: "string", description: "The question a customer would ask, 8 to 200 characters." } }, ["question"]),
  },
  {
    name: "social_help",
    description:
      "Social and community helpers that only READ or WRITE TEXT; nothing is posted or sent. what 'mentions': where the business name shows up on the web (news, blogs, forums, review pages) from my latest weekly search, sorted into reply, thank or log; it does not read social comments or DMs. 'creator_brief': write a brief for an influencer or creator with the legal disclosure rules (#ad, paid partnership) (needs creator, platform, deal, message; deliverables if given). 'check_disclosure': check a creator's draft caption in `text` for a clear #ad or paid-partnership label (give platform if known). 'community': this week's groups and forums the owner could join and answer in; the owner joins, I can't. 'community_answer': draft a helpful, no-pitch answer to a question the owner pasted in `text`. Never invent facts, prices or results; leave a [bracket] for what only the owner knows.",
    input_schema: obj({
      what: { type: "string", enum: [...SOCIAL_HELP] },
      creator: { type: ["string", "null"], description: "The creator's name or handle." },
      platform: { type: ["string", "null"], enum: ["instagram", "tiktok", "youtube", "facebook", "linkedin", "x", null] },
      deal: { type: ["string", "null"], enum: ["paid", "free_product", "affiliate", "ambassador", null] },
      message: { type: ["string", "null"], description: "The one message for the creator, in the owner's words." },
      deliverables: { type: ["string", "null"] },
      text: { type: ["string", "null"], description: "A draft caption to check, or a question from a group." },
    }, ["what"]),
  },
]

/** The team action a tool call needs (lib/team/permissions.ts). */
export function actionFor(name: ToolName, input: unknown): Action {
  if (name === "brand_rule" || name === "remember") return "settings"
  if (name === "write_draft" || name === "update_draft" || name === "ask_ais" || name === "social_help") return "create"
  if (name === "schedule_item") {
    const a = (input as { action?: string } | null)?.action
    // Approve: anyone who can send work on may ask; the confirm tap then follows their role
    // (publisher publishes, reviewer approves for a publisher, creator sends for review).
    return a === "hold" ? "review" : a === "approve" ? "submit" : "publish"
  }
  return "view"
}

const PRO = "comes with the Pro plan."
const PRO_MANY = "come with the Pro plan."
/** null = allowed. Otherwise the sentence the owner reads (plan gate first, then the role). */
export function gate(name: ToolName, input: unknown, who: Who): string | null {
  const i = (input ?? {}) as Record<string, unknown>
  const p = who.plan
  if (name === "get_numbers") {
    if (i.topic === "ads" && !p.growth) return "Ads come with the Growth plan."
    if (i.topic === "reviews" && !p.pro) return `Review replies ${PRO_MANY}`
  }
  if (name === "reputation" && !p.paid) return "Reputation help comes with every paid plan."
  if (name === "write_draft") {
    if (!p.paid) return "Writing comes with every paid plan."
    if (i.kind === "email" && !p.pro) return `Email to your customers ${PRO}`
  }
  if (name === "social_help" && !p.pro) return `Social listening and creator briefs ${PRO_MANY}`
  if (name === "update_draft" && !p.pro) return i.kind === "social" ? `Social media ${PRO}` : `Google posts and review replies ${PRO_MANY}`
  if (name === "schedule_item") {
    if (i.kind === "social" && !p.pro) return `Social media ${PRO}`
    if ((i.kind === "google" || i.kind === "review") && !p.pro) return `Google posts and review replies ${PRO_MANY}`
    if (i.kind === "email" && !p.pro) return `Email to your customers ${PRO}`
    if (i.kind === "blog" && !p.paid) return "Website posts come with every paid plan."
    if ((i.kind === "review" || i.kind === "email") && i.action !== "approve") return i.kind === "email" ? "Emails go out from your email platform. You pick the time there." : "A review reply is posted when you approve it. It has no schedule."
  }
  const action = actionFor(name, input)
  return can(who.role, action) ? null : roleMessage(who.role, action)
}

/** The tools this person is offered at all (a tool their role can never use is not shown to the model). */
export function toolsFor(who: Who): ToolDef[] {
  return TOOL_DEFS.filter((t) => (t.name === "brand_rule" || t.name === "remember" ? can(who.role, "settings") : true))
}

export type Parsed<T extends ToolName = ToolName> = { ok: true; input: ToolInput<T> } | { ok: false; error: string }
/** Validate a model-written tool input (the API does not guarantee the schema). */
export function parseInput<T extends ToolName>(name: T, raw: unknown): Parsed<T> {
  const r = INPUT[name].safeParse(raw ?? {})
  if (!r.success) return { ok: false, error: `Invalid input for ${name}: ${r.error.issues.map((x) => `${x.path.join(".") || "input"}: ${x.message}`).join("; ").slice(0, 300)}` }
  return { ok: true, input: r.data as ToolInput<T> }
}

/** Does this tool call publish, schedule or send anything by itself? (Tests assert: never without a confirm chip.) */
export const needsConfirm = (name: ToolName, input: unknown): boolean =>
  name === "remember" || (name === "schedule_item" && (input as { action?: string } | null)?.action === "approve")

/** Numbers in `next` that are not in `prev` or `said` (the owner's own message): an improved draft may not add any. */
export function addedNumbers(prev: string, next: string, said = ""): string[] {
  const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]$/, ""))
  const have = new Set([...nums(prev), ...nums(said)])
  return [...new Set(nums(next).filter((n) => !have.has(n)))]
}
