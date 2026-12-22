import { pageMeta } from "@/lib/seo"
import { V3Page, Frame, Section } from "@/components/marketing/v3"
import "@/components/marketing/v3/pages/article.css"
export const metadata = pageMeta({
  title: "Terms of Service",
  description: "The terms that apply when you use Agent Winnie, the AI Agent that gets businesses recommended by ChatGPT, Gemini, Claude and Perplexity.",
  path: "/terms",
})

const sections = [
  {
    title: "1. Acceptance of Terms",
    body: `By accessing or using the Agent Winnie platform and services (collectively, "the Service"), you agree to be legally bound by these Terms of Service ("Terms"), our Privacy Policy, and any additional terms incorporated by reference. If you do not agree to all of these Terms, you must immediately discontinue use of the Service.

These Terms constitute a binding legal agreement between you (or the business entity you represent) and Agent Winnie ("Agent Winnie," "we," "us," or "our"). Your continued use of the Service after any modification to these Terms constitutes your acceptance of the revised Terms.`,
  },
  {
    title: "2. Description of Service",
    body: `Agent Winnie is an AI-powered search visibility optimization platform designed for local small and medium-sized businesses ("SMBs"). The Service includes, without limitation:

• AI Search Visibility Optimization — automated analysis and optimization of your business's presence across AI-powered search engines and assistants, including ChatGPT (OpenAI), Claude (Anthropic), Gemini (Google) and Perplexity AI.
• Structured Data Publishing — generation and distribution of structured business data (e.g., schema.org markup, business citations) designed to improve discoverability in AI-augmented search results.
• AI-Generated Content — creation of business descriptions, Google Business Profile posts, FAQ content, and other marketing copy using the Anthropic Claude API.
• Google Business Profile Posting — automated publishing of content to your connected Google Business Profile via Google's official APIs.
• Weekly Automated Reports — scheduled email reports summarizing your visibility scores, AI citation tracking, and optimization activity.
• Visibility Tracking — monitoring of your business's appearance and mention frequency across ChatGPT, Claude, Gemini and Perplexity.
• Website Changes — with your approval, publishing content, structured data, llms.txt and robots.txt rules to your website through the Agent Winnie Connector plugin (for WordPress) or the Agent Winnie app for Shopify or Webflow that you install and authorize, by emailing instructions to a person you designate, or by Agent Winnie staff on the Full Service plan. Nothing is published to your website without your approval (or, on plans that offer it, the auto-publish setting you turn on), and changes made through a connection can be undone from your dashboard.
• Review Requests — writing review request messages for you to send yourself, from your own email platform or phone, or as a printed QR code. Agent Winnie does not send them. You are responsible for having each customer's permission to contact them and for complying with the review platform's policies (for example, asking every customer the same way and offering nothing in return).

Some features require you to connect a Google Business Profile or your website; the Service may also use your website URL and other business information you provide. The features included vary by subscription plan.`,
  },
  {
    title: "3. Eligibility",
    body: `You must be at least 18 years of age to use the Service. By agreeing to these Terms, you represent and warrant that: (a) you are at least 18 years old; (b) if you are using the Service on behalf of a business, organization, or other legal entity, you have the full legal authority to bind that entity to these Terms; and (c) your use of the Service does not violate any applicable law or regulation in your jurisdiction.

If you are accepting these Terms on behalf of a business, "you" refers to that business entity and all references to your obligations apply to the entity and its authorized personnel. Agent Winnie may, at its discretion, request documentation verifying your authority to act on behalf of a business.

Businesses Only (B2B): The Service is offered only to businesses, organizations and professionals acting for their trade, business, craft or profession. It is not offered to consumers, and you must not use it for personal, family or household purposes. By subscribing, you confirm that you are acting as a business.`,
  },
  {
    title: "4. Free Scan; No Free Trial",
    body: `Agent Winnie does not offer a free trial. Anyone may run the free AI visibility scan at agentwinnie.ai/start without providing a payment method. The scan shows what AI assistants say about a business at the time it is run and is provided for information only; results can change and are not a guarantee of future visibility.

Paid plans begin when you subscribe and are billed from the first day, month to month, or annually if you choose annual billing. You may cancel at any time, and the 30-day refund on your first paid charge applies, both as described in Section 5.

If you signed up under an earlier free-trial offer, the trial terms presented to you at sign-up continue to apply to that trial.`,
  },
  {
    title: "5. Subscriptions & Billing",
    body: `Agent Winnie offers paid subscription plans on a monthly or annual basis. By selecting a paid plan and providing payment information, you authorize Agent Winnie to charge your payment method through Stripe, our third-party payment processor, on a recurring basis in accordance with the selected plan.

Billing Cycle: Monthly plans are billed every 30 days from the date of subscription activation. Annual plans are billed once per year on the anniversary of subscription activation.

Automatic Renewal: Your subscription will automatically renew at the end of each billing period unless you cancel before the renewal date.

Cancellation: You may cancel your subscription at any time through your account dashboard or by emailing hi@agentwinnie.ai. Cancellations take effect at the end of the current billing period; you will retain access to the Service until that date. Agent Winnie does not issue prorated refunds for unused time within a billing period.

Refund Policy: If you are not satisfied with the Service, you may request a full refund of your first paid charge within 30 calendar days of that charge. Send the request to hi@agentwinnie.ai from your account email; you do not need to justify it, though we welcome a reason. Refunds are not available for charges after the initial 30-day window, for annual plan renewals (after the initial period), or for any account found to be in violation of these Terms.

AI Visibility Guarantee: If, over the first 90 days of your paid subscription, your business is named in fewer than 1 in 10 of the tracked answers for your account, Agent Winnie will credit your account with one month of your plan's price (for annual plans, one twelfth of the annual price), applied automatically to your next invoice. "Tracked answers" means every answer that ChatGPT, Gemini, Claude or Perplexity returned in Agent Winnie's weekly customer-question checks and AI visibility checks for your account during those 90 days; a check that returned no answer is not counted. An answer names your business when it mentions the business by name. Being named in exactly 1 in 10 tracked answers, or more, does not qualify. If no tracked answers were recorded for your account in those 90 days, the guarantee applies. Agent Winnie sends you a 90-day report showing the count either way. The guarantee applies once per customer and business, requires an active subscription at day 90, and is not redeemable for cash. If you are billed through Shopify, the guarantee applies in the same way and the credit is issued through your Shopify billing. The weekly checks run automatically for your account; you don't need to switch anything on. Agent Winnie's weekly check records are the basis for determining eligibility.

Usage Credits: Credits are a one-time purchase that extend your plan's included usage. Credits are non-refundable, have no cash value, are not transferable between accounts, and expire 12 months after purchase. The 30-day first-charge refund above does not apply to credit purchases. Nothing in this section limits any refund right that applicable law gives you and that cannot be waived.

Price Changes: Agent Winnie reserves the right to modify subscription pricing upon 30 days' written notice to your registered email address. Your continued use of the Service after the price change takes effect constitutes your acceptance of the new pricing.

Stripe processes all payments. By subscribing, you also agree to Stripe's terms of service available at https://stripe.com/legal.`,
  },
  {
    title: "6. Google API Services",
    body: `Agent Winnie's use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements (https://developers.google.com/terms/api-services-user-data-policy).

Data We Access via Google APIs: When you connect your Google Business Profile, Agent Winnie accesses your business profile information, post history, review data, and performance metrics solely to provide the Service.

Restricted Use Commitment: Agent Winnie's access to Google user data is limited to the following uses:
(a) Providing the features and functionality of the Agent Winnie Service that you have explicitly requested;
(b) Improving the security of the Service and protecting against unauthorized access.

We do NOT:
• Sell Google user data to third parties;
• Use or transfer Google user data for advertising or ad targeting purposes;
• Allow humans to read your Google user data unless you have explicitly consented, it is necessary for security purposes, or we are required to do so by law;
• Use Google user data for any purpose other than the Service features described herein.

You may revoke Agent Winnie's access to your Google account at any time through your Google account security settings at https://myaccount.google.com/permissions. Revoking access will prevent certain Service features from functioning.`,
  },
  {
    title: "7. Acceptable Use",
    body: `You agree to use the Service only for lawful purposes and in accordance with these Terms. You agree NOT to use the Service to:

• Post, publish, or distribute content that is false, misleading, deceptive, defamatory, harassing, obscene, or otherwise objectionable;
• Submit inaccurate or fabricated business information, fake reviews, or misleading business descriptions;
• Violate any applicable federal, state, local, or international law or regulation;
• Impersonate any person or entity or misrepresent your affiliation with any person or entity;
• Spam, flood, or abuse AI search engines, Google Business Profile, or any other platform;
• Attempt to manipulate or game AI ranking systems in ways that violate those platforms' terms of service;
• Use the Service to engage in any form of automated abuse, scraping, or unauthorized data collection;
• Introduce viruses, malware, or other harmful code into the Service or connected systems;
• Attempt to gain unauthorized access to any part of the Service, other accounts, or connected systems;
• Resell, sublicense, or redistribute access to the Service without Agent Winnie's prior written consent.

Agent Winnie reserves the right to suspend or permanently terminate your account, without refund, if we determine in our sole discretion that you have violated these acceptable use provisions.`,
  },
  {
    title: "8. AI-Generated Content",
    body: `Agent Winnie uses the Anthropic Claude API to generate content on your behalf, including but not limited to business descriptions, promotional posts, FAQs, and other marketing materials ("Generated Content").

Ownership: Generated Content produced through your use of the Service is owned by you. Agent Winnie does not claim any intellectual property rights in Generated Content created for your business.

No Accuracy Guarantee: AI-generated content may contain errors, inaccuracies, outdated information, or content that is not suitable for your specific business context. Agent Winnie does not warrant the accuracy, completeness, or fitness for purpose of any Generated Content.

User Responsibility: You are solely responsible for reviewing all Generated Content before it is published, distributed, or otherwise used, unless you turn on Automatic Publishing (below), in which case you review it after publication as described there. Before publishing any Generated Content to your Google Business Profile or any other platform, you must verify that it accurately represents your business, complies with applicable platform policies, and does not contain false or misleading statements. Agent Winnie is not liable for any consequences arising from the publication of AI-generated content that you have not reviewed, including content published automatically at your choice.

Automatic Publishing: You can choose to let Agent Winnie publish Generated Content without your approval of each item (for example Google Business Profile posts, website posts, social media posts on accounts you connect, and replies to reviews), by turning on auto-approve and accepting the warning shown in the Service. Paid advertising is never published automatically without your approval of the budget. When automatic publishing is on: (a) you remain solely responsible for all content published on your accounts, including content Agent Winnie publishes for you; (b) you agree to review published content regularly, at least once a week, and to edit or remove anything inaccurate; (c) to the maximum extent permitted by law, and as further limited by Section 12, Agent Winnie is not liable for any loss, damage or claim arising from automatically published content; and (d) you can turn automatic publishing off at any time in the Service, which stops further automatic publishing but does not remove content already published. Agent Winnie keeps a record of when you turned automatic publishing on or off.

No Training on Your Data: Agent Winnie does not use your business data or Generated Content to train AI models. Data submitted to the Anthropic API is governed by Anthropic's usage policies.`,
  },
  {
    id: "ai-autopilot",
    title: "8A. AI-Generated Content and Autopilot",
    body: `AI Output: Agent Winnie uses artificial intelligence to research, write, design, schedule and publish content and to suggest or make changes on your behalf. AI output can be inaccurate, incomplete, out of date, inappropriate or not suited to your business, your industry or your audience. Agent Winnie does not warrant the accuracy, completeness, legality or fitness for purpose of any AI output.

Not Professional Advice: Nothing produced by the Service, including Generated Content, answers in the chat, research, ideas, ad plans and suggested claims, is legal, medical, financial, tax, investment or other professional advice. You should obtain your own professional advice before relying on it.

Autopilot: When you turn on Autopilot (also called auto-approve), you instruct Agent Winnie to publish content on your behalf without your review of each item, within the rules you set in the Service. This may include social media posts, website posts and pages, Google Business Profile posts and listing changes, replies to reviews, putting your monthly customer email in your own email platform as a draft (Agent Winnie never sends customer emails) and, where you have enabled it and set a monthly budget, starting and adjusting ad campaigns within that budget. Scheduled items are shown in the Service before they go out, and you can stop any of them during the stop window of up to 3 days, or turn Autopilot off at any time. Turning Autopilot off stops further automatic publishing but does not remove content already published.

Your Declaration: Before Autopilot turns on, you must accept a declaration in the Service confirming that you understand that Agent Winnie uses AI and that its output can be inaccurate, incomplete or inappropriate; that content will be published on your behalf without per-item review; that you are solely responsible for all content published from your accounts and for its compliance with applicable law, platform rules, the professional and advertising rules of your industry, and the rights of third parties; that you will review the facts and claims Agent Winnie uses about your business and keep them accurate; and that you can turn Autopilot off or stop any item at any time. Agent Winnie records your acceptance, including the time, the version of the declaration, your account and, where available, your IP address and browser. If the declaration changes, you will be asked to accept the new version.

Your Responsibility: You are solely responsible for all content published from your accounts, whether you published it yourself, approved it, or Agent Winnie published it on your behalf with Autopilot on, including its accuracy and its compliance with applicable law (including consumer protection, advertising, privacy and anti-spam law), the rules of each platform, the professional and advertising rules that apply to your industry, and the intellectual property and other rights of third parties.

Indemnity for Published Content: In addition to Section 13, you agree to defend, indemnify and hold harmless Agent Winnie and 18355355 Canada INC, and their officers, directors, employees and agents, from and against any claims, liabilities, damages, losses, fines, penalties, costs and expenses (including reasonable legal fees) arising out of or relating to content published from your accounts through the Service, including content published automatically with Autopilot on.

Limitation of Liability: To the maximum extent permitted by law, Agent Winnie's liability in connection with AI output and Autopilot is limited as set out in Section 12.`,
  },
  {
    id: "ad-accounts",
    title: "8B. Advertising Accounts",
    body: `Manager Access: To run ads for you, you give Agent Winnie access to your advertising account, for example by accepting a manager link request from Agent Winnie's Google Ads manager account, by giving Agent Winnie's business portfolio partner access to your Meta ad account, Facebook Page, dataset (pixel) and Instagram account in Meta Business Settings, or by signing in to the advertising platform. By doing so you authorize Agent Winnie to view the account and to create, change, pause and report on campaigns in it on your instructions, including the rules, budget limit and Autopilot settings you choose in the Service. Campaigns Agent Winnie builds start paused.

Your Account, Your Control: The advertising account stays yours. You can remove Agent Winnie's access at any time, in the Service or directly in the advertising platform. Removing access stops Agent Winnie from reading or changing the account; campaigns already in the account stay as they are, and any that are running keep running until you pause them.

Ad Spend: You pay the advertising platforms (such as Google and Meta) directly for all ad spend, under your own agreement with them. Agent Winnie does not collect, hold or mark up your ad spend, and Agent Winnie's subscription fees do not include it. You are responsible for your account's billing, for the ads run from it, and for complying with each platform's advertising policies.`,
  },
  {
    title: "9. Referral Program",
    body: `Agent Winnie offers a referral partner program ("Program") that allows eligible participants to earn commissions by referring new paying customers.

Commission Rate: Approved referral partners earn a 30% recurring commission on the net subscription fees paid by referred customers for the duration of those customers' active subscriptions.

Eligibility: The Program is open to individuals and entities who have a valid Agent Winnie account and have been approved as referral partners. Self-referrals — including referring yourself, a business you own or control, or immediate family members residing in the same household — are strictly prohibited and will result in forfeiture of all commissions and termination from the Program.

Commission Termination: Commissions cease when a referred customer's subscription is cancelled or lapses. No further commissions will be paid after cancellation, regardless of any future reactivation by the referred customer.

No Clawbacks: Commissions that have already been paid out will not be clawed back due to a subsequent cancellation by a referred customer, except in cases of fraud, dispute, or chargeback.

Program Abuse: Agent Winnie reserves the right, in its sole discretion, to terminate any partner's participation in the Program, withhold unpaid commissions, and pursue legal remedies in cases of fraud, misrepresentation, spam, self-referral, or any other abuse of the Program.

Program Modifications: Agent Winnie reserves the right to modify or discontinue the Program at any time upon 30 days' written notice. Changes will not affect commissions already earned on existing referred customers prior to the notice date.`,
  },
  {
    title: "10. Intellectual Property",
    body: `Platform Ownership: The Agent Winnie platform, software, website, brand, trademarks, service marks, logos, and all underlying technology (collectively, "Agent Winnie IP") are owned by Agent Winnie and are protected by applicable intellectual property laws. You receive no ownership interest in Agent Winnie IP by virtue of these Terms or your use of the Service.

License to Use: Subject to your compliance with these Terms and payment of applicable fees, Agent Winnie grants you a limited, non-exclusive, non-transferable, revocable license to access and use the Service for your internal business purposes.

Restrictions: You may not: (a) copy, modify, adapt, or create derivative works of the Agent Winnie platform; (b) reverse-engineer, decompile, or disassemble any part of the Service; (c) use any Agent Winnie trademarks or branding without prior written authorization; or (d) resell or sublicense access to the Service.

Your Content: You retain all rights to the business information, logos, images, and other materials you provide to Agent Winnie ("Your Content"). You grant Agent Winnie a limited license to use, process, and display Your Content solely as necessary to provide the Service. You represent and warrant that you own or have the necessary rights to Your Content.`,
  },
  {
    title: "11. Disclaimers",
    body: `THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.

No Guarantee of Rankings or Results: Agent Winnie does not guarantee any specific rankings, placements, mentions, citation frequency, traffic levels, leads, or revenue outcomes. AI search engines (including ChatGPT, Claude, Gemini, Perplexity, Google AI Overviews, and Microsoft Copilot) operate independently and their algorithms, ranking criteria, and output are entirely outside Agent Winnie's control. Results vary by business, industry, location, competition, and AI platform behavior, which may change at any time without notice.

No Affiliation: Agent Winnie is an independent company. We are not affiliated with, endorsed by, sponsored by, or in any way officially connected with OpenAI (ChatGPT), Anthropic (Claude), Google LLC (Gemini, Google AI), Microsoft Corporation (Copilot), or Perplexity AI. All product names and trademarks are the property of their respective owners.

Third-Party Services: The Service integrates with third-party platforms and APIs. Agent Winnie is not responsible for the availability, accuracy, or policies of any third-party service.`,
  },
  {
    title: "12. Limitation of Liability",
    body: `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW:

(a) IN NO EVENT SHALL AGENT WINNIE, ITS OFFICERS, DIRECTORS, EMPLOYEES, AGENTS, OR LICENSORS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, LOSS OF REVENUE, LOSS OF DATA, LOSS OF GOODWILL, OR COST OF SUBSTITUTE SERVICES, EVEN IF AGENT WINNIE HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

(b) AGENT WINNIE'S TOTAL CUMULATIVE LIABILITY ARISING OUT OF OR RELATED TO THESE TERMS OR YOUR USE OF THE SERVICE, WHETHER IN CONTRACT, TORT (INCLUDING NEGLIGENCE), STRICT LIABILITY, OR OTHERWISE, SHALL NOT EXCEED THE TOTAL FEES ACTUALLY PAID BY YOU TO AGENT WINNIE IN THE THREE (3) CALENDAR MONTHS IMMEDIATELY PRECEDING THE EVENT GIVING RISE TO THE CLAIM.

(c) THE LIMITATIONS IN THIS SECTION APPLY REGARDLESS OF THE FORM OF ACTION AND WHETHER SUCH LIABILITY ARISES IN CONTRACT, TORT, STATUTE, OR ANY OTHER LEGAL THEORY.

Some jurisdictions do not allow the exclusion or limitation of certain damages. In such jurisdictions, Agent Winnie's liability is limited to the greatest extent permitted by applicable law.`,
  },
  {
    title: "13. Indemnification",
    body: `You agree to defend, indemnify, and hold harmless Agent Winnie and its officers, directors, employees, agents, licensors, and service providers from and against any claims, liabilities, damages, judgments, awards, losses, costs, expenses, or fees (including reasonable attorneys' fees) arising out of or relating to: (a) your violation of these Terms; (b) Your Content or your use of the Service; (c) your violation of any third party's rights, including intellectual property rights or privacy rights; (d) any content you publish through the Service; or (e) your violation of any applicable law or regulation.

Agent Winnie reserves the right to assume exclusive control of any matter subject to indemnification by you, at your expense. You agree to cooperate with Agent Winnie's defense of any such claim.`,
  },
  {
    title: "14. Governing Law",
    body: `Agent Winnie is operated by 18355355 Canada INC. These Terms shall be governed by and construed in accordance with the laws of the Province of Ontario and the federal laws of Canada applicable there, without regard to conflict of law principles. To the extent any dispute is not subject to arbitration as set forth in Section 15, you consent to the exclusive jurisdiction of the courts of the Province of Ontario, sitting in Ottawa. If you are a consumer, nothing in these Terms removes the mandatory consumer protections of the country where you live.`,
  },
  {
    title: "15. Dispute Resolution — Binding Arbitration",
    body: `PLEASE READ THIS SECTION CAREFULLY. IT AFFECTS YOUR LEGAL RIGHTS, INCLUDING YOUR RIGHT TO FILE A LAWSUIT IN COURT.

Agreement to Arbitrate: You and Agent Winnie agree that any dispute, claim, or controversy arising out of or relating to these Terms or your use of the Service (collectively, "Disputes") shall be resolved exclusively by binding individual arbitration under the Arbitration Act, 1991 (Ontario), administered by the ADR Institute of Canada under its arbitration rules, seated in Ottawa, Ontario, rather than in a court of law. Where the law of your country does not allow a binding arbitration agreement with a consumer, this section does not apply to you.

Class Action Waiver: YOU AND AGENT WINNIE EACH WAIVE THE RIGHT TO PARTICIPATE IN A CLASS ACTION LAWSUIT OR CLASS-WIDE ARBITRATION. All Disputes must be brought in the parties' individual capacities, not as a plaintiff or class member in any purported class, collective, or representative proceeding.

Exceptions: Notwithstanding the foregoing, either party may seek injunctive or other equitable relief in a court of competent jurisdiction to protect intellectual property rights or prevent irreparable harm. Either party may also bring individual claims in small claims court if eligible.

Arbitration Procedures: The arbitration will be conducted in English. The arbitrator shall have the authority to award any remedy that would be available in court on an individual basis. The arbitrator's decision shall be final and binding and may be entered as a judgment in any court of competent jurisdiction.

Opt-Out: You may opt out of this arbitration agreement within 30 days of first accepting these Terms by sending written notice to legal@agentwinnie.ai with the subject line "Arbitration Opt-Out." Opting out will not affect any other provision of these Terms.`,
  },
  {
    title: "16. Changes to Terms",
    body: `Agent Winnie reserves the right to modify these Terms at any time. For material changes, we will provide at least 14 days' advance notice by sending an email to your registered email address and/or by posting a prominent notice on the Agent Winnie platform. The effective date of any changes will be clearly indicated.

If you do not agree to the revised Terms, you must discontinue your use of the Service before the effective date. Your continued use of the Service after the effective date of any changes constitutes your acceptance of the revised Terms.

Non-material changes (such as typographical corrections, formatting updates, or clarifications that do not alter your rights or obligations) may be made without advance notice.`,
  },
  {
    title: "17. Contact",
    body: `If you have any questions, concerns, or requests regarding these Terms of Service, please contact us at:

Email: hi@agentwinnie.ai
Website: https://agentwinnie.ai

Mailing address:
18355355 Canada INC (Agent Winnie)
1000 Innovation Drive, Suite 500
Kanata, ON K2K 3E7
Canada`,
  },
]

export default function TermsPage() {
  return (
    <V3Page>
      <Frame top>
      <Section flush>
      <div className="rd3">
        <h1 className="v3-h1 v3-h1--md">Terms of Service</h1>
        <p className="lgl3-updated" style={{ marginBottom: 32 }}>Last updated: December 6, 2026</p>

        <p className="lgl3-note">
          These Terms of Service govern your access to and use of the Agent Winnie platform. By creating an account or using the Service, you agree to be bound by these Terms. Please read them carefully.
        </p>

        {sections.map((s) => (
          <div key={s.title} className="lgl3-sec" id={"id" in s ? s.id : undefined}>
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
