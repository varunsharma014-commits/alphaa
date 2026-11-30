// v3 presentation data per service: colour key, short pill label, the two-tone chapter
// headline, one TRUE proof line, the example cards drawn in the chapter visual and the
// short conversation the homepage tab demo plays. Copy and facts stay in content/services.tsx.
import type { ServiceSlug } from "@/content/services"

export type SvcKey = "mk" | "ad" | "ct" | "se" | "em"

export type SvcV3 = {
  key: SvcKey
  pill: string
  /** Not live yet (ads: Growth plan, early access until Google and Meta approve): shown as "early access". */
  soon?: boolean
  /** Two-tone headline: plain part, then the coloured part. */
  a: string
  b: string
  /** One true line: everything here is stated elsewhere on the site (pricing, services, terms). */
  proof: { n: string; t: string }
  /** Example cards floating in the chapter visual (labelled "Example" on the page). */
  cards: string[]
  demo: { tab: string; ask: string; steps: string[]; res: string[] }
  /** Homepage-only chapter copy (first-person agent). /services pages keep content/services.tsx. */
  home: { a: string; b: string; body: string }
}

export const SVC_ORDER: ServiceSlug[] = ["social-media-management", "ads-management", "content-writing", "ai-search-optimization", "email-marketing"]

export const SVC: Record<ServiceSlug, SvcV3> = {
  "social-media-management": {
    key: "mk",
    pill: "Social media",
    a: "Show up every week",
    b: "with posts ready in one tap",
    proof: { n: "3 posts", t: "a week for Facebook, Instagram and LinkedIn, each with a branded image" },
    cards: ["Tue · Instagram post ready", "Thu · Facebook post ready", "Sat · LinkedIn post ready"],
    demo: { tab: "Social posts", ask: "Post on Instagram this week", steps: ["Read your brand and voice", "Wrote 3 posts with your logo", "Ready to publish in one tap"], res: ["Tue", "Thu", "Sat"] },
    home: { a: "I will manage", b: "your social presence.", body: "I learn your voice and write 3 branded posts a week, ready to publish in one tap." },
  },
  "ads-management": {
    key: "ad",
    pill: "Ads",
    soon: true,
    a: "Ads that reach people",
    b: "ready to buy now",
    proof: { n: "$0", t: "markup on your ad spend. It’s paid to Google and Meta directly" },
    cards: ["Paused · waiting for your OK", "Budget: never more than you set", "Cut searches that never call"],
    demo: { tab: "Ad campaigns", ask: "Get me more calls from Google", steps: ["Found the searches that already find you", "Built a campaign, paused", "Waiting for your budget OK"], res: ["11 searches", "$15/day", "Paused"] },
    home: { a: "Soon, I’ll run", b: "your paid campaigns.", body: "I’ll write your Google and Meta ads, aim them at buyers near you and keep your daily budget in check. Ads are on the Growth plan, in early access." },
  },
  "content-writing": {
    key: "ct",
    pill: "Content",
    a: "Be the answer",
    b: "when customers search",
    proof: { n: "2 posts", t: "a month on Starter, 4 on Pro, written to be quoted by AI" },
    cards: ["Draft · “Is it safe to…”", "Published to WordPress", "Topic from real searches"],
    demo: { tab: "Website content", ask: "Write this month’s blog posts", steps: ["Found what your customers search for", "Wrote 2 posts in your voice", "Ready to publish to your site"], res: ["Post 1 ready", "Post 2 ready", "WordPress"] },
    home: { a: "I will write", b: "your website content.", body: "I draft the pages, posts and FAQs that Google and AI assistants look for." },
  },
  "ai-search-optimization": {
    key: "se",
    pill: "SEO & AI search",
    a: "Get found on Google",
    b: "and in ChatGPT’s answers",
    proof: { n: "4 AIs", t: "checked for you every week: ChatGPT, Gemini, Claude, Perplexity" },
    cards: ["ChatGPT · named you", "Fixed: wrong opening hours", "Replied to a new review"],
    demo: { tab: "AI visibility", ask: "Why doesn’t ChatGPT mention me?", steps: ["Asked 4 AIs your customers’ question", "Found 1 wrong fact about you", "Wrote the fix for your site"], res: ["ChatGPT ✗", "Gemini ✓", "Fix ready"] },
    home: { a: "I will get you", b: "recommended by AI.", body: "I fix your behind-the-scenes code and track your visibility across ChatGPT, Claude, Gemini, and Perplexity." },
  },
  "email-marketing": {
    key: "em",
    pill: "Email",
    a: "Turn past customers",
    b: "into repeat customers",
    proof: { n: "Your platform", t: "your email platform sends to people who said yes, with its own unsubscribe link" },
    cards: ["Draft · “We miss you”", "In your Mailchimp", "Ready to send"],
    demo: { tab: "Email outreach", ask: "Bring past customers back", steps: ["Wrote a short note in your voice", "Put it in your email platform", "Ready for you to send"], res: ["1 email", "As a draft", "You send it"] },
    home: { a: "I will write", b: "your customer emails.", body: "I write your monthly email and put it in your email platform (Klaviyo, Mailchimp, Brevo…) ready to send, to turn one-time buyers into repeat business." },
  },
}
