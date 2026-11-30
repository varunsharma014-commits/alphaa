"use client"

import { useEffect } from "react"
import { toast } from "@/lib/workspace/events"

// A quiet "Saved for next time" when I learned a fact from something the owner just did (they
// filled in a [bracket] and saved or published, or approved an edited draft). Facts are learned
// on the server beside the save, so after a save-like request finishes this asks once whether
// anything new was learned (GET /api/workspace/facts?fresh=1 marks it told). Mounted in the shell.
const WATCH = /\/api\/(workspace\/(drafts\/[^/]+$|site-post|schedule|approve-plan|refresh)|agent\/(approve|email|social)|gbp\/(posts|reviews)\/|connect\/wp\/push)/

export function LearnedToast() {
  useEffect(() => {
    const orig = window.fetch
    let timer: number | null = null
    const check = () => {
      timer = null
      orig("/api/workspace/facts?fresh=1")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { learned?: { label: string; value: string }[] } | null) => {
          const l = d?.learned ?? []
          if (l.length === 1) toast(`Saved for next time: ${l[0].label}`)
          else if (l.length > 1) toast(`Saved for next time: ${l.length} facts about your business`)
        })
        .catch(() => null)
    }
    const patched: typeof window.fetch = async (input, init) => {
      const res = await orig(input, init)
      try {
        const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase()
        const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url
        if (method !== "GET" && res.ok && WATCH.test(url.split("?")[0])) {
          if (timer) window.clearTimeout(timer)
          // Autosaves come in bursts: ask once things settle.
          timer = window.setTimeout(check, 2500)
        }
      } catch { /* never get in the way of a request */ }
      return res
    }
    window.fetch = patched
    return () => { if (window.fetch === patched) window.fetch = orig; if (timer) window.clearTimeout(timer) }
  }, [])
  return null
}
