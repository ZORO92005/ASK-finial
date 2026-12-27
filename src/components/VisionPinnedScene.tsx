import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { useCms } from '../data/cmsStore';
import { ResolvedImage } from './ResolvedImage';
import { ResolvedVideo } from './ResolvedVideo';

export function VisionPinnedScene() {
  const { activeSnapshot } = useCms();
  const visionSec = activeSnapshot.pages.home.find((s) => s.id === 'home-vision-scene');
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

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
          end: '+=120%',
          pin: true,
          scrub: 1.2,
          anticipatePin: 1,
        },
      });

      tl.fromTo(
        frameRef.current,
        { width: '78vw', height: '70dvh', borderRadius: '18px' },
        { width: '100vw', height: '100dvh', borderRadius: '0px', duration: 0.45, ease: 'power2.inOut' },
        0
      );

      tl.fromTo(
        trackRef.current,
        { xPercent: 26 },
        { xPercent: -60, duration: 1.2, ease: 'none' },
        0.1
      );
    });

    mm.add('(max-width: 767px), (max-height: 579px)', () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=90%',
          pin: true,
          scrub: 1.1,
        },
      });
      tl.fromTo(
        frameRef.current,
        { width: '92vw', height: '60dvh', borderRadius: '14px' },
        { width: '100vw', height: '100dvh', borderRadius: '0px', duration: 0.4 },
        0
      );
      tl.fromTo(trackRef.current, { xPercent: 18 }, { xPercent: -55, duration: 1.0, ease: 'none' }, 0.1);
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
      className="relative h-[100dvh] min-h-[520px] w-full overflow-hidden bg-[var(--bg-page)] flex items-center justify-center border-t border-[var(--border-subtle)]"
    >
      <div
        ref={frameRef}
        className="relative w-[92vw] md:w-[78vw] h-[60dvh] md:h-[70dvh] rounded-[14px] md:rounded-[18px] overflow-hidden bg-black flex flex-col justify-center will-change-[width,height,border-radius]"
      >
        {visionSec?.mediaType === 'video' && visionSec.videoUrl ? (
          <ResolvedVideo
            src={visionSec.videoUrl}
            poster={visionSec.imageUrl}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
          />
        ) : (
          <ResolvedImage
            src={visionSec?.imageUrl || '/assets/cinema/proto-oculus.webp'}
            alt="ASK Studios"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
          />
        )}
        <div className="absolute inset-0 bg-black/45" aria-hidden="true" />

        <div className="relative z-20 w-full overflow-hidden py-6 border-y border-white/25">
          <div
            ref={trackRef}
            className="ask-heading flex items-center gap-12 sm:gap-16 md:gap-24 whitespace-nowrap text-[clamp(2.5rem,7.5vw,7.5rem)] text-white"
          >
            <span>Planning</span>
            <span className="opacity-50">/</span>
            <span>Structure</span>
            <span className="opacity-50">/</span>
            <span>Visualisation</span>
            <span className="opacity-50">/</span>
            <span>Spaces</span>
          </div>
        </div>
      </div>
    </section>
  );
}
