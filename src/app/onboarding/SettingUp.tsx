"use client"

import { useEffect } from "react"

// Shown on the way back from Stripe while the payment is being confirmed. A paid customer never
// sees the pay step again: this page checks again by itself, and after a few tries says plainly
// that the payment is being confirmed and how to reach a person.
export function SettingUp({ next, stuck }: { next: string; stuck: boolean }) {
  useEffect(() => {
    if (stuck) return
    const t = setTimeout(() => window.location.replace(next), 2500)
    return () => clearTimeout(t)
  }, [next, stuck])
  return (
    <main role="status" aria-live="polite" style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "#fff", color: "#111", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }}>
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/apple-icon.png" alt="" width={56} height={56} style={{ borderRadius: "50%", margin: "0 auto 20px", display: "block", animation: stuck ? undefined : "ob-spin 2.4s linear infinite" }} />
        <h1 style={{ fontSize: 24, fontWeight: 600, margin: "0 0 10px", letterSpacing: "-0.01em" }}>{stuck ? "Your payment is being confirmed" : "Setting up your account"}</h1>
        <p style={{ fontSize: 16, lineHeight: 1.5, margin: 0, color: "#424245" }}>
          {stuck
            ? "Stripe is taking longer than usual to confirm it. You don’t need to pay again. Check again in a minute, or email hi@agentwinnie.ai and a person will sort it out."
            : "Thank you. I’m confirming your payment with Stripe and opening your briefing. This takes a few seconds."}
        </p>
        {stuck ? (
          <p style={{ margin: "20px 0 0" }}>
            <a href={next} style={{ display: "inline-block", background: "#000", color: "#fff", borderRadius: 980, padding: "12px 24px", fontSize: 16, textDecoration: "none" }}>Check again</a>
          </p>
        ) : null}
        <style>{"@keyframes ob-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion: reduce){img{animation:none!important}}"}</style>
      </div>
    </main>
  )
}
