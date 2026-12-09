import Link from "next/link"
import Image from "next/image"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ArrowLeft } from "lucide-react"
import { getAllPosts, getPost } from "@/content/blog"
import { extractFaq } from "@/content/blog/faq"
import { CONTENT_REVIEWED } from "@/content/blog/reviewed"
import { clipDescription, ogImage as ogCard } from "@/lib/seo"
import { AUTHOR, AUTHOR_SCHEMA } from "@/lib/author"
import { V3Page, Frame } from "@/components/marketing/v3"
import "@/components/marketing/v3/pages/article.css"

const SITE = "https://agentwinnie.ai"
const abs = (src: string) => (src.startsWith("http") ? src : `${SITE}${src.startsWith("/") ? "" : "/"}${src}`)
const ORG = {
  "@type": "Organization",
  name: "Agent Winnie",
  url: SITE,
  logo: { "@type": "ImageObject", url: `${SITE}/logo.png` },
}
const KIND_SECTION: Record<string, string> = {
  guide: "Guide",
  comparison: "Comparison",
  glossary: "Glossary",
  listicle: "Roundup",
  industry: "Industry guide",
  news: "News",
}

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.meta.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) return { title: "Not found" }
  const { meta } = post
  const url = `${SITE}/blog/${meta.slug}`
  const ogImage = meta.image
    ? [{ url: abs(meta.image.src), width: meta.image.width, height: meta.image.height, alt: meta.image.alt }]
    : ogCard(meta.title, meta.tag ?? "Blog")
  const description = clipDescription(meta.description)
  return {
    // Long headlines drop the " | Agent Winnie" suffix so Google shows the whole title.
    title: `${meta.title} | Agent Winnie`.length > 65 ? { absolute: meta.title } : meta.title,
    description,
    ...(meta.keyphrase ? { keywords: [meta.keyphrase] } : {}),
    alternates: { canonical: `/blog/${meta.slug}` },
    openGraph: {
      title: meta.title,
      description,
      type: "article",
      url,
      images: ogImage,
      publishedTime: meta.date,
      authors: [`${SITE}${AUTHOR.path}`],
      modifiedTime: meta.updated ?? meta.date,
      ...(meta.tag ? { section: meta.tag } : {}),
    },
    ...(ogImage
      ? { twitter: { card: "summary_large_image", title: meta.title, description: meta.description, images: [ogImage[0].url] } }
      : {}),
  }
}

function formatDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) notFound()

  const { meta, Body } = post
  // dateModified: the post's own `updated` date when set, else the blog-wide
  // review date (never earlier than publication).
  const modified = [meta.date, meta.updated ?? CONTENT_REVIEWED].sort().pop()!
  const section = meta.tag ?? (meta.kind ? KIND_SECTION[meta.kind] : undefined)
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: meta.title,
    description: meta.description,
    ...(meta.subtitle ? { abstract: meta.subtitle } : {}),
    ...(meta.image
      ? { image: { "@type": "ImageObject", url: abs(meta.image.src), width: meta.image.width, height: meta.image.height, caption: meta.image.alt } }
      : {}),
    datePublished: meta.date,
    dateModified: modified,
    author: AUTHOR_SCHEMA,
    publisher: ORG,
    ...(meta.keyphrase ? { keywords: meta.keyphrase, about: { "@type": "Thing", name: meta.keyphrase } } : {}),
    ...(section ? { articleSection: section } : {}),
    ...(meta.sources?.length
      ? {
          citation: meta.sources.map((s) => ({
            "@type": "CreativeWork",
            name: s.title,
            url: s.url,
            publisher: { "@type": "Organization", name: s.publisher },
          })),
        }
      : {}),
    mainEntityOfPage: `${SITE}/blog/${meta.slug}`,
    url: `${SITE}/blog/${meta.slug}`,
    inLanguage: "en",
    isAccessibleForFree: true,
  }
  // Question-phrased H2 + its first paragraph → FAQPage, so AI engines can
  // lift a direct answer per question.
  const faq = extractFaq(meta.slug)
  const faqSchema = faq.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }
    : null
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://agentwinnie.ai" },
      { "@type": "ListItem", position: 2, name: "Blog", item: "https://agentwinnie.ai/blog" },
      { "@type": "ListItem", position: 3, name: meta.title, item: `https://agentwinnie.ai/blog/${meta.slug}` },
    ],
  }

  return (
    <V3Page>
    <Frame top>
    <article className="rd3">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      {faqSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />}
      <div>
        <Link href="/blog" className="rd3-back">
          <ArrowLeft /> All guides
        </Link>

        <div className="rd3-meta">
          {meta.tag && (
            <span className="rd3-tag">
              {meta.tag}
            </span>
          )}
          <span>
            By{" "}
            <Link href={AUTHOR.path} rel="author">
              {AUTHOR.name}
            </Link>{" "}
            · {formatDate(meta.date)} · {meta.readMins} min read
          </span>
        </div>
        <p className="rd3-ai">Written with AI assistance and reviewed by {AUTHOR.name}.</p>

        <h1
          className={`rd3-h1 ${meta.subtitle || meta.updated ? "" : "rd3-h1--gap"}`}
        >
          {meta.title}
        </h1>

        {meta.subtitle && <p className="blog-subtitle">{meta.subtitle}</p>}

        {meta.updated && meta.updated > meta.date && (
          <p className="blog-updated">
            Updated <time dateTime={meta.updated}>{formatDate(meta.updated)}</time>
          </p>
        )}

        {meta.image && (
          <figure className="blog-hero">
            <Image
              src={meta.image.src}
              alt={meta.image.alt}
              width={meta.image.width}
              height={meta.image.height}
              priority
              sizes="(min-width: 720px) 672px, calc(100vw - 32px)"
            />
          </figure>
        )}

        {meta.takeaways && meta.takeaways.length > 0 && (
          <aside className="blog-takeaways" aria-labelledby="key-takeaways">
            <h2 id="key-takeaways" className="blog-takeaways__title">Key takeaways</h2>
            <ul>
              {meta.takeaways.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </aside>
        )}

        {/* Every post leads to the free check — once near the top, once at the end. */}
        <Link href="/start" className="blog-cta-top">
          Free: see what ChatGPT, Gemini, Claude and Perplexity say about your business <span aria-hidden="true">›</span>
        </Link>

        <Body />

        {meta.sources && meta.sources.length > 0 && (
          <section className="blog-sources" aria-labelledby="sources">
            <h2 id="sources" className="blog-sources__title">Sources</h2>
            <ol>
              {meta.sources.map((src) => (
                <li key={src.url}>
                  <a href={src.url} target="_blank" rel="noopener">
                    {src.title}
                  </a>
                  <span className="blog-sources__pub"> · {src.publisher}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <aside className="blog-cta" aria-label="Free AI check">
          <p className="blog-cta__eyebrow">Free · 60 seconds</p>
          <h2 className="blog-cta__title">Does AI recommend your business?</h2>
          <p className="blog-cta__text">
            Agent Winnie asks ChatGPT, Gemini, Claude and Perplexity the question your customers ask, shows you who they named,
            and runs 23 checks on what AI can read on your site.
          </p>
          <Link href="/start" className="blog-cta__btn">Check my business free</Link>
          <p className="blog-cta__fine">No credit card required.</p>
        </aside>
      </div>
    </article>
    </Frame>
    </V3Page>
  )
}
