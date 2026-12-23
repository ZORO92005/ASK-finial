import { ArrowRight, Box, Compass, Film, Sparkles } from 'lucide-react';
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
  useDocumentMeta(
    'Showcase — ASK Architectural Studio',
    'Featured architectural presentations, visual storytelling, blueprint-to-reality studies, and interactive experiences.',
    '/showcase'
  );

  const { visibleProjects } = useProjectStore();
  const { transitionTo } = usePageTransition();
  useLenis(!prefersReducedMotion());

  const featured = visibleProjects.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main>
        <section className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-20">
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA]">
              <Sparkles className="w-4 h-4" />
              <span>Featured Presentations · Visual Storytelling</span>
            </div>
            <SplitLines
              lines={['Architectural Showcase']}
              as="h1"
              triggerOnScroll={false}
              className="font-display text-[clamp(2.6rem,6vw,4.75rem)] leading-[0.96]"
            />
            <p className="max-w-2xl text-sm md:text-base text-[#77746E] leading-relaxed">
              Curated presentation of selected ASK Studio commissions, combining editorial imagery, interactive concept-to-reality comparisons, material studies, and direct launches into film walkthroughs and 360° tours.
            </p>
            <HairlineRule />

            {/* Experience Launch Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
              {[
                {
                  title: 'Cinematic Walkthroughs',
                  desc: 'Chaptered architectural films paired with scene exploration and optional real-time 3D movement.',
                  path: '/walkthrough',
                  icon: Film,
                },
                {
                  title: '360° Virtual Tours',
                  desc: 'Full spherical panoramic rooms with floor switching and interactive hotspot navigation.',
                  path: '/virtual-tour',
                  icon: Compass,
                },
                {
                  title: 'Interactive 3D Models',
                  desc: 'Inspect architectural massing, lighting, and level-of-detail GLB exports directly in the browser.',
                  path: '/models',
                  icon: Box,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => transitionTo(item.path)}
                    className="group text-left border border-[#242421]/18 bg-[#EAE6DD]/45 rounded-[var(--radius-xl)] p-6 hover:border-[#A78BFA] transition-colors cursor-pointer flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <Icon className="w-5 h-5 text-[#A78BFA]" />
                      <h2 className="font-display text-3xl leading-tight group-hover:text-[#A78BFA] transition-colors">
                        {item.title}
                      </h2>
                      <p className="text-sm text-[#77746E] leading-relaxed">{item.desc}</p>
                    </div>
                    <span className="inline-flex items-center gap-2 font-mono-arch text-[11px] uppercase tracking-[0.14em]">
                      <span>Launch Experience</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Featured Projects Reuse (Zero Duplicate Records) */}
        <section className="bg-[#D9D5CD] border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 py-20">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#77746E] mb-2">
                  Selected Works
                </div>
                <h2 className="font-display text-4xl md:text-5xl">Featured Presentations</h2>
              </div>
              <button
                type="button"
                onClick={() => transitionTo('/projects')}
                className="self-start md:self-auto px-5 py-2.5 bg-[#242421] text-[#F4F2ED] rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.14em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
              >
                Explore Full Portfolios →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {featured.map((project) => (
                <article
                  key={project.id}
                  className="group border border-[#242421]/18 bg-[#F4F2ED] rounded-[var(--radius-xl)] overflow-hidden flex flex-col hover:border-[#A78BFA] transition-colors"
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
                    />
                    <div className="p-6 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[#77746E]">
                          {project.index} · {project.category} · {project.location}
                        </div>
                        <h3 className="font-display text-3xl leading-tight group-hover:text-[#A78BFA] transition-colors">
                          {project.title}
                        </h3>
                        <p className="text-sm text-[#77746E] line-clamp-2">{project.summary}</p>
                      </div>
                      <span className="inline-flex items-center gap-2 font-mono-arch text-[11px] uppercase tracking-[0.14em]">
                        <span>View Presentation</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Reuse Existing Interactive Storytelling Components */}
        <BlueprintToReality />
        <VisionPinnedScene />
        <MaterialExplorer />
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
