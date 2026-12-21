// Writes the /blog list (slug, title, description, "date · N min read", tag) to
// src/content/blog-rows.json, right before `next build`. BlogList imports it, so the browser gets the
// list from a cached script file instead of a second copy inside the page: that copy (58 KB) was enough
// to stop Gemini reading /blog (2026-12-21). The committed file is an empty list on purpose, so new
// posts never have to touch it. If this step fails, /blog still works: the page sees the list is
// missing or out of date and sends the rows itself. Never fails the build.
import { writeFileSync, mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const dir = mkdtempSync(join(process.cwd(), "node_modules/.blog-rows-"))
try {
  const { build } = await import("esbuild")
  const outfile = join(dir, "rows.mjs")
  await build({
    stdin: { contents: `export { blogRows } from "@/lib/blog-rows"`, resolveDir: process.cwd(), loader: "ts" },
    bundle: true, format: "esm", platform: "node", outfile, jsx: "automatic", packages: "external",
    alias: { "@": join(process.cwd(), "src") }, loader: { ".css": "empty" }, logLevel: "error",
    // Post bodies import next/link, which plain Node can't resolve as ESM; the list never renders them.
    plugins: [{ name: "stub", setup(b) {
      b.onResolve({ filter: /^next\// }, (a) => ({ path: a.path, namespace: "stub" }))
      b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export default () => null", loader: "js" }))
    } }],
  })
  const { blogRows } = await import(pathToFileURL(outfile).href)
  const rows = blogRows()
  writeFileSync("src/content/blog-rows.json", JSON.stringify(rows) + "\n")
  console.log(`blog rows: ${rows.length} posts written`)
} catch (e) {
  console.warn("[blog-rows] skipped, /blog sends the list itself:", e.message)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
