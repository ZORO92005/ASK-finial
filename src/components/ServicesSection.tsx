import { useEffect, useRef, useState } from 'react';
import { SERVICE_STAGES } from '../data/studioData';
import { CornerTicks } from './motion/CornerTicks';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { HairlineRule } from './motion/HairlineRule';
import { gsap, EASE_EDITORIAL, prefersReducedMotion } from '../lib/gsap';

export function ServicesSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const activeStage = SERVICE_STAGES[activeIdx];
  const mediaWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = mediaWrapRef.current;
    if (!el) return;

    gsap.fromTo(
      el,
      { clipPath: 'inset(0% 10% 0% 0%)', opacity: 0.7 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.6, ease: EASE_EDITORIAL }
    );
  }, [activeIdx]);

  return (
    <section
      id="services"
      className="relative bg-[#F5F3EE] text-[#0E0E0D] border-x-[12px] md:border-x-[18px] border-[#0E0E0D] px-6 md:px-14 py-24 md:py-36"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
          <div>
            <SplitLines
              lines={['04 / Method & Services']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-3"
            />
            <SplitLines
              lines={['From Site Strategy', 'to Built Precision']}
              as="h2"
              className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.98]"
            />
          </div>
          <SplitWords
            text="Select a discipline stage to inspect how MARK3 bridges schematic proportion, real-time visualization, and technical execution."
            className="max-w-md text-sm text-[#5C5952] leading-relaxed"
          />
        </div>

        <HairlineRule className="mb-14" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-6 flex flex-col">
            {SERVICE_STAGES.map((stage, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`group text-left py-4 md:py-5 border-b border-[#0E0E0D]/14 flex items-baseline justify-between gap-4 transition-colors cursor-pointer ${
                    isActive ? 'text-[#0E0E0D]' : 'text-[#5C5952]/75 hover:text-[#0E0E0D]'
                  }`}
                >
                  <div className="flex items-baseline gap-4 md:gap-6">
                    <span
                      className={`font-mono-arch text-xs tracking-[0.16em] ${
                        isActive ? 'text-[#A68966]' : 'text-[#5C5952]'
                      }`}
                    >
                      ({stage.index})
                    </span>
                    <span className="font-display text-2xl sm:text-3xl md:text-4xl tracking-[-0.01em] transition-transform duration-300 group-hover:translate-x-2">
                      {stage.shortTitle}
                    </span>
                  </div>
                  <span
                    className={`font-mono-arch text-[11px] uppercase tracking-[0.15em] transition-opacity ${
                      isActive ? 'opacity-100 text-[#A68966]' : 'opacity-0 group-hover:opacity-60'
                    }`}
                  >
                    Active
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-6">
            <div
              ref={mediaWrapRef}
              className="relative overflow-hidden aspect-[16/10] bg-[#EAE6DD] border border-[#0E0E0D]/12"
            >
              <CornerTicks tone="dark" />
              {activeStage.mediaType === 'svg' ? (
                <div className="h-full w-full flex items-center justify-center p-8 bg-[#F5F3EE]">
                  <img
                    key={activeStage.mediaSrc}
                    src={activeStage.mediaSrc}
                    alt={activeStage.mediaAlt}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <img
                  key={activeStage.mediaSrc}
                  src={activeStage.mediaSrc}
                  alt={activeStage.mediaAlt}
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="mt-6">
              <div className="font-mono-arch text-[11px] tracking-[0.16em] uppercase text-[#A68966] mb-2">
                {activeStage.index} — {activeStage.title}
              </div>
              <p className="text-sm md:text-base text-[#5C5952] leading-relaxed mb-4">
                {activeStage.description}
              </p>
              <HairlineRule className="mb-3" />
              <div className="font-mono-arch text-[11px] tracking-[0.14em] uppercase text-[#0E0E0D]/70">
                Deliverables: {activeStage.deliverable}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
