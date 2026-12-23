import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { HairlineRule } from '../components/motion/HairlineRule';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { usePageTransition } from '../components/PageTransition';
import { ASK_STUDIO } from '../data/askStudioData';

export function PrivacyPage() {
  useDocumentMeta(
    'Privacy Policy — ASK Architectural Studio',
    'Privacy notice describing personal data collection, retention, international transfers, and user rights for ASK Architectural Studio.',
    '/privacy'
  );
  const { transitionTo } = usePageTransition();

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-4xl mx-auto space-y-8">
          <div>
            <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3">
              Legal &amp; Privacy Notice · Version 1.0
            </div>
            <h1 className="font-display text-5xl sm:text-6xl leading-[0.96] mb-4">Privacy Policy</h1>
            <p className="font-mono-arch text-xs text-[#77746E]">
              Last updated: 23 December 2026 · Draft baseline pending confirmation by legal counsel
            </p>
          </div>

          <HairlineRule />

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">1. Who We Are (Data Fiduciary / Controller)</h2>
            <p>
              <strong>{ASK_STUDIO.name}</strong> (Est. {ASK_STUDIO.established}), associated with Dhar, Madhya Pradesh, and delivering
              architectural projects in Bilaspur, Chhattisgarh, India. Registered legal entity details, official address, and
              Grievance Officer / Data Protection contact must be confirmed before commercial launch:
            </p>
            <ul className="list-disc pl-6 space-y-1 text-[#77746E]">
              <li>Office Address: {ASK_STUDIO.addressPlaceholder}</li>
              <li>Privacy / Grievance Email: {ASK_STUDIO.emailPlaceholder}</li>
              <li>Telephone: {ASK_STUDIO.phonePlaceholder}</li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">2. Personal Data We Collect &amp; Purposes</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Project Enquiries (`/contact`):</strong> Full name, email address, optional phone/organisation, project
                location, service category, scope/stage, and project message. Processed solely to respond to your enquiry
                (consent / pre-contractual request).
              </li>
              <li>
                <strong>Data Subject Requests (`/data-request`):</strong> Name, email, jurisdiction, and request details.
                Processed solely to fulfill statutory privacy rights and maintain an audit record.
              </li>
              <li>
                <strong>Administrator Accounts (`/admin`, local CMS server only):</strong> Admin email, Argon2id/scrypt
                password hash, optional TOTP MFA secret, server-side session metadata (IP address, browser user agent, expiry),
                and security audit events.
              </li>
              <li>
                <strong>Browser Preferences:</strong> Theme mode, reduced-motion preference, and privacy consent state stored
                locally in your browser.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">3. Third-Party Services &amp; Cross-Border Transfers</h2>
            <p>
              Depending on deployment, standard HTTP requests may reach the following third-party providers (which may receive
              your IP address and browser metadata outside India):
            </p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>GitHub Pages</strong> (static web hosting, when deployed via GitHub Actions).</li>
              <li><strong>Google Fonts</strong> (`fonts.googleapis.com` / `fonts.gstatic.com` — typography delivery).</li>
              <li><strong>OpenStreetMap</strong> (`tile.openstreetmap.org` — interactive map tiles on `/locations`).</li>
              <li><strong>Google Maps</strong> (external link opened only when a user clicks Directions).</li>
            </ul>
            <p className="text-xs text-[#77746E]">
              We do not sell personal data and do not embed advertising trackers or behavioral analytics SDKs.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">4. Retention &amp; Security</h2>
            <p>
              Enquiry records and privacy request logs are intended to be retained only as long as necessary to address the
              request or meet legal obligations (recommended default: up to 12–24 months unless converted into a client contract).
              Technical safeguards include Argon2id/scrypt password hashing, optional TOTP MFA, server-side revocable sessions,
              CSRF tokens, Content Security Policy headers, upload signature checks, and redacted security audit logs.
              No system is immune to all risks; please avoid submitting sensitive personal identification numbers via the enquiry form.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">5. Your Privacy Rights</h2>
            <p>
              Depending on your jurisdiction — including India&apos;s <strong>DPDP Act 2023 &amp; DPDP Rules 2025</strong>,
              the <strong>EU/UK GDPR</strong>, and <strong>California CCPA/CPRA</strong> — you may have the right to request
              access, correction, erasure, consent withdrawal, portability (where applicable), and grievance redressal.
            </p>
            <button
              type="button"
              onClick={() => transitionTo('/data-request')}
              className="bg-[#242421] text-[#F4F2ED] px-5 py-3 font-mono-arch text-xs uppercase tracking-[0.14em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
            >
              Submit a Privacy / Data Request →
            </button>
          </section>

          <section className="space-y-2 text-xs text-[#77746E] border-t border-[#242421]/15 pt-5">
            <p>
              <strong>Legal Disclaimer:</strong> This notice is a technical compliance baseline and does not constitute legal
              advice or formal regulatory certification. Have qualified counsel review applicability of DPDP Rules phased
              commencement dates, CERT-In 2022 Directions, GDPR/UK GDPR, CCPA/CPRA, and local architectural practice rules
              prior to live public operations.
            </p>
          </section>
        </div>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
