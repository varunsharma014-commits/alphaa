"use client"

// "Join early access" for the Growth plan while ads are not open (lib/growth.ts): a small form
// right where the button is, instead of an email link. POST /api/growth/waitlist stores one row
// per address and tells the team once. Nobody is charged and no marketing email is sent.
//
//   mode "form"  email + business name (the public pages: /pricing, the homepage plans)
//   mode "tap"   one tap, the signed-in account's own address (/dashboard/upgrade)
import { useId, useState, type FormEvent } from "react"
import "./growth-waitlist.css"

type State = "idle" | "open" | "busy" | "joined" | "error"
const FALLBACK = "I couldn’t add you just now. Email hi@agentwinnie.ai and I’ll add you by hand."

export function GrowthWaitlist({ mode = "form", source, annual = false, label = "Join early access", buttonClass = "", fine = true }: {
  mode?: "form" | "tap"
  /** Where the request came from (letters, digits, dashes; shown to the team). */
  source: string
  annual?: boolean
  label?: string
  /** The page's own button look (v3-btn, hv-pill, ax-btn…). */
  buttonClass?: string
  /** Show the "nobody is charged" line under the form. */
  fine?: boolean
}) {
  const [state, setState] = useState<State>("idle")
  const [email, setEmail] = useState("")
  const [business, setBusiness] = useState("")
  const [trap, setTrap] = useState("")
  const [error, setError] = useState("")
  const id = useId()

  async function join(body: Record<string, unknown>) {
    setState("busy")
    setError("")
    try {
      const res = await fetch("/api/growth/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source, annual, ...body }) })
      const d = (await res.json().catch(() => null)) as { error?: string } | null
      if (res.ok) return setState("joined")
      setError(d?.error ?? FALLBACK)
    } catch {
      setError(FALLBACK)
    }
    setState("error")
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Type your email and I’ll add you to the list."); setState("error"); return }
    void join({ email: email.trim(), business: business.trim(), company: trap })
  }

  if (state === "joined") {
    return (
      <div className="gw gw--done" role="status">
        <b>You’re on the early access list.</b>
        <span>I’ll email you when ads open. Nobody is charged for Growth until then.</span>
      </div>
    )
  }

  if (mode === "tap") {
    return (
      <div className="gw">
        <button type="button" className={buttonClass} disabled={state === "busy"} aria-busy={state === "busy"} onClick={() => void join({})}>{state === "busy" ? "Adding you" : label}</button>
        {state === "error" && <p className="gw__err" role="alert">{error}</p>}
      </div>
    )
  }

  if (state === "idle") {
    return <button type="button" className={buttonClass} aria-expanded="false" onClick={() => setState("open")}>{label}</button>
  }

  return (
    <form className="gw gw--form" onSubmit={submit} noValidate>
      <label htmlFor={`${id}-e`}>Your email</label>
      <input id={`${id}-e`} type="email" inputMode="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourbusiness.com" maxLength={254} />
      <label htmlFor={`${id}-b`}>Business name</label>
      <input id={`${id}-b`} type="text" autoComplete="organization" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Your business" maxLength={120} />
      {/* Bots fill every field: this one is hidden from people and a filled value stores nothing. */}
      <input className="gw__trap" type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <button type="submit" className={buttonClass} disabled={state === "busy"} aria-busy={state === "busy"}>{state === "busy" ? "Adding you" : "Add me to the list"}</button>
      {state === "error" && <p className="gw__err" role="alert">{error}</p>}
      {fine && <p className="gw__fine">I email you once, when ads open. Nobody is charged for Growth until then.</p>}
    </form>
  )
}
