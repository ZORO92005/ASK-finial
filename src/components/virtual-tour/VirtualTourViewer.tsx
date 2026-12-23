import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Marzipano, { type Viewer, type MarzipanoScene, type RectilinearView } from 'marzipano';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  DoorOpen,
  Info,
  Layers,
  Lightbulb,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Palette,
  Share2,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TourHotspot, VirtualTour } from '../../types/virtualTour';
import {
  exitFullscreenCompat,
  getFullscreenElement,
  onFullscreenChangeCompat,
  requestFullscreenCompat,
} from '../../lib/browserCompat';
import { prefersReducedMotion } from '../../lib/gsap';
import { sanitizeUrl } from '../../lib/security';

interface VirtualTourViewerProps {
  tour: VirtualTour;
  initialSceneId?: string;
  skipIntro?: boolean;
  embedded?: boolean;
  onClose?: () => void;
  /** Admin visual hotspot editor mode */
  editMode?: boolean;
  selectedHotspotId?: string | null;
  onSelectHotspot?: (hotspotId: string | null) => void;
  onCanvasPick?: (coords: { yaw: number; pitch: number; sceneId: string }) => void;
  onActiveSceneChange?: (sceneId: string) => void;
}

function getHotspotIcon(icon: TourHotspot['icon']) {
  switch (icon) {
    case 'door':
      return <DoorOpen className="w-4 h-4" aria-hidden="true" />;
    case 'stairs':
      return <SlidersHorizontal className="w-4 h-4 rotate-90" aria-hidden="true" />;
    case 'material':
      return <Palette className="w-4 h-4" aria-hidden="true" />;
    case 'light':
      return <Lightbulb className="w-4 h-4" aria-hidden="true" />;
    case 'info':
      return <Info className="w-4 h-4" aria-hidden="true" />;
    default:
      return <ArrowRight className="w-4 h-4" aria-hidden="true" />;
  }
}

export function VirtualTourViewer({
  tour,
  initialSceneId,
  skipIntro = false,
  embedded = false,
  onClose,
  editMode = false,
  selectedHotspotId = null,
  onSelectHotspot,
  onCanvasPick,
  onActiveSceneChange,
}: VirtualTourViewerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panoRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const sceneMapRef = useRef<Map<string, MarzipanoScene>>(new Map());
  const activeViewRef = useRef<RectilinearView | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const infoDialogRef = useRef<HTMLDialogElement>(null);
  const projectDialogRef = useRef<HTMLDialogElement>(null);

  const orderedScenes = useMemo(
    () => [...tour.scenes].sort((a, b) => a.order - b.order),
    [tour.scenes]
  );
  const orderedFloors = useMemo(
    () => [...tour.floors].sort((a, b) => a.order - b.order),
    [tour.floors]
  );

  const defaultSceneId =
    (initialSceneId && orderedScenes.some((s) => s.id === initialSceneId) ? initialSceneId : '') ||
    (orderedScenes.some((s) => s.id === tour.startSceneId) ? tour.startSceneId : orderedScenes[0]?.id || '');

  const [entered, setEntered] = useState(skipIntro);
  const [activeSceneId, setActiveSceneId] = useState(defaultSceneId);
  const [selectedFloorId, setSelectedFloorId] = useState<string>(() => {
    const sc = orderedScenes.find((s) => s.id === defaultSceneId);
    return sc?.floorId || orderedFloors[0]?.id || '';
  });
  const [loadingScene, setLoadingScene] = useState(true);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floorPlanOpen, setFloorPlanOpen] = useState(false);
  const [roomStripOpen, setRoomStripOpen] = useState(true);
  const [activeInfoHotspot, setActiveInfoHotspot] = useState<TourHotspot | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const [gyroNote, setGyroNote] = useState<string | null>(null);

  const activeScene = useMemo(
    () => orderedScenes.find((s) => s.id === activeSceneId) || orderedScenes[0] || null,
    [orderedScenes, activeSceneId]
  );

  const activeFloor = useMemo(
    () => orderedFloors.find((f) => f.id === selectedFloorId) || orderedFloors[0] || null,
    [orderedFloors, selectedFloorId]
  );

  const scenesOnSelectedFloor = useMemo(() => {
    if (!orderedFloors.length) return orderedScenes;
    const filtered = orderedScenes.filter((s) => s.floorId === selectedFloorId);
    return filtered.length > 0 ? filtered : orderedScenes;
  }, [orderedFloors.length, orderedScenes, selectedFloorId]);

  // Keep activeSceneId valid when tour/initialSceneId changes (e.g. inside Admin editor)
  useEffect(() => {
    if (initialSceneId && orderedScenes.some((s) => s.id === initialSceneId)) {
      setActiveSceneId(initialSceneId);
      const sc = orderedScenes.find((s) => s.id === initialSceneId);
      if (sc?.floorId) setSelectedFloorId(sc.floorId);
    } else if (!orderedScenes.some((s) => s.id === activeSceneId) && defaultSceneId) {
      setActiveSceneId(defaultSceneId);
    }
  }, [initialSceneId, defaultSceneId, orderedScenes, activeSceneId]);

  const navigateToScene = useCallback(
    (sceneId: string) => {
      const target = orderedScenes.find((s) => s.id === sceneId);
      if (!target) return;
      setActiveSceneId(target.id);
      if (target.floorId) setSelectedFloorId(target.floorId);
      onActiveSceneChange?.(target.id);
    },
    [orderedScenes, onActiveSceneChange]
  );

  const goRelativeRoom = useCallback(
    (delta: number) => {
      if (orderedScenes.length <= 1) return;
      const idx = Math.max(0, orderedScenes.findIndex((s) => s.id === activeSceneId));
      const next = orderedScenes[(idx + delta + orderedScenes.length) % orderedScenes.length];
      if (next) navigateToScene(next.id);
    },
    [orderedScenes, activeSceneId, navigateToScene]
  );

  // Sync fullscreen state across vendor prefixes
  useEffect(() => {
    return onFullscreenChangeCompat(() => {
      setIsFullscreen(Boolean(getFullscreenElement()));
      setTimeout(() => viewerRef.current?.updateSize(), 80);
    });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = rootRef.current;
    if (!el) return;
    if (getFullscreenElement()) {
      await exitFullscreenCompat();
    } else {
      await requestFullscreenCompat(el);
    }
  }, []);

  // Build / reuse Marzipano viewer instance
  useEffect(() => {
    if (!entered) return;
    const container = panoRef.current;
    if (!container) return;

    let viewer: Viewer;
    try {
      viewer = new Marzipano.Viewer(container, {
        controls: { mouseViewMode: 'drag', scrollZoom: true, pinchZoom: true },
        stage: { progressive: true },
      });
    } catch {
      setViewerError('WebGL 360° viewer could not initialize on this browser or graphics driver.');
      setLoadingScene(false);
      return;
    }

    viewerRef.current = viewer;
    sceneMapRef.current.clear();
    setViewerError(null);

    const onResize = () => viewer.updateSize();
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      sceneMapRef.current.clear();
      activeViewRef.current = null;
      viewerRef.current = null;
      try {
        viewer.destroy();
      } catch {
        // ignore teardown errors
      }
      container.innerHTML = '';
    };
  }, [entered, tour.id]);

  // Helper to create hotspot DOM element securely (inner button centered inside Marzipano-positioned wrapper)
  const buildHotspotElement = useCallback(
    (hs: TourHotspot): HTMLElement => {
      const wrapper = document.createElement('div');
      wrapper.style.position = 'relative';
      wrapper.style.width = '0px';
      wrapper.style.height = '0px';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', hs.type === 'navigation' ? `Go to ${hs.label}` : hs.label);
      const isSelected = editMode && selectedHotspotId === hs.id;
      btn.className = [
        'ask-vt-hotspot group absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 inline-flex flex-row flex-nowrap items-center gap-2 w-max whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-mono-arch uppercase tracking-[0.08em] transition-transform duration-200 cursor-pointer border backdrop-blur-md shadow-xl',
        hs.type === 'navigation'
          ? 'bg-[#0D0A16]/88 text-[#F4F2FB] border-[#A78BFA]/75 hover:bg-[#A78BFA] hover:text-[#0D0A16]'
          : 'bg-[#F4F2ED]/95 text-[#242421] border-[#242421]/30 hover:bg-[#A78BFA] hover:text-[#0D0A16]',
        isSelected ? 'ring-2 ring-[#A78BFA] scale-110' : 'hover:scale-105',
      ].join(' ');

      const iconWrap = document.createElement('span');
      iconWrap.className = 'inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#A78BFA]/25 shrink-0 text-[11px] leading-none';
      iconWrap.textContent =
        hs.icon === 'door'
          ? '⇥'
          : hs.icon === 'stairs'
          ? '↕'
          : hs.icon === 'material'
          ? '◈'
          : hs.icon === 'light'
          ? '✦'
          : hs.type === 'info'
          ? 'i'
          : '→';
      btn.appendChild(iconWrap);

      const label = document.createElement('span');
      label.className = 'whitespace-nowrap font-semibold max-w-[160px] truncate';
      label.textContent = hs.label;
      btn.appendChild(label);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (editMode) {
          onSelectHotspot?.(hs.id);
          return;
        }
        if (hs.type === 'navigation' && hs.targetSceneId) {
          navigateToScene(hs.targetSceneId);
        } else if (hs.type === 'info') {
          setActiveInfoHotspot(hs);
        }
      });

      wrapper.appendChild(btn);
      return wrapper;
    },
    [editMode, selectedHotspotId, onSelectHotspot, navigateToScene]
  );

  // Lazy-load & switch active scene (re-creates scene only when URL or hotspots change)
  const sceneKey = activeScene
    ? `${activeScene.id}|${activeScene.panorama.url}|${editMode ? 'e' : 'v'}|${selectedHotspotId || ''}|${JSON.stringify(activeScene.hotspots)}`
    : '';

  useEffect(() => {
    if (!entered || !activeScene || !viewerRef.current) return;
    const viewer = viewerRef.current;
    const safeUrl = sanitizeUrl(activeScene.panorama.url, { allowRelative: true });
    if (!safeUrl) {
      setViewerError(`Panorama image missing or invalid for "${activeScene.title}".`);
      setLoadingScene(false);
      return;
    }

    setLoadingScene(true);
    setViewerError(null);

    // Pre-check image loads cleanly so missing panoramas show a branded error
    let cancelled = false;
    const imgCheck = new Image();
    imgCheck.onload = () => {
      if (cancelled || !viewerRef.current) return;

      // Destroy previous instance of same scene if hotspots/url changed
      const prev = sceneMapRef.current.get(activeScene.id);
      const prevParams = prev ? prev.view().parameters() : null;
      if (prev) {
        try {
          viewer.destroyScene(prev);
        } catch {
          // ignore
        }
        sceneMapRef.current.delete(activeScene.id);
      }

      const maxFaceWidth = Math.min(4096, Math.max(1024, activeScene.panorama.width || imgCheck.naturalWidth || 2048));
      const geometry = new Marzipano.EquirectGeometry([{ width: maxFaceWidth }]);
      const limiter = Marzipano.RectilinearView.limit.traditional(maxFaceWidth, (110 * Math.PI) / 180);
      const startParams =
        editMode && prevParams
          ? prevParams
          : {
              yaw: activeScene.initialView?.yaw || 0,
              pitch: activeScene.initialView?.pitch || 0,
              fov: activeScene.initialView?.fov || 1.25,
            };
      const view = new Marzipano.RectilinearView(startParams, limiter);
      const source = Marzipano.ImageUrlSource.fromString(safeUrl);
      const scene = viewer.createScene({ source, geometry, view, pinFirstLevel: true });

      for (const hs of activeScene.hotspots || []) {
        scene.hotspotContainer().createHotspot(buildHotspotElement(hs), {
          yaw: hs.yaw,
          pitch: hs.pitch,
        });
      }

      sceneMapRef.current.set(activeScene.id, scene);
      activeViewRef.current = view;

      // Cap cached scenes in memory to keep low-spec devices smooth
      if (sceneMapRef.current.size > 4) {
        const oldestKey = sceneMapRef.current.keys().next().value;
        if (oldestKey && oldestKey !== activeScene.id) {
          const oldScene = sceneMapRef.current.get(oldestKey);
          if (oldScene) {
            try {
              viewer.destroyScene(oldScene);
            } catch {
              // ignore
            }
          }
          sceneMapRef.current.delete(oldestKey);
        }
      }

      scene.switchTo({ transitionDuration: prefersReducedMotion() || editMode ? 0 : 650 });
      setLoadingScene(false);
    };
    imgCheck.onerror = () => {
      if (cancelled) return;
      setViewerError(`Unable to load panorama asset for "${activeScene.title}".`);
      setLoadingScene(false);
    };
    imgCheck.src = safeUrl;

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entered, sceneKey]);

  // Open/close info hotspot native modal dialog
  useEffect(() => {
    const dlg = infoDialogRef.current;
    if (!dlg) return;
    if (activeInfoHotspot && !dlg.open) {
      dlg.showModal();
    } else if (!activeInfoHotspot && dlg.open) {
      dlg.close();
    }
  }, [activeInfoHotspot]);

  // Keyboard shortcuts (desktop accessibility)
  useEffect(() => {
    if (!entered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (infoDialogRef.current?.open || projectDialogRef.current?.open) return;

      const view = activeViewRef.current;
      if (e.key === 'ArrowLeft' && view) {
        view.offsetYaw(-0.14);
      } else if (e.key === 'ArrowRight' && view) {
        view.offsetYaw(0.14);
      } else if (e.key === 'ArrowUp' && view) {
        view.offsetPitch(-0.1);
      } else if (e.key === 'ArrowDown' && view) {
        view.offsetPitch(0.1);
      } else if ((e.key === '+' || e.key === '=') && view) {
        view.offsetFov(-0.12);
      } else if (e.key === '-' && view) {
        view.offsetFov(0.12);
      } else if (e.key === '[') {
        goRelativeRoom(-1);
      } else if (e.key === ']') {
        goRelativeRoom(1);
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entered, goRelativeRoom, toggleFullscreen]);

  // Optional mobile device orientation (gyroscope) with iOS 13+ permission request
  useEffect(() => {
    if (!gyroEnabled || !entered) return;
    const onOrient = (e: DeviceOrientationEvent) => {
      const view = activeViewRef.current;
      if (!view || e.alpha == null || e.beta == null) return;
      const yaw = -((e.alpha * Math.PI) / 180);
      const pitch = Math.max(-1.2, Math.min(1.2, ((e.beta - 90) * Math.PI) / 180));
      view.setParameters({ yaw, pitch });
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [gyroEnabled, entered]);

  const toggleGyro = async () => {
    setGyroNote(null);
    if (gyroEnabled) {
      setGyroEnabled(false);
      return;
    }
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroNote('Gyroscope is not available on this device.');
      return;
    }
    const maybeIos = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof maybeIos.requestPermission === 'function') {
      try {
        const perm = await maybeIos.requestPermission();
        if (perm !== 'granted') {
          setGyroNote('Motion permission denied.');
          return;
        }
      } catch {
        setGyroNote('Motion permission request failed.');
        return;
      }
    }
    setGyroEnabled(true);
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editMode || !onCanvasPick || !activeScene || !activeViewRef.current || !panoRef.current) return;
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (!start) return;
    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (dist > 6) return; // Ignore drag gestures; only capture deliberate clicks
    const rect = panoRef.current.getBoundingClientRect();
    const coords = activeViewRef.current.screenToCoordinates({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    if (coords) {
      onCanvasPick({
        yaw: Number(coords.yaw.toFixed(4)),
        pitch: Number(coords.pitch.toFixed(4)),
        sceneId: activeScene.id,
      });
    }
  };

  const safeCover = sanitizeUrl(tour.coverImage || orderedScenes[0]?.panorama?.url || '', { allowRelative: true });
  const safeInfoImg = activeInfoHotspot?.infoImage
    ? sanitizeUrl(activeInfoHotspot.infoImage, { allowRelative: true })
    : null;
  const safeFloorPlanUrl = activeFloor?.floorPlan?.url
    ? sanitizeUrl(activeFloor.floorPlan.url, { allowRelative: true })
    : null;

  return (
    <div
      ref={rootRef}
      className={`relative w-full ${embedded ? 'h-full min-h-[420px]' : 'h-[100dvh] min-h-[540px]'} bg-[#07070B] text-[#F4F2FB] overflow-hidden select-none`}
    >
      {/* Introduction Screen */}
      {!entered && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 md:p-12">
          {safeCover && (
            <img
              src={safeCover}
              alt={tour.title}
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#07070B] via-[#07070B]/55 to-[#07070B]/70" />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 font-display text-2xl tracking-[-0.03em]">
              <svg width="22" height="22" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M22 14H14V50H22" stroke="#F4F2FB" strokeWidth="4.5" />
                <path d="M42 14H50V50H42" stroke="#F4F2FB" strokeWidth="4.5" />
                <rect x="27" y="27" width="10" height="10" fill="#A78BFA" />
              </svg>
              <span>ASK Studio</span>
              {tour.isDemo && (
                <span className="ml-2 px-2.5 py-0.5 rounded-full border border-[#A78BFA]/70 bg-[#A78BFA]/15 font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#E9D5FF]">
                  Demo Tour
                </span>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-white/25 bg-black/40 backdrop-blur-sm font-mono-arch text-[10px] uppercase tracking-[0.14em] hover:border-[#A78BFA] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Exit</span>
              </button>
            )}
          </div>

          <div className="relative z-10 max-w-3xl space-y-5 pb-4">
            <div className="font-mono-arch text-[11px] uppercase tracking-[0.2em] text-[#A78BFA]">
              {tour.category} · {tour.location} · {orderedScenes.length} Connected 360° Views
            </div>
            <h1 className="font-display text-4xl sm:text-6xl md:text-7xl leading-[0.96]">
              {tour.title}
            </h1>
            <p className="text-sm md:text-base text-[#D8D3E8] max-w-xl leading-relaxed">
              {tour.description}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setEntered(true)}
                className="inline-flex items-center gap-3 px-7 py-4 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase tracking-[0.18em] font-bold hover:bg-[#F4F2FB] transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>Enter Virtual Tour</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A69EC2]">
                Drag to look · Pinch / Scroll to zoom · Click arrows to move
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Marzipano Canvas */}
      <div
        ref={panoRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`absolute inset-0 w-full h-full ${editMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        aria-label={activeScene ? `360 degree panorama of ${activeScene.title}` : '360 degree panorama viewer'}
      />

      {/* Loading & Error Overlays */}
      {entered && loadingScene && !viewerError && (
        <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center bg-black/30 backdrop-blur-[2px]">
          <div className="px-4 py-2 border border-[#A78BFA]/40 bg-[#0D0A16]/85 font-mono-arch text-[11px] uppercase tracking-[0.16em]">
            Loading {activeScene?.title || 'Scene'}...
          </div>
        </div>
      )}

      {entered && viewerError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-[#07070B]/95">
          <div className="max-w-md border border-red-400/40 bg-[#141022] p-6 text-center space-y-3">
            <div className="font-mono-arch text-[11px] uppercase tracking-[0.16em] text-red-300">
              Panorama Unavailable
            </div>
            <p className="text-sm text-[#D8D3E8]">{viewerError}</p>
          </div>
        </div>
      )}

      {/* Viewer Top Chrome */}
      {entered && (
        <div className="absolute top-0 inset-x-0 z-20 p-3 md:p-5 flex items-start justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-2 bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md min-w-0 max-w-[54vw] sm:max-w-[380px]">
            <svg width="16" height="16" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
              <path d="M22 14H14V50H22" stroke="#F4F2FB" strokeWidth="5" />
              <path d="M42 14H50V50H42" stroke="#F4F2FB" strokeWidth="5" />
              <rect x="27" y="27" width="10" height="10" fill="#A78BFA" />
            </svg>
            <div className="min-w-0">
              <div className="font-display text-sm md:text-lg leading-tight truncate">{tour.title}</div>
              <div className="font-mono-arch text-[9px] uppercase tracking-[0.12em] text-[#A69EC2] mt-0.5 truncate">
                {activeScene?.title || ''}
                {tour.isDemo ? ' · Demo Tour' : ''}
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 max-w-[44vw] sm:max-w-none">
            {editMode && (
              <span className="px-2.5 py-1.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase font-bold">
                Click Panorama to Place Hotspot
              </span>
            )}
            <button
              type="button"
              onClick={() => projectDialogRef.current?.showModal()}
              aria-label="Project information"
              title="Project information"
              className="p-2 sm:p-2.5 bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md hover:border-[#A78BFA] cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            {orderedFloors.some((f) => f.floorPlan?.url) && (
              <button
                type="button"
                onClick={() => setFloorPlanOpen((v) => !v)}
                aria-label="Toggle floor plan"
                title="Floor plan"
                className={`p-2 sm:p-2.5 border backdrop-blur-md cursor-pointer ${
                  floorPlanOpen
                    ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                    : 'bg-[#0D0A16]/82 border-white/15 hover:border-[#A78BFA]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleGyro()}
              aria-label="Toggle gyroscope motion control"
              title="Device motion control"
              className={`p-2 sm:p-2.5 border backdrop-blur-md cursor-pointer ${
                gyroEnabled
                  ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                  : 'bg-[#0D0A16]/82 border-white/15 hover:border-[#A78BFA]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={() => activeViewRef.current?.offsetFov(-0.14)}
              aria-label="Zoom in"
              title="Zoom in"
              className="hidden sm:inline-flex p-2.5 bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md hover:border-[#A78BFA] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => activeViewRef.current?.offsetFov(0.14)}
              aria-label="Zoom out"
              title="Zoom out"
              className="hidden sm:inline-flex p-2.5 bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md hover:border-[#A78BFA] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Copy tour link"
              title={shareCopied ? 'Link copied' : 'Copy share link'}
              className="p-2 sm:p-2.5 bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md hover:border-[#A78BFA] cursor-pointer"
            >
              <Share2 className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${shareCopied ? 'text-[#A78BFA]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="p-2 sm:p-2.5 bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md hover:border-[#A78BFA] cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close virtual tour"
                title="Back"
                className="p-2 sm:p-2.5 bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md hover:border-[#A78BFA] cursor-pointer"
              >
                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {gyroNote && entered && (
        <div className="absolute top-24 sm:top-20 right-4 z-20 px-3 py-1.5 bg-[#0D0A16]/90 border border-amber-400/50 text-amber-200 font-mono-arch text-[10px]">
          {gyroNote}
        </div>
      )}

      {/* Collapsible Floor-Plan Navigation Panel */}
      {entered && floorPlanOpen && activeFloor && (
        <aside className="absolute top-[6.5rem] sm:top-20 left-3 sm:left-4 z-20 w-[min(320px,calc(100vw-1.5rem))] max-h-[calc(100dvh-16rem)] overflow-y-auto bg-[#0D0A16]/92 border border-[#A78BFA]/35 backdrop-blur-md p-3.5 space-y-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A78BFA]">
              Floor Plan
            </span>
            <button
              type="button"
              onClick={() => setFloorPlanOpen(false)}
              aria-label="Collapse floor plan"
              className="p-1 text-[#A69EC2] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {orderedFloors.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {orderedFloors.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFloorId(f.id)}
                  className={`px-2 py-1 font-mono-arch text-[9px] uppercase border cursor-pointer ${
                    f.id === activeFloor.id
                      ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold'
                      : 'border-white/20 text-[#D8D3E8] hover:border-[#A78BFA]'
                  }`}
                >
                  {f.name}
                </button>
              ))}
            </div>
          )}
          {safeFloorPlanUrl ? (
            <div className="relative bg-[#F4F2ED] overflow-hidden border border-white/15">
              <img src={safeFloorPlanUrl} alt={`${activeFloor.name} floor plan`} className="w-full h-auto block" />
              {activeFloor.floorPlan?.markers.map((mk) => {
                const isCurrent = mk.sceneId === activeSceneId;
                return (
                  <button
                    key={mk.id}
                    type="button"
                    onClick={() => navigateToScene(mk.sceneId)}
                    title={mk.label}
                    aria-label={`Jump to ${mk.label}`}
                    style={{ left: `${mk.x}%`, top: `${mk.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                      isCurrent
                        ? 'bg-[#A78BFA] border-[#0D0A16] scale-125 shadow-lg'
                        : 'bg-[#0D0A16]/85 border-[#A78BFA] hover:scale-110'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-[11px] text-[#A69EC2]">No floor plan uploaded for {activeFloor.name}.</div>
          )}
        </aside>
      )}

      {/* Bottom Room Selector & Floor Navigation */}
      {entered && !editMode && (
        <div className="absolute bottom-0 inset-x-0 z-20 p-3 md:p-5 pointer-events-none">
          <div className="pointer-events-auto max-w-5xl mx-auto bg-[#0D0A16]/82 border border-white/15 backdrop-blur-md p-2.5 md:p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goRelativeRoom(-1)}
                  aria-label="Previous room"
                  className="p-1.5 border border-white/20 hover:border-[#A78BFA] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em] font-bold">
                  {activeScene?.title || 'Room'}
                </span>
                <button
                  type="button"
                  onClick={() => goRelativeRoom(1)}
                  aria-label="Next room"
                  className="p-1.5 border border-white/20 hover:border-[#A78BFA] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {orderedFloors.length > 1 &&
                  orderedFloors.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFloorId(f.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 font-mono-arch text-[9px] uppercase border cursor-pointer ${
                        f.id === selectedFloorId
                          ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold'
                          : 'border-white/20 text-[#D8D3E8] hover:border-[#A78BFA]'
                      }`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>{f.name}</span>
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => setRoomStripOpen((v) => !v)}
                  className="px-2.5 py-1 font-mono-arch text-[9px] uppercase border border-white/20 text-[#A69EC2] hover:text-white cursor-pointer"
                >
                  {roomStripOpen ? 'Hide Rooms' : 'Show Rooms'}
                </button>
              </div>
            </div>

            {roomStripOpen && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {scenesOnSelectedFloor.map((sc) => {
                  const active = sc.id === activeSceneId;
                  const thumb = sanitizeUrl(sc.thumbnail || sc.panorama.thumbUrl || sc.panorama.url, {
                    allowRelative: true,
                  });
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => navigateToScene(sc.id)}
                      className={`group shrink-0 w-32 md:w-36 text-left border transition-colors cursor-pointer overflow-hidden ${
                        active
                          ? 'border-[#A78BFA] bg-[#A78BFA]/20'
                          : 'border-white/15 bg-black/30 hover:border-[#A78BFA]/60'
                      }`}
                    >
                      <div className="h-14 w-full bg-[#181326] overflow-hidden">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={sc.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        )}
                      </div>
                      <div className="px-2 py-1 font-mono-arch text-[9px] uppercase truncate">
                        {sc.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Architectural Information Hotspot Modal (<dialog>) */}
      <dialog
        ref={infoDialogRef}
        aria-labelledby="vt-info-title"
        onClose={() => setActiveInfoHotspot(null)}
        className="m-auto w-[min(460px,calc(100vw-2rem))] bg-[#141022] text-[#F4F2FB] border border-[#A78BFA]/45 p-0 shadow-2xl backdrop:bg-black/70"
      >
        {activeInfoHotspot && (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#A78BFA] font-mono-arch text-[10px] uppercase tracking-[0.16em]">
                {getHotspotIcon(activeInfoHotspot.icon)}
                <span>Architectural Note</span>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => infoDialogRef.current?.close()}
                className="p-1 text-[#A69EC2] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 id="vt-info-title" className="font-display text-3xl leading-tight">
              {activeInfoHotspot.infoTitle || activeInfoHotspot.label}
            </h2>
            {safeInfoImg && (
              <img
                src={safeInfoImg}
                alt={activeInfoHotspot.infoTitle || activeInfoHotspot.label}
                className="w-full h-44 object-cover border border-white/15"
              />
            )}
            <p className="text-sm text-[#D8D3E8] leading-relaxed whitespace-pre-line">
              {activeInfoHotspot.infoBody || 'Details pending studio verification.'}
            </p>
          </div>
        )}
      </dialog>

      {/* Project Overview Modal (<dialog>) */}
      <dialog
        ref={projectDialogRef}
        aria-labelledby="vt-project-title"
        className="m-auto w-[min(500px,calc(100vw-2rem))] bg-[#141022] text-[#F4F2FB] border border-[#A78BFA]/45 p-6 shadow-2xl backdrop:bg-black/70"
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <span className="font-mono-arch text-[10px] uppercase tracking-[0.18em] text-[#A78BFA]">
              {tour.category} · {tour.location}
            </span>
            <button
              type="button"
              aria-label="Close project overview"
              onClick={() => projectDialogRef.current?.close()}
              className="p-1 text-[#A69EC2] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <h2 id="vt-project-title" className="font-display text-3xl leading-tight">
            {tour.title}
          </h2>
          {tour.isDemo && (
            <div className="p-2.5 border border-[#A78BFA]/40 bg-[#A78BFA]/10 font-mono-arch text-[10px] text-[#E9D5FF]">
              Demonstration Virtual Tour using representative ASK Studio studio visuals.
            </div>
          )}
          <p className="text-sm text-[#D8D3E8] leading-relaxed">{tour.description}</p>
          <div className="pt-2 border-t border-white/10 flex flex-wrap gap-4 font-mono-arch text-[10px] uppercase text-[#A69EC2]">
            <span>{orderedFloors.length} Floor(s)</span>
            <span>{orderedScenes.length} Panorama(s)</span>
            <span>Keyboard: Arrows · +/- · [ / ] · F</span>
          </div>
        </div>
      </dialog>
    </div>
  );
}
