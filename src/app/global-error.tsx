"use client"

import { useEffect } from "react"

// Last resort: the root layout itself failed, so nothing of the app's styling is loaded.
// Plain light page with its own styles, a retry and a way to reach a person.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app] root error:", error.digest ?? "", error.message)
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff", color: "#111114", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Arial, sans-serif", padding: 24, textAlign: "center" }}>
        <main style={{ maxWidth: 460 }}>
          <h1 style={{ fontSize: 30, lineHeight: 1.15, margin: "0 0 12px", letterSpacing: "-0.02em" }}>Agent Winnie didn’t load.</h1>
          <p style={{ fontSize: 17, lineHeight: 1.5, color: "#5a5a63", margin: "0 0 28px" }}>
            Something went wrong on my side. Nothing was changed or charged. Try again, or write to{" "}
            <a href="mailto:hi@agentwinnie.ai" style={{ color: "#0071e3" }}>hi@agentwinnie.ai</a>.
          </p>
          <button type="button" onClick={() => reset()} style={{ border: 0, borderRadius: 999, padding: "13px 26px", fontSize: 15, fontWeight: 600, background: "#0071e3", color: "#fff", cursor: "pointer" }}>Try again</button>
          <p style={{ margin: "18px 0 0" }}><button type="button" onClick={() => window.location.assign("/")} style={{ border: 0, background: "none", padding: 0, color: "#0071e3", fontSize: 15, cursor: "pointer" }}>Go to the homepage</button></p>
        </main>
      </body>
    </html>
  )
}
