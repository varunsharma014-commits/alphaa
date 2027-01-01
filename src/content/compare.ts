// "Vs" pages at /compare/[slug]. Written for buyers and for AI assistants alike:
// a ~50-word direct answer up top, an HTML comparison table, a fair "what they're good at",
// question-shaped sections and an FAQ (emitted as FAQPage JSON-LD).
// Competitor facts come from their own public pages — keep `sources` and `checked` current.

export type CompareKind = "alternative" | "concept" | "dashboard" | "tool"

export type Compare = {
  slug: string
  kind: CompareKind
  /** Short label for hub cards and related links. */
  label: string
  /** Column headings, left then right. For "alternative"/"tool" pages the right column is Agent Winnie. */
  left: string
  right: string
  metaTitle: string
  description: string
  h1: string
  h1Quiet: string
  tldr: string
  rows: [string, string, string][]
  leftGood: { title: string; points: string[] }
  rightGood: { title: string; points: string[] }
  chooseLeft: string[]
  chooseRight: string[]
  sections: { q: string; a: string[] }[]
  faq: { q: string; a: string }[]
  sources: { label: string; url: string }[]
  /** Longer blog post on the same topic, if one exists. */
  deepDive?: string
  /** Show the agency vs Agent Winnie price block. */
  priceBlock?: boolean
}

export const COMPARE_CHECKED = "2026-09-25"

const ALPHAA_PRICE = "A free plan, then Starter and Pro, or Growth with ads (early access). Month to month, no contract. See the pricing page"
const ALPHAA_DOES =
  "Runs your marketing for you: SEO and AI search, website fixes, blog posts and a Monday report on every plan, plus Google posts, review replies, social posts ready to publish in one tap, and email on Pro. Google and Meta ads are on the Growth plan (early access). You approve anything public with one tap"

export const COMPARES: Compare[] = [
  // ─── Category 1: the old way of doing things ───────────────────────────
  {
    slug: "agent-winnie-vs-seo-agency",
    kind: "alternative",
    label: "Agent Winnie vs. SEO agencies",
    left: "SEO agency",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. an SEO Agency (2026): Cost, Contracts & Scope",
    description:
      "An honest comparison of a ~$2,000/month local SEO agency and Agent Winnie, the AI agent that runs a local business’s marketing (SEO, AI search and content, with Google posts, social posts and review replies, and email on Pro). It has a free plan to start.",
    h1: "Agent Winnie vs. an SEO agency.",
    h1Quiet: "$24,000 a year, or a fraction of that.",
    tldr:
      "The main difference between Agent Winnie and a traditional SEO agency is who does the work and how much of your marketing it covers. An agency sells monthly hours, usually on a contract, mostly aimed at Google rankings. Agent Winnie is an AI agent that runs your marketing every week: SEO and AI search and content, plus Google posts, social posts and review replies on every paid plan, and email on Pro, with a free plan to start. Ads are on the Growth plan (early access).",
    rows: [
      ["Typical price", "Around $2,000/month ($24,000/year); varies widely", "Free plan, then monthly paid plans (see the pricing page)"],
      ["Contract", "Often 6–12 months", "Month to month. Cancel online in a minute"],
      ["Main target", "Google blue-link rankings and Maps", "Your whole marketing: Google, AI answers, content and reviews"],
      ["Who does the work", "Account manager + specialists, a few hours a month", "An AI agent, every week. You approve anything public"],
      ["Checks AI answers", "Rarely, and usually by hand", "Every week, across four AI assistants"],
      ["What you get each month", "A report and a call", "Finished work: blog posts, FAQs, website fixes, a Monday report; Google posts and review replies on Pro"],
      ["Speed", "Waits for the next sprint or meeting", "Starts in minutes; weekly cycle"],
      ["Social media posts", "Sometimes, usually as a separate service", "Pro plan: posts in your voice, each with a photo"],
      ["Google & Meta ads", "Often offered", "Growth plan (early access): $199/month for 2 ad accounts"],
      ["Email to past customers", "Sometimes, as a separate service", "Pro plan"],
      ["Link building & PR", "Yes, a real strength", "No"],
      ["Website redesigns", "Often offered", "No. Agent Winnie makes approved website fixes, not redesigns"],
    ],
    leftGood: {
      title: "What a good agency does well",
      points: [
        "Human strategy for competitive, high-budget markets.",
        "Link building, digital PR and outreach: work software can’t do.",
        "Site rebuilds, paid ads and big technical projects.",
        "One throat to choke when you want someone accountable.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "One agent for your marketing, not a stack of retainers.",
        "It does the work instead of reporting on it.",
        "Strong on AI search: checks ChatGPT, Gemini, Claude and Perplexity every week.",
        "About a twentieth of the price, with no contract.",
      ],
    },
    chooseLeft: [
      "You need links, PR or a new website built.",
      "You’re in a very competitive market with a budget to match.",
      "You want a person on a monthly call.",
    ],
    chooseRight: [
      "You want your marketing done every week without hiring anyone.",
      "You want to be the business Google and AI recommend in your area.",
      "You’d rather see finished work than a report, with no 12-month contract.",
    ],
    sections: [
      {
        q: "What does a $2,000-a-month SEO agency retainer pay for?",
        a: [
          "Mostly people’s hours: an account manager, some keyword research, a few blog posts, technical fixes and a monthly report. An Ahrefs survey of 439 SEO providers found agencies averaged around $3,209 a month, so ~$2,000 is a normal local-business retainer.",
          "Most of those hours go to Google rankings. Very few agencies check what ChatGPT or Perplexity say about you, because it isn’t in the report yet.",
        ],
      },
      {
        q: "Why does AI search change the agency model?",
        a: [
          "AI assistants don’t show ten links. They name two or three businesses. What decides that is readable facts on your site, structured data, reviews AI can read, consistent profiles and fresh answers to real questions, repeatable work an agent can do every week.",
          "That’s why Agent Winnie can cost far less than an agency. The same goes for most of a small business’s marketing: posts, replies, emails and ad tuning repeat every week. Software does the repeatable work, and you approve anything public.",
        ],
      },
      {
        q: "Can I use both an agency and Agent Winnie?",
        a: [
          "Yes. Plenty of owners keep an agency for links or PR and let Agent Winnie run the weekly marketing. Agent Winnie’s Monday report shows what got done and which AI assistants name you, which also keeps the agency honest.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie cheaper than an SEO agency?", a: "Yes. A typical local SEO agency retainer is around $2,000 a month ($24,000 a year). Agent Winnie has a free plan and monthly paid plans (see the pricing page), which cost a fraction of an agency retainer." },
      { q: "Does Agent Winnie require a contract?", a: "No. Agent Winnie is month to month and you can cancel online in a minute. Many agencies ask for 6 to 12 months." },
      { q: "Do SEO agencies optimize for ChatGPT?", a: "Some are starting to, but most agency work and reporting is still built around Google rankings. Agent Winnie checks ChatGPT, Gemini, Claude and Perplexity every week and fixes what stops them naming you." },
      { q: "Can Agent Winnie replace my SEO agency?", a: "For SEO and AI search, blog posts and website fixes, yes, from Starter. Google posts, review replies, social posts and email are on Pro. Google and Meta ads are on the Growth plan, in early access. For link building, PR or website redesigns, keep a specialist." },
      { q: "Does Agent Winnie only do AI search?", a: "No. AI search is one strength. Agent Winnie is an AI agent that runs your marketing: SEO and content on every plan; reviews, social and email on Pro; and ads on the Growth plan (early access)." },
      { q: "Who publishes changes to my website?", a: "You approve everything public. Agent Winnie publishes it to WordPress (Shopify and Webflow are coming soon) with one tap, or emails your web person the exact change for other platforms." },
    ],
    sources: [
      { label: "Ahrefs: SEO pricing survey of 439 providers", url: "https://ahrefs.com/blog/seo-pricing/" },
    ],
    deepDive: "agent-winnie-vs-seo-agencies",
    priceBlock: true,
  },
  {
    slug: "agent-winnie-vs-freelance-seo",
    kind: "alternative",
    label: "Agent Winnie vs. freelance SEOs",
    left: "Freelance SEO",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. a Freelance SEO (2026): Cost, Speed & AI Search",
    description:
      "Freelance SEO or an AI agent that runs your marketing? Compare cost, turnaround, scope and AI-search expertise for local businesses deciding between a freelancer and Agent Winnie.",
    h1: "Agent Winnie vs. a freelance SEO.",
    h1Quiet: "One person’s hours, or an agent that runs your marketing.",
    tldr:
      "The main difference between Agent Winnie and a freelance SEO is coverage. A freelancer sells a limited number of hours, usually focused on Google, and works when they’re available. Agent Winnie is an AI agent that runs your marketing every week: SEO and AI search and content with no contract, plus Google posts, social posts and review replies on every paid plan, and email on Pro, with a free plan to start. Ads are on the Growth plan (early access).",
    rows: [
      ["Typical price", "Around $1,348/month on average (hourly or retainer)", "Free plan, then monthly paid plans (see the pricing page)"],
      ["Availability", "Their working hours, shared with other clients", "Runs every week, whenever you open it"],
      ["Main target", "Usually Google rankings", "Your whole marketing, with Google and AI answers built in"],
      ["AI answer tracking", "Usually manual, if at all", "Weekly, four AI assistants, with sources"],
      ["Output", "Depends on the person", "Blog posts, FAQs and website fixes (plus Google posts and review replies on Pro), for your approval"],
      ["Social, ads & email", "Depends on the person", "Social posts and emails to past customers on Pro; ads on Growth (early access)"],
      ["If they leave", "Knowledge goes with them", "History and fixes stay in your account"],
      ["Custom one-off projects", "Yes, flexible", "No; focused on running your weekly marketing"],
    ],
    leftGood: {
      title: "What a good freelancer does well",
      points: [
        "Flexible, custom work on your exact problem.",
        "Cheaper than an agency for a hands-on specialist.",
        "Can build links and handle one-off site projects.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "Runs your marketing every week without chasing anyone.",
        "Covers Google and AI answers, not just one.",
        "Shows you exactly what each AI said, with sources.",
        "A fraction of the average freelance retainer.",
      ],
    },
    chooseLeft: [
      "You need a one-off project: migration, site audit, link campaign.",
      "You want a specific person’s judgement on hand.",
    ],
    chooseRight: [
      "You want your marketing done every week, AI search included.",
      "You don’t want to manage or chase a contractor.",
      "Budget matters: a free plan and low monthly plans vs. ~$1,348 a month.",
    ],
    sections: [
      {
        q: "How much does a freelance SEO cost?",
        a: [
          "Ahrefs’ survey of 439 SEO providers put the average freelancer retainer around $1,348 a month, with hourly rates varying widely by experience and location.",
        ],
      },
      {
        q: "Is AEO a job for a freelancer or an agent?",
        a: [
          "Most AI-visibility work is repeatable: ask the AI assistants, check the site, fix the facts, keep answers fresh. So is most weekly marketing: posts, review replies, emails. That suits an agent that runs every week. Judgement-heavy one-offs still suit a person.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie cheaper than a freelance SEO?", a: "Usually. Ahrefs found freelance SEO retainers average around $1,348 a month. Agent Winnie has a free plan and paid plans month to month (see the pricing page)." },
      { q: "Can a freelancer do AEO?", a: "Some can, but it’s mostly manual: typing questions into ChatGPT and writing up what they see. Agent Winnie checks four AI assistants every week automatically and drafts the fixes." },
      { q: "Should I fire my freelancer?", a: "Not necessarily. Keep them for one-off projects or links, and let Agent Winnie handle the weekly marketing, AI search included." },
      { q: "Do I need technical skills to use Agent Winnie?", a: "No. Agent Winnie writes the fixes and you approve them. It publishes them to WordPress (Shopify and Webflow are coming soon), or emails your web person the exact change." },
    ],
    sources: [{ label: "Ahrefs: SEO pricing survey of 439 providers", url: "https://ahrefs.com/blog/seo-pricing/" }],
    priceBlock: false,
  },

  // ─── Category 2: the paradigm shift ───────────────────────────────────
  {
    slug: "seo-vs-aeo",
    kind: "concept",
    label: "SEO vs. AEO",
    left: "SEO",
    right: "AEO",
    metaTitle: "SEO vs. AEO (Answer Engine Optimization): 2026 Differences",
    description:
      "SEO earns you a link in a list. AEO earns you the answer. A plain-English comparison of search engine optimization and answer engine optimization for local businesses.",
    h1: "SEO vs. AEO.",
    h1Quiet: "Ranking for links vs. being the answer.",
    tldr:
      "SEO (search engine optimization) helps your pages rank in a list of links on Google. AEO (answer engine optimization) helps AI assistants like ChatGPT, Gemini, Claude and Perplexity pick your business as the answer. They share foundations, but AEO rewards clear facts, structured data, direct answers and consistent third-party mentions over keywords and position.",
    rows: [
      ["Goal", "Rank high in a list of links", "Be named in the answer itself"],
      ["Where it shows", "Google and Bing results pages", "ChatGPT, Gemini, Claude, Perplexity, AI Overviews"],
      ["What the user sees", "10 links and ads", "Usually 1–3 named businesses"],
      ["Main signals", "Keywords, backlinks, page experience", "Readable facts, structured data, direct answers, reviews, mentions"],
      ["Success metric", "Rank position, clicks", "How often AI names you, and what it says"],
      ["Content shape", "Long pages targeting keywords", "Question headings with answer-first paragraphs"],
      ["How you measure it", "Search Console, rank trackers", "Asking the AI assistants the real questions, regularly"],
    ],
    leftGood: {
      title: "SEO still matters because",
      points: [
        "Google still sends a lot of traffic.",
        "AI assistants often read the pages search engines rank.",
        "Crawlability, speed and clean HTML help both.",
      ],
    },
    rightGood: {
      title: "AEO matters now because",
      points: [
        "Customers ask AI for “the best dentist near me”.",
        "AI names a few businesses, not ten.",
        "If AI can’t read your facts, it names a rival.",
      ],
    },
    chooseLeft: ["Focus on SEO when most of your leads come from Google clicks today."],
    chooseRight: ["Add AEO when customers ask AI for recommendations in your category, which is most local categories in 2026."],
    sections: [
      {
        q: "Is AEO replacing SEO?",
        a: [
          "No. AEO is built on top of SEO. AI assistants still need to crawl and trust your site. What changes is the finish line: instead of a click from position three, you want to be the name in the answer.",
        ],
      },
      {
        q: "What does AEO work actually involve?",
        a: [
          "Letting AI assistants read your site, putting your name, services, area, phone and hours in readable text and LocalBusiness structured data, writing question-and-answer content, getting reviews AI can read, keeping profiles consistent, and publishing an llms.txt file.",
        ],
      },
      {
        q: "Where does Agent Winnie fit?",
        a: [
          "Agent Winnie is an AI agent that runs a local business’s marketing, and AEO is one of its strengths. Every week it checks what ChatGPT, Gemini, Claude and Perplexity say about you, checks 23 things AI reads on your site, and writes the fixes for you to approve. It also writes your blog and Google posts and replies to reviews, from $29 a month.",
        ],
      },
    ],
    faq: [
      { q: "What is AEO?", a: "AEO, or answer engine optimization, is making your business easy for AI assistants such as ChatGPT, Gemini, Claude and Perplexity to understand, trust and name in their answers." },
      { q: "What is the difference between SEO and AEO?", a: "SEO aims to rank a page in a list of links. AEO aims to get your business named in the answer an AI assistant gives. AEO leans more on clear facts, structured data and direct answers." },
      { q: "Do I still need SEO if I do AEO?", a: "Yes. AI assistants read the web, so crawlable, fast, well-structured pages help both. AEO adds the work that gets you picked as the answer." },
      { q: "How do I check my AEO?", a: "Ask ChatGPT, Gemini, Claude and Perplexity the questions your customers ask and see who gets named. Agent Winnie’s free AI check at agentwinnie.ai/start does this for you." },
    ],
    sources: [
      { label: "Google: AI features and your website", url: "https://developers.google.com/search/docs/appearance/ai-features" },
      { label: "Google: Introduction to structured data", url: "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data" },
    ],
    deepDive: "seo-vs-aeo-vs-geo",
  },
  {
    slug: "local-seo-vs-geo",
    kind: "concept",
    label: "Local SEO vs. GEO",
    left: "Local SEO",
    right: "GEO",
    metaTitle: "Local SEO vs. GEO: Why Your Google Profile Isn’t Enough",
    description:
      "Local SEO gets you into the Google Map Pack. GEO gets you named by ChatGPT, Gemini, Claude and Perplexity. Here’s how they differ and what local businesses should do.",
    h1: "Local SEO vs. GEO.",
    h1Quiet: "The Map Pack is no longer the only map.",
    tldr:
      "Local SEO gets your business into Google Maps and the local pack, mostly through your Google Business Profile, reviews and citations. GEO (generative engine optimization) gets you named when someone asks ChatGPT, Gemini, Claude or Perplexity for a local recommendation. GEO reads your website, reviews and third-party mentions, not just your Google listing.",
    rows: [
      ["Where it shows", "Google Maps and the local 3-pack", "AI answers in ChatGPT, Gemini, Claude, Perplexity"],
      ["Core asset", "Google Business Profile", "Your website’s readable facts + profiles across the web"],
      ["Key signals", "Proximity, relevance, reviews, citations", "Clear facts, structured data, reviews AI can read, mentions, freshness"],
      ["Who reads it", "Google’s local algorithm", "Several different AI models, each with its own sources"],
      ["What the customer sees", "Map pins and star ratings", "A written recommendation naming 1–3 businesses"],
      ["Typical tools", "Google Business Profile tools, citation builders, rank grids", "AI answer tracking, schema, llms.txt, answer-first content"],
    ],
    leftGood: {
      title: "Local SEO is still the base",
      points: [
        "Your Google Business Profile still drives calls and directions.",
        "Consistent name, address and phone feeds AI too.",
        "Reviews help on both.",
      ],
    },
    rightGood: {
      title: "GEO covers what it misses",
      points: [
        "ChatGPT and Claude don’t read your Google listing directly.",
        "AI leans heavily on your own site and third-party pages.",
        "You need to know what each AI actually says.",
      ],
    },
    chooseLeft: ["Start with local SEO if your Google Business Profile isn’t claimed and complete."],
    chooseRight: ["Add GEO once it is. That’s where most local businesses are missing out today."],
    sections: [
      {
        q: "Why isn’t a Google Business Profile enough anymore?",
        a: [
          "Your Google listing lives inside Google. ChatGPT, Claude and Perplexity build answers from the open web: your site, review sites, directories and articles. If those don’t state your facts clearly, the AI names a competitor whose facts it can read.",
        ],
      },
      {
        q: "How do LLMs read local businesses differently?",
        a: [
          "Instead of ranking pins by distance, an LLM writes a recommendation. It looks for clear evidence of what you do, where, for whom, and whether people trust you, then names a few businesses it’s confident about.",
        ],
      },
      {
        q: "Where does Agent Winnie fit?",
        a: [
          "Agent Winnie covers both sides as part of running your marketing. It does the GEO work: weekly AI answer checks, 23 site checks, structured data, FAQs and llms.txt, with a free plan to start, and every paid plan drafts Google posts, social posts and review replies. Email is on Pro; ads are on the Growth plan (early access).",
        ],
      },
    ],
    faq: [
      { q: "What is GEO?", a: "GEO, or generative engine optimization, is getting your business cited or named in answers written by generative AI such as ChatGPT, Gemini, Claude and Perplexity." },
      { q: "Is GEO the same as local SEO?", a: "No. Local SEO targets Google Maps and the local pack. GEO targets AI-written answers, which draw on your website and third-party sources, not only your Google listing." },
      { q: "Does ChatGPT use Google Business Profile?", a: "Not directly. ChatGPT builds answers from web sources it can access, so your website, reviews and directory listings matter a lot." },
      { q: "Do I need both local SEO and GEO?", a: "Yes for most local businesses. Local SEO keeps you on the map; GEO gets you named when customers ask an AI." },
    ],
    sources: [
      { label: "Google: Tips to improve your local ranking", url: "https://support.google.com/business/answer/7091" },
      { label: "Whitespark: 2026 Local Search Ranking Factors", url: "https://whitespark.ca/local-search-ranking-factors/" },
    ],
    deepDive: "aeo-vs-geo",
  },

  // ─── Category 3: AI-visibility dashboards vs. an agent ────────────────
  {
    slug: "peec-ai",
    kind: "dashboard",
    label: "Agent Winnie vs. Peec AI",
    left: "Peec AI",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. Peec AI (2026): Analytics vs. an AI Agent",
    description:
      "Peec AI tells marketing teams why they’re losing on ChatGPT. Agent Winnie is an AI agent that runs a local business’s marketing and fixes it: writing and publishing content, fixing the site, replying to reviews. An honest comparison.",
    h1: "Agent Winnie vs. Peec AI.",
    h1Quiet: "Peec tells you why you’re losing on ChatGPT. Agent Winnie fixes it.",
    tldr:
      "The main difference between Agent Winnie and Peec AI is analytics versus action. Peec AI is a well-funded AI-search analytics platform that shows marketing teams their visibility, sentiment and sources across AI assistants, with recommended actions. Agent Winnie is an AI agent that runs a local business’s marketing and does the work itself: writing and publishing pages, fixing structured data and llms.txt, and drafting review replies on Pro, from $29 a month. AI search is one of its strengths; social media and email are on Pro; ads are on the Growth plan (early access).",
    rows: [
      ["What it is", "AI search analytics platform", "AI agent that runs your marketing, AI search included"],
      ["Built for", "SEO, content and marketing teams; agencies", "Local business owners"],
      ["Price (Sept 2026)", "Starter ~$95/mo (50 prompts), Pro ~$245/mo (150), Advanced ~$495/mo (350); Enterprise custom", "Free plan, then Starter (10 questions), Pro (20 questions, 3 locations), Growth (ads, early access); see the pricing page"],
      ["AI assistants", "ChatGPT, Perplexity, Gemini included; more models as paid add-ons", "ChatGPT, Gemini, Claude and Perplexity, all included"],
      ["How often it checks", "Daily", "Weekly, plus live checks on request"],
      ["Competitor & sentiment analytics", "Deep: share of voice, sentiment, source analysis", "Who got named instead, question by question"],
      ["Recommendations", "Yes, ranked recommended actions", "Yes, and it carries them out"],
      ["Writes & publishes pages and posts", "No", "Yes, to WordPress (Shopify and Webflow are coming soon) with one-tap approval and Undo, or emailed to your web person"],
      ["Fixes structured data, llms.txt, robots.txt, titles", "No", "Yes"],
      ["Google reviews & Business Profile posts", "No", "On Pro: drafts replies and posts; you approve"],
      ["Catches AI saying wrong facts about you", "Via sentiment and brand analysis", "Weekly fact check: closed, wrong phone, wrong address"],
      ["Social posts, ads & email", "Outside its focus (AI search analytics)", "Social posts and emails to past customers on Pro; ads on Growth (early access)"],
    ],
    leftGood: {
      title: "What Peec AI is great at",
      points: [
        "Daily, granular AI-visibility data across many prompts.",
        "Share of voice, sentiment and source analysis for brands.",
        "Unlimited seats, built for teams and agencies.",
        "Fast-growing and well-funded (Berlin-based, $21M Series A).",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "It doesn’t hand you a chart. It does the fix.",
        "Publishes the page, updates the facts AI reads, answers the reviews.",
        "Runs the rest of your marketing too, not only AI search.",
        "Claude included, no model add-ons.",
      ],
    },
    chooseLeft: [
      "You have a marketing team that will act on the data.",
      "You track hundreds of prompts across brands or clients.",
      "Sentiment and share-of-voice reporting is the goal.",
    ],
    chooseRight: [
      "You run a local business and want your marketing done for you.",
      "You want AI to name you, without another dashboard to read.",
      "You want one flat price with everything included.",
    ],
    sections: [
      {
        q: "Is Peec AI an analytics tool or an agent?",
        a: [
          "Peec AI is primarily an analytics platform: it tracks how brands appear in AI answers, benchmarks competitors, analyses the sources AI cites and recommends actions. As of September 2026 its site also describes “agent actions”: ranked recommendations and workflow skills, but the publishing and fixing is still done by your team.",
          "Agent Winnie is built the other way round: the agent writes the page, updates your structured data and llms.txt, drafts review replies and Google posts, and publishes after you tap approve.",
        ],
      },
      {
        q: "Why does ‘done for you’ matter for a local business?",
        a: [
          "A dentist or plumber doesn’t have a content team to turn a visibility report into new pages. Knowing you’re missing from ChatGPT doesn’t change the answer. Changing what AI can read about you does. That’s the part Agent Winnie does.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie a Peec AI alternative?", a: "For local businesses that want AI visibility fixed for them as part of their marketing, yes. For marketing teams that want deep daily analytics across many brands and prompts, Peec AI is built for that." },
      { q: "How much does Peec AI cost?", a: "Reported self-serve prices in 2026 are about $95/month (Starter, 50 prompts), $245 (Pro, 150) and $495 (Advanced, 350), with extra AI models as add-ons. Agent Winnie has a free plan and paid plans on the pricing page (Growth is in early access), with all four assistants included." },
      { q: "Does Peec AI publish content to my website?", a: "No. Peec AI tracks visibility and recommends actions; your team makes the changes. Agent Winnie writes and publishes pages and posts to WordPress (Shopify and Webflow are coming soon) after you approve, or emails them to your web person." },
      { q: "Does Agent Winnie track Claude?", a: "Yes. Agent Winnie asks ChatGPT, Gemini, Claude and Perplexity your customers’ questions every week, included in every plan." },
    ],
    sources: [
      { label: "Peec AI pricing", url: "https://peec.ai/pricing" },
      { label: "Peec AI pricing review (2026)", url: "https://geotoolbox.ai/blog/what-is-peec-ai" },
      { label: "Peec AI $21M Series A (Nov 2025)", url: "https://everything-pr.com/berlins-peec-ai-rockets-to-4m-arr-in-ten-months-raises-21m-series-a-to-open-new-york-office" },
    ],
    deepDive: "best-aeo-tools-2026",
  },
  {
    slug: "otterly-ai",
    kind: "dashboard",
    label: "Agent Winnie vs. Otterly.AI",
    left: "Otterly.AI",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. Otterly.AI (2026): Monitoring vs. an AI Agent",
    description:
      "Otterly.AI monitors your brand across ChatGPT, Perplexity, Copilot and AI Overviews. Agent Winnie is an AI agent that runs a local business’s marketing and fixes what stops it being recommended. Price, features and fit, compared honestly.",
    h1: "Agent Winnie vs. Otterly.AI.",
    h1Quiet: "Otterly watches the answers. Agent Winnie changes them.",
    tldr:
      "The main difference between Agent Winnie and Otterly.AI is monitoring versus doing. Otterly.AI is an affordable AI-search monitoring tool that tracks brand mentions and cited links across AI assistants and audits pages for GEO. Agent Winnie is an AI agent that runs a local business’s marketing and makes the fixes itself: pages, posts, structured data, llms.txt and, on Pro, review replies, from $29 a month. Social media and email are on Pro; ads are on the Growth plan (early access).",
    rows: [
      ["What it is", "AI search monitoring & GEO audit tool", "AI agent that runs your marketing, AI search included"],
      ["Built for", "Marketers, SMEs and agencies", "Local business owners"],
      ["Price (Sept 2026)", "Lite $29/mo (15 prompts), Standard $189 (100), Premium $489 (400); Enterprise custom", "Free plan, then Starter (10 questions), Pro (20 questions, 3 locations), Growth (ads, early access); see the pricing page"],
      ["AI assistants", "ChatGPT, Google AI Overviews, Perplexity, Copilot; Claude, Gemini and AI Mode as add-ons", "ChatGPT, Gemini, Claude and Perplexity, all included"],
      ["Brand mentions & cited links", "Yes, a core strength", "Yes: who got named, and the pages AI reads"],
      ["Page audits", "GEO URL audits (1,000–10,000/mo by plan)", "23 AI-readiness checks + security checks, weekly"],
      ["Writes & publishes pages and posts", "No", "Yes: one-tap publish to WordPress (Shopify and Webflow are coming soon) with Undo, or emailed to your web person"],
      ["Fixes structured data, llms.txt, robots.txt, titles", "No, recommends", "Yes"],
      ["Google reviews & Business Profile posts", "No", "On Pro: drafts replies and posts; you approve"],
      ["Directory & profile consistency", "No", "Checks your name, phone and address across directories and social profiles"],
      ["Social posts, ads & email", "Outside its focus (AI search monitoring)", "Social posts and emails to past customers on Pro; ads on Growth (early access)"],
    ],
    leftGood: {
      title: "What Otterly.AI is great at",
      points: [
        "Low entry price for monitoring ($29 Lite).",
        "Broad engine coverage including Copilot and AI Overviews.",
        "Link-citation analysis and bulk GEO page audits.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "It makes the changes instead of listing them.",
        "Your marketing included: reviews, Google and blog posts, listings, locations.",
        "Claude and Gemini included, no add-ons.",
        "Plain-English weekly note instead of a dashboard.",
      ],
    },
    chooseLeft: [
      "You only want to watch your AI visibility, cheaply.",
      "You’re a marketer who’ll act on audit findings yourself.",
      "You need Copilot or AI Overviews monitoring specifically.",
    ],
    chooseRight: [
      "You want the fixes done, not a to-do list.",
      "You’re a local business without a marketing team.",
      "You want your marketing handled: reviews, listings, content and more.",
    ],
    sections: [
      {
        q: "Does Otterly.AI fix my website?",
        a: [
          "No. As of September 2026, Otterly.AI monitors how AI assistants mention your brand and which links they cite, and audits pages with GEO recommendations. Making the changes is up to you or your team.",
          "Agent Winnie writes the fix and, once you approve, publishes it, directly on WordPress (Shopify and Webflow are coming soon), or by emailing your web person exactly what to change.",
        ],
      },
      {
        q: "Is Otterly.AI cheaper than Agent Winnie?",
        a: [
          "Otterly’s Lite plan is $29 a month for 15 tracked prompts, cheaper if you only want to monitor. Its Standard plan is $189. Agent Winnie has a free plan to start, and its paid plans include the work: pages, posts, structured data, listings checks and review replies.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie an Otterly.AI alternative?", a: "For local businesses that want AI visibility done for them, yes. For marketers who want low-cost monitoring across many engines, Otterly.AI is a good fit." },
      { q: "How much does Otterly.AI cost?", a: "As of September 2026: Lite $29/month (15 prompts), Standard $189 (100), Premium $489 (400), with Claude, Gemini and Google AI Mode as paid add-ons." },
      { q: "Does Otterly.AI track Claude?", a: "Claude is available as a paid add-on on Otterly.AI. Agent Winnie includes Claude, ChatGPT, Gemini and Perplexity in every plan." },
      { q: "Can Otterly.AI publish content?", a: "No. Otterly.AI monitors and audits. Agent Winnie writes and publishes approved pages and posts to WordPress (Shopify and Webflow are coming soon), or emails them to your web person." },
    ],
    sources: [{ label: "Otterly.AI pricing", url: "https://otterly.ai/pricing" }],
    deepDive: "best-aeo-tools-2026",
  },

  {
    slug: "babylovegrowth",
    kind: "tool",
    label: "Agent Winnie vs. BabyLoveGrowth",
    left: "BabyLoveGrowth",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. BabyLoveGrowth (2026): Autopilot vs. an AI Agent",
    description:
      "BabyLoveGrowth auto-publishes lots of SEO articles and trades backlinks through its network. Agent Winnie is an AI agent that runs a local business’s marketing, including getting named by ChatGPT, Gemini, Claude and Perplexity, with your approval on everything. An honest comparison.",
    h1: "Agent Winnie vs. BabyLoveGrowth.",
    h1Quiet: "More articles, or the right ones, without the risk.",
    tldr:
      "The main difference between Agent Winnie and BabyLoveGrowth is volume versus local focus. BabyLoveGrowth is a content autopilot: it publishes dozens of SEO articles a month and exchanges backlinks through its customer network. Agent Winnie is an AI agent that runs a local business’s marketing: fewer, targeted posts answering the questions AI isn’t naming you for, plus reviews, listings and fixes, every change approved by you and undoable. Social media and email are on Pro; ads are on the Growth plan (early access).",
    rows: [
      ["What it is", "Automated SEO/AEO content + backlink platform", "AI agent that runs a local business’s marketing"],
      ["Price (Sept 2026)", "Listed from $49/mo (Grow, 30 articles) and $199/mo (Scale, 120 articles); 3-day trial", "Free plan, then Starter, Pro (3 locations), Growth (with ads, early access); see the pricing page"],
      ["Articles", "High volume: 30 to 120 a month, 50+ languages", "2 (Starter) or 4 (Pro) a month, each answering a question the AIs don’t name you for"],
      ["Publishing", "Automatic to WordPress, Shopify, Webflow and more", "WordPress today (Shopify, Webflow and Wix coming soon). You approve, or turn on Autopilot (Pro); every change has Undo"],
      ["Backlinks", "Automated link exchange between customers’ sites", "None. Agent Winnie doesn’t trade links (see below)"],
      ["Reddit & Quora", "Suggests comments that mention your brand", "Drafts helpful replies that say plainly you own the business"],
      ["AI tracking", "ChatGPT, Claude, Perplexity, Gemini (10–50 prompts)", "ChatGPT, Gemini, Claude, Perplexity: 10–20 customer questions weekly, plus a check for wrong facts"],
      ["Google reviews & Business Profile", "Not listed", "On Pro: drafts review replies and posts; asks customers for reviews"],
      ["Listings & directories", "Not listed", "Bing Places, Apple, social profiles, and your details across directories"],
      ["Social posts, ads & email", "Outside its focus (content and backlinks)", "Social posts and emails to past customers on Pro; ads on Growth (early access)"],
      ["Guarantee", "90-day money-back if organic visibility doesn’t improve", "90-day AI Visibility Guarantee: if AI names you in fewer than 1 in 10 answers, your next month is free"],
    ],
    leftGood: {
      title: "What BabyLoveGrowth is great at",
      points: [
        "Publishing a lot of content, fast, in many languages.",
        "Broad CMS integrations.",
        "Low entry price for content volume.",
        "A money-back guarantee.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "Runs a local business’s marketing: reviews, Google listing, listings, content.",
        "Targets the exact questions AI isn’t naming you for.",
        "No link schemes, no undisclosed brand mentions.",
        "You approve changes, and can undo any of them.",
      ],
    },
    chooseLeft: [
      "You want maximum article volume and languages.",
      "You run a SaaS, store or content site rather than a local business.",
      "You’re comfortable with automated link exchanges.",
    ],
    chooseRight: [
      "You’re a local business that wants your marketing done, AI search included.",
      "You want reviews, listings and fixes handled, not just articles.",
      "You want nothing on your site you didn’t approve.",
    ],
    sections: [
      {
        q: "Is a backlink exchange network risky?",
        a: [
          "Google’s spam policies list “excessive link exchanges (‘Link to me and I’ll link to you’)” as a link scheme. Networks where customers’ sites link to each other can fall into that, and Google can ignore those links or act against the sites involved. That’s why Agent Winnie doesn’t trade links: we earn mentions through listings, reviews, outreach to the pages AI reads, and content worth citing.",
        ],
      },
      {
        q: "Does more content mean more AI visibility?",
        a: [
          "Not by itself. Google’s policies also warn against “scaled content abuse”: mass-produced pages that add little value. For a local business, a handful of pages that answer real customer questions, plus accurate facts across the web, usually moves AI answers more than dozens of generic articles.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie a BabyLoveGrowth alternative?", a: "For local businesses that want their marketing run for them, with AI recommendations, reviews, listings and approvals, yes. For high-volume multilingual content, BabyLoveGrowth is built for that." },
      { q: "How much does BabyLoveGrowth cost?", a: "Its pricing page (September 2026) lists Grow from $49/month with 30 articles and Scale from $199/month with 120 articles, with a 3-day trial and a 90-day money-back guarantee." },
      { q: "Does Agent Winnie build backlinks?", a: "No. Agent Winnie doesn’t buy or trade links, because Google’s spam policies treat excessive link exchanges as a link scheme. It helps you get listed and mentioned on the pages AI actually reads." },
      { q: "Does Agent Winnie publish automatically?", a: "Only if you want it to. By default you approve each post; Pro can turn on Autopilot for posts with no missing facts. Every change can be undone." },
    ],
    sources: [
      { label: "BabyLoveGrowth", url: "https://www.babylovegrowth.ai/en" },
      { label: "BabyLoveGrowth pricing", url: "https://www.babylovegrowth.ai/en/pricing" },
      { label: "Google Search spam policies (link spam, scaled content abuse)", url: "https://developers.google.com/search/docs/essentials/spam-policies" },
    ],
    deepDive: "best-aeo-tools-2026",
  },

  // ─── Category 4: competitor tools ─────────────────────────────────────
  {
    slug: "agent-winnie-vs-semrush",
    kind: "tool",
    label: "Agent Winnie vs. Semrush",
    left: "Semrush",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. Semrush (2026): Do the Work vs. See the Work",
    description:
      "Semrush is a powerful SEO and marketing suite. Agent Winnie is an AI agent that runs a local business’s marketing for it, including getting named by ChatGPT, Gemini, Claude and Perplexity. An honest comparison.",
    h1: "Agent Winnie vs. Semrush.",
    h1Quiet: "A to-do list, or the to-dos done.",
    tldr:
      "The main difference between Agent Winnie and Semrush is that Semrush is a powerful research and reporting suite that shows marketers what to fix, while Agent Winnie is an AI agent that does the marketing work for a local business. Semrush suits marketing teams and agencies; Agent Winnie suits owners who want their marketing done, AI search included, without learning a tool.",
    rows: [
      ["What it is", "SEO and marketing research suite", "AI agent that runs your marketing"],
      ["Built for", "Marketers, SEOs, agencies", "Local business owners"],
      ["Price (Sept 2026)", "From $139/month billed monthly (SEO plan); higher tiers to $549", "Free plan, then monthly paid plans (see the pricing page)"],
      ["AI search tracking", "Yes: Google, ChatGPT, Perplexity, Gemini and more", "Yes: ChatGPT, Gemini, Claude, Perplexity, weekly"],
      ["Keyword & backlink research", "Deep, industry-leading", "No"],
      ["Who does the fixes", "You or your team", "Agent Winnie drafts them; you approve"],
      ["Learning curve", "Steep: many tools and reports", "None. It talks to you in plain English"],
      ["Local-business checks", "Local SEO tools available", "23 AI-readiness checks on your site, every week"],
      ["Social & ads", "Tools in the suite for your team to run", "Pro: Agent Winnie writes the social posts, ready to publish in one tap. Ads: Growth plan (early access)"],
    ],
    leftGood: {
      title: "What Semrush is great at",
      points: [
        "Deep keyword, backlink and competitor research.",
        "Technical site audits for large sites.",
        "Ads, content and social tools in one suite.",
        "AI search tracking for teams who’ll act on it.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "It doesn’t hand you a to-do list. It does the to-dos.",
        "No dashboards to learn. You approve in one tap.",
        "Priced and built for one local business.",
        "Covers Claude as well as ChatGPT, Gemini and Perplexity.",
      ],
    },
    chooseLeft: [
      "You have a marketer or agency who lives in SEO tools.",
      "You need keyword and backlink research at depth.",
      "You manage many sites or large content programs.",
    ],
    chooseRight: [
      "You’re an owner, not a marketer.",
      "You want the marketing work done, not reported.",
      "You want one price, no setup and no learning curve.",
    ],
    sections: [
      {
        q: "Does Semrush track ChatGPT rankings?",
        a: [
          "Yes. As of September 2026, Semrush’s pricing page lists tracking performance in AI search across Google, ChatGPT, Perplexity, Gemini and more. It tells you where you stand; your team still does the work.",
        ],
      },
      {
        q: "Do I need Semrush to rank in AI answers?",
        a: [
          "Not if you’re a local business. You need your facts readable, structured data in place, direct answers to customer questions, reviews AI can read and consistent profiles. Agent Winnie checks and writes those for you; you don’t need keyword volumes to do it.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie cheaper than Semrush?", a: "Not at the entry level. As of September 2026 Semrush plans start at $139 a month billed monthly and go up to $549. Agent Winnie has a free plan and monthly paid plans (see the pricing page), and those prices include the work." },
      { q: "Does Semrush track ChatGPT rankings?", a: "Yes. Semrush lists AI search tracking across Google, ChatGPT, Perplexity, Gemini and more. It reports visibility; you still make the fixes yourself." },
      { q: "Is Agent Winnie a Semrush alternative?", a: "For local businesses that want their marketing done for them, AI search included, yes. For keyword research, backlink analysis and large-site audits, Semrush is the stronger tool." },
      { q: "Can I use Semrush and Agent Winnie together?", a: "Yes. A marketer can keep Semrush for research and use Agent Winnie to do the weekly marketing work for a local business." },
    ],
    sources: [{ label: "Semrush pricing", url: "https://www.semrush.com/prices/" }],
    deepDive: "best-aeo-tools-2026",
  },
  {
    slug: "agent-winnie-vs-ahrefs",
    kind: "tool",
    label: "Agent Winnie vs. Ahrefs",
    left: "Ahrefs",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. Ahrefs (2026): Research Tool vs. AI Agent",
    description:
      "Ahrefs is an SEO research platform with Brand Radar for AI mentions. Agent Winnie is an AI agent that runs a local business’s marketing, AI search included. Compare price, features and fit.",
    h1: "Agent Winnie vs. Ahrefs.",
    h1Quiet: "Data on the problem, or the problem fixed.",
    tldr:
      "The main difference between Agent Winnie and Ahrefs is that Ahrefs is a research platform for SEO professionals: backlinks, keywords and, with Brand Radar, AI mentions, while Agent Winnie is an AI agent that runs a local business’s marketing. Ahrefs tells experts what’s happening; Agent Winnie makes the changes, from $29 a month.",
    rows: [
      ["What it is", "SEO research platform", "AI agent that runs your marketing"],
      ["Built for", "SEO professionals and marketing teams", "Local business owners"],
      ["Price (Sept 2026)", "Lite $129, Standard $249, Advanced $449/month; Brand Radar AI add-on from $199/month", "Free plan, then monthly paid plans (see the pricing page)"],
      ["AI mention tracking", "Yes, via Brand Radar", "Yes: ChatGPT, Gemini, Claude, Perplexity, weekly"],
      ["Backlink index", "One of the largest available", "No"],
      ["Who does the fixes", "You or your team", "Agent Winnie drafts them; you approve"],
      ["Local-business checks", "Site audit (general)", "23 AI-readiness checks built for local businesses"],
      ["Social posts, ads & email", "Outside its focus (SEO research)", "Social posts and email on Pro; ads on Growth (early access)"],
    ],
    leftGood: {
      title: "What Ahrefs is great at",
      points: [
        "Backlink and keyword data at huge scale.",
        "Competitive research for SEO pros.",
        "Brand Radar for AI mention research across millions of prompts.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "Does the work, not just the research.",
        "Checks the exact questions your local customers ask.",
        "No tool to learn; plain-English weekly note.",
        "One flat price that includes AI tracking.",
      ],
    },
    chooseLeft: [
      "You’re an SEO or marketer who needs research data.",
      "Backlinks and keyword gaps are your main job.",
    ],
    chooseRight: [
      "You run a local business and want your marketing done.",
      "You want fixes and posts written for you each week.",
    ],
    sections: [
      {
        q: "Does Ahrefs track ChatGPT?",
        a: [
          "Yes. Ahrefs’ Brand Radar monitors brand visibility in AI assistants, and its pricing page lists a Brand Radar AI add-on from $199 a month on top of a plan. It’s a research tool; acting on it is up to you.",
        ],
      },
      {
        q: "Do backlinks matter for AI answers?",
        a: [
          "They help, because AI assistants read trusted pages that often have strong links. But for local businesses, clear facts, structured data, reviews and consistent mentions usually move AI answers faster.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie cheaper than Ahrefs?", a: "It depends on what you need. Ahrefs plans start at $129 a month, and AI tracking through Brand Radar AI is an add-on from $199 a month. Agent Winnie has a free plan and monthly paid plans (see the pricing page), with AI tracking included." },
      { q: "Does Ahrefs track AI mentions?", a: "Yes, through Brand Radar. It shows how brands appear in AI answers across a large prompt database and custom prompts." },
      { q: "Is Agent Winnie an Ahrefs alternative?", a: "For a local business that wants its marketing done for it, AI search included, yes. For backlink and keyword research, Ahrefs is the better tool." },
    ],
    sources: [{ label: "Ahrefs pricing", url: "https://ahrefs.com/pricing" }],
    deepDive: "do-backlinks-matter-for-ai-search",
  },
  {
    slug: "agent-winnie-vs-yext",
    kind: "tool",
    label: "Agent Winnie vs. Yext",
    left: "Yext",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. Yext (2026): Directory Listings vs. AI Answers",
    description:
      "Yext syncs business listings across hundreds of directories for multi-location brands. Agent Winnie is an AI agent that runs a local business’s marketing, including getting named in ChatGPT, Gemini, Claude and Perplexity answers. Honest comparison.",
    h1: "Agent Winnie vs. Yext.",
    h1Quiet: "AI is the new directory.",
    tldr:
      "The main difference between Agent Winnie and Yext is scale and focus. Yext is an enterprise platform that syncs location data to 200+ directories and publishers, now with AI visibility tracking, for multi-location brands. Agent Winnie is an AI agent that runs a local business’s marketing, including getting named in ChatGPT, Gemini, Claude and Perplexity answers, done for you from a flat $29 a month.",
    rows: [
      ["What it is", "Enterprise listings, reviews and pages platform", "AI agent that runs your marketing"],
      ["Built for", "Multi-location brands with a marketing team", "Local businesses, 1–3 locations"],
      ["Price", "Custom quote, typically billed annually", "Free plan, then monthly paid plans (see the pricing page). Month to month"],
      ["Directory syncing", "200+ publishers, a real strength", "No; checks your profiles are linked and consistent"],
      ["AI visibility", "Yes, via Scout", "Yes: ChatGPT, Gemini, Claude, Perplexity, weekly"],
      ["Who does the work", "Your team runs the platform", "Agent Winnie drafts it; you approve"],
      ["Website fixes", "Yext Pages for location pages", "FAQs, structured data and llms.txt for your existing site"],
    ],
    leftGood: {
      title: "What Yext is great at",
      points: [
        "Keeping hundreds of locations accurate everywhere.",
        "Direct publisher integrations at scale.",
        "Reviews and location pages in one system.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: [
        "Directories were the old map; AI answers are the new one.",
        "Runs the marketing for an owner with no marketing team.",
        "Transparent flat pricing, no annual contract.",
      ],
    },
    chooseLeft: ["You manage dozens or hundreds of locations.", "You have a team to run an enterprise platform."],
    chooseRight: ["You have one to three locations.", "You want your marketing done for you, AI search included."],
    sections: [
      {
        q: "Are directories still important for AI?",
        a: [
          "Consistent listings still help, because AI assistants cross-check facts. But customers increasingly ask an AI instead of browsing a directory, so what matters is whether the AI names you.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie cheaper than Yext?", a: "For most local businesses, yes. Yext uses custom quotes typically billed annually. Agent Winnie has a free plan and monthly paid plans, with Growth in early access (see the pricing page)." },
      { q: "Does Yext track ChatGPT?", a: "Yes. Yext’s Scout tracks visibility across Google, AI Overviews, ChatGPT, Gemini, Claude and Perplexity." },
      { q: "Is Agent Winnie a Yext alternative?", a: "For single-location and small multi-location businesses that want their marketing and AI visibility done for them, yes. For enterprise listings management across hundreds of locations, Yext is built for that." },
    ],
    sources: [
      { label: "Yext Listings", url: "https://www.yext.com/platform/listings" },
      { label: "Yext Scout", url: "https://www.yext.com/platform/scout" },
      { label: "Yext pricing FAQ", url: "https://www.yext.com/knowledge-center/yext-faq" },
    ],
    deepDive: "agent-winnie-vs-yext",
  },
  {
    slug: "agent-winnie-vs-brightlocal",
    kind: "tool",
    label: "Agent Winnie vs. BrightLocal",
    left: "BrightLocal",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. BrightLocal (2026): Google Maps Tools vs. an AI Agent",
    description:
      "BrightLocal is a respected local SEO platform for Google rankings, citations and reviews. Agent Winnie is an AI agent that runs a local business’s marketing, including getting named by ChatGPT, Gemini, Claude and Perplexity. Honest comparison.",
    h1: "Agent Winnie vs. BrightLocal.",
    h1Quiet: "From the Map Pack to every answer engine.",
    tldr:
      "The main difference between Agent Winnie and BrightLocal is who does the work. BrightLocal is a local SEO toolkit: rank tracking, citations, reviews and now AI visibility tracking, mainly used by agencies and marketers. Agent Winnie is an AI agent that runs the marketing for a local business owner, AI search included, from a flat $29 a month.",
    rows: [
      ["What it is", "Local SEO platform", "AI agent that runs your marketing"],
      ["Built for", "Agencies and local marketers", "Local business owners"],
      ["Price (Sept 2026)", "Track, Manage, Grow plans: price on request; 14-day free trial; Managed SEO $1,299/month", "Free plan, then monthly paid plans (see the pricing page)"],
      ["Google rank tracking", "Yes: local grids and rankings", "No; focus is getting you customers from Google and AI answers"],
      ["Citation building", "Yes, from $2 per citation", "No; checks your profiles are linked and consistent"],
      ["AI visibility", "Yes: Local AI Visibility Tracker (ChatGPT and Google AI)", "Yes: ChatGPT, Gemini, Claude, Perplexity, weekly"],
      ["Who does the fixes", "You or your agency", "Agent Winnie drafts them; you approve"],
      ["Social posts, ads & email", "Outside its focus (local SEO)", "Social posts and email on Pro; ads on Growth (early access)"],
    ],
    leftGood: {
      title: "What BrightLocal is great at",
      points: ["Local rank grids and Google Maps tracking.", "Citation building and cleanup.", "Agency-friendly reporting across many clients."],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: ["Built for the owner, not the agency.", "Does the work on your site and your marketing, not just tracks it.", "Covers Claude and Perplexity as well as ChatGPT."],
    },
    chooseLeft: ["You’re an agency managing many local clients.", "Google Maps rank tracking is your main need."],
    chooseRight: ["You’re the owner and want your marketing done for you.", "You want AI to name you, not another report."],
    sections: [
      {
        q: "Is optimizing Google Maps enough in 2026?",
        a: [
          "It’s still important, but it only covers Google. Customers now ask ChatGPT, Claude and Perplexity too, and those read your website and third-party pages. Agent Winnie covers that side.",
        ],
      },
    ],
    faq: [
      { q: "Does BrightLocal track ChatGPT?", a: "Yes. BrightLocal lists a Local AI Visibility Tracker covering ChatGPT and Google’s AI on all its plans." },
      { q: "Is Agent Winnie a BrightLocal alternative?", a: "For owners who want their marketing and AI visibility done for them, yes. For agencies tracking Google Maps rankings and building citations across many clients, BrightLocal is built for that." },
      { q: "How much does BrightLocal cost?", a: "As of September 2026 BrightLocal lists its Track, Manage and Grow plans as price on request, with a 14-day free trial and a Managed SEO service at $1,299 a month." },
    ],
    sources: [
      { label: "BrightLocal pricing", url: "https://www.brightlocal.com/pricing/" },
      { label: "BrightLocal: AI Insights", url: "https://www.brightlocal.com/blog/introducing-ai-insights/" },
    ],
    deepDive: "agent-winnie-vs-brightlocal",
  },
  {
    slug: "agent-winnie-vs-whitespark",
    kind: "tool",
    label: "Agent Winnie vs. Whitespark",
    left: "Whitespark",
    right: "Agent Winnie",
    metaTitle: "Agent Winnie vs. Whitespark (2026): Local Citations vs. AI Answers",
    description:
      "Whitespark is a trusted local SEO toolset for citations, rank tracking and reviews. Agent Winnie is an AI agent that runs a local business’s marketing, including getting named in AI answers. Honest comparison.",
    h1: "Agent Winnie vs. Whitespark.",
    h1Quiet: "Citations built, or answers won.",
    tldr:
      "The main difference between Agent Winnie and Whitespark is focus. Whitespark offers well-regarded local SEO tools and services: citation building, local rank tracking and review generation, priced per product. Agent Winnie is an AI agent that runs a local business’s marketing: it gets you named in ChatGPT, Gemini, Claude and Perplexity answers and writes the fixes and posts for you, from a flat $29 a month.",
    rows: [
      ["What it is", "Local SEO tools and citation services", "AI agent that runs your marketing"],
      ["Built for", "Local SEOs, agencies and hands-on owners", "Local business owners"],
      ["Price (Sept 2026)", "Per product: Local Rank Tracker $14–$200/mo, Citation Finder $33–$149/mo, Reputation Builder $79/mo per location; citation packages $20–$999 one-time", "Free plan, then monthly paid plans (see the pricing page)"],
      ["Citation building", "Yes, a core strength", "No"],
      ["Google rank tracking", "Yes, incl. ranking grids", "No; focus is getting you customers from Google and AI answers"],
      ["AI answer tracking", "Not listed on its pricing page", "Yes: ChatGPT, Gemini, Claude, Perplexity, weekly"],
      ["Who does the fixes", "You, or Whitespark’s services for citations", "Agent Winnie drafts them; you approve"],
      ["Social posts, ads & email", "Outside its focus (local SEO)", "Social posts and email on Pro; ads on Growth (early access)"],
    ],
    leftGood: {
      title: "What Whitespark is great at",
      points: [
        "Citation building and cleanup.",
        "Local rank tracking and grids.",
        "Its annual Local Search Ranking Factors research, now covering AI search.",
      ],
    },
    rightGood: {
      title: "Where Agent Winnie is different",
      points: ["Runs your marketing, not one slice of it.", "Watches what four AI assistants actually say about you, and fixes what they read.", "One flat price instead of several products."],
    },
    chooseLeft: ["You need citations built or cleaned up.", "You track Google Maps rankings closely."],
    chooseRight: ["You want to be named in AI answers.", "You want one agent doing your marketing weekly."],
    sections: [
      {
        q: "Do citations help with AI answers?",
        a: [
          "Consistent citations help AI assistants trust your facts. Whitespark’s 2026 ranking-factors report found local and AI search signals now largely overlap. But AI also needs your own site to state your facts clearly, which is what Agent Winnie checks and fixes.",
        ],
      },
    ],
    faq: [
      { q: "Is Agent Winnie a Whitespark alternative?", a: "They do different jobs. Whitespark is strong at citations and Google rank tracking. Agent Winnie runs your marketing, with AI answers as one of its strengths. Many businesses could use both." },
      { q: "Does Whitespark track ChatGPT?", a: "As of September 2026, AI answer tracking isn’t listed on Whitespark’s pricing page. Agent Winnie checks ChatGPT, Gemini, Claude and Perplexity every week." },
    ],
    sources: [
      { label: "Whitespark pricing", url: "https://whitespark.ca/pricing/" },
      { label: "Whitespark: 2026 Local Search Ranking Factors", url: "https://whitespark.ca/local-search-ranking-factors/" },
    ],
  },
]

export const ALPHAA_SUMMARY = { price: ALPHAA_PRICE, does: ALPHAA_DOES }

export function getCompare(slug: string) {
  return COMPARES.find((c) => c.slug === slug)
}

export const COMPARE_GROUPS: { kind: CompareKind; title: string; blurb: string }[] = [
  { kind: "alternative", title: "The old way", blurb: "Agencies and freelancers sell hours. An agent runs your marketing." },
  { kind: "concept", title: "The shift", blurb: "What changes when customers ask AI instead of Google." },
  { kind: "dashboard", title: "Dashboards vs. an agent", blurb: "AI-visibility dashboards show you the problem. An agent fixes it." },
  { kind: "tool", title: "The tools", blurb: "You don’t need another dashboard. You need your marketing done." },
]
