"use client"

import { useState } from "react"

const bar = { maxWidth: 640, margin: "16px auto 0", padding: "12px 14px", border: "1px solid rgba(0,0,0,.12)", borderRadius: 12, fontSize: 14, lineHeight: 1.45, background: "#fff", color: "#111" } as const
const btn = { font: "inherit", fontSize: 14, background: "#000", color: "#fff", border: 0, borderRadius: 980, padding: "8px 16px", cursor: "pointer", whiteSpace: "nowrap" } as const

/**
 * Someone picked Growth while it is early access: say so plainly, offer the early-access list in
 * one tap (their account email), and explain that the plan below is Pro.
 */
export function GrowthEarlyAccessBar({ joined: start, annual }: { joined: boolean; annual: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "joined" | "error">(start ? "joined" : "idle")
  async function join() {
    setState("busy")
    try {
      const res = await fetch("/api/growth/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ annual, source: "onboarding" }) })
      setState(res.ok ? "joined" : "error")
    } catch {
      setState("error")
    }
  }
  return (
    <div role="status" style={bar}>
      {state === "joined" ? (
        <span><strong>You’re on the Growth early-access list.</strong> I’ll email you when ads open. Nobody is charged for Growth until then. Pro, below, is everything except ads, and you can start it today.</span>
      ) : (
        <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span style={{ flex: "1 1 260px" }}><strong>Growth is in early access.</strong> It adds Google and Meta ads to Pro, and nobody is charged for it until ads open. Pro, below, is everything except ads.</span>
          <button type="button" onClick={join} disabled={state === "busy"} style={btn}>{state === "busy" ? "Adding you…" : "Join early access"}</button>
          {state === "error" ? <span style={{ flexBasis: "100%", color: "#b3261e" }}>I couldn’t add you just now. Email hi@agentwinnie.ai and I’ll add you by hand.</span> : null}
        </div>
      )}
    </div>
  )
}

/** Back from Stripe without paying: nothing was charged, and the same plan is still here. */
export function CanceledBar({ plan }: { plan: string }) {
  return (
    <div role="status" style={bar}>
      You left checkout before paying, so nothing was charged. Your {plan} plan is still here when you’re ready.
    </div>
  )
}

/** "Not ready to pay?": the free plan, one tap, no card. Free = lib/plan-limits.ts. */
export function FreeStartBar() {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle")
  async function start() {
    setState("busy")
    try {
      const res = await fetch("/api/plan/free", { method: "POST" })
      const j = (await res.json().catch(() => ({}))) as { url?: string }
      if (res.ok && j.url) { window.location.href = j.url; return }
      setState("error")
    } catch {
      setState("error")
    }
  }
  return (
    <div role="status" style={bar}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <span style={{ flex: "1 1 260px" }}><strong>Not ready to pay?</strong> Start free. One weekly check of how AI names you, and one finished blog post a month. No card.</span>
        <button type="button" onClick={start} disabled={state === "busy"} style={btn}>{state === "busy" ? "Starting…" : "Start free"}</button>
        {state === "error" ? <span style={{ flexBasis: "100%", color: "#b3261e" }}>I couldn’t start that just now. Try again, or email hi@agentwinnie.ai.</span> : null}
      </div>
    </div>
  )
}
