import { randomBytes } from "crypto"
import { indexNowKey, sign, signRoute, signingKeys } from "./keys"
import { safeFetch } from "@/lib/safe-fetch"
import type { AgentSettings } from "@/lib/agent/settings"

export type WpOp = "page" | "schema" | "llms" | "robots" | "post" | "meta" | "sitemap" | "headers"
export type WpStatus = {
  ok: boolean
  version: string
  schema: boolean
  llms: boolean
  robots: boolean
  physicalRobots: boolean
  physicalLlms: boolean
  indexnow: string
}

/**
 * One signed request to the plugin. Signed with the key the site holds (lib/connector/keys.ts
 * signingKeys): the brand's key version, and, for a site connected before CONNECTOR_SECRET was
 * set, the key from the earlier secret. When it isn't on record which of the two the site holds,
 * the second is tried after a "bad signature" and the one that worked is remembered on `wp`.
 */
export async function wpCall<T>(userId: string, wp: NonNullable<AgentSettings["wp"]>, route: string, body: unknown = {}): Promise<T> {
  const raw = JSON.stringify(body)
  const base = wp.restUrl.endsWith("/") ? wp.restUrl : `${wp.restUrl}/`
  const keys = signingKeys(userId, wp)
  for (let i = 0; ; i++) {
    const ts = String(Math.floor(Date.now() / 1000))
    const nonce = randomBytes(16).toString("hex")
    const res = await safeFetch(`${base}${route}`, {
      method: "POST",
      // Nonce + Signature-V2: plugin 1.9.1+. Signature: 1.8.x and 1.9.0.
      // Both header names: sites running the plugin before its rename to Agent Winnie Connector read the X-Alphaa pair.
      headers: { "Content-Type": "application/json", "X-Agent-Winnie-Timestamp": ts, "X-Agent-Winnie-Nonce": nonce, "X-Agent-Winnie-Signature-V2": signRoute(keys[i].key, ts, nonce, route, raw), "X-Agent-Winnie-Signature": sign(keys[i].key, ts, raw), "X-Alphaa-Timestamp": ts, "X-Alphaa-Signature": sign(keys[i].key, ts, raw) },
      body: raw,
      signal: AbortSignal.timeout(20_000),
    })
    const data = (await res.json().catch(() => ({}))) as T & { message?: string; code?: string }
    if (res.status === 401 && (data?.code === "agent_winnie_sig" || data?.code === "alphaa_sig") && i + 1 < keys.length) continue
    if (!res.ok) throw new Error(data?.message || `WordPress answered ${res.status}`)
    if (keys.length > 1 && wp.legacy !== keys[i].legacy) {
      wp.legacy = keys[i].legacy
      const { saveAgentSettings } = await import("@/lib/agent/settings")
      await saveAgentSettings(userId, { wp }).catch(() => null)
    }
    return data
  }
}

/** Tell Bing (and every IndexNow engine) a URL changed. Bing's index feeds ChatGPT search. `legacy` = the site's `wp.legacy`. */
export async function pingIndexNow(userId: string, siteUrl: string, urls: string[], legacy = false): Promise<boolean> {
  try {
    const host = new URL(siteUrl).host
    const key = indexNowKey(userId, legacy)
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList: urls }),
      signal: AbortSignal.timeout(10_000),
    })
    return res.status === 200 || res.status === 202
  } catch {
    return false
  }
}

/** Turns the agent's "Q: … / A: …" draft into page HTML plus FAQPage JSON-LD. */
export function faqToHtml(text: string): { html: string; faq: { q: string; a: string }[] } {
  const faq: { q: string; a: string }[] = []
  let cur: { q: string; a: string } | null = null
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (/^Q:/i.test(line)) {
      if (cur) faq.push(cur)
      cur = { q: line.replace(/^Q:\s*/i, ""), a: "" }
    } else if (cur) cur.a += (cur.a ? " " : "") + line.replace(/^A:\s*/i, "")
  }
  if (cur) faq.push(cur)
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const html = faq.map((f) => `<h2>${esc(f.q)}</h2>\n<p>${esc(f.a)}</p>`).join("\n")
  return { html, faq }
}

export { mdToHtml, mdFaq } from "@/lib/markdown"
