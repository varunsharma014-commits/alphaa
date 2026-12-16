import { db } from "@/lib/db"
import type { LlmsPage } from "@/lib/llms-txt"

/** Pages I published for this owner (posts and pages), newest first, from the site-change log. */
export async function publishedPages(userId: string): Promise<LlmsPage[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "site_change" }, orderBy: { createdAt: "desc" }, take: 60, select: { metadata: true } }).catch(() => [])
  const out: LlmsPage[] = []
  for (const r of rows) {
    const m = r.metadata as { op?: string; url?: string; undone?: boolean } | null
    if (!m?.url || m.undone || (m.op !== "post" && m.op !== "page")) continue
    out.push({ url: m.url, section: m.op === "post" ? "Articles" : "Pages" })
  }
  return out
}
