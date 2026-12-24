import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "aeo-vs-seo-why-agencies-fail",
  title: "AEO vs SEO: Why Traditional Agencies Fall Short",
  description:
    "Should you hire an SEO agency or invest in AEO in 2026? A clear, honest comparison of cost, speed, and where customers actually find you — Google's links vs.",
  subtitle:
    "SEO optimises you for Google's ranked links while AEO optimises you for the answer itself, and most agencies are still staffed and priced for the former.",
  date: "2026-06-17",
  updated: "2026-10-01",
  readMins: 6,
  tag: "Comparison",
  kind: "comparison",
  keyphrase: "aeo vs seo",
  takeaways: [
    "Customers increasingly ask ChatGPT or read Google’s AI Overview and act on the recommendation instead of clicking through ranked links.",
    "A traditional SEO agency optimizes for Google’s ranked links, while AEO optimizes for AI answers plus Google.",
    "Agencies are built around keywords, backlinks, and slow manual retainers, while AI visibility runs on a different playbook.",
    "Let’s be honest: Google isn’t going anywhere, and classic SEO still drives real traffic.",
    "AEO improves the public signals AI assistants favor.",
  ],
  sources: [
    { title: "AI Features and Your Website", publisher: "Google Search Central", url: "https://developers.google.com/search/docs/appearance/ai-features" },
    { title: "Google Search Essentials (formerly Webmaster Guidelines)", publisher: "Google Search Central", url: "https://developers.google.com/search/docs/essentials" },
    { title: "Overview of OpenAI Crawlers", publisher: "OpenAI", url: "https://platform.openai.com/docs/bots" },
    { title: "Creating Helpful, Reliable, People-First Content", publisher: "Google Search Central", url: "https://developers.google.com/search/docs/fundamentals/creating-helpful-content" },
  ],
}

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <strong>Short answer:</strong> SEO optimizes you for Google&apos;s blue links. AEO (Answer Engine
        Optimization) optimizes you to be named inside AI answers — ChatGPT, Claude, Gemini, Perplexity, and
        Google AI. As more people ask AI instead of scrolling search results, agencies built only for the old
        game leave money on the table. SEO still matters; it&apos;s just no longer the whole picture.
      </p>

      <h2>What&apos;s actually changing in how customers find businesses?</h2>
      <p>
        Customers increasingly ask ChatGPT or read Google&apos;s AI Overview and act on the recommendation
        instead of clicking through ranked links.{" "}
        For 20 years, &quot;getting found&quot; meant ranking on the first page of Google so someone would{" "}
        <em>click your link</em>. Increasingly, people don&apos;t click anything — they ask ChatGPT &quot;who&apos;s
        the best [your service] near me?&quot; or read Google&apos;s AI Overview and act on the recommendation
        without visiting ten websites.
      </p>
      <p>
        That shifts the goal. It&apos;s no longer only &quot;rank a page&quot; — it&apos;s &quot;be the business
        the AI names and cites.&quot; That&apos;s what AEO is for.
      </p>

      <h2>How do SEO and AEO compare side by side?</h2>
      <p>
        A traditional SEO agency optimizes for Google&apos;s ranked links, while AEO optimizes for AI answers
        plus Google.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>&nbsp;</th>
              <th>Traditional SEO agency</th>
              <th>AEO (e.g. Agent Winnie)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Optimizes for</strong></td>
              <td>Google&apos;s ranked links</td>
              <td>AI answers + Google</td>
            </tr>
            <tr>
              <td><strong>Where customers see you</strong></td>
              <td>Page 1 of Google (if you click)</td>
              <td>Inside ChatGPT / Claude / Gemini / Perplexity answers, AI Overviews, and Google</td>
            </tr>
            <tr>
              <td><strong>Typical cost</strong></td>
              <td>$1,000–$3,000 / month</td>
              <td>A flat monthly plan, with a free plan to start</td>
            </tr>
            <tr>
              <td><strong>What you get</strong></td>
              <td>Audits &amp; recommendations you (or your team) implement</td>
              <td>Done-for-you content, schema, Google posts, and llms.txt — automated</td>
            </tr>
            <tr>
              <td><strong>Your effort</strong></td>
              <td>Calls, approvals, manual changes</td>
              <td>Set up once, runs on autopilot</td>
            </tr>
            <tr>
              <td><strong>Contracts</strong></td>
              <td>Often 6–12 month retainers</td>
              <td>Monthly, cancel anytime</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Why do SEO agencies struggle with AI search?</h2>
      <p>
        Agencies are built around keywords, backlinks, and slow manual retainers, while AI visibility runs on a
        different playbook.
      </p>
      <ul>
        <li>
          <strong>They&apos;re built around keywords and backlinks.</strong> AI engines don&apos;t rank links the
          same way — they retrieve and summarize the web, favoring businesses with clear, structured,
          well-cited information.
        </li>
        <li>
          <strong>The retainer model is slow and manual.</strong> Most of a retainer goes to reporting and
          meetings, not shipping the structured data, content, and listings AI engines actually read.
        </li>
        <li>
          <strong>It&apos;s a different playbook.</strong> Schema markup, an llms.txt, a consistent Google
          Business Profile, FAQ content, and not blocking AI crawlers — these move AI visibility, and most
          agencies aren&apos;t set up to do them at this price point, automatically.
        </li>
      </ul>

      <h2>Does SEO still matter in the age of AI search?</h2>
      <p>
        Let&apos;s be honest: Google isn&apos;t going anywhere, and classic SEO still drives real traffic. AEO
        doesn&apos;t replace SEO — it extends it to where attention is moving. The good news is the foundations
        overlap: clean technical SEO, structured data, fresh content, and a strong Google presence help you in{" "}
        <em>both</em> ranked results and AI answers. AEO just makes sure those foundations are also optimized
        for how AI engines read and cite the web.
      </p>

      <h2>How does AEO actually work?</h2>
      <p>
        AEO improves the public signals AI assistants favor — clear, consistent, easy-to-cite information — so
        your business is the obvious option when an engine answers a question.{" "}
        AI assistants answer using a mix of what they&apos;ve indexed and live web retrieval (RAG). They favor
        sources that are clear, consistent, and easy to cite. AEO improves exactly those signals — accurate
        schema, an{" "}
        <Link href="/blog/how-to-create-llms-txt-file">llms.txt</Link>, an active Google Business Profile, and
        on-topic content — so when an engine summarizes the web to answer a question, your business is the
        obvious, well-described option. No one can edit an AI model&apos;s internals; you influence the public
        signals it reads.
      </p>

      <h2>Where do SEO and AEO actually overlap?</h2>
      <p>
        More than the marketing on either side suggests. The overlap is the technical and editorial groundwork, and
        it is the reason moving to AEO is an extension of good SEO rather than a replacement for it.
      </p>
      <ul>
        <li>
          <strong>Crawlability.</strong> A page a crawler cannot fetch or render cannot rank and cannot be quoted.
          Server-rendered HTML, a working sitemap and an unblocked robots.txt serve both goals identically.
        </li>
        <li>
          <strong>Structured data.</strong> Schema has always helped search engines understand a page; it now also
          gives an assistant typed facts instead of guessed ones.
        </li>
        <li>
          <strong>Clear, specific content.</strong> The page that answers a question directly tends to rank and to
          be lifted. The difference is that AEO rewards the paragraph rather than the page.
        </li>
        <li>
          <strong>Consistent business details.</strong> Name, address, phone and hours matching everywhere has been
          local SEO advice for a decade. It now also decides whether an assistant will state your details at all.
        </li>
      </ul>
      <p>
        Where they genuinely diverge is the goal and the measurement. SEO optimises a page to be chosen from a list
        of links and measures clicks. AEO optimises the facts about your business to be repeated inside an answer,
        and measures whether you get named. An agency that treats the second as a rebrand of the first will keep
        reporting rankings while the answer in front of your customer names someone else.
      </p>

      <h2>What should you ask an agency before you sign or renew?</h2>
      <p>
        Ask four questions, and judge the answers on specifics rather than confidence. They separate an agency
        doing real work from one selling activity reports.
      </p>
      <ol>
        <li>
          <strong>What shipped last month, and what moved because of it?</strong> A good answer names a change to
          your site or your public profiles and the metric it was meant to affect. A bad answer lists hours spent,
          keywords &quot;targeted&quot; or reports delivered.
        </li>
        <li>
          <strong>Which AI engines do you check, and what did they say about us?</strong> If nobody has ever asked
          ChatGPT, Gemini, Perplexity or Claude your category question, the agency has no visibility into the
          surface where a growing share of your customers now start.
        </li>
        <li>
          <strong>Who owns our Google Business Profile and our listings?</strong> You should. Agencies that hold
          your profile under their own account make leaving expensive, and profile accuracy is the highest-leverage
          thing in local AI visibility.
        </li>
        <li>
          <strong>What happens to the work if we stop paying?</strong> Content, schema and corrected listings stay.
          Rented links and third-party widgets disappear. The ratio tells you how much of the retainer is building
          an asset and how much is renting one.
        </li>
      </ol>
      <p>
        None of this requires you to understand the technical detail. It requires the agency to describe what it
        changed in language you can check, which is the part that distinguishes the good ones. If you want to run
        the check yourself first, our{" "}
        <Link href="/blog/is-your-seo-agency-worth-it">ten-minute SEO agency audit</Link> walks through six tests
        you can do without any tools.
      </p>

      <h2>What else do people ask about AEO vs SEO agencies?</h2>

      <h3>Should I fire my SEO agency and start over?</h3>
      <p>
        Usually not. Ask whether they can show work that changed something on your site or profiles, and whether
        they measure AI answers at all. If the answer to both is no, renegotiate the scope first.
      </p>

      <h3>Can an agency do AEO if I ask them to?</h3>
      <p>
        Some can. The practical test is whether they talk about retrieval, entity consistency and third-party
        corroboration, or whether they relabel the same keyword-and-backlink retainer as AEO.
      </p>

      <h3>Do I need to stop doing SEO to do AEO?</h3>
      <p>
        No, and you should not. Crawlability, structured data and clear pages serve both, so AEO is mostly an
        extension of the fundamentals rather than a replacement for them.
      </p>

      <h3>How is AEO priced compared with an agency retainer?</h3>
      <p>
        Doing it yourself costs time rather than money, tools sit in the low hundreds per month, and agency
        retainers typically start near ten times that. The gap is mostly human labour, not capability.
      </p>

      <h2>Should you hire an SEO agency or invest in AEO in 2026?</h2>
      <p>
        Most businesses are best served by getting the AEO foundations in place first, then layering paid SEO
        only where it pays back.
      </p>
      <ul>
        <li><strong>If you have budget and a team to execute</strong>, a good SEO agency can still be worth it for competitive, link-driven niches.</li>
        <li><strong>If you want to be found on AI search without a $1,000+/mo retainer</strong>, AEO is the faster, cheaper path — and it covers the channel that&apos;s growing fastest.</li>
        <li><strong>Most businesses</strong> are best served by getting the AEO foundations in place first (they&apos;re cheap, automatable, and compounding), then layering paid SEO only where it pays back.</li>
      </ul>

      <p>
        The key takeaway is that AEO extends SEO rather than replacing it: put the cheap, compounding AEO
        foundations in place first so AI engines can name and cite you, then add SEO spend only where it pays
        back.
      </p>

      <hr />
      <p>
        <strong>Curious where you stand?</strong>{" "}
        <Link href="/start">Run a free 60-second AI visibility scan →</Link> and see whether ChatGPT, Gemini, and
        Perplexity already know your business.
      </p>
    </div>
  )
}
