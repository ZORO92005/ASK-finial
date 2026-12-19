import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import '../../lib/gsapEffects';
import { CornerTicks } from './CornerTicks';

interface ImageMaskRevealProps {
  src: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  ticks?: boolean;
  tone?: 'dark' | 'light';
  parallaxY?: number;
  loading?: 'eager' | 'lazy';
  fromClip?: string;
}

export function ImageMaskReveal({
  src,
  alt,
  aspectClass = 'aspect-[16/10]',
  className = '',
  ticks = true,
  tone = 'dark',
  parallaxY = -36,
  loading = 'lazy',
  fromClip = 'inset(16% 0% 0% 0%)',
}: ImageMaskRevealProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const hoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const wrap = wrapRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return;

    const mm = gsap.matchMedia();

    mm.add('(min-width: 768px)', () => {
      gsap.effects.mark3ClipReveal(wrap, { trigger: wrap, fromClip });
      gsap.effects.mark3ImageScaleScrub(img, { trigger: wrap, y: parallaxY });
    });

    mm.add('(max-width: 767px)', () => {
      gsap.effects.mark3ClipReveal(wrap, { trigger: wrap, duration: 1.05, fromClip: 'inset(10% 0% 0% 0%)' });
      gsap.effects.mark3ImageScaleScrub(img, { trigger: wrap, y: Math.round(parallaxY * 0.55), fromScale: 1.12 });
    });

    return () => mm.revert();
  }, [parallaxY, fromClip, src]);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const wrap = wrapRef.current;
    const hoverLayer = hoverRef.current;
    if (!wrap || !hoverLayer) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const scaleTo = gsap.quickTo(hoverLayer, 'scale', { duration: 0.75, ease: 'power3.out' });
    const xTo = gsap.quickTo(hoverLayer, 'x', { duration: 0.75, ease: 'power3.out' });
    const yTo = gsap.quickTo(hoverLayer, 'y', { duration: 0.75, ease: 'power3.out' });

    const onEnter = () => scaleTo(1.045);
    const onMove = (e: MouseEvent) => {
      const rect = wrap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      xTo(nx * -10);
      yTo(ny * -8);
    };
    const onLeave = () => {
      scaleTo(1);
      xTo(0);
      yTo(0);
    };

    wrap.addEventListener('mouseenter', onEnter);
    wrap.addEventListener('mousemove', onMove, { passive: true });
    wrap.addEventListener('mouseleave', onLeave);

    return () => {
      wrap.removeEventListener('mouseenter', onEnter);
      wrap.removeEventListener('mousemove', onMove);
      wrap.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className={`group relative overflow-hidden bg-[#EAE6DD] ${aspectClass} ${className}`}
    >
      {ticks && <CornerTicks tone={tone} />}
      <div ref={hoverRef} className="h-full w-full will-change-transform">
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={loading}
          className="h-full w-full object-cover object-center will-change-transform"
        />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#A78BFA]/0 via-transparent to-[#A78BFA]/15 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    </div>
  );
}
