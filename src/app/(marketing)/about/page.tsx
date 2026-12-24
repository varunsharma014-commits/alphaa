import Link from "next/link"
import { pageMeta } from "@/lib/seo"
import { V3Page, Frame, Section, ServicePills, FinalCta } from "@/components/marketing/v3"
import "@/components/marketing/v3/pages/pages.css"

export const metadata = pageMeta({
  title: "About Agent Winnie: the AI marketing agent for small businesses",
  description:
    "Agent Winnie (agentwinnie.ai) is an AI agent that runs a small business's marketing: SEO and AI search, content, social media and email, with ads in early access. What it does, pricing and contact.",
  path: "/about",
})

const org = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Agent Winnie",
  legalName: "9629033 Canada INC",
  url: "https://agentwinnie.ai",
  logo: "https://agentwinnie.ai/logo.png",
  email: "hi@agentwinnie.ai",
  description: "Agent Winnie is an AI agent that runs marketing for small businesses: SEO and AI search, blog and Google posts, review replies, social media and email, with Google and Meta ads management in early access.",
  address: { "@type": "PostalAddress", streetAddress: "1000 Innovation Drive, Suite 500", addressLocality: "Kanata", addressRegion: "ON", postalCode: "K2K 3E7", addressCountry: "CA" },
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: "hi@agentwinnie.ai" },
}

export default function AboutPage() {
  return (
    <V3Page>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org) }} />
      <Frame top>
      <Section center>
        <ServicePills />
        <h1 className="v3-h1">
          About Agent Winnie.
        </h1>
        <p className="v3-lede">
          Agent Winnie (agentwinnie.ai) is an AI agent that runs your entire marketing, so small business owners get customers without hiring an agency.
        </p>
      </Section>
      <Section>
        <div className="pg-prose">
          <h2>What is Agent Winnie?</h2>
          <p>
            Agent Winnie is software that does the work a marketing agency would do: social media, ads, SEO and AI search, blog posts, Google posts, review
            replies and email. It writes in the owner&apos;s own voice and brand, and the owner approves with one tap. It is built for small, owner-run
            businesses (dentists, plumbers and HVAC companies, law firms, veterinarians, restaurants and clinics) that want customers, not another
            agency bill.
          </p>
          <h2>What does Agent Winnie do each week?</h2>
          <p>Agent Winnie plans the week from the business&apos;s own data and current trends, does the work, and the owner approves anything public with one tap:</p>
          <ul>
            <li>Writes blog posts in the owner&apos;s voice.</li>
            <li>Fixes the website for Google and AI search: it checks 23 things AI reads, from crawler access to structured facts, and writes FAQ answers, structured data and llms.txt.</li>
            <li>Asks ChatGPT, Gemini, Claude and Perplexity the questions customers ask, and reports who got named.</li>
            <li>On the Pro plan: writes Google posts for the business&apos;s Google Business Profile listing and social media posts with images in the business&apos;s brand, ready to publish in one tap, replies to reviews, tracks leads and writes emails that bring past customers back, ready to send in the business&apos;s own email platform.</li>
            <li>On the Growth plan (early access): runs Google and Meta ads for 2 ad accounts, when ads open.</li>
            <li>Sends one short, plain-English note: what it did, what worked, and what needs a yes.</li>
          </ul>
          <h2>How much does Agent Winnie cost?</h2>
          <p>
            Agent Winnie costs $29 a month for Starter, which covers the weekly basics (AI search checks, blog posts, a social post and a Google post a week, and review replies), and $79 for Pro, which adds more of everything plus review requests, email and lead tracking. Both are month to month with no contract, or two months free billed yearly. Growth, which adds Google and Meta ads for 2 ad accounts, is $199 a month in early access, plus $49 a month per additional ad account (Google or Meta). There is no free trial; the{" "}
            <Link href="/start">free check</Link> shows what the AIs say about a business today and plans its first week of marketing. See <Link href="/pricing">pricing</Link>.
          </p>
          <h2>Does Agent Winnie guarantee rankings?</h2>
          <p>
            No. AI assistants decide their own answers, so no one can honestly guarantee a ranking or a timeline. Agent Winnie improves the public signals
            those assistants read and shows, week by week, whether they name the business. If AI names the business in fewer than 1 in 10 of the answers
            Agent Winnie checks over its first 90 days on a paid plan, the next month is free.
          </p>
          <h2>What guides has Agent Winnie published?</h2>
          <p>
            Agent Winnie publishes practical marketing guides for small businesses, including how to get named by AI assistants, such as{" "}
            <Link href="/blog/local-business-ai-readiness-study-2026">what local business sites most often miss</Link>. Browse the <Link href="/blog">guides</Link>.
          </p>
          <h2>Who founded Agent Winnie?</h2>
          <p>
            Agent Winnie was founded by <Link href="/author/varun-sharma">Varun Sharma</Link>, who has spent over a decade in performance marketing.
          </p>
          <h2>How do I contact Agent Winnie?</h2>
          <p>
            Email <a href="mailto:hi@agentwinnie.ai">hi@agentwinnie.ai</a>. Agent Winnie, 1000 Innovation Dr, Kanata, ON K2K 3E7, Canada.
          </p>
          <p>Agent Winnie is not affiliated with OpenAI, Anthropic, Google or Perplexity.</p>
        </div>
      </Section>
      <FinalCta title={<>Running a business is hard.<br /><span>Agent Winnie can help!</span></>} sub="Month to month. Cancel online in a minute." />
      </Frame>
    </V3Page>
  )
}
