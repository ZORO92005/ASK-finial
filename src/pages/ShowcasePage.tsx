import { ArrowRight, Compass, Film } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { BlueprintToReality } from '../components/interactive/BlueprintToReality';
import { VisionPinnedScene } from '../components/VisionPinnedScene';
import { MaterialExplorer } from '../components/interactive/MaterialExplorer';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { useProjectStore } from '../data/projectStore';

export function ShowcasePage() {
  useDocumentMeta('Showcase — ASK Studios', 'ASK Studios showcase.', '/showcase');

  const { visibleProjects } = useProjectStore();
  const { transitionTo } = usePageTransition();
  useLenis(!prefersReducedMotion());

  const featured = visibleProjects.slice(0, 4);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <Navbar alwaysVisible />
      <main>
        <section className="px-5 sm:px-8 md:px-14 pt-28 md:pt-32 pb-20">
          <div className="max-w-7xl mx-auto space-y-8">
            <SplitLines
              lines={['Showcase']}
              as="h1"
              triggerOnScroll={false}
              className="ask-heading text-[clamp(2.6rem,6vw,5rem)] leading-[0.95]"
            />
            <HairlineRule />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              {[
                { title: 'Walkthroughs', path: '/walkthrough', icon: Film },
                { title: '360° Virtual Tours', path: '/virtual-tour', icon: Compass },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => transitionTo(item.path)}
                    className="group text-left border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-[var(--radius-xl)] p-7 hover:border-[var(--ink-primary)] transition-colors cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <Icon className="w-6 h-6 shrink-0" />
                      <h2 className="ask-heading text-3xl leading-tight">{item.title}</h2>
                    </div>
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] px-5 sm:px-8 md:px-14 py-20">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <h2 className="ask-heading text-4xl md:text-5xl">Featured</h2>
              <button
                type="button"
                onClick={() => transitionTo('/projects')}
                className="self-start md:self-auto px-5 py-2.5 bg-[var(--ink-primary)] text-[var(--bg-page)] rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.14em] hover:opacity-85 transition-opacity cursor-pointer"
              >
                All Projects →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {featured.map((project) => (
                <article
                  key={project.id}
                  className="group border border-[var(--border-subtle)] bg-[var(--bg-page)] rounded-[var(--radius-xl)] overflow-hidden flex flex-col hover:border-[var(--ink-primary)] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => transitionTo(`/projects/${project.slug}`)}
                    className="text-left flex-1 flex flex-col cursor-pointer"
                  >
                    <ImageMaskReveal
                      src={project.heroImage}
                      alt={project.title}
                      aspectClass="aspect-[16/10]"
                      className="rounded-none"
                      ticks={false}
                    />
                    <div className="p-6 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)] mb-1">
                          {project.index} · {project.category}
                        </div>
                        <h3 className="ask-heading text-2xl sm:text-3xl leading-tight">
                          {project.title}
                        </h3>
                      </div>
                      <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform shrink-0" />
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        <BlueprintToReality />
        <VisionPinnedScene />
        <MaterialExplorer />
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
