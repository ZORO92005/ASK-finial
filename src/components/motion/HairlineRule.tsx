import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import '../../lib/gsapEffects';

interface HairlineRuleProps {
  tone?: 'dark' | 'light';
  className?: string;
}

export function HairlineRule({ tone = 'dark', className = '' }: HairlineRuleProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.effects.mark3HairlineDraw(el, { trigger: el });
    }, ref);

    return () => ctx.revert();
  }, []);

  const color = tone === 'light' ? 'bg-[#F5F3EE]/18' : 'bg-[#0E0E0D]/16';

  return <div ref={ref} className={`h-px w-full ${color} will-change-transform ${className}`} />;
}
