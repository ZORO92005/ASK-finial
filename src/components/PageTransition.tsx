import { createContext, ReactNode, useCallback, useContext, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap, EASE_SMOOTH, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';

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
  const wordmarkRef = useRef<HTMLDivElement>(null);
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
      const wordmark = wordmarkRef.current;
      if (!curtain || !wordmark) {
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

      // Curtain sweeps up from bottom (Taxi-style SPA transition)
      tl.fromTo(
        curtain,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: EASE_SMOOTH }
      )
        .fromTo(
          wordmark,
          { yPercent: 40, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.42, ease: 'power3.out' },
          '<0.18'
        )
        .add(() => {
          navigate(path);
          window.scrollTo(0, 0);
        })
        .to(wordmark, { yPercent: -35, opacity: 0, duration: 0.35, ease: 'power2.in' }, '+=0.12')
        .to(
          curtain,
          { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.65, ease: EASE_SMOOTH },
          '<0.08'
        );
    },
    [navigate]
  );

  return (
    <PageTransitionContext.Provider value={{ transitionTo }}>
      {children}
      <div
        ref={curtainRef}
        className={`fixed inset-0 z-[60] flex items-center justify-center bg-[#090710] text-[#F4F2FB] pointer-events-none ${
          active ? 'visible' : 'invisible'
        }`}
        style={{ clipPath: 'inset(100% 0% 0% 0%)' }}
        aria-hidden="true"
      >
        <div ref={wordmarkRef} className="flex items-center gap-4 font-display text-4xl md:text-6xl">
          <svg width="34" height="34" viewBox="0 0 64 64" fill="none">
            <path d="M22 14H14V50H22" stroke="#F4F2ED" strokeWidth="4" />
            <path d="M42 14H50V50H42" stroke="#F4F2ED" strokeWidth="4" />
            <rect x="27" y="27" width="10" height="10" fill="#A78BFA" />
          </svg>
          <span>
            ASK <span className="text-[#D9D5CD] italic">Studio</span>
          </span>
        </div>
      </div>
    </PageTransitionContext.Provider>
  );
}
