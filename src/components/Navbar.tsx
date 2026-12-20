import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { gsap, EASE_EXPO, prefersReducedMotion } from '../lib/gsap';
import { usePageTransition } from './PageTransition';
import { useTheme } from './ThemeProvider';

interface NavbarProps {
  alwaysVisible?: boolean;
}

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Studio', path: '/studio' },
  { label: 'Projects', path: '/projects' },
  { label: 'Locations', path: '/locations' },
  { label: 'Models', path: '/models' },
  { label: 'Blueprints', path: '/blueprints' },
  { label: 'Services', path: '/services' },
  { label: 'Contact', path: '/contact' },
];

export function Navbar({ alwaysVisible = false }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(alwaysVisible);
  const headerRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { transitionTo } = usePageTransition();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    if (alwaysVisible) {
      setScrolledPastHero(true);
      return;
    }
    const onScroll = () => {
      setScrolledPastHero(window.scrollY > window.innerHeight * 0.72);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [alwaysVisible]);

  useEffect(() => {
    if (!scrolledPastHero || prefersReducedMotion()) return;
    const header = headerRef.current;
    if (!header) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.nav-stagger-item',
        { yPercent: 80, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.55, stagger: 0.045, ease: EASE_EXPO }
      );
    }, headerRef);

    return () => ctx.revert();
  }, [scrolledPastHero]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || prefersReducedMotion()) return;

    if (menuOpen) {
      gsap.fromTo(
        overlay,
        { clipPath: 'inset(0% 0% 100% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.65, ease: EASE_EXPO }
      );
      gsap.fromTo(
        '.mobile-nav-item',
        { yPercent: 100, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.6, stagger: 0.06, ease: EASE_EXPO, delay: 0.15 }
      );
    }
  }, [menuOpen]);

  const handleNavigate = (path: string) => {
    setMenuOpen(false);
    if (location.pathname === path) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    transitionTo(path);
  };

  return (
    <>
      <header
        ref={headerRef}
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-500 border-x-[12px] md:border-x-[18px] border-[#242421] ${
          scrolledPastHero
            ? 'translate-y-0 opacity-100 bg-[#F4F2ED]/95 backdrop-blur-md border-b border-b-[#242421]/14 text-[#242421]'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between px-5 md:px-10 py-3.5">
          <button
            type="button"
            onClick={() => handleNavigate('/')}
            className="nav-stagger-item group flex items-center gap-2.5 font-display text-2xl md:text-3xl tracking-[-0.03em] leading-none cursor-pointer"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 64 64"
              fill="none"
              className="transition-transform duration-500 group-hover:rotate-90"
              aria-hidden="true"
            >
              <path d="M22 14H14V50H22" stroke="currentColor" strokeWidth="4.5" />
              <path d="M42 14H50V50H42" stroke="currentColor" strokeWidth="4.5" />
              <rect x="27" y="27" width="10" height="10" fill="#A78BFA" />
            </svg>
            <span>
              ASK <span className="text-[#77746E] italic text-xl md:text-2xl">Architectural Studio</span>
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-xs tracking-[0.12em] uppercase font-medium" aria-label="Primary Navigation">
            {NAV_LINKS.map((item) => {
              const active =
                location.pathname === item.path ||
                (item.path === '/projects' && location.pathname.startsWith('/projects/'));
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNavigate(item.path)}
                  className={`nav-stagger-item relative py-1 transition-colors cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:bg-[#242421] after:transition-transform after:duration-300 ${
                    active
                      ? 'text-[#242421] after:scale-x-100'
                      : 'text-[#77746E] hover:text-[#242421] after:scale-x-0 hover:after:scale-x-100 after:origin-left'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="nav-stagger-item flex items-center gap-2 font-mono-arch text-[11px] tracking-[0.14em] uppercase border border-[#242421]/25 px-3 py-1.5 rounded-full hover:border-[#A78BFA] transition-colors cursor-pointer"
            >
              <span className="h-2 w-2 rounded-full bg-[#A78BFA]" />
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </nav>

          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="nav-stagger-item flex items-center gap-1.5 font-mono-arch text-[10px] tracking-[0.14em] uppercase border border-[#242421]/25 px-2.5 py-1.5 rounded-full cursor-pointer"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#A78BFA]" />
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="nav-stagger-item font-mono-arch text-xs tracking-[0.16em] uppercase border border-[#242421]/25 px-3 py-1.5 cursor-pointer"
              aria-label="Open navigation menu"
            >
              Menu
            </button>
          </div>
        </div>
      </header>

      {/* Fullscreen Mobile / Tablet Menu Overlay */}
      {menuOpen && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#D9D5CD] text-[#242421] border-x-[12px] md:border-x-[18px] border-[#242421] px-6 py-6"
          role="dialog"
          aria-modal="true"
          aria-label="Site Navigation"
        >
          <div className="flex items-center justify-between border-b border-[#242421]/15 pb-4">
            <button
              type="button"
              onClick={() => handleNavigate('/')}
              className="font-display text-2xl tracking-[-0.02em] cursor-pointer"
            >
              ASK <span className="text-[#77746E] italic">Architectural Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="font-mono-arch text-xs tracking-[0.18em] uppercase border border-[#242421]/30 px-3 py-1.5 cursor-pointer"
            >
              Close
            </button>
          </div>

          <nav className="flex flex-col gap-3 my-auto" aria-label="Mobile Navigation">
            {NAV_LINKS.map((item, i) => (
              <div key={item.path} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleNavigate(item.path)}
                  className="mobile-nav-item flex items-baseline gap-4 font-display text-5xl sm:text-6xl tracking-[-0.02em] hover:text-[#77746E] transition-colors cursor-pointer text-left"
                >
                  <span className="font-mono-arch text-xs text-[#77746E]">0{i + 1}</span>
                  <span>{item.label}</span>
                </button>
              </div>
            ))}
          </nav>

          <div className="border-t border-[#242421]/15 pt-4 flex items-center justify-between font-mono-arch text-[11px] tracking-[0.14em] uppercase text-[#77746E]">
            <span>Est. 2020</span>
            <span>Dhar · Bilaspur</span>
          </div>
        </div>
      )}
    </>
  );
}
