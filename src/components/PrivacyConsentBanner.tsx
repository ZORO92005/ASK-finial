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
      aria-label="Privacy preferences"
      className="fixed bottom-4 left-4 right-4 sm:top-20 sm:bottom-auto sm:left-auto sm:right-5 sm:max-w-sm z-[75] border border-[var(--border-strong)] bg-[var(--bg-page)] text-[var(--ink-primary)] rounded-[var(--radius-lg)] p-4 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 font-mono-arch text-[10px] uppercase tracking-[0.16em]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Privacy</span>
        </div>
        <button
          type="button"
          onClick={() => void save(false, false)}
          aria-label="Close"
          className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[var(--ink-muted)] leading-relaxed mb-3">
        Essential browser storage only.{' '}
        <button
          type="button"
          onClick={() => transitionTo('/privacy')}
          className="underline text-[var(--ink-primary)] cursor-pointer"
        >
          Privacy
        </button>{' '}
        ·{' '}
        <button
          type="button"
          onClick={() => transitionTo('/cookies')}
          className="underline text-[var(--ink-primary)] cursor-pointer"
        >
          Cookies
        </button>
      </p>

      {customize && (
        <div className="mb-3 space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span>External maps &amp; fonts</span>
            <input
              type="checkbox"
              checked={externalMedia}
              onChange={(e) => setExternalMedia(e.target.checked)}
              className="accent-[var(--ink-primary)]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span>Optional analytics</span>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="accent-[var(--ink-primary)]"
            />
          </label>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void save(false, false)}
          className="flex-1 min-w-[90px] px-3 py-1.5 border border-[var(--border-strong)] rounded-[var(--radius-sm)] font-mono-arch text-[10px] uppercase tracking-[0.12em] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          Reject
        </button>
        {customize ? (
          <button
            type="button"
            onClick={() => void save(externalMedia, analytics)}
            className="flex-1 min-w-[90px] px-3 py-1.5 bg-[var(--ink-primary)] text-[var(--bg-page)] rounded-[var(--radius-sm)] font-mono-arch text-[10px] uppercase tracking-[0.12em] font-bold cursor-pointer"
          >
            Save
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCustomize(true)}
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 border border-[var(--border-subtle)] rounded-[var(--radius-sm)] font-mono-arch text-[10px] uppercase tracking-[0.12em] cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Options</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => void save(true, false)}
          className="flex-1 min-w-[90px] px-3 py-1.5 bg-[var(--ink-primary)] text-[var(--bg-page)] rounded-[var(--radius-sm)] font-mono-arch text-[10px] uppercase tracking-[0.12em] font-bold cursor-pointer"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
