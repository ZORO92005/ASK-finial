import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { ASK_SERVICES } from '../data/askStudioData';
import { CmsServiceItem, useCms } from '../data/cmsStore';
import { CmsCustomSections } from '../components/CmsCustomSections';
import { ResolvedVideo } from '../components/ResolvedVideo';

export function ServicesPage() {
  useDocumentMeta(
    'Services — ASK Architectural Studio',
    'Architectural design, residential planning, commercial design, 3D visualisation, structural planning, and floor plans & 3D elevations.',
    '/services'
  );
  const { transitionTo } = usePageTransition();
  const { activeSnapshot } = useCms();
  const lenisRef = useLenis(!prefersReducedMotion());
  const servicesList: CmsServiceItem[] =
    activeSnapshot.services.length > 0 ? activeSnapshot.services : ASK_SERVICES;
  const pageSections = activeSnapshot.pages.services;
  const headerSec = pageSections.find((s) => s.id === 'services-header');

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Services"
            items={[
              { label: 'Services & Capabilities', path: '/services', matchPrefixes: ['/architecture'] },
              { label: 'Studio Profile & Process', path: '/studio', matchPrefixes: ['/about'] },
            ]}
          />
          <SplitLines
            lines={[headerSec?.eyebrow || 'Practice Capabilities']}
            as="div"
            triggerOnScroll={false}
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
          />
          <SplitLines
            lines={[headerSec?.heading || 'Architectural Services']}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-5xl sm:text-6xl md:text-7xl leading-[0.95] mb-6"
          />
          <SplitWords
            text={
              headerSec?.subheading ||
              'ASK Architectural Studio offers architectural design, residential and commercial planning, 3D architectural visualisation, structural planning, floor plans, and Vastu-oriented residential planning where applicable.'
            }
            triggerOnScroll={false}
            className="max-w-2xl text-base text-[#77746E] leading-relaxed mb-12"
          />

          <HairlineRule className="mb-16" />

          <div className="flex flex-col gap-20">
            {servicesList.map((srv, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <article
                  key={srv.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center"
                >
                  <div className={isEven ? 'md:col-span-6 md:order-1' : 'md:col-span-6 md:order-2'}>
                    {srv.videoUrl ? (
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-xl)] bg-[#141413]">
                        <ResolvedVideo src={srv.videoUrl} poster={srv.image} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <ImageMaskReveal
                        src={srv.image}
                        alt={srv.title}
                        aspectClass="aspect-[16/10]"
                        parallaxY={isEven ? -24 : -32}
                      />
                    )}
                  </div>

                  <div className={isEven ? 'md:col-span-6 md:order-2' : 'md:col-span-6 md:order-1'}>
                    <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-2">
                      Service {srv.index}
                    </div>
                    <SplitLines
                      lines={[srv.title]}
                      as="h2"
                      className="font-display text-3xl sm:text-4xl md:text-5xl mb-4"
                    />
                    <SplitWords
                      text={srv.description}
                      className="text-sm md:text-base text-[#77746E] leading-relaxed mb-6"
                    />
                    <HairlineRule className="mb-4" />
                    <div className="flex flex-wrap gap-2 mb-6">
                      {srv.capabilities.map((cap) => (
                        <span
                          key={cap}
                          className="border border-[#242421]/20 px-3 py-1 font-mono-arch text-[11px] uppercase"
                        >
                          {cap}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => transitionTo('/contact')}
                      className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#242421] hover:underline cursor-pointer"
                    >
                      Enquire About {srv.title} →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>

      <CmsCustomSections sections={pageSections} />

      <Footer
        onBackToTop={() => {
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.1 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
