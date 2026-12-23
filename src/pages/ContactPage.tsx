import { FormEvent, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { safeParseJson } from '../lib/security';
import { ASK_SERVICES, ASK_STUDIO } from '../data/askStudioData';
import { usePageTransition } from '../components/PageTransition';

const BUDGET_OPTIONS = ['Not sure', 'Concept & Planning', 'Full Architectural & Structural Scope'];

export function ContactPage() {
  useDocumentMeta(
    'Contact — ASK Architectural Studio',
    'Contact ASK Architectural Studio for residential, commercial, bungalow, 3D visualisation, and structural planning enquiries.',
    '/contact'
  );
  const lenisRef = useLenis(!prefersReducedMotion());
  const { transitionTo } = usePageTransition();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [enquiryType, setEnquiryType] = useState(ASK_SERVICES[0].title);
  const [projectLocation, setProjectLocation] = useState('');
  const [budget, setBudget] = useState(BUDGET_OPTIONS[0]);
  const [message, setMessage] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ mode: 'server' | 'offline'; ref?: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please provide brief details about your project (at least 10 characters).');
      return;
    }
    if (!consentGiven) {
      setError('Please confirm consent for ASK Architectural Studio to process this enquiry.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          organisation: organisation.trim(),
          enquiryType,
          projectLocation: projectLocation.trim(),
          budget,
          message: message.trim(),
          consentGiven,
        }),
      });
      if (res.ok) {
        const json = await safeParseJson<{ referenceId?: string }>(res);
        setSubmitResult({ mode: 'server', ref: json?.referenceId });
      } else if (res.status === 404 || res.status === 405 || res.status >= 500) {
        setSubmitResult({ mode: 'offline' });
      } else {
        const json = await safeParseJson<{ error?: string }>(res);
        setError(json?.error || `Submission failed (${res.status}).`);
      }
    } catch {
      setSubmitResult({ mode: 'offline' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Contact"
            items={[
              { label: 'Enquiries & Studio', path: '/contact' },
              { label: 'Site Map & Directions', path: '/locations' },
            ]}
          />
          <SplitLines
            lines={['Project Enquiries']}
            as="div"
            triggerOnScroll={false}
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
          />
          <SplitLines
            lines={['Contact ASK Architectural Studio']}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-5xl sm:text-6xl md:text-7xl leading-[0.95] mb-6"
          />
          <SplitWords
            text="Share your plot location, project category, and planning requirements to start a conversation."
            triggerOnScroll={false}
            className="max-w-2xl text-base text-[#77746E] leading-relaxed mb-12"
          />

          <HairlineRule className="mb-14" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 mb-12">
            <div className="lg:col-span-5 space-y-8">
              <div>
                <div className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[#77746E] mb-2">
                  Studio Information
                </div>
                <p className="font-display text-2xl">{ASK_STUDIO.name}</p>
                <p className="text-sm text-[#77746E] mt-1">
                  Established {ASK_STUDIO.established} · {ASK_STUDIO.industry}
                </p>
              </div>

              <HairlineRule />

              <div className="space-y-4 text-sm">
                <div>
                  <div className="font-mono-arch text-[11px] uppercase text-[#77746E] mb-1">
                    Email (Placeholder — To Be Confirmed)
                  </div>
                  <div className="text-[#242421]">{ASK_STUDIO.emailPlaceholder}</div>
                </div>
                <div>
                  <div className="font-mono-arch text-[11px] uppercase text-[#77746E] mb-1">
                    Phone (Placeholder — To Be Confirmed)
                  </div>
                  <div className="text-[#242421]">{ASK_STUDIO.phonePlaceholder}</div>
                </div>
                <div>
                  <div className="font-mono-arch text-[11px] uppercase text-[#77746E] mb-1">
                    Office Location (To Be Verified)
                  </div>
                  <div className="text-[#242421]">{ASK_STUDIO.addressPlaceholder}</div>
                  <div className="text-xs text-[#77746E] mt-1">
                    Projects across Bilaspur, Chhattisgarh
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              {submitResult ? (
                <div className="bg-[#D9D5CD] border border-[#242421]/20 p-8 md:p-10">
                  <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#242421] mb-3">
                    {submitResult.mode === 'server' ? 'Enquiry Received' : 'Enquiry Validated (Static Mode)'}
                  </div>
                  <h2 className="font-display text-3xl md:text-4xl mb-4">
                    Thank you, {fullName.trim()}
                  </h2>
                  {submitResult.mode === 'server' ? (
                    <p className="text-sm text-[#242421]/80 leading-relaxed mb-6">
                      Your enquiry for <strong>{enquiryType}</strong> has been securely stored on the studio server. Reference ID:{' '}
                      <strong className="font-mono-arch">{submitResult.ref}</strong>.
                    </p>
                  ) : (
                    <p className="text-sm text-[#242421]/80 leading-relaxed mb-6">
                      Your enquiry for <strong>{enquiryType}</strong> passed validation, but this static deployment has no live backend endpoint, so nothing was transmitted. Connect a verified studio mailbox or backend service before launch.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setSubmitResult(null)}
                    className="bg-[#242421] text-[#F4F2ED] px-6 py-3 font-mono-arch text-xs tracking-[0.16em] uppercase cursor-pointer"
                  >
                    Edit Enquiry
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="space-y-6 bg-[#D9D5CD]/35 p-6 md:p-10 border border-[#242421]/14"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="fullName" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                        Full name *
                      </label>
                      <input
                        id="fullName"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full bg-transparent border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421]"
                      />
                    </div>
                    <div>
                      <label htmlFor="email" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                        Email *
                      </label>
                      <input
                        id="email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-transparent border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="phone" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                        Phone (Optional)
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full bg-transparent border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421]"
                      />
                    </div>
                    <div>
                      <label htmlFor="organisation" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                        Organisation (Optional)
                      </label>
                      <input
                        id="organisation"
                        type="text"
                        value={organisation}
                        onChange={(e) => setOrganisation(e.target.value)}
                        className="w-full bg-transparent border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="enquiryType" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                        Service / Enquiry type
                      </label>
                      <select
                        id="enquiryType"
                        value={enquiryType}
                        onChange={(e) => setEnquiryType(e.target.value)}
                        className="w-full bg-[#F4F2ED] border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421]"
                      >
                        {ASK_SERVICES.map((srv) => (
                          <option key={srv.id} value={srv.title}>
                            {srv.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="projectLocation" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                        Project location
                      </label>
                      <input
                        id="projectLocation"
                        type="text"
                        value={projectLocation}
                        onChange={(e) => setProjectLocation(e.target.value)}
                        placeholder="e.g. Bilaspur, Dhar"
                        className="w-full bg-transparent border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="budget" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                      Project stage / scope
                    </label>
                    <select
                      id="budget"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="w-full bg-[#F4F2ED] border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421]"
                    >
                      {BUDGET_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="message" className="block font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
                      Message *
                    </label>
                    <textarea
                      id="message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full bg-transparent border-b border-[#242421]/30 py-2.5 text-sm focus:outline-none focus:border-[#242421] resize-y"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#242421]/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentGiven}
                      onChange={(e) => setConsentGiven(e.target.checked)}
                      className="mt-0.5 accent-[#A78BFA]"
                      required
                    />
                    <span>
                      I consent to ASK Architectural Studio processing these details solely to respond to my enquiry, in accordance with the{' '}
                      <button
                        type="button"
                        onClick={() => transitionTo('/privacy')}
                        className="underline cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                      .
                    </span>
                  </label>

                  {error && (
                    <p role="alert" className="text-xs font-mono-arch text-red-700">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-[#242421] text-[#F4F2ED] px-8 py-4 font-mono-arch text-xs tracking-[0.18em] uppercase hover:bg-[#A78BFA] hover:text-[#141413] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? 'Submitting...' : 'Submit Enquiry →'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer
        onBackToTop={() => {
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.1 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
