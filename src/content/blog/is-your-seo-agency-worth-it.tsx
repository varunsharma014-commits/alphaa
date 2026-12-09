import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "is-your-seo-agency-worth-it",
  title: "Is Your SEO Agency Worth It? A 10-Minute Audit",
  description:
    "A ten-minute audit to judge whether your SEO agency earns its retainer: six checks you can run with no tools, and what a good answer looks like.",
  subtitle:
    "A worthwhile agency can show you work that changed something on your site or your public profiles, and this audit takes about ten minutes to run.",
  date: "2026-07-21",
  updated: "2026-10-01",
  readMins: 9,
  tag: "Guide",
  kind: "guide",
  keyphrase: "is my seo agency worth it",
  takeaways: [
    "You are not judging whether your agency works hard.",
    "You should be able to list three to six concrete artifacts per month, and this check takes two minutes.",
    "Your homepage source shows in two minutes whether schema markup, a descriptive title and a meta description are in place.",
    "Ask ChatGPT, Gemini, or Perplexity the question a customer would ask and see whether you are named accurately, absent, or named with wrong details.",
    "A good report recommends decisions, not just charts, and you can check it in two minutes.",
  ],
  sources: [
    { title: "Google Search Essentials (formerly Webmaster Guidelines)", publisher: "Google Search Central", url: "https://developers.google.com/search/docs/essentials" },
    { title: "SEO Starter Guide: The Basics", publisher: "Google Search Central", url: "https://developers.google.com/search/docs/fundamentals/seo-starter-guide" },
    { title: "Tips to improve your local ranking on Google", publisher: "Google Help", url: "https://support.google.com/business/answer/7091" },
    { title: "AI Features and Your Website", publisher: "Google Search Central", url: "https://developers.google.com/search/docs/appearance/ai-features" },
  ],
}

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <em>By the Agent Winnie team — we build an AI agent that checks what ChatGPT, Gemini, Claude and Perplexity say about local businesses. This audit is the sequence we
        actually use when an owner asks us whether they are getting their money&apos;s worth.</em>
      </p>

      <p>
        <strong>Short answer:</strong> Your SEO agency is worth it if it can show you work that changed something on your site or your public
        profiles, tied to a number that moved, in language you understand. It is probably not worth it if the monthly
        report is a traffic chart with no decisions attached.
      </p>

      <p>
        It is also a bad sign if nobody can name what shipped last month, or if the answer to &quot;what did we
        change?&quot; is a list of activities rather than a list of outcomes. Below is a six-check audit that takes
        about ten minutes and requires no tools you don&apos;t already have.
      </p>

      <h2>What am I actually judging when I audit my SEO agency?</h2>
      <p>
        You are not judging whether your agency works hard. You are judging whether the work is
        <strong> compounding</strong> — whether each month leaves behind an asset (a page, a fixed technical
        issue, a review, a citation, a schema block) that keeps paying after the invoice clears. Retainer SEO
        goes wrong in a specific, recognizable way: the activity stays constant, the assets stop accumulating,
        and the reporting shifts from what changed to what was done.
      </p>
      <p>
        One caveat worth stating up front, because it cuts both ways: SEO is genuinely slow, and a flat month is
        not evidence of failure. Six flat months with no shipped assets is a different story. Judge the trend and
        the artifacts, not a single report.
      </p>

      <h2>Check 1: Can you name what your agency shipped last month?</h2>
      <p>
        You should be able to list three to six concrete artifacts per month, and this check takes two minutes. Open the last three monthly reports side by side. Write down, for each month, the specific things that
        now exist that did not exist before — a new service page, a fixed redirect chain, twelve review
        responses, a schema block, a Google Business Profile update.
      </p>
      <p>
        <strong>Good answer:</strong> you can list three to six concrete artifacts per month, and you could click
        to see most of them. <strong>Bad answer:</strong> the reports describe effort — &quot;ongoing keyword
        research,&quot; &quot;continued optimization,&quot; &quot;monitored rankings&quot; — with nothing you can
        point at. &quot;Optimization&quot; that produces no artifact is the single most common form of retainer
        busywork.
      </p>

      <h2>Check 2: What does my homepage source code reveal about my agency?</h2>
      <p>
        Your homepage source shows in two minutes whether schema markup, a descriptive title and a meta description are in place. This is the fastest technical tell in existence. Open your homepage, right-click, choose
        &quot;View Page Source,&quot; and press Ctrl-F (Cmd-F on Mac). Search for these three strings:
      </p>
      <ul>
        <li>
          <strong>application/ld+json</strong> — this is structured data (schema markup): a machine-readable
          block that tells search and AI engines what your business is, where it is, and what it offers. A local
          business site under active management should have it. Zero hits after a year of retainers is a real
          finding.
        </li>
        <li>
          <strong>&lt;title&gt;</strong> — read what comes after it. It should describe what you do and where,
          in words a customer would use. If it says &quot;Home&quot; or &quot;Welcome to Our Website,&quot; that
          is a two-minute fix nobody made.
        </li>
        <li>
          <strong>name=&quot;description&quot;</strong> — same test. Missing or generic is a finding.
        </li>
      </ul>
      <p>
        Then check <strong>yourdomain.com/robots.txt</strong> in your browser. If you see
        <strong> Disallow: /</strong> on a line by itself, your site is asking crawlers not to index it at all.
        That is rare, but we have found it on live sites under paid management, and it is catastrophic and
        invisible from a traffic chart alone.
      </p>

      <h2>Check 3: What does an AI engine say about my business?</h2>
      <p>
        Ask ChatGPT, Gemini, or Perplexity the question a customer would ask and see whether you are named accurately, absent, or named with wrong details. This is the check almost no agency report covers yet, and it is increasingly the one that predicts
        customers. Open ChatGPT, Gemini, or Perplexity and ask the question a customer would ask — not your
        business name, but the need: &quot;who is the best [your service] in [your city]?&quot; Then ask a
        direct one: &quot;tell me about [your business name] in [your city].&quot;
      </p>
      <p>
        Three outcomes, each meaning something different:
      </p>
      <ul>
        <li>
          <strong>You are named, accurately.</strong> Good. Note which sources it cites — that tells you where
          your evidence is actually coming from.
        </li>
        <li>
          <strong>You are absent, competitors are named.</strong> Your public evidence is thinner or less
          consistent than theirs. This is workable and is the core of{" "}
          <Link href="/blog/what-is-answer-engine-optimization">answer engine optimization</Link>.
        </li>
        <li>
          <strong>You are named, with wrong details.</strong> Old address, closed hours, services you dropped.
          This is the most urgent version, because the engine is confidently telling customers something false
          about you.
        </li>
      </ul>
      <p>
        Why this belongs in an agency audit: roughly two-thirds of Google searches now end without a single
        click to a website (SparkToro/Similarweb, 2026), and 65% of consumers now use AI tools to research
        products before buying (Clutch, 2026). An agency reporting only on rankings and sessions is reporting on
        a shrinking share of how customers actually find you. That is not necessarily incompetence — it is a
        scope that has not been updated.
      </p>

      <h2>Check 4: Does my agency&apos;s report recommend any decisions?</h2>
      <p>
        A good report recommends decisions, not just charts, and you can check it in two minutes. Take the most recent report and count two things: how many charts it contains, and how many
        <em> decisions</em> it recommends. A decision looks like &quot;we are cutting the three pages that get no
        impressions and consolidating them into one, because X.&quot; A chart is not a decision.
      </p>
      <p>
        <strong>Good answer:</strong> the report tells a short story — here is what we tried, here is what it
        did, here is what we are doing next and why. <strong>Bad answer:</strong> a dashboard export with a
        paragraph of summary that would be equally true for any client. If you could swap in another business
        name and the report would still read correctly, it was not written about you.
      </p>

      <h2>Check 5: Is my agency moving calls, forms and bookings?</h2>
      <p>
        Look at calls, form fills and bookings rather than total sessions. Ignore total sessions. Total traffic is the easiest number to make go up and the least connected to
        revenue. Ask instead: are calls, form fills, or bookings up? If your agency cannot connect its work to
        any of those, it is optimizing a proxy.
      </p>
      <p>
        Be fair here, though — attribution is genuinely hard, especially for local businesses where the customer
        journey ends in a phone call. The failure is not imperfect attribution. The failure is not attempting it,
        and defaulting to sessions because sessions are easy to chart.
      </p>

      <h2>Check 6: Why are my rankings flat but traffic falling?</h2>
      <p>
        If your rankings are stable but traffic is falling, and your agency has no explanation, they are missing
        the most important structural change in search. That pattern usually is not a penalty and usually is not
        their fault — it is what happens when an answer appears above your link. AI Overviews now appear in up to
        ~48% of commercial-intent searches (BrightEdge, 2026), which is precisely where buying decisions happen.
      </p>
      <p>
        What you are testing is whether your agency can explain it. An agency that says &quot;rankings held, so
        we&apos;re fine&quot; is reading a metric that has quietly stopped predicting customers. We unpack that
        exact pattern in <Link href="/blog/zero-click-search">Zero-Click Search</Link>.
      </p>

      <h2>How do I score my SEO agency audit?</h2>
      <p>
        Score it by counting how many of the six checks came back clean: five or six means your agency is doing
        real work, three or four means the relationship is worth renegotiating rather than ending, and two or
        fewer means you are paying a retainer for reporting. Count the clean checks:
      </p>
      <ul>
        <li>
          <strong>5–6 clean:</strong> your agency is doing real work. Push the scope toward AI visibility if it
          isn&apos;t there yet, but don&apos;t fire someone who is shipping.
        </li>
        <li>
          <strong>3–4 clean:</strong> the work is real but the reporting or the scope is stale. This is a
          conversation, not a cancellation. Bring the specific findings.
        </li>
        <li>
          <strong>0–2 clean:</strong> you are paying for activity. Get a written answer to the four questions
          below before your next invoice.
        </li>
      </ul>

      <h2>What questions should I send my SEO agency?</h2>
      <p>
        Send four questions covering what shipped, what they do about AI answers, which metric matters, and what they would cut.
      </p>
      <ul>
        <li>What specifically shipped in the last 90 days that still exists on my site or profiles today?</li>
        <li>What are we doing about AI answers — ChatGPT, Gemini, Perplexity, AI Overviews — and how is it measured?</li>
        <li>Which metric are we actually trying to move this quarter, and why that one?</li>
        <li>What would you stop doing if the budget were cut 30%? (This reveals what they consider filler.)</li>
      </ul>
      <p>
        A good agency answers these in a paragraph each, without defensiveness. Evasive or purely reassuring
        answers are themselves the finding.
      </p>

      <h2>What are the limits of this SEO agency audit?</h2>
      <p>
        This audit is a diagnostic, not a verdict. A few limits on this audit, stated plainly. It is a diagnostic, not a verdict — six checks cannot capture
        everything a competent agency does, and some of the most valuable work (cleaning up a messy site
        migration, killing a toxic backlink profile) leaves little visible trace. SEO also takes months to
        compound, so recency bias will make a new agency look worse than it is. And a failed check is a
        conversation starter, not proof of bad faith; plenty of agencies are doing solid classic SEO and simply
        haven&apos;t added AI visibility to their scope yet.
      </p>
      <p>
        We should also be clear about our own position: Agent Winnie is an alternative to an SEO agency, so we have an
        obvious interest in you asking these questions. That is exactly why the audit above is built from things
        you can verify yourself, in your own browser, without taking our word for any of it. If your agency
        passes, keep them.
      </p>

      <h2>What else do owners ask about auditing an SEO agency?</h2>

      <h3>What if my agency refuses to answer these questions?</h3>
      <p>
        Treat that as the finding. An agency doing real work can usually describe it in a sentence, so
        reluctance is more informative than any report.
      </p>

      <h3>Is a traffic drop automatically the agency&apos;s fault?</h3>
      <p>
        No. Clicks are falling across the board as answers move onto the results page, so judge them on what
        shipped and what moved rather than traffic alone.
      </p>

      <h3>Should I expect my agency to work on AI visibility?</h3>
      <p>
        It is reasonable to ask. If they cannot say which engines they check or what they changed because of it,
        that is a scope gap to negotiate rather than a reason to leave.
      </p>

      <h3>What is a fair price for this kind of work?</h3>
      <p>
        It varies, but what matters is what the retainer buys in shipped changes. Compare the output to the
        alternative of tooling plus a few hours of your own time.
      </p>

      <h2>So is your SEO agency worth it?</h2>
      <p>
        Judge your agency on artifacts and decisions, not effort and charts. Ten minutes — three reports, a view
        source, one AI query, and a hard look at what the reporting actually recommends — will tell you most of
        what you need to know. The check that surprises people most is the AI one, because it is the newest and
        the least likely to be in anyone&apos;s scope: the engines are already answering questions about your
        business, whether or not anyone you pay is watching.
      </p>
      <p>
        The key takeaway is to judge your agency on shipped artifacts and recommended decisions, not effort and
        charts, and to check whether anyone is watching what AI engines say about your business.
      </p>
      <p>
        <em>Last updated July 21, 2026.</em>
      </p>
      <p>
        <Link href="/start">Run the free AI check →</Link>
      </p>
    </div>
  )
}
