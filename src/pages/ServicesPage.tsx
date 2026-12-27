import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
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
  useDocumentMeta('Services — ASK Studios', 'ASK Studios services.', '/services');
  const { transitionTo } = usePageTransition();
  const { activeSnapshot } = useCms();
  const lenisRef = useLenis(!prefersReducedMotion());
  const servicesList: CmsServiceItem[] =
    activeSnapshot.services.length > 0 ? activeSnapshot.services : ASK_SERVICES;
  const pageSections = activeSnapshot.pages.services;

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <Navbar alwaysVisible />

      <main className="px-5 sm:px-8 md:px-14 pt-28 md:pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Services"
            items={[
              { label: 'Services', path: '/services', matchPrefixes: ['/architecture'] },
              { label: 'Studio', path: '/studio', matchPrefixes: ['/about'] },
            ]}
          />
          <SplitLines
            lines={['Services']}
            as="h1"
            triggerOnScroll={false}
            className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94] mb-10"
          />

          <HairlineRule className="mb-14" />

          <div className="flex flex-col gap-16 md:gap-20">
            {servicesList.map((srv, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <article
                  key={srv.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center"
                >
                  <div className={isEven ? 'md:col-span-6 md:order-1' : 'md:col-span-6 md:order-2'}>
                    {srv.videoUrl ? (
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-xl)] bg-black">
                        <ResolvedVideo src={srv.videoUrl} poster={srv.image} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <ImageMaskReveal
                        src={srv.image}
                        alt={srv.title}
                        aspectClass="aspect-[16/10]"
                        parallaxY={isEven ? -22 : -28}
                        ticks={false}
                      />
                    )}
                  </div>

                  <div className={isEven ? 'md:col-span-6 md:order-2' : 'md:col-span-6 md:order-1'}>
                    <div className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[var(--ink-muted)] mb-2">
                      {srv.index}
                    </div>
                    <SplitLines
                      lines={[srv.title]}
                      as="h2"
                      className="ask-heading text-3xl sm:text-4xl md:text-5xl mb-5"
                    />
                    <HairlineRule className="mb-5" />
                    <button
                      type="button"
                      onClick={() => transitionTo('/contact')}
                      className="border border-[var(--border-strong)] px-5 py-2.5 rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
                    >
                      Enquire →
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
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.0 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
