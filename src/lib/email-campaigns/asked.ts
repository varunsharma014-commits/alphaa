// Brands whose last write found nothing real to build an email on (./facts-rules.ts NeedsOwnerNote):
// Email & Flows shows the one question until an email is written. This process only; after a
// restart the facts are simply read again on the next load. No imports on purpose (API routes use it).
const needsNote = new Set<string>()
export const noteNeeded = (userId: string) => { needsNote.add(userId) }
export const isNoteNeeded = (userId: string) => needsNote.has(userId)
/** An email was written for this brand: the question is answered. */
export const emailWritten = (userId: string) => { needsNote.delete(userId) }
