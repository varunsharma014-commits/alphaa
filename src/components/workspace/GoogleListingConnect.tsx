"use client"

import type { ReactNode } from "react"
import { Button, ChannelMark, ConnectCard, PageHeader } from "./ui"
import { NeedConnection, useNeed } from "./NeedConnection"
import "./detail.css"

// The one "not connected" view for the Google listing pages (posts, reviews). One wording everywhere:
// "Connect your Google listing". `preview` = a REAL draft when there is one, never a made-up sample.
// The ask itself is the shared moment-of-need strip (NeedConnection, lib/needs.ts): the same words,
// the same return to this page, and "Ask your account owner…" for a member who can't connect.
export const CONNECT_GOOGLE = "Connect your Google listing"

export function GoogleListingConnect({ title, sub, what, preview, kind = "gbp", copyText }: {
  title: string
  sub: string
  /** Three short "what I'll do" lines. */
  what: string[]
  preview?: ReactNode
  /** What the page is for: posts ("gbp") or review replies ("review"). */
  kind?: "gbp" | "review"
  /** The draft that's waiting, for "Copy it". */
  copyText?: string | null
}) {
  const need = useNeed(kind)
  return (
    <>
      <PageHeader title={title} sub={sub} />
      <ConnectCard
        logo={<ChannelMark channel="google" size={36} />}
        name="Google listing"
        state="off"
        status="Not connected yet. It takes about two minutes."
        action={need ? undefined : <Button variant="primary" href="/dashboard/settings/integrations">{CONNECT_GOOGLE}</Button>}
        preview={preview}
      >
        <ul className="xp-what">{what.map((w) => <li key={w}>{w}</li>)}</ul>
        {need && <NeedConnection need={need} compact copyText={copyText} />}
      </ConnectCard>
    </>
  )
}
