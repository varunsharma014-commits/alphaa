// Server side of lib/errors.ts: answer with a plain sentence + a code, and keep the raw error in the logs.
import { NextResponse } from "next/server"
import { ERRORS, type ErrorCode } from "@/lib/errors"

const STATUS: Partial<Record<ErrorCode, number>> = {
  signed_out: 401, role: 403, bad_request: 400, not_found: 404, no_account: 404, no_listing: 400, no_website: 400,
  no_billing: 404, busy: 429, google: 502, google_post: 502, meta: 502, bing: 400, wordpress: 502, site: 502, stripe: 502,
}

/**
 * `return apiError("signed_out")` → `{ error: "<sentence>", code }` with the right status.
 * `raw` (an Error, a provider body, anything) goes to the server log under `tag` and never to the customer.
 */
export function apiError(code: ErrorCode, opts: { status?: number; raw?: unknown; tag?: string; extra?: Record<string, unknown> } = {}) {
  if (opts.raw !== undefined) console.error(`[${opts.tag ?? "api"}] ${code}:`, opts.raw instanceof Error ? opts.raw.message : opts.raw)
  return NextResponse.json({ ...opts.extra, error: ERRORS[code], code }, { status: opts.status ?? STATUS[code] ?? 500 })
}
