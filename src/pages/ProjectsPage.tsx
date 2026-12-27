import { useMemo, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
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
  useDocumentMeta('Projects — ASK Studios', 'ASK Studios portfolio archive.', '/projects');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const { transitionTo } = usePageTransition();
  const { visibleProjects } = useProjectStore();
  const lenisRef = useLenis(!prefersReducedMotion());

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleProjects.filter((p) => {
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (q && !`${p.title} ${p.location} ${p.category} ${p.status}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeCategory, searchQuery, visibleProjects]);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <Navbar alwaysVisible />

      <main className="px-5 sm:px-8 md:px-14 pt-28 md:pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Portfolios"
            items={[
              { label: 'Projects', path: '/projects', matchPrefixes: ['/projects/', '/work'] },
              { label: 'Locations', path: '/locations' },
            ]}
          />

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8">
            <SplitLines
              lines={['Projects']}
              as="h1"
              triggerOnScroll={false}
              className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94]"
            />

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search projects"
                placeholder="Search..."
                className="px-3.5 py-2 bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-[var(--radius-sm)] text-xs focus:outline-none focus:border-[var(--ink-primary)] sm:w-48"
              />
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-2 text-xs border rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-page)] border-[var(--ink-primary)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--ink-primary)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <HairlineRule className="mb-12" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-14 mb-24">
            {filtered.map((project, idx) => (
              <article key={project.slug} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => transitionTo(`/projects/${project.slug}`)}
                  data-cursor="View"
                  className="block w-full text-left cursor-pointer"
                >
                  <ImageMaskReveal
                    src={project.heroImage}
                    alt={project.title}
                    aspectClass="aspect-[16/10]"
                    parallaxY={idx % 2 === 0 ? -18 : -24}
                    ticks={false}
                  />
                </button>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => transitionTo(`/projects/${project.slug}`)}
                    className="text-left cursor-pointer"
                  >
                    <h2 className="ask-heading text-2xl sm:text-3xl group-hover:opacity-70 transition-opacity">
                      {project.title}
                    </h2>
                  </button>
                  <span className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] shrink-0">
                    {project.category}
                  </span>
                </div>
                <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between font-mono-arch text-[11px] uppercase tracking-[0.12em]">
                  <span className="text-[var(--ink-muted)]">{project.location}</span>
                  <button
                    type="button"
                    onClick={() => transitionTo(`/projects/${project.slug}`)}
                    className="hover:underline cursor-pointer shrink-0 ml-4"
                  >
                    View →
                  </button>
                </div>
              </article>
            ))}
          </div>

          <HairlineRule className="mb-12" />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="space-y-4">
              <div className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Day / Night
              </div>
              <ImageCompareSlider
                beforeSrc="/assets/d5/d5-golden-aerial.webp"
                beforeAlt="Daylight view"
                beforeLabel="Day"
                afterSrc="/assets/d5/d5-night-pool.webp"
                afterAlt="Night view"
                afterLabel="Night"
              />
            </div>
            <EnvironmentRenderSwitcher />
          </div>
        </div>
      </main>

      <Footer
        onBackToTop={() => {
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.0 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
