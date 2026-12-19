import { ImageMaskReveal } from './motion/ImageMaskReveal';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { HairlineRule } from './motion/HairlineRule';
import { usePageTransition } from './PageTransition';

export function FeaturedStorySection() {
  const { transitionTo } = usePageTransition();

  return (
    <section className="relative bg-[#0E0E0D] text-[#F5F3EE] px-6 md:px-14 py-24 md:py-36">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <SplitLines
              lines={['Featured Monograph · 2026']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-3"
            />
            <SplitLines
              lines={['Cantilever Pool Villa']}
              as="h2"
              className="font-display text-4xl sm:text-6xl md:text-7xl leading-[0.95]"
            />
          </div>
          <button
            type="button"
            onClick={() => transitionTo('/work/cantilever-pool-villa')}
            className="font-mono-arch text-xs tracking-[0.16em] uppercase border border-[#F5F3EE]/30 px-5 py-3 hover:border-[#A68966] hover:text-[#A68966] transition-colors self-start md:self-auto cursor-pointer"
          >
            Read Full Monograph →
          </button>
        </div>

        <HairlineRule tone="light" className="mb-14" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <ImageMaskReveal
              src="/assets/d5/d5-night-pool.webp"
              alt="Cantilever Pool Villa twilight elevation"
              aspectClass="aspect-[21/9]"
              tone="light"
              parallaxY={-32}
              fromClip="inset(0% 16% 0% 0%)"
            />
          </div>
          <div className="lg:col-span-4 flex flex-col justify-between gap-8">
            <SplitWords
              text="Suspended 4.8 meters above a dark basalt reflecting court, the primary living volume frames coastal twilight while passive overhangs shield the interior from midday heat."
              className="text-[#F5F3EE]/80 text-sm md:text-base leading-relaxed"
            />
            <HairlineRule tone="light" />
            <div className="grid grid-cols-2 gap-4 font-mono-arch text-[11px] uppercase tracking-[0.14em]">
              <div>
                <span className="block text-[#F5F3EE]/45 mb-1">Span</span>
                <span>4.8m Cantilever</span>
              </div>
              <div>
                <span className="block text-[#F5F3EE]/45 mb-1">Primary Material</span>
                <span>Gran Pietra Basalt</span>
              </div>
              <div>
                <span className="block text-[#F5F3EE]/45 mb-1">Water Court</span>
                <span>Thermal Reflecting</span>
              </div>
              <div>
                <span className="block text-[#F5F3EE]/45 mb-1">Status</span>
                <span>Visualization</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mt-10">
          <div className="md:col-span-7">
            <ImageMaskReveal
              src="/assets/panoramas/courtyard-terrace.webp"
              alt="Cantilever Pool Villa interior courtyard terrace"
              aspectClass="aspect-[16/9]"
              tone="light"
              parallaxY={-24}
            />
          </div>
          <div className="md:col-span-5">
            <ImageMaskReveal
              src="/assets/cinema/hero-crimson-terrace.webp"
              alt="Crimson sunset terrace view"
              aspectClass="aspect-[16/9] md:aspect-[4/3]"
              tone="light"
              parallaxY={-30}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
