import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Activity,
  AlertTriangle,
  Box,
  Check,
  Cpu,
  FolderArchive,
  HardDrive,
  Play,
  RefreshCw,
  Rocket,
  Sliders,
  XCircle,
} from 'lucide-react';
import { useProjectStore } from '../../data/projectStore';

interface InspectedArchive {
  fileName: string;
  filePath: string;
  originalSize: number;
  isZip: boolean;
  totalEntries?: number;
  askManifest?: { format?: string; version?: string; projectName?: string; models?: any[] } | null;
  importSummary?: {
    totalFiles: number;
    validModels: number;
    images: number;
    videos: number;
    blueprints: number;
    textures: number;
    metadataSkipped: number;
    unsupportedFiles: number;
  } | null;
  models: { path: string; ext: string; name: string }[];
  textures: { path: string; ext: string; name: string }[];
  nestedZips?: string[];
  topExtensions?: [string, number][];
  sampleEntries?: string[];
  largestFiles?: { path: string; ext: string; name: string; size: number }[];
  duplicates?: number;
  unusedCount: number;
  freeDiskBytes: number;
  blenderAvailable: boolean;
}

interface JobStatus {
  id: string;
  projectId: string;
  status: 'queued' | 'extracting' | 'optimizing' | 'ready' | 'failed' | 'cancelled';
  stage: string;
  extractionProgress: number;
  optimizationProgress: number;
  originalSize: number;
  optimizedSize: number;
  compressionPct: number;
  speedMbPerSec: number;
  logs: string[];
  error: string | null;
  manifest?: {
    meshes: number;
    textures: number;
    sourceModelSize: number;
    lods: Record<'high' | 'medium' | 'low' | 'mobile', { file: string; size: number }>;
  };
  system?: {
    cpuCores: number;
    cpuUsagePct: number;
    totalRamBytes: number;
    usedRamBytes: number;
    freeDiskBytes: number;
    blenderPath: string | null;
  };
}

type PresetKey = 'ultra' | 'high' | 'balanced' | 'max_compression';

const PRESETS: Record<PresetKey, { label: string; desc: string; rMed: number; texMax: number }> = {
  ultra: { label: 'Ultra Quality', desc: 'Minimum visual loss · 4K textures', rMed: 0.72, texMax: 4096 },
  high: { label: 'High Quality', desc: 'Recommended for architecture · 2K textures', rMed: 0.55, texMax: 2048 },
  balanced: { label: 'Balanced', desc: 'Smaller size with crisp detail · 1K textures', rMed: 0.42, texMax: 1024 },
  max_compression: { label: 'Maximum Compression', desc: 'Smallest practical size · 512px textures', rMed: 0.3, texMax: 512 },
};

function fmtBytes(b: number): string {
  if (!b) return '0 B';
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function AdminLocal3DProcessor() {
  const { projects, updateProject } = useProjectStore();
  const [targetProjectId, setTargetProjectId] = useState(projects[0]?.id || '');
  const [filePath, setFilePath] = useState('');
  const [archiveInfo, setArchiveInfo] = useState<InspectedArchive | null>(null);
  const [selectedModelEntry, setSelectedModelEntry] = useState('');
  const [preset, setPreset] = useState<PresetKey>('high');
  const [texMax, setTexMax] = useState(2048);
  const [polyReduction, setPolyReduction] = useState(45);

  const [job, setJob] = useState<JobStatus | null>(null);
  const [previewLod, setPreviewLod] = useState<'high' | 'medium' | 'low' | 'mobile'>('high');
  const [error, setError] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [importingAssets, setImportingAssets] = useState(false);
  const [importedAssetsResult, setImportedAssetsResult] = useState<{
    images: string[];
    thumbnails: string[];
    videos: string[];
    blueprints: string[];
  } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishedBanner, setPublishedBanner] = useState<string | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);

  const handlePickNative = async () => {
    setError(null);
    try {
      const res = await fetch('/api/local-3d/pick-zip', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not open native picker');
      if (json.filePath) {
        setFilePath(json.filePath);
        await handleInspect(json.filePath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Native picker failed');
    }
  };

  const handleInspect = async (pathOverride?: string) => {
    const target = (pathOverride ?? filePath).trim();
    if (!target) return;
    setError(null);
    setInspecting(true);
    try {
      const res = await fetch('/api/local-3d/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: target }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Inspection failed');
      setArchiveInfo(json);
      setSelectedModelEntry(json.models?.[0]?.path || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect archive');
      setArchiveInfo(null);
    } finally {
      setInspecting(false);
    }
  };

  const handleImportPackageAssets = async () => {
    if (!archiveInfo) return;
    setImportingAssets(true);
    setError(null);
    try {
      const res = await fetch('/api/local-3d/import-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: archiveInfo.filePath, projectId: targetProjectId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Asset import failed');
      setImportedAssetsResult(json.imported);
      if (json.imported.images.length > 0) {
        updateProject(targetProjectId, (prev: any) => ({
          ...prev,
          heroImage: json.imported.images[0] || prev.heroImage,
          secondaryImage: json.imported.images[1] || prev.secondaryImage,
          interiorImage: json.imported.images[2] || prev.interiorImage,
          gallery: [
            ...(Array.isArray(prev.gallery) ? prev.gallery : []),
            ...json.imported.images.slice(0, 60),
          ],
        }));
      }
      setPublishedBanner(
        `Imported ${json.imported.images.length} images, ${json.imported.videos.length} videos, ${json.imported.blueprints.length} blueprints to ${json.projectId} (${json.version})`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import package assets');
    } finally {
      setImportingAssets(false);
    }
  };

  const handleStartJob = async () => {
    if (!archiveInfo || !selectedModelEntry) return;
    setError(null);
    setPublishedBanner(null);
    try {
      const res = await fetch('/api/local-3d/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: targetProjectId,
          sourcePath: archiveInfo.filePath,
          selectedModelEntry,
          preset,
          texMax,
          rMed: Math.max(0.1, (100 - polyReduction) / 100),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to start job');
      setJob(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start optimization');
    }
  };

  // Poll active job status
  useEffect(() => {
    if (!job || job.status === 'ready' || job.status === 'failed' || job.status === 'cancelled') {
      return;
    }
    const id = setInterval(async () => {
      try {
        const res = await fetch(`/api/local-3d/jobs/${job.id}`);
        if (res.ok) {
          const next = (await res.json()) as JobStatus;
          setJob(next);
        }
      } catch {
        // ignore transient poll error
      }
    }, 600);
    return () => clearInterval(id);
  }, [job]);

  // Local 3D Preview Renderer when job is ready
  useEffect(() => {
    const container = previewRef.current;
    if (!container || !job || job.status !== 'ready') return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 360;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141413);
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(6, 4.5, 6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    const dir = new THREE.DirectionalLight(0xfff5e4, 2.0);
    dir.position.set(8, 12, 8);
    scene.add(dir);
    scene.add(new THREE.GridHelper(16, 16, 0xa78bfa, 0x2e2e2b));

    const loader = new GLTFLoader();
    loader.load(`/api/local-3d/preview/${job.id}/${previewLod}.glb`, (gltf) => {
      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const scale = 4.5 / Math.max(size.x, size.y, size.z, 0.001);
      root.scale.setScalar(scale);
      const sBox = new THREE.Box3().setFromObject(root);
      const center = sBox.getCenter(new THREE.Vector3());
      root.position.set(-center.x, -sBox.min.y, -center.z);
      scene.add(root);
    });

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      controls.dispose();
      renderer.dispose();
    };
  }, [job, previewLod]);

  const handlePublishOptimized = async () => {
    if (!job || job.status !== 'ready') return;
    setPublishing(true);
    setError(null);
    try {
      const res = await fetch('/api/local-3d/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: job.id, projectId: targetProjectId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Publish failed');

      updateProject(targetProjectId, (prev) => ({
        ...prev,
        model3d: {
          ...prev.model3d,
          format: 'GLB',
          standardUrl: json.urls.low || json.urls.medium || json.urls.high,
          highQualityUrl: json.urls.high,
          standardSize: fmtBytes(job.manifest?.lods?.low?.size || job.optimizedSize),
          highQualitySize: fmtBytes(job.manifest?.lods?.high?.size || job.optimizedSize),
          lods: {
            high: json.urls.high,
            medium: json.urls.medium,
            low: json.urls.low,
            mobile: json.urls.mobile,
            manifestUrl: json.urls.manifest,
            version: json.version,
          },
        },
      }));

      setPublishedBanner(
        `Published ${json.version} to ${targetProjectId}. Only optimized LODs uploaded (Original ZIP stayed local).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publishing failed (local output retained)');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6 border border-[#242421]/25 p-6 bg-[#F4F2ED]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242421]/15 pb-4">
        <div>
          <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#A78BFA]">
            Zero-Upload Local Engine · Supports 5GB+ ZIPs
          </div>
          <h3 className="font-display text-3xl">LOCAL 3D MODEL PROCESSOR</h3>
        </div>
        <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">
          Original ZIP never leaves this computer
        </div>
      </div>

      {error && (
        <div className="p-3.5 border border-red-500/40 bg-red-500/10 text-red-700 font-mono-arch text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {publishedBanner && (
        <div className="p-3.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{publishedBanner}</span>
        </div>
      )}

      {/* Step 1: Target Project & Local ZIP Selection */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-4">
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Target ASK Studio Project
          </label>
          <select
            value={targetProjectId}
            onChange={(e) => setTargetProjectId(e.target.value)}
            className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs font-mono-arch"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} — {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-8">
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Local Project ZIP / 3D File Path (Processed Locally on Disk)
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={filePath}
              onChange={(e) => setFilePath(e.target.value)}
              placeholder="D:\Projects\Villa-5GB.zip or .glb/.fbx/.obj"
              className="flex-1 min-w-[200px] border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
            />
            <button
              type="button"
              onClick={handlePickNative}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[10px] uppercase cursor-pointer hover:bg-[#A78BFA] hover:text-[#0D0A16]"
            >
              <FolderArchive className="w-3.5 h-3.5" />
              <span>Browse Local Disk</span>
            </button>
            <button
              type="button"
              disabled={inspecting || !filePath.trim()}
              onClick={() => handleInspect()}
              className="px-3.5 py-2 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer disabled:opacity-40"
            >
              {inspecting ? 'Scanning...' : 'Scan Archive'}
            </button>
          </div>
        </div>
      </div>

      {/* Step 2: Inspected Archive Summary & Model Selector */}
      {archiveInfo && (
        <div className="border border-[#242421]/20 p-4 space-y-4 bg-[#D9D5CD]/25">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-arch text-xs">
            <div>
              <span className="block text-[9px] uppercase text-[#77746E]">Archive</span>
              <span className="font-bold truncate block">{archiveInfo.fileName}</span>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-[#77746E]">Original Size</span>
              <span className="font-bold">{fmtBytes(archiveInfo.originalSize)}</span>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-[#77746E]">Detected Models / Textures</span>
              <span>
                {archiveInfo.models.length} models · {archiveInfo.textures.length} textures
              </span>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-[#77746E]">Local Free Disk / Engine</span>
              <span>
                {fmtBytes(archiveInfo.freeDiskBytes)} ·{' '}
                {archiveInfo.blenderAvailable ? 'Blender + glTF' : 'glTF-Transform'}
              </span>
            </div>
          </div>

          {archiveInfo.importSummary && (
            <div className="p-3 border border-[#242421]/15 bg-[#F4F2ED] text-[11px] font-mono-arch space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold uppercase text-[#1A1A18]">
                  IMPORT SUMMARY {archiveInfo.askManifest?.format === 'ASK_STUDIO_PROJECT' ? `· ASK Package v${archiveInfo.askManifest.version}` : ''}
                </span>
                <span className="text-[#77746E]">
                  Metadata JSON skipped: {archiveInfo.importSummary.metadataSkipped}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[#1A1A18]">
                <span>Valid 3D models: <strong>{archiveInfo.importSummary.validModels}</strong></span>
                <span>Images: <strong>{archiveInfo.importSummary.images}</strong></span>
                <span>Videos / PDFs: <strong>{archiveInfo.importSummary.videos} / {archiveInfo.importSummary.blueprints}</strong></span>
                <span>Textures / Unsupported: <strong>{archiveInfo.importSummary.textures} / {archiveInfo.importSummary.unsupportedFiles}</strong></span>
              </div>
            </div>
          )}

          {archiveInfo.models.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                    Select Main Project Model ({archiveInfo.models.length} detected)
                  </label>
                  <select
                    value={selectedModelEntry}
                    onChange={(e) => setSelectedModelEntry(e.target.value)}
                    className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs font-mono-arch"
                  >
                    {archiveInfo.models.map((m) => (
                      <option key={m.path} value={m.path}>
                        {m.name} ({m.ext.toUpperCase()}) — {m.path}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleStartJob}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase font-bold cursor-pointer hover:opacity-90"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Local Optimization</span>
                  </button>
                </div>
              </div>
              {(() => {
                const selectedExt = (selectedModelEntry.split('.').pop() || '').toLowerCase();
                if (['d5a', 'drs', 'tm', 'ls'].includes(selectedExt)) {
                  return (
                    <div className="p-3 border border-amber-700/40 bg-amber-50 text-amber-900 text-xs font-mono-arch">
                      .{selectedExt.toUpperCase()} is a proprietary render-engine format (D5 Render / Twinmotion / Lumion) and cannot be imported into Blender. Export your model as .GLB, .GLTF, .FBX, or .OBJ from your CAD/3D software.
                    </div>
                  );
                }
                if (['skp', 'rvt', 'rfa', 'rte', 'pln', 'pla', 'gsm', 'max', 'c4d', 'dwg', 'dxf', '3dm', 'ifc', 'nwd', 'nwc', 'nwf'].includes(selectedExt)) {
                  return (
                    <div className="p-3 border border-amber-700/40 bg-amber-50 text-amber-900 text-xs font-mono-arch">
                      .{selectedExt.toUpperCase()} is a proprietary CAD/BIM format. Export it as .GLB, .GLTF, .FBX, or .OBJ before optimizing.
                    </div>
                  );
                }
                return null;
              })()}
            </div>
          ) : (
            <div className="space-y-2 text-xs font-mono-arch text-amber-800 bg-amber-50 border border-amber-700/30 p-3">
              <div className="font-bold">
                No valid 3D models found in this ZIP ({archiveInfo.totalEntries ?? 0} files scanned).
              </div>
              {archiveInfo.importSummary && archiveInfo.importSummary.metadataSkipped > 0 && (
                <div>
                  Project metadata detected ({archiveInfo.importSummary.metadataSkipped} JSON file(s) skipped from 3D model loading).
                </div>
              )}
              {archiveInfo.topExtensions && archiveInfo.topExtensions.length > 0 && (
                <div className="text-[#242421]">
                  Extensions found:{' '}
                  {archiveInfo.topExtensions.map(([ext, cnt]) => `${ext} (${cnt})`).join(', ')}
                </div>
              )}
              {archiveInfo.sampleEntries && archiveInfo.sampleEntries.length > 0 && (
                <div className="text-[#77746E] text-[10px]">
                  Sample entries: {archiveInfo.sampleEntries.slice(0, 5).join(' · ')}
                </div>
              )}
              {archiveInfo.importSummary &&
                (archiveInfo.importSummary.images > 0 ||
                  archiveInfo.importSummary.videos > 0 ||
                  archiveInfo.importSummary.blueprints > 0) && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleImportPackageAssets}
                      disabled={importingAssets}
                      className="px-4 py-2 bg-[#242421] text-[#F4F2ED] text-xs font-mono-arch uppercase font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                    >
                      {importingAssets
                        ? 'Importing Optimized Assets...'
                        : `1. Import ${archiveInfo.importSummary.images} Compressed Images & Assets to ${targetProjectId}`}
                    </button>
                    <button
                      type="button"
                      onClick={handlePickNative}
                      className="px-4 py-2 bg-[#A78BFA] text-[#0D0A16] text-xs font-mono-arch uppercase font-bold cursor-pointer hover:opacity-90"
                    >
                      2. Pick Separate 3D Model (.GLB/.FBX/.OBJ/.BLEND)
                    </button>
                  </div>
                )}
              {importedAssetsResult && importedAssetsResult.images.length > 0 && (
                <div className="pt-2 grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {importedAssetsResult.images.slice(0, 6).map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={`Imported ${idx + 1}`}
                      className="w-full h-16 object-cover border border-[#242421]/20"
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Quality Presets & Custom Settings */}
          <div className="pt-3 border-t border-[#242421]/15 space-y-3">
            <div className="flex items-center gap-2 font-mono-arch text-[10px] uppercase text-[#77746E]">
              <Sliders className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>Optimization Preset &amp; Custom Parameters</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(Object.keys(PRESETS) as PresetKey[]).map((key) => {
                const active = preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setPreset(key);
                      setTexMax(PRESETS[key].texMax);
                      setPolyReduction(Math.round((1 - PRESETS[key].rMed) * 100));
                    }}
                    className={`text-left p-3 border cursor-pointer ${
                      active
                        ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                        : 'border-[#242421]/20 bg-[#F4F2ED]'
                    }`}
                  >
                    <div className="font-display text-lg">{PRESETS[key].label}</div>
                    <div className="font-mono-arch text-[9px] opacity-75 mt-0.5">
                      {PRESETS[key].desc}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Max Texture Resolution: {texMax}px
                </label>
                <select
                  value={texMax}
                  onChange={(e) => setTexMax(Number(e.target.value))}
                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-1.5 text-xs font-mono-arch"
                >
                  <option value={4096}>4096 × 4096 (Ultra)</option>
                  <option value={2048}>2048 × 2048 (High)</option>
                  <option value={1024}>1024 × 1024 (Balanced)</option>
                  <option value={512}>512 × 512 (Max Compression)</option>
                </select>
              </div>
              <div>
                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Medium LOD Polygon Reduction: {polyReduction}%
                </label>
                <input
                  type="range"
                  min={10}
                  max={85}
                  value={polyReduction}
                  onChange={(e) => setPolyReduction(Number(e.target.value))}
                  className="w-full accent-[#A78BFA]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Real-Time Processing Dashboard */}
      {job && (
        <div className="border border-[#242421]/25 p-5 space-y-4 bg-[#141413] text-[#F4F2ED]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono-arch text-[10px] uppercase text-[#A78BFA]">
                Job {job.id} · {job.status.toUpperCase()}
              </div>
              <div className="font-display text-2xl">{job.stage}</div>
            </div>

            <div className="flex items-center gap-2">
              {(job.status === 'extracting' || job.status === 'optimizing') && (
                <button
                  type="button"
                  onClick={() => fetch(`/api/local-3d/jobs/${job.id}/cancel`, { method: 'POST' })}
                  className="flex items-center gap-1 px-3 py-1.5 border border-red-400/50 text-red-300 font-mono-arch text-[10px] uppercase cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              )}
              {job.status === 'failed' && (
                <button
                  type="button"
                  onClick={handleStartJob}
                  className="flex items-center gap-1 px-3 py-1.5 border border-[#A78BFA] text-[#A78BFA] font-mono-arch text-[10px] uppercase cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between font-mono-arch text-[10px] mb-1">
                <span>Extraction Progress</span>
                <span>{job.extractionProgress}%</span>
              </div>
              <div className="h-1.5 bg-[#F4F2ED]/15">
                <div className="h-full bg-[#A78BFA]" style={{ width: `${job.extractionProgress}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-mono-arch text-[10px] mb-1">
                <span>Optimization Progress</span>
                <span>{job.optimizationProgress}%</span>
              </div>
              <div className="h-1.5 bg-[#F4F2ED]/15">
                <div className="h-full bg-[#A78BFA]" style={{ width: `${job.optimizationProgress}%` }} />
              </div>
            </div>
          </div>

          {/* Telemetry */}
          {job.system && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-mono-arch text-[10px] text-[#F4F2ED]/80">
              <div className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>CPU: {job.system.cpuUsagePct}% ({job.system.cpuCores} cores)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>
                  RAM: {fmtBytes(job.system.usedRamBytes)} / {fmtBytes(job.system.totalRamBytes)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>Speed: {job.speedMbPerSec} MB/s</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>
                  {job.status === 'ready'
                    ? `Optimized: ${fmtBytes(job.optimizedSize)} (-${job.compressionPct}%)`
                    : `Source: ${fmtBytes(job.originalSize)}`}
                </span>
              </div>
            </div>
          )}

          {/* Processing Logs */}
          <div className="bg-[#0D0A16] border border-[#F4F2ED]/10 p-3 max-h-32 overflow-y-auto font-mono-arch text-[10px] text-[#A69EC2] space-y-1">
            {job.logs.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>

          {/* Step 5: Local 3D Preview & Approve Publishing */}
          {job.status === 'ready' && job.manifest && (
            <div className="pt-4 border-t border-[#F4F2ED]/15 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(['high', 'medium', 'low', 'mobile'] as const).map((lod) => (
                    <button
                      key={lod}
                      type="button"
                      onClick={() => setPreviewLod(lod)}
                      className={`px-2.5 py-1 font-mono-arch text-[10px] uppercase border cursor-pointer ${
                        previewLod === lod
                          ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                          : 'border-[#F4F2ED]/20'
                      }`}
                    >
                      {lod} ({fmtBytes(job.manifest!.lods[lod]?.size || 0)})
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={publishing}
                  onClick={handlePublishOptimized}
                  className="flex items-center gap-2 px-5 py-2.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase font-bold cursor-pointer hover:bg-[#F4F2ED]"
                >
                  <Rocket className="w-4 h-4" />
                  <span>{publishing ? 'Uploading Optimized LODs...' : 'Approve & Publish to Project'}</span>
                </button>
              </div>

              <div ref={previewRef} className="w-full h-[340px] border border-[#F4F2ED]/15" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
