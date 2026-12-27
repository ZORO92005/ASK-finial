import { useEffect, useRef, useState } from 'react';
import { gsap, EASE_EDITORIAL, prefersReducedMotion } from '../../lib/gsap';
import { SplitLines } from '../motion/SplitLines';
import { useCms } from '../../data/cmsStore';
import { ResolvedImage } from '../ResolvedImage';

const STAGES = [
  {
    step: '01',
    label: 'Sketch',
    src: '/assets/floorplans/indore-ground-floor.svg',
    mode: 'sketch' as const,
  },
  {
    step: '02',
    label: 'Blueprint',
    src: '/assets/floorplans/indore-first-floor.svg',
    mode: 'blueprint' as const,
  },
  {
    step: '03',
    label: 'Structure',
    src: '/assets/cinema/proto-canopy.webp',
    mode: 'volume' as const,
  },
  {
    step: '04',
    label: 'Render',
    src: '/assets/d5/d5-golden-aerial.webp',
    mode: 'render' as const,
  },
];

export function BlueprintToReality() {
  const { activeSnapshot } = useCms();
  const bpSec = activeSnapshot.pages.home.find((s) => s.id === 'home-blueprint-stages');
  const stages = STAGES.map((st, idx) => {
    const custom = bpSec?.extraImages?.[idx];
    return custom ? { ...st, src: custom.url || st.src } : st;
  });
  const [activeIdx, setActiveIdx] = useState(0);
  const frameRef = useRef<HTMLDivElement>(null);
  const stage = stages[activeIdx] || stages[0];

  useEffect(() => {
    if (prefersReducedMotion() || !frameRef.current) return;
    gsap.fromTo(
      frameRef.current,
      { clipPath: 'inset(0% 6% 0% 6%)', opacity: 0.75 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.55, ease: EASE_EDITORIAL }
    );
  }, [activeIdx]);

  return (
    <section className="relative bg-[var(--bg-page)] text-[var(--ink-primary)] px-5 sm:px-8 md:px-14 py-20 md:py-32 border-t border-[var(--border-subtle)] overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="font-mono-arch text-[11px] tracking-[0.2em] uppercase text-[var(--ink-muted)] mb-3">
              Process
            </div>
            <SplitLines
              lines={['Blueprint to Reality']}
              as="h2"
              className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {stages.map((s, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`text-left p-4 rounded-[var(--radius-md)] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-page)] border-[var(--ink-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-subtle)] hover:border-[var(--ink-primary)]'
                }`}
              >
                <div className="font-mono-arch text-[10px] uppercase tracking-[0.16em] opacity-65 mb-1">
                  {s.step}
                </div>
                <div className="ask-heading text-xl sm:text-2xl">{s.label}</div>
              </button>
            );
          })}
        </div>

        <div
          ref={frameRef}
          className="relative aspect-[16/9] w-full overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          {stage.mode === 'sketch' || stage.mode === 'blueprint' ? (
            <div
              className={`h-full w-full flex items-center justify-center p-8 md:p-16 ${
                stage.mode === 'blueprint' ? 'bg-black' : 'bg-white'
              }`}
            >
              <ResolvedImage
                src={stage.src}
                alt={stage.label}
                className={`max-h-full max-w-full object-contain ${
                  stage.mode === 'blueprint' ? 'invert opacity-95' : ''
                }`}
              />
            </div>
          ) : (
            <ResolvedImage
              src={stage.src}
              alt={stage.label}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          )}
        </div>
      </div>
    </section>
  );
}
