import { getAllPosts } from "@/content/blog"
import { pageMeta } from "@/lib/seo"
import { V3Page, Frame, Section } from "@/components/marketing/v3"
import { BlogList, type BlogRow } from "@/components/marketing/v3/pages/BlogList"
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

function formatDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

export default function BlogIndexPage() {
  const posts = getAllPosts()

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
          <BlogList rows={posts.map(({ meta }): BlogRow => [meta.slug, meta.title, meta.description, `${formatDate(meta.date)} · ${meta.readMins} min read`, meta.tag])} />
        </Section>
      </Frame>
    </V3Page>
  )
}
