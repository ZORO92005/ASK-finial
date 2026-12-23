import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Eye,
  Layers,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { CornerTicks } from '../components/motion/CornerTicks';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { resolveMediaUrl } from '../lib/mediaStorage';
import { sanitizeUrl } from '../lib/security';
import {
  exitFullscreenCompat,
  getFullscreenElement,
  onFullscreenChangeCompat,
  requestFullscreenCompat,
} from '../lib/browserCompat';
import { useProjectStore } from '../data/projectStore';
import {
  AskProject,
  BLUEPRINT_CATEGORIES,
  BlueprintDocument,
} from '../data/askStudioData';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export function BlueprintsPage() {
  useDocumentMeta(
    'Architectural Blueprints — ASK Architectural Studio',
    'Organized architectural blueprint library with interactive PDF, PNG, and JPG viewer, zoom, pan, and controlled downloads.',
    '/blueprints'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const { visibleProjects, getProjectByIdOrSlug } = useProjectStore();
  const { transitionTo } = usePageTransition();
  useLenis(!prefersReducedMotion());

  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    const param = searchParams.get('project');
    const found = getProjectByIdOrSlug(param);
    return found?.id || visibleProjects[0]?.id || '';
  });

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [blueprintInvert, setBlueprintInvert] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [downloadConfirmDoc, setDownloadConfirmDoc] = useState<BlueprintDocument | null>(null);

  // PDF rendering state
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfNumPages, setPdfNumPages] = useState(1);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState('');

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const viewerWrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const selectedProject: AskProject | undefined = useMemo(
    () => visibleProjects.find((p) => p.id === selectedProjectId) || visibleProjects[0],
    [visibleProjects, selectedProjectId]
  );

  useEffect(() => {
    const param = searchParams.get('project');
    if (param) {
      const found = getProjectByIdOrSlug(param);
      if (found && found.id !== selectedProjectId) {
        setSelectedProjectId(found.id);
      }
    }
  }, [searchParams, getProjectByIdOrSlug, selectedProjectId]);

  const selectProject = (project: AskProject) => {
    setSelectedProjectId(project.id);
    setActiveCategory('All');
    setSearchParams({ project: project.id }, { replace: true });
  };

  const filteredDrawings = useMemo(() => {
    if (!selectedProject) return [];
    const q = searchQuery.trim().toLowerCase();
    return selectedProject.blueprints.filter((bp) => {
      const catMatch = activeCategory === 'All' || bp.category === activeCategory;
      const queryMatch =
        !q ||
        bp.title.toLowerCase().includes(q) ||
        bp.sheetCode.toLowerCase().includes(q) ||
        bp.category.toLowerCase().includes(q) ||
        (bp.notes || '').toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [selectedProject, activeCategory, searchQuery]);

  const [selectedDocId, setSelectedDocId] = useState<string>('');

  const selectedDoc: BlueprintDocument | undefined = useMemo(
    () =>
      filteredDrawings.find((d) => d.id === selectedDocId) ||
      filteredDrawings[0],
    [filteredDrawings, selectedDocId]
  );

  // Reset zoom/pan when switching drawing
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPdfPage(1);
    setPdfNumPages(1);
    setPdfError(null);
    setDownloadConfirmDoc(null);
  }, [selectedDoc?.id]);

  // Resolve IndexedDB or static URL
  useEffect(() => {
    let cancelled = false;
    if (!selectedDoc?.url) {
      setResolvedUrl('');
      return;
    }
    resolveMediaUrl(selectedDoc.url)
      .then((url) => {
        if (!cancelled) setResolvedUrl(url);
      })
      .catch(() => {
        if (!cancelled) setResolvedUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDoc?.url]);

  // Render PDF via pdfjs-dist when format === 'PDF'
  useEffect(() => {
    if (!selectedDoc || selectedDoc.format !== 'PDF' || !resolvedUrl) return;
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setPdfLoading(true);
    setPdfError(null);

    loadingTask = pdfjsLib.getDocument({ url: resolvedUrl });
    loadingTask.promise
      .then(async (pdf) => {
        if (cancelled) return;
        setPdfNumPages(pdf.numPages);
        const safePage = Math.min(Math.max(1, pdfPage), pdf.numPages);
        const page = await pdf.getPage(safePage);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const viewport = page.getViewport({ scale: 1.8 });
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        if (!cancelled) setPdfLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setPdfError(err instanceof Error ? err.message : 'Unable to render PDF sheet.');
          setPdfLoading(false);
        }
      });

    return () => {
      cancelled = true;
      loadingTask?.destroy().catch(() => {});
    };
  }, [selectedDoc, resolvedUrl, pdfPage]);

  // Cross-browser fullscreen listener (supports Safari webkit prefix)
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(getFullscreenElement()));
    return onFullscreenChangeCompat(onFs);
  }, []);

  const toggleFullscreen = async () => {
    const el = viewerWrapperRef.current;
    if (!el) return;
    try {
      if (!getFullscreenElement()) {
        const ok = await requestFullscreenCompat(el);
        if (!ok) setIsFullscreen(true);
      } else {
        const ok = await exitFullscreenCompat();
        if (!ok) setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((p) => !p);
    }
  };

  // Attach non-passive wheel listener so zooming does not scroll the page behind the viewer
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      setZoom((z) => Math.min(4, Math.max(0.5, +(z + delta).toFixed(2))));
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const executeControlledDownload = (doc: BlueprintDocument) => {
    if (!doc.downloadAllowed || !resolvedUrl) return;
    const safeHref = sanitizeUrl(resolvedUrl, { allowRelative: true, allowIdb: false });
    const hrefToUse = resolvedUrl.startsWith('blob:') ? resolvedUrl : safeHref;
    if (!hrefToUse) return;
    const urlPathMatch = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(doc.url || '');
    const ext = (urlPathMatch ? urlPathMatch[1] : doc.format).toLowerCase();
    const link = document.createElement('a');
    link.href = hrefToUse;
    link.download = `${selectedProject?.id || 'ASK'}-${doc.sheetCode}-${doc.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadConfirmDoc(null);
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
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8">
            <div>
              <SplitLines
                lines={['Technical Drawing Archive · PDF / PNG / JPG']}
                as="div"
                triggerOnScroll={false}
                className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
              />
              <SplitLines
                lines={['Architectural Blueprints']}
                as="h1"
                triggerOnScroll={false}
                className="font-display text-5xl sm:text-6xl md:text-7xl leading-[0.95]"
              />
            </div>

            {selectedProject && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => transitionTo(`/locations?project=${selectedProject.id}`)}
                  className="flex items-center gap-2 px-3.5 py-2 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] hover:text-[#A78BFA] transition-colors cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Location</span>
                </button>
                <button
                  type="button"
                  onClick={() => transitionTo(`/models?project=${selectedProject.id}`)}
                  className="flex items-center gap-2 px-3.5 py-2 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] hover:text-[#A78BFA] transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>3D Model</span>
                </button>
              </div>
            )}
          </div>

          <SplitWords
            text="Browse coordinated floor plans, elevations, sections, site plans, structural drawings, and MEP layouts organized by project. Pan, zoom, and inspect sheets with controlled studio distribution."
            triggerOnScroll={false}
            className="text-sm md:text-base text-[#77746E] max-w-3xl mb-10"
          />

          <HairlineRule className="mb-8" />

          {/* Project Selector + Drawing Search */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-6">
            <div className="md:col-span-6">
              <label
                htmlFor="bp-project-select"
                className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E] mb-1.5"
              >
                Select Project
              </label>
              <select
                id="bp-project-select"
                value={selectedProject?.id || ''}
                onChange={(e) => {
                  const found = visibleProjects.find((p) => p.id === e.target.value);
                  if (found) selectProject(found);
                }}
                className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#A78BFA]"
              >
                {visibleProjects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.id} — {proj.title} ({proj.blueprints.length} sheets)
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-6">
              <label
                htmlFor="bp-search"
                className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E] mb-1.5"
              >
                Search Drawings (Title, Sheet Code, Discipline)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#77746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="bp-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. A-101, Structural, Electrical..."
                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            </div>
          </div>

          {/* 7 Discipline Category Filter Tabs */}
          <div className="flex flex-wrap gap-2 mb-10">
            {(['All', ...BLUEPRINT_CATEGORIES] as const).map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#242421] text-[#F4F2ED] border-[#242421]'
                      : 'border-[#242421]/20 text-[#77746E] hover:border-[#242421] hover:text-[#242421]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Drawing Sheet List + Interactive Viewer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Sheet Index */}
            <aside className="lg:col-span-4 space-y-3">
              <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-2">
                Drawing Sheets ({filteredDrawings.length})
              </div>

              {filteredDrawings.length === 0 ? (
                <div className="border border-[#242421]/20 p-6 text-sm text-[#77746E]">
                  No blueprints match this category or search query for{' '}
                  <strong>{selectedProject?.title}</strong>.
                </div>
              ) : (
                filteredDrawings.map((doc) => {
                  const active = doc.id === selectedDoc?.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setSelectedDocId(doc.id)}
                      className={`w-full text-left border p-4 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                          : 'border-[#242421]/20 hover:border-[#242421]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono-arch text-[10px] uppercase tracking-[0.14em] mb-1.5">
                        <span className="text-[#A78BFA]">
                          {doc.sheetCode} · {doc.format}
                        </span>
                        <span className={active ? 'text-[#F4F2ED]/70' : 'text-[#77746E]'}>
                          {doc.scale} · {doc.revision}
                        </span>
                      </div>
                      <div className="font-display text-xl leading-snug mb-1">{doc.title}</div>
                      <div className="flex items-center justify-between font-mono-arch text-[10px] uppercase tracking-[0.1em]">
                        <span className={active ? 'text-[#F4F2ED]/70' : 'text-[#77746E]'}>
                          {doc.category}
                        </span>
                        <span className="flex items-center gap-1">
                          {doc.downloadAllowed ? (
                            <Download className="w-3 h-3 text-[#A78BFA]" />
                          ) : (
                            <Lock className="w-3 h-3 opacity-70" />
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}

              {selectedProject && (
                <div className="pt-4 border-t border-[#242421]/15">
                  <button
                    type="button"
                    onClick={() => transitionTo(`/projects/${selectedProject.slug}`)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-[#242421]/20 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Open Project Dossier</span>
                  </button>
                </div>
              )}
            </aside>

            {/* Interactive Blueprint / PDF Viewport */}
            <div
              ref={viewerWrapperRef}
              className={`lg:col-span-8 flex flex-col border border-[#242421]/25 ${
                blueprintInvert ? 'bg-[#0F1322] text-[#F4F2ED]' : 'bg-[#1B1B19] text-[#F4F2ED]'
              } ${isFullscreen ? 'fixed inset-0 z-[70]' : 'relative'}`}
            >
              {/* Viewer Top Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#F4F2ED]/12 bg-[#141413]">
                <div className="min-w-0">
                  <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A78BFA]">
                    {selectedDoc
                      ? `${selectedDoc.sheetCode} · ${selectedDoc.category} · ${selectedDoc.format}`
                      : 'No Sheet Selected'}
                  </div>
                  <div className="font-display text-xl truncate">
                    {selectedDoc?.title || 'Select a blueprint sheet'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                    className="p-2 border border-[#F4F2ED]/20 hover:border-[#A78BFA] cursor-pointer"
                    aria-label="Zoom out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono-arch text-[11px] px-2 min-w-[52px] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
                    className="p-2 border border-[#F4F2ED]/20 hover:border-[#A78BFA] cursor-pointer"
                    aria-label="Zoom in"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="p-2 border border-[#F4F2ED]/20 hover:border-[#A78BFA] cursor-pointer"
                    aria-label="Reset pan and zoom"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlueprintInvert((v) => !v)}
                    className={`px-2.5 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.1em] border cursor-pointer ${
                      blueprintInvert
                        ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                        : 'border-[#F4F2ED]/20 text-[#F4F2ED]/80 hover:border-[#A78BFA]'
                    }`}
                  >
                    CAD Invert
                  </button>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="p-2 border border-[#F4F2ED]/20 hover:border-[#A78BFA] cursor-pointer"
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Interactive Pan & Zoom Canvas Stage */}
              <div
                ref={stageRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className={`relative overflow-hidden select-none touch-none flex items-center justify-center ${
                  isDragging ? 'cursor-grabbing' : 'cursor-grab'
                } ${isFullscreen ? 'flex-1' : 'h-[440px] sm:h-[520px] md:h-[560px]'}`}
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(167,139,250,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(167,139,250,0.06) 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
              >
                <CornerTicks tone="light" />

                {selectedDoc && resolvedUrl ? (
                  <div
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: 'center center',
                      transition: isDragging ? 'none' : 'transform 0.12s ease-out',
                    }}
                    className="max-w-[90%] max-h-[90%] flex items-center justify-center"
                  >
                    {selectedDoc.format === 'PDF' ? (
                      <canvas
                        ref={canvasRef}
                        className={`max-w-full max-h-[480px] shadow-2xl bg-white ${
                          blueprintInvert ? 'invert hue-rotate-180' : ''
                        }`}
                      />
                    ) : (
                      <img
                        src={resolvedUrl}
                        alt={selectedDoc.title}
                        draggable={false}
                        className={`max-w-full max-h-[480px] object-contain shadow-2xl bg-[#F4F2ED] p-3 ${
                          blueprintInvert ? 'invert hue-rotate-180' : ''
                        }`}
                      />
                    )}
                  </div>
                ) : (
                  <div className="font-mono-arch text-xs text-[#F4F2ED]/60">
                    Select a blueprint sheet to inspect.
                  </div>
                )}

                {pdfLoading && (
                  <div className="absolute inset-0 bg-[#141413]/75 flex items-center justify-center font-mono-arch text-xs uppercase tracking-[0.16em] text-[#A78BFA]">
                    Rendering PDF Sheet...
                  </div>
                )}

                {pdfError && (
                  <div className="absolute inset-0 bg-[#141413]/90 flex items-center justify-center p-6 text-center font-mono-arch text-xs text-[#F4F2ED]/80">
                    {pdfError}
                  </div>
                )}
              </div>

              {/* Controlled Download Confirmation Banner */}
              {downloadConfirmDoc && (
                <div className="px-4 py-3 bg-[#A78BFA] text-[#0D0A16] flex flex-wrap items-center justify-between gap-3 font-mono-arch text-[11px]">
                  <div>
                    <strong>Controlled Studio Download:</strong> {selectedProject?.id} ·{' '}
                    {downloadConfirmDoc.sheetCode} ({downloadConfirmDoc.revision}) — For project
                    review &amp; coordination only.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => executeControlledDownload(downloadConfirmDoc)}
                      className="px-3 py-1.5 bg-[#0D0A16] text-[#F4F2ED] uppercase tracking-[0.1em] cursor-pointer"
                    >
                      Confirm Download
                    </button>
                    <button
                      type="button"
                      onClick={() => setDownloadConfirmDoc(null)}
                      className="px-2.5 py-1.5 border border-[#0D0A16]/40 uppercase tracking-[0.1em] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Bar: PDF Pagination + Controlled Download */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[#F4F2ED]/12 bg-[#141413]">
                <div className="flex items-center gap-3 font-mono-arch text-[11px] text-[#F4F2ED]/75">
                  <span>Drag to Pan · Scroll to Zoom</span>
                  {selectedDoc?.format === 'PDF' && pdfNumPages > 1 && (
                    <div className="flex items-center gap-1.5 pl-3 border-l border-[#F4F2ED]/15">
                      <button
                        type="button"
                        disabled={pdfPage <= 1}
                        onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                        className="p-1 border border-[#F4F2ED]/20 disabled:opacity-35 cursor-pointer"
                        aria-label="Previous PDF page"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span>
                        Page {pdfPage} / {pdfNumPages}
                      </span>
                      <button
                        type="button"
                        disabled={pdfPage >= pdfNumPages}
                        onClick={() => setPdfPage((p) => Math.min(pdfNumPages, p + 1))}
                        className="p-1 border border-[#F4F2ED]/20 disabled:opacity-35 cursor-pointer"
                        aria-label="Next PDF page"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {selectedDoc && (
                  <div>
                    {selectedDoc.downloadAllowed ? (
                      <button
                        type="button"
                        onClick={() => setDownloadConfirmDoc(selectedDoc)}
                        className="flex items-center gap-2 px-3.5 py-2 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:bg-[#F4F2ED] transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Controlled Download ({selectedDoc.format})</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => transitionTo('/contact')}
                        className="flex items-center gap-2 px-3.5 py-2 border border-[#F4F2ED]/25 text-[#F4F2ED]/80 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>View-Only · Request Access</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
