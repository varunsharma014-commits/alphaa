import Link from "next/link"
import type { PostMeta } from "./types"

export const meta: PostMeta = {
  slug: "how-medical-practices-get-recommended-by-ai",
  title: "How Medical Practices Get Recommended by AI",
  description:
    "How medical practices get recommended by AI: the hospital, board and association pages ChatGPT cites, physician bios, schema, and HIPAA-safe review replies.",
  subtitle:
    "Medical practices get recommended by AI when credible pages agree on who their physicians are, what they treat and where they see patients: association and board profiles, hospital rosters and the practice's own site.",
  date: "2026-12-01",
  updated: "2026-12-01",
  readMins: 6,
  tag: "Industry",
  kind: "industry",
  keyphrase: "how medical practices get recommended by ai",
  takeaways: [
    "An MGMA-published analysis of 33,340 ChatGPT citations found hospital rosters and specialty associations carried 49.6% of the cited surface.",
    "In that analysis, review sites were 3.8% of citations combined, so reviews persuade patients more than they supply AI sources.",
    "Practice websites still shape how a practice is described, so physician bios need credentials, fellowships and specific conditions treated.",
    "Schema.org has Physician and MedicalClinic types with medicalSpecialty, availableService and a usNPI field for U.S. providers.",
    "Never confirm a patient relationship in a review reply; HHS settled with a practice that disclosed patient details responding to reviews.",
  ],
  sources: [
    {
      title: "Where ChatGPT gets its answers",
      publisher: "MGMA",
      url: "https://www.mgma.com/articles/where-chatgpt-gets-its-answers",
    },
    {
      title: "Physician - Schema.org Type",
      publisher: "Schema.org",
      url: "https://schema.org/Physician",
    },
    {
      title: "MedicalClinic - Schema.org Type",
      publisher: "Schema.org",
      url: "https://schema.org/MedicalClinic",
    },
    {
      title: "Guidelines for representing your business on Google - Google Business Profile Help",
      publisher: "Google Help",
      url: "https://support.google.com/business/answer/3038177",
    },
    {
      title:
        "HHS Civil Rights Office Enters Settlement with Dental Practice Over Disclosures of Patients’ Protected Health Information",
      publisher: "U.S. Department of Health and Human Services",
      url: "https://www.hhs.gov/hipaa/for-professionals/compliance-enforcement/agreements/new-vision/index.html",
    },
    {
      title: "Creating Helpful, Reliable, People-First Content",
      publisher: "Google Search Central",
      url: "https://developers.google.com/search/docs/fundamentals/creating-helpful-content",
    },
  ],
}

const ext = { target: "_blank", rel: "noopener" } as const

export function Body() {
  return (
    <div className="article-prose">
      <p>
        <strong>Short answer:</strong> Medical practices get recommended by AI when the pages AI assistants trust
        agree on who your physicians are, what they treat and where they practice. That means current specialty
        association and state board profiles, accurate hospital rosters, and a practice website with detailed physician
        bios. Start by auditing those profiles, not by buying more directory listings.
      </p>

      <p>
        This guide is for independent and group practices: family medicine, internal medicine, pediatrics,
        dermatology, cardiology, orthopedics and other specialties. It is general marketing information, not legal
        or compliance advice. Dentists, chiropractors, physical therapists and med spas have their own guides,
        linked at the end.
      </p>

      <h2>What do patients ask AI about doctors and medical practices?</h2>
      <p>
        Patients ask AI assistants the same things they used to type into a search bar, only longer and more specific.
        Typical questions name a condition, a location and a constraint, such as &quot;dermatologist near me who does
        Mohs surgery&quot;, &quot;family doctor accepting new patients in Plano who takes Aetna&quot; or &quot;best
        knee surgeon in Denver for ACL repair&quot;.
      </p>
      <p>
        Each of those questions forces the assistant to find a page that states the specialty, the procedure, the
        location, and sometimes insurance or new-patient status. If no page it trusts says your practice does Mohs
        surgery, it cannot name you for that question, however good your surgeons are. Our guide on{" "}
        <Link href="/blog/ai-near-me-searches">how &quot;near me&quot; searches work in AI</Link> explains why
        location facts carry so much weight.
      </p>

      <h2>Where does ChatGPT get its answers about medical practices?</h2>
      <p>
        ChatGPT draws most of its medical-practice citations from pages that are not the practice&apos;s own website,
        led by hospital staff rosters and specialty-association pages. An{" "}
        <a href="https://www.mgma.com/articles/where-chatgpt-gets-its-answers" {...ext}>
          analysis published by MGMA in June 2026
        </a>{" "}
        looked at 33,340 ChatGPT citation events from 4,950 patient-style questions about 200 practices in 20 U.S.
        metros and 10 specialties. Its main findings:
      </p>
      <ul>
        <li>
          <strong>Hospital rosters and specialty associations</strong> together carried 49.6% of the cited surface.
        </li>
        <li>
          <strong>Specialty-association and board credentialing pages</strong> alone carried 22.1%, more than all
          national directories combined (8.3%).
        </li>
        <li>
          <strong>State medical board profiles</strong> carried 5.1%, and more for primary care than for
          subspecialties.
        </li>
        <li>
          <strong>Review aggregators</strong> carried 3.8% combined.
        </li>
        <li>
          <strong>Practice-owned websites</strong> were about 23% overall, ranging from single digits in cardiology
          to around 30% in dermatology and plastic surgery.
        </li>
      </ul>
      <p>
        Read it with its caveats. The research was run by Halcy, a commercial service, on ChatGPT only, in May 2026,
        and the authors call it correlational. Gemini, Claude and Perplexity may lean on different sources. Still, the
        direction matches how AI search works generally: assistants prefer independent pages that confirm a fact over
        a business describing itself. Our guide to{" "}
        <Link href="/blog/what-sources-do-ai-engines-cite">what sources AI engines cite</Link> covers the wider
        pattern.
      </p>

      <h2>Which profiles should a medical practice fix first?</h2>
      <p>
        Fix the profiles that describe your physicians on someone else&apos;s site first, starting with specialty
        associations and the state medical board, because they are free to correct and AI assistants repeat them.
        Work through them in this order.
      </p>
      <ol>
        <li>
          <strong>Specialty board and society directories.</strong> Check your board certification listing and every
          society directory you qualify for. Confirm current credentials, fellowships and, above all, the current
          practice address.
        </li>
        <li>
          <strong>State medical board profile.</strong> Look up each physician the way a patient would. Whatever the
          board shows publicly is a source AI treats as authoritative.
        </li>
        <li>
          <strong>Hospital and health-system rosters.</strong> If your physicians have privileges or an academic
          affiliation, make sure the roster lists the right practice, location and phone number.
        </li>
        <li>
          <strong>Old employer bio pages.</strong> When a physician joins from another group, ask the previous
          employer to update or remove their bio. A stale page keeps feeding the old address to AI.
        </li>
        <li>
          <strong>Local &quot;Top Doctors&quot; issues.</strong> If your city magazine runs one, find out when
          nominations open. The MGMA analysis says the window often closes six to nine months before publication.
        </li>
        <li>
          <strong>Google Business Profile and Bing Places.</strong> Keep name, address, phone, hours and categories
          identical to your website. Our guide to{" "}
          <Link href="/blog/directory-listings-nap-citations-ai-search">directory listings and NAP consistency</Link>{" "}
          explains why mismatches hurt.
        </li>
      </ol>
      <p>
        A stale address is the most common error this work turns up, and it is also the easiest to fix. Our guide on{" "}
        <Link href="/blog/fix-wrong-ai-information-about-your-business">fixing wrong AI information</Link> walks
        through correcting it at the source.
      </p>

      <h2>Should each physician have their own Google Business Profile?</h2>
      <p>
        Individual practitioners can have their own Google Business Profile in addition to the practice profile,
        according to Google&apos;s{" "}
        <a href="https://support.google.com/business/answer/3038177" {...ext}>
          guidelines for representing your business
        </a>
        , which name doctors as an example and have a separate section of rules for individual practitioners. Read
        that section before creating one, and do not create more than one profile per location for the practice
        itself.
      </p>
      <p>
        For a solo practice, one profile is usually enough. For a group, practitioner profiles help when patients
        search for a physician by name. Keep categories narrow and accurate, and keep the address identical to the
        board and association listings, because conflicting addresses are what confuse assistants. Our guide to{" "}
        <Link href="/blog/google-business-profile-ai-answers">Google Business Profile and AI answers</Link> covers
        the fields that matter most.
      </p>

      <h2>What should physician bio pages say for AI to recommend them?</h2>
      <p>
        Physician bio pages should state specific, checkable facts: board certifications, fellowship training,
        hospital affiliations, the conditions and procedures each physician treats, languages spoken, and which
        locations they see patients at. The MGMA analysis gives an example from a single &quot;mole removal in
        Phoenix&quot; query: one practice was described with its fellowship-trained Mohs surgeons by name, while a
        comparable practice got a generic line, and the visible difference was what each website said.
      </p>
      <p>
        Write one page per physician and one page per major service, and link them to each other. A procedure page
        should say who performs it, at which location, and what a patient should expect, in plain language.
        Google&apos;s guidance on{" "}
        <a href="https://developers.google.com/search/docs/fundamentals/creating-helpful-content" {...ext}>
          helpful, reliable, people-first content
        </a>{" "}
        asks for clear authorship and expertise, which health content needs more than most. Our guides to{" "}
        <Link href="/blog/eeat-author-bios-ai-search">author bios and E-E-A-T</Link> and{" "}
        <Link href="/blog/service-page-for-ai-search">service pages for AI search</Link> show the structure.
      </p>
      <p>
        Also state practical facts patients filter on: insurance plans accepted, whether each physician is taking new
        patients, telehealth availability and office hours. Update them when they change, because an outdated
        &quot;accepting new patients&quot; line sends patients to the wrong place.
      </p>

      <h2>What structured data should a medical practice add?</h2>
      <p>
        A medical practice should add schema.org structured data that names the practice type, its specialties and
        its physicians, so assistants can read those facts without guessing. These are the types and properties that
        fit most practices.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Schema type</th>
              <th>Use it for</th>
              <th>Key properties</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>MedicalClinic</td>
              <td>The practice and each location</td>
              <td>medicalSpecialty, availableService, address, openingHours, telephone</td>
            </tr>
            <tr>
              <td>Physician</td>
              <td>Each physician&apos;s bio page</td>
              <td>medicalSpecialty, hospitalAffiliation, usNPI, availableService</td>
            </tr>
            <tr>
              <td>FAQPage content</td>
              <td>Common patient questions on service pages</td>
              <td>Question and answer pairs written in plain language</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Schema.org defines{" "}
        <a href="https://schema.org/Physician" {...ext}>
          Physician
        </a>{" "}
        as an individual physician or a physician&apos;s office, and it includes a usNPI property for the 10-digit
        National Provider Identifier, which is a strong identity signal for U.S. providers.{" "}
        <a href="https://schema.org/MedicalClinic" {...ext}>
          MedicalClinic
        </a>{" "}
        carries medicalSpecialty and availableService. Mark up only what the page visibly says. Our guide to{" "}
        <Link href="/blog/schema-markup-for-ai-search">schema markup for AI search</Link> covers the setup.
      </p>

      <h2>How should a practice handle reviews without breaking HIPAA?</h2>
      <p>
        Reply to reviews without confirming that the reviewer is a patient or mentioning anything about their care,
        because disclosing patient information in a public reply can violate HIPAA. The U.S. Department of Health
        and Human Services{" "}
        <a
          href="https://www.hhs.gov/hipaa/for-professionals/compliance-enforcement/agreements/new-vision/index.html"
          {...ext}
        >
          settled with a dental practice
        </a>{" "}
        that disclosed patient health information while responding to online reviews; it paid $23,000 and agreed to a
        corrective action plan.
      </p>
      <p>
        A safe reply thanks the person, states your general policy and invites them to call the office, without
        repeating any detail. Ask patients for reviews consistently, and never offer anything in exchange. Reviews
        matter for the patient deciding between practices that an assistant has already named, even if, by the MGMA
        numbers, review sites are a small share of what ChatGPT cites. Our guide to{" "}
        <Link href="/blog/google-reviews-ai-visibility">Google reviews and AI visibility</Link> explains the balance.
      </p>

      <h2>What should a medical practice do in its first 30 days?</h2>
      <p>
        In the first 30 days, find out what AI says about your practice, then correct the off-site profiles before
        rewriting your website. A practical order looks like this.
      </p>
      <ol>
        <li>
          <strong>Week 1: check the answers.</strong> Ask ChatGPT, Gemini, Claude and Perplexity five questions a new
          patient would ask, and note who is named and which pages are cited.
        </li>
        <li>
          <strong>Week 2: fix credential profiles.</strong> Update board, society and state board profiles for every
          physician, and request changes to hospital rosters and old employer bios.
        </li>
        <li>
          <strong>Week 3: rebuild bios and service pages.</strong> Add credentials, conditions treated, locations,
          insurance and new-patient status, plus Physician and MedicalClinic markup.
        </li>
        <li>
          <strong>Week 4: align listings and reviews.</strong> Match Google, Bing and Apple listings to the website,
          and set up a HIPAA-safe review reply template.
        </li>
      </ol>
      <p>
        Agent Winnie can take on the parts that live on your website and listings. It asks ChatGPT, Gemini, Claude and
        Perplexity your patients&apos; questions every week, flags wrong facts, checks your name, address and phone on
        the profiles AI reads, and drafts bio, service page and schema fixes for you to approve before anything is
        published. It cannot edit board or association records for you, and it does not promise any result. The{" "}
        <Link href="/start">free 60-second AI check</Link> shows what the assistants say about your practice today.
      </p>
      <p>
        For related specialties, see how{" "}
        <Link href="/blog/how-dentists-get-recommended-by-ai">dentists</Link>,{" "}
        <Link href="/blog/how-chiropractors-get-recommended-by-ai">chiropractors</Link> and{" "}
        <Link href="/blog/how-physical-therapists-get-recommended-by-ai">physical therapists</Link> get recommended
        by AI.
      </p>

      <h2>What else do practice managers ask about AI recommendations?</h2>

      <h3>Will paying for premium directory listings get my practice recommended by ChatGPT?</h3>
      <p>
        Not reliably, because national directories were a small share of what ChatGPT cited in the MGMA analysis.
        Free fixes to board, association and hospital profiles reached a larger share of citations in that data.
      </p>

      <h3>Should we write blog posts about medical conditions?</h3>
      <p>
        Only if a named physician writes or reviews them and they reflect what your practice actually treats. AI
        assistants often ground general health answers in government and academic sources, so condition explainers
        work best tied to your own services and locations.
      </p>

      <h3>Does listing accepted insurance help AI recommendations?</h3>
      <p>
        Yes, it helps whenever patients include insurance in their question, because the assistant needs a page that
        states it. List plans by name on your website, keep the list current, and match it to your directory
        profiles.
      </p>

      <h3>How long until AI assistants pick up corrected information?</h3>
      <p>
        There is no fixed timeline, because each assistant refreshes its sources on its own schedule. Corrections to
        pages that assistants search live can show up sooner than facts the model learned in training, so check the
        answers again every few weeks.
      </p>

      <h3>Can a medical practice pay to be recommended by ChatGPT?</h3>
      <p>
        No, you cannot buy a place in ChatGPT&apos;s regular answers. ChatGPT Ads exist as a separate, labeled
        product, but organic recommendations depend on the public information the assistant finds about your
        practice.
      </p>
    </div>
  )
}
