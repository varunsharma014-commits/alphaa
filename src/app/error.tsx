"use client"

import { useEffect } from "react"
import Link from "next/link"

// Any page outside the workspace that crashes (public pages, onboarding, approve links).
// Same light look as not-found.tsx: what happened, what is safe, and a way back.
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app] page error:", error.digest ?? "", error.message)
  }, [error])

  return (
    <div data-theme="light" data-brand="blue" className="min-h-screen flex flex-col items-center justify-center bg-bg-primary px-6 text-center">
      <h1 className="text-[32px] sm:text-[44px] font-bold text-fg leading-[1.1] tracking-tight mb-4 text-balance">This page didn’t load.</h1>
      <p className="text-muted text-lg max-w-md mb-9">
        Something went wrong on my side. Nothing was changed or charged. Try again, or write to{" "}
        <a className="underline" href="mailto:hi@agentwinnie.ai">hi@agentwinnie.ai</a> and I’ll look into it.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => reset()} className="btn-orange inline-flex items-center px-7 py-3.5 rounded-full text-[15px] font-semibold">Try again</button>
        <Link href="/" className="inline-flex items-center px-7 py-3.5 rounded-full text-[15px] font-semibold text-fg border border-black/10">Go to the homepage</Link>
      </div>
    </div>
  )
}
