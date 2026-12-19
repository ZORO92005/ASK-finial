import { MATERIAL_PLATES } from '../data/studioData';
import { ImageMaskReveal } from './motion/ImageMaskReveal';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { HairlineRule } from './motion/HairlineRule';

export function MaterialsSection() {
  return (
    <section
      id="materials"
      className="relative bg-[#EAE6DD] text-[#0E0E0D] border-x-[12px] md:border-x-[18px] border-[#0E0E0D] px-6 md:px-14 py-24 md:py-32"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
          <div>
            <SplitLines
              lines={['05 / Materiality & Details']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-3"
            />
            <SplitLines
              lines={['Tactile Permanence']}
              as="h2"
              className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.98]"
            />
          </div>
          <SplitWords
            text="Six foundational surfaces—quarried stone, kiln-dried timber, mineral plaster, and anodized metal—curated to weather with quiet dignity."
            className="max-w-md text-sm text-[#5C5952] leading-relaxed"
          />
        </div>

        <HairlineRule className="mb-14" />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {MATERIAL_PLATES.map((mat, idx) => (
            <div key={mat.name} className="group">
              <ImageMaskReveal
                src={mat.image}
                alt={mat.name}
                aspectClass="aspect-square"
                parallaxY={idx % 2 === 0 ? -20 : -30}
              />
              <div className="mt-3 flex items-baseline justify-between pb-3">
                <SplitLines lines={[mat.name]} as="div" className="font-display text-2xl" />
                <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#5C5952]">
                  {mat.origin}
                </span>
              </div>
              <HairlineRule />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
