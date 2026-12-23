import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { HairlineRule } from '../components/motion/HairlineRule';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { reopenConsentBanner } from '../lib/consent';

const STORAGE_INVENTORY = [
  { name: 'ask_studio_theme', type: 'localStorage', purpose: 'Stores Light / Dark theme preference', category: 'Strictly Necessary', duration: 'Persistent until cleared' },
  { name: 'mark3_reduced_motion', type: 'localStorage', purpose: 'Stores Reduced / Cinematic motion accessibility preference', category: 'Strictly Necessary', duration: 'Persistent until cleared' },
  { name: 'ask_studio_privacy_consent_v1', type: 'localStorage', purpose: 'Stores privacy consent version, timestamp, and choices', category: 'Strictly Necessary', duration: 'Persistent until cleared' },
  { name: 'ask_cms_session', type: 'HttpOnly Cookie', purpose: 'Server-side authenticated CMS administrator session token', category: 'Strictly Necessary (Admin only)', duration: '8h max / 30m idle' },
  { name: 'ask_cms_csrf', type: 'Cookie', purpose: 'Cross-Site Request Forgery token for authenticated admin APIs', category: 'Strictly Necessary (Admin only)', duration: '8h max' },
  { name: 'ask_cms_draft_v1 / published_v1 / projects_v1', type: 'localStorage', purpose: 'CMS editing draft/published cache and static-mode fallback', category: 'Functional / Admin', duration: 'Cleared on admin logout (drafts)' },
  { name: 'ask_studio_media_db', type: 'IndexedDB', purpose: 'Local browser preview media blobs in static mode only', category: 'Functional / Admin', duration: 'Until deleted' },
];

export function CookiesPage() {
  useDocumentMeta(
    'Cookie & Storage Policy — ASK Architectural Studio',
    'Transparent inventory of cookies, browser storage keys, and consent controls on ASK Architectural Studio.',
    '/cookies'
  );

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-5xl mx-auto space-y-8">
          <div>
            <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3">
              Transparency Inventory · Version 1.0
            </div>
            <h1 className="font-display text-5xl sm:text-6xl leading-[0.96] mb-4">Cookie &amp; Storage Policy</h1>
            <p className="text-sm text-[#77746E] max-w-2xl">
              ASK Architectural Studio does not use advertising, cross-site tracking, or third-party analytics cookies.
              Below is the exact technical inventory of browser storage mechanisms used by the site.
            </p>
          </div>

          <button
            type="button"
            onClick={reopenConsentBanner}
            className="bg-[#242421] text-[#F4F2ED] px-5 py-3 font-mono-arch text-xs uppercase tracking-[0.14em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
          >
            Manage Privacy Preferences
          </button>

          <HairlineRule />

          <div className="overflow-x-auto border border-[#242421]/20">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#242421] text-[#F4F2ED] font-mono-arch uppercase text-[10px]">
                  <th className="p-3">Key / Cookie</th>
                  <th className="p-3">Mechanism</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Purpose</th>
                  <th className="p-3">Retention</th>
                </tr>
              </thead>
              <tbody>
                {STORAGE_INVENTORY.map((row) => (
                  <tr key={row.name} className="border-t border-[#242421]/15">
                    <td className="p-3 font-mono-arch font-medium">{row.name}</td>
                    <td className="p-3 whitespace-nowrap">{row.type}</td>
                    <td className="p-3 whitespace-nowrap">{row.category}</td>
                    <td className="p-3 text-[#77746E]">{row.purpose}</td>
                    <td className="p-3 whitespace-nowrap text-[#77746E]">{row.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
