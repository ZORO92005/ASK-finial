import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { CornerTicks } from '../components/motion/CornerTicks';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { gsap, EASE_EDITORIAL, prefersReducedMotion } from '../lib/gsap';
import {
  BUILD_PHASES,
  PRIORITISATION,
  PROCESS_STAGES,
  TECHNICAL_REQUIREMENTS,
} from '../data/pdfContent';

const Model3DExplorer = lazy(() =>
  import('../components/interactive/Model3DExplorer').then((m) => ({ default: m.Model3DExplorer }))
);

export function ArchitecturePage() {
  useDocumentMeta(
    'Architecture — Process, 3D Explorer & Technical Requirements',
    'Client engagement stages, interactive 3D architectural models, responsive/accessibility baseline, build phases, and prioritisation.',
    '/architecture'
  );
  const [activeIdx, setActiveIdx] = useState(0);
  const activeStage = PROCESS_STAGES[activeIdx];
  const mediaWrapRef = useRef<HTMLDivElement>(null);
  const lenisRef = useLenis(!prefersReducedMotion());

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = mediaWrapRef.current;
    if (!el) return;
    gsap.fromTo(
      el,
      { clipPath: 'inset(0% 10% 0% 0%)', opacity: 0.7 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.55, ease: EASE_EDITORIAL }
    );
  }, [activeIdx]);

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SplitLines
            lines={['06. Process & Technical Architecture']}
            as="div"
            triggerOnScroll={false}
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
          />
          <SplitLines
            lines={['Process, Requirements', '& Build Phases']}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-5xl sm:text-6xl md:text-7xl leading-[0.95] mb-6"
          />
          <SplitWords
            text="The Process page reduces uncertainty by explaining what happens after a prospective client makes contact. The stages below are a starting template and must be edited to match the firm's actual scope."
            triggerOnScroll={false}
            className="max-w-2xl text-base text-[#77746E] leading-relaxed mb-12"
          />

          <HairlineRule className="mb-14" />

          {/* Interactive 6-Stage Process Selector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start mb-20">
            <div className="lg:col-span-6 flex flex-col">
              {PROCESS_STAGES.map((stage, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={stage.stage}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`group text-left py-4 border-b border-[#242421]/14 flex items-baseline justify-between gap-4 transition-colors cursor-pointer ${
                      isActive ? 'text-[#242421]' : 'text-[#77746E] hover:text-[#242421]'
                    }`}
                  >
                    <span className="font-display text-2xl sm:text-3xl md:text-4xl transition-transform duration-300 group-hover:translate-x-2">
                      {stage.stage}
                    </span>
                    <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em]">
                      {isActive ? 'Active' : 'Select'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-6">
              <div
                ref={mediaWrapRef}
                className="relative overflow-hidden aspect-[16/10] bg-[#D9D5CD] border border-[#242421]/15"
              >
                <CornerTicks tone="dark" />
                {activeStage.isSvg ? (
                  <div className="h-full w-full flex items-center justify-center p-8 bg-[#F4F2ED]">
                    <img
                      src={activeStage.media}
                      alt={activeStage.stage}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <img
                    src={activeStage.media}
                    alt={activeStage.stage}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div className="mt-6">
                <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-2">
                  {activeStage.stage} — What happens
                </div>
                <p className="text-base text-[#242421] leading-relaxed mb-4">
                  {activeStage.whatHappens}
                </p>
                <HairlineRule className="mb-3" />
                <div className="font-mono-arch text-xs uppercase tracking-[0.14em] text-[#77746E]">
                  Possible outputs (confirm per firm): {activeStage.outputs}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#D9D5CD] p-6 md:p-8 border border-[#242421]/15 mb-20">
            <SplitWords
              text="Be precise about exclusions. For example, construction supervision, statutory approvals, cost estimation, procurement and contract administration should only be presented as services if the firm is qualified and contracted to provide them."
              className="text-sm md:text-base text-[#242421]"
            />
          </div>

          {/* Interactive 3D Architectural Explorer (Lazy-loaded Three.js + GLB) */}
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
                  Interactive 3D Explorer
                </div>
                <SplitLines
                  lines={['Spatial Volume & Lighting Study']}
                  as="h2"
                  className="font-display text-3xl sm:text-4xl md:text-5xl"
                />
              </div>
              <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#F4F2ED]/65">
                GLB Real-Time Orbit · Day / Sunset / Night
              </span>
            </div>
            <Suspense
              fallback={
                <div className="aspect-[16/9] w-full flex items-center justify-center border border-[#F4F2ED]/15 bg-[#1A1A18] font-mono-arch text-xs uppercase tracking-[0.16em] text-[#F4F2ED]/70">
                  Loading 3D Explorer...
                </div>
              }
            >
              <Model3DExplorer />
            </Suspense>
          </div>

          {/* 10. Responsive, Accessibility and Technical Requirements */}
          <SplitLines
            lines={['10. Responsive, accessibility and technical requirements']}
            as="h2"
            className="font-display text-4xl md:text-5xl mb-10"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20">
            <div className="border border-[#242421]/14 p-6">
              <h3 className="font-display text-2xl mb-4">Responsive behaviour</h3>
              <ul className="space-y-2.5 text-sm text-[#77746E]">
                {TECHNICAL_REQUIREMENTS.responsive.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
            <div className="border border-[#242421]/14 p-6">
              <h3 className="font-display text-2xl mb-4">Accessibility baseline</h3>
              <ul className="space-y-2.5 text-sm text-[#77746E]">
                {TECHNICAL_REQUIREMENTS.accessibility.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
            <div className="border border-[#242421]/14 p-6">
              <h3 className="font-display text-2xl mb-4">Performance and SEO</h3>
              <ul className="space-y-2.5 text-sm text-[#77746E]">
                {TECHNICAL_REQUIREMENTS.performance.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
            <div className="border border-[#242421]/14 p-6">
              <h3 className="font-display text-2xl mb-4">Security and maintenance</h3>
              <ul className="space-y-2.5 text-sm text-[#77746E]">
                {TECHNICAL_REQUIREMENTS.security.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* 12. Recommended Build Phases */}
          <SplitLines
            lines={['12. Recommended build phases']}
            as="h2"
            className="font-display text-4xl md:text-5xl mb-8"
          />
          <div className="divide-y divide-[#242421]/15 border-y border-[#242421]/15 mb-20">
            {BUILD_PHASES.map((p) => (
              <div key={p.phase} className="py-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-baseline">
                <div className="md:col-span-3 font-display text-2xl">{p.phase}</div>
                <div className="md:col-span-6 text-sm text-[#77746E]">{p.work}</div>
                <div className="md:col-span-3 font-mono-arch text-xs text-[#242421]">{p.criteria}</div>
              </div>
            ))}
          </div>

          {/* 13. Prioritisation for Launch */}
          <SplitLines
            lines={['13. Prioritisation for launch']}
            as="h2"
            className="font-display text-4xl md:text-5xl mb-8"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PRIORITISATION.map((p) => (
              <div key={p.priority} className="bg-[#242421] text-[#F4F2ED] p-6">
                <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#D9D5CD] mb-3">
                  {p.priority}
                </div>
                <p className="text-sm leading-relaxed mb-4">{p.items}</p>
                <div className="font-mono-arch text-[11px] text-[#F4F2ED]/65 border-t border-[#F4F2ED]/15 pt-3">
                  {p.reason}
                </div>
              </div>
            ))}
          </div>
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
