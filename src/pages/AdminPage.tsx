import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  FilePlus,
  History,
  Layers,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { ResolvedImage } from '../components/ResolvedImage';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { saveMediaFile } from '../lib/mediaStorage';
import { sanitizeUrl } from '../lib/security';
import { useProjectStore } from '../data/projectStore';
import { useCms } from '../data/cmsStore';
import {
  AskProject,
  BLUEPRINT_CATEGORIES,
  BlueprintCategory,
  BlueprintDocument,
  BlueprintFormat,
  ProjectBuildStatus,
  ProjectCategory,
} from '../data/askStudioData';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import { AdminDashboard } from '../components/admin/AdminDashboard';
import { AdminMediaManager } from '../components/admin/AdminMediaManager';
import { AdminPagesEditor } from '../components/admin/AdminPagesEditor';
import { AdminAnimationsPanel } from '../components/admin/AdminAnimationsPanel';
import { AdminDesignPanel } from '../components/admin/AdminDesignPanel';
import { AdminLocal3DProcessor } from '../components/admin/AdminLocal3DProcessor';
import { AdminVirtualTours } from '../components/admin/AdminVirtualTours';
import { AdminWalkthroughs } from '../components/admin/AdminWalkthroughs';
import { AdminSecurityPanel } from '../components/admin/AdminSecurityPanel';

const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Residential',
  'Commercial',
  'Residential Complexes',
  'Bungalows',
];

const BUILD_STATUSES: ProjectBuildStatus[] = [
  'Concept',
  'In Progress',
  'Under Construction',
  'Completed',
];

type MainModule = 'dashboard' | 'pages' | 'media' | 'projects' | 'local3d' | 'tours' | 'walkthroughs' | 'animations' | 'design' | 'security';
type ProjectTab = 'info' | 'location' | 'model' | 'blueprints' | 'photos';

function createBlankProject(count: number): AskProject {
  const num = String(count + 1).padStart(2, '0');
  const id = `ASK-${num}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  return {
    id,
    slug: `new-project-${num}-${Date.now().toString(36)}`,
    index: num,
    title: 'New Architectural Commission',
    category: 'Residential',
    location: 'Bilaspur, Chhattisgarh',
    status: 'Concept',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0797,
      lng: 82.1409,
      address: 'Bilaspur, Chhattisgarh',
      district: 'Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/cantilever-villa-levels.glb',
      format: 'GLB',
      standardSize: '1.2 MB',
      polyCount: '40,000 tris',
    },
    blueprints: [
      {
        id: `${id}-BP-01`,
        title: 'Concept Floor Plan',
        category: 'Floor Plans',
        format: 'PDF',
        url: '/assets/blueprints/ask-floor-plan.pdf',
        sheetCode: 'A-101',
        scale: '1:100',
        revision: 'Rev A',
        downloadAllowed: true,
      },
    ],
    scope: ['Architectural design', 'Residential planning'],
    summary: 'Architectural commission brief pending studio review.',
    visualStatus: 'Studio Draft Visual',
    heroImage: '/assets/projects/gautham-residence.webp',
    galleryImages: [],
    planningNotes: 'Site orientation and spatial zoning notes.',
  };
}

export function AdminPage() {
  useDocumentMeta(
    'Private Studio CMS — ASK Architectural Studio',
    'Private ASK Architectural Studio Content Management System.',
    '/admin'
  );

  const { projects, addProject, updateProject, deleteProject, resetToDefaults, importProjects, syncProjectsToServer } =
    useProjectStore();
  const {
    draft,
    published,
    previewMode,
    setPreviewMode,
    publishChanges,
    revertToRevision,
    uploadMediaAsset,
    serverConnected,
    revisions,
    lastUpdatedAt,
    lastError,
    clearError,
  } = useCms();
  const { transitionTo } = usePageTransition();

  const [mainModule, setMainModule] = useState<MainModule>('dashboard');
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id || '');
  const [activeTab, setActiveTab] = useState<ProjectTab>('info');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);

  // Blueprint form state
  const [bpTitle, setBpTitle] = useState('');
  const [bpCategory, setBpCategory] = useState<BlueprintCategory>('Floor Plans');
  const [bpSheet, setBpSheet] = useState('A-101');
  const [bpScale, setBpScale] = useState('1:100');
  const [bpRev, setBpRev] = useState('Rev A');
  const [bpFormat, setBpFormat] = useState<BlueprintFormat>('PDF');
  const [bpUrl, setBpUrl] = useState('/assets/blueprints/ask-floor-plan.pdf');
  const [bpDownloadAllowed, setBpDownloadAllowed] = useState(true);

  // Gallery photo form state
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');

  const selectedProject = projects.find((p) => p.id === selectedId) || projects[0];
  const hasUnpublishedChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(published),
    [draft, published]
  );

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3200);
  };

  const persistAdminFile = async (file: File, folder: string): Promise<string> => {
    if (serverConnected) {
      const asset = await uploadMediaAsset(file, folder);
      return asset.url;
    }
    return saveMediaFile(file);
  };

  const handlePublish = async () => {
    try {
      await publishChanges('Published updates from Studio CMS');
      if (serverConnected) {
        await syncProjectsToServer();
      }
      setConfirmPublish(false);
      flashNotice('Changes published to live public website');
    } catch (err) {
      setConfirmPublish(false);
      flashNotice(err instanceof Error ? err.message : 'Publish failed');
    }
  };

  const handleCreateProject = () => {
    const next = createBlankProject(projects.length);
    addProject(next);
    setSelectedId(next.id);
    setActiveTab('info');
    flashNotice(`Created ${next.id}`);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) {
      flashNotice('At least one project must remain.');
      return;
    }
    if (!window.confirm(`Delete project ${id}? This removes it from the studio archive.`)) {
      return;
    }
    deleteProject(id);
    const remaining = projects.filter((p) => p.id !== id);
    if (remaining[0]) setSelectedId(remaining[0].id);
    flashNotice(`Deleted ${id}`);
  };

  const handleModelUpload = async (
    file: File | undefined,
    tier: 'standard' | 'highQuality'
  ) => {
    if (!file || !selectedProject) return;
    try {
      const url = await persistAdminFile(file, 'models');
      const ext = file.name.toLowerCase().endsWith('.gltf') ? 'GLTF' : 'GLB';
      const sizeMb = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      updateProject(selectedProject.id, (prev) => ({
        ...prev,
        model3d: {
          ...prev.model3d,
          format: ext,
          ...(tier === 'standard'
            ? { standardUrl: url, standardSize: sizeMb }
            : { highQualityUrl: url, highQualitySize: sizeMb }),
        },
      }));
      flashNotice(`Uploaded ${tier === 'standard' ? 'Standard' : 'High-Quality'} ${ext} model`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Model upload failed');
    }
  };

  const handleBlueprintFileUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await persistAdminFile(file, 'blueprints');
      const lower = file.name.toLowerCase();
      const detectedFormat: BlueprintFormat = lower.endsWith('.pdf')
        ? 'PDF'
        : lower.endsWith('.png')
        ? 'PNG'
        : lower.endsWith('.svg')
        ? 'SVG'
        : 'JPG';
      setBpFormat(detectedFormat);
      setBpUrl(url);
      if (!bpTitle) {
        setBpTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      flashNotice(`Staged ${file.name} (${detectedFormat})`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Blueprint upload failed');
    }
  };

  const handleAddBlueprint = () => {
    if (!selectedProject || !bpTitle.trim() || !bpUrl.trim()) return;
    const safeUrl = sanitizeUrl(bpUrl.trim(), { allowRelative: true, allowIdb: true });
    if (!safeUrl) {
      flashNotice('Invalid blueprint URL scheme.');
      return;
    }
    const newBp: BlueprintDocument = {
      id: `${selectedProject.id}-BP-${Date.now().toString(36).toUpperCase()}`,
      title: bpTitle.trim(),
      category: bpCategory,
      format: bpFormat,
      url: safeUrl,
      sheetCode: bpSheet.trim() || 'A-101',
      scale: bpScale.trim() || '1:100',
      revision: bpRev.trim() || 'Rev A',
      downloadAllowed: bpDownloadAllowed,
    };
    updateProject(selectedProject.id, (prev) => ({
      ...prev,
      blueprints: [...prev.blueprints, newBp],
    }));
    setBpTitle('');
    flashNotice(`Added blueprint ${newBp.sheetCode}`);
  };

  const handleHeroImageUpload = async (file: File | undefined) => {
    if (!file || !selectedProject) return;
    try {
      const url = await persistAdminFile(file, 'projects');
      updateProject(selectedProject.id, (prev) => ({ ...prev, heroImage: url }));
      flashNotice('Updated hero photograph');
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Hero image upload failed');
    }
  };

  const handleGalleryUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await persistAdminFile(file, 'projects');
      setPhotoUrl(url);
      flashNotice(`Staged ${file.name}`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Image upload failed');
    }
  };

  const handleAddGalleryPhoto = () => {
    if (!selectedProject || !photoUrl.trim()) return;
    const safeUrl = sanitizeUrl(photoUrl.trim(), { allowRelative: true, allowIdb: true });
    if (!safeUrl) {
      flashNotice('Invalid image URL scheme.');
      return;
    }
    updateProject(selectedProject.id, (prev) => ({
      ...prev,
      galleryImages: [
        ...prev.galleryImages,
        {
          src: safeUrl,
          alt: photoCaption.trim() || selectedProject.title,
          caption: photoCaption.trim() || 'Studio project photograph',
        },
      ],
    }));
    setPhotoUrl('');
    setPhotoCaption('');
    flashNotice('Added gallery photograph');
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AskProject[];
      if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every((p) => p && typeof p.id === 'string' && typeof p.title === 'string')) {
        throw new Error('Invalid project JSON format.');
      }
      importProjects(parsed);
      flashNotice(`Imported ${parsed.length} project(s)`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'JSON import failed');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(projects, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ask-studio-projects.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminAuthGate>
      {() => (
        <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
          <main className="border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-10 pb-24">
            <div className="max-w-7xl mx-auto">
              {/* Top CMS Header & Publish Workflow */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6">
                <div>
                  <SplitLines
                    lines={['Private Content Management System']}
                    as="div"
                    triggerOnScroll={false}
                    className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#77746E] mb-2"
                  />
                  <SplitLines
                    lines={['ASK Studio CMS']}
                    as="h1"
                    triggerOnScroll={false}
                    className="font-display text-5xl sm:text-6xl leading-[0.95]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviewMode(!previewMode)}
                    className={`flex items-center gap-2 px-3.5 py-2.5 border font-mono-arch text-[11px] uppercase tracking-[0.12em] cursor-pointer ${
                      previewMode
                        ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                        : 'border-[#242421]/25 hover:border-[#A78BFA]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{previewMode ? 'Draft Preview: ON' : 'Preview Draft'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => transitionTo('/')}
                    className="px-3.5 py-2.5 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] cursor-pointer"
                  >
                    Open Public Site
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmPublish(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{hasUnpublishedChanges ? 'Publish Changes *' : 'Published'}</span>
                  </button>
                </div>
              </div>

              {confirmPublish && (
                <div className="mb-6 p-4 bg-[#242421] text-[#F4F2ED] flex flex-wrap items-center justify-between gap-3 font-mono-arch text-xs">
                  <span>
                    Confirm publishing all draft page, media, animation, and design changes to the live website?
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handlePublish}
                      className="px-4 py-1.5 bg-[#A78BFA] text-[#0D0A16] uppercase font-bold cursor-pointer"
                    >
                      Confirm Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPublish(false)}
                      className="px-3 py-1.5 border border-[#F4F2ED]/30 uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {lastError && (
                <div role="alert" className="mb-6 px-4 py-2.5 border border-red-500/40 bg-red-500/10 text-red-700 font-mono-arch text-xs flex items-center justify-between gap-2">
                  <span>{lastError}</span>
                  <button type="button" onClick={clearError} className="underline uppercase cursor-pointer">
                    Dismiss
                  </button>
                </div>
              )}

              {savedNotice && (
                <div className="mb-6 px-4 py-2.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase tracking-[0.12em] flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {/* Primary CMS Module Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['dashboard', 'Dashboard'],
                      ['pages', 'Pages & Media Slots'],
                      ['media', 'Media Library'],
                      ['projects', 'Projects, Maps, 3D & Blueprints'],
                      ['local3d', 'Local 3D Processor (5GB+ ZIP)'],
                      ['tours', 'Virtual Tours (360°)'],
                      ['walkthroughs', 'Walkthroughs (Film + 3D)'],
                      ['animations', 'Animations'],
                      ['design', 'Design & Revisions'],
                      ['security', 'Security & Audit'],
                    ] as [MainModule, string][]
                  ).map(([mod, label]) => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => setMainModule(mod)}
                      className={`px-4 py-2.5 font-mono-arch text-[11px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                        mainModule === mod
                          ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                          : 'border-[#242421]/20 hover:border-[#242421]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {lastUpdatedAt && (
                  <span className="font-mono-arch text-[10px] uppercase text-[#77746E]">
                    Last saved: {new Date(lastUpdatedAt).toLocaleString()}
                  </span>
                )}
              </div>

              <HairlineRule className="mb-8" />

              {mainModule === 'dashboard' && (
                <AdminDashboard onNavigateTab={(t) => setMainModule(t as MainModule)} />
              )}

              {mainModule === 'pages' && <AdminPagesEditor />}

              {mainModule === 'media' && <AdminMediaManager />}

              {mainModule === 'local3d' && <AdminLocal3DProcessor />}

              {mainModule === 'tours' && <AdminVirtualTours />}

              {mainModule === 'walkthroughs' && <AdminWalkthroughs />}

              {mainModule === 'animations' && <AdminAnimationsPanel />}

              {mainModule === 'security' && <AdminSecurityPanel />}

              {mainModule === 'design' && (
                <div className="space-y-10">
                  <AdminDesignPanel />

                  {/* Revision History */}
                  <div className="border border-[#242421]/20 p-6 space-y-4">
                    <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
                      <History className="w-4 h-4" />
                      <span>Revision History ({revisions.length})</span>
                    </div>
                    {revisions.length === 0 ? (
                      <p className="text-xs text-[#77746E]">
                        No published revisions yet. Click &ldquo;Publish Changes&rdquo; to create a restore point.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {revisions.map((rev) => (
                          <div
                            key={rev.id}
                            className="flex flex-wrap items-center justify-between gap-3 border border-[#242421]/15 p-3 text-xs"
                          >
                            <div>
                              <div className="font-mono-arch text-[10px] uppercase text-[#A78BFA]">
                                {new Date(rev.timestamp).toLocaleString()} · {rev.actor}
                              </div>
                              <div>{rev.summary}</div>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await revertToRevision(rev.id);
                                flashNotice('Reverted to selected revision');
                              }}
                              className="px-3 py-1.5 border border-[#242421]/25 font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
                            >
                              Revert
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {mainModule === 'projects' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCreateProject}
                      className="flex items-center gap-2 px-4 py-2.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Project</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="flex items-center gap-2 px-3.5 py-2.5 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export JSON</span>
                    </button>
                    <label className="flex items-center gap-2 px-3.5 py-2.5 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import JSON</span>
                      <input
                        type="file"
                        accept="application/json,.json"
                        className="hidden"
                        onChange={(e) => void handleImportJson(e.target.files?.[0])}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Reset all projects back to default studio seed data?')) {
                          resetToDefaults();
                          flashNotice('Restored default studio projects');
                        }
                      }}
                      className="flex items-center gap-2 px-3.5 py-2.5 border border-[#242421]/25 font-mono-arch text-[11px] uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Defaults</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <aside className="lg:col-span-4 space-y-2.5">
                      <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-3">
                        All Projects ({projects.length})
                      </div>
                      {projects.map((proj) => {
                        const active = proj.id === selectedProject?.id;
                        return (
                          <div
                            key={proj.id}
                            className={`border p-3.5 transition-colors ${
                              active
                                ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                                : 'border-[#242421]/20 hover:border-[#242421]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedId(proj.id)}
                              className="w-full text-left cursor-pointer"
                            >
                              <div className="flex items-center justify-between font-mono-arch text-[10px] uppercase tracking-[0.12em] mb-1">
                                <span className="text-[#A78BFA]">{proj.id}</span>
                                <span className="flex items-center gap-1.5">
                                  {proj.visibility === 'visible' ? (
                                    <Eye className="w-3 h-3 text-[#A78BFA]" />
                                  ) : (
                                    <EyeOff className="w-3 h-3 opacity-60" />
                                  )}
                                  <span>{proj.publicationStatus}</span>
                                </span>
                              </div>
                              <div className="font-display text-xl leading-snug">{proj.title}</div>
                              <div
                                className={`font-mono-arch text-[10px] mt-1 ${
                                  active ? 'text-[#F4F2ED]/65' : 'text-[#77746E]'
                                }`}
                              >
                                {proj.location} · {proj.status}
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </aside>

                    {selectedProject && (
                      <section className="lg:col-span-8 border border-[#242421]/20 p-6 md:p-8 bg-[#F4F2ED]">
                        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#242421]/15 mb-6">
                          <div>
                            <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#A78BFA]">
                              Editing {selectedProject.id}
                            </div>
                            <h2 className="font-display text-3xl">{selectedProject.title}</h2>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => transitionTo(`/locations?project=${selectedProject.id}`)}
                              className="px-2.5 py-1.5 border border-[#242421]/20 font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
                            >
                              View Map
                            </button>
                            <button
                              type="button"
                              onClick={() => transitionTo(`/models?project=${selectedProject.id}`)}
                              className="px-2.5 py-1.5 border border-[#242421]/20 font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
                            >
                              View 3D
                            </button>
                            <button
                              type="button"
                              onClick={() => transitionTo(`/blueprints?project=${selectedProject.id}`)}
                              className="px-2.5 py-1.5 border border-[#242421]/20 font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
                            >
                              View Blueprints
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(selectedProject.id)}
                              className="flex items-center gap-1 px-2.5 py-1.5 border border-red-500/40 text-red-600 font-mono-arch text-[10px] uppercase hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 mb-6">
                          {(
                            [
                              ['info', 'Info & Visibility'],
                              ['location', 'Location & GPS'],
                              ['model', '3D Model (GLB/GLTF)'],
                              ['blueprints', `Blueprints (${selectedProject.blueprints.length})`],
                              ['photos', 'Photographs'],
                            ] as [ProjectTab, string][]
                          ).map(([tabId, label]) => (
                            <button
                              key={tabId}
                              type="button"
                              onClick={() => setActiveTab(tabId)}
                              className={`px-3.5 py-2 font-mono-arch text-[11px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                                activeTab === tabId
                                  ? 'bg-[#242421] text-[#F4F2ED] border-[#242421]'
                                  : 'border-[#242421]/20 hover:border-[#242421]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {activeTab === 'info' && (
                          <div className="space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                                  Project Title
                                </label>
                                <input
                                  type="text"
                                  value={selectedProject.title}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      title: e.target.value,
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                                />
                              </div>
                              <div>
                                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                                  Category
                                </label>
                                <select
                                  value={selectedProject.category}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      category: e.target.value as ProjectCategory,
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-sm"
                                >
                                  {PROJECT_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                              <div>
                                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                                  Build Status
                                </label>
                                <select
                                  value={selectedProject.status}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      status: e.target.value as ProjectBuildStatus,
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-sm"
                                >
                                  {BUILD_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                                  Visibility
                                </label>
                                <select
                                  value={selectedProject.visibility}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      visibility: e.target.value as 'visible' | 'hidden',
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-sm"
                                >
                                  <option value="visible">Visible on Site</option>
                                  <option value="hidden">Hidden</option>
                                </select>
                              </div>
                              <div>
                                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                                  Publication Status
                                </label>
                                <select
                                  value={selectedProject.publicationStatus}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      publicationStatus: e.target.value as 'Published' | 'Draft',
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-sm"
                                >
                                  <option value="Published">Published</option>
                                  <option value="Draft">Draft</option>
                                </select>
                              </div>
                            </div>

                            <div>
                              <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                                Summary
                              </label>
                              <textarea
                                rows={3}
                                value={selectedProject.summary}
                                onChange={(e) =>
                                  updateProject(selectedProject.id, (p) => ({
                                    ...p,
                                    summary: e.target.value,
                                  }))
                                }
                                className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                              />
                            </div>

                            <div>
                              <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                                Planning Notes
                              </label>
                              <textarea
                                rows={3}
                                value={selectedProject.planningNotes}
                                onChange={(e) =>
                                  updateProject(selectedProject.id, (p) => ({
                                    ...p,
                                    planningNotes: e.target.value,
                                  }))
                                }
                                className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                              />
                            </div>
                          </div>
                        )}

                        {activeTab === 'location' && (
                          <div className="space-y-4">
                            <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA] mb-2">
                              <MapPin className="w-4 h-4" />
                              <span>Geographic Coordinates &amp; Address</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <input
                                type="text"
                                value={selectedProject.location}
                                onChange={(e) =>
                                  updateProject(selectedProject.id, (p) => ({
                                    ...p,
                                    location: e.target.value,
                                  }))
                                }
                                placeholder="Location"
                                className="border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                              />
                              <input
                                type="text"
                                value={selectedProject.coordinates.district}
                                onChange={(e) =>
                                  updateProject(selectedProject.id, (p) => ({
                                    ...p,
                                    coordinates: { ...p.coordinates, district: e.target.value },
                                  }))
                                }
                                placeholder="Marker Label"
                                className="border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                              />
                            </div>
                            <input
                              type="text"
                              value={selectedProject.coordinates.address}
                              onChange={(e) =>
                                updateProject(selectedProject.id, (p) => ({
                                  ...p,
                                  coordinates: { ...p.coordinates, address: e.target.value },
                                }))
                              }
                              placeholder="Full Site Address"
                              className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                            />
                            <div className="grid grid-cols-2 gap-4">
                              <input
                                type="number"
                                step="0.0001"
                                min={-90}
                                max={90}
                                value={selectedProject.coordinates.lat}
                                onChange={(e) => {
                                  const raw = parseFloat(e.target.value);
                                  if (Number.isNaN(raw)) return;
                                  const clamped = Math.max(-90, Math.min(90, raw));
                                  updateProject(selectedProject.id, (p) => ({
                                    ...p,
                                    coordinates: { ...p.coordinates, lat: clamped },
                                  }));
                                }}
                                className="border border-[#242421]/25 bg-transparent px-3 py-2 text-sm font-mono-arch"
                              />
                              <input
                                type="number"
                                step="0.0001"
                                min={-180}
                                max={180}
                                value={selectedProject.coordinates.lng}
                                onChange={(e) => {
                                  const raw = parseFloat(e.target.value);
                                  if (Number.isNaN(raw)) return;
                                  const clamped = Math.max(-180, Math.min(180, raw));
                                  updateProject(selectedProject.id, (p) => ({
                                    ...p,
                                    coordinates: { ...p.coordinates, lng: clamped },
                                  }));
                                }}
                                className="border border-[#242421]/25 bg-transparent px-3 py-2 text-sm font-mono-arch"
                              />
                            </div>
                          </div>
                        )}

                        {activeTab === 'model' && (
                          <div className="space-y-5">
                            <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
                              <Layers className="w-4 h-4" />
                              <span>GLB / GLTF 3D Model Configuration</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="border border-[#242421]/20 p-4">
                                <div className="font-mono-arch text-[11px] uppercase mb-2">
                                  Standard Model
                                </div>
                                <input
                                  type="text"
                                  value={selectedProject.model3d.standardUrl}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      model3d: { ...p.model3d, standardUrl: e.target.value },
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch mb-3"
                                />
                                <label className="inline-flex items-center gap-2 px-3 py-2 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload .GLB / .GLTF</span>
                                  <input
                                    type="file"
                                    accept=".glb,.gltf"
                                    className="hidden"
                                    onChange={(e) => handleModelUpload(e.target.files?.[0], 'standard')}
                                  />
                                </label>
                              </div>
                              <div className="border border-[#242421]/20 p-4">
                                <div className="font-mono-arch text-[11px] uppercase mb-2">
                                  High-Quality Model
                                </div>
                                <input
                                  type="text"
                                  value={selectedProject.model3d.highQualityUrl || ''}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      model3d: { ...p.model3d, highQualityUrl: e.target.value },
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch mb-3"
                                />
                                <label className="inline-flex items-center gap-2 px-3 py-2 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload High-Res</span>
                                  <input
                                    type="file"
                                    accept=".glb,.gltf"
                                    className="hidden"
                                    onChange={(e) => handleModelUpload(e.target.files?.[0], 'highQuality')}
                                  />
                                </label>
                              </div>
                            </div>
                          </div>
                        )}

                        {activeTab === 'blueprints' && (
                          <div className="space-y-6">
                            <div className="border border-[#242421]/20 p-4 space-y-4">
                              <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
                                <FilePlus className="w-4 h-4" />
                                <span>Upload &amp; Categorize Blueprint</span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <input
                                  type="text"
                                  value={bpTitle}
                                  onChange={(e) => setBpTitle(e.target.value)}
                                  placeholder="Drawing Title"
                                  className="border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                                />
                                <select
                                  value={bpCategory}
                                  onChange={(e) => setBpCategory(e.target.value as BlueprintCategory)}
                                  className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-sm"
                                >
                                  {BLUEPRINT_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <input
                                  type="text"
                                  value={bpSheet}
                                  onChange={(e) => setBpSheet(e.target.value)}
                                  className="border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                                />
                                <input
                                  type="text"
                                  value={bpScale}
                                  onChange={(e) => setBpScale(e.target.value)}
                                  className="border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                                />
                                <input
                                  type="text"
                                  value={bpRev}
                                  onChange={(e) => setBpRev(e.target.value)}
                                  className="border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                                />
                                <select
                                  value={bpFormat}
                                  onChange={(e) => setBpFormat(e.target.value as BlueprintFormat)}
                                  className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs font-mono-arch"
                                >
                                  <option value="PDF">PDF</option>
                                  <option value="PNG">PNG</option>
                                  <option value="JPG">JPG</option>
                                  <option value="SVG">SVG</option>
                                </select>
                              </div>
                              <div className="flex flex-wrap items-center gap-3">
                                <input
                                  type="text"
                                  value={bpUrl}
                                  onChange={(e) => setBpUrl(e.target.value)}
                                  className="flex-1 min-w-[200px] border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                                />
                                <label className="inline-flex items-center gap-2 px-3 py-2 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload PDF/PNG/JPG</span>
                                  <input
                                    type="file"
                                    accept=".pdf,.png,.jpg,.jpeg,.svg"
                                    className="hidden"
                                    onChange={(e) => handleBlueprintFileUpload(e.target.files?.[0])}
                                  />
                                </label>
                              </div>
                              <div className="flex items-center justify-between">
                                <label className="flex items-center gap-2 font-mono-arch text-xs cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={bpDownloadAllowed}
                                    onChange={(e) => setBpDownloadAllowed(e.target.checked)}
                                  />
                                  <span>Allow Controlled Download</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={handleAddBlueprint}
                                  className="flex items-center gap-2 px-4 py-2 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[11px] uppercase cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>Add Blueprint</span>
                                </button>
                              </div>
                            </div>

                            <div className="space-y-2.5">
                              {selectedProject.blueprints.map((bp) => (
                                <div
                                  key={bp.id}
                                  className="flex flex-wrap items-center justify-between gap-3 border border-[#242421]/20 p-3.5"
                                >
                                  <div>
                                    <div className="font-mono-arch text-[10px] uppercase text-[#A78BFA]">
                                      {bp.sheetCode} · {bp.category} · {bp.format}
                                    </div>
                                    <div className="font-display text-xl">{bp.title}</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateProject(selectedProject.id, (p) => ({
                                        ...p,
                                        blueprints: p.blueprints.filter((item) => item.id !== bp.id),
                                      }))
                                    }
                                    className="p-1.5 border border-red-500/40 text-red-600 cursor-pointer"
                                    aria-label="Delete blueprint"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {activeTab === 'photos' && (
                          <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                              <div className="sm:col-span-5 aspect-[16/10] overflow-hidden border border-[#242421]/20">
                                <ResolvedImage
                                  src={selectedProject.heroImage}
                                  alt={selectedProject.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="sm:col-span-7 space-y-3">
                                <input
                                  type="text"
                                  value={selectedProject.heroImage}
                                  onChange={(e) =>
                                    updateProject(selectedProject.id, (p) => ({
                                      ...p,
                                      heroImage: e.target.value,
                                    }))
                                  }
                                  className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                                />
                                <label className="inline-flex items-center gap-2 px-3 py-2 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload Hero Image</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => handleHeroImageUpload(e.target.files?.[0])}
                                  />
                                </label>
                              </div>
                            </div>

                            <div className="border-t border-[#242421]/15 pt-5">
                              <div className="flex flex-wrap gap-2.5 mb-4">
                                <input
                                  type="text"
                                  value={photoUrl}
                                  onChange={(e) => setPhotoUrl(e.target.value)}
                                  placeholder="Image URL or upload"
                                  className="flex-1 min-w-[180px] border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                                />
                                <input
                                  type="text"
                                  value={photoCaption}
                                  onChange={(e) => setPhotoCaption(e.target.value)}
                                  placeholder="Caption"
                                  className="w-48 border border-[#242421]/25 bg-transparent px-3 py-2 text-xs"
                                />
                                <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => handleGalleryUpload(e.target.files?.[0])}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={handleAddGalleryPhoto}
                                  className="px-3.5 py-2 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[10px] uppercase cursor-pointer"
                                >
                                  Add Photo
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {selectedProject.galleryImages.map((img, i) => (
                                  <div key={`${img.src}-${i}`} className="border border-[#242421]/20 p-3">
                                    <div className="aspect-[16/10] overflow-hidden mb-2">
                                      <ResolvedImage
                                        src={img.src}
                                        alt={img.alt}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs text-[#77746E] truncate">{img.caption}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateProject(selectedProject.id, (p) => ({
                                            ...p,
                                            galleryImages: p.galleryImages.filter((_, idx) => idx !== i),
                                          }))
                                        }
                                        className="text-red-600 p-1 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      )}
    </AdminAuthGate>
  );
}
