import { pageMeta } from "@/lib/seo"
import { V3Page, Frame, Section } from "@/components/marketing/v3"
import "@/components/marketing/v3/pages/article.css"
export const metadata = pageMeta({
  title: "Privacy Policy",
  description: "How Agent Winnie collects, uses and protects your information, including the Google data you connect, and the choices you have.",
  path: "/privacy",
})

const sections = [
  {
    title: "1. Introduction",
    body: `Agent Winnie ("Agent Winnie," "we," "us," or "our") is committed to protecting the privacy and security of your personal information. This Privacy Policy describes how we collect, use, disclose, and protect information when you use our AI search visibility platform and related services (the "Service").

This Policy applies to all users of the Service, including visitors to our website. By using the Service, you agree to the collection and use of information in accordance with this Policy. If you do not agree to this Policy, please do not use the Service.

This Policy is designed to comply with applicable privacy laws, including the General Data Protection Regulation ("GDPR") for users in the European Economic Area, and the California Consumer Privacy Act ("CCPA") for California residents.`,
  },
  {
    title: "2. Information We Collect",
    body: `We collect information in the following categories:

Account Information: When you create an account, we collect your name, email address, and password credentials (managed securely by Clerk, our authentication provider).

Business Information: Information you provide about your business, including business name, address, phone number, website URL, business category, hours of operation, and any other details you submit to the Service.

Google API Data: When you connect Google, we read only what the permissions you grant allow: your Google Business Profile details, the photos you added to it, your reviews and performance numbers (calls, direction requests and website clicks); your Search Console search queries, clicks, impressions and positions; if you add Google Analytics, your website's visit totals; if you connect Google Ads, your ad account's campaigns and results; and the Google Drive files you pick for your brand library. Section 5 lists every Google permission we ask for and what we do with it. This data is used exclusively to provide the Service.

Usage Data: Information about how you interact with the Service, including pages visited, features used, actions taken, timestamps, IP address, browser type, operating system, and device identifiers.

Communications: Records of your communications with us, including support requests and email correspondence.

Payment Information: We do not store your full payment card details. Payment transactions are processed and stored by Stripe, our payment processor. We receive limited transaction metadata (subscription status, billing dates, last 4 digits of card) for account management purposes.

AI Content Data: Business information and prompts submitted to generate AI content on your behalf, including queries sent to the Anthropic Claude API.

Your Customers' Contact Details: Agent Winnie does not send review requests or any other email or text to your customers. When you ask for a review request, we write the message and you send it yourself: as a draft in your own email platform, from your own phone, or as a printed QR code. We do not ask for, receive or store your customers' names, email addresses or phone numbers for this. (Until November 30, 2026, a review request could be emailed through Agent Winnie on your instruction; for those we kept only a one-way fingerprint of the address so the same person was not asked twice, and an opt-out record where someone unsubscribed.)

Your Customer Emails: Agent Winnie writes emails for your customers. It does not send them and does not keep a list of your customers' email addresses: your own email platform holds your list and sends your emails, or you copy an email into the tool you use. Lists you added before November 28, 2026 are no longer used, and we never add them to our own marketing or share them.

Your Email Platform (Mailchimp, Klaviyo, Constant Contact, Brevo, MailerLite, ActiveCampaign or Kit): If you connect your own email platform account, we act only on your instructions inside your own account: we read the names and sizes of the lists, groups or tags so you can choose one (not the people on them), read the sender addresses you verified there so you can pick one, and when you ask, we add an approved email to your account as a draft campaign, or schedule it for the time you pick. Your email platform then sends it under your own agreement with them. We never send it ourselves and never send it twice through another way. Your access token or API key is stored encrypted, and disconnecting deletes it.

Website Connector: If you install the Agent Winnie Connector plugin on your website, it tells us when a visitor arrives from an AI assistant (for example ChatGPT or Perplexity), sending only the assistant's name and the page path. It sets no cookies and sends no IP address or other information about the visitor.

Lead Tracking (Pro and Growth plans): If you turn on tracking, the Agent Winnie tag or plugin tells us when a visitor to your website taps your phone number or email link or sends a form, sending only the kind of lead and an event ID, never the visitor's personal data, and if you add a Meta Conversions API token we pass that event to Meta with the visitor's IP address and browser string (not stored by us), skipping any visitor whose browser sends Global Privacy Control. If the visitor came from an ad, we also keep the ad's click ID and campaign tags (utm_source, utm_medium, utm_campaign) with that lead, remembered in a first-party cookie for 90 days, so you can mark it as won and, only if you turn it on, report the sale back to Google Ads or Meta; none of this is kept for a browser that sends Global Privacy Control. With WooCommerce, the plugin can also send us your paid order totals and the ad click each came from, never the customer's name, email, address or products.`,
  },
  {
    title: "3. How We Use Your Information",
    body: `We use the information we collect for the following purposes:

Service Delivery: To provide, maintain, and improve the features of the Agent Winnie platform, including generating content, posting to your Google Business Profile, tracking AI search visibility, and delivering weekly reports.

Content Generation: To send your business information, and the parts of your connected Google, social and ad account data needed for the task, to the Anthropic Claude API so it can write content, review replies, reports and plans on your behalf. Sections 5 and 6a say what is sent.

Transactional Communications: To send emails directly related to your account and use of the Service, including: welcome and onboarding messages, weekly visibility reports, billing confirmations and receipts, product update notifications, and service interruption alerts.

Customer Support: To respond to your inquiries, troubleshoot issues, and provide technical assistance.

Security and Fraud Prevention: To detect, investigate, and prevent fraudulent activity, unauthorized access, and other illegal activities.

Legal Compliance: To comply with applicable laws, regulations, and legal processes.

We do NOT sell your personal information to any third party. Apart from the Meta Pixel and Google Analytics measurement on our public website described in Section 7 (which follows the regional cookie rules there, including your opt-out and Global Privacy Control), we do not use your information for advertising or share it for third-party ad targeting.`,
  },
  {
    title: "3a. Legal Bases for Processing (GDPR Art. 6)",
    body: `If the GDPR or UK GDPR applies to you, we rely on these legal bases:

Contract (Art. 6(1)(b)): to create and run your account, deliver the Service you subscribe to, bill you and provide support.

Legitimate interests (Art. 6(1)(f)): to run the free AI visibility check you request, keep the Service secure, prevent fraud, improve the Service, and research public information about your business (such as what AI assistants and public websites say about it). We balance these interests against your rights, and you may object at any time.

Consent (Art. 6(1)(a)): for measurement and advertising cookies (Google Analytics, Meta Pixel) and, for visitors in the EEA, UK and UAE, for the follow-up emails after a free check. You can withdraw consent at any time, with the cookie settings link or the unsubscribe link in any email, without affecting processing before withdrawal.

Legal obligation (Art. 6(1)(c)): to keep tax and accounting records and respond to lawful requests.`,
  },
  {
    title: "4. Third-Party Processors",
    body: `We share your information with the following service providers solely to operate the Service. Each provider is bound by data processing agreements and contractual obligations to protect your data:

Clerk (Authentication)
Purpose: User account creation, login, session management, and identity verification.
Data shared: Email address, name, authentication tokens.
Privacy policy: https://clerk.com/privacy

Stripe (Payments)
Purpose: Processing subscription payments, managing billing cycles, issuing refunds.
Data shared: Email address, subscription plan, billing metadata. Full card details are submitted directly to Stripe and never pass through Agent Winnie servers.
Privacy policy: https://stripe.com/privacy

Railway (Hosting & Infrastructure)
Purpose: Cloud hosting and database services for the Agent Winnie platform.
Data shared: All application data is stored on Railway-hosted infrastructure in the United States.
Privacy policy: https://railway.app/legal/privacy

Resend (Transactional Email)
Purpose: Delivering transactional emails including reports, billing notices, and account communications.
Data shared: Your email address and the content of transactional emails.
Privacy policy: https://resend.com/privacy

Anthropic (AI Content Generation)
Purpose: Writing your content, review replies, weekly notes, reports and marketing and ad plans, and answering you in the in-app chat, using the Claude API.
Data shared: Your business name, location, category and other business details, text from your own website, and the data needed for the task from the accounts you connect: for example the text, star rating and reviewer name of a Google review when we write a reply to it, your Search Console search queries when we plan and write pages, your website visit totals and top pages, your ad results when you ask about them, and your social post results. We do not send your password, payment data or access tokens to Anthropic.
Privacy policy: https://www.anthropic.com/privacy

Google APIs (Google Business Profile Integration)
Purpose: Reading and posting to your Google Business Profile, reading Search Console and Google Analytics, running the Google Ads you approve, and opening the Google Drive files you pick.
Data shared: OAuth tokens and business profile data as authorized by you. See Section 5 for full Google API disclosure.
Privacy policy: https://policies.google.com/privacy

OpenAI (AI visibility checks and content)
Purpose: Asking ChatGPT models the questions your customers ask, to see whether your business is named, and making a picture for a post or article when none of your own photos fits. You can turn this off by choosing "Only my photos".
Data shared: Your business name, website, city, category and the questions we ask; for a picture, your business type, city and the topic of the post. No payment data; we do not send your personal contact details.
Privacy policy: https://openai.com/policies/privacy-policy

Google Gemini (AI visibility checks)
Purpose: Asking Google's Gemini models the same customer questions.
Data shared: Your business name, website, city, category and the questions we ask.
Privacy policy: https://policies.google.com/privacy

Perplexity (AI visibility checks)
Purpose: Asking Perplexity the same customer questions.
Data shared: Your business name, website, city, category and the questions we ask.
Privacy policy: https://www.perplexity.ai/hub/legal/privacy-policy

DataForSEO (public search and ratings data)
Purpose: Collecting public Google and YouTube search results, Google's AI Overviews, competitors' public Google ads (from Google's Ads Transparency Center) and public ratings (Google, Trustpilot, Tripadvisor), used in your checks, research and emails written for you. Operated by DataForSEO OÜ, registered in the Republic of Estonia.
Data shared: Search phrases (including a few sentences from your drafts when we check they are original), your business name, city, website domain and the website domains of your competitors. No personal contact details. Only publicly available information is collected.
Privacy policy: https://dataforseo.com/privacy-policy/

Google PageSpeed Insights and Safe Browsing (website checks)
Purpose: Measuring your website's speed and checking it is not flagged as unsafe.
Data shared: Your website address only.
Privacy policy: https://policies.google.com/privacy

IndexNow and Bing Webmaster Tools (search indexing)
Purpose: Telling search engines when Agent Winnie publishes or updates a page on your website.
Data shared: The page address only.
Privacy policy: https://www.microsoft.com/privacy/privacystatement

Meta Platforms and Google Analytics (our website only)
Purpose: Measuring visits and our ads, as described in Section 7. Where consent is required, these run only after you accept.
Privacy policy: https://www.facebook.com/privacy/policy and https://policies.google.com/privacy

We do not share your personal information with any other third parties except as required by law.`,
  },
  {
    title: "5. Google API Limited Use Disclosure",
    body: `This section constitutes our required disclosure under Google's API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy).

Agent Winnie's use of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.

Google Permissions (OAuth Scopes) We Request and Why:

Each button asks only for the permission it needs, and you can connect one without the others.

• https://www.googleapis.com/auth/business.manage (Google Business Profile)
  We use this scope to list your business locations so you can pick one, to read your business profile information (name, address, phone, hours, category), the photos you added to your profile (so your posts can use your own photos), your performance numbers (calls, direction requests and website clicks), your customer reviews and the rating and review count Google shows, and to publish the posts and review replies you approve or have set to publish automatically.

• https://www.googleapis.com/auth/webmasters.readonly (Google Search Console, read only)
  We use this scope to list your Search Console sites so you can pick one, and to read your search queries and pages with their clicks, impressions, click-through rate and average position. We use this to show your rankings, find pages that are losing traffic, choose and plan the pages we write for you, and report changes in your weekly report. We cannot change anything in Search Console.

• https://www.googleapis.com/auth/analytics.readonly (Google Analytics, optional, read only)
  We ask for this only if you choose to connect Google Analytics, and only where this option is open to your account. We use it to list your Analytics properties so you can pick one, and to read totals for your website: sessions, page views, bounce rate, session length, your top pages, your traffic sources and channels, visits that came from AI assistants (ChatGPT, Gemini, Claude and Perplexity), visits by day of the week and hour (to suggest the best time to post), revenue by source and campaign if you record sales in Analytics (to show the return on your ads), and whether a test event from your lead tracking arrived. These are totals, not information about individual visitors. We never change your Analytics settings or data.

• https://www.googleapis.com/auth/adwords (Google Ads, Growth plan, optional)
  This is a separate Google sign-in that asks for this scope alone. We use it to read your ad account's campaigns, keywords, search terms, conversion settings and results (spend, clicks, conversions and their value), to get keyword ideas and search volumes, and to create, pause and adjust the campaigns and budgets you approve, inside the monthly limit you set. If you turn it on, we also report a sale you marked as won back to Google Ads as an offline conversion. The other way to connect Google Ads needs no Google sign-in: you accept a manager link request from Agent Winnie's Google Ads manager account inside Google Ads, and we work on your ad account through that link in the same way, without holding any token of yours.

• https://www.googleapis.com/auth/drive.file (Google Drive, optional)
  This is a separate Google sign-in that asks for this scope alone. It lets us open only the files you pick in Google's own file picker for your brand library. See Section 6b.

• openid and email
  Google's basic sign-in scopes, sent with the Business Profile and Search Console request so Google can identify the account you choose. We do not use them to read anything else.

How Google data is used with AI: to do the work you asked for, we put the parts of your Google data that a task needs into the request we send to our AI provider, Anthropic (the Claude API). This includes the text, star rating and reviewer name of a Google review when we write a reply to it or look for themes in your reviews; your Search Console queries and their numbers when we plan topics, write pages and write your weekly note; your Analytics totals, top pages and traffic sources when we work out what is working; and your Google Ads results when you ask about them in the in-app chat. Search phrases from your Search Console may also be sent to DataForSEO and to Google's Keyword Planner to look up how often they are searched and how hard they are to rank for. When we make a picture for a post with AI, the topic of the post (which can come from one of your searches) is sent to OpenAI to make it. If you choose "Only my photos", we do not make pictures with AI. Apart from that, what we send to OpenAI, Google Gemini and Perplexity in your AI checks is your business details and the questions we ask, not your Google account data. We send Google data to these providers only to deliver the feature you are using. We do not use it to develop, improve or train generalized AI or machine learning models, and we do not give it to anyone for that purpose.

Limited Use Commitments:
• We access Google user data solely to provide the features and functionality of the Agent Winnie Service that you have explicitly requested and authorized.
• We do not use Google user data to develop, improve, or train generalized AI or machine learning models.
• We do not sell Google user data to any third parties.
• We do not use or transfer Google user data for advertising purposes or to brokers.
• We do not transfer Google user data to any third party except as necessary to provide or improve the user-facing features you have authorized, for security purposes, to comply with applicable law, or as part of a merger or acquisition with prior notice to you.
• Google user data is protected with encryption in transit (TLS) and at rest; OAuth access and refresh tokens are encrypted with AES-256-GCM before they are saved, are decrypted only on our servers when Agent Winnie acts for your account, and are never shown in the dashboard, sent to your browser or exposed to other users or third parties.
• We do not allow humans to read your Google user data except: (a) with your explicit consent; (b) where necessary for security purposes and to investigate suspected abuse; (c) to comply with applicable law; or (d) where the data has been aggregated and anonymized and is no longer linkable to you.
• We store Google API data only as long as necessary to provide the Service. Disconnecting deletes your tokens at once (see below). The data we already read stays in your Agent Winnie account so your reports keep their history, until you ask us to delete it or you delete your account; we then delete it within 30 days.

How to disconnect: in the dashboard, open Settings → Google and choose Disconnect. We delete the stored access and refresh tokens at once, stop reading your Business Profile, Search Console and Analytics, stop posting to your profile, and ask Google to revoke the permission you gave Agent Winnie. The one exception: if another Google connection of yours with Agent Winnie (Google Ads, Google Drive, or another business under the same login) may still use the same permission, we delete the tokens but leave the permission in place so that connection keeps working; it is revoked when you disconnect the last one. Google Ads and Google Drive each have their own Disconnect, which works the same way. If you connected Google Ads through the manager link, "Remove Agent Winnie's access" ends the link; your campaigns stay as they are.

You can also remove Agent Winnie's access from Google's side at any time at https://myaccount.google.com/permissions. Disconnecting or revoking turns off the features that depend on Google but does not affect your Agent Winnie account otherwise. Posts and replies already published stay on your Business Profile until you remove them. To have the Google data we already read deleted, email privacy@agentwinnie.ai from your account email.`,
  },
  {
    title: "6. Website Connections (WordPress, Shopify, Webflow)",
    body: `If you connect your website, Agent Winnie uses that connection only to publish and undo the changes you approve (or that you have set to publish automatically) and to check the connection still works.

What we access: your site's content — blog posts, pages, and their SEO titles and descriptions — plus the basic site details needed to publish to the right place (your site or store name, address and blog). We do not access, request or store customer, order, product or payment data from your website platform.

Shopify: the Agent Winnie app asks only for the read_content and write_content permissions (blog posts and pages). It cannot read orders, customers or products, and cannot edit your theme or robots.txt. We store your store's address, the blog we publish to, and an access token. We honor Shopify's privacy webhooks: because we store no Shopify customer data, customer data requests and redaction requests have nothing to return or delete, and a shop redaction request (or uninstalling the app) deletes the store's connection from Agent Winnie.

Webflow: the Agent Winnie app asks for Sites (read), CMS (read and write) and Pages (read and write). We store your site's ID and address, the CMS collection we publish to and its field names, and an access token.

WordPress: the Agent Winnie Connector plugin holds a connection key that you paste in; we store your site's address, its REST API address and the plugin version. We don't hold a WordPress password or token — the key is derived on our side and used to sign each request to your site. The plugin's AI-visit count is described in Section 2.

How tokens are stored: Shopify and Webflow access tokens (and refresh tokens, where the platform issues them) are encrypted with AES-256-GCM before they're saved to our database, and are only decrypted on our servers when Agent Winnie talks to your site for you (publishing, undoing, or checking the connection). They are never shown in the dashboard, sent to your browser, or shared with anyone else.

What we keep: a log of each change Agent Winnie made to your site (what it was, the page address, and what's needed to undo it), shown in your dashboard.

Disconnecting: in Settings → Website connection, click Disconnect. We delete the stored connection and tokens at once and, for Webflow, ask Webflow to revoke the token. For Shopify, you can also uninstall the app in your Shopify admin; Shopify then notifies us and we delete the connection. For Webflow, you can also uninstall the app in your Webflow workspace; Webflow then refuses the token, and we delete it as soon as we see that (we check every Webflow connection daily). Content already published stays on your site until you remove it or use Undo.`,
  },
  {
    title: "6a. Social Media and Ad Accounts (Facebook, Instagram, LinkedIn)",
    body: `On the Pro and Growth plans you can connect your business's Facebook Pages, Instagram business accounts and LinkedIn profile or company Page, and on the Growth plan your ad accounts. Agent Winnie uses each connection only to do the marketing work you approve (or set to run automatically): publishing your posts, showing you how they did and, where you turn it on, building and adjusting ads inside the budget you approved. Ad spend is billed by the platform to your own ad account; Agent Winnie never pays for or marks up your ads.

What we store: the IDs, names, handles and profile pictures of the Pages and accounts you choose to connect, an access token for each, the posts and ads Agent Winnie created for you, and their results. We do not read your personal profile, friends, private messages or personal photos, and we do not sell or share this data.

Facebook and Instagram: Agent Winnie connects through Facebook Login for Business. You choose which Pages and Instagram business accounts to share, and you can change that choice at any time. From Meta we read and store:
• Results of the posts Agent Winnie published for you: likes, comments and shares, and, where you have granted the insights permissions, reach, views, saves and clicks.
• Your follower count for each connected Page and Instagram account, saved once a day so we can show how it changes.
• Your own most recent Instagram posts, including their captions, so what we write for you can refer to them.
• Where Meta has approved these features for Agent Winnie: public numbers for competitors' Instagram business accounts through Instagram's Business Discovery (follower count, number of posts, and for recent posts the link, date, type and counts of likes, comments and views), and the top public posts for hashtags in your field (link, date, type and counts of likes and comments). We never request or store other accounts' captions, pictures or videos.
We use this to show your results, suggest the best time to post, and give you ideas for your own posts. Your post results and business details may be included in requests to our AI provider, Anthropic, to write your posts, reports and plans. We do not use Meta data to train generalized AI models.

Facebook and Instagram ads (Growth plan): the main way to connect is partner access. In Meta Business Settings you add Agent Winnie's Business portfolio as a partner and share your ad account, Page, dataset (pixel) and Instagram account with it. We then work on those assets with a system user of our own business, so we hold no login token of yours for ads. Through this access (or, if you connect with Facebook Login instead, through the ad permissions you grant) we read your ad account's details, your pixels, and the campaigns, ad sets, ads and their results (spend, impressions, frequency, clicks, leads, purchases and purchase value), and we create, pause and adjust the campaigns you approve.

Lead ads: if you run a Facebook or Instagram lead form campaign through Agent Winnie, we read the leads it collects for you and store only the name, email address and phone number the form asked for, encrypted, so you can see and contact them in your dashboard. We act for you as your processor for these leads: we do not use them for anything else, never add them to our own marketing, and delete them when you ask (email privacy@agentwinnie.ai) or when you close your account.

LinkedIn: we store the name, profile picture and ID of the profile or company Page you connect and an access token, and we publish the posts you approve. For company Pages we also read the results of the posts Agent Winnie published (views, likes, comments, reposts and clicks). We read no results for posts on a personal profile.

How tokens are stored: access tokens are encrypted with AES-256-GCM before they are saved, are only decrypted on our servers when Agent Winnie acts for you, and are never shown in the dashboard or sent to your browser.

Disconnecting: in the dashboard, open Social Studio, choose "Manage accounts", then Disconnect for the account. We delete that account's connection and access token at once and stop posting there. For a Facebook Page or Instagram account we also delete its saved follower counts, and when you disconnect the last one we delete the stored Facebook login, pause any ads Agent Winnie is running through that login, and ask Meta to remove the permissions you gave Agent Winnie. For ads, choose "Stop ads access" (or disconnect the partner connection): we pause the campaigns Agent Winnie is running and remove the connection; with partner access we also remove your shared assets from our Business portfolio, and you can remove Agent Winnie as a partner in Meta Business Settings. You can also remove Agent Winnie from Facebook's side (Settings → Business Integrations) or from LinkedIn's connected apps page. When Facebook tells us you did, we delete your Facebook and Instagram connections and tokens automatically.

What we keep after you disconnect: the posts and ads Agent Winnie created for you and the results already read for them, the leads from your lead forms, and the research numbers described above stay in your Agent Winnie account as your history. We keep them until you ask us to delete them or you delete your account, and then delete them within 30 days. Posts already published stay on your own Pages and accounts until you remove them.

Deleting your data: you can ask for deletion in two ways. (1) From Facebook: open Settings → Business Integrations (or Apps and Websites), remove Agent Winnie and ask for your data to be deleted. Facebook sends that request to our data deletion address (https://agentwinnie.ai/api/webhooks/meta/data-deletion). We then delete the Facebook Pages and Instagram accounts you connected, their access tokens, the saved follower counts and the post results we read from Meta for those accounts, and give Facebook a confirmation code and a link to a page where you can check the request. (2) By email: write to privacy@agentwinnie.ai from your account email to have all data Agent Winnie received from Facebook, Instagram or LinkedIn deleted, including leads and research numbers; we delete it within 30 days and confirm by email.`,
  },
  {
    title: "6b. Google Drive and Dropbox (your brand library)",
    body: `If you add files to your brand library from Google Drive or Dropbox, Agent Winnie can open only the files you pick in Google's or Dropbox's own file picker (for Google Drive we ask for the drive.file permission, which covers only those files). We store a link to each file, a small preview picture and the tags and short description we write for it, never a copy of the file: when a post uses one of your photos or videos, or when we read your brand book, we fetch the file at that moment and discard it once the work is done. Your Google Drive key is encrypted with AES-256-GCM. Google Drive data is used only to make your own marketing and is never used to train AI models or shown to anyone else. Remove a file from your library at any time; remove Agent Winnie's access in your Google Account (Security → Third-party apps with account access, myaccount.google.com/permissions) or in Dropbox (turn off the shared link for the file, or Settings → Connected apps), or choose "Disconnect Google Drive" in the dashboard. Our use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements.`,
  },
  {
    title: "7. Cookies and Tracking",
    body: `Strictly necessary cookies (always on):

Session Cookies: Used to maintain your authenticated session while you use the Service. These expire when you close your browser or log out.

Authentication Cookies: Set by Clerk to maintain your login state across sessions if you select "Remember me."

Measurement and advertising (on our public website):
• Google Analytics, to count visits and see which pages are used.
• Meta Pixel, to measure whether our ads on Facebook and Instagram lead to visits and sign-ups, and to show our ads on Facebook and Instagram to people who have visited our website (retargeting).

Meta Pixel and retargeting: when the Meta Pixel is on, your browser sends Meta Platforms the page you viewed, actions such as starting a free check or opening checkout, and standard technical data (IP address, browser and device information, and Meta's own cookies). We do not send Meta your name, email address or the results of your check. Meta may combine this with information it holds if you use Facebook or Instagram, so it can measure our ads and include you in audiences of recent visitors that we advertise to. Meta acts as an independent controller for its own use of this data; see Meta's Privacy Policy (https://www.facebook.com/privacy/policy) and your Facebook or Instagram ad preferences to control the ads you see.

How we decide which choices you see: we don't look up your IP address. Your browser tells our page its time zone (and, in eastern Canada, its language), and we use that, plus the page you're on, to apply the rules for where you are:

• European Economic Area, United Kingdom, Switzerland, United Arab Emirates, Quebec, our UK, German, French, Italian and UAE pages, and anywhere we can't place: measurement and advertising stay off, and neither Google Analytics nor the Meta Pixel is loaded at all, until you choose "Accept" in the cookie notice. If you choose "Reject", they stay off.
• Canada (outside Quebec): they are on when you arrive, and a small notice on your first visit links to your choices. Where your browser's time zone can't tell Ontario from Quebec, advertising cookies stay off until you close that notice or move to another page.
• United States: they are on when you arrive, with no banner. If your browser sends a Global Privacy Control signal, or you opt out with the "Your privacy choices" link in the website footer, advertising cookies and the Meta Pixel stay off (Google Analytics still counts visits).

We use Google's Consent Mode, so Google's tags follow these choices. Your choice is stored in your browser (and in a small "alphaa_consent" preference cookie). You can change it at any time with the "Cookie settings" or "Your privacy choices" links in the website footer; choosing "Reject" turns both tools off on future page loads, wherever you are.

We never sell personal information for money. Some US state laws (for example California's CCPA/CPRA) treat letting Meta and Google use ad cookies on our website for cross-context behavioural advertising as "sharing"; you can opt out of that sharing with "Your privacy choices" or a Global Privacy Control signal, and we honour both.

You can also control cookies through your browser preferences. Disabling session cookies will prevent you from logging in to the Service.`,
  },
  {
    title: "8. Data Retention",
    body: `Active Accounts: We retain your personal information and account data for as long as your account remains active or as needed to provide the Service.

Deleted Accounts: When you delete your account, we will delete or anonymize your personally identifiable information (including name, email address, and business contact details) within 30 days of account deletion.

Generated Content and Reports: AI-generated content and visibility report data may be retained in anonymized, aggregated form for up to 2 years following account deletion for service improvement and statistical analysis purposes. This data will not be linkable to you individually.

Legal Holds: Notwithstanding the above, we may retain information longer if required by applicable law, regulation, or legal process, or to enforce our rights under these Terms.

Google API Data: When you disconnect Google, your Google tokens are deleted at once. Data already obtained through Google APIs is deleted within 30 days of account deletion or of your request to delete it, whichever occurs first.

Facebook, Instagram and LinkedIn Data: see Section 6a for what is deleted when you disconnect and what is kept until you ask or delete your account.`,
  },
  {
    title: "9. Your Privacy Rights",
    body: `Depending on your location, you may have the following rights regarding your personal information:

GDPR Rights (EEA and UK Residents):
• Right of Access: Request a copy of the personal data we hold about you.
• Right of Rectification: Request correction of inaccurate or incomplete personal data.
• Right of Erasure ("Right to be Forgotten"): Request deletion of your personal data, subject to certain legal exceptions.
• Right to Data Portability: Receive your personal data in a structured, machine-readable format.
• Right to Restrict Processing: Request that we limit our processing of your data in certain circumstances.
• Right to Object: Object to our processing of your personal data for certain purposes.
• Right to Withdraw Consent: Where processing is based on consent, withdraw that consent at any time.
• Right to Complain: You may lodge a complaint with a data protection supervisory authority, in particular in the country where you live or work or where you believe your rights were infringed (for example the ICO in the UK, or your national authority in the EU). In Canada you may contact the Office of the Privacy Commissioner of Canada. We would appreciate the chance to resolve your concern first at privacy@agentwinnie.ai.

CCPA Rights (California Residents):
• Right to Know: Request disclosure of the categories and specific pieces of personal information we have collected about you.
• Right to Delete: Request deletion of your personal information, subject to certain exceptions.
• Right to Opt-Out of Sale or Sharing: We do not sell personal information. To opt out of "sharing" for cross-context behavioural advertising (the Meta Pixel and Google ad cookies on our website), use the "Your privacy choices" link in the website footer or turn on Global Privacy Control in your browser; we honour both.
• Right to Non-Discrimination: We will not discriminate against you for exercising your CCPA rights.

To exercise any of these rights, please email privacy@agentwinnie.ai with your name, email address, and a description of your request. We will respond within 30 days (or within the timeframe required by applicable law).`,
  },
  {
    title: "10. Children's Privacy",
    body: `The Service is not directed to individuals under the age of 18. We do not knowingly collect personal information from anyone under 18. If you are a parent or guardian and believe your child has provided us with personal information without your consent, please contact us at privacy@agentwinnie.ai and we will promptly delete such information.

If we become aware that we have inadvertently collected personal information from a person under 18, we will take steps to delete that information as quickly as possible.`,
  },
  {
    title: "11. International Data Transfers",
    body: `Agent Winnie is operated by 18355355 Canada INC (1000 Innovation Drive, Suite 500, Kanata, ON K2K 3E7, Canada), the controller of your personal data, and our servers are in the United States. If you are accessing the Service from the European Economic Area (EEA), United Kingdom, or other regions with laws governing data collection and use that may differ from U.S. law, please be aware that your information may be transferred to, stored, and processed in the United States and other countries.

For transfers of personal data from the EEA or UK to the United States, Agent Winnie relies on the following transfer mechanisms:
• Standard Contractual Clauses (SCCs) approved by the European Commission, incorporated into our data processing agreements with sub-processors.
• For transfers to processors with EU-U.S. Data Privacy Framework certification, we rely on that framework where applicable.

By using the Service, you acknowledge that your information may be transferred to and processed in the United States. We take appropriate safeguards to ensure your personal information remains protected in accordance with this Policy and applicable law.`,
  },
  {
    title: "12. Data Security",
    body: `We implement commercially reasonable technical and organizational security measures designed to protect your personal information from unauthorized access, disclosure, alteration, and destruction. These measures include encryption of data in transit (TLS), access controls, and regular security reviews.

However, no method of transmission over the Internet or method of electronic storage is 100% secure. While we strive to protect your personal information, we cannot guarantee its absolute security. You are responsible for maintaining the security of your account credentials and for notifying us immediately if you suspect unauthorized access to your account.`,
  },
  {
    title: "13. Changes to This Policy",
    body: `We may update this Privacy Policy from time to time. For material changes, we will provide at least 14 days' advance notice by emailing your registered email address and/or by posting a prominent notice on the Service. The "Last updated" date at the top of this Policy will reflect the date of the most recent revision.

Your continued use of the Service after the effective date of any changes constitutes your acceptance of the revised Policy. If you do not agree to the revised Policy, you must discontinue use of the Service.`,
  },
  {
    title: "14. Contact Us",
    body: `If you have any questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact our Privacy team:

Email: hi@agentwinnie.ai
Subject line: Privacy Request — [your request type]
Website: https://agentwinnie.ai

Mailing address:
18355355 Canada INC (Agent Winnie)
1000 Innovation Drive, Suite 500
Kanata, ON K2K 3E7
Canada

We will respond to your inquiry within 30 days.`,
  },
]

export default function PrivacyPage() {
  return (
    <V3Page>
      <Frame top>
      <Section flush>
      <div className="rd3">
        <h1 className="v3-h1 v3-h1--md">Privacy Policy</h1>
        <p className="lgl3-updated" style={{ marginBottom: 32 }}>Last updated: December 2, 2026</p>

        <p className="lgl3-note">
          This Privacy Policy explains how Agent Winnie collects, uses, and protects your personal information. It is designed to comply with GDPR (for EEA users) and CCPA (for California residents). We take your privacy seriously and are committed to transparency about our data practices.
        </p>

        {sections.map((s) => (
          <div key={s.title} id={s.title.startsWith("7.") ? "cookies" : s.title.startsWith("6a.") ? "meta-data-deletion" : undefined} className="lgl3-sec">
            <h2>{s.title}</h2>
            <div className="lgl3-body">{s.body}</div>
          </div>
        ))}
      </div>
      </Section>
      </Frame>
    </V3Page>
  )
}
