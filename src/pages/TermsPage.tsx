import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { HairlineRule } from '../components/motion/HairlineRule';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { ASK_STUDIO } from '../data/askStudioData';

export function TermsPage() {
  useDocumentMeta(
    'Terms & Conditions — ASK Architectural Studio',
    'Terms of use covering intellectual property, representative architectural visuals, blueprints, and acceptable use.',
    '/terms'
  );

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-4xl mx-auto space-y-8">
          <div>
            <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3">
              Legal Terms · Version 1.0
            </div>
            <h1 className="font-display text-5xl sm:text-6xl leading-[0.96] mb-4">Terms &amp; Conditions</h1>
            <p className="font-mono-arch text-xs text-[#77746E]">
              Last updated: 23 December 2026 · Requires legal counsel review before commercial deployment
            </p>
          </div>

          <HairlineRule />

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">1. Website Purpose &amp; Representative Content</h2>
            <p>
              This website showcases architectural design, planning, 3D visualisation, and structural planning services offered
              by <strong>{ASK_STUDIO.name}</strong>. Certain renders, 3D massing studies, and sample floor plans are marked
              as representative architectural visuals for illustration only and are not construction-ready contract documents.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">2. Intellectual Property</h2>
            <p>
              All original designs, drawings, blueprints, 3D models, imagery, typography layouts, and source code presented
              on this website are protected under applicable intellectual property laws (including India&apos;s Copyright Act,
              1957 and Trade Marks Act, 1999). Downloaded blueprint sheets designated for review may not be reproduced,
              redistributed, or used for construction without written studio authorisation.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">3. Acceptable Use</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Do not attempt unauthorised access, credential guessing, scanning, or disruption of the website or APIs.</li>
              <li>Do not upload malicious, unlawful, executable, or third-party-owned files without permission.</li>
              <li>Do not submit false or automated spam enquiries.</li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#242421]/85">
            <h2 className="font-display text-3xl">4. Technical Disclaimer &amp; External Links</h2>
            <p>
              Links to third-party services (such as Google Maps) are provided for convenience; ASK Architectural Studio is
              not responsible for external websites&apos; availability, content, or privacy practices. Map coordinates and
              project descriptions should be verified independently prior to site visits or legal reliance.
            </p>
          </section>

          <section className="space-y-2 text-xs text-[#77746E] border-t border-[#242421]/15 pt-5">
            <p>
              Governing law and competent court jurisdiction placeholder: <em>India — exact state/district court to be confirmed by {ASK_STUDIO.name} and legal counsel.</em>
            </p>
          </section>
        </div>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
