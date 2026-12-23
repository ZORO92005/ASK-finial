import { useCallback, useEffect, useRef, useState } from 'react';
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
  Trash2,
  XCircle,
} from 'lucide-react';
import { useProjectStore } from '../../data/projectStore';
import { safeParseJson, secureFetch } from '../../lib/security';
import { BlueprintDocument } from '../../data/askStudioData';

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
    sourceModelName?: string;
    createdAt?: string;
    preset?: string;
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
  const [pendingJobs, setPendingJobs] = useState<JobStatus[]>([]);
  const [cleaningUp, setCleaningUp] = useState(false);
  const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<{
    checked: boolean;
    online: boolean;
    blenderAvailable?: boolean;
    cpuCores?: number;
    error?: string;
  }>({ checked: false, online: false });
  const [previewError, setPreviewError] = useState<string | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);

  const loadPendingJobs = useCallback(async () => {
    try {
      const res = await secureFetch('/api/local-3d/jobs');
      if (!res.ok) return;
      const json = await safeParseJson<{ jobs?: JobStatus[] }>(res);
      if (Array.isArray(json?.jobs)) {
        setPendingJobs(json.jobs);
      }
    } catch {
      // backend offline
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    secureFetch('/api/local-3d/telemetry')
      .then(async (res) => {
        if (!res.ok) {
          const j = await safeParseJson<{ error?: string }>(res);
          throw new Error(
            res.status === 401
              ? 'Session expired — sign in again to continue.'
              : res.status === 404
              ? 'Local CMS backend is not running. Start via run.bat or npm run dev.'
              : j?.error || `Backend check failed (${res.status})`
          );
        }
        const j = await safeParseJson<{ blenderAvailable?: boolean; cpuCores?: number }>(res);
        if (!cancelled) {
          setBackendStatus({
            checked: true,
            online: true,
            blenderAvailable: Boolean(j?.blenderAvailable),
            cpuCores: j?.cpuCores,
          });
          void loadPendingJobs();
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setBackendStatus({
            checked: true,
            online: false,
            error: err instanceof Error ? err.message : 'Local 3D backend unavailable.',
          });
        }
      });
    const onRestored = () => {
      setError(null);
      void loadPendingJobs();
    };
    window.addEventListener('ask-auth-restored', onRestored);
    return () => {
      cancelled = true;
      window.removeEventListener('ask-auth-restored', onRestored);
    };
  }, [loadPendingJobs]);

  const handlePickNative = async () => {
    setError(null);
    try {
      const res = await secureFetch('/api/local-3d/pick-zip', { method: 'POST' });
      const json = await safeParseJson<{ filePath?: string; error?: string }>(res);
      if (!res.ok) throw new Error(json?.error || 'Could not open native picker');
      if (json?.filePath) {
        setFilePath(json.filePath);
        await handleInspect(json.filePath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Native picker failed');
    }
  };

  const handleInspect = async (pathOverride?: string) => {
    const raw = (pathOverride ?? filePath).trim();
    const target =
      (raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))
        ? raw.slice(1, -1).trim()
        : raw;
    if (!target) return;
    if (target !== filePath) setFilePath(target);
    setError(null);
    setInspecting(true);
    try {
      const res = await secureFetch('/api/local-3d/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: target }),
      });
      const json = await safeParseJson<InspectedArchive & { error?: string }>(res);
      if (!res.ok || !json) throw new Error(json?.error || 'Inspection failed');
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
      const res = await secureFetch('/api/local-3d/import-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: archiveInfo.filePath, projectId: targetProjectId }),
      });
      const json = await safeParseJson<{
        error?: string;
        projectId?: string;
        version?: string;
        imported?: { images: string[]; thumbnails: string[]; videos: string[]; blueprints: string[] };
      }>(res);
      if (!res.ok || !json?.imported) throw new Error(json?.error || 'Asset import failed');
      setImportedAssetsResult(json.imported);
      const imported = json.imported;
      if (imported.images.length > 0 || imported.blueprints.length > 0) {
        updateProject(targetProjectId, (prev) => {
          const newGalleryEntries = imported.images.slice(0, 60).map((src, idx) => ({
            src,
            alt: `${prev.title} imported visual ${idx + 1}`,
            caption: `Imported package image ${idx + 1}`,
          }));
          const newBlueprintEntries: BlueprintDocument[] = imported.blueprints.slice(0, 40).map((url, idx) => ({
            id: `${prev.id}-IMP-BP-${Date.now().toString(36)}-${idx}`,
            title: decodeURIComponent(url.split('/').pop() || `Imported Sheet ${idx + 1}`).replace(/\.pdf$/i, ''),
            category: 'Floor Plans',
            format: 'PDF',
            url,
            sheetCode: `IMP-${String(idx + 1).padStart(2, '0')}`,
            scale: 'NTS',
            revision: json.version || 'Rev A',
            downloadAllowed: true,
          }));
          return {
            ...prev,
            heroImage: imported.images[0] || prev.heroImage,
            galleryImages: [...prev.galleryImages, ...newGalleryEntries],
            blueprints: [...prev.blueprints, ...newBlueprintEntries],
          };
        });
      }
      setPublishedBanner(
        `Imported ${imported.images.length} images, ${imported.videos.length} videos, ${imported.blueprints.length} blueprints to ${json.projectId} (${json.version})`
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
      const res = await secureFetch('/api/local-3d/jobs', {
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
      const json = await safeParseJson<JobStatus & { error?: string }>(res);
      if (!res.ok || !json) throw new Error(json?.error || 'Failed to start job');
      setJob(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start optimization');
    }
  };

  // Poll active job status (only restart interval when job id or status changes)
  const activeJobId = job?.id;
  const activeJobStatus = job?.status;
  useEffect(() => {
    if (activeJobStatus === 'ready') {
      void loadPendingJobs();
    }
    if (
      !activeJobId ||
      activeJobStatus === 'ready' ||
      activeJobStatus === 'failed' ||
      activeJobStatus === 'cancelled'
    ) {
      return;
    }
    let consecutiveFailures = 0;
    const id = setInterval(async () => {
      try {
        const res = await secureFetch(`/api/local-3d/jobs/${encodeURIComponent(activeJobId)}`);
        if (!res.ok) {
          consecutiveFailures += 1;
          if (res.status === 401 || res.status === 404 || consecutiveFailures >= 5) {
            clearInterval(id);
            const errJson = await safeParseJson<{ error?: string }>(res);
            setError(errJson?.error || `Lost connection to optimization job (${res.status}).`);
          }
          return;
        }
        consecutiveFailures = 0;
        const next = (await safeParseJson<JobStatus>(res));
        if (next) setJob(next);
      } catch {
        consecutiveFailures += 1;
        if (consecutiveFailures >= 5) {
          clearInterval(id);
          setError('Cannot reach local 3D processing server.');
        }
      }
    }, 600);
    return () => clearInterval(id);
  }, [activeJobId, activeJobStatus, loadPendingJobs]);

  // Local 3D Preview Renderer when job is ready
  useEffect(() => {
    const container = previewRef.current;
    if (!container || !activeJobId || activeJobStatus !== 'ready') return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setPreviewError('WebGL is unavailable in this browser/device.');
      return;
    }
    setPreviewError(null);

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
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
    const grid = new THREE.GridHelper(16, 16, 0xa78bfa, 0x2e2e2b);
    scene.add(grid);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      if (nw <= 0 || nh <= 0) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObs?.observe(container);

    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setWithCredentials(true);
    loader.load(
      `/api/local-3d/preview/${encodeURIComponent(activeJobId)}/${previewLod}.glb`,
      (gltf) => {
        if (cancelled) {
          gltf.scene.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.geometry?.dispose();
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((m) => m?.dispose());
            }
          });
          return;
        }
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const scale = 4.5 / Math.max(size.x, size.y, size.z, 0.001);
        root.scale.setScalar(scale);
        const sBox = new THREE.Box3().setFromObject(root);
        const center = sBox.getCenter(new THREE.Vector3());
        root.position.set(-center.x, -sBox.min.y, -center.z);
        scene.add(root);
      },
      undefined,
      () => {
        if (!cancelled) setPreviewError('Preview could not load the optimized GLB file.');
      }
    );

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      resizeObs?.disconnect();
      controls.dispose();
      grid.geometry.dispose();
      const gMat = grid.material;
      if (Array.isArray(gMat)) gMat.forEach((m) => m.dispose());
      else gMat.dispose();
      scene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry?.dispose();
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (!m) return;
            Object.values(m).forEach((val) => {
              if (val && typeof val === 'object' && 'isTexture' in val) {
                (val as THREE.Texture).dispose();
              }
            });
            m.dispose();
          });
        }
      });
      renderer.dispose();
    };
  }, [activeJobId, activeJobStatus, previewLod]);

  const handleDeletePendingJob = async (jobId: string) => {
    setError(null);
    try {
      const res = await secureFetch(`/api/local-3d/jobs/${encodeURIComponent(jobId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const j = await safeParseJson<{ error?: string }>(res);
        throw new Error(j?.error || 'Could not remove job');
      }
      if (job?.id === jobId) setJob(null);
      await loadPendingJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove pending job');
    }
  };

  const handleRunCleanup = async () => {
    setCleaningUp(true);
    setCleanupNotice(null);
    setError(null);
    try {
      const res = await secureFetch('/api/admin/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: false }),
      });
      const j = await safeParseJson<{ error?: string; freedBytes?: number; removedCount?: number }>(res);
      if (!res.ok) throw new Error(j?.error || 'Cleanup failed');
      const count = j?.removedCount || 0;
      const freed = fmtBytes(j?.freedBytes || 0);
      setCleanupNotice(
        count > 0
          ? `Cleaned ${count} duplicate/cache item(s) — freed ${freed}.`
          : 'Clean — no duplicate files or stale caches found.'
      );
      await loadPendingJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cleanup failed');
    } finally {
      setCleaningUp(false);
    }
  };

  const handlePublishOptimized = async (overrideJob?: JobStatus) => {
    const targetJob = overrideJob || job;
    if (!targetJob || targetJob.status !== 'ready') return;
    setPublishing(true);
    setError(null);
    const publishProjId = targetJob.projectId || targetProjectId;
    try {
      const res = await secureFetch('/api/local-3d/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: targetJob.id, projectId: publishProjId }),
      });
      const json = await safeParseJson<{
        error?: string;
        version?: string;
        urls?: Record<string, string>;
      }>(res);
      if (!res.ok || !json?.urls) throw new Error(json?.error || 'Publish failed');

      updateProject(publishProjId, (prev) => ({
        ...prev,
        model3d: {
          ...prev.model3d,
          format: 'GLB',
          standardUrl: json.urls!.low || json.urls!.medium || json.urls!.high,
          highQualityUrl: json.urls!.high,
          standardSize: fmtBytes(targetJob.manifest?.lods?.low?.size || targetJob.optimizedSize),
          highQualitySize: fmtBytes(targetJob.manifest?.lods?.high?.size || targetJob.optimizedSize),
          lods: {
            high: json.urls!.high,
            medium: json.urls!.medium,
            low: json.urls!.low,
            mobile: json.urls!.mobile,
            manifestUrl: json.urls!.manifest,
            version: json.version,
          },
        },
      }));

      if (job?.id === targetJob.id) setJob(null);
      await loadPendingJobs();
      setPublishedBanner(
        `Published ${json.version} (${targetJob.manifest?.sourceModelName || targetJob.id}) to ${publishProjId}. Only optimized LODs uploaded (Original stayed local).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/failed to fetch|networkerror|load failed/i.test(msg)) {
        setError(
          'Could not reach the local backend (port 4175 / Vite proxy on 5173). Make sure run.bat or npm run dev is running, then retry.'
        );
      } else {
        setError(msg || 'Publishing failed (local output retained)');
      }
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

      {backendStatus.checked && !backendStatus.online && (
        <div role="alert" className="p-3.5 border border-amber-500/50 bg-amber-500/10 text-amber-900 font-mono-arch text-xs">
          <strong>Local Processor Offline:</strong> {backendStatus.error}
        </div>
      )}

      {backendStatus.checked && backendStatus.online && (
        <div className="p-2.5 border border-[#242421]/15 bg-[#D9D5CD]/30 font-mono-arch text-[10px] uppercase flex flex-wrap items-center justify-between gap-2">
          <span className="text-emerald-700 font-bold">
            ● Local Backend Ready ({backendStatus.cpuCores || '?'} CPU cores)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#242421]/80">
              Engine: {backendStatus.blenderAvailable ? 'Native .SKP + Blender + glTF-Transform (Full Multi-LOD)' : 'Native .SKP + glTF-Transform (Install Blender for .FBX/.OBJ decimation)'}
            </span>
            <button
              type="button"
              disabled={cleaningUp}
              onClick={handleRunCleanup}
              className="flex items-center gap-1 px-2.5 py-1 border border-[#242421]/30 bg-[#F4F2ED] hover:bg-[#242421] hover:text-[#F4F2ED] cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3 h-3" />
              <span>{cleaningUp ? 'Cleaning...' : 'Clean Duplicates & Cache'}</span>
            </button>
          </div>
        </div>
      )}

      {cleanupNotice && (
        <div className="p-2.5 border border-emerald-700/30 bg-emerald-700/10 text-emerald-700 font-mono-arch text-[11px] flex items-center gap-2">
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{cleanupNotice}</span>
        </div>
      )}

      {pendingJobs.length > 0 && (
        <div className="border border-[#A78BFA]/45 bg-[#A78BFA]/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-arch text-[11px] uppercase tracking-[0.14em] font-bold text-[#242421]">
              Pending Ready Jobs ({pendingJobs.length}) — Saved Across Refresh &amp; Restart
            </span>
            <button
              type="button"
              onClick={() => void loadPendingJobs()}
              className="flex items-center gap-1 text-[10px] font-mono-arch uppercase text-[#242421]/70 hover:text-[#242421] cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh</span>
            </button>
          </div>
          <div className="space-y-2">
            {pendingJobs.map((pj) => {
              const totalLodBytes = pj.manifest?.lods
                ? Object.values(pj.manifest.lods).reduce((s, l) => s + (l.size || 0), 0)
                : pj.optimizedSize;
              return (
                <div
                  key={pj.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-[#F4F2ED] border border-[#242421]/15 p-3 font-mono-arch text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#242421]">
                      {pj.manifest?.sourceModelName || pj.id}{' '}
                      <span className="text-[#77746E] font-normal">→ {pj.projectId}</span>
                    </div>
                    <div className="text-[10px] text-[#77746E]">
                      {pj.status.toUpperCase()} · {pj.manifest?.preset || 'Optimized'} · High {fmtBytes(pj.manifest?.lods?.high?.size || pj.optimizedSize)} · Total 4 LODs {fmtBytes(totalLodBytes)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setJob(pj)}
                      className="px-2.5 py-1.5 border border-[#242421]/30 text-[10px] uppercase cursor-pointer hover:bg-[#242421] hover:text-[#F4F2ED]"
                    >
                      Preview
                    </button>
                    {pj.status === 'ready' && (
                      <button
                        type="button"
                        disabled={publishing}
                        onClick={() => void handlePublishOptimized(pj)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-[#A78BFA] text-[#0D0A16] text-[10px] uppercase font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                      >
                        <Rocket className="w-3 h-3" />
                        <span>{publishing ? 'Publishing...' : 'Publish'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeletePendingJob(pj.id)}
                      className="px-2 py-1.5 border border-red-500/40 text-red-700 text-[10px] uppercase cursor-pointer hover:bg-red-500/10"
                      title="Delete pending job files"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
              placeholder="D:\Projects\Villa-5GB.zip or .skp/.glb/.fbx/.obj"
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
                if (['rvt', 'rfa', 'rte', 'pln', 'pla', 'gsm', 'max', 'c4d', 'dwg', 'dxf', '3dm', 'ifc', 'nwd', 'nwc', 'nwf'].includes(selectedExt)) {
                  return (
                    <div className="p-3 border border-amber-700/40 bg-amber-50 text-amber-900 text-xs font-mono-arch">
                      .{selectedExt.toUpperCase()} is a proprietary CAD/BIM format. Export it as .GLB, .GLTF, .FBX, .OBJ, or .SKP before optimizing.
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
                      2. Pick Separate 3D Model (.GLB/.SKP/.FBX/.OBJ/.BLEND)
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
                  onClick={async () => {
                    const res = await secureFetch(`/api/local-3d/jobs/${job.id}/cancel`, { method: 'POST' }).catch(() => null);
                    if (!res || !res.ok) setError('Failed to cancel optimization job.');
                  }}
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
                  onClick={() => void handlePublishOptimized()}
                  className="flex items-center gap-2 px-5 py-2.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase font-bold cursor-pointer hover:bg-[#F4F2ED]"
                >
                  <Rocket className="w-4 h-4" />
                  <span>{publishing ? 'Uploading Optimized LODs...' : 'Approve & Publish to Project'}</span>
                </button>
              </div>

              {previewError ? (
                <div className="w-full h-[340px] border border-[#F4F2ED]/15 flex items-center justify-center p-6 text-center font-mono-arch text-xs text-amber-300">
                  {previewError}
                </div>
              ) : (
                <div ref={previewRef} className="w-full h-[340px] border border-[#F4F2ED]/15" />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
