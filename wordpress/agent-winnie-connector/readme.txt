=== Agent Winnie Connector ===
Contributors: agentwinnie
Tags: ai search, llms.txt, schema, aeo, chatgpt
Requires at least: 5.7
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.9.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Lets your Agent Winnie agent publish what you approve: FAQ pages, structured data, llms.txt and AI-crawler access, with one-tap undo.

== Description ==

Agent Winnie is an AI agent that works to get local businesses recommended by ChatGPT, Gemini, Claude and Perplexity. This plugin lets it make the website changes you approve:

* Publish FAQ pages, location pages and blog posts (with structured data) you approve in Agent Winnie.
* Refresh posts and pages you approve in place (same address), keeping the earlier version so Undo can put it back.
* Improve page titles and meta descriptions (written where Yoast or Rank Math reads them, if installed).
* Turn on WordPress's built-in sitemap and basic security headers.
* Add LocalBusiness structured data to your site's header.
* Serve /llms.txt.
* Let AI search assistants (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User) read your site when your robots.txt shuts every bot out. Your own Disallow lines are kept for them, and nothing is added when they can already read the site.
* Tell Bing and other IndexNow engines when a page changes.
* Optional, off by default: count visitors who arrive from an AI assistant (only the assistant's name and the page path are sent, with no cookie).
* Optional, off by default: add the Google Analytics 4 and Meta Pixel you set up in Agent Winnie, count phone taps, email taps and form sends (including HubSpot, Typeform and Calendly) as leads, and show what your ads earn from leads and WooCommerce orders.

The two optional items send visitor data off your site, so each has its own checkbox under Settings → Agent Winnie and stays off until you tick it. See "Visitor data is opt-in" below.

Every change can be undone from Agent Winnie. Pages are moved to the WordPress Trash, never permanently deleted.

Requests from Agent Winnie are signed with your connection key; nothing else can use the plugin's API, and a signed request works only for the one action it was made for, and only once.

= Visitor data is opt-in =

The plugin does not track visitors unless you turn it on. Settings → Agent Winnie has two checkboxes. Both are unticked when you install the plugin, connecting the site does not tick them, and Agent Winnie cannot tick them for you.

1. "Count visits from AI assistants". When ticked, a visit that arrives from an AI assistant is counted (see "AI visitor count" below).
2. "Track leads and ad clicks". When ticked, the plugin loads the Google Analytics 4 and Meta Pixel IDs you set up in Agent Winnie, reports phone taps, email taps and form sends to Agent Winnie, remembers the ad click a visitor arrived with in a first-party cookie (agent_winnie_clk, 90 days), saves it on a WooCommerce order placed in that browser, and lets Agent Winnie read order totals from ad clicks.

While a checkbox is unticked, nothing it covers runs: no script is added to your pages, no cookie is set and no request about a visitor is made. Everything else the plugin does works the same.

If the WP Consent API plugin is active, everything above also waits for each visitor's choice. The AI visitor count, Google Analytics and lead events wait for "statistics". The Meta Pixel, the ad-click cookie and passing a lead on to Meta wait for "marketing". Until the visitor agrees, no script is loaded from Google or Meta, no cookie is set and no request is sent. If the visitor withdraws consent, it stops again and the ad-click cookie is deleted. Browsers that send Global Privacy Control never get the cookie or the Meta Pixel. If your site needs consent before these load, use a consent tool that works with the WP Consent API.

The plugin does not track what you do in wp-admin.

The interface is in English only for now.

== External services ==

This plugin connects to the Agent Winnie service at https://agentwinnie.ai, run by 9629033 Canada INC. It is needed for the plugin to work. Nothing is sent to Agent Winnie until you start connecting, in one of three ways: you open a connect link from Agent Winnie in your WordPress admin, you click the Connect to Agent Winnie button, or you paste a connection key and click Connect.

* Opening a connect link (https://agentwinnie.ai/api/connect/wp/hello): a connect link carries a connect code (good for 10 minutes and for one use). When you open one in your WordPress admin, the plugin sends that code, your site address, your site's REST API address and the plugin version once, to ask which Agent Winnie account the link belongs to. It shows you that account (part of its email address and the business name) and waits. This first request connects nothing and saves nothing.
* Connecting (same address): when you then click Connect, or click Connect with a pasted key, the plugin sends the connect code or the key with the same three details, so Agent Winnie can link the site to your account. With a connect code, Agent Winnie answers with your connection key and the plugin saves it. If Agent Winnie answers a pasted key with a newer key for the same site, the plugin saves the newer one.
* Resetting the key: if you reset the connection key in your Agent Winnie account, Agent Winnie's servers tell this plugin (in a request signed with the old key) to remove that key from your site. Settings → Agent Winnie then shows "Connect again". Nothing is sent from your site for this.
* Connect to Agent Winnie button (https://agentwinnie.ai/api/connect/wp/start): your browser opens Agent Winnie with the address of this settings screen. If you are signed in to the Agent Winnie account for this website, Agent Winnie sends you straight back with a connect code. Nothing else about your site is sent.
* Changes you approve: Agent Winnie's servers call this plugin's own REST API on your site (signed with your connection key) to publish, update or undo pages, structured data, llms.txt, robots.txt rules, titles and meta descriptions. The plugin does not send your content anywhere else.
* AI visitor count (https://agentwinnie.ai/api/connect/visit): only when you have ticked "Count visits from AI assistants" (off by default, see "Visitor data is opt-in"). When a visitor arrives from an AI assistant (ChatGPT, Perplexity, Claude, Gemini or Copilot), their browser sends Agent Winnie your site's ID, the assistant's name and the page path, once per browser session. No cookies are set and no other information about the visitor is included in the request.
* Lead events (https://agentwinnie.ai/api/tag/event): only when you have ticked "Track leads and ad clicks" (off by default) and set up tracking in Agent Winnie. When a visitor taps your phone number or email link, or sends a form, their browser tells Agent Winnie the kind of lead (phone, email or form), an event ID and the page address (without the query string). Agent Winnie keeps only a count per day, plus, for a lead that came from an ad, the click details below. If you added a Meta Conversions API token in Agent Winnie, the same event, the visitor's IP address and browser user agent are passed on to Meta (https://www.facebook.com/privacy/policy) and not stored. If the visitor arrived from an ad, the event also carries the ad's click ID (Google's gclid, gbraid or wbraid, Meta's fbclid or _fbc cookie) and the link's utm_source, utm_medium and utm_campaign, remembered for 90 days in a first-party cookie (agent_winnie_clk), so you can mark that lead as won and see what your ads earn. Visitors whose browser sends Global Privacy Control are counted but never sent to Meta, and no click ID or cookie is kept for them.
* WooCommerce orders (only when you have ticked "Track leads and ad clicks", and only when Agent Winnie asks, signed with your connection key): the plugin answers with your paid orders' totals (minus refunds), currency, date and the ad click ID / UTM the order came from (saved on the order at checkout from the agent_winnie_clk cookie, or WooCommerce's own order attribution). Orders without an ad click are sent only as a count and a sum. No names, emails, addresses or products are sent.

Agent Winnie terms of service: https://agentwinnie.ai/terms
Agent Winnie privacy policy: https://agentwinnie.ai/privacy

= Google Analytics (Google tag, gtag.js) =

Only when you have ticked "Track leads and ad clicks" (off by default) and added a Google Analytics 4 measurement ID in Agent Winnie. The plugin then loads Google's tag from https://www.googletagmanager.com/gtag/js on every public page, never in wp-admin (with the WP Consent API active, only after the visitor agrees to "statistics"). Each visitor's browser sends Google the usual Analytics data: the page address and title, the referrer, the browser, device and screen details, the visitor's IP address, and Google's own cookies and identifiers. Phone taps, email taps and form sends are sent to Google as a "generate_lead" event with the kind of lead. The service is provided by Google.

Google terms of service: https://policies.google.com/terms
Google Analytics terms of service: https://marketingplatform.google.com/about/analytics/terms/us/
Google privacy policy: https://policies.google.com/privacy

= Meta Pixel =

Only when you have ticked "Track leads and ad clicks" (off by default) and added a Meta Pixel ID in Agent Winnie. The plugin then loads Meta's script from https://connect.facebook.net/en_US/fbevents.js on every public page (never in wp-admin), except for visitors whose browser sends Global Privacy Control (with the WP Consent API active, only after the visitor agrees to "marketing"). Each visitor's browser sends Meta a PageView event, and a Lead or Contact event when they tap your phone number or email link or send a form, together with the page address, the referrer, the browser details, the visitor's IP address and Meta's own cookies (_fbp, _fbc). The service is provided by Meta Platforms.

Meta terms of service: https://www.facebook.com/legal/terms
Meta Business Tools terms: https://www.facebook.com/legal/terms/businesstools
Meta privacy policy: https://www.facebook.com/privacy/policy

= IndexNow (Microsoft Bing and other IndexNow search engines) =

Only when you approve it in Agent Winnie. This plugin itself sends nothing to IndexNow: it serves a key file on your site (/<key>.txt) that proves the site agreed. When a page you approved is published or changed, Agent Winnie's servers send IndexNow (https://api.indexnow.org, run by Microsoft Bing and shared with the other IndexNow search engines) your site's host name, that key and the address of the changed page, so they can read it again sooner. No visitor data is involved.

IndexNow terms of use: https://www.indexnow.org/terms
Microsoft services agreement: https://www.microsoft.com/servicesagreement
Microsoft privacy statement: https://www.microsoft.com/privacy/privacystatement

== Installation ==

1. Plugins → Add New → Upload Plugin, choose the zip, then Activate.
2. The Agent Winnie screen opens. Click Connect to Agent Winnie, or open it from Agent Winnie with Connect my site. You can also paste the connection key from your Agent Winnie agent under Settings → Agent Winnie.
3. Optional: on the same screen, tick "Count visits from AI assistants" and "Track leads and ad clicks" if you want them. Both are off until you do.

== Changelog ==

= 1.9.1 =
* Consent: with the WP Consent API active, Google Analytics, lead events and the AI visitor count wait for "statistics", and the Meta Pixel and ad-click cookie wait for "marketing". Nothing loads or is sent before that, and it stops when consent is withdrawn.
* Security: every request from Agent Winnie is now signed for one endpoint and carries a one-time number, so it cannot be reused anywhere else or a second time.

= 1.9.0 =
* Visitor data is now opt-in. "Count visits from AI assistants" and "Track leads and ad clicks" are two separate checkboxes under Settings → Agent Winnie, both off until you tick them. Sites that had counting on must tick it again.
* Google Analytics 4, the Meta Pixel, lead events, the ad-click cookie and WooCommerce order figures all wait for the "Track leads and ad clicks" checkbox.
* Readme: says exactly what is sent when a connect link is opened and when Connect is clicked.

= 1.8.2 =
* The plugin now connects to Agent Winnie at agentwinnie.ai.

= 1.8.1 =
* New: you can reset your connection key in Agent Winnie. This site then drops the old key and Settings → Agent Winnie shows "Connect again".
* The plugin keeps a newer key when Agent Winnie sends one back for a pasted key.
* Fix: two approved changes arriving in the same second (for example robots.txt and the sitemap) are no longer mistaken for a repeated request.
* Fix: reloading a used connect link no longer says "Connected" after the site was disconnected.
* Tested with WordPress 7.1.

= 1.8.0 =
* Security: a connect link now shows which Agent Winnie account it belongs to before you click Connect, and warns you to continue only if you started it from your own account.
* Security: connect links last 10 minutes and work once. A signed change request from Agent Winnie is accepted only once.
* Security: structured data is printed so a value can never break out of its script block; stored JSON keeps its backslashes and quotes.
* New: "Count visits from AI assistants and ad clicks" checkbox under Settings → Agent Winnie (opt-in and split in two since 1.9.0). Follows the WP Consent API when that plugin is active.
* Pages and posts Agent Winnie publishes are now authored by the site's first administrator instead of nobody.
* robots.txt: no more blanket "Allow: /" for AI assistants. Your own Disallow lines stay in force, and rules are added only when your robots.txt blocks every bot.
* Scripts and admin styles are registered and enqueued the WordPress way instead of printed inline.
* Deleting the plugin now also removes its tracking settings, its markers on posts and orders, and the earlier versions it kept for Undo.
* Readme: Google Analytics, the Meta Pixel and IndexNow are described under External services.
* Requires WordPress 5.7.

= 1.7.0 =
* Connect without copying a key: a connect link from Agent Winnie, or the Connect to Agent Winnie button. Pasting a key still works.
* The Agent Winnie screen opens right after you activate the plugin.

= 1.6.0 =
* Remembers the ad click a visitor arrived with and, with WooCommerce, reports paid order totals from ad clicks so Agent Winnie can work out return on ad spend.

= 1.5.0 =
* Refresh a post or page you approve in place (same address), with Undo.

= 1.4.0 =
* Lead tracking: Google Analytics 4, the Meta Pixel, and phone, email and form leads, set up from Agent Winnie.

== Upgrade Notice ==

= 1.9.1 =
Tracking you turned on now waits for each visitor's consent when the WP Consent API is active, and signed requests work for one action only.

= 1.9.0 =
Visitor counting and lead tracking are now off until you tick them under Settings → Agent Winnie.

= 1.8.2 =
Agent Winnie moved to agentwinnie.ai.

= 1.8.1 =
Lets you reset your connection key from Agent Winnie, and fixes two approved changes in the same second being refused.

= 1.8.0 =
Security release. Connect links now name the Agent Winnie account before you connect, and work once. Recommended for every site.
