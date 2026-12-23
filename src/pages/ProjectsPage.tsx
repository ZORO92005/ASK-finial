import { useMemo, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { ImageCompareSlider } from '../components/interactive/ImageCompareSlider';
import { EnvironmentRenderSwitcher } from '../components/interactive/EnvironmentRenderSwitcher';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { useProjectStore } from '../data/projectStore';

const CATEGORIES = ['All', 'Residential', 'Commercial', 'Residential Complexes', 'Bungalows'] as const;

export function ProjectsPage() {
  useDocumentMeta(
    'Projects — ASK Architectural Studio',
    'Residential, commercial, residential complex, and bungalow projects by ASK Architectural Studio.',
    '/projects'
  );
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const { transitionTo } = usePageTransition();
  const { visibleProjects } = useProjectStore();
  const lenisRef = useLenis(!prefersReducedMotion());

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleProjects.filter((p) => {
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (q && !`${p.title} ${p.location} ${p.category} ${p.summary} ${p.status}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeCategory, searchQuery, visibleProjects]);

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Portfolios"
            items={[
              { label: 'All Projects', path: '/projects', matchPrefixes: ['/projects/', '/work'] },
              { label: 'Locations Map', path: '/locations' },
            ]}
          />
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8">
            <div>
              <SplitLines
                lines={['Portfolio Archive']}
                as="div"
                triggerOnScroll={false}
                className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
              />
              <SplitLines
                lines={['Selected Projects']}
                as="h1"
                triggerOnScroll={false}
                className="font-display text-5xl sm:text-6xl md:text-7xl leading-[0.95]"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search projects"
                placeholder="Search projects..."
                className="px-3.5 py-2 bg-[#F4F2ED] border border-[#242421]/20 rounded-[var(--radius-sm)] text-xs focus:outline-none focus:border-[#A78BFA] sm:w-52"
              />
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-2 text-xs tracking-[0.06em] border rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-[#242421] text-[#F4F2ED] border-[#242421]'
                        : 'border-[#242421]/20 hover:border-[#242421]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <SplitWords
            text="Residential, commercial, residential complex, and bungalow commissions. Representative architectural visuals are displayed where project-specific photographs are pending."
            triggerOnScroll={false}
            className="text-sm md:text-base text-[#77746E] max-w-3xl mb-10"
          />

          <HairlineRule className="mb-14" />

          {/* Editorial Project Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-16 mb-24">
            {filtered.map((project, idx) => (
              <article key={project.slug} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => transitionTo(`/projects/${project.slug}`)}
                  data-cursor="View Project"
                  className="block w-full text-left cursor-pointer"
                >
                  <ImageMaskReveal
                    src={project.heroImage}
                    alt={project.title}
                    aspectClass="aspect-[16/10]"
                    parallaxY={idx % 2 === 0 ? -20 : -28}
                  />
                </button>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => transitionTo(`/projects/${project.slug}`)}
                    className="text-left cursor-pointer"
                  >
                    <h2 className="font-display text-3xl group-hover:text-[#77746E] transition-colors">
                      {project.title}
                    </h2>
                  </button>
                  <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E] shrink-0">
                    {project.category}
                  </span>
                </div>
                <div className="font-mono-arch text-[11px] uppercase tracking-[0.12em] text-[#77746E] mt-1 mb-3">
                  {project.location}
                </div>
                <HairlineRule className="mb-3" />
                <p className="text-sm text-[#242421]/80 leading-relaxed mb-4">{project.summary}</p>
                <div className="mt-auto flex items-center justify-between font-mono-arch text-[11px] uppercase tracking-[0.14em]">
                  <span className="text-[#77746E]">{project.visualStatus}</span>
                  <button
                    type="button"
                    onClick={() => transitionTo(`/projects/${project.slug}`)}
                    className="text-[#242421] hover:underline cursor-pointer shrink-0 ml-4"
                  >
                    View Project →
                  </button>
                </div>
              </article>
            ))}
          </div>

          <HairlineRule className="mb-14" />

          {/* Interactive Comparison & Day/Sunset/Night Studies */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="space-y-4">
              <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E]">
                Before &amp; After Visual Study
              </div>
              <ImageCompareSlider
                beforeSrc="/assets/d5/d5-golden-aerial.webp"
                beforeAlt="Daylight architectural visual"
                beforeLabel="Daylight"
                afterSrc="/assets/d5/d5-night-pool.webp"
                afterAlt="Twilight architectural visual"
                afterLabel="Night"
              />
            </div>
            <EnvironmentRenderSwitcher />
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
