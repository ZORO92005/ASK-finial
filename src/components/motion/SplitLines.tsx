import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import '../../lib/gsapEffects';

interface SplitLinesProps {
  lines: string[];
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'div';
  className?: string;
  lineClassName?: string;
  triggerOnScroll?: boolean;
  delay?: number;
  stagger?: number;
}

export function SplitLines({
  lines,
  as: Tag = 'h2',
  className = '',
  lineClassName = '',
  triggerOnScroll = true,
  delay = 0,
  stagger = 0.08,
}: SplitLinesProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || prefersReducedMotion()) return;

    const innerLines = el.querySelectorAll('.split-line-inner');
    const ctx = gsap.context(() => {
      gsap.effects.mark3LineReveal(innerLines, {
        stagger,
        delay,
        trigger: triggerOnScroll ? el : null,
      });
    }, containerRef);

    return () => ctx.revert();
  }, [delay, stagger, triggerOnScroll]);

  return (
    <Tag ref={containerRef as React.RefObject<never>} className={className}>
      {lines.map((line, i) => (
        <span key={i} className={`block overflow-hidden pb-[0.1em] -mb-[0.1em] ${lineClassName}`}>
          <span className="split-line-inner block">{line}</span>
        </span>
      ))}
    </Tag>
  );
}
