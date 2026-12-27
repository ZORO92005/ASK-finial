import { useEffect, useRef, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { gsap, EASE_EDITORIAL, prefersReducedMotion } from '../lib/gsap';
import {
  ASK_PHILOSOPHY_PILLARS,
  ASK_PROCESS_STAGES,
  ASK_STUDIO,
} from '../data/askStudioData';
import { useCms } from '../data/cmsStore';
import { CmsCustomSections } from '../components/CmsCustomSections';
import { ResolvedVideo } from '../components/ResolvedVideo';
import { ResolvedImage } from '../components/ResolvedImage';

export function StudioPage() {
  useDocumentMeta('Studio — ASK Studios', 'ASK Studios profile and process.', '/studio');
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
      { clipPath: 'inset(0% 8% 0% 0%)', opacity: 0.75 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.5, ease: EASE_EDITORIAL }
    );
  }, [activeStage]);

  const currentStage = ASK_PROCESS_STAGES[activeStage];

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
          <div className="font-mono-arch text-[11px] tracking-[0.2em] uppercase text-[var(--ink-muted)] mb-3">
            Est. {ASK_STUDIO.established}
          </div>
          <SplitLines
            lines={['ASK Studios']}
            as="h1"
            triggerOnScroll={false}
            className="ask-heading text-[clamp(2.5rem,7vw,5.5rem)] leading-[0.95] mb-10"
          />

          <div className="mb-20">
            {studioHeader?.mediaType === 'video' && studioHeader.videoUrl ? (
              <div className="aspect-[21/9] w-full overflow-hidden rounded-[var(--radius-xl)] bg-black">
                <ResolvedVideo
                  src={studioHeader.videoUrl}
                  poster={studioHeader.imageUrl}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <ImageMaskReveal
                src={studioHeader?.imageUrl || '/assets/d5/d5-oval-courtyard.webp'}
                alt="ASK Studios"
                aspectClass="aspect-[21/9]"
                loading="eager"
                parallaxY={-24}
                ticks={false}
              />
            )}
          </div>

          <SplitLines
            lines={['Philosophy']}
            as="h2"
            className="ask-heading text-4xl md:text-5xl mb-8"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-20">
            {ASK_PHILOSOPHY_PILLARS.map((p) => (
              <div
                key={p.index}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] p-6"
              >
                <div className="font-mono-arch text-[11px] text-[var(--ink-muted)] mb-2">{p.index}</div>
                <h3 className="ask-heading text-2xl sm:text-3xl">{p.title}</h3>
              </div>
            ))}
          </div>

          <SplitLines
            lines={['Process']}
            as="h2"
            className="ask-heading text-4xl md:text-5xl mb-8"
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-16">
            <div className="lg:col-span-6">
              {ASK_PROCESS_STAGES.map((st, idx) => (
                <button
                  key={st.stage}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`w-full text-left py-4 border-b border-[var(--border-subtle)] flex items-baseline justify-between cursor-pointer transition-colors ${
                    idx === activeStage
                      ? 'text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span className="ask-heading text-xl sm:text-2xl">{st.stage}</span>
                  <span className="font-mono-arch text-[10px] uppercase">
                    {idx === activeStage ? 'Active' : '→'}
                  </span>
                </button>
              ))}
            </div>
            <div className="lg:col-span-6">
              <div
                ref={mediaWrapRef}
                className="relative aspect-[16/10] border border-[var(--border-subtle)] rounded-[var(--radius-xl)] bg-[var(--bg-surface)] overflow-hidden"
              >
                {currentStage.isSvg ? (
                  <div className="h-full w-full flex items-center justify-center p-8 bg-white">
                    <ResolvedImage
                      src={currentStage.media}
                      alt={currentStage.stage}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <ResolvedImage
                    src={currentStage.media}
                    alt={currentStage.stage}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="mt-3 font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                {currentStage.deliverable}
              </div>
            </div>
          </div>

          <HairlineRule className="mb-10" />

          <button
            type="button"
            onClick={() => transitionTo('/contact')}
            className="bg-[var(--ink-primary)] text-[var(--bg-page)] px-8 py-4 rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.18em] hover:opacity-85 transition-opacity cursor-pointer"
          >
            Contact →
          </button>
        </div>
      </main>

      <CmsCustomSections sections={studioSections} />

      <Footer
        onBackToTop={() => {
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.0 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
