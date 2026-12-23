import { FormEvent, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { HairlineRule } from '../components/motion/HairlineRule';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { safeParseJson } from '../lib/security';
import { ASK_STUDIO } from '../data/askStudioData';

export function DataRequestPage() {
  useDocumentMeta(
    'Privacy & Data Requests — ASK Architectural Studio',
    'Submit a data access, correction, erasure, consent withdrawal, or grievance request under DPDP, GDPR, UK GDPR, or CCPA.',
    '/data-request'
  );

  const [requestType, setRequestType] = useState('access');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [jurisdiction, setJurisdiction] = useState('India (DPDP Act 2023)');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ mode: 'server' | 'offline'; ref?: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Full name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (details.trim().length < 10) {
      setError('Please describe your request (minimum 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/privacy/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestType, fullName: fullName.trim(), email: email.trim(), jurisdiction, details: details.trim() }),
      });
      if (res.ok) {
        const json = await safeParseJson<{ referenceId?: string }>(res);
        setResult({ mode: 'server', ref: json?.referenceId });
      } else if (res.status === 404 || res.status === 405 || res.status >= 500) {
        setResult({ mode: 'offline' });
      } else {
        const json = await safeParseJson<{ error?: string }>(res);
        setError(json?.error || `Request could not be submitted (${res.status}).`);
      }
    } catch {
      setResult({ mode: 'offline' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-3xl mx-auto space-y-8">
          <div>
            <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3">
              Data Subject Rights · DPDP / GDPR / CCPA
            </div>
            <h1 className="font-display text-5xl sm:text-6xl leading-[0.96] mb-4">Privacy &amp; Data Requests</h1>
            <p className="text-sm text-[#77746E]">
              Request access, correction, deletion, consent withdrawal, or file a privacy grievance with {ASK_STUDIO.name}.
            </p>
          </div>

          <HairlineRule />

          {result ? (
            <div className="border border-[#242421]/20 bg-[#D9D5CD] p-8 space-y-4">
              <div className="font-mono-arch text-xs uppercase text-[#A78BFA]">
                {result.mode === 'server' ? 'Request Recorded' : 'Static Hosting Mode Notice'}
              </div>
              {result.mode === 'server' ? (
                <p className="text-sm leading-relaxed">
                  Your privacy request has been logged on the studio server under reference{' '}
                  <strong className="font-mono-arch">{result.ref}</strong>. Verification of identity may be required before
                  personal data is disclosed or erased.
                </p>
              ) : (
                <p className="text-sm leading-relaxed">
                  No backend API is connected on this static deployment, so your request was <strong>not</strong> transmitted.
                  Please send your request directly to the studio&apos;s verified Grievance Officer / privacy email once
                  published ({ASK_STUDIO.emailPlaceholder}).
                </p>
              )}
              <button
                type="button"
                onClick={() => setResult(null)}
                className="bg-[#242421] text-[#F4F2ED] px-5 py-2.5 font-mono-arch text-xs uppercase cursor-pointer"
              >
                Submit Another Request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 border border-[#242421]/20 p-6 md:p-8 bg-[#D9D5CD]/30">
              {error && (
                <div role="alert" className="p-3 border border-red-500/40 bg-red-500/10 text-red-700 font-mono-arch text-xs">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="dsr-type" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                    Request Type
                  </label>
                  <select
                    id="dsr-type"
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value)}
                    className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2.5 text-sm"
                  >
                    <option value="access">Access My Data</option>
                    <option value="correction">Correct My Data</option>
                    <option value="deletion">Delete / Erase My Data</option>
                    <option value="consent_withdrawal">Withdraw Consent</option>
                    <option value="grievance">Privacy Grievance</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="dsr-jurisdiction" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                    Applicable Jurisdiction
                  </label>
                  <select
                    id="dsr-jurisdiction"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2.5 text-sm"
                  >
                    <option>India (DPDP Act 2023)</option>
                    <option>EU / EEA (GDPR)</option>
                    <option>United Kingdom (UK GDPR)</option>
                    <option>United States (CCPA / CPRA)</option>
                    <option>Other Jurisdiction</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="dsr-name" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="dsr-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-[#242421]/25 bg-transparent px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="dsr-email" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                    Email *
                  </label>
                  <input
                    id="dsr-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-[#242421]/25 bg-transparent px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="dsr-details" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Request Details *
                </label>
                <textarea
                  id="dsr-details"
                  rows={4}
                  required
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  className="w-full border border-[#242421]/25 bg-transparent px-3 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="bg-[#242421] text-[#F4F2ED] px-6 py-3 font-mono-arch text-xs uppercase tracking-[0.16em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Privacy Request →'}
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
