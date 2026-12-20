import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, EASE_EDITORIAL, prefersReducedMotion } from '../lib/gsap';
import { CornerTicks } from './motion/CornerTicks';
import { usePageTransition } from './PageTransition';
import { useTheme } from './ThemeProvider';
import { ASK_STUDIO } from '../data/askStudioData';
import { useCms } from '../data/cmsStore';
import { ResolvedVideo } from './ResolvedVideo';
import { ResolvedImage } from './ResolvedImage';

interface HeroSectionProps {
  introComplete: boolean;
  onDiscoverClick?: () => void;
}

export function HeroSection({ introComplete, onDiscoverClick }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const mediaBoxRef = useRef<HTMLDivElement>(null);
  const wordmarkBandRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLDivElement>(null);
  const navBarRef = useRef<HTMLElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const { transitionTo } = usePageTransition();
  const { isDark, toggleTheme } = useTheme();
  const { activeSnapshot } = useCms();
  const heroSec = activeSnapshot.pages.home.find((s) => s.id === 'home-hero');

  useEffect(() => {
    if (!introComplete || prefersReducedMotion()) return;
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.hero-enter-line',
        { yPercent: 110, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 1.35,
          stagger: 0.1,
          ease: EASE_EDITORIAL,
          delay: 0.08,
          clearProps: 'transform',
        }
      );
      gsap.fromTo(
        '.hero-nav-item',
        { yPercent: 75, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 1.0,
          stagger: 0.07,
          ease: EASE_EDITORIAL,
          delay: 0.12,
          clearProps: 'transform',
        }
      );
      gsap.fromTo(
        mediaBoxRef.current,
        { clipPath: 'inset(10% 8% 10% 8%)', scale: 1.06 },
        { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.6, ease: EASE_EDITORIAL }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [introComplete]);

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
          end: '+=140%',
          pin: true,
          scrub: 1.6,
          anticipatePin: 1,
        },
      });

      tl.fromTo(
        mediaBoxRef.current,
        { width: '56vw', height: '44dvh', borderRadius: '0px' },
        { width: '100vw', height: '100dvh', duration: 1, ease: 'none' },
        0
      );

      tl.fromTo(scrimRef.current, { opacity: 0.16 }, { opacity: 0.56, duration: 0.85, ease: 'none' }, 0.15);

      tl.to(
        wordmarkBandRef.current,
        { yPercent: -100, opacity: 0, duration: 0.55, ease: 'power2.inOut' },
        0
      );

      tl.to(
        navBarRef.current,
        { y: -90, color: '#F4F2ED', duration: 0.6, ease: 'power2.inOut', roundProps: 'y' },
        0.05
      );

      tl.to(
        headlineRef.current,
        { color: '#F4F2ED', y: -24, duration: 0.85, ease: 'none', roundProps: 'y' },
        0.15
      );

      tl.fromTo(
        pillRef.current,
        { y: 32, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, ease: 'power2.out' },
        0.62
      );
    });

    mm.add('(max-width: 767px), (max-height: 579px)', () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=95%',
          pin: true,
          scrub: 1.35,
        },
      });

      tl.fromTo(
        mediaBoxRef.current,
        { width: '86vw', height: '42dvh' },
        { width: '100vw', height: '100dvh', duration: 1, ease: 'none' },
        0
      );
      tl.fromTo(scrimRef.current, { opacity: 0.18 }, { opacity: 0.52, duration: 0.85 }, 0.1);
      tl.to(wordmarkBandRef.current, { yPercent: -100, opacity: 0, duration: 0.5 }, 0);
      tl.to(headlineRef.current, { color: '#F4F2ED', y: -16, duration: 0.7 }, 0.2);
    });

    return () => {
      mm.revert();
      ScrollTrigger.refresh();
    };
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const section = sectionRef.current;
    const mediaBox = mediaBoxRef.current;
    if (!section || !mediaBox) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const xTo = gsap.quickTo(mediaBox, 'x', { duration: 0.9, ease: 'power3.out' });
    const yTo = gsap.quickTo(mediaBox, 'y', { duration: 0.9, ease: 'power3.out' });

    const onMove = (e: MouseEvent) => {
      const rect = section.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      xTo(nx * 18);
      yTo(ny * 14);
    };

    const onLeave = () => {
      xTo(0);
      yTo(0);
    };

    section.addEventListener('mousemove', onMove, { passive: true });
    section.addEventListener('mouseleave', onLeave);
    return () => {
      section.removeEventListener('mousemove', onMove);
      section.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative h-[100dvh] min-h-[540px] w-full overflow-hidden bg-[#F4F2ED] text-[#242421] border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421]"
    >
      <div
        ref={wordmarkBandRef}
        className="relative z-20 flex items-center justify-between bg-[#242421] text-[#F4F2ED] px-3 sm:px-5 md:px-8 py-2.5 sm:py-3 md:py-4 will-change-transform"
      >
        <span className="hero-nav-item flex items-center gap-2 sm:gap-3 font-display text-2xl sm:text-4xl md:text-5xl tracking-[-0.02em] leading-none">
          <svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path d="M22 14H14V50H22" stroke="#F4F2ED" strokeWidth="4" />
            <path d="M42 14H50V50H42" stroke="#F4F2ED" strokeWidth="4" />
            <rect x="27" y="27" width="10" height="10" fill="#A78BFA" />
          </svg>
          <span>
            ASK <span className="text-[#D9D5CD] italic">Architectural Studio</span>
          </span>
        </span>
        <span className="hero-nav-item hidden sm:inline font-mono-arch text-[10px] md:text-xs tracking-[0.18em] uppercase text-[#F4F2ED]/70">
          Est. {ASK_STUDIO.established}
        </span>
      </div>

      <nav
        ref={navBarRef}
        className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 md:px-10 py-3 md:py-4 text-[11px] sm:text-xs md:text-sm tracking-[0.06em] uppercase font-medium"
        aria-label="Hero Navigation"
      >
        <div className="flex items-center gap-3 sm:gap-5 md:gap-8">
          <button type="button" onClick={() => transitionTo('/studio')} className="hero-nav-item hover:opacity-70 transition-opacity cursor-pointer">
            Studio
          </button>
          <button type="button" onClick={() => transitionTo('/projects')} className="hero-nav-item hover:opacity-70 transition-opacity cursor-pointer">
            Projects
          </button>
          <button type="button" onClick={() => transitionTo('/services')} className="hero-nav-item hover:opacity-70 transition-opacity cursor-pointer">
            Services
          </button>
        </div>
        <div className="hero-nav-item hidden lg:block font-mono-arch text-[11px] opacity-70">
          {ASK_STUDIO.locations}
        </div>
        <div className="flex items-center gap-4 md:gap-6">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="hero-nav-item flex items-center gap-2 font-mono-arch text-[11px] tracking-[0.14em] uppercase border border-[#242421]/25 px-3 py-1.5 rounded-full hover:border-[#A78BFA] transition-colors cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-[#A78BFA]" />
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
          <button type="button" onClick={() => transitionTo('/contact')} className="hero-nav-item hover:opacity-70 transition-opacity cursor-pointer">
            Contact
          </button>
        </div>
      </nav>

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          ref={mediaBoxRef}
          className="relative w-[min(86vw,70dvh)] md:w-[clamp(44vw,56vw,68vw)] h-[clamp(30dvh,42dvh,48dvh)] overflow-hidden bg-[#242421] will-change-[width,height,transform]"
        >
          <CornerTicks tone="light" />
          {heroSec?.mediaType === 'image' && heroSec.imageUrl ? (
            <ResolvedImage
              src={heroSec.imageUrl}
              alt={heroSec.heading || 'ASK Architectural Studio'}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <ResolvedVideo
              className="h-full w-full object-cover object-center"
              src={heroSec?.videoUrl || '/assets/video/hero-d5-medium.mp4'}
              mobileSrc={heroSec?.mobileVideoUrl || '/assets/video/hero-d5-low.mp4'}
              poster={heroSec?.posterUrl || '/assets/cinema/proto-hero-pool.webp'}
            />
          )}
          <div
            ref={scrimRef}
            className="absolute inset-0 bg-[#242421]"
            style={{ opacity: heroSec?.scrimOpacity ?? 0.16 }}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col md:flex-row md:items-end justify-between gap-4 px-4 sm:px-6 md:px-10 pb-5 sm:pb-6 md:pb-10">
        <div className="flex flex-col gap-3">
          <div className="pointer-events-auto flex flex-wrap gap-3">
            {(heroSec?.buttons || [
              { label: 'Explore Projects →', link: '/projects' },
              { label: 'Contact', link: '/contact' },
            ]).map((btn, i) => (
              <button
                key={`${btn.label}-${i}`}
                type="button"
                onClick={() => transitionTo(btn.link)}
                className={
                  i === 0
                    ? 'hero-enter-line bg-[#242421] text-[#F4F2ED] border border-[#F4F2ED]/20 px-4 py-2.5 font-mono-arch text-[11px] tracking-[0.15em] uppercase hover:bg-[#A78BFA] hover:text-[#141413] transition-colors cursor-pointer'
                    : 'hero-enter-line bg-[#F4F2ED]/90 text-[#242421] border border-[#242421]/25 px-4 py-2.5 font-mono-arch text-[11px] tracking-[0.15em] uppercase hover:bg-[#242421] hover:text-[#F4F2ED] transition-colors cursor-pointer'
                }
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div ref={headlineRef} className="md:text-right max-w-2xl">
          <h1 className="font-display text-[clamp(2.2rem,5.2vw,4.75rem)] leading-[0.95] tracking-[-0.02em]">
            <span className="block overflow-hidden">
              <span className="hero-enter-line block">
                {heroSec?.heading || 'Architecture Designed Around Life.'}
              </span>
            </span>
          </h1>
          <p className="hero-enter-line mt-3 text-xs sm:text-sm opacity-80 max-w-md md:ml-auto">
            {heroSec?.subheading ||
              'Residential & commercial architecture, 3D visualisation, and structural planning — established 2020.'}
          </p>
        </div>
      </div>

      <button
        ref={pillRef}
        type="button"
        onClick={onDiscoverClick}
        className="opacity-0 absolute bottom-6 left-1/2 -translate-x-1/2 z-30 hidden md:flex items-center gap-3 bg-[#242421]/92 text-[#F4F2ED] border border-[#F4F2ED]/20 px-5 py-2.5 rounded-full text-xs tracking-[0.14em] uppercase backdrop-blur-sm hover:border-[#A78BFA] transition-colors cursor-pointer"
      >
        <span>ASK Studio</span>
        <span className="text-[#A78BFA]">|</span>
        <span>Discover +</span>
      </button>
    </section>
  );
}
