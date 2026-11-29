"use client"

import { useCallback, useEffect, useState } from "react"
import { Button, ChannelMark, ConnectionCard, Field, PageHeader, SectionHeader, Skeleton, TextInput, sinceText, useConfirm } from "@/components/workspace/ui"
import { PlatformIcon } from "@/components/brand/PlatformIcon"
import { PLATFORMS, PLATFORM_NAME, NONE_AVAILABLE, type Availability } from "@/lib/connector/platforms"
import type { Platform } from "@/lib/connector/types"
import type { ScriptState } from "@/lib/connector/script"
import { SettingsTabs } from "./SettingsTabs"
import { ScriptInstall } from "./ScriptInstall"
import { WordPressConnect } from "./WordPressConnect"
import { PayoffCard, cleanPayoffKeys } from "@/components/workspace/PayoffCard"
import { safeFrom } from "@/lib/workspace/from"
import { SendSteps } from "@/components/workspace/NeedConnection"
import "./settings.css"

// Your website: which site I publish to, whether the connection still works (live ping), and
// Check again / Reconnect or switch / Disconnect. Same APIs as before (/api/connect/*).
type Status = {
  platform: Platform | "none"
  siteUrl: string | null
  label: string | null
  connectedAt: string | null
  health: "ok" | "error" | "unknown"
  healthError?: string
  available: Availability
}

const WHAT: Record<Platform, string> = {
  wordpress: "FAQ pages, blog posts, page titles, structured data, llms.txt and AI crawler rules",
  shopify: "blog posts, pages and their search titles and descriptions",
  webflow: "blog posts and page titles and descriptions",
  wix: "blog posts and page titles and descriptions",
}

/**
 * Where each platform's connect flow starts. WordPress has its steps on this page
 * (WordPressConnect). `back` = the page to return to with the result (lib/connect-return.ts);
 * without it the round trip comes back here.
 */
function startHref(p: Exclude<Platform, "wordpress">, shop?: string, back?: string | null): string {
  const ret = back ? `return=${encodeURIComponent(back)}` : ""
  if (p === "shopify") return `/api/connect/shopify/start?shop=${encodeURIComponent(shop ?? "")}${ret ? `&${ret}` : ""}`
  return `/api/connect/${p}/start${ret ? `?${ret}` : ""}`
}

export function WebsiteView() {
  const [status, setStatus] = useState<Status | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [disconnecting, setDisconnecting] = useState(false)
  const [picking, setPicking] = useState(false)
  const [shopFor, setShopFor] = useState(false)
  const [shop, setShop] = useState("")
  // Sites not on the four platforms: the Alphaa script (lib/connector/script.ts).
  const [script, setScript] = useState<ScriptState | null>(null)
  const [custom, setCustom] = useState(false)
  // WordPress: the steps, and what I did the moment it connected (lib/agent/payoff.ts).
  const [wp, setWp] = useState(false)
  const [paid, setPaid] = useState<string[]>([])
  // Opened from somewhere else (the first-run screen, setup): the way back, and what came back with us.
  const [from, setFrom] = useState<string | null>(null)
  const [connectError, setConnectError] = useState<string | null>(null)
  const { confirm, node } = useConfirm()
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setFrom(safeFrom(q.get("from")))
    if (q.get("connect") === "wordpress") setWp(true)
    setPaid(cleanPayoffKeys(q.get("payoff")))
    setConnectError(q.get("connect_error")?.slice(0, 240) || null)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await fetch("/api/connect/status")
      if (!r.ok) throw new Error()
      setStatus((await r.json()) as Status)
      const sr = await fetch("/api/connect/script").catch(() => null)
      if (sr?.ok) setScript((await sr.json()) as ScriptState)
    } catch {
      setError("I couldn’t load your website connection. Try again in a minute.")
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const connected = status && status.platform !== "none" ? status : null
  const available = status?.available ?? NONE_AVAILABLE

  async function disconnect() {
    if (!connected) return
    const name = PLATFORM_NAME[connected.platform as Platform]
    if (!(await confirm({ title: `Disconnect your ${name} site?`, text: "I stop publishing to it. Anything already published stays on your site.", confirmLabel: "Disconnect", danger: true }))) return
    setDisconnecting(true)
    setError(null)
    try {
      const r = await fetch("/api/connect/disconnect", { method: "POST" })
      if (!r.ok) throw new Error()
      await load()
      setPicking(false)
    } catch {
      setError("Disconnect didn’t go through. Try again.")
    } finally {
      setDisconnecting(false)
    }
  }

  const choose = (p: Platform) => {
    setCustom(false)
    setShopFor(false)
    setWp(false)
    if (p === "wordpress") return setWp(true)
    if (p === "shopify") return setShopFor(true)
    window.location.href = startHref(p, undefined, from)
  }
  // The plugin said hello: show the connection, and the first check I ran on the site.
  const wpConnected = useCallback(() => { setPaid(["site"]); setPicking(false); void load() }, [load])
  const backBar = from && (connected || script?.live) ? (
    <div className="xs-back"><Button variant="primary" href={paid.length ? `${from}${from.includes("?") ? "&" : "?"}payoff=${paid.join(",")}` : from}>Back to where I was</Button></div>
  ) : null

  const shopForm = (
        <form className="xs-invite" onSubmit={(e) => { e.preventDefault(); if (shop.trim()) window.location.href = startHref("shopify", shop.trim(), from) }}>
          <Field label="Your Shopify store address" hint="It ends in .myshopify.com. Find it in Shopify under Settings, then Domains.">
            <TextInput value={shop} onChange={(e) => setShop(e.target.value)} placeholder="yourstore.myshopify.com" autoFocus inputMode="url" />
          </Field>
          <span aria-hidden="true" />
          <Button type="submit" variant="primary" disabled={!shop.trim()}>Connect Shopify</Button>
        </form>
  )

  const picker = (
    <div className="xs-stack flush">
      <div className="xs-pick">
        {PLATFORMS.map((p) => {
          const on = available[p]
          const current = connected?.platform === p
          return (
            <button key={p} type="button" disabled={!on} aria-current={current || undefined} onClick={() => choose(p)}>
              <PlatformIcon platform={p} size={30} />
              <b>{PLATFORM_NAME[p]}</b>
              <small>{!on ? "Coming soon" : current ? "Reconnect" : p === "wordpress" ? "Free plugin" : "One-click app"}</small>
            </button>
          )
        })}
        {!connected && (
          <button type="button" aria-current={custom || undefined} onClick={() => { setCustom(true); setShopFor(false); setWp(false) }}>
            <ChannelMark channel="web" size={30} />
            <b>Other / custom site</b>
            <small>Add my script</small>
          </button>
        )}
      </div>
      {shopFor && shopForm}
      {wp && <WordPressConnect onConnected={wpConnected} />}
      {!custom && !wp && <p className="xs-fine">Someone else runs your site? Pick Other / custom site and I email them one line to add. On any fix, tap “Email it to my web person” and I send them the exact change.</p>}
    </div>
  )

  const since = connected?.connectedAt ? new Date(connected.connectedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null
  return (
    <>
      <PageHeader title="Your website" sub="Connect your site once and I publish the fixes and posts you approve." tabs={<SettingsTabs />} />
      <div className="xs-stack">
        {error && <div className="xs-banner bad" role="alert">{error}</div>}
        {connectError && <div className="xs-banner bad" role="alert">That didn’t connect: {connectError} Nothing changed.</div>}
        {loading && !status ? (
          <section className="ax-card xs-card"><Skeleton kind="row" rows={1} /></section>
        ) : connected ? (
          <>
            <PayoffCard keys={paid} />
            {backBar}
            <ConnectionCard
              logo={<PlatformIcon platform={connected.platform as Platform} size={26} />}
              name={PLATFORM_NAME[connected.platform as Platform]}
              state={connected.health === "ok" ? "ok" : connected.health === "error" ? "bad" : "warn"}
              status={connected.health === "ok" ? <>Connected to {connected.siteUrl ? <a href={connected.siteUrl} target="_blank" rel="noopener noreferrer">{connected.label ?? connected.siteUrl}</a> : connected.label}</> : connected.health === "error" ? `${connected.healthError ?? "Your site isn’t answering."} Reconnecting usually fixes it.` : "I couldn’t check the connection just now."}
              synced={since ? `Connected since ${since}` : undefined}
              action={<Button size="sm" loading={loading} onClick={() => void load()}>Check again</Button>}
              preview={`I publish ${WHAT[connected.platform as Platform]} here once you approve them, and every change has an Undo. Anything ${PLATFORM_NAME[connected.platform as Platform]} doesn’t let apps change, I email to your web person.`}
            >
              <div className="xs-row">
                <Button size="sm" onClick={() => setPicking((v) => !v)}>{picking ? "Hide the options" : "Reconnect or switch"}</Button>
                <Button size="sm" variant="ghost" loading={disconnecting} onClick={() => void disconnect()}>Disconnect</Button>
              </div>
            </ConnectionCard>
            {picking && (
              <>
                <SectionHeader title="Reconnect, or switch websites" sub="Connecting a new site replaces this one. I work with one website per account." />
                {picker}
              </>
            )}
          </>
        ) : script?.live ? (
          <>
            <PayoffCard keys={paid} />
            {backBar}
            <ConnectionCard
              logo={<ChannelMark channel="web" size={28} />}
              name="Your website"
              state="ok"
              status={<>Connected (custom script){script.seenHost ? <> on {script.seenHost}</> : null}</>}
              synced={script.seenAt ? `Last seen ${sinceText(script.seenAt)}` : script.checkedAt ? `Found on your homepage ${sinceText(script.checkedAt)}` : undefined}
              preview="Your script adds your business details for Google to every page and runs lead tracking. Posts and page fixes I email to your web person, or connect a platform below to let me publish them myself."
            >
              <div className="xs-row">
                <Button size="sm" onClick={() => setPicking((v) => !v)}>{picking ? "Hide the options" : "Show my script"}</Button>
              </div>
            </ConnectionCard>
            {picking && <ScriptInstall script={script} onChange={setScript} />}
            <SectionHeader title="Want me to publish posts too?" sub="If your site is on one of these, connect it and I publish what you approve myself." />
            <div className="xs-stack flush">
              <div className="xs-pick">
                {PLATFORMS.map((p) => (
                  <button key={p} type="button" disabled={!available[p]} onClick={() => choose(p)}>
                    <PlatformIcon platform={p} size={30} />
                    <b>{PLATFORM_NAME[p]}</b>
                    <small>{!available[p] ? "Coming soon" : p === "wordpress" ? "Free plugin" : "One-click app"}</small>
                  </button>
                ))}
              </div>
              {shopFor && shopForm}
              {wp && <WordPressConnect onConnected={wpConnected} />}
            </div>
          </>
        ) : (
          <>
            <ConnectionCard
              logo={<ChannelMark channel="web" size={28} />}
              name="Your website"
              state="off"
              status="Not connected yet. I can still write, and you copy it in."
              preview="Once connected, I publish the fixes you approve straight to your site: FAQ pages, blog posts, page titles and descriptions. Every change has an Undo."
            />
            <SectionHeader title="Where is your site built?" sub="Pick yours. It takes about a minute." />
            {picker}
            {custom && script && <ScriptInstall script={script} onChange={(s) => { setScript(s); if (s.live) setPaid(["site"]) }} />}
            {!custom && <SendSteps step="site" className="xs-sendsteps" label="Someone else runs your site? Send this to my web person" />}
          </>
        )}
      </div>
      {node}
    </>
  )
}
