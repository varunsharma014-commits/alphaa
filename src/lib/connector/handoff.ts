// Builds the "email it to my web person" message: what the change is, why it
// matters for being recommended by AI, where it goes, and how to check it.
// Shared by the API route and scripts, so a test email is the real email.
import { db } from "@/lib/db"
import { hasPlaceholders } from "@/lib/brackets"
import { generateLlmsTxt } from "@/lib/llms-txt"
import { trustedSchemas } from "@/lib/schema-generator"
import { faqToHtml, mdToHtml, mdFaq } from "@/lib/connector/wordpress"
import { parseMeta } from "@/lib/content"
import { codeBox, esc, shell } from "@/lib/connector/mail"
import { tagSnippet } from "@/lib/connector/script"
import { getAgentSettings } from "@/lib/agent/settings"
import { dnsText } from "@/lib/email-campaigns/domain-rules"

export type HandoffWhat = "schema" | "llms" | "page" | "robots" | "post" | "meta" | "sitemap" | "headers" | "refresh" | "tag" | "dns"
export type HandoffInput = { what: HandoffWhat; title?: string; text?: string; url?: string }
type U = NonNullable<Awaited<ReturnType<typeof db.user.findUnique>>>

const ROBOTS = `# Let AI search assistants read the site
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /`

function why(what: HandoffWhat, biz: string, user: U): string {
  const where = user.city ? ` in ${user.city}` : ""
  switch (what) {
    case "schema": return `When someone asks ChatGPT, Gemini, Claude or Perplexity for a business like ${esc(biz)}${esc(where)}, the AI favours businesses whose facts it can read with confidence. Structured data states ${esc(biz)}’s facts in the format these systems are built to read, so they don’t have to guess — or skip us.`
    case "llms": return "AI assistants increasingly look for a short, plain summary of a business. This file gives them one in our own words instead of leaving them to piece it together from scattered pages."
    case "robots": return "Some AI search crawlers are currently being turned away from the site. If an assistant can’t read our pages, it recommends businesses whose pages it can."
    case "meta": return "The page title and description are the first thing Google and AI assistants read about a page. Saying clearly what we do and where makes it far more likely we’re the business they name."
    case "headers": return "Browsers and security scanners check for these standard headers. They take minutes to add and don’t change how the site looks."
    case "sitemap": return "A sitemap lets search engines and AI crawlers find every page, so new pages get picked up in days rather than weeks."
    case "tag": return `One line that adds ${esc(biz)}’s business details for Google (structured data) to every page, and keeps them up to date from Alphaa without anyone editing the site again.`
    case "dns": return "These records let our customer emails go out from our own domain, signed as ours, so they land in inboxes instead of spam. They don’t change the website or our normal email."
    case "refresh": return "This page has been losing visits from Google (or has links that no longer work). An up-to-date page that answers what people search for today is what Google and AI assistants keep showing."
    case "post":
    case "page": return `AI assistants quote pages that answer customers’ questions directly. This one answers a question customers ask, in a form AI can quote.`
  }
}

export async function buildHandoffEmail(user: U, input: HandoffInput): Promise<{ subject: string; html: string; text: string } | { error: string }> {
  const bizKnown = user.businessName?.trim() || null
  const biz = bizKnown || "our business"
  const site = user.websiteUrl || "our website"
  let what: string, where: string, check: string, code: string
  if (input.what === "dns") {
    // Always the records stored for this brand, never text from the browser.
    const sender = (await getAgentSettings(user.id)).emailOutreach?.sender
    if (!sender) return { error: "Add your sending address first." }
    code = dnsText(sender)
    what = `DNS records for ${esc(sender.domain)} so our emails to customers come from ${esc(sender.from)}.`
    where = `Add them where the domain ${esc(sender.apex)} is managed (the DNS settings at the domain registrar or Cloudflare). Add each record exactly as shown; keep any records already there.`
    check = "Once they are saved, tell us and we tap Check again. It usually takes a few minutes, sometimes a few hours."
  } else if (input.what === "schema") {
    const latest = await db.schemaMarkup.findFirst({ where: { userId: user.id }, orderBy: { generatedAt: "desc" } })
    const blocks = trustedSchemas(latest?.schemas).map((x) => x.jsonLd)
    if (!blocks.length) return { error: "I haven’t written your structured facts yet." }
    code = blocks.map((b) => `<script type="application/ld+json">\n${JSON.stringify(b, null, 2)}\n</script>`).join("\n\n")
    what = "Structured data (JSON-LD) that tells Google, ChatGPT, Claude and Perplexity our business facts — name, services, area, phone and hours."
    where = "Paste it once into the &lt;head&gt; of every page (the site-wide header). It doesn’t change how the site looks."
    check = "Run the homepage through https://validator.schema.org — it should show the blocks with no errors."
  } else if (input.what === "tag") {
    code = tagSnippet(user.id)
    what = "The Alphaa script: one line that adds our business details (structured data) to every page and runs the lead tracking we set up. It doesn’t change how the site looks."
    where = "Paste it once into the &lt;head&gt; of every page (the site-wide header, before &lt;/head&gt;). Squarespace: Settings, Developer tools, Code injection, Header. Framer: Site settings, General, Custom code, End of &lt;head&gt;. Next.js: in the root layout’s &lt;head&gt;, or with next/script. Google Tag Manager: a Custom HTML tag on All Pages, then Publish."
    check = "Open any page and view the source (or the browser’s Elements panel): the script line should be in the head. Alphaa shows it as connected once a page loads with it."
  } else if (input.what === "llms") {
    code = generateLlmsTxt(user)
    what = "An llms.txt file: a short plain-text summary of the business that AI assistants can read."
    where = `Save it as a plain-text file at the site root so it loads at ${esc(site.replace(/\/$/, ""))}/llms.txt (Content-Type: text/plain).`
    check = "Open /llms.txt in a browser — you should see this text."
  } else if (input.what === "robots") {
    code = ROBOTS
    what = "robots.txt rules that allow the AI search crawlers from OpenAI, Anthropic and Perplexity. Right now they may be blocked."
    where = "Add these groups to /robots.txt. If a firewall or CDN (e.g. Cloudflare bot protection) blocks bots, allow these user agents there too — that is the more common blocker."
    check = "Open /robots.txt and confirm the groups are there and no rule disallows these bots."
  } else if (input.what === "meta") {
    const { title, description } = parseMeta(input.text ?? "")
    if (!title && !description) return { error: "There’s no title or description to send." }
    code = `<title>${title}</title>\n<meta name="description" content="${description.replace(/"/g, "&quot;")}">`
    what = "A clearer page title and meta description — what Google and AI assistants read first about the page."
    where = `For ${esc(input.url ?? site)}: if the site uses an SEO plugin (Yoast, Rank Math, etc.), paste them into its title and description fields for that page. Otherwise replace the page’s &lt;title&gt; and meta description with these.`
    check = "View the page source (or share the link in a chat app) and confirm the new title and description show."
  } else if (input.what === "headers") {
    code = `Strict-Transport-Security: max-age=31536000
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin`
    what = "Standard HTTP security headers. They tell browsers to always use HTTPS and block a few common attacks; security scanners look for them."
    where = "Add them as response headers for the whole site — in the host’s settings, the CDN (e.g. Cloudflare → Rules → Transform Rules), or the server config. Only add Strict-Transport-Security if every page works over HTTPS."
    check = "Run the homepage through https://securityheaders.com — these four should show green."
  } else if (input.what === "sitemap") {
    code = `Sitemap: ${site.replace(/\/$/, "")}/sitemap.xml`
    what = "An XML sitemap listing every page, so search engines and AI crawlers find all of them."
    where = "Most site builders and SEO plugins can generate one (WordPress has one built in at /wp-sitemap.xml). Then add the line below to /robots.txt, pointing at the real sitemap address, and submit it in Google Search Console and Bing Webmaster Tools."
    check = "Open the sitemap address in a browser — it should list your pages."
  } else if (input.what === "refresh") {
    // Body HTML of an existing page, refreshed (lib/seo/refresh.ts). Same address, same slug.
    const html = input.text ?? ""
    if (!html.trim() || !input.url) return { error: "There’s no update to send." }
    code = html
    what = `An updated version of an existing page${input.title ? ` (“${esc(input.title)}”)` : ""}.`
    where = `Replace the body of ${esc(input.url)} with this, keeping the same address (URL/slug)${input.title ? ` and setting the title to “${esc(input.title)}”` : ""}. Leave the menu, header and footer as they are.`
    check = "Load the page and compare: same address, the new text and links in place, nothing else on the page changed."
  } else if (input.what === "post") {
    const text = input.text ?? ""
    if (hasPlaceholders(text)) return { error: "Fill in the [bracketed] details first — tap the draft to edit it." }
    const faq = mdFaq(text)
    code = `${mdToHtml(text)}${faq.length ? `\n\n<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }, null, 2)}\n</script>` : ""}`
    what = "A blog post we approved. Headings are questions and each section opens with the direct answer — that’s what AI assistants quote."
    where = "Publish it as a new blog post with this title, keeping the headings as H2/H3. The script tag (if any) goes on the same page."
    check = "Load the post and run it through https://validator.schema.org."
  } else {
    const text = input.text ?? ""
    if (hasPlaceholders(text)) return { error: "Fill in the [bracketed] details first — tap the draft to edit it." }
    if (!/^Q:/im.test(text)) {
      const faq = mdFaq(text)
      code = `${mdToHtml(text)}${faq.length ? `\n\n<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }, null, 2)}\n</script>` : ""}`
      what = "A new page we approved, written so AI assistants can quote it."
      where = "Publish it as a new page with this title, keeping the headings. The script tag (if any) goes on the same page."
      check = "Load the page and run it through https://validator.schema.org."
    } else {
    const { html, faq } = faqToHtml(text)
    if (!faq.length) return { error: "That draft is empty." }
    const jsonld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }
    code = `${html}\n\n<script type="application/ld+json">\n${JSON.stringify(jsonld, null, 2)}\n</script>`
    what = "A short FAQ page we approved. Each question is a heading; the first sentence of each answer answers it directly — that’s what AI assistants quote."
    where = "Publish it as a new page (or a section on the relevant service page). Keep the questions as H2 headings. The script tag goes on the same page."
    check = "Load the page and run it through https://validator.schema.org — it should show an FAQPage."
    }
  }

  // [Owner name / We] asked us ...  With no owner name, "We asked us" would be
  // nonsense, so the sentence is rephrased instead.
  const ownerName = user.fullName?.trim() || null
  const forWhat = bizKnown || "our website"
  const opener = ownerName
    ? `${ownerName} asked us to send you a quick website update for ${forWhat}.`
    : `Here is a quick website update for ${forWhat}.`
  const replyTo = ownerName || "the owner"
  const reason = why(input.what, biz, user)
  const inner = `<p style="margin:0 0 16px">Hi,</p>
<p style="margin:0 0 16px">${esc(opener)} It is ready to paste and should only take a few minutes.</p>
<p style="margin:0 0 4px"><b>What it is</b></p><p style="margin:0 0 16px">${what}</p>
<p style="margin:0 0 4px"><b>Why it matters</b></p><p style="margin:0 0 16px">${reason}</p>
<p style="margin:0 0 4px"><b>Where it goes</b></p><p style="margin:0 0 4px">${where}</p>
${codeBox(code)}
<p style="margin:0 0 16px"><b>To check it:</b> ${check}</p>
<p style="margin:0">If you have any questions, just reply to this email. Your reply goes straight to ${esc(replyTo)}.</p>
<p style="margin:16px 0 0;color:#6e6e73">Thank you,<br>Alphaa (on behalf of ${esc(biz)})</p>`
  const plain = (h: string) => h.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  const text = `Hi,\n\n${opener} It is ready to paste and should only take a few minutes.\n\nWHAT IT IS\n${plain(what)}\n\nWHY IT MATTERS\n${plain(reason)}\n\nWHERE IT GOES\n${plain(where)}\n\n${code}\n\nTO CHECK IT\n${plain(check)}\n\nIf you have any questions, just reply to this email. Your reply goes straight to ${replyTo}.\n\nThank you,\nAlphaa (on behalf of ${biz})`
  // One subject for every update type (owner's 2026-10 copy).
  const subject = `${bizKnown || "Our business"}: Website update request.`
  return {
    subject,
    html: shell(inner, `Sent by Alphaa on behalf of ${esc(biz)}. Alphaa is the AI agent ${esc(biz)} uses to get recommended by AI assistants like ChatGPT.`),
    text,
  }
}
