import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import '../../lib/gsapEffects';

interface SplitWordsProps {
  text: string;
  as?: 'p' | 'div' | 'span' | 'h3' | 'h4';
  className?: string;
  triggerOnScroll?: boolean;
  stagger?: number;
}

export function SplitWords({
  text,
  as: Tag = 'p',
  className = '',
  triggerOnScroll = true,
  stagger = 0.016,
}: SplitWordsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const words = text.split(' ');

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    const wordEls = el.querySelectorAll('.split-word-inner');
    const ctx = gsap.context(() => {
      gsap.effects.mark3WordReveal(wordEls, {
        stagger,
        trigger: triggerOnScroll ? el : null,
      });
    }, ref);

    return () => ctx.revert();
  }, [stagger, triggerOnScroll]);

  return (
    <Tag ref={ref as React.RefObject<never>} className={className}>
      {words.map((word, idx) => (
        <span key={idx} className="inline-block overflow-hidden align-bottom mr-[0.26em]">
          <span className="split-word-inner inline-block">{word}</span>
        </span>
      ))}
    </Tag>
  );
}
