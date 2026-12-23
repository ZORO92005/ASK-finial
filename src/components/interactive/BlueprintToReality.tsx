import { useEffect, useRef, useState } from 'react';
import { gsap, EASE_EDITORIAL, prefersReducedMotion } from '../../lib/gsap';
import { CornerTicks } from '../motion/CornerTicks';
import { SplitLines } from '../motion/SplitLines';
import { SplitWords } from '../motion/SplitWords';
import { useCms } from '../../data/cmsStore';
import { ResolvedImage } from '../ResolvedImage';

const STAGES = [
  {
    step: '01',
    label: 'Architectural Sketch',
    caption: 'Early spatial massing and circulation diagram.',
    src: '/assets/floorplans/indore-ground-floor.svg',
    mode: 'sketch' as const,
  },
  {
    step: '02',
    label: 'Technical Blueprint',
    caption: 'Coordinated level geometry and structural grid.',
    src: '/assets/floorplans/indore-first-floor.svg',
    mode: 'blueprint' as const,
  },
  {
    step: '03',
    label: 'Structural Envelope',
    caption: 'Cantilevered slab and daylight aperture study.',
    src: '/assets/cinema/proto-canopy.webp',
    mode: 'volume' as const,
  },
  {
    step: '04',
    label: 'Realistic Visualization',
    caption: 'Calibrated daylight, atmosphere, and material surface.',
    src: '/assets/d5/d5-golden-aerial.webp',
    mode: 'render' as const,
  },
];

export function BlueprintToReality() {
  const { activeSnapshot } = useCms();
  const bpSec = activeSnapshot.pages.home.find((s) => s.id === 'home-blueprint-stages');
  const stages = STAGES.map((st, idx) => {
    const custom = bpSec?.extraImages?.[idx];
    return custom
      ? { ...st, label: custom.label || st.label, caption: custom.caption || st.caption, src: custom.url || st.src }
      : st;
  });
  const [activeIdx, setActiveIdx] = useState(0);
  const frameRef = useRef<HTMLDivElement>(null);
  const stage = stages[activeIdx] || stages[0];

  useEffect(() => {
    if (prefersReducedMotion() || !frameRef.current) return;
    gsap.fromTo(
      frameRef.current,
      { clipPath: 'inset(0% 8% 0% 8%)', opacity: 0.75 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.6, ease: EASE_EDITORIAL }
    );
  }, [activeIdx]);

  return (
    <section
      className="relative bg-[#141413] text-[#F4F2ED] px-6 md:px-14 py-24 md:py-32 border-y border-[#F4F2ED]/10 overflow-hidden"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(167,139,250,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(167,139,250,0.05) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
      }}
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <div className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A78BFA] mb-3">
              Design / Delivery Approach
            </div>
            <SplitLines
              lines={['Blueprint-to-Reality', 'Transformation']}
              as="h2"
              className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.96]"
            />
          </div>
          <SplitWords
            text="Short narrative supported by process imagery, sketches, models or material details."
            className="max-w-md text-sm text-[#F4F2ED]/75 leading-relaxed"
          />
        </div>

        {/* Stage Selector */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          {stages.map((s, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveIdx(idx)}
                data-cursor="Inspect"
                className={`text-left p-4 border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#A78BFA] bg-[#A78BFA]/10 text-[#F4F2ED]'
                    : 'border-[#F4F2ED]/15 text-[#F4F2ED]/65 hover:border-[#F4F2ED]/40'
                }`}
              >
                <div className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[#A78BFA] mb-1">
                  {s.step}
                </div>
                <div className="font-display text-xl sm:text-2xl">{s.label}</div>
              </button>
            );
          })}
        </div>

        {/* Transformation Viewport */}
        <div
          ref={frameRef}
          className="relative aspect-[16/9] w-full overflow-hidden border border-[#F4F2ED]/15 bg-[#1B1B19]"
        >
          <CornerTicks tone="light" />
          {stage.mode === 'sketch' || stage.mode === 'blueprint' ? (
            <div
              className={`h-full w-full flex items-center justify-center p-8 md:p-16 ${
                stage.mode === 'blueprint' ? 'bg-[#12131A]' : 'bg-[#F4F2ED]'
              }`}
            >
              <ResolvedImage
                src={stage.src}
                alt={stage.label}
                className={`max-h-full max-w-full object-contain ${
                  stage.mode === 'blueprint' ? 'invert opacity-90' : ''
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

          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between bg-[#141413]/85 border border-[#F4F2ED]/15 px-4 py-2.5 backdrop-blur-sm">
            <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#A78BFA]">
              Stage {stage.step} · {stage.label}
            </span>
            <span className="text-xs text-[#F4F2ED]/80 hidden sm:inline">{stage.caption}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
