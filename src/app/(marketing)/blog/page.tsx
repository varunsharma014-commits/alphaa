import { blogRows } from "@/lib/blog-rows"
import built from "@/content/blog-rows.json"
import { pageMeta } from "@/lib/seo"
import { V3Page, Frame, Section } from "@/components/marketing/v3"
import { BlogList } from "@/components/marketing/v3/pages/BlogList"
import "@/components/marketing/v3/pages/article.css"

export const metadata = {
  ...pageMeta({
    title: "Blog: Small Business Marketing, SEO & AI Search (AEO) Guides",
    description:
      "Practical marketing guides for small businesses: getting more customers from Google, AI assistants like ChatGPT, social media, ads and email.",
    path: "/blog",
  }),
  alternates: { canonical: "/blog", types: { "application/rss+xml": "https://agentwinnie.ai/blog/rss.xml" } },
}

export default function BlogIndexPage() {
  // The build writes the same list to blog-rows.json, which BlogList already has. Only send the rows
  // when that file is missing or out of date (local dev), so they aren't in the page twice.
  const rows = blogRows()
  const upToDate = JSON.stringify(rows) === JSON.stringify(built)

  return (
    <V3Page>
      <Frame top>
        <Section center>
          <p className="v3-kicker">
            The Agent Winnie blog
          </p>
          <h1 className="v3-h1 v3-h1--md">
            More customers, less{" "}
            <span className="v3-blue">marketing work</span>
          </h1>
          <p className="v3-lede">
            Practical, no-fluff marketing guides for small business owners: Google, AI search,
            social media, ads and email, and how to win customers from each.
          </p>
        </Section>

        <Section flush>
          <BlogList rows={upToDate ? undefined : rows} />
        </Section>
      </Frame>
    </V3Page>
  )
}
