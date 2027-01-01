import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "agent-winnie-vs-scrunch",
  title: "Agent Winnie vs Scrunch: Which AI Search Tool Fits? (2026)",
  description:
    "Scrunch is a $250-a-month AI search platform for brand teams, now part of Sitecore; Agent Winnie is a free-to-start AI agent for one business. Price, engines and fit compared.",
  subtitle:
    "Scrunch gives brand and agency teams prompt-level AI search monitoring, page audits and an agent-ready version of their site, while Agent Winnie checks four assistants weekly for one business and publishes the fixes the owner approves.",
  date: "2026-10-08",
  updated: "2026-11-18",
  readMins: 8,
  tag: "Comparison",
  kind: "comparison",
  keyphrase: "Agent Winnie vs scrunch",
  takeaways: [
    "Scrunch Starter costs $250 a month billed annually or $300 month to month, with a 7-day trial and no card, as of October 2026.",
    "Scrunch tracks ChatGPT, Claude, Gemini, Perplexity, Google AI Mode, AI Overviews and Meta, according to its pricing page.",
    "Sitecore announced it had acquired Scrunch on 3 June 2026 and is combining it with its content management tools.",
    "Agent Winnie has a Free plan and three paid plans, listed on the pricing page, asks ChatGPT, Gemini, Claude and Perplexity weekly, and publishes approved fixes.",
    "Scrunch suits a brand or agency team that will run the platform; Agent Winnie suits an owner with no marketer.",
  ],
  sources: [
    { title: "Scrunch | Pricing", publisher: "Scrunch", url: "https://scrunch.com/pricing" },
    {
      title: "Scrunch | The AI Customer Experience Platform | AI search visibility & optimization",
      publisher: "Scrunch",
      url: "https://scrunch.com/",
    },
    {
      title: "Sitecore acquires Scrunch to help brands influence discovery and buying decisions in the AI-search era",
      publisher: "Sitecore",
      url: "https://www.sitecore.com/company/newsroom/press-releases/2026/06/sitecore-acquires-scrunch-to-help-brands-influence-discovery--and-buying-decisions",
    },
    { title: "AI Features and Your Website", publisher: "Google Search Central", url: "https://developers.google.com/search/docs/appearance/ai-features" },
  ],
}

const ext = { target: "_blank", rel: "noopener" } as const

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <em>
          By the Agent Winnie team — we build an AI agent that checks what ChatGPT, Gemini, Claude and Perplexity say
          about businesses, so read this as one side&apos;s view. Every Scrunch figure below was read from
          Scrunch&apos;s own pricing and home pages and Sitecore&apos;s press release on 8 October 2026, and prices
          change.
        </em>
      </p>
      <p>
        <strong>Short answer:</strong> In Agent Winnie vs Scrunch, Scrunch is the bigger platform: prompt-level AI search
        monitoring, page audits and an agent-ready copy of your site for brand and agency teams, from $250 a month
        billed annually. Agent Winnie is an AI agent for one business that checks four assistants weekly and publishes
        approved fixes, with a free plan to start (<Link href="/pricing">see current pricing</Link>).
      </p>
      <p>
        Both products start from the same observation: customers now ask AI assistants which business or product
        to pick, and the answer is decided before anyone clicks. They differ in who they are built for, how much
        they measure, and whether the product does the fixing or helps a team decide what to fix. This page sets out
        what each publishes about itself and how to choose.
      </p>

      <h2>What does Scrunch do?</h2>
      <p>
        Scrunch is an AI search visibility platform that shows brands how they appear in AI answers and helps them
        improve it. Its{" "}
        <a href="https://scrunch.com/" {...ext}>
          home page
        </a>{" "}
        calls it &quot;The AI Customer Experience Platform&quot;, and the product is organised around prompts:
        you track the questions customers ask, by persona, and see where your brand is mentioned, cited or missing.
      </p>
      <p>
        The{" "}
        <a href="https://scrunch.com/pricing" {...ext}>
          pricing page
        </a>{" "}
        lists a Prompt Manager, Insights, citation tracking, page audits, a reporting dashboard, unlimited key topic
        monitoring, agent traffic monitoring and integrations on every plan. Its distinctive piece is the Agent
        Experience Platform, or AXP, which the home page describes as a parallel, lightweight version of your site
        translated for AI agents, so they can parse your pages while the human-facing design stays the same. The home
        page also lists SOC 2 Type II, role-based access control and deployment across multiple brands, sites, regions
        and languages. That is an enterprise-grade toolset, and it assumes a team that will use it.
      </p>

      <h2>Who owns Scrunch now?</h2>
      <p>
        Sitecore, the digital experience platform company, announced on 3 June 2026 that it had acquired Scrunch. The{" "}
        <a
          href="https://www.sitecore.com/company/newsroom/press-releases/2026/06/sitecore-acquires-scrunch-to-help-brands-influence-discovery--and-buying-decisions"
          {...ext}
        >
          press release
        </a>{" "}
        says Scrunch&apos;s insights and AXP are being combined with Sitecore&apos;s content management, content
        marketing and digital asset management products, so that recommendations can be acted on inside Sitecore
        workflows. It describes Scrunch as trusted by more than 500 brands and agencies.
      </p>
      <p>
        The release does not say whether anything changes for Scrunch customers who do not use Sitecore, and
        Scrunch&apos;s own site still sells standalone plans. If you run Sitecore, the acquisition is a point in
        Scrunch&apos;s favour. If you run WordPress or Shopify, it is worth asking Scrunch how its roadmap treats
        non-Sitecore sites before signing an annual plan.
      </p>

      <h2>What does Agent Winnie do?</h2>
      <p>
        Agent Winnie is an AI agent that asks ChatGPT, Gemini, Claude and Perplexity real customer questions about your
        business every week, records who they recommend, checks 23 things those engines read on your site, and drafts
        the fixes. You approve each public change, and Agent Winnie publishes it through its WordPress plugin
        (Shopify and Webflow are coming soon), or by emailing the exact change to your web person. Every change has an undo.
      </p>
      <p>
        The fixes are the ones that usually decide whether a smaller business gets named: service pages that answer
        the questions customers ask, FAQ content, structured business facts, an llms.txt file, AI-crawler rules,
        replies to Google reviews and consistent listings. There is no persona builder and no multi-brand console.
        The design assumption is an owner who will spend a minute a week approving work. The mechanism is explained in{" "}
        <Link href="/blog/how-to-get-recommended-by-chatgpt">how to get recommended by ChatGPT</Link>.
      </p>

      <h2>How much do Agent Winnie and Scrunch cost?</h2>
      <p>
        Scrunch starts at $250 a month billed annually or $300 month to month, and Agent Winnie has a free plan to start and paid plans month to month. Scrunch prices by seats, prompts, personas and page audits; Agent Winnie prices by business. Here is
        what each publishes, as of 8 October 2026.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Plan</th>
              <th>Published price</th>
              <th>What it includes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Scrunch Starter</td>
              <td>$250/mo billed annually, or $300 month to month</td>
              <td>3 users, 350 custom prompts, 1,000 industry prompts, 3 personas, 5 page audits</td>
            </tr>
            <tr>
              <td>Scrunch Growth</td>
              <td>$417/mo billed annually, or $500 month to month</td>
              <td>5 users, 700 custom prompts, 2,500 industry prompts, 5 personas, 10 page audits</td>
            </tr>
            <tr>
              <td>Scrunch Enterprise</td>
              <td>Custom</td>
              <td>Everything in Growth plus SAML/OIDC security, an Enterprise Data API and expanded limits</td>
            </tr>
            <tr>
              <td>Agent Winnie Starter</td>
              <td>Month to month</td>
              <td>1 business, 10 customer questions checked weekly on 4 engines, 23-point site check, drafted fixes you approve</td>
            </tr>
            <tr>
              <td>Agent Winnie Pro</td>
              <td>Month to month</td>
              <td>20 questions, up to 3 locations, competitor comparison, auto-publish for blog posts, social posts, Google posts, review replies, email and lead tracking</td>
            </tr>
            <tr>
              <td>Agent Winnie Growth</td>
              <td>Early access</td>
              <td>Everything in Pro, plus Google and Meta ads for 2 ad accounts when ads open</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Scrunch offers a 7-day trial of Starter with no credit card, which is a fair way to look before paying. Agent Winnie
        has no free trial; the <Link href="/start">free 60-second check</Link> shows what the four assistants say about
        your business today instead. The volume gap is large: 350 custom prompts and three seats is a lot of
        measurement for a single local business, and it is about right for a brand with several product lines.
      </p>

      <h2>Which AI engines does each one track?</h2>
      <p>
        Scrunch tracks more surfaces, including Google&apos;s, and Agent Winnie tracks the four assistants people ask
        directly. Scrunch&apos;s pricing page lists ChatGPT, Claude, Gemini, Perplexity, Google AI Mode, Google AI
        Overviews and Meta. Agent Winnie asks ChatGPT, Gemini, Claude and Perplexity, and does not track Google&apos;s AI
        surfaces or Meta.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Engine</th>
              <th>Scrunch</th>
              <th>Agent Winnie</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>ChatGPT, Claude, Gemini, Perplexity</td>
              <td>Yes</td>
              <td>Yes, weekly</td>
            </tr>
            <tr>
              <td>Google AI Overviews and AI Mode</td>
              <td>Yes</td>
              <td>No</td>
            </tr>
            <tr>
              <td>Meta AI</td>
              <td>Yes</td>
              <td>No</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        If Google&apos;s AI results are your main concern, Google&apos;s own guidance,{" "}
        <a href="https://developers.google.com/search/docs/appearance/ai-features" {...ext}>
          AI Features and Your Website
        </a>
        , says there are no additional requirements to appear in AI Overviews or AI Mode beyond normal SEO best
        practice. Tracking Google tells you where you stand; it does not unlock a separate set of fixes. For how the
        assistants differ on local questions, see{" "}
        <Link href="/blog/chatgpt-vs-gemini-vs-perplexity-local-search">ChatGPT vs Gemini vs Perplexity</Link>.
      </p>

      <h2>Who does the work in each product?</h2>
      <p>
        In Scrunch a marketing or agency team does the work with the platform&apos;s insights; in Agent Winnie the agent
        drafts the work and the owner approves it. The steps below show where each product sits.
      </p>
      <ol>
        <li>
          <strong>Choosing what to track.</strong> Scrunch: you build custom prompts and personas on top of its
          industry prompt set. Agent Winnie: you confirm the customer questions it proposes for your business and location.
        </li>
        <li>
          <strong>Reading the results.</strong> Scrunch: mentions, citations, page audits and agent traffic in a
          reporting dashboard, shared across seats. Agent Winnie: a plain weekly note saying who each assistant named and why
          it skipped you.
        </li>
        <li>
          <strong>Deciding the fix.</strong> Scrunch: your team reads insights and audits and decides. Agent Winnie: the
          agent picks the next fix from its 23-point check and the week&apos;s answers.
        </li>
        <li>
          <strong>Changing the site.</strong> Scrunch: AXP serves an agent-ready version of your pages, and the
          Sitecore release describes recommendations being automated inside Sitecore&apos;s CMS. Agent Winnie: publishes
          approved pages, FAQ content, schema, llms.txt and crawler rules to WordPress (Shopify and Webflow are coming soon), with undo.
        </li>
        <li>
          <strong>Local signals off the website.</strong> Agent Winnie drafts Google review replies and Business Profile
          posts and checks listing consistency. Scrunch is aimed at brand visibility rather than local listings.
        </li>
      </ol>
      <p>
        Neither product can edit an AI model, and neither can promise a recommendation. Both improve the public
        signals the engines read and then measure whether the answers change. The honest timeline is in{" "}
        <Link href="/blog/how-long-does-aeo-take">how long AEO takes</Link>.
      </p>

      <h2>When is Scrunch the better choice?</h2>
      <p>
        Scrunch is the better choice when AI search is a channel that a team owns and reports on. Specifically:
      </p>
      <ul>
        <li>
          <strong>You have a marketing team or an agency.</strong> Three to five seats, personas and hundreds of
          prompts reward people who read the data every week.
        </li>
        <li>
          <strong>You need Google&apos;s AI surfaces or Meta tracked.</strong> Agent Winnie covers neither.
        </li>
        <li>
          <strong>You run Sitecore.</strong> The acquisition puts Scrunch&apos;s insights inside your existing CMS
          workflow.
        </li>
        <li>
          <strong>You run several brands, regions or languages.</strong> Multi-brand deployment, RBAC and SOC 2 Type
          II are listed on its home page.
        </li>
        <li>
          <strong>You want to serve AI agents a dedicated version of your site.</strong> AXP is a feature Agent Winnie does
          not offer.
        </li>
      </ul>

      <h2>When is Agent Winnie the better choice?</h2>
      <p>
        Agent Winnie is the better choice when you own a small or local business, nobody on staff does marketing, and the
        goal is to be the business an assistant names. Specifically:
      </p>
      <ul>
        <li>
          <strong>Nobody will run a platform.</strong> A drafted fix that needs one tap is more likely to ship than an
          insight that needs a marketer.
        </li>
        <li>
          <strong>You want to pay month to month.</strong> Agent Winnie plans are month to month; Scrunch is $300 month to month.
        </li>
        <li>
          <strong>You want month to month without a discount for committing.</strong> Agent Winnie costs the same monthly
          with no contract; Scrunch&apos;s lower price needs annual billing.
        </li>
        <li>
          <strong>Your site runs on WordPress (Shopify and Webflow are coming soon).</strong> Agent Winnie publishes there directly; see the{" "}
          <Link href="/integrations">integrations page</Link>.
        </li>
        <li>
          <strong>Your customers are local.</strong> Review replies, Business Profile posts and listing consistency
          are part of the job on Pro.
        </li>
      </ul>
      <p>
        If you are weighing several tools, our{" "}
        <Link href="/blog/best-aeo-tools-2026">honest comparison of AEO tools</Link>,{" "}
        <Link href="/blog/profound-vs-peec-ai-vs-agent-winnie">Profound vs Peec AI vs Agent Winnie</Link> and{" "}
        <Link href="/blog/agent-winnie-vs-athenahq">Agent Winnie vs AthenaHQ</Link> cover the other main options.
      </p>

      <h2>Can you use Scrunch and Agent Winnie together?</h2>
      <p>
        You can, though few businesses need both. An agency might use Scrunch to monitor a portfolio of brands across
        seven surfaces and use Agent Winnie on a local client that needs pages, reviews and listings handled weekly. For one
        small business, pick one: Scrunch if a team will run it, Agent Winnie if the owner will only approve. Either way,
        start by seeing where you stand with the <Link href="/start">free AI visibility check</Link>.
      </p>

      <h2>What else do people ask about Agent Winnie vs Scrunch?</h2>

      <h3>Is Scrunch more expensive than Agent Winnie?</h3>
      <p>
        Month to month, Scrunch Starter is $300 and Agent Winnie has a free plan and lower-priced paid plans (see <Link href="/pricing">current pricing</Link>). Billed
        annually, Scrunch is $250 a month (checked October 2026). Scrunch includes three seats and far more prompts at that price.
      </p>

      <h3>Does Scrunch have a free trial?</h3>
      <p>
        Yes, a 7-day trial of the Starter plan with no credit card, according to its pricing page. Agent Winnie has no free
        trial but offers a free 60-second check of what four assistants say about your business.
      </p>

      <h3>What is Scrunch AXP?</h3>
      <p>
        AXP, the Agent Experience Platform, creates a lightweight version of your site formatted for AI agents while
        your human-facing pages stay the same. Scrunch&apos;s pricing page does not tie AXP to a specific plan, so ask
        before buying.
      </p>

      <h3>Did Sitecore buy Scrunch?</h3>
      <p>
        Yes. Sitecore announced the acquisition on 3 June 2026 and said it is combining Scrunch&apos;s insights and AXP
        with its content management and marketing products. Scrunch still sells standalone plans on its own site.
      </p>

      <h3>Is Agent Winnie a Scrunch alternative for a small business?</h3>
      <p>
        For a local business without a marketer, yes, because it does the work rather than giving a team a platform to
        run. For a brand team that needs Google AI surfaces, personas and multiple seats, it is not a like-for-like
        alternative.
      </p>

      <h3>Will either tool guarantee AI recommendations?</h3>
      <p>
        No, and be wary of any tool that does. AI answers are generated fresh each time from public signals, so both
        products work on those signals and measure whether the answers change.
      </p>
    </div>
  )
}
