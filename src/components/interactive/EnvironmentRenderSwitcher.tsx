import { useState } from 'react';
import { CornerTicks } from '../motion/CornerTicks';

const LIGHTING_STATES = [
  {
    id: 'day',
    label: 'Day',
    src: '/assets/cinema/hero-sunlit-ridge.webp',
    alt: 'Daylight architectural elevation',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    src: '/assets/cinema/hero-crimson-terrace.webp',
    alt: 'Sunset architectural terrace',
  },
  {
    id: 'night',
    label: 'Night',
    src: '/assets/d5/d5-night-pool.webp',
    alt: 'Night architectural reflecting pool',
  },
];

export function EnvironmentRenderSwitcher() {
  const [active, setActive] = useState(0);
  const current = LIGHTING_STATES[active];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <span className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E]">
          Environment Lighting Study
        </span>
        <div className="flex gap-2">
          {LIGHTING_STATES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(idx)}
              className={`px-3.5 py-1.5 font-mono-arch text-[11px] uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                idx === active
                  ? 'bg-[#242421] text-[#F4F2ED] border-[#242421]'
                  : 'border-[#242421]/20 text-[#242421] hover:border-[#242421]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative aspect-[16/9] w-full overflow-hidden border border-[#242421]/18 bg-[#242421]">
        <CornerTicks tone="light" />
        <img
          src={current.src}
          alt={current.alt}
          loading="lazy"
          className="h-full w-full object-cover transition-opacity duration-500"
        />
      </div>
    </div>
  );
}
