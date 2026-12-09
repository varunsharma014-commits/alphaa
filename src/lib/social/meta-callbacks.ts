// The two callbacks Meta requires of an app (App Dashboard → Facebook Login for Business → Settings):
//   Deauthorize callback URL          https://agentwinnie.ai/api/webhooks/meta/deauthorize
//   Data deletion request URL         https://agentwinnie.ai/api/webhooks/meta/data-deletion
// Meta POSTs `signed_request` (form-encoded). Verified with the app secret before anything is read.
import { NextResponse } from "next/server"
import { parseSignedRequest, deletionCode, readDeletionCode, type SignedRequest } from "./meta-signed-request"
import { forgetMetaUser } from "./meta-disconnect"

const secret = () => process.env.META_APP_SECRET || ""
const APP = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"

/** The `signed_request` field of a form-encoded (Meta's own) or JSON body. */
export async function signedRequestOf(req: Request): Promise<string | null> {
  const text = (await req.text().catch(() => "")).slice(0, 16_384)
  if (!text) return null
  if (text.trimStart().startsWith("{")) {
    try { const j = JSON.parse(text) as { signed_request?: unknown }; return typeof j.signed_request === "string" ? j.signed_request : null } catch { return null }
  }
  return new URLSearchParams(text).get("signed_request")
}

async function verified(req: Request): Promise<SignedRequest | NextResponse> {
  if (!secret()) return NextResponse.json({ error: "not configured" }, { status: 503 })
  const sr = parseSignedRequest(await signedRequestOf(req), secret())
  return sr ?? NextResponse.json({ error: "invalid signature" }, { status: 401 })
}

/** Someone removed Agent Winnie in Facebook's settings: their connections and tokens go at once. */
export async function handleDeauthorize(req: Request): Promise<NextResponse> {
  const sr = await verified(req)
  if (sr instanceof NextResponse) return sr
  try {
    const r = await forgetMetaUser(sr.user_id)
    console.log(`[webhooks/meta] deauthorize: removed ${r.accounts} connection(s) in ${r.brands} business(es)`)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("[webhooks/meta] deauthorize", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "failed" }, { status: 500 }) // Meta retries
  }
}

/** Someone asked Meta to have their data deleted: the same, plus every number read from Meta. */
export async function handleDataDeletion(req: Request): Promise<NextResponse> {
  const sr = await verified(req)
  if (sr instanceof NextResponse) return sr
  try {
    const r = await forgetMetaUser(sr.user_id, { wipe: true })
    console.log(`[webhooks/meta] data deletion: removed ${r.accounts} connection(s) in ${r.brands} business(es)`)
    const code = deletionCode(sr.user_id, secret())
    return NextResponse.json({ url: `${APP()}/api/webhooks/meta/data-deletion?code=${encodeURIComponent(code)}`, confirmation_code: code })
  } catch (err) {
    console.error("[webhooks/meta] data deletion", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c)

/** The public status page behind the `url` Meta shows the person (GET ?code=; `&format=json` for machines). */
export function deletionStatus(req: Request): NextResponse {
  const u = new URL(req.url)
  const code = u.searchParams.get("code") ?? ""
  const hit = readDeletionCode(code, secret())
  if (u.searchParams.get("format") === "json") {
    return hit
      ? NextResponse.json({ confirmation_code: code, status: "completed", completed_at: hit.at.toISOString() })
      : NextResponse.json({ status: "unknown" }, { status: 404 })
  }
  const title = hit ? "Your data deletion request is complete" : "I can’t find that request"
  const body = hit
    ? `<p>Agent Winnie received this request from Facebook on <strong>${esc(hit.at.toISOString().slice(0, 10))}</strong> and finished it the same day.</p>
<p>What was deleted: the Facebook Pages and Instagram accounts you connected to Agent Winnie, the access tokens for them, and the follower counts and post statistics Agent Winnie had read from Meta for those accounts. Posts already published on your own Page or Instagram account are yours and stay where they are.</p>
<p>Confirmation code: <code>${esc(code)}</code></p>`
    : `<p>That confirmation code isn’t one of mine. Check the link Facebook gave you and open it again.</p>`
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · Agent Winnie</title>
<style>body{font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;color:#111114;background:#fff;margin:0}main{max-width:560px;margin:0 auto;padding:56px 20px}h1{font-size:24px;line-height:1.25;margin:0 0 16px}code{font:13px ui-monospace,Menlo,monospace;background:#f3f3f5;padding:2px 6px;border-radius:6px;word-break:break-all}p{margin:0 0 14px}a{color:#1d4ed8}</style></head>
<body><main><h1>${esc(title)}</h1>${body}<p>Questions: <a href="mailto:privacy@agentwinnie.ai">privacy@agentwinnie.ai</a>. More: <a href="${esc(APP())}/privacy#meta-data-deletion">how Agent Winnie handles Facebook and Instagram data</a>.</p></main></body></html>`
  return new NextResponse(html, { status: hit ? 200 : 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}
