import { useEffect, useState } from 'react';
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { loadStoredConsent, saveConsentPreferences } from '../lib/consent';
import { usePageTransition } from './PageTransition';

export function PrivacyConsentBanner() {
  const { transitionTo } = usePageTransition();
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [externalMedia, setExternalMedia] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const existing = loadStoredConsent();
    if (!existing) {
      setOpen(true);
    } else {
      setExternalMedia(existing.preferences.externalMedia);
      setAnalytics(existing.preferences.analytics);
    }
    const onReopen = () => {
      const current = loadStoredConsent();
      if (current) {
        setExternalMedia(current.preferences.externalMedia);
        setAnalytics(current.preferences.analytics);
      }
      setCustomize(true);
      setOpen(true);
    };
    window.addEventListener('ask:consent-open', onReopen);
    return () => window.removeEventListener('ask:consent-open', onReopen);
  }, []);

  if (!open) return null;

  const save = async (ext: boolean, ana: boolean) => {
    await saveConsentPreferences({ externalMedia: ext, analytics: ana });
    setExternalMedia(ext);
    setAnalytics(ana);
    setCustomize(false);
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Privacy and storage preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-lg z-[75] border border-[#A78BFA]/40 bg-[#0D0A16] text-[#F4F2FB] p-5 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[#A78BFA]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Privacy &amp; Storage Preferences</span>
        </div>
        <button
          type="button"
          onClick={() => void save(false, false)}
          aria-label="Reject optional storage and close"
          className="text-[#A69EC2] hover:text-[#F4F2FB] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[#F4F2FB]/85 leading-relaxed mb-4">
        ASK Architectural Studio uses only strictly necessary browser storage (theme, motion, and admin session cookies when signed in).
        No advertising or tracking cookies are set. Optional external map/font preferences are opt-in. Review our{' '}
        <button
          type="button"
          onClick={() => transitionTo('/cookies')}
          className="underline text-[#A78BFA] cursor-pointer"
        >
          Cookie Policy
        </button>{' '}
        and{' '}
        <button
          type="button"
          onClick={() => transitionTo('/privacy')}
          className="underline text-[#A78BFA] cursor-pointer"
        >
          Privacy Policy
        </button>
        .
      </p>

      {customize && (
        <div className="mb-4 space-y-2.5 border-t border-[#A78BFA]/20 pt-3 text-xs">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium">Strictly Necessary</div>
              <div className="text-[11px] text-[#A69EC2]">Theme, reduced motion, consent choice, admin CSRF/session.</div>
            </div>
            <span className="font-mono-arch text-[10px] uppercase text-emerald-300">Always On</span>
          </div>
          <label className="flex items-start justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-medium">External Map &amp; Font Services</div>
              <div className="text-[11px] text-[#A69EC2]">CartoDB basemap tiles &amp; Google Fonts external requests.</div>
            </div>
            <input
              type="checkbox"
              checked={externalMedia}
              onChange={(e) => setExternalMedia(e.target.checked)}
              className="mt-1 accent-[#A78BFA]"
            />
          </label>
          <label className="flex items-start justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-medium">Optional Analytics (Currently Inactive)</div>
              <div className="text-[11px] text-[#A69EC2]">No analytics SDK is currently installed.</div>
            </div>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="mt-1 accent-[#A78BFA]"
            />
          </label>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void save(false, false)}
          className="flex-1 min-w-[110px] px-3 py-2 border border-[#F4F2FB]/35 text-[#F4F2FB] font-mono-arch text-[10px] uppercase tracking-[0.12em] hover:border-[#A78BFA] cursor-pointer"
        >
          Reject Optional
        </button>
        {customize ? (
          <button
            type="button"
            onClick={() => void save(externalMedia, analytics)}
            className="flex-1 min-w-[110px] px-3 py-2 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase tracking-[0.12em] font-bold cursor-pointer"
          >
            Save Choices
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCustomize(true)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 border border-[#A78BFA]/40 text-[#A78BFA] font-mono-arch text-[10px] uppercase tracking-[0.12em] cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Customize</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => void save(true, false)}
          className="flex-1 min-w-[110px] px-3 py-2 bg-[#F4F2FB] text-[#0D0A16] font-mono-arch text-[10px] uppercase tracking-[0.12em] font-bold cursor-pointer"
        >
          Accept Optional
        </button>
      </div>
    </div>
  );
}
