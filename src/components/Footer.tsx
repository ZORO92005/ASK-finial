import { useState } from 'react';
import { prefersReducedMotion, setReducedMotionPreference } from '../lib/gsap';
import { usePageTransition } from './PageTransition';
import { reopenConsentBanner } from '../lib/consent';
import { ASK_STUDIO } from '../data/askStudioData';
import { AskLogo } from './AskLogo';
import { ThemeToggleSwitch } from './ThemeToggleSwitch';

interface FooterProps {
  onBackToTop?: () => void;
}

const FOOTER_LINKS = [
  { label: 'Walkthrough', path: '/walkthrough' },
  { label: 'Virtual Tour', path: '/virtual-tour' },
  { label: 'Sales Kit', path: '/sales-kit' },
  { label: 'Showcase', path: '/showcase' },
  { label: 'Services', path: '/services' },
  { label: 'Portfolios', path: '/projects' },
  { label: 'Studio', path: '/studio' },
  { label: 'Locations', path: '/locations' },
  { label: 'Blueprints', path: '/blueprints' },
  { label: 'Contact', path: '/contact' },
];

export function Footer({ onBackToTop }: FooterProps) {
  const [reduced, setReduced] = useState(() => prefersReducedMotion());
  const { transitionTo } = usePageTransition();

  const toggleMotion = () => {
    const next = !reduced;
    setReducedMotionPreference(next);
    setReduced(next);
    window.location.reload();
  };

  const handleTop = () => {
    if (onBackToTop) onBackToTop();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-black text-white px-6 md:px-14 pt-16 pb-10 border-t border-white/15">
      <div className="max-w-7xl mx-auto space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-5">
            <button
              type="button"
              onClick={() => transitionTo('/')}
              aria-label="ASK Studios — Home"
              className="inline-flex cursor-pointer"
            >
              <AskLogo forceTone="dark" heightClass="h-14" />
            </button>
            <div className="font-mono-arch text-[11px] tracking-[0.16em] uppercase text-white/60">
              Est. {ASK_STUDIO.established} · Dhar · Bilaspur
            </div>
          </div>

          <div className="md:col-span-5">
            <h3 className="ask-heading text-sm uppercase tracking-[0.14em] text-white/60 mb-4">
              Navigation
            </h3>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {FOOTER_LINKS.map((item) => (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => transitionTo(item.path)}
                    className="text-white/85 hover:text-white transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-4">
            <h3 className="ask-heading text-sm uppercase tracking-[0.14em] text-white/60">
              Preferences
            </h3>
            <div className="flex flex-col items-start gap-3">
              <div className="flex items-center gap-3 font-mono-arch text-[11px] uppercase tracking-[0.12em] text-white/80">
                <ThemeToggleSwitch contrastTone="dark" />
                <span>Theme</span>
              </div>
              <button
                type="button"
                onClick={toggleMotion}
                className="font-mono-arch text-[11px] tracking-[0.14em] uppercase border border-white/25 px-3.5 py-2 rounded-[var(--radius-sm)] text-white hover:border-white transition-colors cursor-pointer"
              >
                Motion: {reduced ? 'Reduced' : 'Cinematic'}
              </button>
              <button
                type="button"
                onClick={handleTop}
                className="font-mono-arch text-[11px] tracking-[0.14em] uppercase text-white/75 hover:text-white transition-colors cursor-pointer pt-1"
              >
                ↑ Top
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-white/15 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono-arch text-[10px] tracking-[0.14em] uppercase text-white/55">
          <span>© {ASK_STUDIO.name}</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button type="button" onClick={() => transitionTo('/privacy')} className="hover:text-white transition-colors cursor-pointer">
              Privacy
            </button>
            <button type="button" onClick={() => transitionTo('/terms')} className="hover:text-white transition-colors cursor-pointer">
              Terms
            </button>
            <button type="button" onClick={() => transitionTo('/cookies')} className="hover:text-white transition-colors cursor-pointer">
              Cookies
            </button>
            <button type="button" onClick={() => transitionTo('/data-request')} className="hover:text-white transition-colors cursor-pointer">
              Data Requests
            </button>
            <button type="button" onClick={reopenConsentBanner} className="hover:text-white transition-colors cursor-pointer">
              Preferences
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
