import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { HairlineRule } from './motion/HairlineRule';
import { ImageMaskReveal } from './motion/ImageMaskReveal';

export function StudioSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const watermarkRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const section = sectionRef.current;
    const watermark = watermarkRef.current;
    if (!section || !watermark) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        watermark,
        { xPercent: 10 },
        {
          xPercent: -12,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="studio"
      ref={sectionRef}
      className="relative overflow-hidden bg-[#F5F3EE] text-[#0E0E0D] border-x-[12px] md:border-x-[18px] border-[#0E0E0D] px-6 md:px-14 py-24 md:py-36"
    >
      <div
        ref={watermarkRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-14 left-0 whitespace-nowrap font-display text-[22vw] leading-none text-[#0E0E0D]/[0.035] will-change-transform"
      >
        STUDIO PRACTICE
      </div>

      <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-12 md:gap-16 items-center">
        <div className="md:col-span-5">
          <ImageMaskReveal
            src="/assets/projects/gautham-residence.webp"
            alt="Gautham Residence architectural concrete elevation"
            aspectClass="aspect-[2/3]"
            parallaxY={-38}
          />
          <div className="mt-3 flex justify-between font-mono-arch text-[11px] tracking-[0.16em] uppercase text-[#5C5952]">
            <span>01 / STUDIO</span>
            <span>Gautham Residence · Indore</span>
          </div>
        </div>

        <div className="md:col-span-7 md:pl-6">
          <SplitLines
            lines={['01 — Architectural Philosophy']}
            as="div"
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-6"
          />
          <SplitLines
            lines={[
              'MARK3 is an architecture',
              'and spatial design studio',
              'shaping monolithic residences.',
            ]}
            as="h2"
            className="font-display text-4xl sm:text-5xl md:text-6xl leading-[1.02] tracking-[-0.02em] mb-8"
          />
          <HairlineRule className="mb-6" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm md:text-base text-[#5C5952] leading-relaxed">
            <SplitWords text="Working across private residences, courtyard pavilions, and bespoke interiors, we compose buildings where climate, raw materiality, and quiet geometry frame everyday life." />
            <SplitWords text="Every project is developed through real-time daylight simulation and tactile material prototyping—ensuring structural honesty from schematic sketch to final stone joint." />
          </div>
        </div>
      </div>

      <HairlineRule className="max-w-7xl mx-auto mt-24" />
    </section>
  );
}
