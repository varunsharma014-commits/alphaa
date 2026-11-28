// Per-platform post texts (pure, client-safe): a social post keeps one default `text` plus
// platform-native versions (`texts`: Instagram, Facebook, LinkedIn), each = the chosen first line
// + that platform's body. Publishing sends the account's own platform version (lib/social/publish.ts).
import { withHook } from "./checks"
import type { BodyPlatform } from "./hooks"
import type { CreativeOption } from "./types"

export type PlatformTexts = Partial<Record<BodyPlatform, string>>

const NAME: Record<BodyPlatform, string> = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn" }

/** The shared bodies as the reviewer sees them. */
export const bodiesText = (b: PlatformTexts) => (Object.entries(b) as [BodyPlatform, string][]).filter(([, t]) => t?.trim()).map(([p, t]) => `[${NAME[p]}]\n${t.trim()}`).join("\n\n")

/** First line + each platform's body. */
export function composeTexts(hook: string, bodies: PlatformTexts): PlatformTexts {
  return Object.fromEntries((Object.entries(bodies) as [BodyPlatform, string][]).filter(([, b]) => b?.trim()).map(([p, b]) => [p, `${hook.trim()}\n\n${b.trim()}`.trim()]))
}

/** The default text: Facebook's version, else the first one written. */
export const defaultText = (texts: PlatformTexts | Partial<Record<string, string>>) => texts.facebook ?? texts.instagram ?? texts.linkedin ?? ""

/** The platform versions with a runner-up's first line (and its own bodies, when it was written with different ones). */
export function swapTexts<K extends string>(texts: Partial<Record<K, string>>, opt: Pick<CreativeOption, "hook" | "texts">, oldHook: string | null | undefined): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {}
  for (const [k, t] of Object.entries(texts) as [K, string][]) {
    const body = (opt.texts as Partial<Record<string, string>> | null | undefined)?.[k]
    out[k] = opt.hook && body ? `${opt.hook.trim()}\n\n${body.trim()}` : opt.hook ? withHook(t, opt.hook, oldHook) : t
  }
  return out
}
