"use client"

import { friendlyError } from "@/lib/errors"
import { useState } from "react"
import { BannedWordConfirm } from "@/components/workspace/BannedWordConfirm"
import type { Need } from "@/lib/needs-rules"

/**
 * Approved, but the place it goes isn't connected: the OK is kept and it goes out as planned once
 * it is (lib/needs.ts). People who may connect get the button; everyone else is told who to ask.
 */
export function HeldNote({ need, message }: { need: Need | null; message?: string | null }) {
  const links = (need?.options ?? []).filter((o) => o.href)
  return (
    <div role="status" className="rounded-2xl border border-neutral-200 p-4">
      <p className="text-sm text-neutral-500 mb-1">{need?.waiting ?? "Approved, waiting for a connection"}</p>
      <p className="font-medium">{message ?? need?.held ?? "Approved. It goes out as soon as its connection is made."}</p>
      {!need?.soon && <p className="mt-1 text-sm text-neutral-600">Nothing is lost, and nothing went out yet.</p>}
      {need?.askOwner && <p className="mt-3 text-sm text-neutral-700">{need.askOwner}</p>}
      {links.length > 0 && (
        <div className="mt-4 flex flex-col gap-2">
          {links.map((o, i) => (
            <a key={o.label} href={o.href} className={`block w-full rounded-full py-3 text-center text-base font-semibold ${i === 0 ? "bg-black !text-white" : "border border-neutral-300 !text-black"}`}>{o.label}</a>
          ))}
        </div>
      )}
    </div>
  )
}

export function ApproveButton({ token, kind, id, label = "Approve & publish", busyLabel = "I’m publishing it…" }: { token: string; kind: string; id: string; label?: string; busyLabel?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle")
  const [error, setError] = useState<string | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [held, setHeld] = useState<{ need: Need | null; message: string | null } | null>(null)

  async function go() {
    setState("busy")
    setError(null)
    const res = await fetch("/api/agent/approve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: token, kind, id }) }).catch(() => null)
    const data = (await res?.json().catch(() => ({}))) as { error?: string; url?: string | null; review?: string; message?: string; said?: string; waiting?: boolean; need?: Need | null } | undefined
    if (!res?.ok) {
      setState("idle")
      setError(friendlyError(data?.error, "That didn’t go through. Nothing was published."))
      return
    }
    if (data?.waiting) setHeld({ need: data.need ?? null, message: data.message ?? null })
    setUrl(data?.url ?? null)
    setNote(data?.review ? data.message ?? "Done." : data?.said && !data.url ? data.said : null)
    setState("done")
  }

  if (state === "done" && held) return <HeldNote need={held.need} message={held.message} />
  if (state === "done" && note) return <p className="font-medium">{note}</p>
  if (state === "done")
    return (
      <p className="font-medium">
        Done. It’s live.{url && <> <a href={url} className="underline" target="_blank" rel="noopener">See it</a></>}
      </p>
    )
  return (
    <>
      <BannedWordConfirm />
      <button onClick={go} disabled={state === "busy"} className="w-full rounded-full bg-black text-white py-3.5 text-base font-semibold disabled:opacity-60">
        {state === "busy" ? busyLabel : label}
      </button>
      {error && <p className="mt-3 text-red-600 text-sm">{error}</p>}
    </>
  )
}
