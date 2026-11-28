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
