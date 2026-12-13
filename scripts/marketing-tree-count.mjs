// Counts the micro tasks in docs/marketing-tree/*.md and writes
// src/content/marketing-tree-stats.json, which the homepage reads. The numbers on the
// site are therefore always the real size of the playbook: run this after editing the tree.
//   node scripts/marketing-tree-count.mjs          write the file
//   node scripts/marketing-tree-count.mjs --check  exit 1 if the file is out of date
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const dir = join(root, "docs/marketing-tree")
const out = join(root, "src/content/marketing-tree-stats.json")

// File -> the label a customer reads and the site's service tone.
const MODULES = {
  "01-aeo.md": { key: "aeo", label: "AI search", tone: "se" },
  "02-seo.md": { key: "seo", label: "SEO", tone: "se" },
  "03-content-copy-brand.md": { key: "content", label: "Content & brand", tone: "ct" },
  "04-social-video-community.md": { key: "social", label: "Social media", tone: "mk" },
  "05-paid-ads.md": { key: "ads", label: "Paid ads", tone: "ad" },
  "06-email-lifecycle.md": { key: "email", label: "Email", tone: "em" },
  "07-local-reviews-pr-partners.md": { key: "local", label: "Local & reviews", tone: "se" },
  "08-web-cro-analytics-research-ops.md": { key: "web", label: "Website & tracking", tone: "ct" },
}

// A bullet is a task group; the `;`-separated items after its first colon are micro tasks.
// A bullet with no colon is one micro task.
function count(md) {
  let tasks = 0, groups = 0
  const branches = []
  for (const line of md.split("\n")) {
    const h = line.match(/^###\s+(.+)$/)
    if (h) branches.push(h[1].trim())
    const b = line.match(/^\s*[-*]\s+(.+)$/)
    if (!b) continue
    groups++
    const i = b[1].indexOf(":")
    const items = (i === -1 ? b[1] : b[1].slice(i + 1)).split(";").map((s) => s.trim()).filter(Boolean)
    tasks += Math.max(items.length, 1)
  }
  return { tasks, groups, branches }
}

const modules = readdirSync(dir).filter((f) => MODULES[f]).sort().map((f) => {
  const c = count(readFileSync(join(dir, f), "utf8"))
  return { ...MODULES[f], tasks: c.tasks, groups: c.groups, branches: c.branches.length }
})
const total = modules.reduce((n, m) => n + m.tasks, 0)
const json = JSON.stringify({ total, modules }, null, 2) + "\n"

if (process.argv.includes("--check")) {
  if (!existsSync(out) || readFileSync(out, "utf8") !== json) {
    console.error("marketing-tree-stats.json is out of date: run node scripts/marketing-tree-count.mjs")
    process.exit(1)
  }
  console.log(`ok: ${total} micro tasks`)
} else {
  writeFileSync(out, json)
  console.log(modules.map((m) => `${m.label}: ${m.tasks}`).join(" | "), `| total ${total}`)
}
