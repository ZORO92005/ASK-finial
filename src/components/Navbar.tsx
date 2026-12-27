import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { usePageTransition } from './PageTransition';
import { AskLogo } from './AskLogo';
import { ThemeToggleSwitch } from './ThemeToggleSwitch';

interface NavbarProps {
  alwaysVisible?: boolean;
  /** Optional contrast override while sitting over a full-bleed hero video. */
  heroContrastTone?: 'light' | 'dark' | null;
}

const MENU_LINKS = [
  { label: 'Home', path: '/', matches: ['/'] },
  { label: 'Walkthrough', path: '/walkthrough', matches: ['/walkthrough'] },
  { label: 'Virtual Tour', path: '/virtual-tour', matches: ['/virtual-tour'] },
  { label: 'Sales Kit', path: '/sales-kit', matches: ['/sales-kit'] },
  { label: 'Showcase', path: '/showcase', matches: ['/showcase'] },
  { label: 'Services', path: '/services', matches: ['/services', '/architecture'] },
  { label: 'Studio', path: '/studio', matches: ['/studio', '/about'] },
  { label: 'Portfolios', path: '/projects', matches: ['/projects', '/work'] },
  { label: 'Locations', path: '/locations', matches: ['/locations'] },
  { label: 'Blueprints', path: '/blueprints', matches: ['/blueprints'] },
  { label: 'Contact', path: '/contact', matches: ['/contact'] },
];

export function Navbar({ alwaysVisible = true, heroContrastTone = null }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const { transitionTo } = usePageTransition();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close drawer on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Keep native modal <dialog> in sync for focus trap, Escape, inert background, and focus restore
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (menuOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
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

  const isOverlayHeader = !alwaysVisible && !scrolled;
  const fgColorCls =
    isOverlayHeader && heroContrastTone === 'dark'
      ? 'text-white'
      : isOverlayHeader && heroContrastTone === 'light'
        ? 'text-black'
        : 'text-[var(--ink-primary)]';

  const headerBgCls = isOverlayHeader
    ? 'bg-transparent border-b-transparent'
    : 'bg-[var(--bg-page)]/95 backdrop-blur-md border-b border-[var(--border-subtle)]';

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-300 ${headerBgCls} ${fgColorCls}`}
      >
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 md:px-10 h-16 md:h-[72px]">
          <button
            type="button"
            onClick={() => handleNavigate('/')}
            aria-label="ASK Studios — Home"
            className="inline-flex items-center rounded-[var(--radius-sm)] focus-visible:outline-2 focus-visible:outline-offset-4 cursor-pointer shrink-0"
          >
            <AskLogo
              forceTone={isOverlayHeader && heroContrastTone ? heroContrastTone : undefined}
              heightClass="h-9 sm:h-10"
            />
          </button>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <ThemeToggleSwitch
              contrastTone={isOverlayHeader && heroContrastTone ? heroContrastTone : 'auto'}
            />

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="ask-site-menu"
              className="group inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-current/25 hover:border-current transition-colors cursor-pointer shrink-0"
            >
              <span className="flex flex-col justify-center gap-[5px] w-5" aria-hidden="true">
                <span className="block h-[1.75px] w-full bg-current transition-transform duration-300" />
                <span className="block h-[1.75px] w-full bg-current transition-opacity duration-300" />
                <span className="block h-[1.75px] w-full bg-current transition-transform duration-300" />
              </span>
            </button>
          </div>
        </div>
      </header>

      <dialog
        ref={dialogRef}
        id="ask-site-menu"
        aria-label="Site Navigation"
        onCancel={(e) => {
          e.preventDefault();
          setMenuOpen(false);
        }}
        onClick={(e) => {
          if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
            setMenuOpen(false);
          }
        }}
        className="ask-nav-dialog"
      >
        <div className="flex h-full w-full justify-end">
          <nav
            ref={panelRef}
            aria-label="Main Navigation"
            className="ask-nav-panel flex h-full w-[min(420px,100vw)] flex-col justify-between px-6 sm:px-8 py-5 overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4 shrink-0">
              <button
                type="button"
                onClick={() => handleNavigate('/')}
                aria-label="ASK Studios — Home"
                className="inline-flex items-center cursor-pointer"
              >
                <AskLogo heightClass="h-9" />
              </button>

              <div className="flex items-center gap-3 shrink-0">
                <ThemeToggleSwitch />
                <button
                  type="button"
                  autoFocus
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-strong)] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <ul className="my-auto py-3 flex flex-col gap-0.5">
              {MENU_LINKS.map((item, idx) => {
                const active =
                  item.path === '/'
                    ? location.pathname === '/'
                    : item.matches.some(
                        (m) => location.pathname === m || location.pathname.startsWith(`${m}/`)
                      );
                return (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => handleNavigate(item.path)}
                      className={`group w-full flex items-baseline justify-between gap-4 py-1.5 sm:py-2 px-2.5 rounded-[var(--radius-sm)] text-left transition-colors cursor-pointer ${
                        active
                          ? 'text-[var(--ink-primary)] bg-[var(--bg-surface)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      <span className="ask-heading text-[clamp(1.2rem,2.4vw,1.6rem)] leading-tight">
                        {item.label}
                      </span>
                      <span className="font-mono-arch text-[10px] tabular-nums opacity-70 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-[var(--border-subtle)] pt-3.5 pb-1 flex items-center justify-between font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)] shrink-0">
              <span>Est. 2020</span>
              <span>Dhar · Bilaspur</span>
            </div>
          </nav>
        </div>
      </dialog>
    </>
  );
}
