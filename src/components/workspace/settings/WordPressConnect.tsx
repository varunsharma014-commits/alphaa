"use client"

// Connect a WordPress site: three short steps with a button each, and a live check that flips
// to connected the moment the plugin says hello (no "I've done it" button to remember).
//
//   1  Download my plugin
//   2  Add it in WordPress (the button opens their own Plugins → Upload screen)
//   3  Connect my site (opens their own Settings → Agent Winnie with a 10 minute connect code; the
//      plugin, 1.7.0+, fetches the key itself). An older plugin, or a site with a moved admin
//      address, uses the key: it is one tap to copy, under "Paste a key instead".
//
// GET /api/connect/wp/status?light=1 is polled every 3 s while this is open and the tab is visible.
import { useCallback, useEffect, useRef, useState } from "react"
import { Button, CodeBlock, Glyph, Pill, Skeleton, Spinner } from "@/components/workspace/ui"

type Links = { host: string; upload: string; connect: string }
type St = { connected?: boolean; siteUrl?: string; key?: string | null; links?: Links | null; error?: string }

const EVERY_MS = 3000
/** Stop asking after 20 minutes of waiting; "Check again" starts it over. */
const MAX_POLLS = 400
const hostOf = (u?: string) => { try { return u ? new URL(u).hostname.replace(/^www\./, "") : null } catch { return null } }

export function WordPressConnect({ onConnected, onResetKey, resetting }: {
  /** The plugin said hello: the page shows the connection (and what I did first). */
  onConnected: () => void
  /** "Reset the connection key" (the page asks first, then POST /api/connect/wp/key). */
  onResetKey?: () => void
  resetting?: boolean
}) {
  const [st, setSt] = useState<St | null>(null)
  const [failed, setFailed] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [showKey, setShowKey] = useState(false)
  const polls = useRef(0)
  const told = useRef(false)

  const ask = useCallback(async () => {
    const r = await fetch("/api/connect/wp/status?light=1", { cache: "no-store" }).catch(() => null)
    const d = (r?.ok ? await r.json().catch(() => null) : null) as St | null
    if (!d) { setFailed(true); return null }
    setFailed(false)
    setSt(d)
    if (d.connected && !told.current) { told.current = true; onConnected() }
    return d
  }, [onConnected])

  useEffect(() => {
    if (!waiting) return
    let stop = false, timer = 0
    const tick = async () => {
      if (stop) return
      const d = document.hidden ? null : await ask()
      if (stop || d?.connected) return
      if (++polls.current >= MAX_POLLS) return setWaiting(false)
      timer = window.setTimeout(() => void tick(), EVERY_MS)
    }
    void tick()
    return () => { stop = true; window.clearTimeout(timer) }
  }, [waiting, ask])

  if (!st) {
    return <section className="ax-card xs-card">{failed ? <p className="xs-err" role="alert">I couldn’t load the WordPress steps just now. Try again in a minute.</p> : <Skeleton kind="row" rows={3} />}</section>
  }
  if (st.connected) {
    return (
      <section className="ax-card xs-card xs-wp" aria-live="polite">
        <div className="xs-wp__wait ok"><Glyph name="check" size={15} stroke={2.4} /><b>Your site said hello. I’m connected to {hostOf(st.siteUrl) ?? "your WordPress site"}.</b></div>
      </section>
    )
  }
  if (!st.key) {
    return <section className="ax-card xs-card"><p className="xs-mute">Only the owner or an admin of this account can connect a website.</p></section>
  }
  const l = st.links ?? null
  return (
    <section className="ax-card xs-card xs-wp" aria-labelledby="xs-wp-h">
      <div className="xs-wp__h">
        <h2 id="xs-wp-h">Connect your WordPress site</h2>
        <Pill tone="idle">About 2 minutes · once</Pill>
      </div>
      <p className="xs-mute">You need to be an admin of your WordPress site. No passwords come to me, and nothing goes live until you approve it here.</p>
      <ol className="xs-wp__steps">
        <li>
          <span className="xs-wp__n" aria-hidden="true">1</span>
          <div className="xs-wp__b">
            <b>Download my plugin</b>
            <span>A small zip file. Keep it zipped.</span>
          </div>
          <Button size="sm" variant="primary" href="/downloads/agent-winnie-connector.zip">Download</Button>
        </li>
        <li>
          <span className="xs-wp__n" aria-hidden="true">2</span>
          <div className="xs-wp__b">
            <b>Add it in WordPress</b>
            <span>{l ? "The button opens the upload screen on your site." : "In WordPress, open Plugins, then Add New, then Upload Plugin."} Choose the zip, tap Install Now, then Activate.</span>
          </div>
          {l && <Button size="sm" href={l.upload} external>Open my plugins page</Button>}
        </li>
        <li>
          <span className="xs-wp__n" aria-hidden="true">3</span>
          <div className="xs-wp__b">
            <b>Connect</b>
            <span>{l ? `One tap. It opens ${l.host} and asks you to confirm.` : "In WordPress, open Settings, then Agent Winnie, and paste your key."}</span>
          </div>
          {l ? <Button size="sm" variant="primary" href={l.connect} external>Connect my site</Button> : null}
        </li>
      </ol>

      <div className={`xs-wp__wait${waiting ? "" : " idle"}`} role="status" aria-live="polite">
        {waiting ? <Spinner size={14} /> : <Glyph name="clock" size={15} />}
        <div className="xs-wp__b">
          <b>{waiting ? "Waiting for your site to say hello" : "I stopped checking for now"}</b>
          <span>{waiting ? "Keep this page open. It turns green by itself the moment you connect." : "Finish the steps, then check again."}</span>
        </div>
        {!waiting && <Button size="sm" onClick={() => { polls.current = 0; setWaiting(true) }}>Check again</Button>}
      </div>
      {failed && <p className="xs-err" role="alert">I lost the connection for a moment. I’ll keep checking.</p>}

      <div className="xs-wp__alt">
        <button type="button" className="xs-wp__link" aria-expanded={showKey} onClick={() => setShowKey((v) => !v)}>{showKey ? "Hide the key" : l ? "The button didn’t work? Paste a key instead" : "Show my key"}</button>
        {showKey && (
          <>
            <CodeBlock code={st.key} title="Your connection key" where="In WordPress: Settings, then Agent Winnie. Paste it and tap Connect. It is private, and only works for your site." copyLabel="Copy my key" />
            <p className="xs-fine">Someone else runs your site? Send them the plugin and this key. Nothing else is needed.</p>
            {onResetKey && (
              <p className="xs-fine">
                Think someone who shouldn’t have it has this key?{" "}
                <button type="button" className="xs-wp__link" disabled={resetting} onClick={onResetKey}>{resetting ? "Resetting the key" : "Reset the connection key"}</button>
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}
