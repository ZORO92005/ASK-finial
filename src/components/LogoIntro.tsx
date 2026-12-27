import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { gsap, EASE_SMOOTH, prefersReducedMotion } from '../lib/gsap';
import { useCms } from '../data/cmsStore';
import { AskLogo } from './AskLogo';

interface LogoIntroProps {
  onComplete: () => void;
}

export function LogoIntro({ onComplete }: LogoIntroProps) {
  const { pathname } = useLocation();
  const { activeSnapshot } = useCms();
  const rootRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [percent, setPercent] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const skipForRoute =
      pathname.startsWith('/admin') ||
      pathname.startsWith('/virtual-tour') ||
      pathname.startsWith('/walkthrough') ||
      ['/privacy', '/terms', '/cookies', '/data-request'].includes(pathname);
    if (prefersReducedMotion() || skipForRoute || activeSnapshot.design.showLoadingScreen === false) {
      setPercent(100);
      setDone(true);
      onCompleteRef.current();
      return;
    }

    const root = rootRef.current;
    if (!root) return;

    const counter = { val: 0 };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          setDone(true);
          onCompleteRef.current();
        },
      });

      tl.to(
        counter,
        {
          val: 100,
          duration: 1.25,
          ease: 'power2.inOut',
          onUpdate: () => setPercent(Math.round(counter.val)),
        },
        0
      );

      tl.fromTo(
        '.intro-logo-wrap',
        { clipPath: 'inset(100% 0% 0% 0%)', scale: 0.96, opacity: 0 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          scale: 1,
          opacity: 1,
          duration: 0.85,
          ease: EASE_SMOOTH,
        },
        0.08
      );

      tl.fromTo(
        '.intro-rule',
        { scaleX: 0, transformOrigin: 'left center' },
        { scaleX: 1, duration: 1.15, ease: EASE_SMOOTH },
        0.1
      );

      tl.to(
        '.intro-logo-wrap, .intro-meta',
        { opacity: 0, y: -16, duration: 0.35, ease: 'power2.in' },
        '+=0.18'
      );

      tl.to(
        root,
        {
          clipPath: 'inset(0% 0% 100% 0%)',
          duration: 0.72,
          ease: EASE_SMOOTH,
        },
        '<0.08'
      );
    }, rootRef);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (done) return null;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--bg-page)] text-[var(--ink-primary)] px-6 md:px-10 py-6 will-change-[clip-path]"
      style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      aria-label="ASK Studios Loading"
    >
      <div className="intro-meta flex items-center justify-end font-mono-arch text-[10px] md:text-xs tracking-[0.18em] uppercase text-[var(--ink-muted)] tabular-nums">
        {String(percent).padStart(2, '0')}%
      </div>

      <div className="intro-logo-wrap flex flex-col items-center justify-center select-none will-change-[clip-path,transform,opacity]">
        <AskLogo heightClass="h-24 sm:h-32 md:h-40" />
      </div>

      <div className="intro-meta">
        <div className="intro-rule h-px w-full bg-[var(--ink-primary)]" />
      </div>
    </div>
  );
}
