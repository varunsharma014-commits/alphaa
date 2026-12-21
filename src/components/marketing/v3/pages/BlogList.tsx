"use client"

// The post list on /blog. A client component on purpose: it is still server-rendered, so every title,
// description and link is in the HTML, but Next doesn't repeat the cards in the page's data payload.
// The list comes from blog-rows.json (written by scripts/blog-rows.mjs at build); the page passes
// `rows` only when that file is out of date. With 200 posts the page had grown to 400 KB and Gemini
// could no longer read it (2026-12-21). Styles: .bl3-list in article.css.
import Link from "next/link"
import built from "@/content/blog-rows.json"
import type { BlogRow } from "@/lib/blog-rows"

export function BlogList({ rows = built as BlogRow[] }: { rows?: BlogRow[] }) {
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
