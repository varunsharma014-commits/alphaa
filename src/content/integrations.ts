// /integrations pages: what Agent Winnie can do on each website platform, how to
// connect it, and exactly which permissions it asks for. Keep this honest and
// in step with src/lib/connector/* — if a connector can't do something, say so.
import type { Platform } from "@/lib/connector/types"

export const INTEGRATIONS_CHECKED = "2027-01-01"

export type Integration = {
  slug: Platform
  name: string
  status: "live" | "soon"
  metaTitle: string
  description: string
  h1: string
  h1Quiet: string
  tldr: string
  /** What Agent Winnie does there: [thing, detail]. */
  does: [string, string][]
  /** What it can't do there, and what happens instead. */
  cant: string[]
  steps: string[]
  perms: { scope: string; why: string }[]
  permsNote?: string
  faq: { q: string; a: string }[]
}

const APPROVAL =
  "Nothing goes live until you approve it in Agent Winnie. On the Pro plan you can turn on Autopilot for blog posts, which only publishes drafts that have no [placeholders] left to fill in."

export const INTEGRATIONS: Integration[] = [
  {
    slug: "wordpress",
    name: "WordPress",
    status: "live",
    metaTitle: "Agent Winnie for WordPress: AI-ready pages, schema and llms.txt",
    description:
      "Connect WordPress to Agent Winnie with a small free plugin. Agent Winnie publishes FAQ pages and blog posts, updates page titles and descriptions, and adds structured data, llms.txt and AI-crawler rules. You approve every change, and each one has Undo.",
    h1: "Agent Winnie for WordPress.",
    h1Quiet: "The fixes AI needs, published for you.",
    tldr:
      "Install the free Agent Winnie Connector plugin and paste your key. From then on, Agent Winnie publishes the fixes you approve straight to your WordPress site: FAQ pages, blog posts, page titles and descriptions, structured data, llms.txt and robots.txt rules for AI crawlers. Every change has Undo.",
    does: [
      ["FAQ pages and blog posts", "Written from your business facts and published as WordPress pages and posts, with FAQ structured data added."],
      ["Page titles and descriptions", "Updates the SEO title and meta description of a page. Works with Yoast and Rank Math, or on its own."],
      ["Structured data", "Adds your LocalBusiness schema (name, address, phone, hours, services) to your site, so AI reads your facts correctly."],
      ["llms.txt", "Serves an llms.txt at your own domain, kept current by Agent Winnie."],
      ["AI-crawler rules", "Adds robots.txt rules that let ChatGPT, Claude and Perplexity’s search crawlers in."],
      ["Faster indexing", "Tells Bing about each change through IndexNow. ChatGPT’s search draws on Bing’s index."],
    ],
    cant: [
      "If your server already has a physical robots.txt or llms.txt file, that file wins over the plugin’s. Agent Winnie spots this and tells you, and can email your web person the fix.",
      "Firewalls like Cloudflare can block AI crawlers before WordPress ever sees them. That setting lives outside WordPress, so Agent Winnie sends your web person the exact steps.",
    ],
    steps: [
      "In Agent Winnie, tap “Connect my website”, pick WordPress and download the plugin (a small zip file).",
      "In WordPress, go to Plugins → Add New → Upload Plugin, choose the zip, then Install and Activate.",
      "Open Settings → Agent Winnie, paste the key Agent Winnie gave you, and click Connect. That’s it.",
    ],
    perms: [
      { scope: "WordPress admin, once", why: "You install the plugin yourself. Agent Winnie never asks for your WordPress password." },
      { scope: "Signed requests only", why: "The plugin only accepts changes signed with your private key, so no one else can publish through it." },
      { scope: "AI-visit counts", why: "When a visitor arrives from an AI assistant, the plugin sends the assistant’s name and the page path. No cookies, no IP address, nothing about the visitor." },
    ],
    faq: [
      { q: "Do I need a developer to connect WordPress?", a: "No. If you can install a plugin, you can connect Agent Winnie. It takes about two minutes and you need to be a WordPress admin." },
      { q: "Does the plugin slow my site down?", a: "Barely. It adds a small block of structured data to your pages and a tiny inline script that only sends a note when a visitor arrives from an AI assistant. It loads no external files and sets no cookies." },
      { q: "What happens when I click Undo?", a: "Pages and posts go to WordPress’s Trash, so you can restore them there too. Titles, schema, llms.txt and robots.txt rules go back to what they were before." },
      { q: "Does it work with Yoast or Rank Math?", a: "Yes. When one of them is active, Agent Winnie writes page titles and descriptions into their fields so they keep working as before." },
      { q: "Will Agent Winnie publish without asking?", a: APPROVAL },
      { q: "How do I disconnect?", a: "In Agent Winnie, go to Settings → Website connection and click Disconnect. You can also deactivate or delete the plugin in WordPress at any time." },
    ],
  },
  {
    slug: "shopify",
    name: "Shopify",
    status: "soon",
    metaTitle: "Agent Winnie for Shopify: coming soon",
    description:
      "A one-click Agent Winnie app for Shopify is coming soon. Until then, Agent Winnie writes every fix for your Shopify site and emails your web person exactly what to change.",
    h1: "Agent Winnie for Shopify.",
    h1Quiet: "Coming soon.",
    tldr:
      "A one-click Agent Winnie app for Shopify is coming soon. You can use Agent Winnie on a Shopify site today: it writes every fix and emails your web person the exact change and where it goes.",
    does: [
      ["Today: every fix, written for you", "FAQ pages, blog posts, page titles and descriptions and structured data, written from your business facts."],
      ["Today: sent to your web person", "Agent Winnie emails the exact change and where it goes in Shopify. Their replies come to you."],
      ["Coming soon: blog posts and pages", "Published to your store once you approve them, with Undo."],
      ["Coming soon: search titles and descriptions", "Updated on your blog posts and pages, with Undo."],
    ],
    cant: [
      "Until the Shopify app is live, Agent Winnie can’t publish to Shopify by itself. Use “Email it to my web person” on any fix.",
    ],
    steps: [
      "Start with the free check at agentwinnie.ai/start and see what the AIs say about you.",
      "Approve the fixes Agent Winnie writes for your site.",
      "Tap “Email it to my web person”. When the Shopify app is live, you connect it with one click.",
    ],
    perms: [
      { scope: "read_content", why: "When the app launches: to find your blog and your existing pages and posts, so Agent Winnie publishes to the right place." },
      { scope: "write_content", why: "When the app launches: to create blog posts and pages, update their search titles and descriptions, and unpublish them again when you click Undo." },
    ],
    permsNote: "Nothing is installed on your store today. The app will have no access to your orders, customers, products, payments or theme code.",
    faq: [
      { q: "Does Agent Winnie work with Shopify?", a: "Yes, today by email: Agent Winnie writes each fix and sends your web person the exact change. A one-click Shopify app that publishes for you is coming soon." },
      { q: "When is the Shopify app coming?", a: "We’re not giving a date until it’s ready. This page will change to show the connection steps when it is." },
      { q: "What will the Shopify app be able to access?", a: "Only your online store content: blog posts and pages. It will ask for read_content and write_content and nothing else, so it won’t see orders, customers, products or payments." },
      { q: "Will Agent Winnie publish without asking?", a: "No. Nothing goes live until you approve it, and on Shopify today your web person makes each change." },
    ],
  },
  {
    slug: "webflow",
    name: "Webflow",
    status: "soon",
    metaTitle: "Agent Winnie for Webflow: coming soon",
    description:
      "A one-click Agent Winnie app for Webflow is coming soon. Until then, Agent Winnie writes every fix for your Webflow site and emails your web person exactly what to change.",
    h1: "Agent Winnie for Webflow.",
    h1Quiet: "Coming soon.",
    tldr:
      "A one-click Agent Winnie app for Webflow is coming soon. You can use Agent Winnie on a Webflow site today: it writes every fix and emails your web person the exact change and where it goes.",
    does: [
      ["Today: every fix, written for you", "FAQ pages, blog posts, page titles and descriptions and structured data, written from your business facts."],
      ["Today: sent to your web person", "Agent Winnie emails the exact change and where it goes in Webflow. Their replies come to you."],
      ["Coming soon: blog posts", "Published to your blog collection in the Webflow CMS once you approve them, with Undo."],
      ["Coming soon: page titles and descriptions", "Updated on your static pages, with Undo. They show the next time you publish in Webflow."],
    ],
    cant: [
      "Until the Webflow app is live, Agent Winnie can’t publish to Webflow by itself. Use “Email it to my web person” on any fix.",
    ],
    steps: [
      "Start with the free check at agentwinnie.ai/start and see what the AIs say about you.",
      "Approve the fixes Agent Winnie writes for your site.",
      "Tap “Email it to my web person”. When the Webflow app is live, you connect it with one click.",
    ],
    perms: [
      { scope: "Sites: read", why: "When the app launches: to find your site and its public address." },
      { scope: "CMS: read and write", why: "When the app launches: to find your blog collection, publish the posts you approve, and unpublish them on Undo." },
      { scope: "Pages: read and write", why: "When the app launches: to update a page’s SEO title and meta description, and put them back on Undo." },
    ],
    permsNote: "Nothing is installed on your Webflow site today. The app won’t be able to change your designs, site settings, forms or billing.",
    faq: [
      { q: "Does Agent Winnie work with Webflow?", a: "Yes, today by email: Agent Winnie writes each fix and sends your web person the exact change. A one-click Webflow app that publishes for you is coming soon." },
      { q: "When is the Webflow app coming?", a: "We’re not giving a date until it’s ready. This page will change to show the connection steps when it is." },
      { q: "What will the Webflow app be able to access?", a: "Items in your blog collection and the SEO title and description of your pages. It will ask for CMS read/write, Pages read/write and Sites read, and it won’t be able to change your designs, site settings or forms." },
      { q: "Will Agent Winnie publish without asking?", a: "No. Nothing goes live until you approve it, and on Webflow today your web person makes each change." },
    ],
  },
  {
    slug: "wix",
    name: "Wix",
    status: "soon",
    metaTitle: "Agent Winnie for Wix: coming soon",
    description:
      "A one-click Agent Winnie app for Wix is coming soon. Until then, Agent Winnie writes every fix for your Wix site and emails your web person exactly what to change.",
    h1: "Agent Winnie for Wix.",
    h1Quiet: "Coming soon.",
    tldr:
      "A one-click Agent Winnie app for Wix is coming soon. You can use Agent Winnie on a Wix site today: it writes every fix and emails your web person the exact change and where it goes.",
    does: [
      ["Today: every fix, written for you", "FAQ pages, blog posts, page titles and descriptions and structured data, written from your business facts."],
      ["Today: sent to your web person", "Agent Winnie emails the exact change and where it goes in Wix. Their replies come to you."],
      ["Coming soon: blog posts", "Published straight to your Wix Blog once you approve them, with Undo."],
      ["Coming soon: page titles and descriptions", "Updated on your pages and posts, with Undo."],
    ],
    cant: [
      "Until the Wix app is live, Agent Winnie can’t publish to Wix by itself. Use “Email it to my web person” on any fix.",
    ],
    steps: [
      "Start with the free check at agentwinnie.ai/start and see what the AIs say about you.",
      "Approve the fixes Agent Winnie writes for your site.",
      "Tap “Email it to my web person”. When the Wix app is live, you connect it with one click.",
    ],
    perms: [
      { scope: "None yet", why: "Nothing is installed on your Wix site today. When the app launches, it will ask only for what it needs to publish blog posts and update page titles, and this page will list each permission." },
    ],
    faq: [
      { q: "Does Agent Winnie work with Wix?", a: "Yes, today by email: Agent Winnie writes each fix and sends your web person the exact change. A one-click Wix app that publishes for you is coming soon." },
      { q: "When is the Wix app coming?", a: "We’re not giving a date until it’s ready. This page will change to show the connection steps and permissions when it is." },
      { q: "Can your team make the changes on my Wix site for me?", a: "No. Agent Winnie writes each approved change and emails your web person exactly what to change and where it goes in Wix." },
      { q: "Will Agent Winnie publish without asking?", a: "No. Nothing goes live until you approve it, and on Wix today your web person makes each change." },
    ],
  },
]

export const getIntegration = (slug: string) => INTEGRATIONS.find((i) => i.slug === slug)
