// The customer email itself (HTML + text). No db imports, so scripts and previews can use it.
import { esc, shell } from "@/lib/connector/mail-html"
import type { Campaign } from "./store"

export type Sender = { biz: string; signOff: string; replyTo: string; address: string; city?: string | null }

/** Opt-out line for the copied / downloaded email (no platform link to put there). */
export const REPLY_UNSUB = "Don’t want these emails? Reply “unsubscribe” and you won’t get them again."

/** `mergeHi` = a platform's own greeting merge tag (the email platform fills in each first name), inserted as is.
 * `unsubUrl` null = the platform adds its own unsubscribe footer (Constant Contact), so ours points down to it.
 * `unsubUrl` "reply" = the copy the owner pastes into Gmail or Outlook for a small list: people reply to opt out. */
export function render(c: Pick<Campaign, "subject" | "preview" | "paragraphs" | "cta">, s: Sender, to: { n?: string }, unsubUrl: string | null | "reply", opts: { mergeHi?: string } = {}) {
  const first = to.n?.split(/\s+/)[0]
  const hi = opts.mergeHi ?? (first ? `Hi ${first},` : "Hi there,")
  const sign = s.signOff.split("\n")
  const inner = `<div style="display:none;max-height:0;overflow:hidden">${esc(c.preview)}</div>
<p style="margin:0 0 16px">${opts.mergeHi ? hi : esc(hi)}</p>
${c.paragraphs.map((p) => `<p style="margin:0 0 16px">${esc(p)}</p>`).join("\n")}
${c.cta ? `<p style="margin:24px 0"><a href="${esc(c.cta.url)}" style="display:inline-block;background:#000000;color:#fff;text-decoration:none;border-radius:980px;padding:12px 24px;font-size:16px">${esc(c.cta.label)}</a></p>` : ""}
<p style="margin:0">${sign.map(esc).join("<br>")}</p>`
  const unsubHtml = unsubUrl == null ? "The unsubscribe link is at the very bottom." : unsubUrl === "reply" ? esc(REPLY_UNSUB) : `<a href="${esc(unsubUrl)}" style="color:#6e6e73">Unsubscribe</a>`
  const unsubText = unsubUrl == null ? "The unsubscribe link is at the very bottom." : unsubUrl === "reply" ? REPLY_UNSUB : `Unsubscribe: ${unsubUrl}`
  const footer = `You’re getting this because you’re a customer of ${esc(s.biz)}${s.city?.trim() ? ` in ${esc(s.city.trim())}` : ""}. Reply to reach them directly.<br>${esc(s.biz)}, ${esc(s.address)}. ${unsubHtml}`
  const text = `${hi}\n\n${c.paragraphs.join("\n\n")}\n\n${c.cta ? `${c.cta.label}: ${c.cta.url}\n\n` : ""}${s.signOff}\n\n--\nYou’re getting this because you’re a customer of ${s.biz}.\n${s.biz}, ${s.address}\n${unsubText}`
  return { html: shell(inner, footer), text }
}
