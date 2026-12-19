import { useMemo, useState } from 'react';
import { PROJECTS } from '../data/projects';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { usePageTransition } from '../components/PageTransition';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';

export function WorksPage() {
  const [filter, setFilter] = useState<string>('All');
  const { transitionTo } = usePageTransition();
  const lenisRef = useLenis(!prefersReducedMotion());

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(PROJECTS.map((p) => p.category)))],
    []
  );

  const filtered = useMemo(
    () => (filter === 'All' ? PROJECTS : PROJECTS.filter((p) => p.category === filter)),
    [filter]
  );

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0E0E0D]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#0E0E0D] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8">
            <div>
              <SplitLines
                lines={['Complete Archive']}
                as="div"
                triggerOnScroll={false}
                className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-3"
              />
              <SplitLines
                lines={['Selected Works']}
                as="h1"
                triggerOnScroll={false}
                className="font-display text-5xl sm:text-6xl md:text-7xl leading-[0.95]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`px-3.5 py-2 text-xs tracking-[0.06em] border transition-colors cursor-pointer ${
                    filter === cat
                      ? 'bg-[#0E0E0D] text-[#F5F3EE] border-[#0E0E0D]'
                      : 'border-[#0E0E0D]/20 hover:border-[#0E0E0D]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <HairlineRule className="mb-12" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-16">
            {filtered.map((project, idx) => (
              <button
                key={project.slug}
                type="button"
                onClick={() => transitionTo(`/work/${project.slug}`)}
                className="group block text-left cursor-pointer"
              >
                <ImageMaskReveal
                  src={project.heroImage}
                  alt={project.title}
                  aspectClass="aspect-[16/10]"
                  parallaxY={idx % 2 === 0 ? -20 : -28}
                />
                <div className="mt-4 flex items-baseline justify-between pb-3">
                  <SplitLines
                    lines={[project.title]}
                    as="h2"
                    className="font-display text-3xl group-hover:text-[#A68966] transition-colors"
                  />
                  <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#5C5952]">
                    {project.year} · {project.location}
                  </span>
                </div>
                <HairlineRule className="mb-3" />
                <SplitWords text={project.summary} className="text-sm text-[#5C5952] leading-relaxed" />
              </button>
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
