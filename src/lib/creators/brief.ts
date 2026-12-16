// Creator / influencer brief writer and a disclosure checker. Built only from facts the owner gave;
// anything missing becomes a to-do, never an invented number or claim. Winnie sends nothing: the
// owner sends the brief and signs the agreement (HUMAN). Disclosure rules follow the US FTC
// Endorsement Guides and the platforms' paid-partnership tools; check local rules too.
// Tests: scripts/test-social-gaps.ts
export type CreatorFacts = { business: string; owner?: string | null; what?: string | null; website?: string | null; city?: string | null }
export type BriefInput = {
  creator: string
  platform: "instagram" | "tiktok" | "youtube" | "facebook" | "linkedin" | "x"
  deal: "paid" | "free_product" | "affiliate" | "ambassador"
  /** The one message, in the owner's words. */
  message: string
  mustSay?: string[]
  mustNotSay?: string[]
  deliverables?: string
  postBy?: string | null
  /** Link or code the creator uses. */
  link?: string | null
  code?: string | null
  usageRights?: string | null
}
export type CreatorBrief = { title: string; body: string; todo: string[] }

const DEAL: Record<BriefInput["deal"], string> = { paid: "paid by us", free_product: "given free product by us", affiliate: "paid a commission on sales through their link or code", ambassador: "an ongoing partner of ours" }
const TOOL: Record<BriefInput["platform"], string> = {
  instagram: "turn on the Paid partnership label (and say #ad in the caption)",
  tiktok: "turn on the Content disclosure toggle (branded content) and put #ad in the caption",
  youtube: "tick the 'includes paid promotion' box, say it out loud in the first 30 seconds and put 'Ad' or 'Sponsored' at the top of the description",
  facebook: "use the Paid partnership label and put #ad at the start of the post",
  linkedin: "put #ad at the start of the post and say the partnership in the first line",
  x: "put #ad at the start of the post",
}

export function creatorBrief(f: CreatorFacts, i: BriefInput): CreatorBrief {
  const todo: string[] = []
  if (!i.message.trim()) todo.push("the one message you want the creator to get across")
  if (!f.what?.trim()) todo.push("what your business does, in one sentence")
  if (!i.deliverables?.trim()) todo.push("exactly what they deliver (for example one video and one story)")
  if (!i.postBy) todo.push("the date it must go live")
  if (!i.link && !i.code) todo.push("the link or code they share")
  if (!i.usageRights?.trim()) todo.push("whether you may reuse their post, where and for how long")
  todo.push("agree the fee and terms in a signed agreement before they start", "send it yourself and read their draft before it goes live")
  const L = (s: string[]) => s.length ? s.map((x) => `- ${x}`).join("\n") : "- (none)"
  const body = [
    `Brief for ${i.creator}: ${f.business}`, ``,
    `ABOUT US`, `${f.business}${f.city ? `, ${f.city}` : ""}. ${f.what?.trim() || "[what we do, one sentence]"}`, ``,
    `THE ONE MESSAGE`, i.message.trim() || "[the one message]", ``,
    `MUST SAY`, L([...(i.mustSay ?? []), ...(i.code ? [`Your code: ${i.code}`] : []), ...(i.link ? [`Link: ${i.link}`] : [])]), ``,
    `MUST NOT SAY`, L([...(i.mustNotSay ?? []), "Anything that isn't true or that you haven't tried yourself", "Guaranteed results, or health, money or 'best in town' claims", "Prices or offers we haven't given you"]), ``,
    `DELIVERABLES`, i.deliverables?.trim() || "[what you deliver]", `Post by: ${i.postBy ?? "[date]"}`, ``,
    `DISCLOSURE (required, by law and by the platform)`,
    `You are ${DEAL[i.deal]}. Everyone who sees the post must be able to tell. On ${i.platform}: ${TOOL[i.platform]}.`,
    `- Put the disclosure where people see it without tapping "more": the start of the caption, not buried in hashtags.`,
    `- Use plain words: #ad, "Ad", or "Paid partnership with ${f.business}". Not #sp, #collab, #partner, #thanks or "ambassador" alone.`,
    `- In a video, say it out loud and show it on screen at the start.`,
    `- Only say what you really think. If you haven't used it, don't say you have.`, ``,
    `USAGE RIGHTS`, i.usageRights?.trim() || "[where we may reuse your post, and for how long]", ``,
    `Before it goes live, send us the draft. We will check the disclosure and the facts, and tell you what to change within 2 working days.`, ``,
    `${f.owner ?? "[owner]"}${f.website ? `, ${f.website}` : ""}`,
  ].join("\n")
  return { title: `Creator brief: ${i.creator}`, body, todo }
}

export type DisclosureIssue = { level: "fix" | "tip"; code: string; text: string }
const CLEAR = /(^|[\s(\[])(#ad|#advertisement|#sponsored|#paidpartnership|ad:|sponsored|advertisement|paid partnership|paid promotion)\b/i
const VAGUE = /#(sp|spon|collab|partner|partnership|ambassador|brandambassador|thanks|gifted|gift|ad[a-z]+|sponsor)\b/i
const GIFT_ONLY = /\b(gifted|thanks to|thank you to|c\/o|pr package)\b/i
const BAD_CLAIM = /\b(guaranteed|cures?|miracle|risk[- ]?free|#1|best in (town|the city)|lose \d+ ?(lbs|kg|pounds))\b/i

/** Check a creator's draft caption (and spoken lines for video) against the brief's disclosure rules. */
export function disclosureProblems(caption: string, opts: { video?: boolean; spoken?: string | null; onScreen?: string | null; business?: string; toolOn?: boolean } = {}): DisclosureIssue[] {
  const out: DisclosureIssue[] = []
  const add = (level: DisclosureIssue["level"], code: string, text: string) => out.push({ level, code, text })
  const t = caption.trim()
  if (!t) { add("fix", "empty", "There is no caption to check."); return out }
  const clear = CLEAR.test(t)
  if (!clear) add("fix", "no_disclosure", VAGUE.test(t) || GIFT_ONLY.test(t) ? "The disclosure is unclear. Use #ad, \"Ad\" or \"Paid partnership\", not #sp, #collab, #gifted or \"thanks to\"." : "There is no disclosure. Add #ad or \"Paid partnership\" at the start.")
  else {
    const at = t.search(CLEAR)
    const fold = t.slice(0, 125).length
    if (at > fold || (t.split(/\s+/).length > 20 && at > t.length * 0.6)) add("fix", "buried", "The disclosure is buried at the end. Put it in the first line, before \"more\".")
    const tags = t.match(/#[\p{L}\p{N}_]+/gu) ?? []
    if (tags.length >= 5 && at > t.lastIndexOf("\n") && tags.findIndex((x) => /^#ad$/i.test(x)) > 2) add("tip", "lost_in_tags", "#ad is lost in a pile of hashtags. Put it first.")
  }
  if (opts.toolOn === false) add("fix", "no_label", "The platform's paid-partnership label is off. Turn it on.")
  if (opts.video) {
    if (!(opts.spoken && /\b(ad|sponsored|paid partnership|partnered with|paid by|sent (me )?(this )?free)\b/i.test(opts.spoken))) add("fix", "not_spoken", "In a video, say the disclosure out loud near the start.")
    if (!(opts.onScreen && /\b(ad|sponsored|paid partnership)\b/i.test(opts.onScreen))) add("tip", "not_on_screen", "Also show \"Ad\" or \"Paid partnership\" on screen at the start.")
  }
  if (BAD_CLAIM.test(t) || (opts.spoken && BAD_CLAIM.test(opts.spoken))) add("fix", "claim", "A guarantee or an 'only/best' claim we can't back up. Ask for it to come out.")
  if (opts.business && !t.toLowerCase().includes(opts.business.toLowerCase().split(/\s+/)[0])) add("tip", "no_name", `The post doesn't name ${opts.business}.`)
  return out
}
