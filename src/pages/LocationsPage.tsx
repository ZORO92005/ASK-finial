import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, ExternalLink, FileText, MapPin, Navigation } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ResolvedImage } from '../components/ResolvedImage';
import { usePageTransition } from '../components/PageTransition';
import { useTheme } from '../components/ThemeProvider';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { prefersReducedMotion } from '../lib/gsap';
import { useProjectStore } from '../data/projectStore';
import { AskProject } from '../data/askStudioData';
import { escapeHtml } from '../lib/security';

const STATUS_FILTERS = ['All', 'Completed', 'Under Construction', 'In Progress', 'Concept'] as const;

export function LocationsPage() {
  useDocumentMeta(
    'Project Locations — ASK Architectural Studio',
    'Interactive architectural project directory and site map across Bilaspur and central India.',
    '/locations'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const { visibleProjects, getProjectByIdOrSlug } = useProjectStore();
  const { transitionTo } = usePageTransition();
  const { isDark } = useTheme();
  useLenis(!prefersReducedMotion());

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [tileError, setTileError] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(() => {
    const param = searchParams.get('project');
    const found = getProjectByIdOrSlug(param);
    return found?.id || visibleProjects[0]?.id || '';
  });

  const filteredProjects = useMemo(
    () =>
      statusFilter === 'All'
        ? visibleProjects
        : visibleProjects.filter((p) => p.status === statusFilter),
    [visibleProjects, statusFilter]
  );

  const selectedProject: AskProject | undefined = useMemo(
    () =>
      visibleProjects.find((p) => p.id === selectedId) ||
      filteredProjects[0] ||
      visibleProjects[0],
    [visibleProjects, filteredProjects, selectedId]
  );

  useEffect(() => {
    const param = searchParams.get('project');
    if (param) {
      const found = getProjectByIdOrSlug(param);
      if (found && found.id !== selectedId) {
        setSelectedId(found.id);
      }
    }
  }, [searchParams, getProjectByIdOrSlug, selectedId]);

  const selectProject = (project: AskProject) => {
    setSelectedId(project.id);
    setSearchParams({ project: project.id }, { replace: true });
  };

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet Map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter: [number, number] = selectedProject
      ? [selectedProject.coordinates.lat, selectedProject.coordinates.lng]
      : [22.0797, 82.1409];

    const map = L.map(container, {
      center: initialCenter,
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
    });

    if (filteredProjects.length > 1) {
      const groupBounds = L.latLngBounds(
        filteredProjects.map((p) => [p.coordinates.lat, p.coordinates.lng] as [number, number])
      );
      map.fitBounds(groupBounds, { padding: [58, 72], maxZoom: 12 });
    }

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tileLayer = L.tileLayer(tileUrl, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    tileLayer.on('tileerror', () => setTileError(true));
    tileLayer.on('load', () => setTileError(false));

    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Theme changes apply purely via CSS (.ask-map-dark .leaflet-tile-pane) so loaded tiles never flicker or blank.

  // Render custom architectural markers (XSS-safe: HTML-escaped + DOM-constructed tooltip)
  // Keeps every GPS anchor dot on its exact coordinate while fanning out overlapping pills per zoom level.
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    const renderMarkers = () => {
      layer.clearLayers();

      // Compute pixel positions to offset only the label pill when two pins sit close together
      const placedBoxes: { left: number; right: number; top: number; bottom: number }[] = [];
      const markerConfigs = filteredProjects.map((proj) => {
        const pt = map.latLngToContainerPoint([proj.coordinates.lat, proj.coordinates.lng]);
        const districtShort = String(proj.coordinates.district || '').split('·')[0].trim();
        const estW = Math.max(86, (proj.index.length + districtShort.length) * 8.6 + 40);
        const estH = 30;
        // Try default above-pin placement, then fan up / below / left / right if colliding
        const candidates: [number, number][] = [
          [0, -12],
          [0, -48],
          [0, 42],
          [-Math.round(estW * 0.62), -12],
          [Math.round(estW * 0.62), -12],
          [0, -82],
          [0, 74],
        ];
        let chosen: [number, number] = candidates[0];
        for (const [ox, oy] of candidates) {
          const left = pt.x + ox - estW / 2;
          const right = pt.x + ox + estW / 2;
          const bottom = pt.y + oy;
          const top = bottom - estH;
          const overlaps = placedBoxes.some(
            (b) => !(right + 10 < b.left || left - 10 > b.right || bottom + 8 < b.top || top - 8 > b.bottom)
          );
          if (!overlaps) {
            chosen = [ox, oy];
            break;
          }
        }
        placedBoxes.push({
          left: pt.x + chosen[0] - estW / 2,
          right: pt.x + chosen[0] + estW / 2,
          bottom: pt.y + chosen[1],
          top: pt.y + chosen[1] - estH,
        });
        return { proj, districtShort, offsetX: chosen[0], offsetY: chosen[1] };
      });

      markerConfigs.forEach(({ proj, districtShort, offsetX, offsetY }) => {
        const isActive = proj.id === selectedProject?.id;
        const safeIndex = escapeHtml(proj.index);
        const safeDistrict = escapeHtml(districtShort);
        const icon = L.divIcon({
          className: 'ask-arch-marker-wrapper',
          html: `
            <div style="position:relative;width:0;height:0;">
              <span style="
                position:absolute;left:0;top:0;width:8px;height:8px;
                transform:translate(-50%,-50%);
                border-radius:9999px;
                background:${isActive ? '#FFFFFF' : '#000000'};
                border:2px solid ${isActive ? '#000000' : '#FFFFFF'};
                box-shadow:0 0 0 1px ${isActive ? '#FFFFFF' : '#000000'};
              "></span>
              <div style="
                position:absolute;left:${offsetX}px;top:${offsetY}px;
                display:inline-flex;align-items:center;gap:6px;
                width:max-content;
                padding:5px 10px;
                background:${isActive ? '#FFFFFF' : '#000000'};
                color:${isActive ? '#000000' : '#FFFFFF'};
                border:1.5px solid ${isActive ? '#000000' : '#FFFFFF'};
                border-radius:var(--radius-xs);
                font-family:var(--font-mono-arch);
                font-size:11px;
                line-height:1.1;
                letter-spacing:0.06em;
                box-shadow:0 6px 18px rgba(0,0,0,0.34);
                white-space:nowrap;
                transform:translate(-50%,-100%);
                transition:transform 0.2s ease, background-color 0.2s ease;
              ">
                <span style="color:${isActive ? '#000000' : '#FFFFFF'};font-weight:700;opacity:1;flex-shrink:0;">${safeIndex}</span>
                <span style="color:${isActive ? '#000000' : '#FFFFFF'};font-weight:500;opacity:1;flex-shrink:0;">${safeDistrict}</span>
              </div>
            </div>
          `,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([proj.coordinates.lat, proj.coordinates.lng], {
          icon,
          zIndexOffset: isActive ? 1000 : 0,
        });

        marker.on('click', () => {
          selectProject(proj);
        });

        const tooltipEl = document.createElement('div');
        tooltipEl.style.fontFamily = 'var(--font-mono-arch)';
        tooltipEl.style.fontSize = '11px';
        const titleEl = document.createElement('strong');
        titleEl.textContent = proj.title;
        const metaEl = document.createElement('span');
        metaEl.textContent = `${proj.location} · ${proj.status}`;
        tooltipEl.appendChild(titleEl);
        tooltipEl.appendChild(document.createElement('br'));
        tooltipEl.appendChild(metaEl);

        marker.bindTooltip(tooltipEl, { direction: 'top', offset: [0, offsetY - 26] });
        marker.addTo(layer);
      });
    };

    renderMarkers();
    map.on('zoomend', renderMarkers);
    return () => {
      map.off('zoomend', renderMarkers);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredProjects, selectedProject?.id]);

  // Only pan smoothly when the user clicks a different project (not on initial fitBounds load)
  const hasMountedRef = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedProject) return;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    map.panTo(
      [selectedProject.coordinates.lat, selectedProject.coordinates.lng],
      { animate: !prefersReducedMotion(), duration: 0.6 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProject?.id]);

  const googleMapsUrl = selectedProject
    ? `https://www.google.com/maps/dir/?api=1&destination=${selectedProject.coordinates.lat},${selectedProject.coordinates.lng}`
    : 'https://www.google.com/maps';

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Portfolios"
            items={[
              { label: 'All Projects', path: '/projects', matchPrefixes: ['/projects/', '/work'] },
              { label: 'Locations Map', path: '/locations' },
              { label: 'Contact & Enquiries', path: '/contact' },
            ]}
          />
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8">
            <SplitLines
              lines={['Locations']}
              as="h1"
              triggerOnScroll={false}
              className="ask-heading text-5xl sm:text-6xl md:text-7xl leading-[0.94]"
            />

            <div className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3.5 py-2 rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                    statusFilter === status
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-page)] border-[var(--ink-primary)]'
                      : 'border-[var(--border-subtle)] hover:border-[var(--ink-primary)]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <HairlineRule className="mb-10" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
            <div className={`lg:col-span-7 relative border border-[var(--border-subtle)] rounded-[var(--radius-xl)] bg-[var(--bg-surface)] min-h-[420px] md:min-h-[560px] flex flex-col overflow-hidden ${isDark ? 'ask-map-dark' : 'ask-map-light'}`}>
              <div
                ref={mapContainerRef}
                className="w-full flex-1 min-h-[420px] md:min-h-[560px] z-10"
                aria-label="Project Location Map"
              />
              {tileError && (
                <div className="absolute top-3 left-3 right-3 sm:right-auto z-[401] bg-[#242421]/92 text-[#F4F2ED] border border-[#A78BFA]/40 px-3 py-2 font-mono-arch text-[10px]">
                  Basemap tiles unavailable offline. Project coordinates remain active below.
                </div>
              )}

              {/* Floating Selected Marker Card */}
              {selectedProject && (
                <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-80 z-[400] bg-[#F4F2ED]/95 backdrop-blur-md border border-[#242421]/20 p-3.5 shadow-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 shrink-0 overflow-hidden border border-[#242421]/15">
                      <ResolvedImage
                        src={selectedProject.heroImage}
                        alt={selectedProject.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A78BFA]">
                        <span>{selectedProject.id}</span>
                        <span>·</span>
                        <span>{selectedProject.status}</span>
                      </div>
                      <div className="font-display text-lg leading-tight truncate mt-0.5">
                        {selectedProject.title}
                      </div>
                      <div className="font-mono-arch text-[10px] text-[#77746E] truncate mt-1">
                        {selectedProject.location}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Project Information Panel */}
            <aside className="lg:col-span-5 border border-[#242421]/20 bg-[#F4F2ED] p-6 md:p-8 flex flex-col justify-between">
              {selectedProject ? (
                <div>
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#242421]/15">
                    <span className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#A78BFA]">
                      {selectedProject.id} · {selectedProject.category}
                    </span>
                    <span className="font-mono-arch text-[10px] uppercase tracking-[0.14em] border border-[#242421]/25 px-2.5 py-1">
                      {selectedProject.status}
                    </span>
                  </div>

                  <div className="aspect-[16/9] w-full overflow-hidden my-5 border border-[#242421]/15">
                    <ResolvedImage
                      src={selectedProject.heroImage}
                      alt={selectedProject.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <h2 className="font-display text-3xl leading-[1.05] mb-3">
                    {selectedProject.title}
                  </h2>

                  <div className="flex items-start gap-2 text-xs font-mono-arch text-[var(--ink-muted)] mb-6">
                    <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div>{selectedProject.coordinates.address}</div>
                      <div className="mt-1 opacity-80">
                        {selectedProject.coordinates.lat.toFixed(4)}° N,{' '}
                        {selectedProject.coordinates.lng.toFixed(4)}° E
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-[#77746E]">
                  No published projects match the selected filter.
                </div>
              )}

              {selectedProject && (
                <div className="space-y-3 pt-5 border-t border-[#242421]/15">
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between px-4 py-3 bg-[#242421] text-[#F4F2ED] font-mono-arch text-xs uppercase tracking-[0.14em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Navigation className="w-3.5 h-3.5" />
                      Directions via Google Maps
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => transitionTo(`/blueprints?project=${selectedProject.id}`)}
                      className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-[var(--border-strong)] rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Blueprints</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => transitionTo(`/projects/${selectedProject.slug}`)}
                      className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-[var(--border-strong)] rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Project</span>
                    </button>
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* Directory Grid */}
          <div className="mb-6 flex items-center justify-between">
            <div className="font-mono-arch text-xs uppercase tracking-[0.18em] text-[#77746E]">
              Site Directory ({filteredProjects.length} Projects)
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredProjects.map((proj) => {
              const active = proj.id === selectedProject?.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => selectProject(proj)}
                  className={`text-left border p-4 transition-all cursor-pointer ${
                    active
                      ? 'border-[#A78BFA] bg-[#242421] text-[#F4F2ED]'
                      : 'border-[#242421]/20 hover:border-[#242421]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono-arch text-[10px] uppercase tracking-[0.14em] mb-2">
                    <span className="text-[#A78BFA]">{proj.id}</span>
                    <span className={active ? 'text-[#F4F2ED]/70' : 'text-[#77746E]'}>
                      {proj.status}
                    </span>
                  </div>
                  <div className="font-display text-xl leading-snug mb-1.5">{proj.title}</div>
                  <div
                    className={`font-mono-arch text-[10px] ${
                      active ? 'text-[#F4F2ED]/70' : 'text-[#77746E]'
                    }`}
                  >
                    {proj.location}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
