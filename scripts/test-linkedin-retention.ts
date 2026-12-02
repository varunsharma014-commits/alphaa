// LinkedIn storage limits (member profile 8 weeks unless refreshed, post numbers 6 months). Pure.
//   npx tsx scripts/test-linkedin-retention.ts
import assert from "node:assert/strict"
import { blankProfile, LI_BLANK_NAME, profileAction, stripOldLinkedInStats } from "@/lib/social/linkedin-retention"
import type { PostResult } from "@/lib/social/types"

const NOW = Date.parse("2026-12-02T04:00:00Z")
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString()
const person = (o: Partial<{ profileAt: string | null; connectedAt: string; name: string; avatar: string | null }> = {}) => ({ platform: "linkedin" as const, name: "Sam Lee", avatar: "https://media.licdn.com/x.jpg" as string | null, extra: { kind: "person" }, connectedAt: daysAgo(1), ...o })

// --- member profile ---
assert.deepEqual(profileAction(person({ profileAt: daysAgo(10) }), NOW), { action: "keep" })
assert.deepEqual(profileAction(person({ profileAt: daysAgo(48) }), NOW), { action: "keep" })
assert.deepEqual(profileAction(person({ profileAt: daysAgo(50) }), NOW), { action: "refresh", blankIfNotRefreshed: false }, "a week early: try to refresh, keep it if that fails")
assert.deepEqual(profileAction(person({ profileAt: daysAgo(56) }), NOW), { action: "refresh", blankIfNotRefreshed: true }, "8 weeks: refreshed or gone")
// a reconnect keeps connectedAt but moves profileAt
assert.deepEqual(profileAction(person({ connectedAt: daysAgo(300), profileAt: daysAgo(3) }), NOW), { action: "keep" })
// rows from before profileAt existed fall back to the connect date; no date at all = too old
assert.deepEqual(profileAction(person({ connectedAt: daysAgo(90) }), NOW), { action: "refresh", blankIfNotRefreshed: true })
assert.deepEqual(profileAction(person({ connectedAt: "" }), NOW), { action: "refresh", blankIfNotRefreshed: true })
// a company Page is not a member; other platforms are not LinkedIn
assert.deepEqual(profileAction({ ...person({ connectedAt: daysAgo(400) }), extra: { kind: "organization" } }, NOW), { action: "keep" })
assert.deepEqual(profileAction({ ...person({ connectedAt: daysAgo(400) }), platform: "facebook" }, NOW), { action: "keep" })
// already blank: nothing of the member's is stored, so nothing to do (no daily calls for ever)
assert.deepEqual(profileAction(person({ name: LI_BLANK_NAME, avatar: null, connectedAt: daysAgo(400) }), NOW), { action: "keep" })

{
  const row = { ...person(), tokenEnc: "enc-token", externalId: "urn:li:person:abc", status: "active" as const }
  const b = blankProfile(row)
  assert.equal(b.name, LI_BLANK_NAME)
  assert.equal(b.avatar, null)
  assert.equal(b.tokenEnc, "enc-token", "the token stays")
  assert.equal(b.externalId, "urn:li:person:abc", "the id needed to post stays")
  assert.equal(b.status, "active")
}

// --- post numbers ---
{
  const stats = (d: number) => ({ impressions: 900, likes: 12, comments: 3, at: daysAgo(d) })
  const li = (d: number): PostResult => ({ accountId: "a1", platform: "linkedin", ok: true, url: "https://www.linkedin.com/feed/update/urn:li:share:1", externalId: "urn:li:share:1", stats: stats(d) })
  const ig = (d: number): PostResult => ({ accountId: "a2", platform: "instagram", ok: true, externalId: "178", stats: stats(d) })
  const post = { text: "My own words", imageId: "img1", results: [li(200), ig(200)] }

  const out = stripOldLinkedInStats(post, NOW)
  assert.ok(out)
  assert.equal(out.text, "My own words", "the owner's text is never touched")
  assert.equal(out.imageId, "img1")
  assert.equal(out.results[0].stats, undefined, "LinkedIn numbers older than 6 months are gone")
  assert.equal(out.results[0].url, "https://www.linkedin.com/feed/update/urn:li:share:1", "the link to their own post stays")
  assert.equal(out.results[0].externalId, "urn:li:share:1")
  assert.deepEqual(out.results[1], ig(200), "another platform's numbers are not LinkedIn's")
  assert.deepEqual(post.results[0].stats, stats(200), "the input is not changed")

  assert.equal(stripOldLinkedInStats({ results: [li(181), ig(400)] }, NOW), null, "inside 6 months = no write")
  assert.ok(stripOldLinkedInStats({ results: [li(182)] }, NOW), "at the limit = removed")
  assert.equal(stripOldLinkedInStats({ results: [{ accountId: "a1", platform: "linkedin", ok: true } as PostResult] }, NOW), null, "nothing stored = no write")
  assert.equal(stripOldLinkedInStats({ results: null }, NOW), null)
  assert.equal(stripOldLinkedInStats(out, NOW), null, "a second pass finds nothing")
  // a number with no readable date can't be shown to be inside the limit
  assert.ok(stripOldLinkedInStats({ results: [{ ...li(1), stats: { likes: 1, comments: 0, at: "" } }] }, NOW))
}

console.log("linkedin retention: all checks passed")
