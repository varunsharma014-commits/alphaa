import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "local-seo-for-ai-search",
  title: "Local SEO for AI Search: The Complete 2026 Guide",
  description:
    "Local SEO for AI search: how ChatGPT, Gemini, Claude and Perplexity pick local businesses, and a step-by-step 90-day plan to get your business named.",
  subtitle:
    "Local SEO for AI search means making your Google listing, other map listings, reviews, website and schema state the same clear facts, so ChatGPT, Gemini, Claude and Perplexity can find, trust and name your business.",
  date: "2026-12-04",
  updated: "2026-12-04",
  readMins: 27,
  tag: "Guide",
  kind: "guide",
  keyphrase: "local seo for ai search",
  takeaways: [
    "Google says local results mainly depend on relevance, distance and prominence, and AI answers built on search inherit those factors.",
    "ChatGPT rewrites near me questions into searches for your city, so your pages and listings must name the places you serve.",
    "Your Google listing, Bing Places, Apple Business Connect and website should state identical names, addresses, phones and hours.",
    "Detailed reviews give assistants specific things to say about you, beyond a star rating.",
    "Measure by asking the four AIs your customers' questions weekly and recording whether they name you.",
  ],
  sources: [
    {
      title: "Tips to improve your local ranking on Google",
      publisher: "Google Business Profile Help",
      url: "https://support.google.com/business/answer/7091?hl=en",
    },
    {
      title: "Guidelines for representing your business on Google",
      publisher: "Google Business Profile Help",
      url: "https://support.google.com/business/answer/3038177?hl=en",
    },
    {
      title: "Local Business (LocalBusiness) Structured Data",
      publisher: "Google Search Central",
      url: "https://developers.google.com/search/docs/appearance/structured-data/local-business",
    },
    {
      title: "Google's Guide to Optimizing for Generative AI Features on Google Search",
      publisher: "Google Search Central",
      url: "https://developers.google.com/search/docs/appearance/ai-features",
    },
    {
      title: "Searching the web with ChatGPT",
      publisher: "OpenAI Help Center",
      url: "https://help.openai.com/en/articles/9237897-chatgpt-search",
    },
  ],
}

const ext = { target: "_blank", rel: "noopener" } as const

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <strong>Short answer:</strong> Local SEO for AI search is the work of making your Google listing, your other map listings, your reviews, your website and your schema all state the same clear facts about your business, so ChatGPT, Gemini, Claude and Perplexity can find you, trust what they read and name you when someone nearby asks for what you do.
      </p>
      <p>
        Classic local SEO was about one result page: the map pack. AI search adds a second layer on top. When a customer asks an assistant for a plumber, a dentist or a bakery near them, the assistant runs its own searches, reads listings, reviews and websites, and writes a short answer that names two or three businesses. This guide covers how that works, which signals carry over from classic local SEO, what is new, and a step by step 90-day plan you can follow yourself or hand to someone else.
      </p>
      <h2>What is local SEO for AI search?</h2>
      <p>
        Local SEO for AI search is local SEO aimed at the answers AI assistants write, not only at the Google map pack. The core jobs are the same: a complete Google listing, consistent business details, real reviews and clear pages. What changes is the reader. The first reader of your business information is now often software that summarises it for a person.
      </p>
      <p>
        That reader works differently from a person scrolling a results page. A person scans ten blue links and three map pins and decides. An assistant reads many sources in the background, decides which businesses it can describe with confidence, and shows only those. If your hours differ between your website and your Google listing, or your services are vague, a person might still call you. An assistant is more likely to pick a business whose facts line up everywhere it looks.
      </p>
      <p>
        So local SEO for AI search has three goals:
      </p>
      <ol>
        <li><strong>Be findable.</strong> Your business shows up in the search results and listings the assistants read.</li>
        <li><strong>Be unambiguous.</strong> Every source says the same name, address, phone number, hours, services and service area.</li>
        <li><strong>Be quotable.</strong> Your pages answer the questions customers ask in plain sentences an assistant can lift into an answer.</li>
      </ol>
      <p>
        If you want the wider picture first, our <Link href="/blog/get-recommended-by-ai-local-service-business">guide to answer engine optimization for local businesses</Link> explains how AI answers are built. This guide stays on the local side: maps, listings, reviews, city and service pages, and the measurement that tells you it is working.
      </p>
      <h2>Why does local SEO for AI search matter in 2026?</h2>
      <p>
        It matters because more of the search journey now ends before anyone reaches a website. Roughly two-thirds of Google searches now end without a single click to a website (SparkToro/Similarweb, 2026). For a local business, that means the listing, the AI Overview or the assistant&apos;s answer is often the whole first impression.
      </p>
      <p>
        At the same time, people are asking assistants directly. ChatGPT serves 800M+ weekly active users, handling billions of queries every day (OpenAI, 2025). 65% of consumers now use AI tools to research products before buying (Clutch, 2026). And inside Google itself, AI Overviews now appear in up to ~48% of commercial-intent searches (BrightEdge, 2026). Commercial intent is where most local service searches sit: someone who types emergency electrician is ready to hire.
      </p>
      <p>
        The traffic that does come through from assistants tends to be valuable. Traffic to retail sites from AI assistants grew over 1,200% in under a year, and those visitors convert better than traditional search traffic (Adobe Analytics, 2025–26). That figure is for retail sites, not local services, so treat it as a direction rather than a promise for your trade. The direction is clear, though: people arrive from an AI answer further along in their decision.
      </p>
      <p>
        None of this replaces classic local SEO. Google says its AI features are rooted in its core Search ranking and quality systems, and its own guide calls optimizing for generative AI search still SEO (<a href="https://developers.google.com/search/docs/appearance/ai-features" {...ext}>Google Search Central</a>). The work you have done on your listing and your site still counts. Local SEO for AI search builds on it.
      </p>
      <h2>How is local SEO for AI search different from classic local SEO?</h2>
      <p>
        The difference is in who reads your information and what they show. Classic local SEO aims to rank a listing in a list. Local SEO for AI search aims to be one of the few businesses an assistant names in a written answer, with a reason attached.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Area</th><th>Classic local SEO</th><th>Local SEO for AI search</th></tr>
          </thead>
          <tbody>
            <tr><td>Where you appear</td><td>Map pack, local finder, Google Maps</td><td>Written answers in ChatGPT, Gemini, Claude, Perplexity and Google AI Overviews</td></tr>
            <tr><td>How many get shown</td><td>Usually three map results, then a longer list</td><td>Often two to five businesses, sometimes one</td></tr>
            <tr><td>What gets read</td><td>Mostly your Google listing</td><td>Your listings, website, reviews, directories and other pages the assistant finds</td></tr>
            <tr><td>What wins</td><td>Relevance, distance, prominence</td><td>The same three, plus clear facts that agree across sources</td></tr>
            <tr><td>Reviews</td><td>Count and rating</td><td>Count, rating and what reviewers actually say</td></tr>
            <tr><td>Website role</td><td>Supports the listing</td><td>A main source the assistant quotes from</td></tr>
            <tr><td>Main measurement</td><td>Map pack position, calls, direction requests</td><td>How often assistants name you for your key questions, plus AI referral traffic</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Two things in that table deserve attention. First, the shortlist is shorter. Being fourth in the map pack still gets you seen if someone scrolls. Being fourth in an assistant&apos;s mind often means you are not in the answer at all. Second, the website matters more. In the map pack your website is a supporting signal. In an AI answer your website is often the page the assistant reads to describe you, so what it says, and how plainly it says it, shapes the answer directly.
      </p>
      <h2>How do ChatGPT, Gemini, Claude and Perplexity find local businesses?</h2>
      <p>
        They find local businesses by running web searches in the background, reading the pages and listings that come back, and summarising what they find. The details differ by assistant, and they change often, so it pays to read each company&apos;s own documentation rather than guesses on forums.
      </p>
      <p>
        OpenAI documents the most detail for ChatGPT. Its help page explains that ChatGPT search rewrites your question into one or more targeted queries and may send them to search providers it partners with. It also explains that ChatGPT uses your general location from your IP address: its own example turns a question about good restaurants near me, asked from the San Francisco area, into a search for top restaurants in San Francisco (<a href="https://help.openai.com/en/articles/9237897-chatgpt-search" {...ext}>OpenAI Help Center</a>). The same page says ChatGPT may share location with trusted third-party providers to give more local information, such as nearby business listings.
      </p>
      <p>
        That one help page tells you a lot about local SEO for AI search:
      </p>
      <ul>
        <li><strong>The assistant rewrites near me into a city.</strong> Your pages and listings need to say which city and areas you serve in plain words, because that is the query the assistant actually runs. Our post on <Link href="/blog/ai-near-me-searches">AI near me searches</Link> covers this in depth.</li>
        <li><strong>It searches more than once.</strong> A broad first search can be followed by narrower ones. Pages that answer specific questions (a service in a named city, a price range, emergency hours) give those narrower searches something to find.</li>
        <li><strong>It relies on other search providers and business listings.</strong> OpenAI&apos;s page links to Microsoft&apos;s privacy statement among its search providers, which is one reason <Link href="/blog/does-chatgpt-use-bing">Bing matters for ChatGPT</Link>.</li>
      </ul>
      <p>
        Google&apos;s AI Overviews and AI Mode are built on Google Search itself. Google says these features rely on AI techniques to highlight content from its Search index, and that SEO best practices continue to apply (<a href="https://developers.google.com/search/docs/appearance/ai-features" {...ext}>Google Search Central</a>). For a local business, that points straight back to your Google listing and your website. Our guide to <Link href="/blog/google-ai-overviews-local-business">Google AI Overviews for local businesses</Link> goes further.
      </p>
      <p>
        Claude and Perplexity also search the web when a question needs current information, and both show the sources they used. Perplexity in particular shows numbered sources under its answers, which makes it the easiest assistant to audit: you can see exactly which pages it read. For a side by side view of the four, see <Link href="/blog/chatgpt-vs-gemini-vs-perplexity-local-search">ChatGPT vs Gemini vs Perplexity for local search</Link>.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Assistant</th><th>Where it gets local facts</th><th>What to check first</th></tr>
          </thead>
          <tbody>
            <tr><td>ChatGPT</td><td>Web search through partner search providers, plus business listing data for nearby places</td><td>Your Bing Places listing, your website&apos;s city and service wording, directory consistency</td></tr>
            <tr><td>Gemini and Google AI Overviews</td><td>Google Search index and Google&apos;s own business data</td><td>Your Google listing, your website, your reviews on Google</td></tr>
            <tr><td>Claude</td><td>Web search results and the pages it reads</td><td>Your website pages and the directories that rank for your service and city</td></tr>
            <tr><td>Perplexity</td><td>Web search with visible numbered sources</td><td>The exact pages it cites for your questions, and whether they describe you correctly</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        The practical lesson is that you cannot optimise for one assistant in isolation. Each reads a slightly different mix, but the mix overlaps heavily: your Google listing, your Bing listing, your website, your reviews and the directories that rank for your trade in your city. Get those right and you improve your odds with all four.
      </p>
      <h2>Which local ranking factors still matter for AI answers?</h2>
      <p>
        The three classic factors still matter: relevance, distance and prominence. Google&apos;s own help page says local results are mainly based on relevance, distance and popularity, and it explains the third under the heading prominence (<a href="https://support.google.com/business/answer/7091?hl=en" {...ext}>Google Business Profile Help</a>). AI answers built on search inherit them.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Factor</th><th>What Google says it means</th><th>What it means for AI answers</th></tr>
          </thead>
          <tbody>
            <tr><td>Relevance</td><td>How well a Business Profile matches what someone is searching for; complete, detailed business information helps</td><td>Assistants need to see your services stated plainly, on your listing and your website, to match you to a question</td></tr>
            <tr><td>Distance</td><td>How far each business is from the person searching; Google estimates location if the person does not share it</td><td>Assistants rewrite near me into a city or area, so your pages must name the places you serve</td></tr>
            <tr><td>Prominence</td><td>How well known a business is, based on information like links to your business and how many reviews you have, with more reviews and positive ratings helping</td><td>Assistants favour businesses that many independent sources mention and describe the same way</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Notice that Google ties prominence to things outside your control panel: links from other websites and reviews. The same is true for AI answers. An assistant is more confident naming a business that appears in a local news story, a trade association directory, a few well-ranked review sites and its own clear website than one that exists only as a listing.
      </p>
      <p>
        There is one factor AI search adds on top: <strong>agreement</strong>. When an assistant reads five sources about you and they disagree on your hours, your address or what you do, it has to pick one or leave you out. Classic local SEO already rewarded consistency. AI answers punish inconsistency more, because the assistant is writing a sentence about you and does not want to write a wrong one.
      </p>
      <h2>How do you set up your Google listing for AI answers?</h2>
      <p>
        You set it up by filling in every field accurately, picking precise categories, listing your services in plain words and keeping it current. Your Google Business Profile listing feeds Google Maps, the map pack and Google&apos;s AI features, and other assistants often find the same facts repeated elsewhere. Our deep dive on <Link href="/blog/google-business-profile-ai-answers">Google Business Profile and AI answers</Link> covers each field. Here is the short version as steps.
      </p>
      <ol>
        <li><strong>Use your real-world business name.</strong> Google&apos;s guidelines say your name should match the name you use consistently on your storefront, website and stationery, without added keywords (<a href="https://support.google.com/business/answer/3038177?hl=en" {...ext}>Google Business Profile Help</a>). A name stuffed with keywords can get a listing suspended, and it confuses every assistant that compares your name across sources.</li>
        <li><strong>Use a precise address or service area.</strong> Google&apos;s guidelines say to use a precise, accurate address or service area and say P.O. boxes or mailboxes at remote locations are not acceptable. If you visit customers and do not serve them at your address, set a service area and hide the street address.</li>
        <li><strong>Pick the most specific primary category.</strong> Plumber beats contractor. Pediatric dentist beats dentist if that is truly what you do. Add secondary categories only for services you really offer.</li>
        <li><strong>List every service with a plain description.</strong> Write what the service is, who it is for and where you offer it. Short, factual sentences are easier for software to reuse than slogans.</li>
        <li><strong>Set accurate regular and holiday hours.</strong> Wrong hours are one of the fastest ways to lose trust with a customer and with an assistant that has read different hours on your website.</li>
        <li><strong>Add a description that states facts.</strong> What you do, where, for whom, since when. Leave out claims you cannot back up.</li>
        <li><strong>Answer questions and keep photos current.</strong> Real photos of your work, team and premises help people decide, and they show the listing is maintained.</li>
        <li><strong>Post updates regularly.</strong> Google posts about offers, seasonal services or news keep the listing active and give you a place to state current facts.</li>
      </ol>
      <p>
        Once the listing is complete, check it against your website line by line. The name, address, phone number, hours and service list should match exactly. That single check fixes more AI answer problems than any clever tactic.
      </p>
      <h2>Why do Bing Places and Apple Business Connect matter for AI search?</h2>
      <p>
        They matter because not every assistant reads Google&apos;s data. ChatGPT searches through partner search providers and OpenAI&apos;s help page links to Microsoft&apos;s privacy statement among them, so a complete Bing Places listing is a sensible step for anyone who wants to be named in ChatGPT. Our <Link href="/blog/bing-places-for-ai-search">Bing Places guide for AI search</Link> walks through setup, including importing from Google.
      </p>
      <p>
        Apple Business Connect controls how your business appears in Apple Maps and across Apple devices. It is free, and many iPhone users see Apple&apos;s place data before they ever open a browser. Our <Link href="/blog/apple-business-connect-ai-search">Apple Business Connect guide</Link> covers the claim process and which fields to fill first.
      </p>
      <p>
        The aim is not to chase every map app. It is to make sure the three big place databases (Google, Bing and Apple) agree with each other and with your website. When they agree, any assistant that reads any of them gets the same answer.
      </p>
      <h3>A quick listing checklist</h3>
      <ul>
        <li>Google listing claimed, verified and complete, with the most specific primary category.</li>
        <li>Bing Places listing claimed and matching the Google listing.</li>
        <li>Apple Business Connect listing claimed and matching both.</li>
        <li>The same phone number on all three, ideally your main local number.</li>
        <li>The same hours on all three, including holiday hours.</li>
        <li>The same website address on all three, pointing to the right page (your location page if you have several).</li>
        <li>Duplicate or old listings found and merged or removed.</li>
      </ul>
      <h2>How consistent do your name, address and phone number need to be?</h2>
      <p>
        They need to be identical everywhere a customer or an assistant might look. That set of facts, often called NAP for name, address and phone, is how software decides that the plumber on Yelp, the plumber on your website and the plumber on Google are the same business. Small differences add doubt.
      </p>
      <p>
        Some differences matter more than others. Street versus St. is usually fine, because most systems normalise it. A different phone number, an old address after a move, or a name with LLC on one site and not another can split you into what looks like two businesses. Each half then looks less prominent than the whole would.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Difference</th><th>Risk</th><th>What to do</th></tr>
          </thead>
          <tbody>
            <tr><td>Street vs St., Suite vs Ste.</td><td>Low</td><td>Pick one format for your own pages and keep it</td></tr>
            <tr><td>Old address after a move</td><td>High</td><td>Update every listing and directory; old addresses linger for years</td></tr>
            <tr><td>Tracking phone numbers on directories</td><td>Medium to high</td><td>Use your main number as the listed phone wherever possible</td></tr>
            <tr><td>Name with and without legal suffix</td><td>Medium</td><td>Use your real-world name as Google&apos;s guidelines describe it, everywhere</td></tr>
            <tr><td>Different hours on site and listings</td><td>High</td><td>Treat your Google listing and website as one record and update both together</td></tr>
            <tr><td>Old brand name after a rebrand</td><td>High</td><td>Update listings and add a line on your about page naming the old brand</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        The directories worth checking first are the ones that rank on page one when you search your trade and city, because those are the pages assistants are likely to read. Our guide to <Link href="/blog/directory-listings-nap-citations-ai-search">directory listings and NAP citations for AI search</Link> explains how to find and fix them in priority order. If a specific assistant is already saying something wrong about you, start with <Link href="/blog/fix-wrong-ai-information-about-your-business">how to fix wrong AI information about your business</Link>.
      </p>
      <h3>How to run a NAP audit in one afternoon</h3>
      <ol>
        <li>Write down your correct name, address, phone, website, hours and primary category in one document. This is your source of truth.</li>
        <li>Search your business name in Google, Bing and Apple Maps and compare each listing to the document.</li>
        <li>Search your trade plus your city and note every directory and review site on page one.</li>
        <li>Search your phone number in quotes to find listings you forgot about, including old ones.</li>
        <li>Search your old address in quotes if you have ever moved.</li>
        <li>Fix the listings you control, request corrections on the rest, and note the date of each change.</li>
        <li>Recheck in four to six weeks, because some directories take time to update.</li>
      </ol>
      <h2>How do reviews affect local AI answers?</h2>
      <p>
        Reviews affect AI answers in two ways: as a prominence signal and as text. Google says more reviews and positive ratings can help a business&apos;s local ranking (<a href="https://support.google.com/business/answer/7091?hl=en" {...ext}>Google Business Profile Help</a>). Assistants go further, because they can read what reviewers wrote and use it to describe you.
      </p>
      <p>
        That second part changes how you should think about reviews. A hundred reviews that say great service tell an assistant little. Twenty reviews that mention a burst pipe fixed on a Sunday night, a clear quote before work started, and a tidy job in a named neighbourhood give it specific things to say. You cannot and should not script reviews, but you can make it easy for happy customers to write detailed ones.
      </p>
      <ul>
        <li><strong>Ask at the right moment.</strong> Right after a job is finished and the customer is pleased.</li>
        <li><strong>Ask an open question.</strong> For example: what did we fix, and how did it go? People who answer a question write more detail than people asked to leave a review.</li>
        <li><strong>Reply to every review.</strong> Thank people by name, and in replies to negative reviews, state the facts calmly and say what you did about it. Replies are public text that assistants can read too.</li>
        <li><strong>Spread reviews across the sites that matter in your trade.</strong> Google first, then the one or two review sites that rank for your trade in your city.</li>
        <li><strong>Never buy, gate or incentivise reviews in ways the platforms forbid.</strong> Fake reviews put your listing at risk, and the text often reads as generic anyway.</li>
      </ul>
      <p>
        Our guides on <Link href="/blog/google-reviews-ai-visibility">Google reviews and AI visibility</Link> and on <Link href="/blog/does-yelp-affect-chatgpt-recommendations">whether Yelp affects ChatGPT recommendations</Link> go into the detail, including how to ask for reviews without breaking platform rules.
      </p>
      <h2>What should your website pages say for local AI search?</h2>
      <p>
        Your website should state, in plain sentences, what you do, where you do it, who you do it for and how to reach you, with one clear page per main service. It is often the page an assistant reads to describe you, so vague copy produces a vague answer or none at all.
      </p>
      <h3>The homepage</h3>
      <p>
        Your homepage should say in its first lines what your business is and where it works. A sentence like Family-run plumbing company serving Columbus and the surrounding suburbs since 2009 does more for AI search than a slogan. Include your name, address (or service area), phone number and hours in text, not only in an image. Our <Link href="/blog/homepage-for-ai-search">homepage guide for AI search</Link> has a full checklist.
      </p>
      <h3>Service pages</h3>
      <p>
        Give each main service its own page. A page called Water heater repair and replacement in Columbus that explains what you do, typical signs a customer needs it, what affects the price, how quickly you can come out and which areas you cover answers the narrow follow-up searches assistants run. A single services page with ten bullet points answers none of them well. See our <Link href="/blog/service-page-for-ai-search">service page guide</Link> for structure and examples.
      </p>
      <h3>City and area pages</h3>
      <p>
        If you serve several towns, a page per area can help, but only if each page has real local content: jobs done there, access notes, local rules that affect the work, the team that covers it. Pages that swap the town name and repeat the same text are thin, and they can hurt more than help. Our test of <Link href="/blog/do-city-landing-pages-work-ai-search">whether city landing pages work for AI search</Link> shows what makes the difference.
      </p>
      <h3>The about page</h3>
      <p>
        Your about page is where you state who runs the business, how long it has operated, what licences and memberships it holds and what it is known for. Those are exactly the facts an assistant looks for when deciding whether a business is real and established. The <Link href="/blog/about-page-for-ai-search">about page guide</Link> lists what to include.
      </p>
      <h3>Write answers, not slogans</h3>
      <p>
        Across every page, write the way you would answer a customer on the phone. Questions customers ask before they hire you make good headings. The first sentence under each heading should answer the question directly. Prices, timeframes and areas should be stated as ranges and facts you can stand behind. This is the same structure assistants use when they write answers, which makes your page easy to quote.
      </p>
      <h2>Which schema markup should a local business use?</h2>
      <p>
        A local business should use LocalBusiness structured data, or the most specific subtype that fits (Plumber, Dentist, Restaurant and so on), with the same facts that appear on the page and on your listings. Google lists address as a required property and supports properties such as telephone, url, geo coordinates, opening hours and price range (<a href="https://developers.google.com/search/docs/appearance/structured-data/local-business" {...ext}>Google Search Central</a>).
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Property</th><th>What it holds</th><th>Tip</th></tr>
          </thead>
          <tbody>
            <tr><td>@type</td><td>LocalBusiness or a more specific subtype</td><td>Use the most specific type that is true; Google allows an array if you offer several</td></tr>
            <tr><td>name</td><td>Your real-world business name</td><td>Exactly as on your Google listing</td></tr>
            <tr><td>address</td><td>A PostalAddress with street, city, region, postal code and country</td><td>Google says to include as many address properties as possible</td></tr>
            <tr><td>telephone</td><td>Your main phone number</td><td>The same number as your listings</td></tr>
            <tr><td>url</td><td>The page for this location</td><td>On multi-location sites, the location page, not the homepage</td></tr>
            <tr><td>geo</td><td>Latitude and longitude</td><td>Copy from your verified map pin</td></tr>
            <tr><td>openingHoursSpecification</td><td>Days, opening and closing times</td><td>Must match your listing hours, including seasonal changes</td></tr>
            <tr><td>priceRange</td><td>A rough price level</td><td>Only if it is accurate</td></tr>
            <tr><td>aggregateRating</td><td>Your rating and review count</td><td>Only if it reflects real reviews and follows Google&apos;s review snippet guidelines</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Two rules keep schema useful rather than risky. First, every fact in the markup must also appear on the page and must be true. Schema that claims services, ratings or areas the page does not show is the kind of mismatch that erodes trust. Second, check it with a validator before you publish. Our <Link href="/blog/schema-markup-for-ai-search">schema markup guide for AI search</Link> covers testing, the FAQ type and the mistakes we see most.
      </p>
      <p>
        Schema is not a shortcut. An assistant that reads your page also reads the visible text. Schema helps software be sure which facts belong to which business, which is exactly what local SEO for AI search needs, but it cannot make up for a thin page or a listing that disagrees with it.
      </p>
      <h2>How do you build entity consistency across the web?</h2>
      <p>
        You build it by making sure every place that describes your business, including listings, directories, social profiles, trade associations and local press, uses the same name, facts and links, and by linking those profiles back to your website. Search engines and assistants treat your business as an entity: one thing with known attributes. The clearer that entity is, the more confidently it can be named.
      </p>
      <ol>
        <li><strong>Pick one canonical description.</strong> Two or three sentences stating what you do, where and since when. Reuse it, with small variations, on every profile.</li>
        <li><strong>Link out from your website to your real profiles.</strong> Your Google listing, Facebook page, LinkedIn page and trade association listing. Link back to your website from each.</li>
        <li><strong>Claim the profiles that rank for your name.</strong> Search your business name and claim anything on page one you do not control yet.</li>
        <li><strong>Get listed where your trade is listed.</strong> Licensing boards, trade associations, chambers of commerce and manufacturer dealer locators are strong signals because they are independent and checked.</li>
        <li><strong>Earn local mentions.</strong> Sponsorships, local news, community events and supplier pages. A mention on a respected local site is the kind of prominence Google describes.</li>
      </ol>
      <p>
        Our guide to <Link href="/blog/entity-seo-how-ai-identifies-your-business">entity SEO and how AI identifies your business</Link> explains the idea in more depth, and the <Link href="/blog/google-knowledge-panel-ai-search">Google Knowledge Panel guide</Link> shows how to check what Google already believes about you.
      </p>
      <h2>How do you measure local SEO for AI search?</h2>
      <p>
        You measure it by asking the assistants your customers&apos; real questions on a schedule, recording whether they name you, and tracking the traffic and calls that come from AI referrals. Rankings alone do not tell you whether an assistant mentions you.
      </p>
      <h3>Build a question list</h3>
      <p>
        Write down 10 to 20 questions a customer might ask before hiring someone like you. Mix broad ones (best roofer in Tulsa) with specific ones (who can replace a flat roof in midtown Tulsa this month) and comparison ones (is it better to repair or replace a 15-year-old roof). Use the words customers use, not trade jargon.
      </p>
      <h3>Check the four assistants regularly</h3>
      <p>
        Ask each question in ChatGPT, Gemini, Claude and Perplexity, ideally in a fresh session so earlier chats do not colour the answer. Record whether you are named, who else is named and which sources are shown. Answers vary from run to run, so a single check is a sample, not a verdict. Weekly checks over a few months show the trend. Our guide on <Link href="/blog/how-to-see-what-chatgpt-says-about-your-business">how to see what ChatGPT says about your business</Link> shows how to do this by hand.
      </p>
      <h3>Track AI referral traffic</h3>
      <p>
        In Google Analytics, AI assistants show up as referrals from domains such as chatgpt.com and perplexity.ai. Our guide to <Link href="/blog/how-to-track-ai-traffic-google-analytics">tracking AI traffic in Google Analytics</Link> shows how to group them. Google also says Search Console can show how people find your content through AI Overviews and AI Mode, so check its reports for the queries that lead to your pages.
      </p>
      <h3>Ask new customers</h3>
      <p>
        The simplest measurement is still a question at booking: how did you find us? Add AI assistant as an option. Many people who found you through an answer will then search your name or call directly, so analytics alone undercounts the effect.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Metric</th><th>Where to find it</th><th>How often</th></tr>
          </thead>
          <tbody>
            <tr><td>Answers that name you, out of your question list</td><td>Manual checks or a tracking tool across the four assistants</td><td>Weekly</td></tr>
            <tr><td>Who is named instead</td><td>The same checks</td><td>Weekly</td></tr>
            <tr><td>Sources the assistants cite</td><td>Perplexity&apos;s numbered sources, links in other assistants&apos; answers</td><td>Monthly</td></tr>
            <tr><td>AI referral sessions</td><td>Google Analytics referrals</td><td>Monthly</td></tr>
            <tr><td>Google listing calls, direction requests and website clicks</td><td>Google Business Profile performance</td><td>Monthly</td></tr>
            <tr><td>How did you find us answers</td><td>Booking form or phone notes</td><td>Ongoing</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        For a fuller framework, read <Link href="/blog/how-to-measure-ai-visibility">how to measure AI visibility</Link>. If you would rather not run the checks by hand, the <Link href="/start">free AI check</Link> asks ChatGPT, Gemini, Claude and Perplexity about your business and shows what each one says.
      </p>
      <h2>What does a 90-day local SEO for AI search plan look like?</h2>
      <p>
        A 90-day plan fixes the facts in the first month, builds the pages in the second and grows prominence in the third, with a weekly check running the whole time. It is a sequence, not a guarantee: no one can promise when or whether an assistant will name a given business, because the assistants decide.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Weeks</th><th>Focus</th><th>Tasks</th></tr>
          </thead>
          <tbody>
            <tr><td>1 to 2</td><td>Source of truth and audit</td><td>Write the source-of-truth document; ask your question list in all four assistants; record a baseline; run the NAP audit</td></tr>
            <tr><td>3 to 4</td><td>Listings</td><td>Complete the Google listing; claim and match Bing Places and Apple Business Connect; fix the top directories; remove duplicates</td></tr>
            <tr><td>5 to 6</td><td>Core pages</td><td>Rewrite the homepage opening; add name, address, phone and hours as text; build or fix the about page</td></tr>
            <tr><td>7 to 8</td><td>Service pages</td><td>One page per main service with direct answers, prices as ranges, areas served</td></tr>
            <tr><td>9</td><td>Schema</td><td>Add LocalBusiness markup that matches the page and listings; validate it</td></tr>
            <tr><td>10 to 11</td><td>Reviews and mentions</td><td>Start a steady review request routine; reply to all reviews; pursue two or three local or trade mentions</td></tr>
            <tr><td>12 to 13</td><td>Measure and adjust</td><td>Repeat the question list; compare with baseline; note which sources are cited; plan the next quarter</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        If you only have a few hours a month, do weeks 1 to 4 first. Fixing the facts and the listings is the highest value work, and it supports everything after it. For a more general version of this plan, see the <Link href="/blog/seo-to-aeo-90-day-playbook">SEO to AEO 90-day playbook</Link> and the <Link href="/blog/aeo-checklist">AEO checklist</Link>.
      </p>
      <h2>What does this look like for a real local business?</h2>
      <p>
        It looks like a series of small, concrete fixes rather than one big change. The two walk-throughs below are illustrative composites built to show the process, not case studies of real customers, and they include no results figures for that reason.
      </p>
      <h3>Example one: a plumbing company serving one metro area</h3>
      <p>
        The owner asks ChatGPT and Perplexity who to call for a water heater replacement in their city. Two competitors are named; they are not. Perplexity&apos;s sources show a directory listing for the business with an old phone number, and the company&apos;s own website has a single services page with a bullet list.
      </p>
      <ol>
        <li>They write the source-of-truth document and find three listings with the old number and one with an old suite number.</li>
        <li>They correct the Google listing&apos;s service list, then claim Bing Places and import from Google so the two match.</li>
        <li>They fix the directories that rank for plumber plus their city, starting with the ones Perplexity cited.</li>
        <li>They replace the services list with six service pages, each answering what it costs (as a range), how fast they can come out and which suburbs they cover.</li>
        <li>They add Plumber schema to the contact page with the same address, phone and hours.</li>
        <li>They start asking for reviews by text after each job with one open question about the work done.</li>
        <li>They repeat the same questions every week and record which sources each assistant shows.</li>
      </ol>
      <p>
        The point of the example is the order. Facts first, then listings, then pages, then reviews, with a fixed question list so changes can be compared over time.
      </p>
      <h3>Example two: a dental practice with two locations</h3>
      <p>
        The practice has one website and two Google listings. Both listings link to the homepage, the homepage lists both addresses in a footer image, and Gemini mixes up the hours of the two offices.
      </p>
      <ol>
        <li>They create one page per location with that office&apos;s address, phone, hours, dentists and parking notes in text.</li>
        <li>They point each Google listing&apos;s website link at its own location page.</li>
        <li>They add Dentist schema to each location page with that office&apos;s own address, phone, geo and hours.</li>
        <li>They update Bing Places and Apple Business Connect for both locations to match.</li>
        <li>They add a short who-we-are paragraph to the about page naming both locations and how long each has been open.</li>
      </ol>
      <p>
        The fix here is separation: each location becomes its own clear entity, linked to the shared brand. Our <Link href="/blog/multi-location-business-ai-visibility">multi-location guide</Link> covers this pattern for larger groups.
      </p>
      <h2>What are the most common local SEO for AI search mistakes?</h2>
      <p>
        The most common mistakes are inconsistent business details, vague website copy and treating AI search as a separate project from local SEO. Most of them are quick to fix once you see them.
      </p>
      <ul>
        <li><strong>Different hours or phone numbers in different places.</strong> The single most common cause of an assistant leaving a business out or describing it wrongly.</li>
        <li><strong>Keyword-stuffed business names.</strong> Against Google&apos;s guidelines and confusing for every system that compares names.</li>
        <li><strong>One services page for everything.</strong> It cannot answer the specific follow-up searches assistants run.</li>
        <li><strong>Copy-paste city pages.</strong> Thin pages that swap the town name add little and can look like spam.</li>
        <li><strong>Facts only in images.</strong> Addresses, hours and menus in images are hard for software to read reliably.</li>
        <li><strong>Schema that disagrees with the page.</strong> Markup must match the visible text and your listings.</li>
        <li><strong>Ignoring Bing and Apple.</strong> Assistants do not all read Google&apos;s data.</li>
        <li><strong>Chasing review count over review content.</strong> Detailed reviews give assistants something to say about you.</li>
        <li><strong>Checking once and giving up.</strong> AI answers vary between runs; only repeated checks show a trend.</li>
        <li><strong>Buying tools or services that promise rankings in AI.</strong> No one controls what an assistant writes. Google&apos;s own guide asks site owners to evaluate third-party AEO and GEO advice carefully.</li>
      </ul>
      <h2>How long does local SEO for AI search take?</h2>
      <p>
        It takes as long as the sources assistants read take to update, which varies from days to months, and no one can promise a date. Your own website changes are visible as soon as search engines recrawl the page. Listing edits can take days to appear. Directory corrections and new reviews build up over weeks and months.
      </p>
      <p>
        Because assistants search the web at the time of the question, an improvement in the sources they read can show up in answers without waiting for any model to be retrained. That is the useful part. The less predictable part is that each assistant decides for itself which sources to read and which businesses to name, and that can change from one week to the next. This is why the plan above ends with measurement rather than a promised outcome.
      </p>
      <h2>Can you do local SEO for AI search yourself?</h2>
      <p>
        Yes, most of the work in this guide can be done by an owner with a few hours a month, and the most valuable steps (fixing your facts and listings) need no technical skills. The harder parts are the time it takes to keep checking the four assistants, writing service pages well and keeping every listing in step as things change.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Approach</th><th>Good for</th><th>Watch out for</th></tr>
          </thead>
          <tbody>
            <tr><td>Do it yourself</td><td>Owners with time and one location</td><td>Checks and updates slip when the business gets busy</td></tr>
            <tr><td>Agency</td><td>Businesses that want someone else to own it</td><td>Ask what they measure in AI answers, not just map rankings; avoid anyone promising AI rankings</td></tr>
            <tr><td>Software with an AI agent</td><td>Owners who want the checks and fixes done weekly with their approval</td><td>Make sure it shows you what each assistant actually says and lets you approve changes</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Agent Winnie is the third option: an AI agent that asks ChatGPT, Gemini, Claude and Perplexity about your business every week, finds what is wrong or missing, and writes and publishes the fixes with your OK. It works with WordPress (Shopify and Webflow are coming soon) and has a free plan to start, with details on the <Link href="/pricing">pricing page</Link>. Whichever route you choose, start with the <Link href="/start">free AI check</Link> to see where you stand today.
      </p>
      <h2>What else do local owners ask about AI search?</h2>
      <h3>Do I still need classic local SEO if I focus on AI search?</h3>
      <p>
        Yes, classic local SEO is the foundation of local SEO for AI search. Google says its AI features are rooted in its core Search ranking systems, and other assistants read the same listings and pages. Skipping the basics leaves the AI work with nothing solid to stand on.
      </p>
      <h3>Does my Google listing feed ChatGPT?</h3>
      <p>
        Not directly in any way OpenAI documents. ChatGPT searches through partner search providers and may use third-party business listing data for local questions, so your Bing Places listing, website and directories matter as much as your Google listing. Keep all of them matching.
      </p>
      <h3>Is there a special file or tag that gets my business into AI answers?</h3>
      <p>
        No single file or tag gets a business into AI answers. Google says SEO best practices continue to apply to its AI features, and the same logic applies to the other assistants: clear, consistent, crawlable facts on pages and listings they can read are what count.
      </p>
      <h3>Should I create a page for every town I serve?</h3>
      <p>
        Only for towns where you can write something real and specific about the work you do there. A smaller set of genuinely useful area pages is better than dozens of near-identical ones, which add little and can look like spam to search engines.
      </p>
      <h3>How many assistants should I track?</h3>
      <p>
        Track the four that most customers use: ChatGPT, Gemini, Claude and Perplexity, plus Google AI Overviews if your customers search Google. Each reads a different mix of sources, so a business can be named in one and missing in another, and only checking all four shows the full picture.
      </p>
    </div>
  )
}
