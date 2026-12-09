"use client"

import { Button, EmptyState, Glyph } from "@/components/workspace/ui"
import { askAlphaa } from "@/lib/workspace/events"
import { SUPPORT } from "@/lib/errors"

// A workspace address that doesn't exist (an old link, a deleted draft). Rendered inside the shell.
export default function DashboardNotFound() {
  return (
    <EmptyState
      hero
      icon={<Glyph name="globe" size={22} />}
      title="That link is out of date"
      text={<>Everything is still here. Start from your Briefing, or tell me what you were looking for and I’ll take you there. Prefer email? <a className="ax-lnk" href={`mailto:${SUPPORT}`}>{SUPPORT}</a></>}
      actions={<>
        <Button variant="primary" href="/dashboard">Back to my Briefing</Button>
        <Button variant="undo" onClick={() => askAlphaa()}>Tell Winnie</Button>
      </>}
    />
  )
}
