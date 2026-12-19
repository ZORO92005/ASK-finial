import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import {
  ASSET_CHECKLIST,
  DECISIONS_REQUIRED,
  DO_NOT_COPY,
  STUDIO_SECTIONS,
} from '../data/pdfContent';

export function AboutPage() {
  useDocumentMeta(
    'About Us — Studio Identity & Checklist',
    'The Studio page is the firm’s fuller identity and credibility page: who the firm is, what it specialises in, where it works and who leads the work.',
    '/about'
  );
  const { transitionTo } = usePageTransition();
  const lenisRef = useLenis(!prefersReducedMotion());

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SplitLines
            lines={['05. Studio page']}
            as="div"
            triggerOnScroll={false}
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
          />
          <SplitLines
            lines={['About Us & Studio Identity']}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-5xl sm:text-6xl md:text-7xl leading-[0.95] mb-6"
          />
          <SplitWords
            text="The Studio page is the firm's fuller identity and credibility page. It should answer who the firm is, what it specialises in, where it works and who leads the work."
            triggerOnScroll={false}
            className="max-w-2xl text-base text-[#77746E] leading-relaxed mb-12"
          />

          <div className="mb-16">
            <ImageMaskReveal
              src="/assets/d5/d5-golden-aerial.webp"
              alt="Studio architectural aerial view"
              aspectClass="aspect-[21/9]"
              loading="eager"
              parallaxY={-28}
            />
          </div>

          <HairlineRule className="mb-10" />

          {/* 05. Studio Page Sections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-20">
            {STUDIO_SECTIONS.map((s) => (
              <div key={s.order} className="border border-[#242421]/14 p-6">
                <div className="flex items-baseline justify-between mb-3">
                  <h2 className="font-display text-3xl">{s.section}</h2>
                  <span className="font-mono-arch text-xs text-[#77746E]">{s.order}</span>
                </div>
                <SplitWords text={s.include} className="text-sm text-[#77746E] leading-relaxed" />
              </div>
            ))}
          </div>

          <div className="bg-[#D9D5CD] p-6 md:p-8 mb-20 border border-[#242421]/15">
            <SplitWords
              text="Avoid invented history, inflated team size, unsupported superlatives and decorative award logos without permission or evidence."
              className="text-sm md:text-base text-[#242421]"
            />
          </div>

          {/* 11. Content and Asset Checklist */}
          <SplitLines
            lines={['11. Content and asset checklist']}
            as="h2"
            className="font-display text-4xl md:text-5xl mb-8"
          />
          <div className="divide-y divide-[#242421]/15 border-y border-[#242421]/15 mb-20">
            {ASSET_CHECKLIST.map((row) => (
              <div key={row.item} className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-7 text-sm font-medium">{row.item}</div>
                <div className="sm:col-span-3 font-mono-arch text-xs text-[#77746E]">{row.owner}</div>
                <div className="sm:col-span-2 font-mono-arch text-xs uppercase text-[#242421]">
                  {row.status}
                </div>
              </div>
            ))}
          </div>

          {/* 14 & 15 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mb-16">
            <div className="bg-[#242421] text-[#F4F2ED] p-8">
              <SplitLines
                lines={['14. What not to copy blindly']}
                as="h2"
                className="font-display text-3xl mb-6"
              />
              <ul className="space-y-4 text-sm text-[#F4F2ED]/85 leading-relaxed">
                {DO_NOT_COPY.map((item, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono-arch text-xs text-[#D9D5CD]">0{i + 1}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-[#242421]/15 p-8">
              <SplitLines
                lines={['15. Decisions required from the firm']}
                as="h2"
                className="font-display text-3xl mb-6"
              />
              <ul className="space-y-3 text-sm text-[#77746E] leading-relaxed">
                {DECISIONS_REQUIRED.map((item, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono-arch text-xs text-[#242421]">0{i + 1}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <button
            type="button"
            onClick={() => transitionTo('/contact')}
            className="bg-[#242421] text-[#F4F2ED] px-7 py-4 font-mono-arch text-xs tracking-[0.16em] uppercase hover:bg-[#77746E] transition-colors cursor-pointer"
          >
            Proceed to Contact Us →
          </button>
        </div>
      </main>

      <Footer
        onBackToTop={() => {
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.1 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
