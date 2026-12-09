import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "ai-crawlers-in-server-logs",
  title: "How to Find AI Crawlers in Your Server Logs (2026)",
  description:
    "How to find AI crawlers in your server logs: the user agents for ChatGPT, Claude, Perplexity and Google, how to verify them, and what the visits tell you.",
  subtitle:
    "You find AI crawlers in your server logs by filtering requests for the user agents OpenAI, Anthropic, Perplexity and Google publish, then checking each IP against the ranges or DNS names those companies list.",
  date: "2026-12-02",
  updated: "2026-12-02",
  readMins: 6,
  tag: "Guide",
  kind: "guide",
  keyphrase: "ai crawlers in server logs",
  takeaways: [
    "OpenAI, Anthropic and Perplexity each run separate bots for training, search indexing and fetches a user triggers.",
    "A user agent string can be faked, so confirm each visit against the IP ranges or DNS names the company publishes.",
    "Search bots such as OAI-SearchBot, Claude-SearchBot and PerplexityBot show whether your pages can be found in AI search.",
    "User-triggered fetchers such as ChatGPT-User and Perplexity-User mean a person's question led an assistant to your page.",
    "Google-Extended never appears in logs, because it is only a robots.txt token, not a separate crawler.",
  ],
  sources: [
    {
      title: "Overview of OpenAI Crawlers",
      publisher: "OpenAI",
      url: "https://developers.openai.com/api/docs/bots",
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
      title: "Verify Requests from Google Crawlers and Fetchers",
      publisher: "Google for Developers",
      url: "https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot",
    },
    {
      title: "Google's common crawlers and user agents",
      publisher: "Google for Developers",
      url: "https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers",
    },
  ],
}

const ext = { target: "_blank", rel: "noopener" } as const

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <strong>Short answer:</strong> To find AI crawlers in your server logs, filter your access log for the user
        agents OpenAI, Anthropic and Perplexity publish, such as GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot and
        PerplexityBot. Then confirm each IP against the ranges those companies list, because anyone can fake a user
        agent. Start with the last 30 days.
      </p>

      <p>
        This guide is for business owners, marketers and the web person who looks after the site. It lists the bots
        that matter for AI search, shows how to search a log for them, explains how to tell a real visit from a fake one,
        and covers what each kind of visit means for whether ChatGPT, Claude and Perplexity can use your pages.
      </p>

      <h2>Why should you look for AI crawlers in your server logs?</h2>
      <p>
        You should look because your server logs are the only place that shows whether AI companies can actually reach
        your pages, which analytics tools miss. Bots rarely run the JavaScript that Google Analytics needs, so a page
        fetched by an AI search crawler leaves no trace in your traffic reports. It does leave a line in the access log
        your web server or CDN keeps.
      </p>
      <p>
        That line answers questions nothing else can. Is your robots.txt or firewall blocking the bots you want? Which
        pages do AI search crawlers read most? Did a customer&apos;s question in ChatGPT or Perplexity lead the assistant
        to open your pricing page today? Our guide to{" "}
        <Link href="/blog/how-to-track-ai-traffic-google-analytics">tracking AI traffic in Google Analytics</Link> covers
        the human visitors who click through; the logs cover the machines that read your pages before anyone clicks.
      </p>

      <h2>Which AI crawler user agents should you look for?</h2>
      <p>
        You should look for three kinds of AI bot from each company: a training crawler, a search crawler and a fetcher a
        user triggers. OpenAI, Anthropic and Perplexity each document their bots, and the names below come from their own
        pages, which also say version numbers in the strings may change.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>User agent</th>
              <th>Company</th>
              <th>What it does</th>
              <th>Published IP list</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>GPTBot</td>
              <td>OpenAI</td>
              <td>Crawls content that may be used to train its models</td>
              <td>openai.com/gptbot.json</td>
            </tr>
            <tr>
              <td>OAI-SearchBot</td>
              <td>OpenAI</td>
              <td>Surfaces sites in ChatGPT&apos;s search features</td>
              <td>openai.com/searchbot.json</td>
            </tr>
            <tr>
              <td>ChatGPT-User</td>
              <td>OpenAI</td>
              <td>Visits a page when a ChatGPT user&apos;s request needs it</td>
              <td>openai.com/chatgpt-user.json</td>
            </tr>
            <tr>
              <td>ClaudeBot</td>
              <td>Anthropic</td>
              <td>Collects content that could contribute to model training</td>
              <td>Linked from Anthropic&apos;s help page</td>
            </tr>
            <tr>
              <td>Claude-SearchBot</td>
              <td>Anthropic</td>
              <td>Indexes content to improve Claude&apos;s search results</td>
              <td>Linked from Anthropic&apos;s help page</td>
            </tr>
            <tr>
              <td>Claude-User</td>
              <td>Anthropic</td>
              <td>Fetches a page when someone asks Claude a question</td>
              <td>Linked from Anthropic&apos;s help page</td>
            </tr>
            <tr>
              <td>PerplexityBot</td>
              <td>Perplexity</td>
              <td>Surfaces and links sites in Perplexity results; not for training</td>
              <td>perplexity.ai/perplexitybot.json</td>
            </tr>
            <tr>
              <td>Perplexity-User</td>
              <td>Perplexity</td>
              <td>Visits a page to answer a user&apos;s question</td>
              <td>perplexity.ai/perplexity-user.json</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        The details are on OpenAI&apos;s{" "}
        <a href="https://developers.openai.com/api/docs/bots" {...ext}>
          Overview of OpenAI Crawlers
        </a>
        , Anthropic&apos;s{" "}
        <a
          href="https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler"
          {...ext}
        >
          crawler help page
        </a>{" "}
        and Perplexity&apos;s{" "}
        <a href="https://docs.perplexity.ai/guides/bots" {...ext}>
          Perplexity Crawlers
        </a>{" "}
        page. OpenAI also lists OAI-AdsBot, which only visits pages submitted as ads in ChatGPT.
      </p>

      <h2>Why don&apos;t Google&apos;s AI features show up as a separate bot?</h2>
      <p>
        Google&apos;s AI features do not show up as a separate bot because Google uses its normal crawlers, and its AI
        training control is a robots.txt token rather than a user agent. Google&apos;s list of{" "}
        <a href="https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers" {...ext}>
          common crawlers and user agents
        </a>{" "}
        says Google-Extended has no separate HTTP request user agent string; crawling is done with existing Google user
        agents.
      </p>
      <p>
        So a search for &quot;Google-Extended&quot; in your logs will always come back empty, and that is expected.
        Googlebot is what fetches pages for Search, including the AI Overviews and AI Mode results built from the index.
        If Googlebot reaches your pages, Google&apos;s AI features can draw on them. Our guide to{" "}
        <Link href="/blog/how-google-ai-overviews-choose-sources">how AI Overviews choose sources</Link> explains the
        rest.
      </p>

      <h2>How do you search your server logs for AI crawlers step by step?</h2>
      <p>
        There are five steps: get the raw access log, search it for the AI user agents, count visits per bot, list the
        pages they fetched, and note the status codes they received. Most hosts let you download logs from the control
        panel, and CDNs such as Cloudflare show bot traffic in their own dashboards.
      </p>
      <ol>
        <li>
          <strong>Get the raw log.</strong> Download the access log from your host, or ask your web person for the last
          30 days. On a typical Linux server running Nginx or Apache it lives in a file named access.log. Managed
          website builders often do not expose raw logs at all, in which case your CDN&apos;s analytics is the next best
          source.
        </li>
        <li>
          <strong>Search for the AI user agents.</strong> A single command finds every line from the bots in the table:{" "}
          <code>
            grep -Ei &quot;GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User&quot;
            access.log
          </code>
          . On Windows, PowerShell&apos;s Select-String does the same job.
        </li>
        <li>
          <strong>Count visits per bot.</strong> Pipe the matches through <code>grep -oEi</code> with the same pattern,
          then <code>sort | uniq -c</code>, to see how many requests each bot made. A bot with zero visits is the first
          thing to investigate.
        </li>
        <li>
          <strong>List the pages they fetched.</strong> Pull the request path from each matching line and count it. The
          pages AI search bots read most are the ones worth keeping accurate first.
        </li>
        <li>
          <strong>Check the status codes.</strong> A 200 means the bot got the page. A run of 403 or 429 responses
          usually means a firewall, bot-protection setting or rate limit is turning it away.
        </li>
      </ol>
      <p>
        OpenAI notes that its bots may add a &quot;robots.txt&quot; marker to the user agent when they fetch your
        robots.txt file, which helps if your logs do not record paths. Our guide to{" "}
        <Link href="/blog/ai-crawlers-robots-txt-guide">AI crawlers and robots.txt</Link> covers the rules themselves.
      </p>

      <h2>How do you verify that an AI crawler visit is real?</h2>
      <p>
        You verify a visit by checking that its IP address belongs to the company the user agent claims, because the user
        agent is just text that any scraper can copy. OpenAI publishes JSON files of IP ranges for each of its bots,
        Perplexity publishes one for PerplexityBot and one for Perplexity-User, and Anthropic links its list of IP
        addresses from its crawler help page.
      </p>
      <p>
        For Google, the method is DNS. Google&apos;s page{" "}
        <a href="https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot" {...ext}>
          Verify Requests from Google Crawlers and Fetchers
        </a>{" "}
        says to run a reverse DNS lookup on the IP from your logs with the host command, check that the name ends in
        googlebot.com, google.com or googleusercontent.com, then run a forward lookup on that name and confirm it returns
        the same IP. Google also publishes JSON lists of its crawler IP ranges for checking at scale.
      </p>
      <p>
        A request that claims to be GPTBot or ClaudeBot from an IP outside the published ranges is not from that company.
        It is a scraper borrowing the name, and you can block it without affecting your AI search visibility. The reverse
        mistake is more costly: blocking a real search bot because a firewall rule treated every AI user agent as a
        scraper.
      </p>

      <h2>What do AI crawler visits tell you about your AI visibility?</h2>
      <p>
        AI crawler visits tell you whether AI systems can read your pages, not whether they recommend you. Each kind of
        bot answers a different question, so read them separately rather than adding them up.
      </p>
      <ul>
        <li>
          <strong>Search bots</strong> (OAI-SearchBot, Claude-SearchBot, PerplexityBot) show your pages are being indexed
          for AI search. OpenAI says sites opted out of OAI-SearchBot will not be shown in ChatGPT search answers, though
          they can still appear as navigational links.
        </li>
        <li>
          <strong>User-triggered fetchers</strong> (ChatGPT-User, Claude-User, Perplexity-User) mean a person&apos;s
          question led an assistant to open your page right then. These are the closest thing in your logs to evidence of
          being considered for an answer.
        </li>
        <li>
          <strong>Training crawlers</strong> (GPTBot, ClaudeBot) relate to future models. Blocking them is a business
          choice about training, separate from search visibility, and each company treats the two settings
          independently.
        </li>
      </ul>
      <p>
        Note that fetchers a user triggers may not follow robots.txt. OpenAI says robots.txt rules may not apply to
        ChatGPT-User, and Perplexity says Perplexity-User generally ignores them because a user requested the fetch. To
        see whether visits turn into mentions, you still have to ask the assistants. Our guide on{" "}
        <Link href="/blog/how-to-measure-ai-visibility">how to measure AI visibility</Link> covers that half.
      </p>

      <h2>What should you do if AI crawlers never visit your site?</h2>
      <p>
        If AI crawlers never visit, check your robots.txt, your firewall and your CDN&apos;s bot settings first, because a
        blanket block is the most common cause. Look for a <code>Disallow: /</code> under a wildcard or an AI bot name,
        and for security rules that challenge or block automated traffic by default.
      </p>
      <p>
        Perplexity&apos;s crawler page notes that a web application firewall may need explicit rules to let its bots in,
        and gives example settings for Cloudflare and AWS. Our guide to{" "}
        <Link href="/blog/cloudflare-blocking-ai-crawlers">Cloudflare blocking AI crawlers</Link> walks through the
        settings that most often cause this. If nothing is blocked and the bots still do not come, the site may simply be
        new or thinly linked; our guide to{" "}
        <Link href="/blog/ai-visibility-for-a-new-website">AI visibility for a new website</Link> covers that case.
      </p>
      <p>
        Agent Winnie&apos;s weekly check includes what AI assistants can read on your site, alongside what ChatGPT, Gemini,
        Claude and Perplexity actually say about you. You can see the second half in about a minute with the{" "}
        <Link href="/start">free 60-second AI check</Link>.
      </p>

      <h2>What else do people ask about AI crawlers in server logs?</h2>

      <h3>Can I see AI crawlers in Google Analytics?</h3>
      <p>
        Usually not, because crawlers rarely run the JavaScript that Google Analytics depends on. Your server or CDN logs
        record every request, so they are the reliable place to see bot visits; Analytics shows the people who click
        through from AI answers.
      </p>

      <h3>Does a visit from GPTBot mean ChatGPT will recommend me?</h3>
      <p>
        No, a GPTBot visit means OpenAI collected the page for possible model training, not that ChatGPT will mention
        you. Search visibility in ChatGPT is managed by OAI-SearchBot, and recommendations depend on what the page and
        other sources say.
      </p>

      <h3>Should I block AI training crawlers like GPTBot and ClaudeBot?</h3>
      <p>
        That is a business decision, and blocking them does not block AI search bots, because each company runs search
        and training through separate user agents. Many businesses allow the search bots and decide on training bots
        separately.
      </p>

      <h3>How often do AI crawlers visit a website?</h3>
      <p>
        There is no fixed schedule, and visit rates vary by site and by bot. Your own logs are the only reliable answer
        for your site, so compare 30-day counts per bot over time rather than relying on general figures.
      </p>

      <h3>What if a bot claims to be ClaudeBot but the IP is not Anthropic&apos;s?</h3>
      <p>
        Then it is not ClaudeBot, and you can treat it like any other unknown scraper. Anthropic says a crawler with a
        source IP on its published list is coming from Anthropic, so check the list before you block anything.
      </p>
    </div>
  )
}
