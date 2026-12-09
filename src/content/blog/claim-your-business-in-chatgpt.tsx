import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "claim-your-business-in-chatgpt",
  title: "How to Claim Your Business in ChatGPT (2026 Guide)",
  description:
    "How to claim your business in ChatGPT through Business Hub: who is eligible, each verification method, what you can edit, insights, and what it won't change.",
  subtitle:
    "Open Business Hub in ChatGPT on the web, find your listing, verify by phone, business email, DNS record or Shopify, then wait for OpenAI to approve the claim.",
  date: "2026-12-01",
  updated: "2026-12-01",
  readMins: 6,
  tag: "Guide",
  kind: "guide",
  keyphrase: "claim your business in chatgpt",
  takeaways: [
    "OpenAI launched Businesses in ChatGPT in beta on 10 November 2026, with Business Hub as the place to claim and manage a profile.",
    "You verify a claim by business phone, business email, a DNS TXT record on your domain, or a connected Shopify store.",
    "A claimed profile gets a blue check, editable details and insights on mentions, website clicks and discovery topics.",
    "OpenAI says claiming does not guarantee higher placement or sales; ChatGPT keeps making independent recommendations.",
    "Local listings can only be claimed if ChatGPT already has one; adding a new local listing is generally unavailable.",
  ],
  sources: [
    {
      title: "Introducing Businesses in ChatGPT",
      publisher: "OpenAI",
      url: "https://openai.com/index/introducing-businesses-chatgpt/",
    },
    {
      title: "Setting up your business on ChatGPT",
      publisher: "OpenAI Help Center",
      url: "https://help.openai.com/en/articles/20001635-setting-up-your-business-on-chatgpt",
    },
    {
      title: "Businesses in ChatGPT: Claim Your Business",
      publisher: "OpenAI",
      url: "https://openai.com/business/businesses-in-chatgpt/",
    },
    {
      title: "Product feed schema – Agentic Commerce",
      publisher: "OpenAI Developers",
      url: "https://developers.openai.com/commerce/specs/feed/",
    },
  ],
}

const ext = { target: "_blank", rel: "noopener" } as const

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <strong>Short answer:</strong> To claim your business in ChatGPT, sign in to ChatGPT on the web, open
        Business Hub, search for your listing, and verify it by business phone, business email, a DNS record on your
        website domain, or your Shopify store. OpenAI then reviews the claim and emails a decision. Claiming lets you
        correct your details and see insights.
      </p>

      <p>
        This guide is for owners and the people who manage their marketing. It covers who can claim, each
        verification route, what you can change once approved, what the insights mean, and the limits OpenAI states
        plainly. Everything here comes from OpenAI&apos;s own announcement and help pages, read on 1 December 2026.
        The program is in beta, so details will move.
      </p>

      <h2>What is Businesses in ChatGPT?</h2>
      <p>
        Businesses in ChatGPT is OpenAI&apos;s beta program that lets a business claim its profile, keep its
        information current, and see how people engage with it inside ChatGPT. OpenAI{" "}
        <a href="https://openai.com/index/introducing-businesses-chatgpt/" {...ext}>
          announced it on 10 November 2026
        </a>
        , saying it gives businesses a new way to reach the 1.2 billion people it says use ChatGPT each week.
      </p>
      <p>
        It has three parts. Business Hub is the dashboard where you claim and edit the profile. Insights show
        aggregated mentions, website clicks and discovery topics. Business Agents are an optional chat assistant
        that answers customer questions from information you provide, available to eligible ecommerce and online
        service businesses. On 19 November 2026 OpenAI added that ecommerce and online service businesses outside the
        U.S. can now claim and publish agents too.
      </p>
      <p>
        Think of it as ChatGPT&apos;s version of a Google Business Profile: a verified place to state your own facts.
        It sits alongside the listings ChatGPT already reads, such as your{" "}
        <Link href="/blog/google-business-profile-ai-answers">Google Business Profile</Link> and{" "}
        <Link href="/blog/bing-places-for-ai-search">Bing Places</Link>, rather than replacing them.
      </p>

      <h2>Who is eligible to claim a business in ChatGPT?</h2>
      <p>
        You can claim a business if you own it or are authorized to represent it, and eligibility then depends on the
        type of business, its location and the verification methods available. OpenAI&apos;s{" "}
        <a href="https://help.openai.com/en/articles/20001635-setting-up-your-business-on-chatgpt" {...ext}>
          setup guide
        </a>{" "}
        splits businesses into two groups.
      </p>
      <ul>
        <li>
          <strong>Local stores and restaurants.</strong> You search for an existing listing and claim it. Adding a new
          local listing is generally unavailable, and outside the U.S. some listings can be claimed only by business
          phone or website domain.
        </li>
        <li>
          <strong>Ecommerce and online services.</strong> You can claim an existing profile or add one where ChatGPT
          and the required verification are available. Eligible businesses with a website can also set up a Business
          Agent.
        </li>
      </ul>
      <p>
        You do not need an Ads account or a ChatGPT Enterprise agreement to claim. Existing Enterprise customers and
        advertisers can also work through their OpenAI representative. The OpenAI pages we read do not mention a fee
        for claiming a profile.
      </p>

      <h2>How do you claim your business in ChatGPT step by step?</h2>
      <p>
        Claiming takes six steps, starting with finding the right listing in Business Hub and ending with an email
        decision from OpenAI. Here is the order OpenAI&apos;s help article gives.
      </p>
      <ol>
        <li>
          <strong>Sign in to ChatGPT on the web.</strong> Use the account you want to manage the profile with, then
          select Business Hub in the sidebar.
        </li>
        <li>
          <strong>Search for your business by name.</strong> Use the name customers know, and compare the website
          and, for a local business, the street address and city. Several locations can share one website.
        </li>
        <li>
          <strong>Select the matching profile.</strong> Confirm the ChatGPT account that will manage it. Avoid
          claiming another branch or creating a duplicate just to get through.
        </li>
        <li>
          <strong>Choose a verification method.</strong> The listing shows which of phone, business email, website
          domain or Shopify you can use.
        </li>
        <li>
          <strong>Complete the verification.</strong> Enter the code, add the DNS record or connect Shopify, as
          described in the next section.
        </li>
        <li>
          <strong>Wait for approval.</strong> OpenAI reviews the claim and emails its decision or a request for more
          information. You can cancel a claim while it is under review.
        </li>
      </ol>
      <p>
        If you already started a claim, sign in with the same account and look for Continue setup or Continue
        verification rather than starting again. If the listing you need is missing or shows the wrong location,
        OpenAI asks you to contact support with the website and location.
      </p>

      <h2>Which verification method should you use?</h2>
      <p>
        Use the method you can complete without changing public details, which for most businesses with a website is
        the domain TXT record. This table sets out the four routes OpenAI describes.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th>How it works</th>
              <th>Good when</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Business phone</td>
              <td>A code by text message or automated call to the number on the listing</td>
              <td>You answer the listed number yourself</td>
            </tr>
            <tr>
              <td>Business email</td>
              <td>A code sent to the email address associated with the business</td>
              <td>You can read that inbox</td>
            </tr>
            <tr>
              <td>Website domain</td>
              <td>Add the TXT record ChatGPT shows to your DNS, then select Verify domain</td>
              <td>The listed phone goes to a call center or front desk</td>
            </tr>
            <tr>
              <td>Shopify store</td>
              <td>Connect the store from Business Hub or the ChatGPT app in Shopify admin</td>
              <td>You sell on Shopify and can log in as an authorized user</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Two cautions from OpenAI&apos;s guide. Never share a verification code, including with support. And DNS
        changes can take time to appear, so if someone else manages your domain, send them the exact type, host and
        value and wait before selecting Verify domain.
      </p>
      <p>
        Some features also ask for identity verification through Persona, which may request business registration
        details, proof of authority or a government-issued ID. Use the legal name on your registration documents in
        the legal-name field and your trading name where a separate field allows it.
      </p>

      <h2>What can you change once your claim is approved?</h2>
      <p>
        Once approved, you can edit the profile&apos;s website, description, category, logo, cover photo and delivery
        or return policy, and the profile shows a blue check. OpenAI says the check means it verified that an owner or
        authorized representative manages the profile. Edits are reviewed by OpenAI before they publish, some need the
        owner&apos;s Persona verification, and updates can take time to appear in answers.
      </p>
      <p>
        Retailers can also connect a product feed. OpenAI&apos;s{" "}
        <a href="https://developers.openai.com/commerce/specs/feed/" {...ext}>
          product feed schema
        </a>{" "}
        lists nine required product fields (item ID, title, description, URL, brand, seller name, image URL,
        availability and price) plus target and store country. Shopify merchants are already integrated through
        Shopify Catalog and do not need a separate feed. Our{" "}
        <Link href="/blog/shopify-ai-search-optimization">Shopify AI search guide</Link> covers the store side.
      </p>
      <p>
        You can add teammates or an agency as admins from the profile&apos;s Admins menu. Ownership and any
        owner-only steps stay with the owner.
      </p>

      <h2>What do the Business Hub insights actually measure?</h2>
      <p>
        Business Hub insights measure mentions, website clicks and discovery topics over 7 or 28 days, in aggregate
        only. The definitions matter, so read them before you report a number to anyone.
      </p>
      <ul>
        <li>
          <strong>Mentions.</strong> For an online business, a mention counts when ChatGPT references your website;
          the brand name alone does not count. For a local business, it counts when ChatGPT shows a result for that
          location, even if nobody opens it.
        </li>
        <li>
          <strong>Website clicks.</strong> How often people click through to your site from ChatGPT.
        </li>
        <li>
          <strong>Discovery topics.</strong> Common themes in answers that mentioned or cited you. They do not reveal
          individual prompts.
        </li>
      </ul>
      <p>
        OpenAI does not share users&apos; conversations or Business Agent chats with businesses, and a blank metric
        can mean activity has not reached the reporting threshold rather than zero. That makes Business Hub a useful
        first-party signal, but not a full picture of what ChatGPT says about you. Our guide on{" "}
        <Link href="/blog/how-to-measure-ai-visibility">how to measure AI visibility</Link> covers the other numbers
        worth tracking.
      </p>

      <h2>What will claiming your business not do?</h2>
      <p>
        Claiming will not move you up in ChatGPT&apos;s answers. OpenAI&apos;s{" "}
        <a href="https://openai.com/business/businesses-in-chatgpt/" {...ext}>
          claim page
        </a>{" "}
        says ChatGPT continues to make independent recommendations and comparisons, and that claiming does not
        guarantee higher placement or sales. The help article adds that claiming a profile does not change its
        visibility.
      </p>
      <p>
        ChatGPT may also use other sources when it answers questions about your business. So a correct profile is
        one input, not the whole answer. If your website, directory listings or reviews say something different, the
        answer can still be wrong. Our guide to{" "}
        <Link href="/blog/fix-wrong-ai-information-about-your-business">fixing wrong AI information</Link> covers
        those other sources, and{" "}
        <Link href="/blog/how-to-get-recommended-by-chatgpt">how to get recommended by ChatGPT</Link> covers what
        earns a place in the answer in the first place.
      </p>
      <p>
        Agent Winnie cannot claim the profile for you, because OpenAI requires the owner or an authorized person to
        verify. What it does is the work around it: it asks ChatGPT, Gemini, Claude and Perplexity what they say about
        your business every week, flags wrong facts, checks your name, address and phone on the listings AI reads, and
        drafts the website fixes for you to approve. The{" "}
        <Link href="/start">free 60-second AI check</Link> shows what ChatGPT says about you today.
      </p>

      <h2>What else do owners ask about claiming a business in ChatGPT?</h2>

      <h3>Does claiming my business in ChatGPT cost anything?</h3>
      <p>
        The OpenAI announcement, claim page and help article we read do not list a fee for claiming a profile.
        Business Agents can be sponsored as a destination for ChatGPT Ads, which is a separate, paid and clearly
        labeled product.
      </p>

      <h3>Do I need a Business Agent to show up in ChatGPT?</h3>
      <p>
        No, ChatGPT may show information about your business whether or not you have an agent. Publishing an agent is
        optional and currently limited to eligible ecommerce and online service businesses.
      </p>

      <h3>What if my local business does not appear in Business Hub?</h3>
      <p>
        Try the name customers know and check each result&apos;s location, because adding a new local listing is
        generally unavailable. If the listing is missing or opens the wrong branch, OpenAI asks you to contact support
        with your website and location instead of creating a duplicate.
      </p>

      <h3>Can my agency claim my business in ChatGPT for me?</h3>
      <p>
        An agency can manage the profile once an owner or authorized representative has claimed it and added them as
        an admin. Verification and owner-only steps such as Persona identity checks stay with the business owner.
      </p>

      <h3>How long does approval take?</h3>
      <p>
        OpenAI does not publish a fixed review time; its help article says review times vary. It emails the decision
        or a request for more information, and you can check status in Business Hub meanwhile.
      </p>
    </div>
  )
}
