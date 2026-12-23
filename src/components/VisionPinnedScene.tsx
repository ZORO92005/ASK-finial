import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { CornerTicks } from './motion/CornerTicks';
import { SplitWords } from './motion/SplitWords';
import { useCms } from '../data/cmsStore';
import { ResolvedImage } from './ResolvedImage';
import { ResolvedVideo } from './ResolvedVideo';

export function VisionPinnedScene() {
  const { activeSnapshot } = useCms();
  const visionSec = activeSnapshot.pages.home.find((s) => s.id === 'home-vision-scene');
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const bgImgRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const detailCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const section = sectionRef.current;
    if (!section) return;

    const mm = gsap.matchMedia();

    mm.add('(min-width: 768px) and (min-height: 580px)', () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=185%',
          pin: true,
          scrub: 1.6,
          anticipatePin: 1,
        },
      });

      tl.fromTo(
        frameRef.current,
        { width: '64vw', height: '58dvh' },
        { width: '100vw', height: '100dvh', duration: 0.45, ease: 'power2.inOut' },
        0
      );

      tl.fromTo(
        bgImgRef.current,
        { scale: 1.14 },
        { scale: 1.0, duration: 1.5, ease: 'none' },
        0
      );

      tl.fromTo(
        trackRef.current,
        { xPercent: 32 },
        { xPercent: -68, duration: 1.4, ease: 'none' },
        0.15
      );

      tl.fromTo(
        detailCardRef.current,
        { y: 120, opacity: 0 },
        { y: -40, opacity: 1, duration: 1.1, ease: 'none' },
        0.25
      );
    });

    mm.add('(max-width: 767px), (max-height: 579px)', () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=130%',
          pin: true,
          scrub: 1.4,
        },
      });

      tl.fromTo(
        frameRef.current,
        { width: '90vw', height: '52dvh' },
        { width: '100vw', height: '100dvh', duration: 0.4 },
        0
      );
      tl.fromTo(trackRef.current, { xPercent: 18 }, { xPercent: -65, duration: 1.2, ease: 'none' }, 0.15);
    });

    return () => {
      mm.revert();
      ScrollTrigger.refresh();
    };
  }, []);

  return (
    <section
      id="visual-system"
      ref={sectionRef}
      className="relative h-[100dvh] min-h-[520px] w-full overflow-hidden bg-[#F4F2ED] flex items-center justify-center border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421]"
    >
      <div
        ref={frameRef}
        className="relative w-[90vw] md:w-[64vw] h-[52dvh] md:h-[58dvh] overflow-hidden bg-[#242421] flex flex-col justify-between will-change-[width,height]"
      >
        <CornerTicks tone="light" />
        {visionSec?.mediaType === 'video' && visionSec.videoUrl ? (
          <ResolvedVideo
            src={visionSec.videoUrl}
            poster={visionSec.imageUrl}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-50"
          />
        ) : (
          <div ref={bgImgRef} className="absolute inset-0 h-full w-full will-change-transform">
            <ResolvedImage
              src={visionSec?.imageUrl || '/assets/cinema/proto-oculus.webp'}
              alt={visionSec?.heading || 'Architectural oculus framing'}
              className="h-full w-full object-cover object-center opacity-50"
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#242421]/60 via-[#242421]/30 to-[#242421]/80" />

        <div className="relative z-10 flex items-center justify-between px-6 md:px-12 pt-8 font-mono-arch text-[11px] tracking-[0.2em] uppercase text-[#F4F2ED]/85">
          <span>ASK ARCHITECTURAL STUDIO</span>
          <span>Est. 2020</span>
        </div>

        <div className="relative z-20 w-full overflow-hidden py-6 border-y border-[#F4F2ED]/20">
          <div
            ref={trackRef}
            className="flex items-center gap-12 sm:gap-16 md:gap-28 whitespace-nowrap font-display text-[clamp(2.75rem,7.5vw,8rem)] text-[#F4F2ED]"
          >
            <span>Thoughtful Planning</span>
            <span className="text-[#A78BFA] italic">·</span>
            <span>Structural Clarity</span>
            <span className="text-[#A78BFA] italic">·</span>
            <span>3D Visualisation</span>
            <span className="text-[#A78BFA] italic">·</span>
            <span>Timeless Spaces</span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6 px-6 md:px-12 pb-10">
          <SplitWords
            text="Architecture Designed Around Life — uniting residential planning, commercial clarity, structural coordination, and 3D architectural visualisation."
            className="max-w-lg text-sm md:text-base text-[#F4F2ED]/90 leading-relaxed"
          />

          <div
            ref={detailCardRef}
            className="hidden md:flex items-center gap-4 bg-[#242421]/85 border border-[#F4F2ED]/20 p-3 backdrop-blur-sm will-change-transform"
          >
            <img
              src="/assets/materials/gran-pietra-stone-512.webp"
              alt="Architectural stone surface"
              className="w-16 h-16 object-cover"
            />
            <div className="pr-3">
              <div className="font-mono-arch text-[10px] tracking-[0.18em] uppercase text-[#A78BFA]">
                Practice Focus
              </div>
              <div className="font-display text-xl text-[#F4F2ED]">Planning · Structure · 3D</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
