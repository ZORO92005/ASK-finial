import { JOURNAL_ARTICLES } from '../data/studioData';
import { ImageMaskReveal } from './motion/ImageMaskReveal';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { HairlineRule } from './motion/HairlineRule';

export function JournalSection() {
  return (
    <section
      id="journal"
      className="relative bg-[#F5F3EE] text-[#0E0E0D] border-x-[12px] md:border-x-[18px] border-[#0E0E0D] px-6 md:px-14 py-24 md:py-32"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
          <div>
            <SplitLines
              lines={['06 / Journal & Insights']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-3"
            />
            <SplitLines
              lines={['Field Notes &', 'Spatial Research']}
              as="h2"
              className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.98]"
            />
          </div>
          <span className="font-mono-arch text-xs tracking-[0.16em] uppercase text-[#5C5952]">
            Monograph Dispatches
          </span>
        </div>

        <HairlineRule className="mb-14" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {JOURNAL_ARTICLES.map((article, idx) => (
            <article key={article.id} className="flex flex-col">
              <ImageMaskReveal
                src={article.image}
                alt={article.title}
                aspectClass="aspect-[16/10]"
                parallaxY={idx % 2 === 0 ? -20 : -28}
              />
              <div className="mt-5 flex items-center justify-between font-mono-arch text-[11px] tracking-[0.15em] uppercase text-[#5C5952]">
                <span className="text-[#A68966]">{article.category}</span>
                <span>{article.date}</span>
              </div>
              <SplitLines
                lines={[article.title]}
                as="h3"
                className="font-display text-2xl md:text-3xl leading-[1.1] mt-3 mb-3"
              />
              <SplitWords
                text={article.excerpt}
                className="text-sm text-[#5C5952] leading-relaxed"
              />
            </article>
          ))}
        </div>
      </div>

      <HairlineRule className="max-w-7xl mx-auto mt-24" />
    </section>
  );
}
