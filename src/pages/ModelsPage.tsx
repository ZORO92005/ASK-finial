import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Box,
  Compass,
  FileText,
  Grid,
  MapPin,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { SplitWords } from '../components/motion/SplitWords';
import { HairlineRule } from '../components/motion/HairlineRule';
import { CornerTicks } from '../components/motion/CornerTicks';
import { ResolvedImage } from '../components/ResolvedImage';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLenis } from '../hooks/useLenis';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { resolveMediaUrl } from '../lib/mediaStorage';
import {
  exitFullscreenCompat,
  getFullscreenElement,
  onFullscreenChangeCompat,
  requestFullscreenCompat,
} from '../lib/browserCompat';
import { useProjectStore } from '../data/projectStore';
import { useCms } from '../data/cmsStore';
import { AskProject } from '../data/askStudioData';

type EnvMode = 'day' | 'sunset' | 'night';
type CameraPresetId = 'aerial' | 'elevation' | 'courtyard' | 'top' | 'street';

const ENV_CONFIG: Record<
  EnvMode,
  { label: string; bg: number; sunColor: number; sunIntensity: number; ambient: number; sunPos: [number, number, number] }
> = {
  day: { label: 'Daylight', bg: 0x1a1a18, sunColor: 0xfff5e4, sunIntensity: 2.3, ambient: 0.95, sunPos: [8, 14, 10] },
  sunset: { label: 'Golden Hour', bg: 0x1c1518, sunColor: 0xff9b6a, sunIntensity: 2.1, ambient: 0.65, sunPos: [-12, 4, 8] },
  night: { label: 'Twilight', bg: 0x0d0a16, sunColor: 0xa78bfa, sunIntensity: 1.5, ambient: 0.45, sunPos: [4, 10, -8] },
};

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  aerial: { label: 'Aerial Isometric', pos: [7.5, 5.8, 7.5], target: [0, 0.8, 0] },
  elevation: { label: 'Front Elevation', pos: [0, 2.2, 10.2], target: [0, 1.0, 0] },
  courtyard: { label: 'Courtyard Angle', pos: [-5.8, 3.0, 5.8], target: [0, 0.7, 0] },
  top: { label: 'Top Plan View', pos: [0.01, 12.5, 0.01], target: [0, 0, 0] },
  street: { label: 'Street Approach', pos: [6.5, 1.6, 8.2], target: [0, 1.1, 0] },
};

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((mat) => {
        if (!mat) return;
        Object.values(mat).forEach((val) => {
          if (val && typeof val === 'object' && 'isTexture' in val) {
            (val as THREE.Texture).dispose();
          }
        });
        mat.dispose();
      });
    }
  });
}

export function ModelsPage() {
  useDocumentMeta(
    '3D Architectural Models — ASK Architectural Studio',
    'Interactive GLB and GLTF 3D architectural model gallery with lazy loading, camera presets, and lighting studies.',
    '/models'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const { visibleProjects, getProjectByIdOrSlug } = useProjectStore();
  const { activeSnapshot } = useCms();
  const modelDefaults = activeSnapshot.modelDefaults;
  const { transitionTo } = usePageTransition();
  useLenis(!prefersReducedMotion());

  const [selectedId, setSelectedId] = useState<string>(() => {
    const param = searchParams.get('project');
    const found = getProjectByIdOrSlug(param);
    return found?.id || visibleProjects[0]?.id || '';
  });

  const [envMode, setEnvMode] = useState<EnvMode>('day');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>(modelDefaults.defaultCameraPreset || 'aerial');
  const [highQualityRequested, setHighQualityRequested] = useState(Boolean(modelDefaults.autoLoadHighQuality));
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  const selectedProject: AskProject | undefined = useMemo(
    () => visibleProjects.find((p) => p.id === selectedId) || visibleProjects[0],
    [visibleProjects, selectedId]
  );

  useEffect(() => {
    const param = searchParams.get('project');
    if (param) {
      const found = getProjectByIdOrSlug(param);
      if (found && found.id !== selectedId) {
        setSelectedId(found.id);
        setHighQualityRequested(false);
      }
    }
  }, [searchParams, getProjectByIdOrSlug, selectedId]);

  const selectProject = (project: AskProject) => {
    setSelectedId(project.id);
    setHighQualityRequested(false);
    setSearchParams({ project: project.id }, { replace: true });
  };

  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<{
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    sunLight?: THREE.DirectionalLight;
    ambientLight?: THREE.AmbientLight;
    renderer?: THREE.WebGLRenderer;
    grid?: THREE.GridHelper;
    currentGroup?: THREE.Object3D;
    isVisible: boolean;
  }>({ isVisible: true });

  // Initialize Three.js renderer & scene once
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 540;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(ENV_CONFIG.day.bg);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
    camera.position.set(...CAMERA_PRESETS.aerial.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = modelDefaults.enablePan;
    controls.enableZoom = modelDefaults.enableZoom;
    controls.enableRotate = modelDefaults.enableRotate;
    controls.minDistance = 2.5;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onControlStart = () => {
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
    };
    controls.addEventListener('start', onControlStart);

    const ambientLight = new THREE.AmbientLight(0xffffff, ENV_CONFIG.day.ambient);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xf4f2ed, 0x242421, 0.5);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(ENV_CONFIG.day.sunColor, ENV_CONFIG.day.sunIntensity);
    sunLight.position.set(...ENV_CONFIG.day.sunPos);
    scene.add(sunLight);

    const grid = new THREE.GridHelper(24, 24, 0xa78bfa, 0x353531);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    scene.add(grid);

    sceneRefs.current = {
      scene,
      camera,
      controls,
      sunLight,
      ambientLight,
      renderer,
      grid,
      isVisible: true,
    };

    const observer = new IntersectionObserver(
      (entries) => {
        sceneRefs.current.isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!sceneRefs.current.isVisible) return;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObserver.disconnect();
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (sceneRefs.current.currentGroup) {
        disposeObject3D(sceneRefs.current.currentGroup);
      }
      grid.geometry.dispose();
      const gridMat = grid.material;
      if (Array.isArray(gridMat)) gridMat.forEach((m) => m.dispose());
      else gridMat.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Lazy-load ONLY the currently selected project's GLB/GLTF model
  useEffect(() => {
    const { scene } = sceneRefs.current;
    if (!scene || !selectedProject) return;

    let cancelled = false;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const lods = selectedProject.model3d.lods;
    const modelUrlRaw = highQualityRequested
      ? lods?.high || selectedProject.model3d.highQualityUrl || selectedProject.model3d.standardUrl
      : isMobile
      ? lods?.mobile || lods?.low || selectedProject.model3d.standardUrl
      : lods?.medium || lods?.low || selectedProject.model3d.standardUrl;

    setIsLoadingModel(true);
    setLoadingProgress(8);
    setLoadError(null);

    if (sceneRefs.current.currentGroup) {
      scene.remove(sceneRefs.current.currentGroup);
      disposeObject3D(sceneRefs.current.currentGroup);
      sceneRefs.current.currentGroup = undefined;
    }

    const loader = new GLTFLoader();

    resolveMediaUrl(modelUrlRaw)
      .then((resolvedUrl) => {
        if (cancelled) return;
        if (!resolvedUrl) {
          throw new Error('Model URL could not be resolved.');
        }
        loader.load(
          resolvedUrl,
          (gltf) => {
            if (cancelled) {
              disposeObject3D(gltf.scene);
              return;
            }
            const root = gltf.scene;
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const scale = 5.4 / maxDim;
            root.scale.setScalar(scale);

            const scaledBox = new THREE.Box3().setFromObject(root);
            const center = scaledBox.getCenter(new THREE.Vector3());
            root.position.set(-center.x, -scaledBox.min.y, -center.z);

            root.traverse((child) => {
              if (child instanceof THREE.Mesh) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((m) => {
                  if (m && 'wireframe' in m) {
                    (m as THREE.MeshStandardMaterial).wireframe = wireframe;
                  }
                });
              }
            });

            scene.add(root);
            sceneRefs.current.currentGroup = root;
            setLoadingProgress(100);
            setIsLoadingModel(false);
          },
          (xhr) => {
            if (cancelled) return;
            if (xhr.total > 0) {
              const pct = Math.min(98, Math.round((xhr.loaded / xhr.total) * 100));
              setLoadingProgress(pct);
            } else {
              setLoadingProgress((prev) => Math.min(90, prev + 12));
            }
          },
          (err) => {
            if (cancelled) return;
            setLoadError(
              err instanceof Error ? err.message : 'Unable to load 3D model file.'
            );
            setIsLoadingModel(false);
          }
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to resolve model asset.');
        setIsLoadingModel(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedProject?.id,
    selectedProject?.model3d.standardUrl,
    selectedProject?.model3d.highQualityUrl,
    selectedProject?.model3d.lods?.high,
    selectedProject?.model3d.lods?.medium,
    selectedProject?.model3d.lods?.low,
    selectedProject?.model3d.lods?.mobile,
    highQualityRequested,
  ]);

  // Apply lighting & environment
  useEffect(() => {
    const { scene, sunLight, ambientLight } = sceneRefs.current;
    if (!scene || !sunLight || !ambientLight) return;
    const cfg = ENV_CONFIG[envMode];
    scene.background = new THREE.Color(cfg.bg);
    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;
    sunLight.position.set(...cfg.sunPos);
    ambientLight.intensity = cfg.ambient;
  }, [envMode]);

  // Apply wireframe & grid toggles
  useEffect(() => {
    const { currentGroup, grid, renderer } = sceneRefs.current;
    if (grid) grid.visible = showGrid;
    if (renderer) {
      renderer.setPixelRatio(
        highQualityRequested ? Math.min(window.devicePixelRatio, 2.2) : Math.min(window.devicePixelRatio, 1.5)
      );
    }
    if (currentGroup) {
      currentGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m && 'wireframe' in m) {
              (m as THREE.MeshStandardMaterial).wireframe = wireframe;
            }
          });
        }
      });
    }
  }, [wireframe, showGrid, highQualityRequested]);

  // Smoothly animate camera preset transitions
  const applyCameraPreset = useCallback((presetId: CameraPresetId) => {
    setCameraPreset(presetId);
    const { camera, controls } = sceneRefs.current;
    if (!camera || !controls) return;
    const preset = CAMERA_PRESETS[presetId];

    if (prefersReducedMotion()) {
      camera.position.set(...preset.pos);
      controls.target.set(...preset.target);
      controls.update();
      return;
    }

    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);
    gsap.to(camera.position, {
      x: preset.pos[0],
      y: preset.pos[1],
      z: preset.pos[2],
      duration: 0.85,
      ease: 'power3.out',
    });
    gsap.to(controls.target, {
      x: preset.target[0],
      y: preset.target[1],
      z: preset.target[2],
      duration: 0.85,
      ease: 'power3.out',
      onUpdate: () => controls.update(),
    });
  }, []);

  // Cross-browser fullscreen listener (supports Safari webkit prefix)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };
    return onFullscreenChangeCompat(onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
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
      setIsFullscreen((prev) => !prev);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />

      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-32 pb-24">
        <div className="max-w-7xl mx-auto">
          <SectionSubNav
            sectionLabel="Walkthrough"
            items={[
              { label: 'Walkthrough Films & 3D', path: '/walkthrough', matchPrefixes: ['/walkthrough/'] },
              { label: 'Interactive 3D Models', path: '/models' },
            ]}
          />
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8">
            <div>
              <SplitLines
                lines={['Interactive Spatial Gallery · GLB / GLTF']}
                as="div"
                triggerOnScroll={false}
                className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-3"
              />
              <SplitLines
                lines={['Project 3D Models']}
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
                  onClick={() => transitionTo(`/blueprints?project=${selectedProject.id}`)}
                  className="flex items-center gap-2 px-3.5 py-2 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] hover:text-[#A78BFA] transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Blueprints</span>
                </button>
              </div>
            )}
          </div>

          <SplitWords
            text="Orbit, zoom, and pan through ASK Architectural Studio's 3D massing studies. Models are lazy-loaded individually on demand; high-resolution geometry is fetched only when requested."
            triggerOnScroll={false}
            className="text-sm md:text-base text-[#77746E] max-w-3xl mb-10"
          />

          <HairlineRule className="mb-10" />

          {/* Project Selector Strip */}
          <div className="flex gap-3 overflow-x-auto pb-4 mb-8">
            {visibleProjects.map((proj) => {
              const active = proj.id === selectedProject?.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => selectProject(proj)}
                  className={`shrink-0 flex items-center gap-3 px-4 py-2.5 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                      : 'border-[#242421]/20 hover:border-[#242421]'
                  }`}
                >
                  <div className="w-10 h-10 overflow-hidden border border-[#242421]/20 shrink-0">
                    <ResolvedImage
                      src={proj.heroImage}
                      alt={proj.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-left">
                    <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A78BFA]">
                      {proj.id} · {proj.model3d.format}
                    </div>
                    <div className="font-display text-lg leading-tight whitespace-nowrap">
                      {proj.title.split('—')[0].trim()}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Main 3D Viewport + Project Info Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* 3D Canvas Wrapper */}
            <div
              ref={wrapperRef}
              className={`lg:col-span-8 flex flex-col border border-[#242421]/25 bg-[#141413] text-[#F4F2ED] ${
                isFullscreen ? 'fixed inset-0 z-[70]' : 'relative'
              }`}
            >
              {/* Top Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#F4F2ED]/12 bg-[#1B1B19]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => applyCameraPreset(pid)}
                      className={`px-2.5 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                        cameraPreset === pid
                          ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                          : 'border-[#F4F2ED]/20 text-[#F4F2ED]/75 hover:border-[#F4F2ED]/50'
                      }`}
                    >
                      {CAMERA_PRESETS[pid].label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {(Object.keys(ENV_CONFIG) as EnvMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setEnvMode(mode)}
                      className={`px-2.5 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                        envMode === mode
                          ? 'bg-[#F4F2ED] text-[#242421] border-[#F4F2ED]'
                          : 'border-[#F4F2ED]/20 text-[#F4F2ED]/70 hover:border-[#F4F2ED]/50'
                      }`}
                    >
                      {ENV_CONFIG[mode].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* WebGL Canvas */}
              <div
                className={`relative w-full overflow-hidden ${
                  isFullscreen ? 'flex-1' : 'h-[420px] sm:h-[500px] md:h-[560px]'
                }`}
              >
                <CornerTicks tone="light" />
                {webglError ? (
                  <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center">
                    <Box className="w-10 h-10 text-[#A78BFA] mb-3" />
                    <p className="font-display text-2xl mb-2">WebGL Context Unavailable</p>
                    <p className="text-xs font-mono-arch text-[#F4F2ED]/65 max-w-md">
                      Your browser or device blocked WebGL acceleration. Enable hardware acceleration to inspect the 3D model.
                    </p>
                  </div>
                ) : (
                  <div ref={canvasContainerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
                )}

                {/* Loading Indicator Overlay */}
                {isLoadingModel && !webglError && (
                  <div className="absolute inset-0 bg-[#141413]/85 backdrop-blur-sm flex flex-col items-center justify-center z-20 p-6">
                    <div className="font-mono-arch text-[11px] uppercase tracking-[0.18em] text-[#A78BFA] mb-3">
                      {highQualityRequested ? 'Streaming High-Quality Model' : 'Lazy-Loading 3D Geometry'}
                    </div>
                    <div className="w-64 h-1.5 bg-[#F4F2ED]/15 overflow-hidden mb-2">
                      <div
                        className="h-full bg-[#A78BFA] transition-all duration-200"
                        style={{ width: `${loadingProgress}%` }}
                      />
                    </div>
                    <div className="font-mono-arch text-xs text-[#F4F2ED]/75">
                      {loadingProgress}% · {selectedProject?.model3d.format}
                    </div>
                  </div>
                )}

                {loadError && (
                  <div className="absolute inset-0 bg-[#141413]/90 flex flex-col items-center justify-center z-20 p-6 text-center">
                    <p className="font-display text-2xl text-[#F4F2ED] mb-2">Model Load Notice</p>
                    <p className="font-mono-arch text-xs text-[#F4F2ED]/70 max-w-md">{loadError}</p>
                  </div>
                )}

                {/* Bottom-Left Interaction Hint */}
                <div className="absolute bottom-3 left-4 pointer-events-none font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#F4F2ED]/55">
                  Drag: Orbit · Right-Drag: Pan · Scroll: Zoom
                </div>
              </div>

              {/* Bottom Control Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[#F4F2ED]/12 bg-[#1B1B19]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWireframe((w) => !w)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.12em] border cursor-pointer ${
                      wireframe
                        ? 'border-[#A78BFA] text-[#A78BFA]'
                        : 'border-[#F4F2ED]/20 text-[#F4F2ED]/75 hover:border-[#F4F2ED]/50'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>Wireframe</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGrid((g) => !g)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.12em] border cursor-pointer ${
                      showGrid
                        ? 'border-[#A78BFA] text-[#A78BFA]'
                        : 'border-[#F4F2ED]/20 text-[#F4F2ED]/75 hover:border-[#F4F2ED]/50'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" />
                    <span>Grid</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyCameraPreset('aerial')}
                    className="flex items-center gap-1.5 px-3 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.12em] border border-[#F4F2ED]/20 text-[#F4F2ED]/75 hover:border-[#F4F2ED]/50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset View</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHighQualityRequested((v) => !v)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                      highQualityRequested
                        ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                        : 'border-[#A78BFA]/60 text-[#A78BFA] hover:bg-[#A78BFA]/15'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {highQualityRequested
                        ? 'High-Quality Active'
                        : `Load High-Quality${
                            selectedProject?.model3d.highQualitySize
                              ? ` (${selectedProject.model3d.highQualitySize})`
                              : ''
                          }`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="flex items-center gap-1.5 px-3 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.12em] border border-[#F4F2ED]/25 text-[#F4F2ED] hover:border-[#A78BFA] cursor-pointer"
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="w-3.5 h-3.5" />
                        <span>Exit</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Fullscreen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Project Info Sidebar */}
            <aside className="lg:col-span-4 border border-[#242421]/20 p-6 md:p-7 flex flex-col justify-between bg-[#F4F2ED]">
              {selectedProject && (
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-[#242421]/15">
                    <span className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#A78BFA]">
                      {selectedProject.id} · 3D Asset
                    </span>
                    <span className="font-mono-arch text-[10px] uppercase tracking-[0.12em] border border-[#242421]/20 px-2 py-0.5">
                      {selectedProject.status}
                    </span>
                  </div>

                  <h2 className="font-display text-3xl leading-[1.05] mt-5 mb-2">
                    {selectedProject.title}
                  </h2>
                  <div className="font-mono-arch text-[11px] uppercase tracking-[0.12em] text-[#77746E] mb-5">
                    {selectedProject.location}
                  </div>

                  <p className="text-sm text-[#77746E] leading-relaxed mb-5">
                    {selectedProject.summary}
                  </p>

                  {/* Model Telemetry Specs */}
                  <div className="grid grid-cols-2 gap-3 p-4 border border-[#242421]/15 bg-[#D9D5CD]/30 mb-5 font-mono-arch text-[11px]">
                    <div>
                      <span className="block text-[9px] uppercase text-[#77746E]">Format</span>
                      <span>{selectedProject.model3d.format}</span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[#77746E]">Stream Size</span>
                      <span>
                        {highQualityRequested && selectedProject.model3d.highQualitySize
                          ? selectedProject.model3d.highQualitySize
                          : selectedProject.model3d.standardSize}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[#77746E]">Geometry</span>
                      <span>{selectedProject.model3d.polyCount}</span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[#77746E]">Quality Tier</span>
                      <span>{highQualityRequested ? 'High-Res' : 'Optimized'}</span>
                    </div>
                  </div>

                  {selectedProject.model3d.notes && (
                    <p className="text-xs text-[#77746E] leading-relaxed mb-6">
                      {selectedProject.model3d.notes}
                    </p>
                  )}
                </div>
              )}

              {selectedProject && (
                <div className="space-y-2.5 pt-5 border-t border-[#242421]/15">
                  <button
                    type="button"
                    onClick={() => transitionTo(`/locations?project=${selectedProject.id}`)}
                    className="w-full flex items-center justify-between px-4 py-2.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
                  >
                    <span>View Site on Map</span>
                    <MapPin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => transitionTo(`/blueprints?project=${selectedProject.id}`)}
                    className="w-full flex items-center justify-between px-4 py-2.5 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] hover:text-[#A78BFA] transition-colors cursor-pointer"
                  >
                    <span>Open Project Blueprints</span>
                    <FileText className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => transitionTo(`/projects/${selectedProject.slug}`)}
                    className="w-full flex items-center justify-between px-4 py-2.5 border border-[#242421]/15 font-mono-arch text-[11px] uppercase tracking-[0.12em] text-[#77746E] hover:text-[#242421] transition-colors cursor-pointer"
                  >
                    <span>Project Dossier</span>
                    <Compass className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>

      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
