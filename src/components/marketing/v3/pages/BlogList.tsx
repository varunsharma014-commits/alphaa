"use client"

// The post list on /blog. A client component on purpose: Next then sends the posts once as plain data
// instead of repeating every card's markup in the page's data payload. It is still server-rendered, so
// every title, description and link is in the HTML. With 200 posts the page had grown to 400 KB and
// Gemini could no longer read it (2026-12-21). Styles: .bl3-list in article.css.
import Link from "next/link"

/** [slug, title, description, "date · N min read", tag] */
export type BlogRow = [string, string, string, string, string?]

export function BlogList({ rows }: { rows: BlogRow[] }) {
  return (
    <div className="bl3-list">
      {rows.map(([slug, title, description, when, tag]) => (
        <Link key={slug} href={`/blog/${slug}`}>
          <div>{tag && <i>{tag}</i>}<span>{when}</span></div>
          <h2>{title}</h2>
          <p>{description}</p>
          <span>Read guide</span>
        </Link>
      ))}
    </div>
  )
}
