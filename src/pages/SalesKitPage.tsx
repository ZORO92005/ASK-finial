import { useMemo, useState } from 'react';
import { ArrowRight, Download, Eye, FileText, Layers, Search } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ResolvedImage } from '../components/ResolvedImage';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { resolveMediaUrl, withBasePath } from '../lib/mediaStorage';
import { sanitizeUrl } from '../lib/security';
import { useProjectStore } from '../data/projectStore';
import { BLUEPRINT_CATEGORIES } from '../data/askStudioData';

const FLOOR_PLAN_SVGS = [
  {
    id: 'fp-ground',
    title: 'Ground Floor Reference Plan (SVG)',
    category: 'Floor Plan',
    fileUrl: '/assets/floorplans/indore-ground-floor.svg',
    format: 'SVG',
    note: 'Vector floor plan used in studio presentation & virtual tour demos.',
  },
  {
    id: 'fp-first',
    title: 'First Floor Reference Plan (SVG)',
    category: 'Floor Plan',
    fileUrl: '/assets/floorplans/indore-first-floor.svg',
    format: 'SVG',
    note: 'Upper-level vector floor plan for interactive spatial navigation.',
  },
  {
    id: 'fp-atelier',
    title: 'Atelier Penthouse Reference Plan (SVG)',
    category: 'Floor Plan',
    fileUrl: '/assets/floorplans/atelier-penthouse-plan.svg',
    format: 'SVG',
    note: 'Compact architectural suite layout reference drawing.',
  },
];

export function SalesKitPage() {
  useDocumentMeta(
    'Sales Kit — ASK Architectural Studio',
    'Project brochures, downloadable PDF blueprints, floor plans, specifications, and architectural presentation photography.',
    '/sales-kit'
  );

  const { visibleProjects } = useProjectStore();
  const { transitionTo } = usePageTransition();
  useLenis(!prefersReducedMotion());

  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [search, setSearch] = useState('');

  const allDocs = useMemo(() => {
    const out: {
      id: string;
      projectId: string;
      projectTitle: string;
      projectLocation: string;
      projectCategory: string;
      projectStatus: string;
      title: string;
      category: string;
      fileUrl: string;
      fileType: string;
      sheetCode?: string;
      scale?: string;
      revision?: string;
      downloadable: boolean;
    }[] = [];
    for (const p of visibleProjects) {
      for (const bp of p.blueprints || []) {
        out.push({
          id: bp.id,
          projectId: p.id,
          projectTitle: p.title,
          projectLocation: p.location,
          projectCategory: p.category,
          projectStatus: p.status,
          title: bp.title,
          category: bp.category,
          fileUrl: bp.url,
          fileType: bp.format || 'PDF',
          sheetCode: bp.sheetCode,
          scale: bp.scale,
          revision: bp.revision,
          downloadable: bp.downloadAllowed !== false,
        });
      }
    }
    return out;
  }, [visibleProjects]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDocs.filter((d) => {
      if (selectedProjectId !== 'ALL' && d.projectId !== selectedProjectId) return false;
      if (activeCategory !== 'All' && d.category !== activeCategory) return false;
      if (
        q &&
        !`${d.title} ${d.projectTitle} ${d.category} ${d.projectLocation}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allDocs, selectedProjectId, activeCategory, search]);

  const handleDownload = async (rawUrl: string, fileName: string) => {
    const resolved = await resolveMediaUrl(rawUrl);
    const safe = sanitizeUrl(resolved, { allowRelative: true });
    if (!safe) return;
    const a = document.createElement('a');
    a.href = safe;
    a.download = fileName;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Sales Kit"
            items={[
              { label: 'Sales Kit Overview', path: '/sales-kit' },
              { label: 'Blueprint Viewer (PDF)', path: '/blueprints' },
            ]}
          />

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8">
            <div className="space-y-3">
              <SplitLines
                lines={['Presentations · Drawings · Specifications']}
                as="div"
                triggerOnScroll={false}
                className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A78BFA]"
              />
              <SplitLines
                lines={['Sales Kit']}
                as="h1"
                triggerOnScroll={false}
                className="font-display text-[clamp(2.6rem,6vw,4.75rem)] leading-[0.96]"
              />
              <p className="max-w-2xl text-sm md:text-base text-[#77746E] leading-relaxed">
                Centralized access to existing ASK Studio downloadable PDF blueprints, vector floor plans, verified project specifications, and architectural presentation imagery.
              </p>
            </div>
            <button
              type="button"
              onClick={() => transitionTo('/blueprints')}
              className="self-start lg:self-auto inline-flex items-center gap-2 px-5 py-3 bg-[#242421] text-[#F4F2ED] rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.14em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Open Full PDF Viewer</span>
            </button>
          </div>

          <HairlineRule className="mb-10" />

          {/* Summary Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
            {[
              { label: 'Projects Covered', value: String(visibleProjects.length) },
              { label: 'Blueprint Sheets', value: String(allDocs.length) },
              { label: 'Vector Floor Plans', value: String(FLOOR_PLAN_SVGS.length) },
              { label: 'Downloadable PDFs', value: String(allDocs.filter((d) => d.downloadable).length) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="border border-[#242421]/18 bg-[#EAE6DD]/45 rounded-[var(--radius-lg)] p-5"
              >
                <div className="font-display text-3xl md:text-4xl leading-none mb-1.5">{stat.value}</div>
                <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E]">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          {/* Search & Filters */}
          <div className="border border-[#242421]/18 bg-[#EAE6DD]/35 rounded-[var(--radius-xl)] p-5 mb-10 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <label className="md:col-span-6 relative block">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#77746E] pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search blueprints, specs, or project names..."
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F4F2ED] border border-[#242421]/20 rounded-[var(--radius-sm)] text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </label>
              <select
                aria-label="Filter by project"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="md:col-span-6 px-3.5 py-2.5 bg-[#F4F2ED] border border-[#242421]/20 rounded-[var(--radius-sm)] text-sm focus:outline-none focus:border-[#A78BFA]"
              >
                <option value="ALL">All Projects ({visibleProjects.length})</option>
                {visibleProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.index} — {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {['All', ...BLUEPRINT_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-[var(--radius-sm)] border font-mono-arch text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                      : 'border-[#242421]/20 hover:border-[#242421]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Downloadable Project Blueprints & Specifications */}
          <section className="mb-16 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-3xl md:text-4xl">Project Drawings &amp; Documents</h2>
              <span className="font-mono-arch text-[11px] uppercase text-[#77746E]">
                {filteredDocs.length} Item{filteredDocs.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredDocs.length === 0 ? (
              <div className="border border-[#242421]/15 rounded-[var(--radius-lg)] p-10 text-center text-sm text-[#77746E]">
                No drawings match your current filter. Try clearing the search query or selecting All Projects.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredDocs.map((doc) => (
                  <article
                    key={`${doc.projectId}-${doc.id}`}
                    className="border border-[#242421]/18 bg-[#F4F2ED] rounded-[var(--radius-lg)] p-5 flex flex-col justify-between gap-4 hover:border-[#A78BFA] transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 font-mono-arch text-[10px] uppercase tracking-[0.12em]">
                        <span className="inline-flex items-center gap-1.5 text-[#A78BFA]">
                          <FileText className="w-3.5 h-3.5" />
                          <span>{doc.category}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-[var(--radius-xs)] border border-[#242421]/15 text-[#77746E]">
                          {doc.fileType.toUpperCase()}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl leading-snug">{doc.title}</h3>
                      <div className="text-xs text-[#77746E] space-y-0.5">
                        <div className="font-medium text-[#242421]">{doc.projectTitle}</div>
                        <div>{doc.projectLocation} · {doc.projectStatus}</div>
                        {(doc.sheetCode || doc.scale || doc.revision) && (
                          <div>
                            {[
                              doc.sheetCode,
                              doc.scale ? `Scale ${doc.scale}` : '',
                              doc.revision ? (/^rev\b/i.test(doc.revision) ? doc.revision : `Rev ${doc.revision}`) : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-3 border-t border-[#242421]/12">
                      <button
                        type="button"
                        onClick={() => transitionTo(`/blueprints?project=${encodeURIComponent(doc.projectId)}`)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#242421]/25 rounded-[var(--radius-md)] font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                      {doc.downloadable && (
                        <button
                          type="button"
                          onClick={() => void handleDownload(doc.fileUrl, `${doc.id}.${doc.fileType.toLowerCase()}`)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#242421] text-[#F4F2ED] rounded-[var(--radius-md)] font-mono-arch text-[10px] uppercase hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Reference Vector Floor Plans */}
          <section className="mb-16 space-y-6">
            <h2 className="font-display text-3xl md:text-4xl">Vector Floor Plans (SVG)</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {FLOOR_PLAN_SVGS.map((fp) => (
                <article
                  key={fp.id}
                  className="border border-[#242421]/18 bg-[#EAE6DD]/35 rounded-[var(--radius-xl)] overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-[#F4F2ED] p-4 flex items-center justify-center border-b border-[#242421]/12 overflow-hidden">
                    <img
                      src={withBasePath(fp.fileUrl)}
                      alt={fp.title}
                      loading="lazy"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 font-mono-arch text-[10px] uppercase text-[#A78BFA]">
                        <Layers className="w-3.5 h-3.5" />
                        <span>{fp.category} · {fp.format}</span>
                      </div>
                      <h3 className="font-display text-2xl leading-tight">{fp.title}</h3>
                      <p className="text-xs text-[#77746E]">{fp.note}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownload(fp.fileUrl, `${fp.id}.svg`)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#242421]/25 rounded-[var(--radius-md)] font-mono-arch text-[10px] uppercase hover:bg-[#242421] hover:text-[#F4F2ED] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download SVG</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Project Media & Specification Packs */}
          <section className="space-y-6">
            <h2 className="font-display text-3xl md:text-4xl">Project Presentation Packs</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {visibleProjects.map((project) => (
                <article
                  key={project.id}
                  className="border border-[#242421]/18 bg-[#EAE6DD]/35 rounded-[var(--radius-xl)] overflow-hidden grid grid-cols-1 sm:grid-cols-5"
                >
                  <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto bg-[#141022] overflow-hidden">
                    <ResolvedImage
                      src={project.heroImage}
                      alt={project.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-3 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E]">
                        {project.index} · {project.category} · {project.status}
                      </div>
                      <h3 className="font-display text-2xl leading-tight">{project.title}</h3>
                      <p className="text-xs text-[#77746E] line-clamp-2">{project.summary}</p>
                      <div className="font-mono-arch text-[10px] text-[#77746E] pt-1">
                        {project.blueprints.length} Blueprint{project.blueprints.length === 1 ? '' : 's'} · {project.galleryImages.length} Photo{project.galleryImages.length === 1 ? '' : 's'}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => transitionTo(`/projects/${project.slug}`)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#242421] text-[#F4F2ED] rounded-[var(--radius-md)] font-mono-arch text-[10px] uppercase hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
                      >
                        <span>Dossier</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => transitionTo(`/blueprints?project=${encodeURIComponent(project.id)}`)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#242421]/25 rounded-[var(--radius-md)] font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
                      >
                        <span>Drawings</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
