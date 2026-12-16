// Is the Google Business Profile complete and active? Pure on what the Business Profile API
// returns (lib/gmb.ts reads it). Missing items become plain to-dos for the owner. Tests:
// scripts/test-marketing-checks.ts
export type GbpProfile = { description?: string | null; categories?: string[]; hasHours?: boolean; hasSpecialHours?: boolean; services?: string[]; photoCount?: number; hasLogo?: boolean; hasCover?: boolean; qaCount?: number; lastPostDaysAgo?: number | null; websiteUrl?: string | null; phone?: string | null; attributes?: number; openedDuplicate?: boolean }
export type GbpFinding = { code: string; text: string; /** Winnie can write it (description, posts, Q&A answers); false = the owner uploads or confirms it. */ winnieWrites: boolean }

export function checkGbp(p: GbpProfile): GbpFinding[] {
  const o: GbpFinding[] = [], add = (code: string, text: string, winnieWrites = false) => o.push({ code, text, winnieWrites })
  const d = (p.description ?? "").trim()
  if (!d) add("description", "No business description. I can write one: what you do, where, and for whom.", true)
  else if (d.length < 250) add("description_short", "The description is short. Up to 750 characters of plain facts helps people choose you.", true)
  if (!p.categories?.length) add("category", "No main category. It is the biggest factor in which searches show you.")
  else if (p.categories.length < 2) add("category_more", "Only one category. Add the 2 or 3 secondary ones that describe real work you do.")
  if (!p.hasHours) add("hours", "Opening hours are missing.")
  if (!p.hasSpecialHours) add("special_hours", "Holiday hours aren't set. Set them before the next holiday so people don't drive to a closed door.")
  if (!p.services?.length) add("services", "No services listed. Add each one with a one-line description.", true)
  if ((p.photoCount ?? 0) < 10) add("photos", `Only ${p.photoCount ?? 0} photos. 10 or more real ones (your work, your team, your shop) get more taps. Add a few each month.`)
  if (!p.hasLogo) add("logo", "No logo uploaded.")
  if (!p.hasCover) add("cover", "No cover photo.")
  if ((p.qaCount ?? 0) < 3) add("qa", "Few questions answered. I can write the 5 questions people ask most, with answers for you to approve.", true)
  if (p.lastPostDaysAgo == null || p.lastPostDaysAgo > 14) add("posts", "No Google post in the last two weeks. A weekly post shows the profile is alive.", true)
  if (!p.websiteUrl) add("website", "No website link on the profile.")
  if (!p.phone) add("phone", "No phone number on the profile.")
  if (p.openedDuplicate) add("duplicate", "A second listing for the same business seems to exist. Claim it or ask Google to merge it. Two listings split your reviews.")
  return o
}

/** A Google post body: summary only (the API's limit is 1500) with a link that carries tracking. */
export function postBody(summary: string, o: { ctaUrl?: string | null; ctaType?: "BOOK" | "ORDER" | "LEARN_MORE" | "SIGN_UP" | "CALL" }) {
  const body: Record<string, unknown> = { languageCode: "en", summary: summary.slice(0, 1500), topicType: "STANDARD" }
  if (o.ctaType === "CALL") body.callToAction = { actionType: "CALL" }
  else if (o.ctaUrl && o.ctaType) body.callToAction = { actionType: o.ctaType, url: o.ctaUrl }
  return body
}
