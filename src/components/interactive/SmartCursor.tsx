import { useEffect, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';

export function SmartCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || prefersReducedMotion()) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    setEnabled(true);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const el = cursorRef.current;
    if (!el) return;

    const xTo = gsap.quickTo(el, 'x', { duration: 0.22, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.22, ease: 'power3.out' });

    const onMove = (e: MouseEvent) => {
      xTo(e.clientX + 14);
      yTo(e.clientY + 14);

      const target = (e.target as HTMLElement | null)?.closest('[data-cursor]') as HTMLElement | null;
      const nextLabel = target?.getAttribute('data-cursor') ?? null;
      setLabel(nextLabel);
    };

    const onLeave = () => setLabel(null);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className={`pointer-events-none fixed top-0 left-0 z-[70] transition-opacity duration-200 ${
        label ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="bg-[#242421]/92 text-[#F4F2ED] border border-[#A78BFA]/45 px-3 py-1 rounded-full font-mono-arch text-[10px] tracking-[0.16em] uppercase backdrop-blur-sm shadow-lg">
        {label}
      </div>
    </div>
  );
}
