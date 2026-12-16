// Click depth and orphan pages (SEO tree "Internal link depth and orphan pages"). Pure: the crawl
// hands in each page's internal links. A page more than 3 clicks from the homepage is hard for
// Google and AI crawlers to reach; a page in the sitemap that no crawled page links to is an orphan.
export type GraphPage = { url: string; internalLinks: string[] }

const key = (u: string) => {
  try {
    const p = new URL(u)
    p.hash = ""
    p.search = ""
    return (p.origin + p.pathname).replace(/\/+$/, "").toLowerCase()
  } catch {
    return u.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase()
  }
}

/** Clicks from `start` to every crawled page (start = 0). Pages never reached are left out. */
export function clickDepths(start: string, pages: GraphPage[]): Map<string, number> {
  const links = new Map(pages.map((p) => [key(p.url), p.internalLinks.map(key)]))
  const depth = new Map<string, number>([[key(start), 0]])
  const queue = [key(start)]
  while (queue.length) {
    const cur = queue.shift()!
    for (const next of links.get(cur) ?? []) {
      if (depth.has(next)) continue
      depth.set(next, depth.get(cur)! + 1)
      queue.push(next)
    }
  }
  return depth
}

/** Crawled pages deeper than `max` clicks from the start page. */
export function deepPages(start: string, pages: GraphPage[], max = 3): { url: string; depth: number }[] {
  const d = clickDepths(start, pages)
  return pages.map((p) => ({ url: p.url, depth: d.get(key(p.url)) ?? -1 })).filter((p) => p.depth > max)
}

/** URLs in the sitemap that no crawled page links to (the start page itself is never an orphan). */
export function orphanPages(start: string, sitemapUrls: string[], pages: GraphPage[]): string[] {
  const linked = new Set(pages.flatMap((p) => p.internalLinks.map(key)))
  linked.add(key(start))
  return [...new Set(sitemapUrls.map(key))].filter((u) => !linked.has(u))
}
