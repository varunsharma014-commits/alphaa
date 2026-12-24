// Links into the owner's own WordPress admin for the connect steps (pure; scripts/test-setup-order.ts).
//
//   upload   Plugins → Add New → Upload Plugin
//   connect  Settings → Agent Winnie with a connect code: plugin 1.7.0+ shows one "Connect" button and
//            fetches the key itself; an older plugin ignores the code and shows the box for the key.
//
// Built from the website address on the account. A WordPress installed in a folder
// (example.com/blog) keeps its folder; a site with a moved admin address falls back to the key.

/** https://host[/folder] for a website address, or null when it isn't a public web address. */
export function wpBase(websiteUrl: string | null | undefined): string | null {
  const raw = websiteUrl?.trim()
  if (!raw) return null
  let u: URL
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return null
  }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || u.username || u.password) return null
  const folder = u.pathname.replace(/\/+$/, "").replace(/\/wp-admin(\/.*)?$/, "")
  return `https://${u.host}${folder}`
}

export type WpAdminLinks = { host: string; upload: string; connect: string }

export function wpAdminLinks(websiteUrl: string | null | undefined, code: string): WpAdminLinks | null {
  const base = wpBase(websiteUrl)
  if (!base) return null
  return {
    host: new URL(base).host.replace(/^www\./, ""),
    upload: `${base}/wp-admin/plugin-install.php?tab=upload`,
    connect: `${base}/wp-admin/options-general.php?page=agent-winnie&agent_winnie_code=${encodeURIComponent(code)}`,
  }
}

/** A site on the developer's own machine (the only place a connect code may travel over http). */
export function isLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase()
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost") || h.endsWith(".test")
}

/**
 * The account a connect link belongs to, as the WordPress admin sees it before the confirming
 * click: enough to recognise their own account, not enough to learn someone else's address.
 * "varun@example.com" → "v•••@example.com".
 */
export function maskEmail(email: string | null | undefined): string {
  const e = (email ?? "").trim()
  const at = e.lastIndexOf("@")
  if (at < 1 || at === e.length - 1) return ""
  return `${e[0]}•••${e.slice(at)}`
}

/**
 * What the owner reads after "Reset the connection key". `told` = the site answered and dropped
 * the old key (plugin 1.8.1+). Otherwise the site still trusts the old key until it connects again.
 */
export function resetKeyMessage(r: { wasConnected: boolean; told: boolean }): string {
  if (!r.wasConnected) return "I made a new key. Any key copied before today no longer works. Tap Connect my site when you’re ready."
  if (r.told) return "I made a new key and your site has dropped the old one. Open Settings, then Agent Winnie in WordPress and tap Connect again, or tap Connect my site here. Until then I can’t publish to your site."
  return "I made a new key and I no longer use the old one. I couldn’t get your site to drop it, so your site still trusts the old key until you tap Connect my site here, or Connect again in WordPress under Settings, then Agent Winnie. Do that now."
}

/**
 * The plugin's own "Connect to Agent Winnie" button sends the admin here with `back` = their settings
 * screen. It may only go back to a wp-admin page on the site this account is for. Returns the
 * address to send them to (with the code and their state), or null.
 */
export function wpReturnUrl(o: { back: string | null | undefined; websiteUrl: string | null | undefined; code: string; state: string | null | undefined }): string | null {
  if (!o.back || o.back.length > 600 || !o.state || !/^[A-Za-z0-9]{6,40}$/.test(o.state)) return null
  const base = wpBase(o.websiteUrl)
  if (!base) return null
  let u: URL
  try {
    u = new URL(o.back)
  } catch {
    return null
  }
  const bare = (h: string) => h.toLowerCase().replace(/^www\./, "")
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null
  // The code rides in this address: https only, except a site on the developer's own machine.
  if (u.protocol === "http:" && !isLocalHost(u.hostname)) return null
  if (bare(u.hostname) !== bare(new URL(base).hostname)) return null
  if (!/\/wp-admin\/(options-general|admin)\.php$/.test(u.pathname) || !["agent-winnie", "alphaa"].includes(u.searchParams.get("page") ?? "")) return null
  const out = new URL(`${u.origin}${u.pathname}`)
  out.searchParams.set("page", "agent-winnie") // the plugin's menu slug
  out.searchParams.set("agent_winnie_code", o.code)
  out.searchParams.set("agent_winnie_state", o.state)
  return out.toString()
}
