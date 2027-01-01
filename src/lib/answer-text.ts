// AI answers come back as markdown with links, citation brackets and footnote markers
// ("[Kinaxis](https://…)", "[1]", "[^2]", "【3†source】"). Owners read the words, so every place
// that shows an answer or a quote from one runs it through plainAnswer() first. Client-safe.

/** The answer as plain text: links become their words, citation and footnote markers go. Keeps line breaks. */
export function plainAnswer(raw: string | null | undefined): string {
  if (!raw) return ""
  let t = raw.replace(/\r\n?/g, "\n")
  t = t
    // Citation/footnote markers: [1], [1, 2], [^3], 【4†source】, ^5 after a word.
    .replace(/【[^】]*】/g, "")
    .replace(/\[\^?\d+(?:\s*[,–-]\s*\^?\d+)*\]/g, "")
    .replace(/(?<=\w|[.)])\^\d+/g, "")
    // Images: drop them.
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    // [words](url) and [words][ref] → words
    .replace(/\[([^\]\n]+)\]\((?:[^()\s]|\([^()\s]*\))*(?:\s+"[^"]*")?\)/g, "$1")
    .replace(/\[([^\]\n]+)\]\[[^\]\n]*\]/g, "$1")
    // Reference definitions "[1]: https://…" on their own line.
    .replace(/^[ \t]*\[[^\]\n]+\]:\s*\S+.*$/gm, "")
    // A link cut in half by a length limit: "[Kinaxis](https://ex" or a lone "[Kinaxis".
    .replace(/\[([^\]\n]*)\]\([^)\n]*$/g, "$1")
    .replace(/\[(?=[^\]\n]*$)/gm, "")
    // Bare URLs in brackets "(https://…)" and source tags OpenAI adds.
    .replace(/\(\s*https?:\/\/[^\s)]+\s*\)/g, "")
    .replace(/\?utm_source=[\w.-]+/g, "")
    // Markdown decoration.
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]{0,3}>[ \t]?/gm, "")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^\w*])\*(?!\s)([^*\n]+?)\*(?!\w)/g, "$1$2")
    // _italics_ (never snake_case, or an underscore inside a web address).
    .replace(/(^|[\s(“"'])_(?![\s_])([^_\n]+?)_(?=$|[\s.,;:!?)”"'])/gm, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/^[ \t]*[-*+][ \t]+/gm, "• ")
    // Tables: drop the |---| rule, a row reads "cell · cell".
    .replace(/^[ \t]*\|?[ \t]*:?-{3,}[-:| \t]*$/gm, "")
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_m, row: string) => row.split("|").map((c) => c.trim()).filter(Boolean).join(" · "))
  return t
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .trim()
}

/** One line: plainAnswer() with every break folded into a space (cards, chips, quotes). */
export function plainLine(raw: string | null | undefined): string {
  return plainAnswer(raw).replace(/\s*\n+\s*/g, " ").replace(/^•\s*/, "").replace(/\s•\s/g, " ").trim()
}

const SENTENCE_END = /[.!?…]["”’)\]]*(?=\s|$)/g
const LIST_ITEM = /^(?:•|\d+[.)])\s+/

/** An answer that hit the AI's length limit stops mid-sentence, often inside a link ("…see [C").
 *  plainAnswer() with that unfinished tail removed: the text ends at the last full sentence or
 *  full line. A finished answer comes back unchanged. */
export function wholeAnswer(raw: string | null | undefined): string {
  const text = plainAnswer(raw)
  if (!text) return ""
  const rawLast = (raw ?? "").replace(/\s+$/, "").split("\n").pop() ?? ""
  // Cut inside markdown: an open "[", "](", or an odd number of ** / ` on the last line.
  const cutInside = /\[[^\]]*$/.test(rawLast) || /\]\([^)]*$/.test(rawLast) || (rawLast.match(/\*\*/g)?.length ?? 0) % 2 === 1 || (rawLast.match(/`/g)?.length ?? 0) % 2 === 1
  const lines = text.split("\n")
  const last = lines[lines.length - 1]
  const finished = /[.!?…:;)"”’\]]$/.test(last) || LIST_ITEM.test(last) || last.includes(" · ")
  if (!cutInside && finished) return text
  // Keep the full sentences of the last line; with none, drop the line.
  let end = -1
  for (const m of last.matchAll(SENTENCE_END)) if (m.index + m[0].length < last.length) end = m.index + m[0].length
  const kept = end > 0 ? last.slice(0, end) : ""
  if (kept.replace(LIST_ITEM, "").replace(/^\d+[.)]$/, "").trim()) lines[lines.length - 1] = kept
  else lines.pop()
  const out = lines.join("\n").replace(/\s+$/, "")
  return out || text
}

/** The opening of an answer, at most `max` characters, ending on a full sentence or a full line
 *  (never mid-word or mid-bracket). Give it text that is already plain (wholeAnswer()). */
export function answerExcerpt(text: string, max = 520): string {
  if (text.length <= max) return text
  const head = text.slice(0, max + 1)
  let end = head.lastIndexOf("\n")
  for (const m of head.matchAll(SENTENCE_END)) if (m.index + m[0].length <= max) end = Math.max(end, m.index + m[0].length)
  if (end >= max * 0.4) return head.slice(0, end).replace(/\s+$/, "")
  // One very long sentence: stop at a word, and say there is more.
  const word = head.slice(0, max).replace(/\s+\S*$/, "")
  return `${word.replace(/[,;:(\[“"]+$/, "")}…`
}
