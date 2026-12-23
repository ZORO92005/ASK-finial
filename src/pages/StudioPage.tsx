import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { CornerTicks } from '../components/motion/CornerTicks';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { gsap, EASE_EDITORIAL, prefersReducedMotion } from '../lib/gsap';
import {
  ASK_PHILOSOPHY_PILLARS,
  ASK_PROCESS_STAGES,
  ASK_SERVICES,
  ASK_STUDIO,
} from '../data/askStudioData';
import { useCms } from '../data/cmsStore';
import { CmsCustomSections } from '../components/CmsCustomSections';
import { ResolvedVideo } from '../components/ResolvedVideo';
import { ResolvedImage } from '../components/ResolvedImage';

const Model3DExplorer = lazy(() =>
  import('../components/interactive/Model3DExplorer').then((m) => ({ default: m.Model3DExplorer }))
);

export function StudioPage() {
  useDocumentMeta(
    'Studio — ASK Architectural Studio',
    'Established in 2020 — Architectural design, residential and commercial planning, 3D visualisation, and structural planning.',
    '/studio'
  );
  const { transitionTo } = usePageTransition();
  const { activeSnapshot } = useCms();
  const studioSections = activeSnapshot.pages.studio;
  const studioHeader = studioSections.find((s) => s.id === 'studio-header');
  const lenisRef = useLenis(!prefersReducedMotion());
  const [activeStage, setActiveStage] = useState(0);
  const mediaWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion() || !mediaWrapRef.current) return;
    gsap.fromTo(
      mediaWrapRef.current,
      { clipPath: 'inset(0% 10% 0% 0%)', opacity: 0.75 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.55, ease: EASE_EDITORIAL }
    );
  }, [activeStage]);

  const currentStage = ASK_PROCESS_STAGES[activeStage];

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
            lines={[`Est. ${ASK_STUDIO.established} · ${ASK_STUDIO.industry}`]}
            as="div"
            triggerOnScroll={false}
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
          />
          <SplitLines
            lines={['ASK Architectural Studio']}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-[clamp(2.3rem,6.8vw,5.25rem)] leading-[0.98] mb-6 break-words"
          />
          <SplitWords
            text="An architecture and design practice established in 2020, associated with Dhar, Madhya Pradesh, and delivering residential and commercial projects across Bilaspur, Chhattisgarh."
            triggerOnScroll={false}
            className="max-w-2xl text-base md:text-lg text-[#77746E] leading-relaxed mb-12"
          />

          <div className="mb-16">
            {studioHeader?.mediaType === 'video' && studioHeader.videoUrl ? (
              <div className="aspect-[21/9] w-full overflow-hidden bg-[#141413]">
                <ResolvedVideo
                  src={studioHeader.videoUrl}
                  poster={studioHeader.imageUrl}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <ImageMaskReveal
                src={studioHeader?.imageUrl || '/assets/d5/d5-oval-courtyard.webp'}
                alt="ASK Architectural Studio representative courtyard"
                aspectClass="aspect-[21/9]"
                loading="eager"
                parallaxY={-28}
              />
            )}
          </div>

          {/* Background & Approach */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-20">
            <div className="border-t border-[#242421]/18 pt-6">
              <h2 className="font-display text-3xl mb-3">Studio Background</h2>
              <SplitWords
                text="Founded in 2020, ASK Architectural Studio focuses on clear spatial planning, Vastu-oriented residential layouts where applicable, and coordinated architectural and structural drawings."
                className="text-sm md:text-base text-[#77746E] leading-relaxed"
              />
            </div>
            <div className="border-t border-[#242421]/18 pt-6">
              <h2 className="font-display text-3xl mb-3">Architectural Approach</h2>
              <SplitWords
                text="Each commission connects floor plan functionality with structural clarity and 3D architectural visualisation so clients can evaluate spaces before construction."
                className="text-sm md:text-base text-[#77746E] leading-relaxed"
              />
            </div>
          </div>

          {/* Design Philosophy */}
          <SplitLines
            lines={['Design Philosophy']}
            as="h2"
            className="font-display text-4xl md:text-5xl mb-8"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
            {ASK_PHILOSOPHY_PILLARS.map((p) => (
              <div key={p.index} className="bg-[#D9D5CD]/55 border border-[#242421]/14 p-6">
                <div className="font-mono-arch text-xs text-[#77746E] mb-2">{p.index}</div>
                <h3 className="font-display text-2xl mb-3">{p.title}</h3>
                <p className="text-sm text-[#242421]/80 leading-relaxed">{p.text}</p>
              </div>
            ))}
          </div>

          {/* Studio Working Process */}
          <SplitLines
            lines={['Studio Working Process']}
            as="h2"
            className="font-display text-4xl md:text-5xl mb-8"
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-20">
            <div className="lg:col-span-6">
              {ASK_PROCESS_STAGES.map((st, idx) => (
                <button
                  key={st.stage}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`w-full text-left py-4 border-b border-[#242421]/15 flex items-baseline justify-between cursor-pointer transition-colors ${
                    idx === activeStage ? 'text-[#242421]' : 'text-[#77746E] hover:text-[#242421]'
                  }`}
                >
                  <span className="font-display text-2xl sm:text-3xl">{st.stage}</span>
                  <span className="font-mono-arch text-[11px] uppercase">
                    {idx === activeStage ? 'Active' : 'View'}
                  </span>
                </button>
              ))}
            </div>
            <div className="lg:col-span-6">
              <div
                ref={mediaWrapRef}
                className="relative aspect-[16/10] border border-[#242421]/15 bg-[#D9D5CD] overflow-hidden"
              >
                <CornerTicks tone="dark" />
                {currentStage.isSvg ? (
                  <div className="h-full w-full flex items-center justify-center p-8 bg-[#F4F2ED]">
                    <ResolvedImage src={currentStage.media} alt={currentStage.stage} className="max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <ResolvedImage src={currentStage.media} alt={currentStage.stage} className="h-full w-full object-cover" />
                )}
              </div>
              <div className="mt-4">
                <p className="text-sm md:text-base text-[#242421] mb-2">{currentStage.description}</p>
                <div className="font-mono-arch text-xs uppercase text-[#77746E]">
                  Deliverable: {currentStage.deliverable}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive 3D Explorer */}
          <div
            className="bg-[#141413] text-[#F4F2ED] p-6 md:p-10 border border-[#242421] mb-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(167,139,250,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(167,139,250,0.05) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <div className="font-mono-arch text-xs uppercase tracking-[0.18em] text-[#A78BFA] mb-2">
                  Interactive 3D Study
                </div>
                <SplitLines lines={['Spatial Volume Explorer']} as="h2" className="font-display text-3xl sm:text-4xl" />
              </div>
              <span className="font-mono-arch text-[11px] uppercase text-[#F4F2ED]/65">
                Day / Sunset / Night Lighting
              </span>
            </div>
            <Suspense
              fallback={
                <div className="aspect-[16/9] w-full flex items-center justify-center border border-[#F4F2ED]/15 bg-[#1A1A18] font-mono-arch text-xs uppercase">
                  Loading 3D Explorer...
                </div>
              }
            >
              <Model3DExplorer />
            </Suspense>
          </div>

          {/* Editable Placeholders (No Fabricated Team/Awards/Address) */}
          <HairlineRule className="mb-10" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
            <div className="border border-[#242421]/15 p-6">
              <div className="font-mono-arch text-[11px] uppercase text-[#77746E] mb-2">
                Leadership &amp; Team
              </div>
              <p className="text-sm text-[#242421]/85">
                [Editable placeholder — Founder name, role, and team profiles to be confirmed by ASK Architectural Studio]
              </p>
            </div>
            <div className="border border-[#242421]/15 p-6">
              <div className="font-mono-arch text-[11px] uppercase text-[#77746E] mb-2">
                Office Location
              </div>
              <p className="text-sm text-[#242421]/85">{ASK_STUDIO.addressPlaceholder}</p>
            </div>
            <div className="border border-[#242421]/15 p-6">
              <div className="font-mono-arch text-[11px] uppercase text-[#77746E] mb-2">
                Services Summary
              </div>
              <p className="text-sm text-[#242421]/85">
                {ASK_SERVICES.map((s) => s.title).join(' · ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => transitionTo('/contact')}
            className="bg-[#242421] text-[#F4F2ED] px-8 py-4 font-mono-arch text-xs uppercase tracking-[0.18em] hover:bg-[#A78BFA] hover:text-[#141413] transition-colors cursor-pointer"
          >
            Contact ASK Architectural Studio →
          </button>
        </div>
      </main>

      <CmsCustomSections sections={studioSections} />

      <Footer
        onBackToTop={() => {
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.1 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
