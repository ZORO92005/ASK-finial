import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const EASE_EDITORIAL = 'power3.out';
export const EASE_EXPO = 'expo.out';
export const EASE_SMOOTH = 'power2.inOut';

let effectsRegistered = false;

export function registerMark3Effects() {
  if (effectsRegistered) return;
  effectsRegistered = true;

  // 1. Masked Line Reveal
  gsap.registerEffect({
    name: 'mark3LineReveal',
    effect: (targets: gsap.TweenTarget, config: { duration?: number; stagger?: number; delay?: number; trigger?: Element | null }) => {
      return gsap.fromTo(
        targets,
        { yPercent: 115, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: config.duration ?? 1.25,
          stagger: config.stagger ?? 0.11,
          delay: config.delay ?? 0,
          ease: EASE_EDITORIAL,
          force3D: false,
          clearProps: 'transform',
          ...(config.trigger
            ? {
                scrollTrigger: {
                  trigger: config.trigger,
                  start: 'top 86%',
                  toggleActions: 'play none none none',
                },
              }
            : {}),
        }
      );
    },
    defaults: { duration: 1.25, stagger: 0.11, delay: 0 },
    extendTimeline: true,
  });

  // 2. Word-by-Word Masked Reveal
  gsap.registerEffect({
    name: 'mark3WordReveal',
    effect: (targets: gsap.TweenTarget, config: { duration?: number; stagger?: number; trigger?: Element | null }) => {
      return gsap.fromTo(
        targets,
        { yPercent: 100, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: config.duration ?? 0.9,
          stagger: config.stagger ?? 0.024,
          ease: EASE_EDITORIAL,
          force3D: false,
          clearProps: 'transform',
          ...(config.trigger
            ? {
                scrollTrigger: {
                  trigger: config.trigger,
                  start: 'top 88%',
                  toggleActions: 'play none none none',
                },
              }
            : {}),
        }
      );
    },
    defaults: { duration: 0.9, stagger: 0.024 },
    extendTimeline: true,
  });

  // 3. Architectural Hairline Draw
  gsap.registerEffect({
    name: 'mark3HairlineDraw',
    effect: (targets: gsap.TweenTarget, config: { duration?: number; trigger?: Element | null }) => {
      return gsap.fromTo(
        targets,
        { scaleX: 0, transformOrigin: 'left center' },
        {
          scaleX: 1,
          duration: config.duration ?? 1.3,
          ease: EASE_EXPO,
          ...(config.trigger
            ? {
                scrollTrigger: {
                  trigger: config.trigger,
                  start: 'top 90%',
                  toggleActions: 'play none none reverse',
                },
              }
            : {}),
        }
      );
    },
    defaults: { duration: 1.3 },
    extendTimeline: true,
  });

  // 4. Clip-Path Architectural Reveal
  gsap.registerEffect({
    name: 'mark3ClipReveal',
    effect: (targets: gsap.TweenTarget, config: { duration?: number; trigger?: Element | null; fromClip?: string }) => {
      return gsap.fromTo(
        targets,
        { clipPath: config.fromClip ?? 'inset(16% 0% 0% 0%)', opacity: 0.75 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          duration: config.duration ?? 1.45,
          ease: EASE_EXPO,
          force3D: true,
          ...(config.trigger
            ? {
                scrollTrigger: {
                  trigger: config.trigger,
                  start: 'top 88%',
                  toggleActions: 'play none none reverse',
                },
              }
            : {}),
        }
      );
    },
    defaults: { duration: 1.45, fromClip: 'inset(16% 0% 0% 0%)' },
    extendTimeline: true,
  });

  // 5. Scroll-Driven Image Scaling & Parallax
  gsap.registerEffect({
    name: 'mark3ImageScaleScrub',
    effect: (targets: gsap.TweenTarget, config: { trigger: Element; y?: number; fromScale?: number; toScale?: number }) => {
      return gsap.fromTo(
        targets,
        { scale: config.fromScale ?? 1.18, y: 18 },
        {
          scale: config.toScale ?? 1.0,
          y: config.y ?? -38,
          ease: 'none',
          force3D: true,
          scrollTrigger: {
            trigger: config.trigger,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.4,
          },
        }
      );
    },
    defaults: { y: -38, fromScale: 1.18, toScale: 1.0 },
    extendTimeline: true,
  });
}

registerMark3Effects();
