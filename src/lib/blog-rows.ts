import { getAllPosts } from "@/content/blog"

/** [slug, title, description, "date · N min read", tag] */
export type BlogRow = [string, string, string, string, string?]

function formatDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

/** The /blog list, newest first. Also run by scripts/blog-rows.mjs before the build. */
export function blogRows(): BlogRow[] {
  return getAllPosts().map(({ meta }): BlogRow => [meta.slug, meta.title, meta.description, `${formatDate(meta.date)} · ${meta.readMins} min read`, meta.tag])
}
