import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { gsap, EASE_EXPO, EASE_SMOOTH, prefersReducedMotion } from '../lib/gsap';
import { useCms } from '../data/cmsStore';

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

      tl.fromTo(
        '.intro-meta',
        { opacity: 0, y: -10 },
        { opacity: 1, y: 0, duration: 0.65, stagger: 0.08, ease: 'power2.out' },
        0
      );

      tl.to(
        counter,
        {
          val: 100,
          duration: 1.95,
          ease: 'power2.inOut',
          onUpdate: () => setPercent(Math.round(counter.val)),
        },
        0
      );

      tl.fromTo(
        '.intro-bracket',
        { strokeDashoffset: 120 },
        { strokeDashoffset: 0, duration: 1.1, ease: EASE_EXPO, stagger: 0.12 },
        0.12
      );
      tl.fromTo(
        '.intro-core',
        { scale: 0, rotate: -90 },
        { scale: 1, rotate: 0, duration: 0.85, ease: EASE_EXPO },
        0.48
      );
      tl.fromTo(
        '.intro-rule',
        { scaleX: 0, transformOrigin: 'left center' },
        { scaleX: 1, duration: 1.1, ease: EASE_EXPO },
        0.25
      );

      tl.fromTo(
        '.intro-letter',
        { yPercent: 120, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 1.05,
          stagger: 0.09,
          ease: EASE_EXPO,
          clearProps: 'transform',
        },
        0.3
      );

      tl.to(
        '.intro-meta, .intro-emblem-wrap',
        { opacity: 0, y: -16, duration: 0.45, ease: 'power2.in' },
        '+=0.32'
      );
      tl.to(
        '.intro-wordmark-wrap',
        { y: '-32vh', opacity: 0, duration: 0.9, ease: EASE_SMOOTH },
        '<0.08'
      );
      tl.to(
        root,
        {
          clipPath: 'inset(0% 0% 100% 0%)',
          duration: 1.0,
          ease: EASE_SMOOTH,
        },
        '<0.12'
      );
    }, rootRef);

    return () => ctx.revert();
  }, []);

  if (done) return null;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#242421] text-[#F4F2ED] px-6 md:px-10 py-6 will-change-[clip-path]"
      style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      aria-label="ASK Architectural Studio Loading"
    >
      <div className="grid grid-cols-3 items-center font-mono-arch text-[10px] md:text-xs tracking-[0.16em] uppercase text-[#F4F2ED]/75">
        <div className="intro-meta">Architecture &amp; Design</div>
        <div className="intro-meta text-center">Est. 2020</div>
        <div className="intro-meta text-right tabular-nums">
          Loading {String(percent).padStart(2, '0')}%
        </div>
      </div>

      <div className="flex flex-col items-center justify-center gap-6 select-none">
        <div className="intro-emblem-wrap">
          <svg width="52" height="52" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path
              className="intro-bracket"
              d="M22 14H14V50H22"
              stroke="#F4F2ED"
              strokeWidth="3.5"
              strokeDasharray="120"
              strokeDashoffset="120"
            />
            <path
              className="intro-bracket"
              d="M42 14H50V50H42"
              stroke="#F4F2ED"
              strokeWidth="3.5"
              strokeDasharray="120"
              strokeDashoffset="120"
            />
            <rect
              className="intro-core origin-center"
              x="27"
              y="27"
              width="10"
              height="10"
              fill="#A78BFA"
            />
          </svg>
        </div>

        <div className="intro-wordmark-wrap flex flex-col items-center gap-2">
          <div className="flex items-baseline gap-2 md:gap-4 font-display text-[20vw] md:text-[14vw] leading-[0.84] tracking-[-0.03em] text-[#F4F2ED]">
            {['A', 'S', 'K'].map((char, idx) => (
              <span key={idx} className="inline-block overflow-hidden">
                <span className="intro-letter inline-block">{char}</span>
              </span>
            ))}
          </div>
          <span className="intro-meta font-mono-arch text-[11px] md:text-xs tracking-[0.26em] uppercase text-[#D9D5CD]">
            Architectural Studio
          </span>
        </div>
      </div>

      <div>
        <div className="intro-rule h-px w-full bg-[#F4F2ED]/20 mb-4" />
        <div className="intro-meta flex items-center justify-between font-mono-arch text-[10px] tracking-[0.16em] uppercase text-[#F4F2ED]/60">
          <span>Thoughtful Architecture</span>
          <span>Timeless Spaces</span>
        </div>
      </div>
    </div>
  );
}
