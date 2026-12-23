import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { CornerTicks } from '../components/motion/CornerTicks';
import { ResolvedImage } from '../components/ResolvedImage';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { safeParseJson } from '../lib/security';
import { useProjectStore } from '../data/projectStore';

export function AskProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { transitionTo } = usePageTransition();
  const { visibleProjects, getProjectByIdOrSlug } = useProjectStore();
  const lenisRef = useLenis(!prefersReducedMotion());

  const found = getProjectByIdOrSlug(slug);
  const project = found;
  const related = project ? visibleProjects.filter((p) => p.slug !== project.slug).slice(0, 2) : [];
  const [linkedTourSlug, setLinkedTourSlug] = useState<string | null>(null);
  const [linkedWtSlug, setLinkedWtSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!project?.id) return;
    let cancelled = false;
    fetch('/api/virtual-tours', { credentials: 'same-origin' })
      .then((res) => (res.ok ? safeParseJson<{ tours?: { slug: string; projectId?: string; status: string }[] }>(res) : null))
      .then((json) => {
        if (cancelled || !Array.isArray(json?.tours)) return;
        const match = json.tours.find((t) => t.status === 'published' && t.projectId === project.id);
        setLinkedTourSlug(match ? match.slug : null);
      })
      .catch(() => {});
    fetch('/api/walkthroughs', { credentials: 'same-origin' })
      .then((res) => (res.ok ? safeParseJson<{ walkthroughs?: { slug: string; projectId?: string; status: string }[] }>(res) : null))
      .then((json) => {
        if (cancelled || !Array.isArray(json?.walkthroughs)) return;
        const match = json.walkthroughs.find((w) => w.status === 'published' && w.projectId === project.id);
        setLinkedWtSlug(match ? match.slug : null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [project?.id]);

  useDocumentMeta(
    project ? `${project.title} — ASK Architectural Studio` : 'Project Not Found — ASK Architectural Studio',
    project ? project.summary : 'Requested architectural project was not found.',
    project ? `/projects/${project.slug}` : '/projects'
  );

  if (!project) {
    return (
      <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
        <Navbar alwaysVisible />
        <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-40 pb-32 text-center">
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3">
            404 — Project Not Found
          </div>
          <h1 className="font-display text-5xl sm:text-6xl mb-6">Commission Unavailable</h1>
          <p className="max-w-md mx-auto text-sm text-[#77746E] mb-8">
            This project may have been moved, hidden, or renamed. Browse our published portfolio archive below.
          </p>
          <button
            type="button"
            onClick={() => transitionTo('/projects')}
            className="bg-[#242421] text-[#F4F2ED] px-6 py-3 font-mono-arch text-xs uppercase tracking-[0.16em] cursor-pointer"
          >
            Back to Projects →
          </button>
        </main>
        <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] pt-28 md:pt-36">
        <section className="px-6 md:px-14 pb-10 max-w-7xl mx-auto">
          <SplitLines
            lines={[`${project.index} · ${project.category}`]}
            as="div"
            triggerOnScroll={false}
            className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#77746E] mb-3"
          />
          <SplitLines
            lines={[project.title]}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-4xl sm:text-6xl md:text-7xl leading-[0.96] mb-8"
          />

          <HairlineRule />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-5 font-mono-arch text-xs uppercase tracking-[0.14em]">
            <div>
              <span className="block text-[#77746E] text-[10px] mb-1">Location</span>
              <span>{project.location}</span>
            </div>
            <div>
              <span className="block text-[#77746E] text-[10px] mb-1">Category</span>
              <span>{project.category}</span>
            </div>
            <div>
              <span className="block text-[#77746E] text-[10px] mb-1">Scope</span>
              <span>{project.scope.join(' · ')}</span>
            </div>
          </div>
          <HairlineRule />

          {/* Cross-Page Spatial Links */}
          <div className="flex flex-wrap items-center gap-3 pt-6">
            <button
              type="button"
              onClick={() => transitionTo(`/locations?project=${project.id}`)}
              className="px-4 py-2.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
            >
              View on Map ({project.id})
            </button>
            <button
              type="button"
              onClick={() => transitionTo(`/models?project=${project.id}`)}
              className="px-4 py-2.5 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:border-[#A78BFA] hover:text-[#A78BFA] transition-colors cursor-pointer"
            >
              Explore 3D Model
            </button>
            <button
              type="button"
              onClick={() => transitionTo(`/blueprints?project=${project.id}`)}
              className="px-4 py-2.5 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:border-[#A78BFA] hover:text-[#A78BFA] transition-colors cursor-pointer"
            >
              Open Blueprints ({project.blueprints.length})
            </button>
            {linkedTourSlug && (
              <button
                type="button"
                onClick={() => transitionTo(`/virtual-tour/${linkedTourSlug}`)}
                className="px-4 py-2.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[11px] uppercase tracking-[0.14em] font-bold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Enter 360° Virtual Tour
              </button>
            )}
            {linkedWtSlug && (
              <button
                type="button"
                onClick={() => transitionTo(`/walkthrough/${linkedWtSlug}`)}
                className="px-4 py-2.5 bg-[#242421] text-[#F4F2ED] border border-[#A78BFA] font-mono-arch text-[11px] uppercase tracking-[0.14em] font-bold hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
              >
                Watch Walkthrough Film
              </button>
            )}
          </div>
        </section>

        {/* Hero Visual */}
        <section className="px-6 md:px-14 max-w-7xl mx-auto mb-16">
          <ImageMaskReveal
            src={project.heroImage}
            alt={project.title}
            aspectClass="aspect-[16/9]"
            loading="eager"
            parallaxY={-30}
          />
          <div className="mt-3 font-mono-arch text-[11px] uppercase tracking-[0.14em] text-[#77746E]">
            {project.visualStatus}
          </div>
        </section>

        {/* Design & Planning Information */}
        <section className="px-6 md:px-14 max-w-7xl mx-auto mb-20 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-3">
              Project Introduction
            </div>
            <SplitWords text={project.summary} className="text-base md:text-lg leading-relaxed" />
          </div>
          <div className="md:col-span-7">
            <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-3">
              Design &amp; Planning Notes
            </div>
            <SplitWords
              text={project.planningNotes}
              className="text-sm md:text-base text-[#77746E] leading-relaxed mb-6"
            />
            <div className="flex flex-wrap gap-2">
              {project.scope.map((item) => (
                <span
                  key={item}
                  className="border border-[#242421]/20 px-3 py-1.5 font-mono-arch text-[11px] uppercase"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Gallery & Available Floor Plan */}
        <section className="px-6 md:px-14 max-w-7xl mx-auto mb-20">
          <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-6">
            Architectural Gallery &amp; Elevations
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {project.galleryImages.map((img) => (
              <div key={img.src}>
                <ImageMaskReveal
                  src={img.src}
                  alt={img.alt}
                  aspectClass="aspect-[16/10]"
                  parallaxY={-22}
                />
                <div className="mt-2 font-mono-arch text-[11px] uppercase text-[#77746E]">
                  {img.caption}
                </div>
              </div>
            ))}
          </div>

          {project.floorplanSvg && (
            <div className="mt-12">
              <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-4">
                Representative Floor Plan Study
              </div>
              <div className="relative aspect-[16/9] max-w-3xl bg-[#D9D5CD]/40 border border-[#242421]/15 p-8 flex items-center justify-center">
                <CornerTicks tone="dark" />
                <ResolvedImage
                  src={project.floorplanSvg}
                  alt={`${project.title} floor plan study`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
          )}
        </section>

        {/* Related Projects & Contact CTA */}
        <section className="bg-[#D9D5CD] px-6 md:px-14 py-16 border-t border-[#242421]/15">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <SplitLines lines={['Related Projects']} as="h2" className="font-display text-4xl" />
              <button
                type="button"
                onClick={() => transitionTo('/contact')}
                className="bg-[#242421] text-[#F4F2ED] px-6 py-3 font-mono-arch text-xs uppercase tracking-[0.16em] cursor-pointer self-start"
              >
                Discuss a Similar Project →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {related.map((rel) => (
                <button
                  key={rel.slug}
                  type="button"
                  onClick={() => transitionTo(`/projects/${rel.slug}`)}
                  className="text-left group cursor-pointer border border-[#242421]/15 bg-[#F4F2ED] p-5"
                >
                  <div className="font-mono-arch text-[11px] uppercase text-[#77746E] mb-1">
                    {rel.category} · {rel.location}
                  </div>
                  <div className="font-display text-3xl group-hover:text-[#77746E] transition-colors">
                    {rel.title} →
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30">
        <button
          type="button"
          onClick={() => transitionTo('/projects')}
          className="bg-[#242421]/92 text-[#F4F2ED] border border-[#F4F2ED]/20 px-5 py-2.5 rounded-full text-xs tracking-[0.14em] uppercase backdrop-blur-md cursor-pointer"
        >
          ← Back to Projects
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
