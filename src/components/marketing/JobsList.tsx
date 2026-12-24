import { JOBS, JOB_AREAS, JOB_PLANS, areaCounts, type JobPlan, type PlanCell } from "@/lib/plan-jobs"

// "Everything I do for you": one details/summary group per area, read from lib/plan-jobs.ts (the same list the cards'
// counts come from). No client code: the content is in the HTML, so crawlers read it and phones need no sideways scroll
// (each job is a block, with its plans listed under it).
const NAMES: Record<JobPlan, string> = { free: "Free", starter: "Starter", pro: "Pro", growth: "Growth" }

function label(plan: JobPlan, v: PlanCell, early?: boolean): string {
  if (v === false) return `${NAMES[plan]}: not included`
  if (typeof v === "string") return `${NAMES[plan]}: ${v}`
  return early ? `${NAMES[plan]}: early access` : `${NAMES[plan]}: included`
}

export function JobsList() {
  const counts = areaCounts()
  return (
    <div className="jobs-list" id="everything-i-do">
      <p className="v3-muted" style={{ fontSize: 14, margin: "0 auto 14px", maxWidth: "60ch" }}>
        I count each job once. Tap an area to see the list. A tick means included, a number or short note says how much, a dash means not in that plan, and early access means built, waiting on Google and Meta approval.
      </p>
      {JOB_AREAS.map((area) => {
        const c = counts.find((x) => x.area === area)!
        const jobs = JOBS.filter((j) => j.area === area)
        const head = c.total > 0 ? `${c.total} jobs${c.early ? `, plus ${c.early} when ads open` : ""}` : `${c.early} jobs, early access`
        return (
          <details key={area} className="jobs-area">
            <summary><span>{area}</span> <b>{head}</b></summary>
            {c.early > 0 && <p className="jobs-note">Early access. Nothing runs or is charged until Google and Meta approve ads.</p>}
            <ul>
              {jobs.map((j) => (
                <li key={j.text}>
                  <span className="jobs-text">{j.text}{j.status === "partial" ? " (limited, see the plan notes)" : ""}</span>
                  <span className="jobs-plans">
                    {JOB_PLANS.map((p) => {
                      const v = j[p]
                      const on = v !== false
                      return (
                        <span key={p} className={on ? "jobs-on" : "jobs-off"} title={label(p, v, j.early)}>
                          <span className="jobs-sr">{label(p, v, j.early)}</span>
                          <span aria-hidden="true">{NAMES[p]} {typeof v === "string" ? v : on ? (j.early ? "early" : "✓") : "–"}</span>
                        </span>
                      )
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )
      })}
      <style>{`
        .jobs-list { max-width: 820px; margin: 0 auto; text-align: left }
        .jobs-area { border: 1px solid var(--v-line, #e5e7eb); border-radius: 12px; margin: 0 0 10px; padding: 0 14px; background: var(--v-bg, #fff) }
        .jobs-area summary { cursor: pointer; padding: 14px 0; display: flex; flex-wrap: wrap; gap: 4px 10px; justify-content: space-between; font-weight: 600 }
        .jobs-area summary b { font-weight: 500; opacity: .7; font-size: 14px }
        .jobs-note { font-size: 13px; opacity: .75; margin: 0 0 8px }
        .jobs-area ul { list-style: none; margin: 0; padding: 0 0 8px }
        .jobs-area li { padding: 10px 0; border-top: 1px solid var(--v-line, #e5e7eb); display: grid; gap: 6px }
        .jobs-text { font-size: 15px; line-height: 1.4 }
        .jobs-plans { display: flex; flex-wrap: wrap; gap: 6px; font-size: 12px }
        .jobs-plans > span { padding: 2px 8px; border-radius: 999px; background: rgba(0,0,0,.05) }
        .jobs-on { font-weight: 600 }
        .jobs-off { opacity: .45 }
        .jobs-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap }
      `}</style>
    </div>
  )
}
