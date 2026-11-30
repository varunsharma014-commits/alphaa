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
      title="I can’t find that page"
      text={<>The link may be out of date, or the item was deleted. Nothing is lost. Start from your Briefing, or tell me what you were looking for. You can also write to <a className="ax-lnk" href={`mailto:${SUPPORT}`}>{SUPPORT}</a>.</>}
      actions={<>
        <Button variant="primary" href="/dashboard">Back to my Briefing</Button>
        <Button variant="undo" onClick={() => askAlphaa()}>Tell Alphaa</Button>
      </>}
    />
  )
}
