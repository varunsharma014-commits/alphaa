"use client"

import { friendlyError } from "@/lib/errors"
import { useState } from "react"
import type { ManagerState } from "@/lib/gads/manager"
import { adsView, bothNote, type AdsChoice } from "@/lib/needs-rules"
import { toast } from "@/lib/workspace/events"
import { GoogleManagerCard } from "./GoogleManagerCard"
import { MetaPartnerCard } from "./MetaPartnerCard"
import { Button, ChannelMark, Pill } from "./ui"
import { useCan } from "./role"

// "Connect your ads" (owner decision 2026-11-29): ads access is separate from setup and per
// platform, because each ad account is charged for and some businesses only run Meta.
//   1. Asked only at the moment of need: once the ad plan exists and they want to go live.
//   2. First "Where should I run your ads?": Facebook & Instagram / Google / Both. "Both" says what
//      the extra ad account costs against the plan's allowance (lib/ad-account-rules.ts).
//   3. ONLY the chosen platform's card shows (MetaPartnerCard or GoogleManagerCard, each linked
//      agency-style); the other never appears until they add it ("Add Google Ads").
// The choice is stored in agent settings `adsPlatforms` (POST /api/workspace/needs op "ads").
// A platform that is already connected always shows, whatever was chosen.
const NAME = { meta: "Facebook & Instagram", google: "Google" } as const

export function AdsConnect({ focus = null, preview, choice: initial = null, connected = { meta: false, google: false }, allowed = 1, ready = true }: {
  focus?: string | null
  preview?: { google?: ManagerState }
  choice?: AdsChoice | null
  connected?: { meta: boolean; google: boolean }
  /** Ad accounts the plan covers in total; null = no limit. */
  allowed?: number | null
  /** The ad plan exists (or they came here to connect): the moment to ask. */
  ready?: boolean
}) {
  // A deep link (?connect=meta) is the owner choosing that platform.
  const [choice, setChoice] = useState<AdsChoice | null>(initial ?? (focus === "meta" || focus === "google" ? focus : null))
  const [busy, setBusy] = useState<AdsChoice | null>(null)
  const canAds = useCan("ads")
  const cap = allowed ?? Infinity
  const v = adsView({ choice, connected, allowed: cap })

  async function pick(c: AdsChoice) {
    if (preview) return setChoice(c)
    setBusy(c)
    const res = await fetch("/api/workspace/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "ads", choice: c }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    setBusy(null)
    if (!res?.ok) return toast(friendlyError(d?.error, "That didn’t save. Try again."))
    setChoice(c)
  }

  if (v.ask) {
    // Not the moment yet: no ad plan, nothing to go live with. Nothing is asked.
    if (!ready) return null
    if (!canAds) return <section className="ax-card x3-where" id="connect"><h3>Where should I run your ads?</h3><p>Your account owner picks where the ads run and gives me access. Ask them to open this page.</p></section>
    return (
      <section className="ax-card x3-where" id="connect" aria-label="Where should I run your ads?">
        <div>
          <h3>Where should I run your ads?</h3>
          <p>Your ad plan is ready. Pick where to go live and I’ll walk you through access, the way you’d add an agency.</p>
        </div>
        <div className="x3-where__o">
          <button type="button" className="x3-where__b" disabled={!!busy} aria-busy={busy === "meta"} onClick={() => void pick("meta")}>
            <b><span className="x3-where__m"><ChannelMark channel="facebook" size={18} /><ChannelMark channel="instagram" size={18} /></span>Facebook & Instagram</b>
            <span>Picture and video ads in people’s feeds.</span>
          </button>
          <button type="button" className="x3-where__b" disabled={!!busy} aria-busy={busy === "google"} onClick={() => void pick("google")}>
            <b><ChannelMark channel="google" size={18} />Google</b>
            <span>Text ads when people search for what you do.</span>
          </button>
          <button type="button" className="x3-where__b" disabled={!!busy} aria-busy={busy === "both"} onClick={() => void pick("both")}>
            <b>Both{Number.isFinite(cap) && cap < 2 && <Pill tone="idle">1 extra ad account</Pill>}</b>
            <span>{bothNote(cap)}</span>
          </button>
        </div>
        <p>No passwords, and nothing spends without the monthly limit you set. You can add the other one any time.</p>
      </section>
    )
  }

  return (
    <div className="x3-connect" id="connect">
      {v.show.includes("meta") && !preview && <MetaPartnerCard autoOpen={focus === "meta"} />}
      {v.show.includes("google") && <GoogleManagerCard focus={focus === "google"} preview={preview?.google} />}
      {v.note && <p className="ax-note x3-flat" role="note">{v.note}</p>}
      {v.add && canAds && (
        <div className="x3-addads">
          <span>Just {NAME[v.show[0]]} for now. {bothNote(cap)}</span>
          <Button size="sm" loading={busy === "both"} onClick={() => void pick("both")}>{v.add === "google" ? "Add Google Ads" : "Add Facebook & Instagram ads"}</Button>
        </div>
      )}
    </div>
  )
}
