"use client"

import { useEffect, useState } from "react"
import { SettingsSection, Skeleton } from "@/components/workspace/ui"

// "Weekly briefing email" on Your business (per brand, /api/agent/settings `weeklyEmail`).
// One person gets ONE briefing email a week however many brands they have (lib/agent/briefing-send.ts);
// this switch says whether THIS brand is in it. Test brands and review logins never get one.
export function WeeklyEmailCard() {
  const [d, setD] = useState<{ on: boolean; blocked: string | null } | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/agent/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((x: { weeklyEmail?: boolean; weeklyEmailBlocked?: string | null } | null) => setD(x ? { on: !!x.weeklyEmail, blocked: x.weeklyEmailBlocked ?? null } : null))
      .catch(() => setD(null))
  }, [])

  async function set(on: boolean) {
    if (!d) return
    setBusy(true)
    setErr(null)
    setD({ ...d, on })
    const res = await fetch("/api/agent/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ weeklyEmail: on }) }).catch(() => null)
    setBusy(false)
    if (!res?.ok) {
      setD({ ...d, on: !on })
      setErr("That didn’t save. Try again in a moment.")
    }
  }

  if (d === null) return null
  return (
    <SettingsSection title="Weekly briefing email" text="Once a week I email what I did and what needs your OK. You get one email, however many brands you have: each brand you switch on here is a short section in it.">
      {d === undefined ? (
        <Skeleton kind="row" rows={1} />
      ) : d.blocked ? (
        <div className="xs-ok" role="status">{d.blocked}</div>
      ) : (
        <label className="xs-check">
          <input type="checkbox" checked={d.on} disabled={busy} onChange={(e) => void set(e.target.checked)} />
          Email me the weekly briefing for this brand
        </label>
      )}
      {err && <div className="xs-err" role="alert">{err}</div>}
    </SettingsSection>
  )
}
