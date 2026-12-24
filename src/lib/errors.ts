// Every error sentence a customer can see, in one place (2026-11-30, language audit).
// Pure and client-safe. Rule: what happened in "I" voice, what is safe, one next step.
// Server routes answer with `apiError(code)` (lib/api-error.ts), which also logs the raw error;
// the client shows `friendlyError(data.error ?? data.code)`, which lets a real owner sentence
// through and turns anything that looks like a developer or provider string into one of these.

export const SUPPORT = "hi@agentwinnie.ai"

export const ERRORS = {
  signed_out: "You’ve been signed out. Sign in and you’re right back here.",
  bad_request: "I didn’t get that. Nothing changed. Try once more.",
  not_found: "That one has moved or been removed. Refresh the page to see what’s there now.",
  no_account: `I can’t find your account on this login. Sign out and back in, or email ${SUPPORT}.`,
  role: "Your role on this business doesn’t include that. Ask the owner or an admin.",
  no_listing: "Connect your Google listing and I’ll post this for you.",
  no_website: "Add your website address in Settings and I’ll get started.",
  no_billing: "Pick a plan and billing opens right here.",
  google: "I couldn’t reach Google just now. Nothing changed. Try again in a minute.",
  google_post: "Google didn’t take the post this time. It’s still saved as a draft. Try again in a minute.",
  meta: "I couldn’t reach Meta just now. Nothing changed. Try again in a minute.",
  bing: "Bing didn’t accept that. Nothing changed. Copy the key again from Bing Webmaster Tools and try once more.",
  wordpress: "I couldn’t reach your website just now. Nothing changed on it. Check the Agent Winnie plugin is active, then try again.",
  site: "I couldn’t reach your website just now. Nothing changed on it. I’ll try again shortly.",
  stripe: `I couldn’t open billing just now. You weren’t charged. Try again in a minute, or email ${SUPPORT}.`,
  write: "I couldn’t write that just now. Try again in a minute.",
  save: "That didn’t save. Nothing changed. Try again.",
  send: "The email didn’t send. Nothing went out. Try again in a minute.",
  connect: "That didn’t connect. Nothing changed. Try again, or I can email your web person the steps.",
  offline: "I can’t reach the internet from here. Check your connection and try again.",
  busy: "I’m in the middle of a lot for you right now. Give me a minute and try again.",
  unknown: `Something went wrong on my side. Nothing changed. Try again, or tell me at ${SUPPORT}.`,
} as const

export type ErrorCode = keyof typeof ERRORS

export const isErrorCode = (v: unknown): v is ErrorCode => typeof v === "string" && Object.prototype.hasOwnProperty.call(ERRORS, v)

// Developer and provider strings that older routes still send, mapped to a sentence.
const LEGACY: [RegExp, ErrorCode][] = [
  [/^(unauthori[sz]ed|unauthenticated|not signed in|sign in first\.?|please sign in first\.?)$/i, "signed_out"],
  [/^(forbidden|not allowed)$/i, "role"],
  [/^(bad request|invalid (json|input|request|action.*)|unknown (request\.?|check|topic)|missing .+|.+ (is )?required)$/i, "bad_request"],
  [/^(user not found|we couldn.t find your account\.?)$/i, "no_account"],
  [/^(not found|.+ not found)$/i, "not_found"],
  [/no gmb account|gmb|no google listing/i, "no_listing"],
  [/^no website on file$/i, "no_website"],
  [/^no billing found$/i, "no_billing"],
  [/^failed to (publish|generate|fetch|delete|save).*(post|posts|properties|google)/i, "google"],
  [/^failed to fetch$|networkerror|load failed/i, "offline"],
  [/^too many requests$|rate limit/i, "busy"],
]

// Anything that reads like code, a status line or a provider payload never reaches the screen.
const RAW = /(^|\s)(error|exception|typeerror|syntaxerror)\b[:(]|\b(ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN)\w*|\b(prisma|stripe|graph\.facebook|googleapis|oauth|jwt|undefined|null|NaN)\b|\bHTTP\s?\d{3}\b|\bstatus(?: code)?:?\s?\d{3}\b|\b[45]\d\d\b.*\b(error|failed)\b|[{}<>\[\]]|\bat\s+\S+\s+\(|_[a-z]+_[a-z]+|^\s*$/i

/** True when the text is a sentence written for an owner (not a code, a status or a stack line). */
export function looksFriendly(text: string): boolean {
  const t = text.trim()
  if (t.length < 8 || t.length > 400) return false
  // Our own owner messages name the "[bracketed]" placeholders in a draft: that word is not raw output.
  if (RAW.test(t.replace(/\[bracket(ed)?\]/gi, "bracketed"))) return false
  if (!/\s/.test(t)) return false
  return /^[A-Z“"‘'0-9]/.test(t)
}

/**
 * The sentence to show for anything a request or a catch block hands back: an error code,
 * a server `error` string, an Error, or nothing at all.
 */
export function friendlyError(input: unknown, fallback: ErrorCode | string = "unknown"): string {
  const back = isErrorCode(fallback) ? ERRORS[fallback] : fallback
  if (input == null) return back
  if (isErrorCode(input)) return ERRORS[input]
  if (typeof input === "object") {
    const o = input as { code?: unknown; error?: unknown; message?: unknown }
    if (isErrorCode(o.code)) return ERRORS[o.code]
    return friendlyError(typeof o.error === "string" ? o.error : typeof o.message === "string" ? o.message : null, fallback)
  }
  if (typeof input !== "string") return back
  const t = input.trim()
  for (const [re, code] of LEGACY) if (re.test(t)) return ERRORS[code]
  return looksFriendly(t) ? t : back
}

/** The code for an HTTP status when the body said nothing useful. */
export function codeForStatus(status: number): ErrorCode {
  if (status === 401) return "signed_out"
  if (status === 403) return "role"
  if (status === 404) return "not_found"
  if (status === 400 || status === 422) return "bad_request"
  if (status === 429) return "busy"
  return "unknown"
}
