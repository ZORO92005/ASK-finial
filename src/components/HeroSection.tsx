import { useEffect, useRef, useState } from 'react';
import { gsap, EASE_EDITORIAL, prefersReducedMotion } from '../lib/gsap';
import { usePageTransition } from './PageTransition';
import { useCms } from '../data/cmsStore';
import { ResolvedVideo } from './ResolvedVideo';
import { ResolvedImage } from './ResolvedImage';

export type VideoContrastTone = 'dark' | 'light';

interface HeroSectionProps {
  introComplete: boolean;
  onContrastChange?: (tone: VideoContrastTone, isExpanded: boolean) => void;
}

function sampleElementLuminance(el: HTMLVideoElement | HTMLImageElement): number | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(el, 0, 0, 16, 16);
    // Sample lower half where the hero heading & buttons sit
    const data = ctx.getImageData(0, 8, 16, 8).data;
    let total = 0;
    const pixels = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      total += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    return pixels > 0 ? total / pixels : null;
  } catch {
    return null;
  }
}

export function HeroSection({ introComplete, onContrastChange }: HeroSectionProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const mediaBoxRef = useRef<HTMLDivElement>(null);
  const textOverlayRef = useRef<HTMLDivElement>(null);
  const { transitionTo } = usePageTransition();
  const { activeSnapshot } = useCms();
  const heroSec = activeSnapshot.pages.home.find((s) => s.id === 'home-hero');

  const [expanded, setExpanded] = useState(false);
  const [videoTone, setVideoTone] = useState<VideoContrastTone>('dark');
  const videoToneRef = useRef<VideoContrastTone>('dark');
  const revealedRef = useRef(false);

  // Notify parent header of contrast state
  useEffect(() => {
    onContrastChange?.(videoTone, expanded);
  }, [videoTone, expanded, onContrastChange]);

  // Step 1: Smooth bottom-to-top hero video reveal right after logo intro finishes (~80% viewport)
  useEffect(() => {
    if (!introComplete) return;
    const box = mediaBoxRef.current;
    const overlay = textOverlayRef.current;
    if (!box) return;

    if (prefersReducedMotion()) {
      gsap.set(box, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1 });
      if (overlay) gsap.set(overlay, { opacity: 1, y: 0 });
      revealedRef.current = true;
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          revealedRef.current = true;
        },
      });
      tl.fromTo(
        box,
        { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.04 },
        { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.15, ease: EASE_EDITORIAL }
      );
      if (overlay) {
        tl.fromTo(
          overlay,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.75, ease: EASE_EDITORIAL },
          '-=0.55'
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, [introComplete]);

  // Step 2: ONE scroll interaction fully opens the hero video (no scroll locking, no multi-scroll scrub)
  useEffect(() => {
    let touchStartY: number | null = null;

    const expandNow = () => setExpanded(true);
    const collapseIfAtTop = () => {
      if (window.scrollY <= 4) setExpanded(false);
    };

    const onScroll = () => {
      if (window.scrollY > 10) {
        expandNow();
      } else {
        collapseIfAtTop();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (window.scrollY < window.innerHeight * 0.6) {
        if (e.deltaY > 4) expandNow();
        else if (e.deltaY < -4 && window.scrollY <= 12) setExpanded(false);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartY === null || window.scrollY > window.innerHeight * 0.6) return;
      const currentY = e.touches[0]?.clientY ?? touchStartY;
      const delta = touchStartY - currentY;
      if (delta > 12) expandNow();
      else if (delta < -12 && window.scrollY <= 12) setExpanded(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (window.scrollY < window.innerHeight * 0.5) {
        if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
          expandNow();
        }
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Animate hero frame smoothly between ~80% viewport resting state and 100% full-bleed
  useEffect(() => {
    const box = mediaBoxRef.current;
    if (!box) return;

    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const restingProps = {
      width: isMobile ? '92vw' : '94vw',
      height: isMobile ? '78dvh' : '82dvh',
      marginTop: isMobile ? '72px' : '80px',
      borderRadius: isMobile ? '14px' : '18px',
    };
    const expandedProps = {
      width: '100vw',
      height: '100dvh',
      marginTop: '0px',
      borderRadius: '0px',
    };

    const target = expanded ? expandedProps : restingProps;

    if (prefersReducedMotion()) {
      gsap.set(box, target);
      return;
    }

    gsap.to(box, {
      ...target,
      duration: 0.85,
      ease: EASE_EDITORIAL,
      overwrite: 'auto',
    });
  }, [expanded]);

  // Step 3: Adaptive text contrast over changing hero video scenes
  useEffect(() => {
    let active = true;

    const measure = () => {
      if (!active || document.visibilityState === 'hidden') return;
      const box = mediaBoxRef.current;
      if (!box) return;
      const mediaEl = box.querySelector('video, img') as HTMLVideoElement | HTMLImageElement | null;
      if (!mediaEl) return;

      if (mediaEl instanceof HTMLVideoElement && mediaEl.readyState < 2) {
        return;
      }
      if (mediaEl instanceof HTMLImageElement && !mediaEl.complete) {
        return;
      }

      const lum = sampleElementLuminance(mediaEl);
      if (lum === null) return;

      // Hysteresis prevents rapid flipping around mid-grey scenes
      const current = videoToneRef.current;
      let next: VideoContrastTone = current;
      if (current === 'dark' && lum > 0.56) next = 'light';
      else if (current === 'light' && lum < 0.44) next = 'dark';

      if (next !== current) {
        videoToneRef.current = next;
        setVideoTone(next);
      }
    };

    const initialTimer = window.setTimeout(measure, 350);
    const interval = window.setInterval(measure, 420);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [heroSec?.videoUrl, heroSec?.imageUrl, heroSec?.mediaType]);

  const isLightScene = videoTone === 'light';
  const overlayTextCls = isLightScene ? 'text-black' : 'text-white';
  const overlayShadow = isLightScene
    ? '0 1px 18px rgba(255,255,255,0.55)'
    : '0 2px 22px rgba(0,0,0,0.55)';
  const scrimStyle = isLightScene
    ? 'linear-gradient(to top, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.14) 42%, rgba(255,255,255,0) 75%)'
    : 'linear-gradient(to top, rgba(0,0,0,0.56) 0%, rgba(0,0,0,0.16) 42%, rgba(0,0,0,0) 75%)';

  const primaryBtnCls = isLightScene
    ? 'bg-black text-white border border-black hover:bg-transparent hover:text-black'
    : 'bg-white text-black border border-white hover:bg-transparent hover:text-white';
  const secondaryBtnCls = isLightScene
    ? 'bg-white/60 text-black border border-black/45 hover:bg-black hover:text-white backdrop-blur-sm'
    : 'bg-black/40 text-white border border-white/55 hover:bg-white hover:text-black backdrop-blur-sm';

  return (
    <div ref={wrapperRef} className="relative h-[122dvh] w-full bg-[var(--bg-page)]">
      <section
        ref={sectionRef}
        className="sticky top-0 h-[100dvh] min-h-[540px] w-full overflow-hidden bg-[var(--bg-page)] flex items-start justify-center"
      >
        <div
          ref={mediaBoxRef}
          className="relative w-[92vw] md:w-[94vw] h-[78dvh] md:h-[82dvh] mt-[72px] md:mt-[80px] rounded-[14px] md:rounded-[18px] overflow-hidden bg-black will-change-[clip-path,transform,width,height,margin-top,border-radius]"
          style={{
            clipPath: introComplete ? undefined : 'inset(100% 0% 0% 0%)',
          }}
        >
          {heroSec?.mediaType === 'image' && heroSec.imageUrl ? (
            <ResolvedImage
              src={heroSec.imageUrl}
              alt={heroSec.heading || 'ASK Studios'}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <ResolvedVideo
              className="h-full w-full object-cover object-center"
              src={heroSec?.videoUrl || '/assets/video/hero-d5-medium.mp4'}
              mobileSrc={
                heroSec?.videoUrl &&
                heroSec.videoUrl !== '/assets/video/hero-d5-medium.mp4' &&
                heroSec.mobileVideoUrl === '/assets/video/hero-d5-low.mp4'
                  ? undefined
                  : heroSec?.mobileVideoUrl || (heroSec?.videoUrl ? undefined : '/assets/video/hero-d5-low.mp4')
              }
              poster={heroSec?.posterUrl || heroSec?.imageUrl || '/assets/cinema/proto-hero-pool.webp'}
            />
          )}

          {/* Subtle contrast vignette only where typography sits */}
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{ background: scrimStyle }}
            aria-hidden="true"
          />

          {/* Minimal bold Neue Helvetica heading + essential CTAs over hero video */}
          <div
            ref={textOverlayRef}
            className={`absolute inset-x-0 bottom-0 z-20 flex flex-col md:flex-row md:items-end justify-between gap-5 px-5 sm:px-8 md:px-12 pb-6 sm:pb-8 md:pb-12 transition-colors duration-500 ${overlayTextCls}`}
            style={{ opacity: introComplete ? undefined : 0 }}
          >
            <h1
              className="ask-heading text-[clamp(2rem,5vw,4.5rem)] leading-[0.96] max-w-2xl"
              style={{ textShadow: overlayShadow }}
            >
              {heroSec?.heading || 'Architecture Designed Around Life.'}
            </h1>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {(heroSec?.buttons || [
                { label: 'Projects →', link: '/projects' },
                { label: 'Contact', link: '/contact' },
              ]).slice(0, 2).map((btn, i) => (
                <button
                  key={`${btn.label}-${i}`}
                  type="button"
                  onClick={() => transitionTo(btn.link)}
                  className={`px-5 py-2.5 rounded-[var(--radius-md)] font-mono-arch text-[11px] tracking-[0.14em] uppercase transition-colors duration-300 cursor-pointer ${
                    i === 0 ? primaryBtnCls : secondaryBtnCls
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
