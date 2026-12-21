// Warns when a public page gets too heavy for AI crawlers. Gemini could not read the homepage at 250 KB
// or /blog at 406 KB (Dec 2026). Runs after `next build`; never fails the build.
import { readdirSync, readFileSync, existsSync } from "node:fs"
import { join } from "node:path"

const ROOT = ".next/server/app"
const LIMIT = 180_000

if (existsSync(ROOT)) {
  const pages = readdirSync(ROOT, { recursive: true })
    .filter((f) => String(f).endsWith(".html"))
    .map((f) => ({ f: String(f), size: readFileSync(join(ROOT, String(f))).length }))
    .sort((a, b) => b.size - a.size)
  const heavy = pages.filter((p) => p.size > LIMIT)
  for (const p of heavy) console.warn(`[page-weight] TOO HEAVY for AI crawlers: ${p.f} ${Math.round(p.size / 1000)} KB (limit ${LIMIT / 1000} KB)`)
  console.log(`[page-weight] ${pages.length} pages checked, ${heavy.length} too heavy. Heaviest: ${pages.slice(0, 3).map((p) => `${p.f} ${Math.round(p.size / 1000)} KB`).join(", ")}`)
}
