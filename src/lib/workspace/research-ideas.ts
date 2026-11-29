// Research → Ideas: where the free check's page ideas join this week's own (pure; scripts/test-first-run.ts).
import type { IdeaRow } from "./research"

/** This week's ideas, then the free check's page ideas that aren't already among them (same title, any case). Pure. */
export function mergeFreeCheckIdeas(ideas: IdeaRow[], carried: { title: string; why: string }[]): IdeaRow[] {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
  const have = new Set(ideas.map((i) => norm(i.text)))
  const extra: IdeaRow[] = []
  for (const c of carried) {
    const k = norm(c.title)
    if (!k || have.has(k)) continue
    have.add(k)
    extra.push({
      kind: "Blog post",
      text: c.title,
      why: c.why,
      src: null,
      url: null,
      chip: { label: "Write it", action: { type: "draft", topic: c.title, mode: "post" } },
      proof: "From your free check",
      format: "blog",
    })
  }
  return [...ideas, ...extra]
}
