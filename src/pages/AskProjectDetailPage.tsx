import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ImageMaskReveal } from '../components/motion/ImageMaskReveal';
import { ResolvedImage } from '../components/ResolvedImage';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { fetchJsonWithStaticFallback } from '../lib/mediaStorage';
import { useProjectStore } from '../data/projectStore';

export function AskProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { transitionTo } = usePageTransition();
  const { visibleProjects, getProjectByIdOrSlug } = useProjectStore();
  const lenisRef = useLenis(!prefersReducedMotion());

  const project = getProjectByIdOrSlug(slug);
  const related = project ? visibleProjects.filter((p) => p.slug !== project.slug).slice(0, 2) : [];
  const [linkedTourSlug, setLinkedTourSlug] = useState<string | null>(null);
  const [linkedWtSlug, setLinkedWtSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!project?.id) return;
    let cancelled = false;
    fetchJsonWithStaticFallback<{ tours?: { slug: string; projectId?: string; status: string }[] }>(
      '/api/virtual-tours',
      'virtual-tours.json'
    )
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data?.tours)) return;
        const match = data.tours.find((t) => t.status === 'published' && t.projectId === project.id);
        setLinkedTourSlug(match ? match.slug : null);
      })
      .catch(() => {});
    fetchJsonWithStaticFallback<{ walkthroughs?: { slug: string; projectId?: string; status: string }[] }>(
      '/api/walkthroughs',
      'walkthroughs.json'
    )
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data?.walkthroughs)) return;
        const match = data.walkthroughs.find((w) => w.status === 'published' && w.projectId === project.id);
        setLinkedWtSlug(match ? match.slug : null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [project?.id]);

  useDocumentMeta(
    project ? `${project.title} — ASK Studios` : 'Not Found — ASK Studios',
    project ? `${project.title} — ${project.location}` : 'Project unavailable.',
    project ? `/projects/${project.slug}` : '/projects'
  );

  if (!project) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
        <Navbar alwaysVisible />
        <main className="px-6 md:px-14 pt-40 pb-32 text-center space-y-6">
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[var(--ink-muted)]">404</div>
          <h1 className="ask-heading text-5xl sm:text-6xl">Project Not Found</h1>
          <button
            type="button"
            onClick={() => transitionTo('/projects')}
            className="bg-[var(--ink-primary)] text-[var(--bg-page)] px-6 py-3 rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.16em] cursor-pointer"
          >
            ← Projects
          </button>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <Navbar alwaysVisible />

      <main className="pt-28 md:pt-36">
        <section className="px-5 sm:px-8 md:px-14 pb-10 max-w-7xl mx-auto">
          <div className="font-mono-arch text-[11px] uppercase tracking-[0.2em] text-[var(--ink-muted)] mb-3">
            {project.index} · {project.category}
          </div>
          <SplitLines
            lines={[project.title]}
            as="h1"
            triggerOnScroll={false}
            className="ask-heading text-4xl sm:text-6xl md:text-7xl leading-[0.96] mb-8"
          />

          <HairlineRule />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-5 font-mono-arch text-xs uppercase tracking-[0.14em]">
            <div>
              <span className="block text-[var(--ink-muted)] text-[10px] mb-1">Location</span>
              <span>{project.location}</span>
            </div>
            <div>
              <span className="block text-[var(--ink-muted)] text-[10px] mb-1">Status</span>
              <span>{project.status}</span>
            </div>
            <div>
              <span className="block text-[var(--ink-muted)] text-[10px] mb-1">Category</span>
              <span>{project.category}</span>
            </div>
          </div>
          <HairlineRule />

          <div className="flex flex-wrap items-center gap-3 pt-6">
            <button
              type="button"
              onClick={() => transitionTo(`/locations?project=${project.id}`)}
              className="px-4 py-2.5 bg-[var(--ink-primary)] text-[var(--bg-page)] rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:opacity-85 transition-opacity cursor-pointer"
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => transitionTo(`/blueprints?project=${project.id}`)}
              className="px-4 py-2.5 border border-[var(--border-strong)] rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
            >
              Blueprints ({project.blueprints.length})
            </button>
            {linkedTourSlug && (
              <button
                type="button"
                onClick={() => transitionTo(`/virtual-tour/${linkedTourSlug}`)}
                className="px-4 py-2.5 border border-[var(--border-strong)] rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
              >
                360° Tour
              </button>
            )}
            {linkedWtSlug && (
              <button
                type="button"
                onClick={() => transitionTo(`/walkthrough/${linkedWtSlug}`)}
                className="px-4 py-2.5 border border-[var(--border-strong)] rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.14em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
              >
                Walkthrough
              </button>
            )}
          </div>
        </section>

        <section className="px-5 sm:px-8 md:px-14 max-w-7xl mx-auto mb-16">
          <ImageMaskReveal
            src={project.heroImage}
            alt={project.title}
            aspectClass="aspect-[16/9]"
            loading="eager"
            parallaxY={-24}
            ticks={false}
          />
        </section>

        <section className="px-5 sm:px-8 md:px-14 max-w-7xl mx-auto mb-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {project.galleryImages.map((img) => (
              <ImageMaskReveal
                key={img.src}
                src={img.src}
                alt={img.alt}
                aspectClass="aspect-[16/10]"
                parallaxY={-18}
                ticks={false}
              />
            ))}
          </div>

          {project.floorplanSvg && (
            <div className="mt-12">
              <div className="relative aspect-[16/9] max-w-3xl bg-white border border-[var(--border-subtle)] rounded-[var(--radius-xl)] p-8 flex items-center justify-center">
                <ResolvedImage
                  src={project.floorplanSvg}
                  alt={`${project.title} floor plan`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
          )}
        </section>

        <section className="bg-[var(--bg-surface)] px-5 sm:px-8 md:px-14 py-16 border-t border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <SplitLines lines={['Related']} as="h2" className="ask-heading text-4xl" />
              <button
                type="button"
                onClick={() => transitionTo('/contact')}
                className="bg-[var(--ink-primary)] text-[var(--bg-page)] px-6 py-3 rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.16em] cursor-pointer self-start"
              >
                Contact →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {related.map((rel) => (
                <button
                  key={rel.slug}
                  type="button"
                  onClick={() => transitionTo(`/projects/${rel.slug}`)}
                  className="text-left group cursor-pointer border border-[var(--border-subtle)] bg-[var(--bg-page)] rounded-[var(--radius-lg)] p-6 hover:border-[var(--ink-primary)] transition-colors"
                >
                  <div className="font-mono-arch text-[10px] uppercase text-[var(--ink-muted)] mb-2">
                    {rel.category} · {rel.location}
                  </div>
                  <div className="ask-heading text-2xl sm:text-3xl group-hover:opacity-70 transition-opacity">
                    {rel.title} →
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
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
