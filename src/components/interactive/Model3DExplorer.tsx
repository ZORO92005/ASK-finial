import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CornerTicks } from '../motion/CornerTicks';

type EnvMode = 'day' | 'sunset' | 'night';
type ViewPreset = 'aerial' | 'elevation' | 'courtyard';

const MODELS = [
  { id: 'cantilever', label: 'Cantilever Structure', path: '/assets/models/cantilever-villa-levels.glb' },
  { id: 'courtyard', label: 'Courtyard Pavilion', path: '/assets/models/indore-courtyard-pavilion.glb' },
];

const ENV_CONFIG: Record<
  EnvMode,
  { label: string; bg: number; sunColor: number; sunIntensity: number; ambient: number; sunPos: [number, number, number] }
> = {
  day: { label: 'Day', bg: 0x1a1a18, sunColor: 0xfff5e4, sunIntensity: 2.2, ambient: 0.9, sunPos: [8, 14, 10] },
  sunset: { label: 'Sunset', bg: 0x1c1518, sunColor: 0xff9b6a, sunIntensity: 2.0, ambient: 0.6, sunPos: [-12, 4, 8] },
  night: { label: 'Night', bg: 0x0e0f14, sunColor: 0xa78bfa, sunIntensity: 1.3, ambient: 0.35, sunPos: [4, 10, -8] },
};

const CAMERA_PRESETS: Record<ViewPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  aerial: { pos: [7, 5.5, 7], target: [0, 0.8, 0] },
  elevation: { pos: [0, 2.2, 9.5], target: [0, 1.0, 0] },
  courtyard: { pos: [-5.5, 3.0, 5.5], target: [0, 0.6, 0] },
};

export function Model3DExplorer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [modelIdx, setModelIdx] = useState(0);
  const [envMode, setEnvMode] = useState<EnvMode>('day');
  const [viewPreset, setViewPreset] = useState<ViewPreset>('aerial');
  const [webglError, setWebglError] = useState(false);

  const sceneRefs = useRef<{
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    sunLight?: THREE.DirectionalLight;
    ambientLight?: THREE.AmbientLight;
    renderer?: THREE.WebGLRenderer;
    currentGroup?: THREE.Object3D;
    isVisible: boolean;
  }>({ isVisible: true });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(ENV_CONFIG.day.bg);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS.aerial.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    const ambientLight = new THREE.AmbientLight(0xffffff, ENV_CONFIG.day.ambient);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(ENV_CONFIG.day.sunColor, ENV_CONFIG.day.sunIntensity);
    sunLight.position.set(...ENV_CONFIG.day.sunPos);
    scene.add(sunLight);

    const grid = new THREE.GridHelper(20, 20, 0xa78bfa, 0x2e2e2b);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.22;
    scene.add(grid);

    sceneRefs.current = {
      scene,
      camera,
      controls,
      sunLight,
      ambientLight,
      renderer,
      isVisible: true,
    };

    const observer = new IntersectionObserver(
      (entries) => {
        sceneRefs.current.isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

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
      window.removeEventListener('resize', onResize);
      controls.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, []);

  // Load selected GLB model
  useEffect(() => {
    const { scene, currentGroup } = sceneRefs.current;
    if (!scene) return;

    if (currentGroup) {
      scene.remove(currentGroup);
      currentGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mat) => {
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

    const loader = new GLTFLoader();
    let cancelled = false;

    loader.load(
      MODELS[modelIdx].path,
      (gltf) => {
        if (cancelled || !sceneRefs.current.scene) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 5.2 / maxDim;

        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        sceneRefs.current.scene.add(root);
        sceneRefs.current.currentGroup = root;
      },
      undefined,
      () => {
        if (!cancelled) setWebglError(true);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [modelIdx]);

  // Update environment lighting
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

  // Update camera preset
  useEffect(() => {
    const { camera, controls } = sceneRefs.current;
    if (!camera || !controls) return;
    const preset = CAMERA_PRESETS[viewPreset];
    camera.position.set(...preset.pos);
    controls.target.set(...preset.target);
    controls.update();
  }, [viewPreset]);

  if (webglError) {
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden border border-[#F4F2ED]/15 bg-[#1B1B19]">
        <img
          src="/assets/d5/d5-golden-aerial.webp"
          alt="Architectural 3D model fallback render"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {MODELS.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setModelIdx(idx)}
              className={`px-3.5 py-2 font-mono-arch text-[11px] uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                idx === modelIdx
                  ? 'border-[#A78BFA] bg-[#A78BFA]/15 text-[#F4F2ED]'
                  : 'border-[#F4F2ED]/20 text-[#F4F2ED]/70 hover:border-[#F4F2ED]/50'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {(['day', 'sunset', 'night'] as EnvMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setEnvMode(mode)}
              className={`px-3 py-1.5 font-mono-arch text-[11px] uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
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

      <div className="relative aspect-[16/9] w-full overflow-hidden border border-[#F4F2ED]/18 bg-[#1A1A18]">
        <CornerTicks tone="light" />
        <div ref={containerRef} data-cursor="Drag" className="h-full w-full" />

        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
          <div className="bg-[#141413]/85 border border-[#F4F2ED]/15 px-3.5 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#F4F2ED]/80">
            Drag to rotate · Scroll to zoom
          </div>
          <div className="flex gap-2 pointer-events-auto">
            {(['aerial', 'elevation', 'courtyard'] as ViewPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setViewPreset(preset)}
                className={`px-3 py-1.5 font-mono-arch text-[10px] uppercase tracking-[0.14em] border backdrop-blur-sm cursor-pointer ${
                  viewPreset === preset
                    ? 'border-[#A78BFA] bg-[#141413]/90 text-[#A78BFA]'
                    : 'border-[#F4F2ED]/20 bg-[#141413]/75 text-[#F4F2ED]/80'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
