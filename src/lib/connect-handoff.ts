// "Send this to my web person / ads person" for the technical connection steps (owner decision
// 2026-11-29): the same hand-off email pattern as every website fix (lib/connector/handoff.ts) and
// the Meta partner steps (lib/metaads/partner-rules.ts partnerEmail). Pure: who, what to do, in
// numbered steps, and how the owner finishes. No passwords are ever asked for or sent.
//   site      install the WordPress plugin, or paste the one line on any other site
//   tracking  the one line that counts calls, emails and forms
//   search    add the owner to Google Search Console
//   gads      accept (or prepare for) the Google Ads manager link request
export type ConnectStep = "site" | "tracking" | "search" | "gads"
export const CONNECT_STEPS: ConnectStep[] = ["site", "tracking", "search", "gads"]
export const isConnectStep = (v: unknown): v is ConnectStep => typeof v === "string" && (CONNECT_STEPS as string[]).includes(v)
/** Who the email is for, in the button's words. */
export const HANDOFF_WHO: Record<ConnectStep, string> = { site: "web person", tracking: "web person", search: "web person", gads: "ads person" }

export type ConnectMail = { subject: string; intro: string; lines: string[]; outro: string; code: string | null; text: string }
export const PLUGIN_URL = "https://agentwinnie.ai/downloads/agent-winnie-connector.zip"

export function connectEmail(o: {
  step: ConnectStep
  business: string
  /** The owner's name, for "tell Sam when it's done". */
  owner?: string | null
  site?: string | null
  /** The Agent Winnie script line (lib/connector/script.ts tagSnippet). */
  snippet?: string | null
  /** The owner's login email (Search Console access goes to them). */
  ownerEmail?: string | null
  /** Google Ads: Agent Winnie's manager account id, and the ad account a request was already sent to. */
  managerId?: string | null
  requestedFor?: string | null
}): ConnectMail {
  const who = o.owner?.trim() || o.business
  const site = o.site?.trim() || "the website"
  let subject: string, intro: string, lines: string[], outro: string, code: string | null = null
  if (o.step === "site") {
    subject = `${o.business}: please connect the website to Agent Winnie`
    intro = `${o.business} uses Agent Winnie to publish pages and small fixes on ${site}. Please connect the site. It takes about 5 minutes, and no password is shared.`
    lines = [
      `If the site runs on WordPress: download the plugin from ${PLUGIN_URL}, then in WordPress go to Plugins, Add New, Upload Plugin, install it and activate it.`,
      "If the site is not on WordPress: paste the line below once into the site-wide header, just before </head>, so it is on every page.",
      `Reply to this email when it is done. ${who} then finishes with one tap in Agent Winnie.`,
    ]
    code = o.snippet ?? null
    outro = "The plugin and the line change nothing about how the site looks. The plugin can be removed any time under Plugins."
  } else if (o.step === "tracking") {
    subject = `${o.business}: please add one line so leads from the website are counted`
    intro = `${o.business} uses Agent Winnie to count the calls, emails and form sends the website brings in. It needs one line in the site header. It takes about 5 minutes.`
    lines = [
      "Paste the line below once into the site-wide header, just before </head>, so it is on every page. In Google Tag Manager: a Custom HTML tag on All Pages, then Publish.",
      "If the site runs on WordPress with the Agent Winnie plugin, nothing needs pasting: update the plugin to the newest version instead.",
      `Reply to this email when it is done. ${who} then runs a 1 minute test in Agent Winnie.`,
    ]
    code = o.snippet ?? null
    outro = "It counts phone taps, email taps and form sends as numbers only. It does not change how the site looks."
  } else if (o.step === "search") {
    subject = `${o.business}: please share Google Search Console`
    intro = `${o.business} uses Agent Winnie to see which Google searches bring people to ${site}. Agent Winnie reads Search Console and never changes it.`
    lines = [
      "Open Google Search Console (search.google.com/search-console) and pick the property for the website.",
      `Go to Settings, then Users and permissions, then Add user.${o.ownerEmail ? ` Add ${o.ownerEmail} with Full permission.` : ` Add ${who}’s Google address with Full permission.`}`,
      `Reply to this email when it is done. ${who} then connects it in Agent Winnie with one tap.`,
    ]
    outro = "You stay the owner of the property and can remove the user any time on the same screen."
  } else {
    subject = `${o.business}: please accept Agent Winnie’s link request in Google Ads`
    intro = `${o.business} uses Agent Winnie to run its Google ads. Agent Winnie works through a manager account link, the same way an ad agency does. No password is shared, and ${o.business} keeps paying Google directly.`
    lines = o.requestedFor
      ? [
          `Sign in to Google Ads and open the account ${o.requestedFor}.`,
          `Go to Admin, then Access and security, then the Managers tab.${o.managerId ? ` Accept the request from manager account ${o.managerId}.` : " Accept the request from Agent Winnie’s manager account."}`,
          `Reply to this email when it is done. ${who} then taps “I accepted” in Agent Winnie.`,
        ]
      : [
          "Sign in to Google Ads and copy the 10 digit account ID at the top of the screen, next to the account name.",
          `Reply to this email with that ID. ${who} enters it in Agent Winnie and Agent Winnie sends a manager link request${o.managerId ? ` from manager account ${o.managerId}` : ""}.`,
          "Then accept it in Google Ads: Admin, then Access and security, then the Managers tab.",
        ]
    outro = "Everything Agent Winnie builds starts paused. You can remove the manager any time on the same Managers tab."
  }
  const text = [intro, "", ...lines.map((l, i) => `${i + 1}. ${l}`), ...(code ? ["", code] : []), "", outro].join("\n")
  return { subject, intro, lines, outro, code, text }
}
