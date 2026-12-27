import { createContext, ReactNode, useCallback, useContext, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap, EASE_SMOOTH, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { AskLogo } from './AskLogo';

interface PageTransitionContextValue {
  transitionTo: (path: string) => void;
}

const PageTransitionContext = createContext<PageTransitionContextValue>({
  transitionTo: () => {},
});

export function usePageTransition() {
  return useContext(PageTransitionContext);
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const curtainRef = useRef<HTMLDivElement>(null);
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const activeTlRef = useRef<gsap.core.Timeline | null>(null);
  const [active, setActive] = useState(false);

  const transitionTo = useCallback(
    (path: string) => {
      if (activeTlRef.current) {
        activeTlRef.current.kill();
        activeTlRef.current = null;
      }
      if (prefersReducedMotion()) {
        navigate(path);
        return;
      }

      const curtain = curtainRef.current;
      const logoWrap = logoWrapRef.current;
      if (!curtain || !logoWrap) {
        navigate(path);
        return;
      }

      setActive(true);
      const tl = gsap.timeline({
        onComplete: () => {
          activeTlRef.current = null;
          setActive(false);
          ScrollTrigger.refresh();
        },
      });
      activeTlRef.current = tl;

      tl.fromTo(
        curtain,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.48, ease: EASE_SMOOTH }
      )
        .fromTo(
          logoWrap,
          { yPercent: 24, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.34, ease: 'power3.out' },
          '<0.14'
        )
        .add(() => {
          navigate(path);
          window.scrollTo(0, 0);
        })
        .to(logoWrap, { yPercent: -24, opacity: 0, duration: 0.28, ease: 'power2.in' }, '+=0.08')
        .to(
          curtain,
          { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.5, ease: EASE_SMOOTH },
          '<0.06'
        );
    },
    [navigate]
  );

  return (
    <PageTransitionContext.Provider value={{ transitionTo }}>
      {children}
      <div
        ref={curtainRef}
        className={`fixed inset-0 z-[60] flex items-center justify-center bg-[var(--bg-page)] text-[var(--ink-primary)] pointer-events-none ${
          active ? 'visible' : 'invisible'
        }`}
        style={{ clipPath: 'inset(100% 0% 0% 0%)' }}
        aria-hidden="true"
      >
        <div ref={logoWrapRef}>
          <AskLogo heightClass="h-16 md:h-20" />
        </div>
      </div>
    </PageTransitionContext.Provider>
  );
}
