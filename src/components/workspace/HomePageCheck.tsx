"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { friendlyError } from "@/lib/errors"
import { toast } from "@/lib/workspace/events"
import { Button, List, ListRow, SectionHeader, StatusDot, When } from "./ui"

// "Your home page, for visitors": the last cro check (lib/checks/run.ts) as a card. What to fix first,
// smaller tips, the questions a visitor needs answered, and one button to check again.
type Cro = { fixes: string[]; tips: string[]; questions: string[]; at: string }

export function HomePageCheck({ cro }: { cro: Cro | null }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function again() {
    setBusy(true)
    const res = await fetch("/api/agent/checks?kind=cro&force=1", { method: "POST" }).catch(() => null)
    setBusy(false)
    if (!res?.ok) {
      const j = await res?.json().catch(() => null)
      return toast(friendlyError(j?.error ?? null) || "That didn’t finish. Try again in a minute.")
    }
    router.refresh()
  }

  const btn = <Button size="sm" loading={busy} onClick={again}>{cro ? "Check again" : "Check my home page"}</Button>
  if (!cro) return (
    <section>
      <SectionHeader title="Your home page, for visitors" sub="I’ll look for what stops people from calling or buying." end={btn} />
    </section>
  )
  const clear = cro.fixes.length === 0 && cro.tips.length === 0
  return (
    <section>
      <SectionHeader
        title="Your home page, for visitors"
        sub={<>Checked <When at={cro.at} mode="ago" fallback={new Date(cro.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} />. {clear ? "Nothing is stopping people." : `${cro.fixes.length} to fix, ${cro.tips.length} tip${cro.tips.length === 1 ? "" : "s"}.`}</>}
        end={btn}
      />
      {!clear && (
        <List card label="Home page checks">
          {cro.fixes.map((t, i) => <ListRow key={`f${i}`} lead={<StatusDot tone="warn" />} title={t} />)}
          {cro.tips.map((t, i) => <ListRow key={`t${i}`} lead={<StatusDot tone="idle" />} title={t} />)}
        </List>
      )}
      {cro.questions.length > 0 && (
        <p className="ax-t13 xe-mut" style={{ margin: "10px 2px 0", overflowWrap: "anywhere" }}>
          A visitor wants these answered in a few seconds: {cro.questions.join(" ")}
        </p>
      )}
    </section>
  )
}
