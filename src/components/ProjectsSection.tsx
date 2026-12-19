import { useEffect, useRef } from 'react';
import { PROJECTS, ArchitecturalProject } from '../data/projects';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { ImageMaskReveal } from './motion/ImageMaskReveal';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { HairlineRule } from './motion/HairlineRule';
import { usePageTransition } from './PageTransition';

interface ProjectsSectionProps {
  onActiveProjectChange: (project: ArchitecturalProject | null) => void;
}

export function ProjectsSection({ onActiveProjectChange }: ProjectsSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { transitionTo } = usePageTransition();
  const featuredFour = PROJECTS.slice(0, 4);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.project-editorial-card');

      cards.forEach((card, idx) => {
        const project = featuredFour[idx];
        const titleEl = card.querySelector('.project-sync-title');

        ScrollTrigger.create({
          trigger: card,
          start: 'top 55%',
          end: 'bottom 45%',
          onEnter: () => onActiveProjectChange(project),
          onEnterBack: () => onActiveProjectChange(project),
        });

        if (titleEl && !prefersReducedMotion()) {
          gsap.fromTo(
            titleEl,
            { y: 42 },
            {
              y: -32,
              ease: 'none',
              scrollTrigger: {
                trigger: card,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.9,
              },
            }
          );
        }
      });

      ScrollTrigger.create({
        trigger: section,
        start: 'top 55%',
        end: 'bottom 45%',
        onLeave: () => onActiveProjectChange(null),
        onLeaveBack: () => onActiveProjectChange(null),
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [onActiveProjectChange, featuredFour]);

  return (
    <section
      id="projects"
      ref={sectionRef}
      className="relative bg-[#F5F3EE] text-[#0E0E0D] border-x-[12px] md:border-x-[18px] border-[#0E0E0D] px-6 md:px-14 py-20 md:py-28"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 mb-4">
          <div>
            <SplitLines
              lines={['02 / Selected Works']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-3"
            />
            <SplitLines
              lines={['Monolithic Forms,', 'Human Scale']}
              as="h2"
              className="font-display text-4xl sm:text-5xl md:text-7xl leading-[0.96] tracking-[-0.02em]"
            />
          </div>
          <div className="flex items-center gap-8">
            <span className="font-mono-arch text-xs tracking-[0.18em] uppercase text-[#5C5952]">
              2024 — 2026
            </span>
            <button
              type="button"
              onClick={() => transitionTo('/work')}
              className="font-mono-arch text-xs tracking-[0.16em] uppercase border border-[#0E0E0D] px-4 py-2.5 hover:bg-[#0E0E0D] hover:text-[#F5F3EE] transition-colors cursor-pointer"
            >
              View All ({PROJECTS.length})
            </button>
          </div>
        </div>

        <HairlineRule className="mb-16" />

        <div className="flex flex-col gap-24 md:gap-36">
          {featuredFour.map((project, idx) => {
            const isEven = idx % 2 === 0;
            return (
              <article
                key={project.slug}
                className="project-editorial-card grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center"
              >
                <div
                  className={`${
                    isEven ? 'md:col-span-8 md:order-1' : 'md:col-span-7 md:col-start-6 md:order-2'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => transitionTo(`/work/${project.slug}`)}
                    className="group block w-full text-left cursor-pointer"
                  >
                    <ImageMaskReveal
                      src={project.heroImage}
                      alt={project.title}
                      aspectClass={isEven ? 'aspect-[16/9]' : 'aspect-[4/5] md:aspect-[4/4]'}
                      parallaxY={isEven ? -34 : -46}
                      fromClip={isEven ? 'inset(14% 0% 0% 0%)' : 'inset(0% 14% 0% 0%)'}
                    />
                  </button>
                </div>

                <div
                  className={`project-sync-title will-change-transform ${
                    isEven
                      ? 'md:col-span-4 md:order-2 md:pl-4'
                      : 'md:col-span-4 md:col-start-1 md:row-start-1 md:order-1'
                  }`}
                >
                  <SplitLines
                    lines={[`${project.index} · ${project.category}`]}
                    as="div"
                    className="font-mono-arch text-[11px] tracking-[0.18em] uppercase text-[#5C5952] mb-3"
                  />
                  <button
                    type="button"
                    onClick={() => transitionTo(`/work/${project.slug}`)}
                    className="group block text-left cursor-pointer"
                  >
                    <SplitLines
                      lines={[project.title]}
                      as="h3"
                      className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.02] tracking-[-0.02em] group-hover:text-[#A68966] transition-colors mb-4"
                    />
                  </button>
                  <SplitWords
                    text={project.summary}
                    className="text-sm md:text-base text-[#5C5952] leading-relaxed mb-6"
                  />
                  <HairlineRule className="mb-4" />
                  <div className="flex items-center justify-between font-mono-arch text-[11px] tracking-[0.14em] uppercase">
                    <span>{project.location}</span>
                    <button
                      type="button"
                      onClick={() => transitionTo(`/work/${project.slug}`)}
                      className="text-[#0E0E0D] hover:text-[#A68966] transition-colors cursor-pointer"
                    >
                      Explore Case Study →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
