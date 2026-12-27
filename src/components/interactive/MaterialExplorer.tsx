import { useState } from 'react';
import { SplitLines } from '../motion/SplitLines';
import { HairlineRule } from '../motion/HairlineRule';

const MATERIALS = [
  { name: 'Gran Pietra', image: '/assets/materials/gran-pietra-stone-1024.webp' },
  { name: 'Walnut', image: '/assets/materials/walnut-timber-1024.webp' },
  { name: 'Plaster', image: '/assets/materials/mineral-plaster-1024.webp' },
  { name: 'Brushed Metal', image: '/assets/materials/brushed-metal-1024.webp' },
  { name: 'Carrara', image: '/assets/materials/carrara-marble-1024.webp' },
  { name: 'Warm Oak', image: '/assets/materials/warm-oak-1024.webp' },
];

export function MaterialExplorer() {
  const [selected, setSelected] = useState(0);
  const current = MATERIALS[selected];

  return (
    <section className="bg-[var(--bg-surface)] text-[var(--ink-primary)] px-5 sm:px-8 md:px-14 py-20 md:py-28 border-t border-[var(--border-subtle)]">
      <div className="max-w-7xl mx-auto">
        <div className="font-mono-arch text-[11px] tracking-[0.2em] uppercase text-[var(--ink-muted)] mb-3">
          Library
        </div>
        <SplitLines
          lines={['Materials']}
          as="h2"
          className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94] mb-8"
        />
        <HairlineRule className="mb-10" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="relative aspect-square max-w-lg overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <img
                src={current.image}
                alt={current.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <h3 className="ask-heading text-4xl md:text-5xl">{current.name}</h3>
            <HairlineRule />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {MATERIALS.map((m, idx) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setSelected(idx)}
                  className={`p-4 text-left rounded-[var(--radius-md)] border transition-colors cursor-pointer ${
                    idx === selected
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-page)] border-[var(--ink-primary)]'
                      : 'bg-[var(--bg-page)] text-[var(--ink-primary)] border-[var(--border-subtle)] hover:border-[var(--ink-primary)]'
                  }`}
                >
                  <div className="ask-heading text-lg leading-tight">{m.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
