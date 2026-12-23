import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Image as ImageIcon,
  Info,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { VirtualTourViewer } from '../virtual-tour/VirtualTourViewer';
import { FirstPerson3DViewer } from './FirstPerson3DViewer';
import {
  exitFullscreenCompat,
  getFullscreenElement,
  onFullscreenChangeCompat,
  requestFullscreenCompat,
} from '../../lib/browserCompat';
import { sanitizeUrl } from '../../lib/security';
import { VirtualTour } from '../../types/virtualTour';
import { WalkthroughHotspot, WalkthroughProject, WalkthroughScene } from '../../types/walkthrough';

interface WalkthroughViewerProps {
  walkthrough: WalkthroughProject;
  skipIntro?: boolean;
  onClose?: () => void;
  onOpenProjectLink?: (path: string) => void;
}

type ViewerMode = 'film' | 'scene';
type SideTab = 'scenes' | 'floorplan' | 'details';

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function WalkthroughViewer({
  walkthrough,
  skipIntro = false,
  onClose,
  onOpenProjectLink,
}: WalkthroughViewerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const infoDialogRef = useRef<HTMLDialogElement>(null);

  const hasMainVideo = Boolean(walkthrough.mainVideo.desktopUrl || walkthrough.mainVideo.mobileUrl);
  const orderedScenes = useMemo(() => [...walkthrough.scenes].sort((a, b) => a.order - b.order), [walkthrough.scenes]);
  const orderedChapters = useMemo(() => [...walkthrough.chapters].sort((a, b) => a.timestampSec - b.timestampSec), [walkthrough.chapters]);
  const orderedFloors = useMemo(() => [...walkthrough.floors].sort((a, b) => a.order - b.order), [walkthrough.floors]);
  const first3dScene = useMemo(() => orderedScenes.find((s) => s.type === 'model3d' && s.modelUrl), [orderedScenes]);

  const [entered, setEntered] = useState(skipIntro);
  const [mode, setMode] = useState<ViewerMode>(hasMainVideo ? 'film' : 'scene');
  const [activeSceneId, setActiveSceneId] = useState<string>(orderedScenes[0]?.id || '');
  const [sideOpen, setSideOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia('(min-width: 768px)').matches
  );
  const [sideTab, setSideTab] = useState<SideTab>('scenes');
  const [classFilter, setClassFilter] = useState<'all' | 'exterior' | 'interior'>('all');
  const [selectedFloorId, setSelectedFloorId] = useState<string>(orderedFloors[0]?.id || '');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeInfoHotspot, setActiveInfoHotspot] = useState<WalkthroughHotspot | null>(null);

  // Mobile-friendly source selection (uses mobile variant when viewport < 768px)
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const handler = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else mq.addListener(handler);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', handler);
      else mq.removeListener(handler);
    };
  }, []);

  // Video playback state
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(walkthrough.mainVideo.durationSec || 0);
  const [muted, setMuted] = useState(walkthrough.mainVideo.muted !== false);
  const [volume, setVolume] = useState(0.8);
  const [speed, setSpeed] = useState(walkthrough.mainVideo.defaultSpeed || 1);

  const activeScene: WalkthroughScene | null = useMemo(
    () => orderedScenes.find((s) => s.id === activeSceneId) || orderedScenes[0] || null,
    [orderedScenes, activeSceneId]
  );

  const activeChapterIndex = useMemo(() => {
    if (orderedChapters.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < orderedChapters.length; i++) {
      if (currentTime >= orderedChapters[i].timestampSec) idx = i;
    }
    return idx;
  }, [orderedChapters, currentTime]);

  const activeVideoSrc = useMemo(() => {
    const mv = walkthrough.mainVideo;
    const raw = isMobileViewport ? mv.mobileUrl || mv.desktopUrl : mv.desktopUrl || mv.mobileUrl;
    return sanitizeUrl(raw, { allowRelative: true }) || '';
  }, [walkthrough.mainVideo, isMobileViewport]);

  const activePosterSrc = sanitizeUrl(walkthrough.mainVideo.posterUrl || walkthrough.coverImage, { allowRelative: true }) || '';

  const filteredScenes = useMemo(
    () => (classFilter === 'all' ? orderedScenes : orderedScenes.filter((s) => s.classification === classFilter)),
    [orderedScenes, classFilter]
  );

  const activeFloor = orderedFloors.find((f) => f.id === selectedFloorId) || orderedFloors[0] || null;

  useEffect(() => {
    return onFullscreenChangeCompat(() => setIsFullscreen(Boolean(getFullscreenElement())));
  }, []);

  useEffect(() => {
    const dlg = infoDialogRef.current;
    if (!dlg) return;
    if (activeInfoHotspot && !dlg.open) dlg.showModal();
    if (!activeInfoHotspot && dlg.open) dlg.close();
  }, [activeInfoHotspot]);

  const toggleFullscreen = useCallback(async () => {
    if (!rootRef.current) return;
    if (getFullscreenElement()) await exitFullscreenCompat();
    else await requestFullscreenCompat(rootRef.current);
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => setVideoError('Autoplay blocked — tap Play again to start walkthrough.'));
    } else {
      v.pause();
    }
  };

  const seekTo = (sec: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(duration || sec, sec));
    setCurrentTime(v.currentTime);
  };

  const jumpToChapter = (idx: number) => {
    const ch = orderedChapters[idx];
    if (!ch) return;
    setMode('film');
    setTimeout(() => {
      seekTo(ch.timestampSec);
      videoRef.current?.play().catch(() => {});
    }, 30);
  };

  const openScene = (sceneId: string) => {
    const target = orderedScenes.find((s) => s.id === sceneId);
    if (!target) return;
    videoRef.current?.pause();
    setActiveSceneId(target.id);
    if (target.floorId) setSelectedFloorId(target.floorId);
    setMode('scene');
  };

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
      videoRef.current.volume = volume;
    }
  }, [muted, volume]);

  // Build VirtualTour adapter when viewing a panorama scene inside Marzipano
  const panoTourAdapter: VirtualTour | null = useMemo(() => {
    if (!activeScene || activeScene.type !== 'panorama' || !activeScene.panoramaUrl) return null;
    const panoScenes = orderedScenes.filter((s) => s.type === 'panorama' && s.panoramaUrl);
    return {
      id: `${walkthrough.id}-panos`,
      projectId: walkthrough.projectId,
      slug: walkthrough.slug,
      title: walkthrough.title,
      description: walkthrough.description,
      location: walkthrough.location,
      category: walkthrough.category,
      coverImage: activeScene.panoramaUrl,
      thumbnail: activeScene.thumbnail || activeScene.panoramaUrl,
      status: walkthrough.status,
      featured: false,
      isDemo: walkthrough.isDemo,
      startSceneId: activeScene.id,
      floors: orderedFloors.map((f) => ({ ...f, floorPlan: f.floorPlan })),
      scenes: panoScenes.map((s, idx) => ({
        id: s.id,
        floorId: s.floorId,
        title: s.title,
        order: idx,
        projection: 'equirectangular',
        panorama: {
          url: s.panoramaUrl || '',
          thumbUrl: s.thumbnail || s.panoramaUrl || '',
          width: s.panoramaWidth || 2048,
          height: s.panoramaHeight || 1024,
          size: 0,
          processingStatus: 'ready',
        },
        thumbnail: s.thumbnail || s.panoramaUrl || '',
        initialView: { yaw: 0, pitch: 0, fov: 1.25 },
        transition: 'fade',
        hotspots: (s.hotspots || []).map((h) => ({
          id: h.id,
          type: h.type,
          yaw: h.yaw ?? 0,
          pitch: h.pitch ?? 0,
          label: h.label,
          icon: h.icon,
          targetSceneId: h.targetSceneId && panoScenes.some((ps) => ps.id === h.targetSceneId) ? h.targetSceneId : undefined,
          infoTitle: h.infoTitle,
          infoBody: h.infoBody,
          infoImage: h.infoImage,
        })),
      })),
      createdAt: walkthrough.createdAt,
      updatedAt: walkthrough.updatedAt,
    };
  }, [activeScene, orderedScenes, orderedFloors, walkthrough]);

  const safeCover = sanitizeUrl(walkthrough.coverImage || walkthrough.mainVideo.posterUrl, { allowRelative: true });
  const safeInfoImg = activeInfoHotspot?.infoImage ? sanitizeUrl(activeInfoHotspot.infoImage, { allowRelative: true }) : null;

  return (
    <div
      ref={rootRef}
      className="relative w-full h-[100dvh] min-h-[560px] bg-[#07070B] text-[#F4F2FB] overflow-hidden flex flex-col"
    >
      {/* Cinematic Intro Overlay */}
      {!entered && (
        <div className="absolute inset-0 z-40 flex flex-col justify-between p-6 md:p-12 bg-[#07070B]">
          {safeCover && (
            <img src={safeCover} alt={walkthrough.title} className="absolute inset-0 w-full h-full object-cover opacity-55" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#07070B] via-[#07070B]/50 to-[#07070B]/70" />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 font-display text-2xl tracking-[-0.03em]">
              <svg width="22" height="22" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M22 14H14V50H22" stroke="#F4F2FB" strokeWidth="4.5" />
                <path d="M42 14H50V50H42" stroke="#F4F2FB" strokeWidth="4.5" />
                <rect x="27" y="27" width="10" height="10" fill="#A78BFA" />
              </svg>
              <span>ASK Studio</span>
              {walkthrough.isDemo && (
                <span className="px-2.5 py-0.5 border border-[#A78BFA]/70 bg-[#A78BFA]/20 rounded-full font-mono-arch text-[10px] uppercase text-[#E9D5FF]">
                  Demo Showcase
                </span>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-white/25 bg-black/45 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
              >
                <X className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
          </div>

          <div className="relative z-10 max-w-3xl space-y-5 pb-4">
            <div className="font-mono-arch text-[11px] uppercase tracking-[0.2em] text-[#A78BFA]">
              {walkthrough.category} · {walkthrough.location}
              {orderedChapters.length > 0 ? ` · ${orderedChapters.length} Chapters` : ''}
              {orderedScenes.length > 0 ? ` · ${orderedScenes.length} Scenes` : ''}
            </div>
            <h1 className="font-display text-4xl sm:text-6xl md:text-7xl leading-[0.95]">
              {walkthrough.title}
            </h1>
            <p className="text-sm md:text-base text-[#D8D3E8] max-w-xl leading-relaxed">
              {walkthrough.description}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setEntered(true);
                  if (hasMainVideo && walkthrough.mainVideo.autoplay) {
                    setTimeout(() => videoRef.current?.play().catch(() => {}), 80);
                  }
                }}
                className="inline-flex items-center gap-3 px-7 py-4 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase tracking-[0.18em] font-bold hover:bg-[#F4F2FB] transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>Explore Walkthrough</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {first3dScene && (
                <button
                  type="button"
                  onClick={() => {
                    setEntered(true);
                    openScene(first3dScene.id);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-4 border border-white/30 bg-black/45 font-mono-arch text-xs uppercase tracking-[0.16em] hover:border-[#A78BFA] cursor-pointer"
                >
                  <Box className="w-4 h-4 text-[#A78BFA]" />
                  <span>Interactive 3D</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation */}
      <header className="relative z-20 px-3 md:px-5 py-2.5 bg-[#0D0A16]/90 border-b border-white/12 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg width="18" height="18" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
            <path d="M22 14H14V50H22" stroke="#F4F2FB" strokeWidth="5" />
            <path d="M42 14H50V50H42" stroke="#F4F2FB" strokeWidth="5" />
            <rect x="27" y="27" width="10" height="10" fill="#A78BFA" />
          </svg>
          <div className="min-w-0">
            <div className="font-display text-base md:text-lg leading-none truncate">{walkthrough.title}</div>
            <div className="font-mono-arch text-[9px] uppercase tracking-[0.14em] text-[#A69EC2] mt-0.5 truncate">
              {walkthrough.location} · {mode === 'film' ? 'Walkthrough Film' : activeScene?.title || 'Scene Explorer'}
              {walkthrough.isDemo ? ' · Demo' : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasMainVideo && (
            <button
              type="button"
              onClick={() => setMode('film')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-mono-arch text-[10px] uppercase border cursor-pointer ${
                mode === 'film' ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold' : 'border-white/20 hover:border-[#A78BFA]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Film</span>
            </button>
          )}
          {orderedScenes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                videoRef.current?.pause();
                setMode('scene');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-mono-arch text-[10px] uppercase border cursor-pointer ${
                mode === 'scene' ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold' : 'border-white/20 hover:border-[#A78BFA]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Scenes</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSideOpen((v) => !v)}
            aria-label={sideOpen ? 'Collapse side panel' : 'Open side panel'}
            className="p-2 border border-white/20 hover:border-[#A78BFA] cursor-pointer"
          >
            {sideOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="p-2 border border-white/20 hover:border-[#A78BFA] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Exit walkthrough"
              className="p-2 border border-white/20 hover:border-[#A78BFA] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content + Collapsible Side Panel */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        <div className="relative flex-1 min-w-0 bg-[#07070B] overflow-hidden">
          {/* Mode 1: Cinematic Film Player */}
          {mode === 'film' && hasMainVideo && (
            <div className="relative w-full h-full flex flex-col">
              <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center">
                <video
                  ref={videoRef}
                  src={activeVideoSrc}
                  poster={activePosterSrc || undefined}
                  preload="metadata"
                  playsInline
                  muted={muted}
                  loop={walkthrough.mainVideo.loop}
                  onClick={togglePlay}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onWaiting={() => setBuffering(true)}
                  onCanPlay={() => setBuffering(false)}
                  onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onError={() => setVideoError('Video failed to load. Check connection or switch to Scenes.')}
                  className="w-full h-full object-contain cursor-pointer"
                >
                  {walkthrough.mainVideo.captionsUrl && (
                    <track kind="captions" src={walkthrough.mainVideo.captionsUrl} label="Captions" default />
                  )}
                </video>

                {buffering && !videoError && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-black/35 font-mono-arch text-xs uppercase tracking-[0.16em]">
                    Buffering...
                  </div>
                )}

                {videoError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6">
                    <div className="border border-red-400/50 bg-[#141022] p-5 text-center space-y-3 max-w-sm">
                      <p className="text-xs text-red-200">{videoError}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoError(null);
                          videoRef.current?.load();
                        }}
                        className="px-4 py-1.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase font-bold cursor-pointer"
                      >
                        Retry Video
                      </button>
                    </div>
                  </div>
                )}

                {/* Top overlay row: Chapter metadata + Skip Film (flex so they never overlap on mobile) */}
                {(Boolean(activeChapterIndex >= 0 && orderedChapters[activeChapterIndex]) || orderedScenes.length > 0) && (
                  <div className="absolute top-3 inset-x-3 md:top-4 md:inset-x-4 z-10 flex items-start justify-between gap-2 pointer-events-none">
                    {activeChapterIndex >= 0 && orderedChapters[activeChapterIndex] ? (
                      <div className="min-w-0 max-w-sm bg-[#0D0A16]/78 border border-white/15 backdrop-blur-md p-2.5 md:p-3">
                        <div className="font-mono-arch text-[9px] uppercase tracking-[0.16em] text-[#A78BFA] truncate">
                          Chapter {activeChapterIndex + 1}/{orderedChapters.length} · {orderedChapters[activeChapterIndex].classification}
                        </div>
                        <div className="font-display text-base md:text-xl leading-tight truncate">
                          {orderedChapters[activeChapterIndex].title}
                        </div>
                        {orderedChapters[activeChapterIndex].description && (
                          <div className="hidden sm:block text-[11px] text-[#D8D3E8] mt-0.5 line-clamp-2">
                            {orderedChapters[activeChapterIndex].description}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div />
                    )}

                    {orderedScenes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          videoRef.current?.pause();
                          setMode('scene');
                        }}
                        className="pointer-events-auto shrink-0 px-2.5 md:px-3 py-1.5 bg-[#0D0A16]/85 border border-white/25 font-mono-arch text-[9px] md:text-[10px] uppercase whitespace-nowrap hover:border-[#A78BFA] cursor-pointer"
                      >
                        <span className="sm:hidden">Scenes →</span>
                        <span className="hidden sm:inline">Skip Film → Scenes</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Playback Controls & Timeline */}
              <div className="bg-[#0D0A16]/95 border-t border-white/15 px-3 md:px-5 py-2.5 space-y-2 shrink-0">
                <div className="relative flex items-center gap-3">
                  <input
                    type="range"
                    aria-label="Walkthrough timeline"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.1}
                    value={Math.min(currentTime, Math.max(1, duration))}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    className="flex-1 accent-[#A78BFA] cursor-pointer"
                  />
                  <span className="font-mono-arch text-[10px] tabular-nums text-[#A69EC2] shrink-0">
                    {fmtTime(currentTime)} / {fmtTime(duration)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={playing ? 'Pause' : 'Play'}
                      className="p-2 bg-[#A78BFA] text-[#0D0A16] cursor-pointer hover:opacity-90"
                    >
                      {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    {orderedChapters.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => jumpToChapter(Math.max(0, activeChapterIndex - 1))}
                          aria-label="Previous chapter"
                          className="p-2 border border-white/20 cursor-pointer hover:border-[#A78BFA]"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpToChapter(Math.min(orderedChapters.length - 1, activeChapterIndex + 1))}
                          aria-label="Next chapter"
                          className="p-2 border border-white/20 cursor-pointer hover:border-[#A78BFA]"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      aria-label={muted ? 'Unmute' : 'Mute'}
                      className="p-2 border border-white/20 cursor-pointer hover:border-[#A78BFA]"
                    >
                      {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <input
                      type="range"
                      aria-label="Volume"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVolume(v);
                        if (v > 0 && muted) setMuted(false);
                      }}
                      className="hidden sm:block w-16 accent-[#A78BFA]"
                    />
                    <select
                      aria-label="Playback speed"
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="px-2 py-1.5 bg-[#0D0A16] border border-white/20 font-mono-arch text-[10px]"
                    >
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                        <option key={r} value={r}>
                          {r}×
                        </option>
                      ))}
                    </select>
                  </div>

                  {orderedChapters.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                      {orderedChapters.map((ch, idx) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => jumpToChapter(idx)}
                          className={`shrink-0 px-2.5 py-1 border font-mono-arch text-[10px] uppercase cursor-pointer ${
                            idx === activeChapterIndex
                              ? 'bg-[#A78BFA]/25 border-[#A78BFA] text-[#F4F2FB]'
                              : 'border-white/15 text-[#A69EC2] hover:border-[#A78BFA]'
                          }`}
                        >
                          {fmtTime(ch.timestampSec)} {ch.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Mode 2: Multi-Format Scene Explorer */}
          {mode === 'scene' && activeScene && (
            <div className="relative w-full h-full">
              {activeScene.type === 'panorama' && panoTourAdapter ? (
                <VirtualTourViewer
                  tour={panoTourAdapter}
                  initialSceneId={activeScene.id}
                  skipIntro
                  embedded
                  onActiveSceneChange={(id) => setActiveSceneId(id)}
                />
              ) : activeScene.type === 'model3d' && activeScene.modelUrl ? (
                <FirstPerson3DViewer modelUrl={activeScene.modelUrl} title={activeScene.title} />
              ) : activeScene.type === 'video' && (activeScene.videoUrl || activeVideoSrc) ? (
                <div className="relative w-full h-full bg-black flex flex-col items-center justify-center">
                  <video
                    src={sanitizeUrl(activeScene.videoUrl || activeVideoSrc, { allowRelative: true }) || ''}
                    poster={sanitizeUrl(activeScene.posterUrl || activeScene.thumbnail, { allowRelative: true }) || undefined}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                  {activeScene.hotspots.length > 0 && (
                    <div className="absolute bottom-14 left-4 flex flex-wrap gap-2">
                      {activeScene.hotspots.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            if (h.type === 'navigation' && h.targetSceneId) openScene(h.targetSceneId);
                            else setActiveInfoHotspot(h);
                          }}
                          className="px-3 py-1.5 rounded-full bg-[#0D0A16]/85 border border-[#A78BFA] font-mono-arch text-[10px] uppercase cursor-pointer hover:bg-[#A78BFA] hover:text-[#0D0A16]"
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative w-full h-full bg-[#07070B] flex items-center justify-center overflow-hidden">
                  {sanitizeUrl(activeScene.imageUrl || activeScene.thumbnail, { allowRelative: true }) ? (
                    <div className="relative max-w-full max-h-full">
                      <img
                        src={sanitizeUrl(activeScene.imageUrl || activeScene.thumbnail, { allowRelative: true }) || ''}
                        alt={activeScene.title}
                        className="max-w-full max-h-[calc(100dvh-4rem)] object-contain block"
                      />
                      {activeScene.hotspots.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            if (h.type === 'navigation' && h.targetSceneId) openScene(h.targetSceneId);
                            else setActiveInfoHotspot(h);
                          }}
                          style={{ left: `${h.x}%`, top: `${h.y}%` }}
                          className="ask-vt-hotspot absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-full bg-[#0D0A16]/88 text-[#F4F2FB] border border-[#A78BFA] font-mono-arch text-[10px] uppercase whitespace-nowrap cursor-pointer hover:bg-[#A78BFA] hover:text-[#0D0A16]"
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="font-mono-arch text-xs uppercase text-[#A69EC2]">Scene media unavailable.</div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Collapsible Right Side Panel */}
        {sideOpen && (
          <aside className="w-72 md:w-80 bg-[#0D0A16]/96 border-l border-white/15 flex flex-col shrink-0 z-20 max-md:absolute max-md:right-0 max-md:inset-y-0">
            <div className="grid grid-cols-3 border-b border-white/12 font-mono-arch text-[10px] uppercase">
              {(
                [
                  ['scenes', 'Scenes'],
                  ['floorplan', 'Plan'],
                  ['details', 'Info'],
                ] as [SideTab, string][]
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSideTab(tab)}
                  className={`py-2.5 border-b-2 cursor-pointer ${
                    sideTab === tab ? 'border-[#A78BFA] text-[#A78BFA] font-bold' : 'border-transparent text-[#A69EC2]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {sideTab === 'scenes' && (
                <>
                  <div className="flex gap-1.5">
                    {(['all', 'exterior', 'interior'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setClassFilter(f)}
                        className={`flex-1 py-1 font-mono-arch text-[9px] uppercase border cursor-pointer ${
                          classFilter === f ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold' : 'border-white/15 text-[#A69EC2]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {filteredScenes.map((sc) => {
                      const active = mode === 'scene' && sc.id === activeScene?.id;
                      const thumb = sanitizeUrl(sc.thumbnail || sc.imageUrl || sc.panoramaUrl || sc.posterUrl, { allowRelative: true });
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => openScene(sc.id)}
                          className={`w-full text-left border overflow-hidden cursor-pointer transition-colors ${
                            active ? 'border-[#A78BFA] bg-[#A78BFA]/15' : 'border-white/15 hover:border-[#A78BFA]/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 p-2">
                            <div className="w-16 h-12 bg-[#171324] shrink-0 overflow-hidden">
                              {thumb && <img src={thumb} alt={sc.title} loading="lazy" className="w-full h-full object-cover" />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 text-[9px] font-mono-arch uppercase text-[#A78BFA]">
                                {sc.type === 'panorama' ? <Compass className="w-3 h-3" /> : sc.type === 'model3d' ? <Box className="w-3 h-3" /> : sc.type === 'video' ? <Film className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                                <span>{sc.type}</span>
                                <span className="text-[#A69EC2]">· {sc.classification}</span>
                              </div>
                              <div className="text-xs font-semibold truncate">{sc.title}</div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {sideTab === 'floorplan' && (
                <div className="space-y-3">
                  {orderedFloors.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {orderedFloors.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSelectedFloorId(f.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 font-mono-arch text-[9px] uppercase border cursor-pointer ${
                            f.id === activeFloor?.id ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold' : 'border-white/20 text-[#D8D3E8]'
                          }`}
                        >
                          <Layers className="w-3 h-3" />
                          <span>{f.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {activeFloor?.floorPlan?.url ? (
                    <div className="relative bg-[#F4F2ED] border border-white/15 overflow-hidden">
                      <img src={sanitizeUrl(activeFloor.floorPlan.url, { allowRelative: true }) || ''} alt={activeFloor.name} className="w-full h-auto block" />
                      {activeFloor.floorPlan.markers.map((mk) => {
                        const isCur = mode === 'scene' && mk.sceneId === activeScene?.id;
                        return (
                          <button
                            key={mk.id}
                            type="button"
                            onClick={() => openScene(mk.sceneId)}
                            title={mk.label}
                            style={{ left: `${mk.x}%`, top: `${mk.y}%` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                              isCur ? 'bg-[#A78BFA] border-[#0D0A16] scale-125' : 'bg-[#0D0A16]/85 border-[#A78BFA]'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-[#A69EC2]">
                      <MapIcon className="w-4 h-4" />
                      <span>No floor plan uploaded for this level.</span>
                    </div>
                  )}
                </div>
              )}

              {sideTab === 'details' && (
                <div className="space-y-3 text-xs leading-relaxed">
                  {walkthrough.isDemo && (
                    <div className="p-2.5 border border-[#A78BFA]/45 bg-[#A78BFA]/10 font-mono-arch text-[10px] text-[#E9D5FF]">
                      Demo Showcase using representative ASK Studio visuals.
                    </div>
                  )}
                  <div>
                    <div className="font-mono-arch text-[9px] uppercase text-[#A78BFA]">Overview</div>
                    <p className="text-[#D8D3E8] mt-1">{walkthrough.description}</p>
                  </div>
                  {walkthrough.designConcept && (
                    <div>
                      <div className="font-mono-arch text-[9px] uppercase text-[#A78BFA]">Design Concept</div>
                      <p className="text-[#D8D3E8] mt-1">{walkthrough.designConcept}</p>
                    </div>
                  )}
                  <div className="border-t border-white/10 pt-2 space-y-1 font-mono-arch text-[10px] text-[#A69EC2]">
                    <div>Studio: ASK Architectural Studio</div>
                    <div>Location: {walkthrough.location}</div>
                    <div>Category: {walkthrough.category}</div>
                    {walkthrough.verifiedArea && <div>Verified Area: {walkthrough.verifiedArea}</div>}
                    {walkthrough.verifiedFloors && <div>Floors: {walkthrough.verifiedFloors}</div>}
                  </div>
                  {walkthrough.projectId && onOpenProjectLink && (
                    <div className="pt-2 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenProjectLink(`/blueprints?project=${walkthrough.projectId}`)}
                        className="w-full py-2 border border-white/20 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
                      >
                        View Drawings ({walkthrough.projectId})
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProjectLink(`/models?project=${walkthrough.projectId}`)}
                        className="w-full py-2 border border-white/20 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
                      >
                        Open Full 3D Models
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Contextual Info Hotspot Modal (<dialog>) */}
      <dialog
        ref={infoDialogRef}
        aria-labelledby="wt-info-title"
        onClose={() => setActiveInfoHotspot(null)}
        className="m-auto w-[min(460px,calc(100vw-2rem))] bg-[#141022] text-[#F4F2FB] border border-[#A78BFA]/45 p-6 shadow-2xl backdrop:bg-black/70"
      >
        {activeInfoHotspot && (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono-arch text-[10px] uppercase text-[#A78BFA]">
                <Info className="w-3.5 h-3.5" />
                <span>Architectural Note</span>
              </span>
              <button type="button" onClick={() => infoDialogRef.current?.close()} aria-label="Close" className="text-[#A69EC2] hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 id="wt-info-title" className="font-display text-3xl leading-tight">
              {activeInfoHotspot.infoTitle || activeInfoHotspot.label}
            </h2>
            {safeInfoImg && <img src={safeInfoImg} alt={activeInfoHotspot.label} className="w-full h-44 object-cover border border-white/15" />}
            <p className="text-sm text-[#D8D3E8] leading-relaxed">{activeInfoHotspot.infoBody || activeInfoHotspot.description || 'Details pending verification.'}</p>
          </div>
        )}
      </dialog>
    </div>
  );
}
