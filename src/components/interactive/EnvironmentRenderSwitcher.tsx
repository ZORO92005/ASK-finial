import { useState } from 'react';

const LIGHTING_STATES = [
  { id: 'day', label: 'Day', src: '/assets/cinema/hero-sunlit-ridge.webp', alt: 'Daylight elevation' },
  { id: 'sunset', label: 'Sunset', src: '/assets/cinema/hero-crimson-terrace.webp', alt: 'Sunset terrace' },
  { id: 'night', label: 'Night', src: '/assets/d5/d5-night-pool.webp', alt: 'Night reflecting pool' },
];

export function EnvironmentRenderSwitcher() {
  const [active, setActive] = useState(0);
  const current = LIGHTING_STATES[active];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <span className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          Lighting
        </span>
        <div className="flex gap-2">
          {LIGHTING_STATES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(idx)}
              className={`px-3.5 py-1.5 rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                idx === active
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-page)] border-[var(--ink-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-black">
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
