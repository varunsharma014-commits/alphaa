"use client"

import { friendlyError } from "@/lib/errors"
import { useEffect, useState } from "react"
import { Button, CodeBlock, Field, Tabs, TextInput, sinceText } from "@/components/workspace/ui"
import { toast } from "@/lib/workspace/events"
import type { ScriptState } from "@/lib/connector/script"

// "Add my script" for sites that aren't on WordPress, Webflow, Shopify or Wix: the one line of
// the Alphaa tag (/tag.js), where to paste it per builder, "Send it to my web person" (the same
// hand-off email as every other fix) and "Check it's installed" (lib/connector/script.ts).
type Builder = "squarespace" | "framer" | "next" | "html" | "gtm"
const BUILDERS: { key: Builder; label: string }[] = [
  { key: "html", label: "Custom HTML" },
  { key: "squarespace", label: "Squarespace" },
  { key: "framer", label: "Framer" },
  { key: "next", label: "Next.js" },
  { key: "gtm", label: "Google Tag Manager" },
]
const STEPS: Record<Builder, string[]> = {
  html: ["Open the template or layout every page shares.", "Paste the line just before </head>.", "Save and upload it, then tap Check it’s installed."],
  squarespace: ["Open Settings, then Developer tools, then Code injection.", "Paste the line into the Header box.", "Save, then tap Check it’s installed."],
  framer: ["Open Site settings, then General, then Custom code.", "Paste the line into End of <head> tag.", "Publish the site, then tap Check it’s installed."],
  next: ["Open your root layout (app/layout.tsx or pages/_document.tsx).", "Add the line inside <head>, or load the same address with next/script.", "Deploy, then tap Check it’s installed."],
  gtm: ["Add a new tag of type Custom HTML and paste the line.", "Set the trigger to All Pages, save, then Submit and Publish.", "Open your site once in your browser, then tap Check it’s installed."],
}

export function ScriptInstall({ script, onChange }: { script: ScriptState; onChange: (s: ScriptState) => void }) {
  const [builder, setBuilder] = useState<Builder>("html")
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState<"check" | "send" | null>(null)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    fetch("/api/agent/settings").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.webPersonEmail) setEmail((e) => e || d.webPersonEmail) }).catch(() => {})
  }, [])

  async function check() {
    setBusy("check")
    setNote(null)
    const r = await fetch("/api/connect/script", { method: "POST" }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as (ScriptState & { reachable?: boolean; noSite?: boolean; error?: string }) | null
    setBusy(null)
    if (!r?.ok || !d) return setNote({ ok: false, text: friendlyError(d?.error, "I couldn’t check just now. Try again in a minute.") })
    onChange(d)
    if (d.noSite) return setNote({ ok: false, text: "I don’t have your website address yet. Add it under Business details, then check again." })
    if (d.inHtml) return setNote({ ok: true, text: "I can see your script on your homepage. You’re connected. I’m checking your site now." })
    if (d.seenAt) return setNote({ ok: true, text: `Your script is running on your site. I last saw it ${sinceText(d.seenAt)}.` })
    if (d.reachable === false) return setNote({ ok: false, text: "I couldn’t open your homepage just now. Check the address under Business details, or try again in a minute." })
    setNote({ ok: false, text: "I don’t see it yet. If you added it through Google Tag Manager or your site builds pages in the browser, open your site once, then check again." })
  }

  async function send() {
    setBusy("send")
    const r = await fetch("/api/agent/handoff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ what: "tag", email }) }).catch(() => null)
    const d = await r?.json().catch(() => null)
    setBusy(null)
    toast(r?.ok ? `Sent to ${email}. I’ll show it as connected once it’s on your site.` : friendlyError(d?.error, "The email didn’t send. Nothing went out. Try again in a minute."))
  }

  return (
    <section className="ax-card xs-card xs-script" aria-labelledby="xs-script-h">
      <h2 id="xs-script-h">Add my script</h2>
      <p className="xs-mute">One line in your site’s header. It adds your business details for Google (structured data) to every page and keeps them current without anyone editing your site again. On Pro it also runs your lead tracking. ChatGPT, Claude and Perplexity don’t run scripts, so for them I still send page fixes to your web person.</p>
      <CodeBlock code={script.snippet} title="Your Alphaa script" where="Paste it once, just before </head>, on every page." copyLabel="Copy" />
      <div className="xs-script__where">
        <b>Where to paste it</b>
        <Tabs tabs={BUILDERS} value={builder} onChange={setBuilder} label="Site builder" />
        <ol className="xs-steps">
          {STEPS[builder].map((s) => <li key={s}>{s}</li>)}
        </ol>
      </div>
      <div className="xs-row">
        <Button variant="primary" loading={busy === "check"} onClick={() => void check()}>Check it’s installed</Button>
        {script.live && <span className="xs-mute">{script.seenAt ? `Last seen ${sinceText(script.seenAt)}` : script.checkedAt ? `Found on your homepage ${sinceText(script.checkedAt)}` : null}</span>}
      </div>
      {note && <p className={note.ok ? "xs-ok" : "xs-err"} role="status">{note.text}</p>}
      <form className="xs-invite xs-invite--two" onSubmit={(e) => { e.preventDefault(); if (/^\S+@\S+\.\S+$/.test(email)) void send() }}>
        <Field label="Someone else runs your site?" hint="I email them the line, where it goes and how to check it. Replies come to you.">
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" inputMode="email" />
        </Field>
        <Button type="submit" loading={busy === "send"} disabled={!/^\S+@\S+\.\S+$/.test(email)}>Send it to my web person</Button>
      </form>
    </section>
  )
}
