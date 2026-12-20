import { useEffect, useRef, useState } from 'react';
import { gsap, prefersReducedMotion, setReducedMotionPreference } from '../lib/gsap';
import { SplitLines } from './motion/SplitLines';
import { HairlineRule } from './motion/HairlineRule';
import { usePageTransition } from './PageTransition';
import { useTheme } from './ThemeProvider';
import { ASK_STUDIO } from '../data/askStudioData';

interface FooterProps {
  onBackToTop?: () => void;
}

export function Footer({ onBackToTop }: FooterProps) {
  const [reduced, setReduced] = useState(() => prefersReducedMotion());
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const { transitionTo } = usePageTransition();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    const el = wordmarkRef.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { yPercent: 25, opacity: 0.2 },
        {
          yPercent: 0,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top 98%',
            end: 'bottom 92%',
            scrub: 1.4,
          },
        }
      );
    }, wordmarkRef);

    return () => ctx.revert();
  }, []);

  const toggleMotion = () => {
    const next = !reduced;
    setReducedMotionPreference(next);
    setReduced(next);
    window.location.reload();
  };

  return (
    <footer className="bg-[#242421] text-[#F4F2ED] px-6 md:px-14 pt-20 pb-10 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-14">
          <div className="md:col-span-5">
            <SplitLines
              lines={[ASK_STUDIO.name]}
              as="div"
              className="font-mono-arch text-[11px] tracking-[0.18em] uppercase text-[#A78BFA] mb-3"
            />
            <SplitLines
              lines={['Thoughtful Architecture.', 'Timeless Spaces.']}
              as="p"
              className="font-display text-3xl md:text-4xl leading-[1.1] max-w-sm"
            />
          </div>

          <div className="md:col-span-3">
            <div className="font-mono-arch text-[11px] tracking-[0.18em] uppercase text-[#F4F2ED]/50 mb-4">
              Navigation
            </div>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => transitionTo('/')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => transitionTo('/studio')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  Studio
                </button>
              </li>
              <li>
                <button type="button" onClick={() => transitionTo('/projects')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  Projects
                </button>
              </li>
              <li>
                <button type="button" onClick={() => transitionTo('/locations')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  Locations
                </button>
              </li>
              <li>
                <button type="button" onClick={() => transitionTo('/models')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  3D Models
                </button>
              </li>
              <li>
                <button type="button" onClick={() => transitionTo('/blueprints')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  Blueprints
                </button>
              </li>
              <li>
                <button type="button" onClick={() => transitionTo('/services')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  Services
                </button>
              </li>
              <li>
                <button type="button" onClick={() => transitionTo('/contact')} className="hover:text-[#D9D5CD] transition-colors cursor-pointer">
                  Contact
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <div className="font-mono-arch text-[11px] tracking-[0.18em] uppercase text-[#F4F2ED]/50 mb-4">
              Practice &amp; Preferences
            </div>
            <p className="text-sm text-[#F4F2ED]/75 mb-4">
              Established {ASK_STUDIO.established} · {ASK_STUDIO.locations}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={toggleMotion}
                className="font-mono-arch text-[11px] tracking-[0.14em] uppercase border border-[#F4F2ED]/25 px-3.5 py-2 hover:border-[#A78BFA] transition-colors cursor-pointer"
              >
                Motion: {reduced ? 'Reduced' : 'Cinematic'}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="font-mono-arch text-[11px] tracking-[0.14em] uppercase border border-[#F4F2ED]/25 px-3.5 py-2 hover:border-[#A78BFA] transition-colors cursor-pointer flex items-center gap-2"
              >
                <span className="h-2 w-2 rounded-full bg-[#A78BFA]" />
                <span>Theme: {isDark ? 'Black & Purple' : 'Warm Stone'}</span>
              </button>
            </div>
          </div>
        </div>

        <HairlineRule tone="light" />

        <div className="py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div
            ref={wordmarkRef}
            className="font-display text-[15vw] md:text-[9vw] leading-[0.82] tracking-[-0.03em] select-none will-change-transform"
          >
            ASK <span className="text-[#D9D5CD] italic">Studio</span>
          </div>
          <button
            type="button"
            onClick={onBackToTop}
            className="font-mono-arch text-xs tracking-[0.18em] uppercase hover:text-[#A78BFA] transition-colors self-start md:self-end cursor-pointer"
          >
            ↑ Back to top
          </button>
        </div>

        <HairlineRule tone="light" />

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono-arch text-[11px] tracking-[0.14em] uppercase text-[#F4F2ED]/50">
          <span>© {ASK_STUDIO.name}</span>
          <span>Est. {ASK_STUDIO.established} · Architecture &amp; Design</span>
        </div>
      </div>
    </footer>
  );
}
