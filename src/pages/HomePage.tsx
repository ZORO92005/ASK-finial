import { useCallback, useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { FloatingPill } from '../components/FloatingPill';
import { HeroSection, VideoContrastTone } from '../components/HeroSection';
import { VisionPinnedScene } from '../components/VisionPinnedScene';
import { BlueprintToReality } from '../components/interactive/BlueprintToReality';
import { MaterialExplorer } from '../components/interactive/MaterialExplorer';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion, ScrollTrigger } from '../lib/gsap';
import {
  ASK_PHILOSOPHY_PILLARS,
  ASK_PROJECTS,
  ASK_SERVICES,
  ASK_STUDIO,
} from '../data/askStudioData';
import { useCms } from '../data/cmsStore';
import { CmsCustomSections } from '../components/CmsCustomSections';

interface HomePageProps {
  introComplete: boolean;
}

export function HomePage({ introComplete }: HomePageProps) {
  useDocumentMeta(
    'ASK Studios — Architecture & Design',
    'ASK Studios — Architecture, walkthroughs, virtual tours, and projects.',
    '/'
  );
  const lenisRef = useLenis(!prefersReducedMotion());
  const { transitionTo } = usePageTransition();
  const { activeSnapshot } = useCms();
  const homeSections = activeSnapshot.pages.home;
  const introSec = homeSections.find((s) => s.id === 'home-studio-intro');
  const heroSec = homeSections.find((s) => s.id === 'home-hero');
  const visionSec = homeSections.find((s) => s.id === 'home-vision-scene');
  const bpSec = homeSections.find((s) => s.id === 'home-blueprint-stages');
  const [showPill, setShowPill] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeCategory, setActiveCategory] = useState<'All' | 'Commercial' | 'Residential'>('All');
  const [heroTone, setHeroTone] = useState<VideoContrastTone>('dark');
  const [heroExpanded, setHeroExpanded] = useState(false);

  const handleHeroContrast = useCallback((tone: VideoContrastTone, isExpanded: boolean) => {
    setHeroTone(tone);
    setHeroExpanded(isExpanded);
  }, []);

  const baseFeaturedProjects = [
    ASK_PROJECTS[0],
    ASK_PROJECTS[1],
    ASK_PROJECTS[4],
    ASK_PROJECTS[5],
  ];

  const featuredProjects =
    activeCategory === 'All'
      ? baseFeaturedProjects
      : ASK_PROJECTS.filter((p) =>
          activeCategory === 'Commercial'
            ? p.category === 'Commercial'
            : p.category !== 'Commercial'
        ).slice(0, 4);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(100, Math.max(0, (y / maxScroll) * 100)));
      const footerEl = document.querySelector('footer');
      const footerTop = footerEl ? footerEl.getBoundingClientRect().top : window.innerHeight + 1;
      const footerVisible = footerTop < window.innerHeight - 24;
      setShowPill(y > window.innerHeight * 0.95 && !footerVisible);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [activeCategory]);

  const scrollToTop = useCallback(() => {
    if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.0 });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [lenisRef]);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <div
        className="fixed top-0 left-0 right-0 z-50 h-[2px] bg-transparent pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[var(--ink-primary)] transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <Navbar
        alwaysVisible={!heroExpanded}
        heroContrastTone={heroExpanded ? heroTone : null}
      />

      <main>
        {(!heroSec || heroSec.visible) && (
          <HeroSection introComplete={introComplete} onContrastChange={handleHeroContrast} />
        )}

        {/* 01 — Studio */}
        {(!introSec || introSec.visible) && (
          <section
            id="studio-intro"
            className="bg-[var(--bg-page)] text-[var(--ink-primary)] px-5 sm:px-8 md:px-14 py-20 md:py-32 border-t border-[var(--border-subtle)]"
          >
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-5">
                <ImageMaskReveal
                  src={introSec?.imageUrl || '/assets/projects/gautham-residence.webp'}
                  alt="ASK Studios"
                  aspectClass="aspect-[4/3] sm:aspect-[16/10] lg:aspect-[2/3]"
                  parallaxY={-30}
                  ticks={false}
                />
              </div>

              <div className="lg:col-span-7 lg:pl-8 space-y-8">
                <div className="font-mono-arch text-[11px] uppercase tracking-[0.2em] text-[var(--ink-muted)]">
                  01 — Studio
                </div>
                <SplitLines
                  lines={['ASK Studios.', `Est. ${ASK_STUDIO.established}.`]}
                  as="h2"
                  className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94]"
                />
                <HairlineRule />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { value: ASK_STUDIO.established, label: 'Est.' },
                    { value: `0${ASK_PROJECTS.length}`, label: 'Works' },
                    { value: `0${ASK_SERVICES.length}`, label: 'Services' },
                    { value: '02', label: 'Cities' },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="border border-[var(--border-subtle)] rounded-[var(--radius-md)] p-4"
                    >
                      <div className="ask-heading text-3xl leading-none mb-1.5">{stat.value}</div>
                      <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => transitionTo('/studio')}
                  className="border border-[var(--border-strong)] px-6 py-3 rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.16em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
                >
                  Studio →
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 02 — Selected Projects */}
        <section className="bg-[var(--bg-surface)] text-[var(--ink-primary)] px-5 sm:px-8 md:px-14 py-20 md:py-32 border-t border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <div className="font-mono-arch text-[11px] uppercase tracking-[0.2em] text-[var(--ink-muted)] mb-3">
                  02 — Work
                </div>
                <SplitLines
                  lines={['Selected Projects']}
                  as="h2"
                  className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94]"
                />
              </div>
              <button
                type="button"
                onClick={() => transitionTo('/projects')}
                className="bg-[var(--ink-primary)] text-[var(--bg-page)] px-5 py-3 rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.16em] hover:opacity-85 transition-opacity cursor-pointer self-start md:self-auto"
              >
                All Projects ({ASK_PROJECTS.length}) →
              </button>
            </div>

            <HairlineRule className="mb-8" />

            <div className="flex flex-wrap items-center gap-2.5 mb-12">
              {(['All', 'Residential', 'Commercial'] as const).map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`font-mono-arch text-[11px] uppercase tracking-[0.16em] px-4 py-2 rounded-[var(--radius-md)] border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-page)] border-[var(--ink-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-16 md:gap-24">
              {featuredProjects.map((project, idx) => {
                const isEven = idx % 2 === 0;
                return (
                  <article
                    key={project.slug}
                    className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center"
                  >
                    <div className={isEven ? 'md:col-span-7 md:order-1' : 'md:col-span-7 md:order-2'}>
                      <button
                        type="button"
                        onClick={() => transitionTo(`/projects/${project.slug}`)}
                        data-cursor="View"
                        className="group block w-full text-left cursor-pointer"
                      >
                        <ImageMaskReveal
                          src={project.heroImage}
                          alt={project.title}
                          aspectClass="aspect-[16/9]"
                          parallaxY={isEven ? -24 : -32}
                          ticks={false}
                        />
                      </button>
                    </div>

                    <div className={isEven ? 'md:col-span-5 md:order-2' : 'md:col-span-5 md:order-1'}>
                      <div className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[var(--ink-muted)] mb-2">
                        {project.index} · {project.category}
                      </div>
                      <button
                        type="button"
                        onClick={() => transitionTo(`/projects/${project.slug}`)}
                        className="text-left cursor-pointer group block mb-5"
                      >
                        <h3 className="ask-heading text-3xl sm:text-4xl md:text-5xl leading-[1.0] group-hover:opacity-70 transition-opacity">
                          {project.title}
                        </h3>
                      </button>
                      <HairlineRule className="mb-4" />
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-arch text-[11px] uppercase tracking-[0.14em]">
                        <span className="text-[var(--ink-muted)]">{project.location}</span>
                        <button
                          type="button"
                          onClick={() => transitionTo(`/projects/${project.slug}`)}
                          className="hover:underline cursor-pointer"
                        >
                          View →
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 03 — Services */}
        <section className="bg-[var(--bg-page)] text-[var(--ink-primary)] px-5 sm:px-8 md:px-14 py-20 md:py-32 border-t border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <div className="font-mono-arch text-[11px] uppercase tracking-[0.2em] text-[var(--ink-muted)] mb-3">
                  03 — Capabilities
                </div>
                <SplitLines
                  lines={['Services']}
                  as="h2"
                  className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94]"
                />
              </div>
              <button
                type="button"
                onClick={() => transitionTo('/services')}
                className="border border-[var(--border-strong)] px-5 py-3 rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.16em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer self-start md:self-auto"
              >
                All Services →
              </button>
            </div>

            <HairlineRule className="mb-10" />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {ASK_SERVICES.map((srv) => (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => transitionTo('/services')}
                  className="group text-left border-t border-[var(--border-subtle)] pt-6 pb-4 hover:border-[var(--ink-primary)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between font-mono-arch text-[11px] text-[var(--ink-muted)] mb-3">
                    <span>{srv.index}</span>
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <h3 className="ask-heading text-2xl sm:text-3xl leading-tight group-hover:opacity-70 transition-opacity">
                    {srv.title}
                  </h3>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 04 — Philosophy */}
        <section className="bg-[var(--bg-surface)] text-[var(--ink-primary)] px-5 sm:px-8 md:px-14 py-20 md:py-28 border-t border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto">
            <div className="font-mono-arch text-[11px] uppercase tracking-[0.2em] text-[var(--ink-muted)] mb-3">
              04 — Approach
            </div>
            <SplitLines
              lines={['Philosophy']}
              as="h2"
              className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94] mb-12"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {ASK_PHILOSOPHY_PILLARS.map((pillar) => (
                <div
                  key={pillar.index}
                  className="border border-[var(--border-subtle)] bg-[var(--bg-page)] rounded-[var(--radius-lg)] p-6"
                >
                  <div className="font-mono-arch text-[11px] text-[var(--ink-muted)] mb-3">{pillar.index}</div>
                  <h3 className="ask-heading text-2xl sm:text-3xl leading-tight">{pillar.title}</h3>
                </div>
              ))}
            </div>
          </div>
        </section>

        {(!bpSec || bpSec.visible) && <BlueprintToReality />}

        {(!visionSec || visionSec.visible) && <VisionPinnedScene />}

        <MaterialExplorer />

        <CmsCustomSections sections={homeSections} />

        {/* Closing CTA */}
        <section className="bg-[var(--bg-page)] text-[var(--ink-primary)] px-5 sm:px-8 md:px-14 py-20 md:py-32 border-t border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <ImageMaskReveal
                src="/assets/d5/d5-golden-aerial.webp"
                alt="ASK Studios"
                aspectClass="aspect-[16/10]"
                parallaxY={-24}
                ticks={false}
              />
            </div>
            <div className="lg:col-span-6 space-y-8">
              <SplitLines
                lines={['Start a Project.']}
                as="h2"
                className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94]"
              />
              <button
                type="button"
                onClick={() => transitionTo('/contact')}
                className="bg-[var(--ink-primary)] text-[var(--bg-page)] px-8 py-4 rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.18em] hover:opacity-85 transition-opacity cursor-pointer"
              >
                Contact →
              </button>
            </div>
          </div>
        </section>
      </main>

      <Footer onBackToTop={scrollToTop} />

      <FloatingPill
        state={{ label: `Projects (${ASK_PROJECTS.length})`, actionLabel: 'View', to: '/projects' }}
        visible={showPill}
      />
    </div>
  );
}
