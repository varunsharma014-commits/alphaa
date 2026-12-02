"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

/**
 * The owner finishes setting up (or buys a plan) in another tab. When they come back to the Wix
 * dashboard this re-reads the page so it shows the new state without a manual reload.
 */
export function WixRefresh({ auto, label = "I’ve done that. Check again" }: { auto?: boolean; label?: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!auto) return
    const again = () => { if (document.visibilityState === "visible") router.refresh() }
    window.addEventListener("focus", again)
    document.addEventListener("visibilitychange", again)
    return () => {
      window.removeEventListener("focus", again)
      document.removeEventListener("visibilitychange", again)
    }
  }, [auto, router])
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => { setBusy(true); router.refresh(); setTimeout(() => setBusy(false), 1500) }}
      className="text-[14px] text-neutral-600 underline disabled:opacity-60"
    >
      {busy ? "Checking…" : label}
    </button>
  )
}
