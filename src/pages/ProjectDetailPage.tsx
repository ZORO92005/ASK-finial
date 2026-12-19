import { useParams } from 'react-router-dom';
import { PROJECTS } from '../data/projects';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { CornerTicks } from '../components/motion/CornerTicks';
import { usePageTransition } from '../components/PageTransition';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { transitionTo } = usePageTransition();
  const lenisRef = useLenis(!prefersReducedMotion());

  const currentIndex = PROJECTS.findIndex((p) => p.slug === slug);
  const project = currentIndex >= 0 ? PROJECTS[currentIndex] : PROJECTS[0];
  const nextProject = PROJECTS[(currentIndex >= 0 ? currentIndex + 1 : 1) % PROJECTS.length];

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0E0E0D]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#0E0E0D] pt-28 md:pt-36">
        <section className="px-6 md:px-14 pb-12 max-w-7xl mx-auto">
          <SplitLines
            lines={[`${project.index} / ${project.category}`]}
            as="div"
            triggerOnScroll={false}
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-4"
          />
          <SplitLines
            lines={[project.title]}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-5xl sm:text-6xl md:text-8xl leading-[0.94] tracking-[-0.02em] mb-10"
          />

          <HairlineRule />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-5 font-mono-arch text-xs uppercase tracking-[0.14em]">
            {project.specs.map((spec) => (
              <div key={spec.label}>
                <span className="block text-[#5C5952] text-[10px] mb-1">{spec.label}</span>
                <span>{spec.value}</span>
              </div>
            ))}
          </div>
          <HairlineRule />
        </section>

        <section className="px-6 md:px-14 max-w-7xl mx-auto mb-20">
          <ImageMaskReveal
            src={project.heroImage}
            alt={project.title}
            aspectClass="aspect-[16/9]"
            loading="eager"
            parallaxY={-32}
          />
        </section>

        <section className="px-6 md:px-14 max-w-7xl mx-auto mb-24 grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          <div className="md:col-span-4">
            <SplitLines
              lines={['01 · Architectural Concept']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.18em] uppercase text-[#A68966] mb-3"
            />
            <SplitWords
              text={project.concept}
              className="text-base md:text-lg leading-relaxed text-[#0E0E0D]"
            />
          </div>
          <div className="md:col-span-8">
            <ImageMaskReveal
              src={project.secondaryImage}
              alt={`${project.title} secondary view`}
              aspectClass="aspect-[16/9]"
              parallaxY={-26}
              fromClip="inset(0% 14% 0% 0%)"
            />
          </div>
        </section>

        <section className="px-6 md:px-14 max-w-7xl mx-auto mb-24 grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-7">
            <ImageMaskReveal
              src={project.interiorImage}
              alt={`${project.title} interior atmosphere`}
              aspectClass="aspect-[16/9]"
              parallaxY={-24}
            />
          </div>
          <div className="md:col-span-5">
            <SplitLines
              lines={['02 · Spatial Sequence']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.18em] uppercase text-[#A68966] mb-3"
            />
            <SplitWords
              text={project.spatialNotes}
              className="text-sm md:text-base leading-relaxed text-[#5C5952]"
            />
          </div>
        </section>

        <section className="px-6 md:px-14 max-w-7xl mx-auto pb-24 grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-5">
            <SplitLines
              lines={['03 · Material Palette']}
              as="div"
              className="font-mono-arch text-xs tracking-[0.18em] uppercase text-[#A68966] mb-3"
            />
            <SplitLines
              lines={[project.materialName]}
              as="h2"
              className="font-display text-3xl md:text-4xl mb-4"
            />
            <SplitWords
              text="Selected for thermal mass, acoustic warmth, and natural aging under coastal and continental light."
              className="text-sm text-[#5C5952] leading-relaxed mb-8"
            />
            <button
              type="button"
              onClick={() => transitionTo('/#contact')}
              className="inline-block bg-[#0E0E0D] text-[#F5F3EE] px-6 py-3.5 font-mono-arch text-xs tracking-[0.16em] uppercase hover:bg-[#A68966] hover:text-[#0E0E0D] transition-colors cursor-pointer"
            >
              Enquire About Similar Scope →
            </button>
          </div>

          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <ImageMaskReveal
              src={project.materialImage}
              alt={project.materialName}
              aspectClass="aspect-square"
              parallaxY={-16}
            />
            {project.floorplanSvg && (
              <div className="relative aspect-square bg-[#EAE6DD] border border-[#0E0E0D]/14 p-6 flex items-center justify-center">
                <CornerTicks tone="dark" />
                <img
                  src={project.floorplanSvg}
                  alt={`${project.title} schematic floorplan`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
          </div>
        </section>

        <button
          type="button"
          onClick={() => transitionTo(`/work/${nextProject.slug}`)}
          className="group w-full text-left block bg-[#EAE6DD] border-t border-[#0E0E0D]/15 px-6 md:px-14 py-14 hover:bg-[#0E0E0D] hover:text-[#F5F3EE] transition-colors cursor-pointer"
        >
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-mono-arch text-[11px] tracking-[0.18em] uppercase text-[#A68966] mb-2">
                Next Monograph
              </div>
              <div className="font-display text-4xl md:text-6xl">{nextProject.title}</div>
            </div>
            <span className="font-mono-arch text-xs tracking-[0.16em] uppercase">
              Go to next project →
            </span>
          </div>
        </button>
      </main>

      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30">
        <button
          type="button"
          onClick={() => transitionTo('/work')}
          className="flex items-center gap-3 bg-[#0E0E0D]/92 text-[#F5F3EE] border border-[#F5F3EE]/20 px-5 py-2.5 rounded-full text-xs tracking-[0.14em] uppercase backdrop-blur-md hover:border-[#A68966] transition-colors cursor-pointer"
        >
          <span>← Back to all works</span>
        </button>
      </div>

      <Footer
        onBackToTop={() => {
          if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.1 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
