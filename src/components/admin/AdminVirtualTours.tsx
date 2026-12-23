import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { VirtualTourViewer } from '../virtual-tour/VirtualTourViewer';
import { useProjectStore } from '../../data/projectStore';
import { inspectAndOptimizePanorama, uploadTourMediaFile } from '../../lib/panoramaProcessor';
import { safeParseJson, secureFetch } from '../../lib/security';
import {
  HotspotIcon,
  HotspotType,
  TourFloor,
  TourHotspot,
  TourScene,
  VirtualTour,
} from '../../types/virtualTour';

type EditorTab = 'details' | 'rooms' | 'hotspots' | 'floorplans';

function fmtBytes(b: number): string {
  if (!b) return '0 B';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function AdminVirtualTours() {
  const { projects } = useProjectStore();
  const [tours, setTours] = useState<VirtualTour[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [editorTab, setEditorTab] = useState<EditorTab>('details');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  // Hotspot editor state
  const [hotspotSceneId, setHotspotSceneId] = useState<string>('');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [pendingCoords, setPendingCoords] = useState<{ yaw: number; pitch: number } | null>(null);
  const [hsType, setHsType] = useState<HotspotType>('navigation');
  const [hsLabel, setHsLabel] = useState('');
  const [hsIcon, setHsIcon] = useState<HotspotIcon>('arrow');
  const [hsTargetSceneId, setHsTargetSceneId] = useState('');
  const [hsInfoTitle, setHsInfoTitle] = useState('');
  const [hsInfoBody, setHsInfoBody] = useState('');
  const [hsInfoImage, setHsInfoImage] = useState('');

  // Floor plan editor state
  const [planFloorId, setPlanFloorId] = useState<string>('');
  const [newMarkerSceneId, setNewMarkerSceneId] = useState<string>('');
  const [draggingMarkerId, setDraggingMarkerId] = useState<string | null>(null);
  const planImgBoxRef = useRef<HTMLDivElement>(null);

  const selectedTour = useMemo(
    () => tours.find((t) => t.id === selectedId) || null,
    [tours, selectedId]
  );

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const loadTours = useCallback(async () => {
    setLoading(true);
    try {
      const res = await secureFetch('/api/virtual-tours');
      if (!res.ok) throw new Error(`Failed to load virtual tours (${res.status})`);
      const json = await safeParseJson<{ tours?: VirtualTour[] }>(res);
      const list = Array.isArray(json?.tours) ? json.tours : [];
      setTours(list);
      setSelectedId((prev) => (list.some((t) => t.id === prev) ? prev : list[0]?.id || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load virtual tours.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTours();
    const onRestored = () => void loadTours();
    window.addEventListener('ask-auth-restored', onRestored);
    return () => window.removeEventListener('ask-auth-restored', onRestored);
  }, [loadTours]);

  useEffect(() => {
    if (!selectedTour) return;
    if (!selectedTour.scenes.some((s) => s.id === hotspotSceneId)) {
      setHotspotSceneId(selectedTour.startSceneId || selectedTour.scenes[0]?.id || '');
    }
    if (!selectedTour.floors.some((f) => f.id === planFloorId)) {
      setPlanFloorId(selectedTour.floors[0]?.id || '');
    }
    if (!selectedTour.scenes.some((s) => s.id === newMarkerSceneId)) {
      setNewMarkerSceneId(selectedTour.scenes[0]?.id || '');
    }
  }, [selectedTour, hotspotSceneId, planFloorId, newMarkerSceneId]);

  useEffect(() => {
    const dlg = deleteDialogRef.current;
    if (!dlg) return;
    if (confirmDeleteId && !dlg.open) dlg.showModal();
    if (!confirmDeleteId && dlg.open) dlg.close();
  }, [confirmDeleteId]);

  const mutateSelected = (updater: (tour: VirtualTour) => VirtualTour) => {
    setTours((prev) => prev.map((t) => (t.id === selectedId ? updater(t) : t)));
  };

  const handleCreateTour = async () => {
    setError(null);
    const suffix = Date.now().toString(36);
    const floorId = makeId('floor');
    const payload = {
      title: 'New Architectural 360° Tour',
      slug: `virtual-tour-${suffix}`,
      description: 'Project virtual tour draft. Add floors, 2:1 equirectangular panoramas, and room hotspots.',
      location: 'Bilaspur, Chhattisgarh',
      category: 'Residential',
      projectId: projects[0]?.id || '',
      status: 'draft',
      featured: false,
      floors: [{ id: floorId, name: 'Ground Floor', order: 0, floorPlan: null }],
      scenes: [],
    };
    try {
      const res = await secureFetch('/api/virtual-tours', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await safeParseJson<{ tour?: VirtualTour; error?: string }>(res);
      if (!res.ok || !json?.tour) throw new Error(json?.error || 'Could not create tour');
      setTours((prev) => [json.tour!, ...prev]);
      setSelectedId(json.tour.id);
      setEditorTab('details');
      flash('Created new draft virtual tour');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create tour');
    }
  };

  const handleSaveTour = async () => {
    if (!selectedTour) return;
    setSaving(true);
    setError(null);
    try {
      const res = await secureFetch(`/api/virtual-tours/${encodeURIComponent(selectedTour.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectedTour),
      });
      const json = await safeParseJson<{ tour?: VirtualTour; error?: string }>(res);
      if (!res.ok || !json?.tour) throw new Error(json?.error || 'Save failed');
      setTours((prev) => prev.map((t) => (t.id === json.tour!.id ? json.tour! : t)));
      flash('Saved virtual tour changes');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save virtual tour');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!selectedTour) return;
    // Save latest local edits first so server completeness check validates current state
    setSaving(true);
    setError(null);
    const publishNext = selectedTour.status !== 'published';
    try {
      const saveRes = await secureFetch(`/api/virtual-tours/${encodeURIComponent(selectedTour.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...selectedTour, status: 'draft' }),
      });
      if (!saveRes.ok) {
        const sj = await safeParseJson<{ error?: string }>(saveRes);
        throw new Error(sj?.error || 'Could not save tour before publishing');
      }
      const res = await secureFetch(`/api/virtual-tours/${encodeURIComponent(selectedTour.id)}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish: publishNext }),
      });
      const json = await safeParseJson<{ tour?: VirtualTour; error?: string }>(res);
      if (!res.ok || !json?.tour) throw new Error(json?.error || 'Publish status update failed');
      setTours((prev) => prev.map((t) => (t.id === json.tour!.id ? json.tour! : t)));
      flash(publishNext ? 'Virtual tour published live' : 'Virtual tour unpublished to draft');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish action failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateTour = async (tourId: string) => {
    setError(null);
    try {
      const res = await secureFetch(`/api/virtual-tours/${encodeURIComponent(tourId)}/duplicate`, {
        method: 'POST',
      });
      const json = await safeParseJson<{ tour?: VirtualTour; error?: string }>(res);
      if (!res.ok || !json?.tour) throw new Error(json?.error || 'Duplicate failed');
      setTours((prev) => [json.tour!, ...prev]);
      setSelectedId(json.tour.id);
      flash('Duplicated tour as draft');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Duplicate failed');
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    setError(null);
    try {
      const res = await secureFetch(`/api/virtual-tours/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const j = await safeParseJson<{ error?: string }>(res);
        throw new Error(j?.error || 'Delete failed');
      }
      setTours((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (selectedId === id) setSelectedId(next[0]?.id || '');
        return next;
      });
      flash('Deleted virtual tour and its media');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  // Floor CRUD
  const handleAddFloor = () => {
    if (!selectedTour) return;
    const idx = selectedTour.floors.length;
    const name = idx === 0 ? 'Ground Floor' : idx === 1 ? 'First Floor' : idx === 2 ? 'Second Floor' : `Floor ${idx + 1}`;
    const newFloor: TourFloor = { id: makeId('floor'), name, order: idx, floorPlan: null };
    mutateSelected((t) => ({ ...t, floors: [...t.floors, newFloor] }));
    setPlanFloorId(newFloor.id);
  };

  const handleMoveFloor = (floorId: string, delta: number) => {
    mutateSelected((t) => {
      const list = [...t.floors].sort((a, b) => a.order - b.order);
      const idx = list.findIndex((f) => f.id === floorId);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= list.length) return t;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...t, floors: list.map((f, i) => ({ ...f, order: i })) };
    });
  };

  // Scene CRUD
  const handleAddScene = () => {
    if (!selectedTour) return;
    const floorId = selectedTour.floors[0]?.id || makeId('floor');
    const newScene: TourScene = {
      id: makeId('scene'),
      floorId,
      title: `Room ${selectedTour.scenes.length + 1}`,
      order: selectedTour.scenes.length,
      projection: 'equirectangular',
      panorama: { url: '', width: 0, height: 0, size: 0, processingStatus: 'pending' },
      thumbnail: '',
      initialView: { yaw: 0, pitch: 0, fov: 1.25 },
      transition: 'fade',
      hotspots: [],
    };
    mutateSelected((t) => ({
      ...t,
      floors: t.floors.length ? t.floors : [{ id: floorId, name: 'Ground Floor', order: 0, floorPlan: null }],
      scenes: [...t.scenes, newScene],
      startSceneId: t.startSceneId || newScene.id,
    }));
  };

  const handleMoveScene = (sceneId: string, delta: number) => {
    mutateSelected((t) => {
      const list = [...t.scenes].sort((a, b) => a.order - b.order);
      const idx = list.findIndex((s) => s.id === sceneId);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= list.length) return t;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...t, scenes: list.map((s, i) => ({ ...s, order: i })) };
    });
  };

  // Upload handlers
  const handlePanoramaUpload = async (scene: TourScene, file?: File) => {
    if (!file || !selectedTour) return;
    setError(null);
    setUploading(`panorama:${scene.id}`);
    try {
      const { validation, optimizedFile, thumbFile } = await inspectAndOptimizePanorama(file, scene.projection);
      if (validation.error) {
        throw new Error(validation.error);
      }
      const mainRes = await uploadTourMediaFile(selectedTour.id, optimizedFile, {
        assetKind: 'panorama',
        projection: scene.projection,
        sceneId: scene.id,
      });
      let thumbUrl = scene.thumbnail || mainRes.url;
      if (thumbFile) {
        try {
          const thumbRes = await uploadTourMediaFile(selectedTour.id, thumbFile, {
            assetKind: 'thumbnail',
            sceneId: scene.id,
          });
          thumbUrl = thumbRes.url;
        } catch {
          thumbUrl = mainRes.url;
        }
      }
      mutateSelected((t) => ({
        ...t,
        coverImage: t.coverImage || mainRes.url,
        thumbnail: t.thumbnail || thumbUrl,
        scenes: t.scenes.map((s) =>
          s.id === scene.id
            ? {
                ...s,
                thumbnail: thumbUrl,
                panorama: {
                  ...s.panorama,
                  url: mainRes.url,
                  thumbUrl,
                  width: mainRes.width,
                  height: mainRes.height,
                  size: mainRes.size,
                  processingStatus: 'ready',
                  validationNote: mainRes.validationNote || validation.warning || undefined,
                },
              }
            : s
        ),
      }));
      flash(
        `Uploaded panorama (${mainRes.width}×${mainRes.height}, ${fmtBytes(mainRes.size)}${
          optimizedFile !== file ? ` — optimized from ${fmtBytes(file.size)}` : ''
        })`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Panorama upload failed');
    } finally {
      setUploading(null);
    }
  };

  const handleTourImageUpload = async (kind: 'cover' | 'thumbnail', file?: File) => {
    if (!file || !selectedTour) return;
    setUploading(kind);
    setError(null);
    try {
      const res = await uploadTourMediaFile(selectedTour.id, file, { assetKind: kind });
      mutateSelected((t) => ({
        ...t,
        ...(kind === 'cover' ? { coverImage: res.url } : { thumbnail: res.url }),
      }));
      flash(`Updated ${kind} image`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(null);
    }
  };

  const handleFloorPlanUpload = async (floorId: string, file?: File) => {
    if (!file || !selectedTour) return;
    setUploading(`floorplan:${floorId}`);
    setError(null);
    try {
      const res = await uploadTourMediaFile(selectedTour.id, file, {
        assetKind: 'floorplan',
        floorId,
      });
      mutateSelected((t) => ({
        ...t,
        floors: t.floors.map((f) =>
          f.id === floorId
            ? {
                ...f,
                floorPlan: {
                  url: res.url,
                  width: res.width || 1000,
                  height: res.height || 700,
                  markers: f.floorPlan?.markers || [],
                },
              }
            : f
        ),
      }));
      flash(`Uploaded floor plan (${res.width}×${res.height})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Floor plan upload failed');
    } finally {
      setUploading(null);
    }
  };

  const handleHotspotInfoImageUpload = async (file?: File) => {
    if (!file || !selectedTour) return;
    setUploading('hotspot-image');
    try {
      const res = await uploadTourMediaFile(selectedTour.id, file, { assetKind: 'hotspot-image' });
      setHsInfoImage(res.url);
      flash('Uploaded hotspot reference image');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(null);
    }
  };

  // Hotspot actions
  const activeHotspotScene = selectedTour?.scenes.find((s) => s.id === hotspotSceneId) || null;
  const loadHotspotIntoForm = (hs: TourHotspot | null) => {
    if (!hs) {
      setSelectedHotspotId(null);
      return;
    }
    setSelectedHotspotId(hs.id);
    setPendingCoords({ yaw: hs.yaw, pitch: hs.pitch });
    setHsType(hs.type);
    setHsLabel(hs.label);
    setHsIcon(hs.icon);
    setHsTargetSceneId(hs.targetSceneId || '');
    setHsInfoTitle(hs.infoTitle || '');
    setHsInfoBody(hs.infoBody || '');
    setHsInfoImage(hs.infoImage || '');
  };

  const handleSaveHotspot = () => {
    if (!selectedTour || !activeHotspotScene || !pendingCoords) return;
    if (hsType === 'navigation' && !hsTargetSceneId) {
      setError('Select a destination room for navigation hotspots.');
      return;
    }
    const targetRoom = selectedTour.scenes.find((s) => s.id === hsTargetSceneId);
    const nextHs: TourHotspot = {
      id: selectedHotspotId || makeId('hs'),
      type: hsType,
      yaw: pendingCoords.yaw,
      pitch: pendingCoords.pitch,
      label: hsLabel.trim() || (hsType === 'navigation' ? targetRoom?.title || 'Next Room' : 'Details'),
      icon: hsIcon,
      targetSceneId: hsType === 'navigation' ? hsTargetSceneId : undefined,
      infoTitle: hsType === 'info' ? hsInfoTitle.trim() || hsLabel.trim() || 'Architectural Note' : undefined,
      infoBody: hsType === 'info' ? hsInfoBody.trim() : undefined,
      infoImage: hsType === 'info' && hsInfoImage.trim() ? hsInfoImage.trim() : undefined,
    };
    mutateSelected((t) => ({
      ...t,
      scenes: t.scenes.map((s) => {
        if (s.id !== activeHotspotScene.id) return s;
        const exists = s.hotspots.some((h) => h.id === nextHs.id);
        return {
          ...s,
          hotspots: exists
            ? s.hotspots.map((h) => (h.id === nextHs.id ? nextHs : h))
            : [...s.hotspots, nextHs],
        };
      }),
    }));
    setSelectedHotspotId(null);
    setPendingCoords(null);
    setHsLabel('');
    setHsInfoTitle('');
    setHsInfoBody('');
    setHsInfoImage('');
    flash('Hotspot added — click Save Changes to persist');
  };

  const handleDeleteHotspot = (hsId: string) => {
    if (!activeHotspotScene) return;
    mutateSelected((t) => ({
      ...t,
      scenes: t.scenes.map((s) =>
        s.id === activeHotspotScene.id
          ? { ...s, hotspots: s.hotspots.filter((h) => h.id !== hsId) }
          : s
      ),
    }));
    if (selectedHotspotId === hsId) {
      setSelectedHotspotId(null);
      setPendingCoords(null);
    }
  };

  // Floor plan drag markers
  const activePlanFloor = selectedTour?.floors.find((f) => f.id === planFloorId) || null;
  const updateMarkerPos = (clientX: number, clientY: number, markerId: string) => {
    const box = planImgBoxRef.current;
    if (!box || !activePlanFloor) return;
    const rect = box.getBoundingClientRect();
    const x = Math.max(2, Math.min(98, Number((((clientX - rect.left) / Math.max(1, rect.width)) * 100).toFixed(1))));
    const y = Math.max(2, Math.min(98, Number((((clientY - rect.top) / Math.max(1, rect.height)) * 100).toFixed(1))));
    mutateSelected((t) => ({
      ...t,
      floors: t.floors.map((f) =>
        f.id === activePlanFloor.id && f.floorPlan
          ? {
              ...f,
              floorPlan: {
                ...f.floorPlan,
                markers: f.floorPlan.markers.map((m) => (m.id === markerId ? { ...m, x, y } : m)),
              },
            }
          : f
      ),
    }));
  };

  const handleAddFloorPlanMarker = () => {
    if (!selectedTour || !activePlanFloor?.floorPlan || !newMarkerSceneId) return;
    const sc = selectedTour.scenes.find((s) => s.id === newMarkerSceneId);
    if (!sc) return;
    mutateSelected((t) => ({
      ...t,
      floors: t.floors.map((f) =>
        f.id === activePlanFloor.id && f.floorPlan
          ? {
              ...f,
              floorPlan: {
                ...f.floorPlan,
                markers: [
                  ...f.floorPlan.markers,
                  { id: makeId('mk'), sceneId: sc.id, label: sc.title, x: 50, y: 50 },
                ],
              },
            }
          : f
      ),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono-arch text-[10px] uppercase tracking-[0.18em] text-[#A78BFA] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>Marzipano 360° Virtual Tour Builder</span>
          </div>
          <h2 className="font-display text-3xl">Virtual Tours</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCreateTour()}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[11px] uppercase cursor-pointer hover:bg-[#A78BFA] hover:text-[#0D0A16]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Tour</span>
          </button>
          {selectedTour && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveTour()}
                className="flex items-center gap-1.5 px-4 py-2.5 border border-[#242421]/30 font-mono-arch text-[11px] uppercase cursor-pointer hover:border-[#A78BFA] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleTogglePublish()}
                className={`flex items-center gap-1.5 px-4 py-2.5 font-mono-arch text-[11px] uppercase font-bold cursor-pointer disabled:opacity-50 ${
                  selectedTour.status === 'published'
                    ? 'border border-amber-700/50 text-amber-800 hover:bg-amber-50'
                    : 'bg-[#A78BFA] text-[#0D0A16] hover:opacity-90'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{selectedTour.status === 'published' ? 'Unpublish' : 'Publish Tour'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 border border-red-500/40 bg-red-500/10 text-red-700 font-mono-arch text-xs">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 font-mono-arch text-xs uppercase text-[#77746E]">Loading virtual tours...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Tours Sidebar */}
          <aside className="lg:col-span-3 space-y-2.5">
            {tours.length === 0 ? (
              <div className="p-4 border border-[#242421]/20 text-xs text-[#77746E]">
                No tours yet. Click &ldquo;New Tour&rdquo; to begin.
              </div>
            ) : (
              tours.map((t) => {
                const active = t.id === selectedId;
                return (
                  <div
                    key={t.id}
                    className={`border p-3 space-y-2 ${
                      active ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]' : 'border-[#242421]/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between font-mono-arch text-[9px] uppercase mb-1">
                        <span className={t.status === 'published' ? 'text-emerald-400' : 'text-amber-400'}>
                          {t.status}
                        </span>
                        <span>{t.scenes.length} rooms</span>
                      </div>
                      <div className="font-semibold text-sm leading-snug">{t.title}</div>
                      <div className="font-mono-arch text-[9px] opacity-70 truncate">/{t.slug}</div>
                    </button>
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-current/15">
                      <a
                        href={`/virtual-tour/${t.slug}?preview=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-mono-arch uppercase border border-current/25 hover:border-[#A78BFA]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Preview</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleDuplicateTour(t.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-mono-arch uppercase border border-current/25 hover:border-[#A78BFA] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(t.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-mono-arch uppercase border border-red-400/50 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </aside>

          {/* Main Editor Area */}
          <div className="lg:col-span-9 space-y-5">
            {!selectedTour ? (
              <div className="p-8 border border-[#242421]/20 text-sm text-[#77746E]">
                Select or create a virtual tour to start editing.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2 border-b border-[#242421]/15 pb-3">
                  {(
                    [
                      ['details', '1. Details & SEO'],
                      ['rooms', '2. Floors & Rooms'],
                      ['hotspots', '3. Visual Hotspot Editor'],
                      ['floorplans', '4. Floor-Plan Editor'],
                    ] as [EditorTab, string][]
                  ).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setEditorTab(tab)}
                      className={`px-3.5 py-2 font-mono-arch text-[11px] uppercase border cursor-pointer ${
                        editorTab === tab
                          ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                          : 'border-[#242421]/25 hover:border-[#242421]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Tab 1: Details & SEO */}
                {editorTab === 'details' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        Project / Tour Title
                      </label>
                      <input
                        type="text"
                        value={selectedTour.title}
                        onChange={(e) => mutateSelected((t) => ({ ...t, title: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        URL Slug (/virtual-tour/slug)
                      </label>
                      <input
                        type="text"
                        value={selectedTour.slug}
                        onChange={(e) => mutateSelected((t) => ({ ...t, slug: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm font-mono-arch"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        Linked Portfolio Project
                      </label>
                      <select
                        value={selectedTour.projectId || ''}
                        onChange={(e) => mutateSelected((t) => ({ ...t, projectId: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-sm"
                      >
                        <option value="">Standalone Tour</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.id} — {p.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        Location
                      </label>
                      <input
                        type="text"
                        value={selectedTour.location}
                        onChange={(e) => mutateSelected((t) => ({ ...t, location: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        Category
                      </label>
                      <input
                        type="text"
                        value={selectedTour.category}
                        onChange={(e) => mutateSelected((t) => ({ ...t, category: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-4 pt-5">
                      <label className="flex items-center gap-2 text-xs font-mono-arch uppercase cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedTour.featured}
                          onChange={(e) => mutateSelected((t) => ({ ...t, featured: e.target.checked }))}
                        />
                        <span>Featured</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-mono-arch uppercase cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedTour.isDemo)}
                          onChange={(e) => mutateSelected((t) => ({ ...t, isDemo: e.target.checked }))}
                        />
                        <span>Label as Demo Tour</span>
                      </label>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        value={selectedTour.description}
                        onChange={(e) => mutateSelected((t) => ({ ...t, description: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        Cover Image
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={selectedTour.coverImage}
                          onChange={(e) => mutateSelected((t) => ({ ...t, coverImage: e.target.value }))}
                          className="flex-1 border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                        />
                        <label className="px-3 py-2 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                          <span>{uploading === 'cover' ? '...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => void handleTourImageUpload('cover', e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        Tour Thumbnail
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={selectedTour.thumbnail}
                          onChange={(e) => mutateSelected((t) => ({ ...t, thumbnail: e.target.value }))}
                          className="flex-1 border border-[#242421]/25 bg-transparent px-3 py-2 text-xs font-mono-arch"
                        />
                        <label className="px-3 py-2 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                          <span>{uploading === 'thumbnail' ? '...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => void handleTourImageUpload('thumbnail', e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        SEO Title
                      </label>
                      <input
                        type="text"
                        value={selectedTour.seoTitle || ''}
                        onChange={(e) => mutateSelected((t) => ({ ...t, seoTitle: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                        SEO Description
                      </label>
                      <input
                        type="text"
                        value={selectedTour.seoDescription || ''}
                        onChange={(e) => mutateSelected((t) => ({ ...t, seoDescription: e.target.value }))}
                        className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                {/* Tab 2: Floors & Rooms */}
                {editorTab === 'rooms' && (
                  <div className="space-y-6">
                    <div className="border border-[#242421]/20 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-arch text-xs uppercase font-bold">Floors ({selectedTour.floors.length})</span>
                        <button
                          type="button"
                          onClick={handleAddFloor}
                          className="px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer"
                        >
                          + Add Floor
                        </button>
                      </div>
                      <div className="space-y-2">
                        {selectedTour.floors.map((f) => (
                          <div key={f.id} className="flex flex-wrap items-center gap-2 border border-[#242421]/15 p-2">
                            <input
                              type="text"
                              value={f.name}
                              onChange={(e) =>
                                mutateSelected((t) => ({
                                  ...t,
                                  floors: t.floors.map((fl) => (fl.id === f.id ? { ...fl, name: e.target.value } : fl)),
                                }))
                              }
                              className="flex-1 min-w-[160px] border border-[#242421]/20 px-2.5 py-1 text-sm bg-transparent"
                            />
                            <button type="button" onClick={() => handleMoveFloor(f.id, -1)} className="p-1.5 border border-[#242421]/20 cursor-pointer" aria-label="Move floor up">
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => handleMoveFloor(f.id, 1)} className="p-1.5 border border-[#242421]/20 cursor-pointer" aria-label="Move floor down">
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={selectedTour.floors.length <= 1}
                              onClick={() =>
                                mutateSelected((t) => ({
                                  ...t,
                                  floors: t.floors.filter((fl) => fl.id !== f.id),
                                }))
                              }
                              className="p-1.5 border border-red-400/40 text-red-700 cursor-pointer disabled:opacity-30"
                              aria-label="Delete floor"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border border-[#242421]/20 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-arch text-xs uppercase font-bold">
                          Rooms / 360° Panoramas ({selectedTour.scenes.length})
                        </span>
                        <button
                          type="button"
                          onClick={handleAddScene}
                          className="px-3 py-1.5 bg-[#A78BFA] text-[#0D0A16] text-[10px] font-mono-arch uppercase font-bold cursor-pointer"
                        >
                          + Add Room
                        </button>
                      </div>
                      <div className="space-y-3">
                        {selectedTour.scenes.map((sc) => {
                          const isStart = selectedTour.startSceneId === sc.id;
                          return (
                            <div key={sc.id} className="border border-[#242421]/20 p-3 space-y-3 bg-[#EAE6DD]/30">
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={sc.title}
                                  onChange={(e) =>
                                    mutateSelected((t) => ({
                                      ...t,
                                      scenes: t.scenes.map((s) => (s.id === sc.id ? { ...s, title: e.target.value } : s)),
                                    }))
                                  }
                                  className="flex-1 min-w-[160px] border border-[#242421]/25 px-2.5 py-1.5 text-sm bg-transparent font-semibold"
                                />
                                <select
                                  value={sc.floorId}
                                  onChange={(e) =>
                                    mutateSelected((t) => ({
                                      ...t,
                                      scenes: t.scenes.map((s) => (s.id === sc.id ? { ...s, floorId: e.target.value } : s)),
                                    }))
                                  }
                                  className="border border-[#242421]/25 bg-[#F4F2ED] px-2.5 py-1.5 text-xs font-mono-arch"
                                >
                                  {selectedTour.floors.map((fl) => (
                                    <option key={fl.id} value={fl.id}>
                                      {fl.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => mutateSelected((t) => ({ ...t, startSceneId: sc.id }))}
                                  className={`px-2.5 py-1.5 text-[10px] font-mono-arch uppercase border cursor-pointer ${
                                    isStart ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold' : 'border-[#242421]/25'
                                  }`}
                                >
                                  {isStart ? 'Start Room' : 'Set Start'}
                                </button>
                                <button type="button" onClick={() => handleMoveScene(sc.id, -1)} className="p-1.5 border border-[#242421]/25 cursor-pointer" aria-label="Move room up">
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button type="button" onClick={() => handleMoveScene(sc.id, 1)} className="p-1.5 border border-[#242421]/25 cursor-pointer" aria-label="Move room down">
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mutateSelected((t) => ({
                                      ...t,
                                      scenes: t.scenes.filter((s) => s.id !== sc.id),
                                      startSceneId: t.startSceneId === sc.id ? '' : t.startSceneId,
                                    }))
                                  }
                                  className="p-1.5 border border-red-400/40 text-red-700 cursor-pointer"
                                  aria-label="Delete room"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                {sc.panorama.url ? (
                                  <img
                                    src={sc.thumbnail || sc.panorama.url}
                                    alt={sc.title}
                                    className="w-28 h-14 object-cover border border-[#242421]/20"
                                  />
                                ) : (
                                  <div className="w-28 h-14 border border-dashed border-[#242421]/30 flex items-center justify-center text-[10px] font-mono-arch text-[#77746E]">
                                    No 360°
                                  </div>
                                )}
                                <div className="flex-1 min-w-[200px] space-y-1 text-[11px] font-mono-arch">
                                  <div>
                                    Status:{' '}
                                    <strong className={sc.panorama.url ? 'text-emerald-700' : 'text-amber-700'}>
                                      {sc.panorama.url ? 'READY' : 'PENDING UPLOAD'}
                                    </strong>
                                    {sc.panorama.width > 0 && ` · ${sc.panorama.width}×${sc.panorama.height}`}
                                    {sc.panorama.size > 0 && ` · ${fmtBytes(sc.panorama.size)}`}
                                  </div>
                                  {sc.panorama.validationNote && (
                                    <div className="text-amber-800 text-[10px]">{sc.panorama.validationNote}</div>
                                  )}
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] uppercase cursor-pointer hover:bg-[#A78BFA] hover:text-[#0D0A16]">
                                      <Upload className="w-3 h-3" />
                                      <span>
                                        {uploading === `panorama:${sc.id}` ? 'Processing...' : 'Upload 2:1 Panorama'}
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        className="hidden"
                                        onChange={(e) => void handlePanoramaUpload(sc, e.target.files?.[0])}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setHotspotSceneId(sc.id);
                                        setEditorTab('hotspots');
                                      }}
                                      className="px-2.5 py-1.5 border border-[#242421]/30 text-[10px] uppercase cursor-pointer"
                                    >
                                      Edit Hotspots ({sc.hotspots.length})
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 3: Visual Hotspot Editor */}
                {editorTab === 'hotspots' && (
                  <div className="space-y-4">
                    {selectedTour.scenes.length === 0 ? (
                      <div className="p-6 border border-[#242421]/20 text-sm text-[#77746E]">
                        Add at least one room with a 360° panorama in Tab 2 first.
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <label className="font-mono-arch text-[10px] uppercase text-[#77746E]">Room:</label>
                            <select
                              value={hotspotSceneId}
                              onChange={(e) => {
                                setHotspotSceneId(e.target.value);
                                setSelectedHotspotId(null);
                                setPendingCoords(null);
                              }}
                              className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-1.5 text-xs font-mono-arch"
                            >
                              {selectedTour.scenes.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.title} ({s.hotspots.length})
                                </option>
                              ))}
                            </select>
                          </div>
                          <span className="font-mono-arch text-[10px] uppercase text-[#77746E]">
                            Click inside the panorama to place a hotspot · Click an existing pin to edit
                          </span>
                        </div>

                        <div className="border border-[#242421]/25 overflow-hidden h-[460px] relative">
                          <VirtualTourViewer
                            tour={selectedTour}
                            initialSceneId={hotspotSceneId}
                            skipIntro
                            embedded
                            editMode
                            selectedHotspotId={selectedHotspotId}
                            onActiveSceneChange={(id) => setHotspotSceneId(id)}
                            onSelectHotspot={(id) => {
                              const hs = activeHotspotScene?.hotspots.find((h) => h.id === id) || null;
                              loadHotspotIntoForm(hs);
                            }}
                            onCanvasPick={({ yaw, pitch }) => {
                              setSelectedHotspotId(null);
                              setPendingCoords({ yaw, pitch });
                            }}
                          />
                        </div>

                        {pendingCoords && (
                          <div className="border border-[#A78BFA]/50 bg-[#A78BFA]/10 p-4 space-y-3">
                            <div className="flex items-center justify-between font-mono-arch text-xs uppercase font-bold">
                              <span>
                                {selectedHotspotId ? 'Edit Hotspot' : 'New Hotspot'} (yaw: {pendingCoords.yaw}, pitch: {pendingCoords.pitch})
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingCoords(null);
                                  setSelectedHotspotId(null);
                                }}
                                className="text-[10px] underline cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <select
                                value={hsType}
                                onChange={(e) => {
                                  const nextType = e.target.value as HotspotType;
                                  setHsType(nextType);
                                  setHsIcon(nextType === 'info' ? 'info' : 'arrow');
                                }}
                                className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs font-mono-arch"
                              >
                                <option value="navigation">Navigation Arrow</option>
                                <option value="info">Information Point</option>
                              </select>
                              <select
                                value={hsIcon}
                                onChange={(e) => setHsIcon(e.target.value as HotspotIcon)}
                                className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs font-mono-arch"
                              >
                                <option value="arrow">Arrow Icon</option>
                                <option value="door">Door Icon</option>
                                <option value="stairs">Stairs / Floor Icon</option>
                                <option value="info">Info Icon</option>
                                <option value="material">Material Icon</option>
                                <option value="light">Lighting Icon</option>
                              </select>
                              <input
                                type="text"
                                placeholder="Hotspot label"
                                value={hsLabel}
                                onChange={(e) => setHsLabel(e.target.value)}
                                className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs"
                              />
                            </div>
                            {hsType === 'navigation' ? (
                              <select
                                value={hsTargetSceneId}
                                onChange={(e) => setHsTargetSceneId(e.target.value)}
                                className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs font-mono-arch"
                              >
                                <option value="">Select destination room...</option>
                                {selectedTour.scenes
                                  .filter((s) => s.id !== hotspotSceneId)
                                  .map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.title}
                                    </option>
                                  ))}
                              </select>
                            ) : (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  placeholder="Popup title"
                                  value={hsInfoTitle}
                                  onChange={(e) => setHsInfoTitle(e.target.value)}
                                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs"
                                />
                                <textarea
                                  rows={3}
                                  placeholder="Verified architectural details (materials, lighting, features)..."
                                  value={hsInfoBody}
                                  onChange={(e) => setHsInfoBody(e.target.value)}
                                  className="w-full border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs"
                                />
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    placeholder="Optional image URL"
                                    value={hsInfoImage}
                                    onChange={(e) => setHsInfoImage(e.target.value)}
                                    className="flex-1 border border-[#242421]/25 bg-[#F4F2ED] px-3 py-1.5 text-xs font-mono-arch"
                                  />
                                  <label className="px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                                    <span>{uploading === 'hotspot-image' ? '...' : 'Upload Image'}</span>
                                    <input
                                      type="file"
                                      accept="image/jpeg,image/png,image/webp"
                                      className="hidden"
                                      onChange={(e) => void handleHotspotInfoImageUpload(e.target.files?.[0])}
                                    />
                                  </label>
                                </div>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={handleSaveHotspot}
                              className="px-4 py-2 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase font-bold cursor-pointer"
                            >
                              {selectedHotspotId ? 'Update Hotspot' : 'Add Hotspot'}
                            </button>
                          </div>
                        )}

                        {activeHotspotScene && activeHotspotScene.hotspots.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">
                              Hotspots in {activeHotspotScene.title}
                            </div>
                            {activeHotspotScene.hotspots.map((hs) => (
                              <div
                                key={hs.id}
                                className="flex items-center justify-between gap-2 border border-[#242421]/15 px-3 py-2 text-xs font-mono-arch"
                              >
                                <button
                                  type="button"
                                  onClick={() => loadHotspotIntoForm(hs)}
                                  className="text-left flex-1 cursor-pointer hover:text-[#A78BFA]"
                                >
                                  <strong className="uppercase">{hs.type}</strong> · {hs.label} (yaw {hs.yaw}, pitch {hs.pitch})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteHotspot(hs.id)}
                                  className="text-red-700 p-1 cursor-pointer"
                                  aria-label="Delete hotspot"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Tab 4: Visual Floor-Plan Editor */}
                {editorTab === 'floorplans' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={planFloorId}
                        onChange={(e) => setPlanFloorId(e.target.value)}
                        className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 text-xs font-mono-arch"
                      >
                        {selectedTour.floors.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                      {activePlanFloor && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer hover:bg-[#A78BFA] hover:text-[#0D0A16]">
                          <Upload className="w-3 h-3" />
                          <span>
                            {uploading === `floorplan:${activePlanFloor.id}`
                              ? 'Uploading...'
                              : 'Upload Floor Plan (PNG/JPG/WEBP/SVG)'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={(e) => void handleFloorPlanUpload(activePlanFloor.id, e.target.files?.[0])}
                          />
                        </label>
                      )}
                    </div>

                    {activePlanFloor?.floorPlan?.url ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={newMarkerSceneId}
                            onChange={(e) => setNewMarkerSceneId(e.target.value)}
                            className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-1.5 text-xs font-mono-arch"
                          >
                            {selectedTour.scenes.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.title}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleAddFloorPlanMarker}
                            className="px-3 py-1.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase font-bold cursor-pointer"
                          >
                            + Add Room Marker
                          </button>
                          <span className="text-[10px] font-mono-arch text-[#77746E]">
                            Drag any marker to position it on the plan
                          </span>
                        </div>

                        <div
                          ref={planImgBoxRef}
                          onPointerMove={(e) => {
                            if (draggingMarkerId) updateMarkerPos(e.clientX, e.clientY, draggingMarkerId);
                          }}
                          onPointerUp={() => setDraggingMarkerId(null)}
                          onPointerLeave={() => setDraggingMarkerId(null)}
                          className="relative max-w-2xl border border-[#242421]/25 bg-white select-none overflow-hidden"
                        >
                          <img
                            src={activePlanFloor.floorPlan.url}
                            alt={`${activePlanFloor.name} editor`}
                            draggable={false}
                            className="w-full h-auto block"
                          />
                          {activePlanFloor.floorPlan.markers.map((mk) => (
                            <button
                              key={mk.id}
                              type="button"
                              onPointerDown={(e) => {
                                e.preventDefault();
                                setDraggingMarkerId(mk.id);
                              }}
                              style={{ left: `${mk.x}%`, top: `${mk.y}%` }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded-full bg-[#A78BFA] text-[#0D0A16] border-2 border-[#0D0A16] text-[10px] font-mono-arch font-bold shadow-lg cursor-move whitespace-nowrap"
                            >
                              {mk.label}
                            </button>
                          ))}
                        </div>

                        {activePlanFloor.floorPlan.markers.length > 0 && (
                          <div className="space-y-1.5">
                            {activePlanFloor.floorPlan.markers.map((mk) => (
                              <div
                                key={mk.id}
                                className="flex items-center justify-between gap-2 border border-[#242421]/15 px-3 py-1.5 text-xs font-mono-arch"
                              >
                                <span>
                                  {mk.label} — ({mk.x}%, {mk.y}%)
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mutateSelected((t) => ({
                                      ...t,
                                      floors: t.floors.map((f) =>
                                        f.id === activePlanFloor.id && f.floorPlan
                                          ? {
                                              ...f,
                                              floorPlan: {
                                                ...f.floorPlan,
                                                markers: f.floorPlan.markers.filter((m) => m.id !== mk.id),
                                              },
                                            }
                                          : f
                                      ),
                                    }))
                                  }
                                  className="text-red-700 p-1 cursor-pointer"
                                  aria-label="Remove marker"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-8 border border-dashed border-[#242421]/30 text-xs font-mono-arch text-[#77746E]">
                        Upload a floor-plan image for {activePlanFloor?.name || 'this floor'} to place clickable room markers.
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (<dialog>) */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="vt-del-title"
        onClose={() => setConfirmDeleteId(null)}
        className="m-auto w-[min(420px,calc(100vw-2rem))] bg-[#141022] text-[#F4F2FB] border border-red-400/50 p-6 shadow-2xl backdrop:bg-black/70"
      >
        <div className="space-y-4">
          <h2 id="vt-del-title" className="font-display text-2xl">
            Delete Virtual Tour?
          </h2>
          <p className="text-xs text-[#D8D3E8] leading-relaxed">
            This permanently removes the virtual tour and its uploaded panorama/floor-plan media folders.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setConfirmDeleteId(null)}
              className="px-4 py-2 border border-white/25 font-mono-arch text-[11px] uppercase cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleDeleteConfirmed()}
              className="px-4 py-2 bg-red-500 text-white font-mono-arch text-[11px] uppercase font-bold cursor-pointer"
            >
              Delete Tour
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
