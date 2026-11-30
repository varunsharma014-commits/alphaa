"use client"

import { useEffect } from "react"
import { Button, EmptyState, Glyph } from "@/components/workspace/ui"
import { askAlphaa } from "@/lib/workspace/events"
import { SUPPORT } from "@/lib/errors"

// A page inside the workspace crashed. The shell (sidebar, chat) is still there, so the owner
// gets a way back, a retry and the chat, never the framework's blank error screen.
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[dashboard] page error:", error.digest ?? "", error.message)
  }, [error])

  return (
    <EmptyState
      hero
      icon={<Glyph name="clock" size={22} />}
      title="This page didn’t load"
      text={<>Something went wrong on my side. Your work is safe and nothing was published or changed. Try again, or tell me what you were doing and I’ll look into it. You can also write to <a className="ax-lnk" href={`mailto:${SUPPORT}`}>{SUPPORT}</a>.</>}
      actions={<>
        <Button variant="primary" onClick={() => reset()}>Try again</Button>
        <Button href="/dashboard">Back to my Briefing</Button>
        <Button variant="undo" onClick={() => askAlphaa()}>Tell Alphaa</Button>
      </>}
    />
  )
}
