import { useCallback, useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { FloatingPill } from '../components/FloatingPill';
import { HeroSection } from '../components/HeroSection';
import { VisionPinnedScene } from '../components/VisionPinnedScene';
import { BlueprintToReality } from '../components/interactive/BlueprintToReality';
import { MaterialExplorer } from '../components/interactive/MaterialExplorer';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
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
    'ASK Architectural Studio — Thoughtful Architecture. Timeless Spaces.',
    'ASK Architectural Studio (Est. 2020) — Architectural design, residential planning, commercial design, 3D visualisation, structural planning, and floor plans.',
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

  const baseFeaturedProjects = [
    ASK_PROJECTS[0], // Commercial Design — Industrial Area, Tifra
    ASK_PROJECTS[1], // Residential Complex — New Bus Stand, Tifra
    ASK_PROJECTS[4], // Residential Design — Mahima Nagar, Sirgitti
    ASK_PROJECTS[5], // Residential Bungalow — Nehru Nagar, Mangla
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
      setShowPill(y > window.innerHeight * 0.9 && !footerVisible);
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
    if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.15 });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [lenisRef]);

  const scrollToStudioIntro = useCallback(() => {
    const el = document.getElementById('studio-intro');
    if (el && lenisRef.current) lenisRef.current.scrollTo(el, { duration: 1.15 });
    else el?.scrollIntoView({ behavior: 'smooth' });
  }, [lenisRef]);

  return (
    <div className="min-h-screen bg-[#242421]">
      <div
        className="fixed top-0 left-0 right-0 z-50 h-[2px] bg-transparent pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[#A78BFA] transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>
      <Navbar />

      <main>
        {(!heroSec || heroSec.visible) && (
          <HeroSection introComplete={introComplete} onDiscoverClick={scrollToStudioIntro} />
        )}

        {/* Studio Introduction */}
        {(!introSec || introSec.visible) && (
        <section
          id="studio-intro"
          className="bg-[#F4F2ED] text-[#242421] border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421] px-4 sm:px-6 md:px-14 py-16 sm:py-24 md:py-32"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <ImageMaskReveal
                src={introSec?.imageUrl || '/assets/projects/gautham-residence.webp'}
                alt={introSec?.heading || 'ASK Architectural Studio representative residential elevation'}
                aspectClass="aspect-[4/3] sm:aspect-[16/10] lg:aspect-[2/3]"
                parallaxY={-34}
              />
              <div className="mt-3 flex justify-between font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E]">
                <span>Est. {ASK_STUDIO.established}</span>
                <span>Representative Visual</span>
              </div>
            </div>

            <div className="lg:col-span-7 lg:pl-6">
              <SplitLines
                lines={['01 — Studio Introduction']}
                as="div"
                className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#77746E] mb-4"
              />
              <SplitLines
                lines={[
                  'ASK Architectural Studio',
                  'was established in 2020',
                  'around functional design.',
                ]}
                as="h2"
                className="font-display text-4xl sm:text-5xl md:text-6xl leading-[1.0] tracking-[-0.02em] mb-6"
              />
              <HairlineRule className="mb-6" />
              <div className="space-y-4 text-sm md:text-base text-[#77746E] leading-relaxed mb-8">
                <SplitWords text="Working across residential architecture, commercial design, architectural planning, structural planning, and 3D architectural visualisation, ASK Architectural Studio pairs clear floor plans with articulated 3D elevations." />
                <SplitWords text="Associated with Dhar, Madhya Pradesh, and active across residential and commercial projects in Bilaspur, Chhattisgarh, the practice also integrates Vastu-oriented residential planning where requested." />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
                {[
                  { value: ASK_STUDIO.established, label: 'Established' },
                  { value: `0${ASK_PROJECTS.length}+`, label: 'Featured Works' },
                  { value: `0${ASK_SERVICES.length}`, label: 'Disciplines' },
                  { value: '02', label: 'Active Regions' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="border border-[#242421]/15 p-3.5 hover:border-[#A78BFA] hover:-translate-y-0.5 transition-all duration-300"
                  >
                    <div className="font-display text-2xl sm:text-3xl leading-none mb-1">{stat.value}</div>
                    <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E]">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => transitionTo('/studio')}
                className="border border-[#242421] px-6 py-3 font-mono-arch text-xs uppercase tracking-[0.16em] hover:bg-[#242421] hover:text-[#F4F2ED] transition-colors cursor-pointer"
              >
                About the Studio →
              </button>
            </div>
          </div>
        </section>
        )}

        {/* Featured Projects */}
        <section className="bg-[#D9D5CD] text-[#242421] border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421] px-4 sm:px-6 md:px-14 py-16 sm:py-24 md:py-32">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <SplitLines
                  lines={['02 — Featured Projects']}
                  as="div"
                  className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#77746E] mb-3"
                />
                <SplitLines
                  lines={['Selected Residential', '& Commercial Works']}
                  as="h2"
                  className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.96]"
                />
              </div>
              <button
                type="button"
                onClick={() => transitionTo('/projects')}
                className="bg-[#242421] text-[#F4F2ED] px-5 py-3 font-mono-arch text-xs uppercase tracking-[0.16em] hover:bg-[#77746E] transition-colors cursor-pointer self-start md:self-auto"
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
                    className={`font-mono-arch text-[11px] uppercase tracking-[0.16em] px-4 py-2 border transition-all duration-300 cursor-pointer ${
                      active
                        ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                        : 'border-[#242421]/25 text-[#242421] hover:border-[#A78BFA]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-20 md:gap-28">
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
                        data-cursor="View Project"
                        className="group block w-full text-left cursor-pointer"
                      >
                        <ImageMaskReveal
                          src={project.heroImage}
                          alt={project.title}
                          aspectClass="aspect-[16/9]"
                          parallaxY={isEven ? -28 : -36}
                          fromClip={isEven ? 'inset(12% 0% 0% 0%)' : 'inset(0% 12% 0% 0%)'}
                        />
                      </button>
                    </div>

                    <div className={isEven ? 'md:col-span-5 md:order-2' : 'md:col-span-5 md:order-1'}>
                      <div className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[#77746E] mb-2">
                        {project.index} · {project.category}
                      </div>
                      <button
                        type="button"
                        onClick={() => transitionTo(`/projects/${project.slug}`)}
                        className="text-left cursor-pointer group"
                      >
                        <SplitLines
                          lines={[project.title]}
                          as="h3"
                          className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.02] group-hover:text-[#77746E] transition-colors mb-3"
                        />
                      </button>
                      <SplitWords
                        text={project.summary}
                        className="text-sm md:text-base text-[#242421]/80 leading-relaxed mb-4"
                      />
                      <HairlineRule className="mb-4" />
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-arch text-[11px] uppercase tracking-[0.14em]">
                        <span className="text-[#77746E]">{project.location}</span>
                        <button
                          type="button"
                          onClick={() => transitionTo(`/projects/${project.slug}`)}
                          className="text-[#242421] hover:underline cursor-pointer"
                        >
                          View Project →
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Services */}
        <section className="bg-[#F4F2ED] text-[#242421] border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421] px-4 sm:px-6 md:px-14 py-16 sm:py-24 md:py-32">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <SplitLines
                  lines={['03 — Services']}
                  as="div"
                  className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#77746E] mb-3"
                />
                <SplitLines
                  lines={['Core Architectural', 'Capabilities']}
                  as="h2"
                  className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.98]"
                />
              </div>
              <button
                type="button"
                onClick={() => transitionTo('/services')}
                className="border border-[#242421] px-5 py-3 font-mono-arch text-xs uppercase tracking-[0.16em] hover:bg-[#242421] hover:text-[#F4F2ED] transition-colors cursor-pointer self-start md:self-auto"
              >
                Explore Services →
              </button>
            </div>

            <HairlineRule className="mb-10" />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {ASK_SERVICES.map((srv) => (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => transitionTo('/services')}
                  className="group text-left border-t border-[#242421]/18 pt-5 hover:border-[#A78BFA] hover:-translate-y-1 transition-all duration-300 cursor-pointer"
                >
                  <div className="flex items-center justify-between font-mono-arch text-xs text-[#77746E] mb-2">
                    <span>{srv.index}</span>
                    <span className="opacity-0 group-hover:opacity-100 text-[#A78BFA] transition-opacity">Explore →</span>
                  </div>
                  <h3 className="font-display text-3xl mb-3 group-hover:text-[#A78BFA] transition-colors">{srv.title}</h3>
                  <SplitWords text={srv.description} className="text-sm text-[#77746E] leading-relaxed" />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Design Philosophy */}
        <section className="bg-[#242421] text-[#F4F2ED] px-6 md:px-14 py-24 md:py-32">
          <div className="max-w-7xl mx-auto">
            <SplitLines
              lines={['04 — Design Philosophy']}
              as="div"
              className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3"
            />
            <SplitLines
              lines={['Planning, Structure,', 'Visualisation']}
              as="h2"
              className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.96] mb-12"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {ASK_PHILOSOPHY_PILLARS.map((pillar) => (
                <div
                  key={pillar.index}
                  className="border border-[#F4F2ED]/15 p-6 hover:border-[#A78BFA] hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="font-mono-arch text-xs text-[#A78BFA] mb-3">{pillar.index}</div>
                  <h3 className="font-display text-3xl mb-3">{pillar.title}</h3>
                  <SplitWords text={pillar.text} className="text-sm text-[#F4F2ED]/75 leading-relaxed" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Blueprint-to-Reality Transformation */}
        {(!bpSec || bpSec.visible) && <BlueprintToReality />}

        {/* Pinned Architectural Storytelling */}
        {(!visionSec || visionSec.visible) && <VisionPinnedScene />}

        {/* Interactive Material Explorer */}
        <MaterialExplorer />

        {/* Admin-Added Custom Sections */}
        <CmsCustomSections sections={homeSections} />

        {/* Closing Section */}
        <section className="relative bg-[#F4F2ED] text-[#242421] border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421] px-4 sm:px-6 md:px-14 py-16 sm:py-24 md:py-32">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <ImageMaskReveal
                src="/assets/d5/d5-golden-aerial.webp"
                alt="ASK Architectural Studio closing architectural view"
                aspectClass="aspect-[16/10]"
                parallaxY={-26}
              />
            </div>
            <div className="lg:col-span-6">
              <SplitLines
                lines={["Let's Build Something", 'Meaningful.']}
                as="h2"
                className="font-display text-4xl sm:text-5xl md:text-7xl leading-[0.95] mb-6"
              />
              <SplitWords
                text="Discuss a residential home, bungalow, residential complex, or commercial project with ASK Architectural Studio."
                className="text-sm md:text-base text-[#77746E] leading-relaxed mb-8 max-w-md"
              />
              <button
                type="button"
                onClick={() => transitionTo('/contact')}
                className="bg-[#242421] text-[#F4F2ED] px-8 py-4 font-mono-arch text-xs uppercase tracking-[0.18em] hover:bg-[#A78BFA] hover:text-[#141413] transition-colors cursor-pointer"
              >
                Start a Conversation →
              </button>
            </div>
          </div>
        </section>
      </main>

      <Footer onBackToTop={scrollToTop} />

      <FloatingPill
        state={{ label: 'Projects (8)', actionLabel: 'Explore +', to: '/projects' }}
        visible={showPill}
      />
    </div>
  );
}
