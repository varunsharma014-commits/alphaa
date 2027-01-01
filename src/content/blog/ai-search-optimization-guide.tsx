import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "ai-search-optimization-guide",
  title: "AI Search Optimization: The Complete 2026 Guide",
  description:
    "AI search optimization explained: how ChatGPT, Gemini, Claude and Perplexity pick sources, an 11-step process, worked example, a checklist and common mistakes.",
  subtitle:
    "AI search optimization is the work of making your business easy for ChatGPT, Gemini, Claude and Perplexity to find, trust and name in their answers, and this guide covers how they choose sources, the full process, how to measure it and the mistakes to avoid.",
  date: "2026-12-04",
  updated: "2026-12-04",
  readMins: 23,
  tag: "Guide",
  kind: "guide",
  keyphrase: "ai search optimization",
  takeaways: [
    "Google says its AI features are rooted in its core Search ranking systems, so sound SEO is the foundation of AI search optimization.",
    "AI assistants search the web before they answer, so pages must be crawlable by each company's search bot, not only by Googlebot.",
    "Consistent business facts across your website, Google listing, Bing Places and directories decide whether an AI describes you correctly.",
    "Answer-first, original content with sourced facts is what assistants quote; mass-produced pages for every query variation can break Google's spam policies.",
    "Measure by asking the four AIs the questions your customers ask, every week, and count the answers that name you.",
  ],
  sources: [
    {
      title: "Google's Guide to Optimizing for Generative AI Features on Google Search",
      publisher: "Google Search Central",
      url: "https://developers.google.com/search/docs/appearance/ai-features",
    },
    {
      title: "Overview of OpenAI Crawlers",
      publisher: "OpenAI",
      url: "https://developers.openai.com/api/docs/bots",
    },
    {
      title: "Searching the web with ChatGPT",
      publisher: "OpenAI Help Center",
      url: "https://help.openai.com/en/articles/9237897-chatgpt-search",
    },
    {
      title: "Does Anthropic crawl data from the web, and how can site owners block the crawler?",
      publisher: "Anthropic",
      url: "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
    },
    {
      title: "Perplexity Crawlers - Perplexity",
      publisher: "Perplexity",
      url: "https://docs.perplexity.ai/guides/bots",
    },
    {
      title: "GEO: Generative Engine Optimization",
      publisher: "arXiv (Aggarwal et al., KDD 2024)",
      url: "https://arxiv.org/abs/2311.09735",
    },
  ],
}

const ext = { target: "_blank", rel: "noopener" } as const

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <strong>Short answer:</strong> AI search optimization is the work of making your business easy for
        ChatGPT, Gemini, Claude and Perplexity to find, understand and name in their answers. It rests on four
        things: pages each AI&apos;s search bot can crawl, consistent business facts across the web, original
        answer-first content with sourced facts, and weekly checks of what the four AIs actually say.
      </p>
      <p>
        A few years ago, &quot;being found online&quot; meant ranking on page one of Google. That still matters,
        but a growing share of people now ask an AI assistant instead, or read an AI summary at the top of the
        results page and never click. The assistant reads the web for them and writes one answer. If your business
        is in that answer, you get the call. If it isn&apos;t, the customer often never sees your name at all.
      </p>
      <p>
        This guide is the long version. It explains what AI search optimization is and how it relates to SEO, AEO
        and GEO, how the four AIs choose which businesses to name, the full step-by-step process, a worked example,
        how each assistant differs, how to measure progress, the mistakes that waste the most time, and a checklist
        you can work through. Every number in it comes from a named source. Where something is unknown or
        unpublished, we say so.
      </p>

      <h2>What is AI search optimization?</h2>
      <p>
        AI search optimization is the practice of improving how often, and how accurately, AI assistants mention
        your business when people ask them questions your business can answer. It covers the technical side
        (can the assistant&apos;s crawler reach and read your pages), the factual side (does every source on the web
        agree on who you are, where you are and what you do) and the content side (do your pages contain clear,
        quotable answers to the questions your customers ask).
      </p>
      <p>
        The output you are optimizing for is different from classic SEO. A search results page shows ten links and
        lets the reader choose. An AI answer usually names a handful of businesses, sometimes only one, and
        explains why. So the goal is not a position number. The goal is to be one of the names in the answer, with
        the right facts attached, as often as possible across the questions that matter to you.
      </p>

      <h3>How it relates to SEO, AEO and GEO</h3>
      <p>
        You will see several overlapping terms. Google&apos;s own guidance addresses them directly: it says
        &quot;AEO&quot; (answer engine optimization) and &quot;GEO&quot; (generative engine optimization) are terms
        used for work focused on visibility in AI search experiences, and that from Google Search&apos;s
        perspective, optimizing for generative AI search is still SEO (
        <a href="https://developers.google.com/search/docs/appearance/ai-features" {...ext}>
          Google Search Central
        </a>
        ). In practice the terms describe the same goal from different angles. For a deeper comparison, see{" "}
        <Link href="/blog/seo-vs-aeo-vs-geo">SEO vs AEO vs GEO</Link> and{" "}
        <Link href="/blog/aeo-vs-geo">AEO vs GEO</Link>.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Term</th>
              <th>What it usually means</th>
              <th>Where the result shows</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>SEO</td>
              <td>Making pages crawlable, relevant and trusted so they rank in search results</td>
              <td>Google and Bing results pages, and the index AI features draw on</td>
            </tr>
            <tr>
              <td>AEO</td>
              <td>Structuring content so it directly answers questions an assistant can quote</td>
              <td>Featured answers, AI Overviews, assistant replies</td>
            </tr>
            <tr>
              <td>GEO</td>
              <td>A term from academic research on improving visibility inside generated answers</td>
              <td>Answers written by large language models</td>
            </tr>
            <tr>
              <td>AI search optimization</td>
              <td>The umbrella: all of the above, aimed at being named by AI assistants</td>
              <td>ChatGPT, Gemini and Google AI features, Claude, Perplexity</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        If you want the definitions on their own, read{" "}
        <Link href="/blog/what-is-answer-engine-optimization">what answer engine optimization is</Link>,{" "}
        <Link href="/blog/what-is-generative-engine-optimization">what generative engine optimization is</Link> and{" "}
        <Link href="/blog/what-is-llm-seo">what LLM SEO is</Link>.
      </p>

      <h2>Why does AI search optimization matter in 2026?</h2>
      <p>
        It matters because the places customers start their search have changed, and the change is measurable.
        Roughly two-thirds of Google searches now end without a single click to a website, according to
        SparkToro and Similarweb data from 2026, up from about 60% in 2024. People still search, but more of them
        get what they need on the results page itself.
      </p>
      <p>
        At the same time, AI assistants have become a mainstream research tool. ChatGPT serves more than 800
        million weekly active users and handles billions of queries a day (OpenAI, 2025). A 2026 Clutch survey found
        65% of consumers use AI tools to research products before buying. Google&apos;s AI Overviews appear in up
        to about 48% of commercial-intent searches (BrightEdge, 2026); broader panel studies from Semrush, which
        look at all queries rather than commercial ones, measured roughly 16% to 25%.
      </p>
      <p>
        The traffic that does come from assistants is also valuable. Adobe Analytics reported that traffic to
        retail sites from AI assistants grew more than 1,200% in under a year, and that those visitors convert
        better than traditional search traffic. For a deeper set of figures with their caveats, see our{" "}
        <Link href="/blog/ai-search-statistics-2026">AI search statistics for 2026</Link> and the guide to{" "}
        <Link href="/blog/zero-click-search">zero-click search</Link>.
      </p>
      <p>
        The practical consequence for a business owner is simple. A customer who asks &quot;who is a good
        emergency plumber near me&quot; or &quot;which accounting firm in Austin works with restaurants&quot; may
        read one paragraph and pick from the names in it. Being in that paragraph is now part of being found.
      </p>

      <h2>How do AI assistants decide which businesses to name?</h2>
      <p>
        AI assistants decide which businesses to name by searching the web, picking the pages that best answer the
        question, and writing a summary from them, on top of whatever the underlying model learned in training.
        The exact ranking signals are not published by any of the four companies, but each has documented enough
        of the process to know what you can influence. It helps to separate four stages.
      </p>

      <h3>Retrieval: the assistant searches first</h3>
      <p>
        For questions about current or local information, the assistants do not answer from memory alone. Google
        describes its AI features as using retrieval-augmented generation, also called grounding: its core Search
        ranking systems retrieve relevant, up-to-date pages from the Search index, and the model reviews those pages
        to write a response with links to them (
        <a href="https://developers.google.com/search/docs/appearance/ai-features" {...ext}>
          Google Search Central
        </a>
        ). OpenAI&apos;s help center says ChatGPT may search the web automatically when a question would benefit
        from current information, and that ChatGPT search sometimes partners with other search providers, rewriting
        the question into one or more targeted queries it sends to them (
        <a href="https://help.openai.com/en/articles/9237897-chatgpt-search" {...ext}>
          OpenAI Help Center
        </a>
        ).
      </p>
      <p>
        The implication is direct: if your page is not in the index the assistant searches, or the assistant&apos;s
        crawler is blocked, the page cannot be retrieved, and it cannot be quoted. This is why traditional
        indexing in Google and Bing still matters. See{" "}
        <Link href="/blog/does-chatgpt-use-bing">does ChatGPT use Bing</Link> for more on the search partnerships.
      </p>

      <h3>Fan-out: one question becomes many searches</h3>
      <p>
        Google explains that its AI features use &quot;query fan-out&quot;: the model generates a set of related
        queries at the same time to gather more information. Its own example is a question about fixing a lawn full
        of weeds fanning out into searches about herbicides, removing weeds without chemicals and preventing weeds.
        A page can be retrieved because it answers one of those sub-questions well, even if it doesn&apos;t match the
        original wording. Our explainer on{" "}
        <Link href="/blog/what-is-query-fan-out">query fan-out</Link> goes further.
      </p>

      <h3>Selection: which pages get used</h3>
      <p>
        From the retrieved pages, the assistant uses the ones that answer the question most directly and look most
        reliable. None of the four companies publishes a weighting, so treat any claimed formula with suspicion.
        What is documented is the direction: Google says the content most likely to influence AI search presence
        in the long run is unique, valuable, people-first content, and that pages should keep important information
        accurate and up to date. Academic work points the same way. The GEO paper by Aggarwal and colleagues,
        accepted at KDD 2024, found that content changes could raise visibility in generative engine responses by up
        to 40% in their benchmark, and that what worked varied by domain (
        <a href="https://arxiv.org/abs/2311.09735" {...ext}>
          Aggarwal et al.
        </a>
        ). That is a research benchmark, not a promise for any one website, but it shows that content structure
        and evidence are levers you control.
      </p>

      <h3>Synthesis: how the answer is written</h3>
      <p>
        The model then writes the answer, combining facts from several sources. This is where inconsistent
        information hurts. If your website says you open at 8am, your Google listing says 9am and an old directory
        lists a previous address, the assistant has to pick one, hedge, or leave you out. Clear, consistent,
        repeated facts make the summary easy to write correctly.
      </p>

      <h3>Memory: what the model already learned</h3>
      <p>
        Separately from live search, each model was trained on a large snapshot of the web. Training crawlers,
        such as OpenAI&apos;s GPTBot and Anthropic&apos;s ClaudeBot, collect content that may be used to train future
        models. Search and user-triggered fetchers are different bots with different purposes. Being well described
        across the web over time shapes what a model &quot;knows&quot; about your category even before it searches.
        Our guide to <Link href="/blog/entity-seo-how-ai-identifies-your-business">entity SEO</Link> explains how
        assistants connect facts to one business.
      </p>

      <h2>Which crawlers do the four AIs use?</h2>
      <p>
        Each of the four AIs uses separate bots for search, user-triggered visits and training, and blocking the
        wrong one can remove you from answers. The table below summarizes what each company documents. Always check
        the source pages, because names and behaviour change.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Assistant</th>
              <th>Search / indexing bot</th>
              <th>User-triggered fetcher</th>
              <th>Training crawler</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>ChatGPT (OpenAI)</td>
              <td>OAI-SearchBot</td>
              <td>ChatGPT-User</td>
              <td>GPTBot</td>
            </tr>
            <tr>
              <td>Claude (Anthropic)</td>
              <td>Claude-SearchBot</td>
              <td>Claude-User</td>
              <td>ClaudeBot</td>
            </tr>
            <tr>
              <td>Perplexity</td>
              <td>PerplexityBot</td>
              <td>Perplexity-User</td>
              <td>Perplexity says PerplexityBot is not used to crawl content for AI foundation models</td>
            </tr>
            <tr>
              <td>Gemini and Google AI features</td>
              <td>Googlebot (Google Search index)</td>
              <td>Google&apos;s fetchers</td>
              <td>Google-Extended is a robots.txt control token, not a separate crawler</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        A few details from the official pages are worth knowing. OpenAI says sites opted out of OAI-SearchBot will
        not be shown in ChatGPT search answers (though they can still appear as navigational links), that each
        setting is independent, and that it can take about 24 hours for a robots.txt change to take effect in search
        (
        <a href="https://developers.openai.com/api/docs/bots" {...ext}>
          OpenAI
        </a>
        ). Anthropic says disabling Claude-SearchBot or Claude-User may reduce your visibility in user search
        results, while blocking ClaudeBot signals that future content should be excluded from training (
        <a
          href="https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler"
          {...ext}
        >
          Anthropic
        </a>
        ). Perplexity recommends allowing PerplexityBot to appear in its search results and notes that
        Perplexity-User, because a person requested the fetch, generally ignores robots.txt (
        <a href="https://docs.perplexity.ai/guides/bots" {...ext}>
          Perplexity
        </a>
        ). To check which of these bots actually visit you, read{" "}
        <Link href="/blog/ai-crawlers-in-server-logs">how to find AI crawlers in your server logs</Link>.
      </p>

      <h2>How do you do AI search optimization, step by step?</h2>
      <p>
        You do AI search optimization in eleven steps: measure where you stand, open access for the right
        crawlers, make pages readable, fix your business facts, add accurate structured data, write answer-first
        pages, add original evidence, cover the follow-up questions, earn reviews and mentions, keep everything
        fresh, then track and repeat. The order matters. There is little point writing new content if the search
        bots are blocked, and little point adding schema if it contradicts your Google listing.
      </p>

      <h3>Step 1: Measure where you stand today</h3>
      <p>
        Start with a baseline, because without one you cannot tell whether anything you change works. Write down 10
        to 20 questions a real customer would ask an assistant before choosing a business like yours. Mix the types:
      </p>
      <ul>
        <li>
          <strong>Discovery questions:</strong> &quot;best family dentist in Raleigh&quot;, &quot;who installs heat
          pumps near Kanata&quot;.
        </li>
        <li>
          <strong>Problem questions:</strong> &quot;my furnace is making a clicking noise, who should I call&quot;.
        </li>
        <li>
          <strong>Comparison questions:</strong> &quot;is a med spa or a dermatologist better for Botox&quot;.
        </li>
        <li>
          <strong>Brand questions:</strong> &quot;what does [your business] charge&quot;, &quot;is [your business]
          open on Sundays&quot;.
        </li>
      </ul>
      <p>
        Ask each question in ChatGPT, Gemini, Claude and Perplexity. For each answer, record three things: whether
        your business is named, which other businesses are named, and whether any fact about you is wrong. A
        simple spreadsheet works. The headline number to track is how many of those answers name you, for example
        &quot;6 of 40&quot;. AI answers vary from one run to the next, so one check is a snapshot, not a verdict;
        repeat it on a fixed day each week. Our guide on{" "}
        <Link href="/blog/how-to-measure-ai-visibility">how to measure AI visibility</Link> covers sampling in
        detail, and the <Link href="/blog/ai-visibility-audit">AI visibility audit</Link> post shows a full
        audit template.
      </p>

      <h3>Step 2: Let the right crawlers in</h3>
      <p>
        Open your robots.txt file (yourdomain.com/robots.txt) and check it against the crawler table above. The
        common accident is a blanket rule, often added by a plugin or a security setting, that blocks every bot
        that isn&apos;t Googlebot. That quietly removes you from ChatGPT search and Perplexity. A sensible
        starting point for a business that wants to be found, while still choosing about training, looks like this:
      </p>
      <pre>
        <code>{`# Search and user-triggered bots: allow, so assistants can find and quote you
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

# Training crawlers: your choice. Remove these lines to allow training.
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

Sitemap: https://www.example.com/sitemap.xml`}</code>
      </pre>
      <p>
        Robots.txt is not the only gate. Firewalls and bot-protection services can block or challenge AI bots
        even when robots.txt allows them. Perplexity&apos;s documentation includes firewall instructions for this
        reason, and it publishes IP ranges so you can allow its bots without opening the door to impostors. The{" "}
        <Link href="/blog/ai-crawlers-robots-txt-guide">AI crawlers and robots.txt guide</Link> walks through
        every case.
      </p>

      <h3>Step 3: Make every important page readable</h3>
      <p>
        A crawler that reaches a page still has to read it. Google says a page must be indexed and eligible to show
        with a snippet to appear in its generative AI features, and that its normal technical requirements apply.
        Three checks cover most problems:
      </p>
      <ol>
        <li>
          <strong>Indexing.</strong> Use Google Search Console and Bing Webmaster Tools to confirm your key pages
          are indexed. A page missing from the index cannot be retrieved for an answer.
        </li>
        <li>
          <strong>Rendering.</strong> If your services, prices or hours only appear after JavaScript runs, some
          crawlers may see an empty page. Put the important text in the HTML the server sends. See{" "}
          <Link href="/blog/javascript-rendering-ai-crawlers">JavaScript rendering and AI crawlers</Link>.
        </li>
        <li>
          <strong>Structure.</strong> Use one clear H1, descriptive H2 and H3 headings, short paragraphs and real
          lists and tables. Google notes that people appreciate pages organized by sections with clear headings, and
          the same structure makes passages easy to lift into an answer.
        </li>
      </ol>
      <p>
        If you add or update pages often, submitting changes through IndexNow helps Bing and other participating
        engines notice them quickly. See <Link href="/blog/indexnow-for-ai-search">IndexNow for AI search</Link>.
      </p>

      <h3>Step 4: Fix your business facts everywhere</h3>
      <p>
        Assistants build their picture of your business from many sources at once: your website, your Google
        Business Profile listing, Bing Places, Apple Business Connect, industry directories, review sites and news
        mentions. When those sources disagree, answers get vague or wrong. The fix is boring and effective:
      </p>
      <ol>
        <li>
          Write a single &quot;source of truth&quot; for your business: legal name and trading name, address, phone,
          hours, service area, services, year founded, owner or lead practitioner names you are happy to publish.
        </li>
        <li>
          Make your website match it exactly, on a contact or about page and in the footer.
        </li>
        <li>
          Update your Google listing and Bing Places to match. Bing matters because it feeds more than one
          assistant; see <Link href="/blog/bing-places-for-ai-search">Bing Places for AI search</Link>.
        </li>
        <li>
          Work through the main directories for your country and industry and correct old addresses, numbers and
          names. Our <Link href="/blog/directory-listings-nap-citations-ai-search">directory listings guide</Link>{" "}
          lists the ones that matter most.
        </li>
        <li>
          If an assistant already states something wrong, follow the steps in{" "}
          <Link href="/blog/fix-wrong-ai-information-about-your-business">
            how to fix wrong AI information about your business
          </Link>
          .
        </li>
      </ol>
      <p>
        For local businesses the Google listing deserves special care, because it is one of the most widely
        repeated sources of business facts. See{" "}
        <Link href="/blog/google-business-profile-ai-answers">how your Google listing shapes AI answers</Link>.
      </p>

      <h3>Step 5: Add accurate structured data</h3>
      <p>
        Structured data (schema markup) states your facts in a machine-readable format. For most local businesses
        that means a LocalBusiness block, or a more specific subtype such as Dentist or Plumber, defined at{" "}
        <a href="https://schema.org/LocalBusiness" {...ext}>
          schema.org
        </a>{" "}
        and documented by{" "}
        <a href="https://developers.google.com/search/docs/appearance/structured-data/local-business" {...ext}>
          Google
        </a>
        . Two rules keep schema helpful rather than harmful:
      </p>
      <ul>
        <li>
          <strong>Only mark up facts that are visible on the page and true.</strong> Invented FAQ answers, fake
          ratings or a service list you don&apos;t offer can mislead assistants and break search guidelines.
        </li>
        <li>
          <strong>Match the facts from Step 4 exactly.</strong> Schema that disagrees with your Google listing adds
          to the confusion it was meant to fix.
        </li>
      </ul>
      <p>
        Schema does not guarantee anything on its own; Google is explicit that meeting every requirement does not
        mean a page will be crawled, indexed or shown. It removes ambiguity, which is what you want. The full
        how-to is in <Link href="/blog/schema-markup-for-ai-search">schema markup for AI search</Link>.
      </p>

      <h3>Step 6: Write answer-first pages</h3>
      <p>
        Assistants quote passages, not whole pages. A passage is easy to quote when it answers one question
        clearly, near the top, in plain words. Use this pattern for service pages, FAQ pages and blog posts:
      </p>
      <ol>
        <li>Phrase the heading the way a customer would ask: &quot;How much does a root canal cost in Ottawa?&quot;</li>
        <li>
          Answer in the first one or two sentences, with the specific fact: a range, a time, a condition, a name.
        </li>
        <li>Then explain: what changes the answer, what the options are, what to watch for.</li>
        <li>Finish with the next step: how to book, call or get a quote.</li>
      </ol>
      <p>
        Compare two openings for the same page. A weak one: &quot;At our practice, we pride ourselves on
        delivering exceptional care to every patient.&quot; A strong one states, with your own real figures, how
        many visits a root canal usually takes at your clinic, how long each visit lasts and what makes a case take
        longer. The second contains facts an assistant can repeat. For more on
        the writing itself, see <Link href="/blog/how-to-write-content-ai-quotes">how to write content AI quotes</Link>.
      </p>

      <h3>Step 7: Add original evidence</h3>
      <p>
        Google&apos;s guidance draws a line between commodity content, which restates common knowledge, and
        non-commodity content, which offers first-hand experience or a unique point of view (
        <a href="https://developers.google.com/search/docs/fundamentals/creating-helpful-content" {...ext}>
          Google Search Central
        </a>
        ). The GEO research points the same way: how content is written and supported changed its visibility in
        generated answers. For a business,
        evidence you can add without inventing anything includes:
      </p>
      <ul>
        <li>Your real process, step by step, with the time each step takes.</li>
        <li>Price ranges you actually charge, and what moves a job up or down the range.</li>
        <li>Photos of your own work (never stock), with captions that say what was done.</li>
        <li>Credentials, licences and memberships, with the issuing body named.</li>
        <li>Statistics from primary sources, attributed and linked, such as a government or industry body.</li>
        <li>Answers to the odd, specific questions customers ask you on the phone.</li>
      </ul>
      <p>
        Never invent a statistic, testimonial or case study. Beyond the legal risk, a false fact that an assistant
        repeats is hard to retract.
      </p>

      <h3>Step 8: Cover the follow-up questions, without spamming</h3>
      <p>
        Because of query fan-out, one customer question becomes several searches. A page about &quot;emergency
        boiler repair&quot; may be found through sub-questions about response times, costs, warning signs and
        whether to repair or replace. Covering those well, inside a page or with a few focused supporting pages,
        increases the chance one of your passages is retrieved.
      </p>
      <p>
        There is a limit. Google warns that creating separate content for every possible variation of a query,
        primarily to manipulate rankings or AI responses, violates its scaled content abuse spam policy, and calls it
        an ineffective long-term strategy (
        <a href="https://developers.google.com/search/docs/appearance/ai-features" {...ext}>
          Google Search Central
        </a>
        ). The test it suggests is whether visitors would find the content satisfying. One strong page per real
        topic beats twenty near-duplicates. Use{" "}
        <Link href="/blog/internal-linking-for-ai-search">internal linking</Link> to connect related pages so
        crawlers and readers can follow the thread.
      </p>

      <h3>Step 9: Earn reviews and independent mentions</h3>
      <p>
        When assistants recommend a local business, they often reflect what others say about it: review counts and
        content, local news, industry lists and community discussions. You cannot buy this honestly, but you can
        earn it steadily:
      </p>
      <ul>
        <li>
          Ask every satisfied customer for a review, in a way that follows each platform&apos;s rules. Never offer
          incentives for positive reviews or post reviews yourself. See{" "}
          <Link href="/blog/google-reviews-ai-visibility">Google reviews and AI visibility</Link>.
        </li>
        <li>Reply to reviews, including critical ones, with specifics. Replies are public text about you.</li>
        <li>Get listed in reputable industry and local directories, chambers of commerce and associations.</li>
        <li>
          Take part honestly in communities where your customers ask questions. See{" "}
          <Link href="/blog/reddit-and-ai-search">Reddit and AI search</Link> for what helps and what backfires.
        </li>
        <li>
          Earn links from relevant local and industry sites; our post on{" "}
          <Link href="/blog/do-backlinks-matter-for-ai-search">whether backlinks matter for AI search</Link> covers
          the evidence.
        </li>
      </ul>

      <h3>Step 10: Keep it fresh and add llms.txt</h3>
      <p>
        Google asks site owners to keep important information accurate and update it when it changes, so AI answers
        that link to your pages represent you correctly. Put a review date in your calendar for prices, hours,
        staff and service pages, and update the visible &quot;last updated&quot; date only when something really
        changed. Seasonal businesses should refresh before their busy season. More in{" "}
        <Link href="/blog/content-freshness-ai-search">content freshness for AI search</Link>.
      </p>
      <p>
        You can also publish an llms.txt file, a proposed standard described at{" "}
        <a href="https://llmstxt.org/" {...ext}>
          llmstxt.org
        </a>
        , that gives language models a short, plain-text summary of your site and links to its key pages. It is
        cheap to add. Treat it as a helpful extra, not a ranking switch: none of the four companies has published
        that it changes how they rank sources. Our guide shows{" "}
        <Link href="/blog/how-to-create-llms-txt-file">how to create an llms.txt file</Link>.
      </p>

      <h3>Step 11: Track, learn and repeat every week</h3>
      <p>
        Rerun the questions from Step 1 on the same day every week. Note which answers changed, which competitors
        appeared or dropped, and which facts are still wrong. Connect each change you made to the questions it
        targeted, and give it time: crawlers have to revisit, indexes have to update, and answers vary run to run.
        Then pick the next fix. AI search optimization is a loop, not a project with an end date.
      </p>
      <p>
        You can also see the traffic side in your analytics. Visits from chatgpt.com, perplexity.ai and similar
        referrers show assistants sending people to you; our guide on{" "}
        <Link href="/blog/how-to-track-ai-traffic-google-analytics">tracking AI traffic in Google Analytics</Link>{" "}
        shows how to set this up.
      </p>

      <h2>What does a worked example look like?</h2>
      <p>
        Here is a hypothetical example of the process for a dental clinic, to show how the steps connect. The
        business, findings and fixes below are illustrative, not a real customer, and no outcome is implied.
      </p>

      <h3>The starting point</h3>
      <p>
        Imagine a two-dentist family practice in a mid-sized city. The owner writes 20 questions, from &quot;best
        family dentist in [city]&quot; to &quot;dentist open Saturday near [neighbourhood]&quot; and &quot;how much
        is teeth whitening in [city]&quot;, and asks each one in the four AIs. They record the results in a
        spreadsheet: which answers name the practice, who else is named, and what is wrong.
      </p>

      <h3>What the audit finds</h3>
      <ul>
        <li>
          The robots.txt file, set by a security plugin, blocks every bot except Googlebot. ChatGPT search and
          Perplexity cannot fetch the site.
        </li>
        <li>
          The website says the practice opens Saturdays; the Google listing does not list Saturday hours; an old
          directory shows a previous address.
        </li>
        <li>
          The services page is one paragraph listing &quot;cosmetic, general and emergency dentistry&quot; with no
          prices, no process and no answers to common questions.
        </li>
        <li>The site has no LocalBusiness or Dentist structured data.</li>
        <li>
          Assistants that do mention dentists in the area name practices with detailed pages on Saturday hours and
          whitening prices.
        </li>
      </ul>

      <h3>The fixes, in order</h3>
      <ol>
        <li>Update robots.txt to allow OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User and PerplexityBot.</li>
        <li>Correct the Google listing hours, update Bing Places, and fix the old directory address.</li>
        <li>Add Dentist structured data that matches the corrected facts exactly.</li>
        <li>
          Rewrite the services page into separate answer-first sections: whitening (real price range, how long it
          lasts, who it suits), Saturday appointments (hours, how to book), emergency visits (what counts, same-day
          policy).
        </li>
        <li>Add an FAQ section built from the questions the front desk actually hears.</li>
        <li>Start asking patients for reviews after each visit, following Google&apos;s rules.</li>
        <li>Rerun the 20 questions every Monday and log the changes.</li>
      </ol>

      <h3>What to expect from this kind of work</h3>
      <p>
        Nobody can promise when, or whether, a specific assistant will name a specific business, and anyone who
        guarantees it is guessing. What the steps do is remove the reasons an assistant would leave you out: it can
        now reach the site, the facts agree everywhere, and there are clear passages that answer real questions.
        The weekly log shows which of those changes move the count.
      </p>

      <h2>How does AI search optimization differ for each assistant?</h2>
      <p>
        AI search optimization differs by assistant mostly in where each one gets its web data and which bot you
        need to allow. The fundamentals (crawlable pages, consistent facts, answer-first content) are shared. Here
        is what to know about each, based on what the companies document.
      </p>

      <h3>ChatGPT</h3>
      <p>
        ChatGPT searches the web when a question benefits from current information, cites sources, and can use
        location to find local results such as restaurants. Allow OAI-SearchBot to be eligible for ChatGPT search
        answers and ChatGPT-User for pages people ask it to open. Because ChatGPT search works with search partners,
        being well indexed in Bing as well as Google is sensible. Full guide:{" "}
        <Link href="/blog/how-to-get-recommended-by-chatgpt">how to get recommended by ChatGPT</Link>.
      </p>

      <h3>Gemini and Google AI features</h3>
      <p>
        Google&apos;s AI Overviews and AI Mode are rooted in Google&apos;s core Search ranking and quality systems,
        and a page must be indexed and snippet-eligible to appear. For local businesses, the Google listing is a
        major input. Normal Google SEO is the foundation here. See{" "}
        <Link href="/blog/how-google-ai-overviews-choose-sources">how Google AI Overviews choose sources</Link> and{" "}
        <Link href="/blog/how-to-get-recommended-by-google-gemini">how to get recommended by Gemini</Link>.
      </p>

      <h3>Claude</h3>
      <p>
        Anthropic documents three bots: ClaudeBot for training, Claude-SearchBot for improving search results and
        Claude-User for fetches a person asks for. It says blocking the search and user bots may reduce your
        visibility in user search results. Claude respects robots.txt and the Crawl-delay extension. Full guide:{" "}
        <Link href="/blog/how-to-get-recommended-by-claude">how to get recommended by Claude</Link>.
      </p>

      <h3>Perplexity</h3>
      <p>
        Perplexity links to the pages it uses, so being one of the sources can send visitors to you. Allow PerplexityBot to appear in its search results; Perplexity-User fetches pages for a specific
        question. Perplexity publishes IP ranges and firewall guidance so your security settings don&apos;t block
        it by accident. Full guide:{" "}
        <Link href="/blog/how-to-get-cited-on-perplexity">how to get cited on Perplexity</Link>.
      </p>

      <h2>How do you measure AI search optimization?</h2>
      <p>
        You measure AI search optimization by asking the four AIs a fixed set of customer questions on a schedule
        and counting how many answers name you, then checking accuracy, competitors and referral traffic alongside
        it. There is no Search Console for AI answers yet, so measurement means sampling. The table shows the
        metrics worth tracking and where each comes from.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Metric</th>
              <th>How to get it</th>
              <th>Why it matters</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>AI answers that name you</td>
              <td>Your question set, asked in all four AIs, counted weekly (e.g. 9 of 40)</td>
              <td>The core outcome: how often you are in the answer</td>
            </tr>
            <tr>
              <td>AIs that name you</td>
              <td>How many of the four name you at least once (e.g. 2 of 4)</td>
              <td>Shows whether a gap is assistant-specific, like a blocked bot</td>
            </tr>
            <tr>
              <td>Wrong facts</td>
              <td>Count of incorrect statements about you in answers</td>
              <td>Wrong hours or prices cost customers even when you are named</td>
            </tr>
            <tr>
              <td>Who is named instead</td>
              <td>The other businesses in answers where you are missing</td>
              <td>Their pages show what the assistants find useful</td>
            </tr>
            <tr>
              <td>AI referral visits</td>
              <td>Analytics sessions from chatgpt.com, perplexity.ai and similar</td>
              <td>The traffic that answers send you</td>
            </tr>
            <tr>
              <td>AI bot visits</td>
              <td>Server logs filtered by the bots in the crawler table</td>
              <td>Confirms the assistants can reach your pages</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Two cautions. First, answers vary between runs and between users, so look at trends over several weeks,
        not single results. Second, keep the question set stable; if you change the questions, the count stops being
        comparable. You can run the first check for free with the{" "}
        <Link href="/start">free AI check</Link>, which asks the four AIs about your business and shows what they say.
      </p>

      <h2>What are the most common AI search optimization mistakes?</h2>
      <p>
        The most common AI search optimization mistakes are technical blocks nobody noticed, inconsistent business
        facts, and content written to sound impressive rather than to answer questions. Here are the ones that cost
        the most time, roughly in order of how often they turn up.
      </p>

      <h3>Blocking search bots while trying to block training</h3>
      <p>
        Many owners hear that AI companies train on websites and block everything with &quot;AI&quot; in its name.
        Blocking GPTBot or ClaudeBot is a legitimate choice about training. Blocking OAI-SearchBot,
        Claude-SearchBot or PerplexityBot removes you from answers. Check each bot separately.
      </p>

      <h3>Forgetting the firewall</h3>
      <p>
        Robots.txt says &quot;allowed&quot; but a firewall or bot-protection product challenges the request, so the
        bot never sees the page. If assistants describe your site as unavailable, check firewall logs as well as
        robots.txt.
      </p>

      <h3>Treating schema or llms.txt as a magic switch</h3>
      <p>
        Structured data and llms.txt are useful, cheap and worth doing. Neither makes an assistant recommend a
        business whose pages don&apos;t answer the question or whose facts are inconsistent. Do them alongside the
        content and facts work, not instead of it.
      </p>

      <h3>Mass-producing near-duplicate pages</h3>
      <p>
        Generating hundreds of thin &quot;[service] in [town]&quot; pages or a page for every phrasing of a question
        is the pattern Google calls scaled content abuse. It wastes crawl attention and can hurt the whole site.
        Write fewer, better pages.
      </p>

      <h3>Leaving old facts live</h3>
      <p>
        A previous address on a directory, last year&apos;s prices on a forgotten page, or a staff member who left
        two years ago: assistants find these and repeat them. Search your own business name and phone number
        periodically and correct what you find.
      </p>

      <h3>Writing vague marketing copy</h3>
      <p>
        &quot;Quality service at fair prices&quot; gives an assistant nothing to quote. Specific facts, ranges,
        timeframes and conditions do.
      </p>

      <h3>Inventing evidence</h3>
      <p>
        Fake reviews, made-up statistics and invented case studies create legal risk and, once repeated by an
        assistant, are hard to correct. Use only facts you can source.
      </p>

      <h3>Checking once and stopping</h3>
      <p>
        A single check on a single day tells you little, because answers vary. Without a weekly baseline you
        cannot tell whether a change helped. Measure on a schedule.
      </p>

      <h3>Believing guarantees</h3>
      <p>
        No one controls what ChatGPT, Gemini, Claude or Perplexity says. Be wary of any provider that guarantees a
        recommendation, a ranking or a timeline. Ask instead how they measure and what they will change.
      </p>

      <h2>AI search optimization checklist</h2>
      <p>
        Work through this list in order. Each item links back to the step above that explains it.
      </p>
      <h3>Access and indexing</h3>
      <ul>
        <li>Robots.txt allows OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User and PerplexityBot.</li>
        <li>Training crawler choices (GPTBot, ClaudeBot, Google-Extended) are deliberate, not accidental.</li>
        <li>Firewall and bot-protection settings do not challenge the search bots.</li>
        <li>Key pages are indexed in Google Search Console and Bing Webmaster Tools.</li>
        <li>Important text is in the server HTML, not only rendered by JavaScript.</li>
        <li>An XML sitemap is listed in robots.txt and submitted.</li>
      </ul>
      <h3>Business facts</h3>
      <ul>
        <li>One written source of truth for name, address, phone, hours, services and service area.</li>
        <li>Website, Google listing, Bing Places and Apple Business Connect all match it.</li>
        <li>Main directories for your country and industry are corrected.</li>
        <li>Structured data matches the same facts and only describes what is visible on the page.</li>
      </ul>
      <h3>Content</h3>
      <ul>
        <li>Each core service has its own page that answers the main question in the first two sentences.</li>
        <li>Headings use the words customers use, often as questions.</li>
        <li>Pages include real prices or ranges, timeframes and process steps.</li>
        <li>An FAQ covers the questions your team hears most, with honest answers.</li>
        <li>Statistics are attributed to primary sources; nothing is invented.</li>
        <li>Related pages link to each other.</li>
        <li>An llms.txt file summarizes the site and links key pages.</li>
      </ul>
      <h3>Reputation</h3>
      <ul>
        <li>A steady, rules-compliant process asks every satisfied customer for a review.</li>
        <li>Reviews get specific replies.</li>
        <li>The business is listed in relevant associations and local organizations.</li>
      </ul>
      <h3>Measurement</h3>
      <ul>
        <li>A fixed set of 10 to 20 customer questions is asked in all four AIs every week.</li>
        <li>You log answers that name you, wrong facts and the businesses named instead.</li>
        <li>AI referral traffic is tracked in analytics.</li>
        <li>Every change is logged with the date, so results can be traced back.</li>
      </ul>
      <p>
        For a shorter printable version, see the <Link href="/blog/aeo-checklist">AEO checklist</Link>.
      </p>

      <h2>Should you do AI search optimization yourself, hire an agency or use a tool?</h2>
      <p>
        You can do AI search optimization yourself if you have a few hours each week, hire an agency if you want
        people to run it, or use software that automates the weekly checks and the fixes. Each has trade-offs.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Approach</th>
              <th>Good for</th>
              <th>Watch out for</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Do it yourself</td>
              <td>Small sites, owners comfortable editing their website and listings</td>
              <td>Weekly checks across four AIs take time; it is easy to stop measuring</td>
            </tr>
            <tr>
              <td>Agency</td>
              <td>Businesses that want people to handle strategy and execution</td>
              <td>Cost, reporting that shows activity instead of answers, guarantee claims</td>
            </tr>
            <tr>
              <td>Monitoring tool only</td>
              <td>Teams that have writers and developers already</td>
              <td>Shows the problem but leaves all the fixing to you</td>
            </tr>
            <tr>
              <td>AI agent that monitors and fixes</td>
              <td>Owners who want the work done with their approval</td>
              <td>Check what it publishes automatically and what needs your OK</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Agent Winnie is in the last group. It is an AI agent that checks ChatGPT, Claude, Gemini and Perplexity every
        week with your customers&apos; questions, finds wrong facts and missing answers, and writes the fixes:
        website changes, structured data and answer-first blog posts. Nothing is published without your OK unless you
        choose to turn on Autopilot. It works with WordPress (Shopify and Webflow are coming soon), and there is a free plan to start (see{" "}
        <Link href="/pricing">pricing</Link> and <Link href="/integrations">integrations</Link>). For a wider view
        of the market, read our <Link href="/blog/best-aeo-tools-2026">comparison of AEO tools</Link> and{" "}
        <Link href="/blog/how-much-does-aeo-cost">how much AEO costs</Link>. If your site runs on a specific
        platform, the guides for{" "}
        <Link href="/blog/wordpress-ai-search-optimization">WordPress</Link>,{" "}
        <Link href="/blog/shopify-ai-search-optimization">Shopify</Link> and{" "}
        <Link href="/blog/webflow-ai-search-optimization">Webflow</Link> cover the platform-specific settings.
      </p>

      <h2>How long does AI search optimization take?</h2>
      <p>
        How long AI search optimization takes depends on what was wrong and how often the assistants recrawl your
        pages, so no honest provider can give a fixed timeline. Some changes have documented delays: OpenAI says a
        robots.txt change can take about 24 hours to affect ChatGPT search. Others depend on when crawlers revisit,
        when indexes update and how much competition there is for the questions you care about. Fixing a blocked
        bot or a wrong listing is quick work; building the content and reputation that earn recommendations is
        ongoing. Our post on{" "}
        <Link href="/blog/how-long-does-aeo-take">how long AEO takes</Link> covers what affects the pace.
      </p>

      <h2>Frequently asked questions</h2>

      <h3>Is AI search optimization different from SEO?</h3>
      <p>
        It overlaps heavily. Google says its AI features are rooted in its core Search ranking and quality systems,
        so SEO best practices still apply. AI search optimization adds work SEO often skips: allowing each
        assistant&apos;s own search bot, keeping business facts consistent across every source, writing passages an
        assistant can quote, and measuring by asking the four AIs directly.
      </p>

      <h3>Do I need special markup or files for Google AI Overviews?</h3>
      <p>
        No special file or markup is required. Google says a page must be indexed and eligible to show with a
        snippet, and its guide adds that the site must be included in generative AI features in Search Console.
        Structured data still helps Google understand your business, as long as it matches visible content. An
        llms.txt file is optional and not something Google says it uses for ranking.
      </p>

      <h3>Should I block GPTBot and ClaudeBot?</h3>
      <p>
        That is a choice about whether your content may be used to train future models. Blocking those two
        training crawlers does not, by itself, remove you from ChatGPT or Claude search answers, because search uses
        OAI-SearchBot and Claude-SearchBot. Just make sure you are not blocking the search bots by accident.
      </p>

      <h3>Can I pay to be recommended by ChatGPT?</h3>
      <p>
        You cannot pay to change the organic answers the assistants write. Some platforms are introducing clearly
        labelled ads, which are separate from the answer itself. Being named in the answer comes from your pages,
        your facts and what others say about you.
      </p>

      <h3>How many questions should I track?</h3>
      <p>
        Between 10 and 20 is a practical range for most small businesses. Cover discovery, problem, comparison and
        brand questions, and ask each in all four AIs, which gives 40 to 80 answers a week. Keep the list stable so
        your weekly count stays comparable.
      </p>

      <h3>Why does ChatGPT give a different answer each time I ask?</h3>
      <p>
        Language models generate text with some variation, and search results, location and conversation history
        can also change the answer. That is why one check is a snapshot. Track the share of answers that name you
        across many questions and weeks instead of reacting to a single reply.
      </p>

      <h2>Do Google reviews affect AI recommendations?</h2>
      <p>
        Reviews are public text about your business that assistants can read when they search, and for local
        questions they often reflect what reviewers say. None of the four companies publishes how much weight
        reviews carry, so the sensible approach is a steady, rules-compliant flow of genuine reviews with specific
        replies.
      </p>

      <h2>What if an AI assistant says something wrong about my business?</h2>
      <p>
        Find where the wrong fact comes from, usually an old directory, an outdated page or an inconsistent listing,
        and correct the source. Then make the right fact clear on your own website and in structured data. Changes
        show up only after the corrected sources are recrawled.
      </p>

      <h2>Does AI search optimization work for businesses without a website?</h2>
      <p>
        Partly. Your Google listing, Bing Places, directories and reviews can all get you named. But a website is
        where you control the full, detailed answers, and it is what assistants link to as a source, so a simple,
        accurate site with clear service pages makes a large difference.
      </p>

      <h2>Can I do AI search optimization in a few hours a month?</h2>
      <p>
        The one-time fixes, such as robots.txt, listings and structured data, can be done in a few focused
        sessions. The ongoing parts, weekly checks across four AIs and new answer-first content, take steady time
        each week. That ongoing load is why many owners automate the checks or hand the work to someone else.
      </p>

      <h2>Where should you start?</h2>
      <p>
        Start by finding out what the four AIs say about you today, because every other step depends on that
        baseline. Ask your customer questions in ChatGPT, Gemini, Claude and Perplexity, or run the{" "}
        <Link href="/start">free AI check</Link> to see it in a couple of minutes. Then fix access, then facts, then
        content, and measure every week. The businesses that do this steadily give the assistants every reason to
        name them.
      </p>
    </div>
  )
}
