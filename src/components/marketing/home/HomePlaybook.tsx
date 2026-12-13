// "The playbook" band on the homepage (owner, 2026-12-13): how many micro tasks sit behind
// each part of the marketing. Every number is counted from docs/marketing-tree/*.md by
// scripts/marketing-tree-count.mjs (src/content/marketing-tree-stats.json), so nothing here
// is typed by hand. Run that script after editing the tree.
import stats from "@/content/marketing-tree-stats.json"
import type { ReactNode } from "react"

const fmt = (n: number) => n.toLocaleString("en-US")

export const PLAYBOOK_TOTAL = stats.total
export const PLAYBOOK_TOTAL_TEXT = fmt(stats.total)

export function HomePlaybook({ mark }: { mark?: ReactNode }) {
  return (
    <>
      <h2 className="v3-h2">
        <span className="hv-pb-total">{fmt(stats.total)}</span> micro tasks.<br />
        <span className="v3-blue">That’s what great marketing takes.</span>{mark}
      </h2>
      <p className="v3-lede">Marketing that works is thousands of small things done right: the title tag, the first line of a post, the hour a review request goes out. My playbook breaks every part of your marketing down to that level.</p>
      <dl className="hv-pb" aria-label="Micro tasks in each part of the playbook">
        {stats.modules.map((m) => (
          <div key={m.key} className={`v3-c-${m.tone}`}>
            <dd>{fmt(m.tasks)}</dd>
            <dt>{m.label}</dt>
          </div>
        ))}
      </dl>
    </>
  )
}
