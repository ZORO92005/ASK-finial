import { useState } from 'react';
import { CornerTicks } from '../motion/CornerTicks';
import { SplitLines } from '../motion/SplitLines';
import { HairlineRule } from '../motion/HairlineRule';

const MATERIALS = [
  {
    name: 'Gran Pietra Stone',
    category: 'Natural Stone',
    texture: 'Honed basalt mineral surface',
    image: '/assets/materials/gran-pietra-stone-1024.webp',
  },
  {
    name: 'Walnut Timber',
    category: 'Wood',
    texture: 'Quarter-sawn architectural grain',
    image: '/assets/materials/walnut-timber-1024.webp',
  },
  {
    name: 'Mineral Plaster',
    category: 'Mineral Surface',
    texture: 'Hand-troweled matte lime finish',
    image: '/assets/materials/mineral-plaster-1024.webp',
  },
  {
    name: 'Brushed Metal',
    category: 'Metal',
    texture: 'Anodized architectural trim',
    image: '/assets/materials/brushed-metal-1024.webp',
  },
  {
    name: 'Carrara Marble',
    category: 'Marble',
    texture: 'Veined honed stone slab',
    image: '/assets/materials/carrara-marble-1024.webp',
  },
  {
    name: 'Warm Oak',
    category: 'Wood',
    texture: 'Natural oil timber soffit',
    image: '/assets/materials/warm-oak-1024.webp',
  },
];

export function MaterialExplorer() {
  const [selected, setSelected] = useState(0);
  const current = MATERIALS[selected];

  return (
    <section className="bg-[#D9D5CD] text-[#242421] border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 py-24 md:py-28">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <div className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3">
              Material Explorer
            </div>
            <SplitLines
              lines={['Tactile Surface Library']}
              as="h2"
              className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.98]"
            />
          </div>
          <span className="font-mono-arch text-xs uppercase tracking-[0.14em] text-[#77746E]">
            {current.category}
          </span>
        </div>

        <HairlineRule className="mb-10" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div
              data-cursor="Inspect"
              className="relative aspect-square max-w-lg overflow-hidden border border-[#242421]/18 bg-[#F4F2ED]"
            >
              <CornerTicks tone="dark" />
              <img
                src={current.image}
                alt={current.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-2">
                {current.category}
              </div>
              <h3 className="font-display text-4xl md:text-5xl mb-2">{current.name}</h3>
              <p className="text-sm md:text-base text-[#242421]/80">{current.texture}</p>
            </div>

            <HairlineRule />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {MATERIALS.map((m, idx) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setSelected(idx)}
                  className={`p-3 text-left border transition-colors cursor-pointer ${
                    idx === selected
                      ? 'bg-[#242421] text-[#F4F2ED] border-[#242421]'
                      : 'bg-[#F4F2ED]/60 text-[#242421] border-[#242421]/15 hover:border-[#242421]'
                  }`}
                >
                  <div className="font-mono-arch text-[10px] uppercase tracking-[0.12em] opacity-70 mb-1">
                    {m.category}
                  </div>
                  <div className="font-display text-lg leading-tight">{m.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
