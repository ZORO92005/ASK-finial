import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Eye, Film, Plus, Save, Trash2, Upload } from 'lucide-react';
import { useProjectStore } from '../../data/projectStore';
import { safeParseJson, secureFetch } from '../../lib/security';
import {
  SpaceClassification,
  WalkthroughChapter,
  WalkthroughHotspot,
  WalkthroughProject,
  WalkthroughScene,
  WalkthroughSceneType,
} from '../../types/walkthrough';

type Tab = 'details' | 'video' | 'scenes' | 'hotspots' | 'floorplans';

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

async function uploadWalkthroughMedia(
  wtId: string,
  file: File,
  assetKind: 'video' | 'poster' | 'captions' | 'panorama' | 'image' | 'thumbnail' | 'cover' | 'floorplan' | 'model3d'
) {
  const res = await secureFetch(`/api/walkthroughs/${encodeURIComponent(wtId)}/media`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
      'X-Asset-Kind': assetKind,
    },
    body: file,
  });
  const json = await safeParseJson<{ url?: string; width?: number; height?: number; size?: number; error?: string }>(res);
  if (!res.ok || !json?.url) throw new Error(json?.error || `Upload failed (${res.status})`);
  return json as { url: string; width?: number; height?: number; size?: number };
}

export function AdminWalkthroughs() {
  const { projects } = useProjectStore();
  const [items, setItems] = useState<WalkthroughProject[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState<Tab>('details');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  // Hotspot editor state (still image overlays + video timestamp links)
  const [hsSceneId, setHsSceneId] = useState('');
  const [planFloorId, setPlanFloorId] = useState('');
  const [newMarkerSceneId, setNewMarkerSceneId] = useState('');
  const [draggingMarkerId, setDraggingMarkerId] = useState<string | null>(null);
  const planRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => items.find((w) => w.id === selectedId) || null, [items, selectedId]);
  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await secureFetch('/api/walkthroughs');
      if (!res.ok) throw new Error(`Failed to load walkthroughs (${res.status})`);
      const json = await safeParseJson<{ walkthroughs?: WalkthroughProject[] }>(res);
      const list = Array.isArray(json?.walkthroughs) ? json.walkthroughs : [];
      setItems(list);
      setSelectedId((prev) => (list.some((w) => w.id === prev) ? prev : list[0]?.id || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load walkthroughs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const onRestored = () => void loadAll();
    window.addEventListener('ask-auth-restored', onRestored);
    return () => window.removeEventListener('ask-auth-restored', onRestored);
  }, [loadAll]);

  useEffect(() => {
    if (!selected) return;
    if (!selected.scenes.some((s) => s.id === hsSceneId)) setHsSceneId(selected.scenes[0]?.id || '');
    if (!selected.floors.some((f) => f.id === planFloorId)) setPlanFloorId(selected.floors[0]?.id || '');
    if (!selected.scenes.some((s) => s.id === newMarkerSceneId)) setNewMarkerSceneId(selected.scenes[0]?.id || '');
  }, [selected, hsSceneId, planFloorId, newMarkerSceneId]);

  useEffect(() => {
    const dlg = deleteDialogRef.current;
    if (!dlg) return;
    if (deleteId && !dlg.open) dlg.showModal();
    if (!deleteId && dlg.open) dlg.close();
  }, [deleteId]);

  const mutate = (fn: (wt: WalkthroughProject) => WalkthroughProject) => {
    setItems((prev) => prev.map((w) => (w.id === selectedId ? fn(w) : w)));
  };

  const handleCreate = async () => {
    setError(null);
    const suffix = Date.now().toString(36);
    const res = await secureFetch('/api/walkthroughs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'New Architectural Walkthrough',
        slug: `walkthrough-${suffix}`,
        description: 'Draft walkthrough. Add a main MP4/WebM film, chapters, scenes, floor plans, or a GLB model.',
        location: 'Bilaspur, Chhattisgarh',
        category: 'Residential',
        projectId: projects[0]?.id || '',
        status: 'draft',
        floors: [{ id: makeId('fl'), name: 'Ground Floor', order: 0, floorPlan: null }],
        chapters: [],
        scenes: [],
      }),
    });
    const json = await safeParseJson<{ walkthrough?: WalkthroughProject; error?: string }>(res);
    if (!res.ok || !json?.walkthrough) {
      setError(json?.error || 'Could not create walkthrough');
      return;
    }
    setItems((prev) => [json.walkthrough!, ...prev]);
    setSelectedId(json.walkthrough.id);
    flash('Created draft walkthrough');
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const res = await secureFetch(`/api/walkthroughs/${encodeURIComponent(selected.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selected),
      });
      const json = await safeParseJson<{ walkthrough?: WalkthroughProject; error?: string }>(res);
      if (!res.ok || !json?.walkthrough) throw new Error(json?.error || 'Save failed');
      setItems((prev) => prev.map((w) => (w.id === json.walkthrough!.id ? json.walkthrough! : w)));
      flash('Saved walkthrough changes');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    const publish = selected.status !== 'published';
    try {
      const sr = await secureFetch(`/api/walkthroughs/${encodeURIComponent(selected.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...selected, status: 'draft' }),
      });
      if (!sr.ok) {
        const sj = await safeParseJson<{ error?: string }>(sr);
        throw new Error(sj?.error || 'Could not save before publishing');
      }
      const res = await secureFetch(`/api/walkthroughs/${encodeURIComponent(selected.id)}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish }),
      });
      const json = await safeParseJson<{ walkthrough?: WalkthroughProject; error?: string }>(res);
      if (!res.ok || !json?.walkthrough) throw new Error(json?.error || 'Publish failed');
      setItems((prev) => prev.map((w) => (w.id === json.walkthrough!.id ? json.walkthrough! : w)));
      flash(publish ? 'Walkthrough published live' : 'Unpublished to draft');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (id: string) => {
    const res = await secureFetch(`/api/walkthroughs/${encodeURIComponent(id)}/duplicate`, { method: 'POST' });
    const json = await safeParseJson<{ walkthrough?: WalkthroughProject; error?: string }>(res);
    if (!res.ok || !json?.walkthrough) {
      setError(json?.error || 'Duplicate failed');
      return;
    }
    setItems((prev) => [json.walkthrough!, ...prev]);
    setSelectedId(json.walkthrough.id);
    flash('Duplicated walkthrough as draft');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    const id = deleteId;
    setDeleteId(null);
    const res = await secureFetch(`/api/walkthroughs/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      const j = await safeParseJson<{ error?: string }>(res);
      setError(j?.error || 'Delete failed');
      return;
    }
    setItems((prev) => {
      const next = prev.filter((w) => w.id !== id);
      if (selectedId === id) setSelectedId(next[0]?.id || '');
      return next;
    });
    flash('Deleted walkthrough and media');
  };

  const handleUpload = async (
    key: string,
    file: File | undefined,
    kind: Parameters<typeof uploadWalkthroughMedia>[2],
    onSuccess: (res: { url: string; width?: number; height?: number; size?: number }) => void
  ) => {
    if (!file || !selected) return;
    setUploading(key);
    setError(null);
    try {
      const res = await uploadWalkthroughMedia(selected.id, file, kind);
      onSuccess(res);
      flash(`Uploaded ${file.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(null);
    }
  };

  const hsScene = selected?.scenes.find((s) => s.id === hsSceneId) || null;
  const activeFloor = selected?.floors.find((f) => f.id === planFloorId) || null;

  const moveMarker = (clientX: number, clientY: number, markerId: string) => {
    const box = planRef.current;
    if (!box || !activeFloor) return;
    const rect = box.getBoundingClientRect();
    const x = Math.max(2, Math.min(98, Number((((clientX - rect.left) / Math.max(1, rect.width)) * 100).toFixed(1))));
    const y = Math.max(2, Math.min(98, Number((((clientY - rect.top) / Math.max(1, rect.height)) * 100).toFixed(1))));
    mutate((wt) => ({
      ...wt,
      floors: wt.floors.map((f) =>
        f.id === activeFloor.id && f.floorPlan
          ? { ...f, floorPlan: { ...f.floorPlan, markers: f.floorPlan.markers.map((m) => (m.id === markerId ? { ...m, x, y } : m)) } }
          : f
      ),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono-arch text-[10px] uppercase tracking-[0.18em] text-[#A78BFA] flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5" />
            <span>Cinematic Film · Scenes · 360° · Interactive 3D</span>
          </div>
          <h2 className="font-display text-3xl">Walkthroughs</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleCreate()} className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[11px] uppercase cursor-pointer hover:bg-[#A78BFA] hover:text-[#0D0A16]">
            <Plus className="w-3.5 h-3.5" />
            <span>New Walkthrough</span>
          </button>
          {selected && (
            <>
              <button type="button" disabled={saving} onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#242421]/30 font-mono-arch text-[11px] uppercase cursor-pointer hover:border-[#A78BFA]">
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleTogglePublish()}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 font-mono-arch text-[11px] uppercase font-bold cursor-pointer ${
                  selected.status === 'published' ? 'border border-amber-700/50 text-amber-800' : 'bg-[#A78BFA] text-[#0D0A16]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{selected.status === 'published' ? 'Unpublish' : 'Publish'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && <div role="alert" className="p-3 border border-red-500/40 bg-red-500/10 text-red-700 font-mono-arch text-xs">{error}</div>}
      {notice && <div className="p-3 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs flex items-center gap-2"><Check className="w-4 h-4" /><span>{notice}</span></div>}

      {loading ? (
        <div className="py-12 font-mono-arch text-xs uppercase text-[#77746E]">Loading walkthroughs...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-3 space-y-2.5">
            {items.map((w) => (
              <div key={w.id} className={`border p-3 space-y-2 ${w.id === selectedId ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]' : 'border-[#242421]/20'}`}>
                <button type="button" onClick={() => setSelectedId(w.id)} className="w-full text-left cursor-pointer">
                  <div className="flex justify-between font-mono-arch text-[9px] uppercase mb-1">
                    <span className={w.status === 'published' ? 'text-emerald-400' : 'text-amber-400'}>{w.status}</span>
                    <span>{w.scenes.length} scenes</span>
                  </div>
                  <div className="font-semibold text-sm">{w.title}</div>
                  <div className="font-mono-arch text-[9px] opacity-70 truncate">/{w.slug}</div>
                </button>
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-current/15">
                  <a href={`/walkthrough/${w.slug}?preview=1`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-mono-arch uppercase border border-current/25">
                    <ExternalLink className="w-3 h-3" /><span>Preview</span>
                  </a>
                  <button type="button" onClick={() => void handleDuplicate(w.id)} className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-mono-arch uppercase border border-current/25 cursor-pointer">
                    <Copy className="w-3 h-3" /><span>Copy</span>
                  </button>
                  <button type="button" onClick={() => setDeleteId(w.id)} className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-mono-arch uppercase border border-red-400/50 text-red-400 cursor-pointer">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </aside>

          <div className="lg:col-span-9 space-y-5">
            {selected && (
              <>
                <div className="flex flex-wrap gap-2 border-b border-[#242421]/15 pb-3">
                  {([['details', '1. Details'], ['video', '2. Video & Chapters'], ['scenes', '3. Scenes & 3D'], ['hotspots', '4. Overlay Hotspots'], ['floorplans', '5. Floor Plans']] as [Tab, string][]).map(([t, label]) => (
                    <button key={t} type="button" onClick={() => setTab(t)} className={`px-3.5 py-2 font-mono-arch text-[11px] uppercase border cursor-pointer ${tab === t ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]' : 'border-[#242421]/25'}`}>
                      {label}
                    </button>
                  ))}
                </div>

                {tab === 'details' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">Project Name</label>
                      <input type="text" value={selected.title} onChange={(e) => mutate((w) => ({ ...w, title: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent" />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">URL Slug (/walkthrough/slug)</label>
                      <input type="text" value={selected.slug} onChange={(e) => mutate((w) => ({ ...w, slug: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm font-mono-arch bg-transparent" />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">Linked Project</label>
                      <select value={selected.projectId} onChange={(e) => mutate((w) => ({ ...w, projectId: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-[#F4F2ED]">
                        <option value="">Standalone</option>
                        {projects.map((p) => <option key={p.id} value={p.id}>{p.id} — {p.title}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">Location</label>
                      <input type="text" value={selected.location} onChange={(e) => mutate((w) => ({ ...w, location: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent" />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">Verified Area (leave blank if unverified)</label>
                      <input type="text" value={selected.verifiedArea || ''} onChange={(e) => mutate((w) => ({ ...w, verifiedArea: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent" />
                    </div>
                    <div>
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">Verified Floors (leave blank if unverified)</label>
                      <input type="text" value={selected.verifiedFloors || ''} onChange={(e) => mutate((w) => ({ ...w, verifiedFloors: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">Description</label>
                      <textarea rows={3} value={selected.description} onChange={(e) => mutate((w) => ({ ...w, description: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">Design Concept</label>
                      <textarea rows={2} value={selected.designConcept || ''} onChange={(e) => mutate((w) => ({ ...w, designConcept: e.target.value }))} className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent" />
                    </div>
                    <label className="flex items-center gap-2 font-mono-arch text-xs uppercase cursor-pointer">
                      <input type="checkbox" checked={selected.featured} onChange={(e) => mutate((w) => ({ ...w, featured: e.target.checked }))} />
                      <span>Featured</span>
                    </label>
                    <label className="flex items-center gap-2 font-mono-arch text-xs uppercase cursor-pointer">
                      <input type="checkbox" checked={Boolean(selected.isDemo)} onChange={(e) => mutate((w) => ({ ...w, isDemo: e.target.checked }))} />
                      <span>Label as Demo Showcase</span>
                    </label>
                  </div>
                )}

                {tab === 'video' && (
                  <div className="space-y-5">
                    <div className="border border-[#242421]/20 p-4 space-y-3">
                      <div className="font-mono-arch text-xs uppercase font-bold">Main Walkthrough Video (MP4 / WebM)</div>
                      <div className="text-[11px] text-[#77746E]">
                        Note: `ffmpeg` is not installed locally — upload separate Desktop and Mobile MP4/WebM variants directly (or paste approved HTTPS URLs).
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E]">Desktop Video</label>
                          <div className="flex gap-2">
                            <input type="text" value={selected.mainVideo.desktopUrl} onChange={(e) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, desktopUrl: e.target.value } }))} className="flex-1 border border-[#242421]/25 px-2.5 py-1.5 text-xs font-mono-arch bg-transparent" />
                            <label className="px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                              <span>{uploading === 'v-desk' ? '...' : 'Upload'}</span>
                              <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => void handleUpload('v-desk', e.target.files?.[0], 'video', (r) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, desktopUrl: r.url } })))} />
                            </label>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E]">Mobile Video (Optional)</label>
                          <div className="flex gap-2">
                            <input type="text" value={selected.mainVideo.mobileUrl} onChange={(e) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, mobileUrl: e.target.value } }))} className="flex-1 border border-[#242421]/25 px-2.5 py-1.5 text-xs font-mono-arch bg-transparent" />
                            <label className="px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                              <span>{uploading === 'v-mob' ? '...' : 'Upload'}</span>
                              <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => void handleUpload('v-mob', e.target.files?.[0], 'video', (r) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, mobileUrl: r.url } })))} />
                            </label>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E]">Poster Image</label>
                          <div className="flex gap-2">
                            <input type="text" value={selected.mainVideo.posterUrl} onChange={(e) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, posterUrl: e.target.value } }))} className="flex-1 border border-[#242421]/25 px-2.5 py-1.5 text-xs font-mono-arch bg-transparent" />
                            <label className="px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                              <span>{uploading === 'poster' ? '...' : 'Upload'}</span>
                              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handleUpload('poster', e.target.files?.[0], 'poster', (r) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, posterUrl: r.url } })))} />
                            </label>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E]">Captions (.VTT)</label>
                          <div className="flex gap-2">
                            <input type="text" value={selected.mainVideo.captionsUrl} onChange={(e) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, captionsUrl: e.target.value } }))} className="flex-1 border border-[#242421]/25 px-2.5 py-1.5 text-xs font-mono-arch bg-transparent" />
                            <label className="px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                              <span>{uploading === 'vtt' ? '...' : 'Upload'}</span>
                              <input type="file" accept=".vtt,text/vtt" className="hidden" onChange={(e) => void handleUpload('vtt', e.target.files?.[0], 'captions', (r) => mutate((w) => ({ ...w, mainVideo: { ...w.mainVideo, captionsUrl: r.url } })))} />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="border border-[#242421]/20 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-arch text-xs uppercase font-bold">Video Chapters ({selected.chapters.length})</span>
                        <button
                          type="button"
                          onClick={() => {
                            const ch: WalkthroughChapter = {
                              id: makeId('ch'),
                              title: `Chapter ${selected.chapters.length + 1}`,
                              description: '',
                              classification: 'interior',
                              timestampSec: selected.chapters.length * 5,
                              thumbnail: '',
                            };
                            mutate((w) => ({ ...w, chapters: [...w.chapters, ch] }));
                          }}
                          className="px-3 py-1.5 bg-[#A78BFA] text-[#0D0A16] text-[10px] font-mono-arch uppercase font-bold cursor-pointer"
                        >
                          + Add Chapter
                        </button>
                      </div>
                      <div className="space-y-2">
                        {selected.chapters.map((ch) => (
                          <div key={ch.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 border border-[#242421]/15 p-2.5 items-center">
                            <input type="text" value={ch.title} onChange={(e) => mutate((w) => ({ ...w, chapters: w.chapters.map((c) => (c.id === ch.id ? { ...c, title: e.target.value } : c)) }))} className="md:col-span-4 border border-[#242421]/20 px-2 py-1 text-xs bg-transparent" />
                            <input type="number" min={0} value={ch.timestampSec} onChange={(e) => mutate((w) => ({ ...w, chapters: w.chapters.map((c) => (c.id === ch.id ? { ...c, timestampSec: Number(e.target.value) || 0 } : c)) }))} className="md:col-span-2 border border-[#242421]/20 px-2 py-1 text-xs font-mono-arch bg-transparent" title="Start second" />
                            <select value={ch.classification} onChange={(e) => mutate((w) => ({ ...w, chapters: w.chapters.map((c) => (c.id === ch.id ? { ...c, classification: e.target.value as SpaceClassification } : c)) }))} className="md:col-span-2 border border-[#242421]/20 px-2 py-1 text-xs bg-[#F4F2ED]">
                              <option value="exterior">Exterior</option>
                              <option value="interior">Interior</option>
                            </select>
                            <select value={ch.linkedSceneId || ''} onChange={(e) => mutate((w) => ({ ...w, chapters: w.chapters.map((c) => (c.id === ch.id ? { ...c, linkedSceneId: e.target.value || undefined } : c)) }))} className="md:col-span-3 border border-[#242421]/20 px-2 py-1 text-xs bg-[#F4F2ED]">
                              <option value="">No linked scene</option>
                              {selected.scenes.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                            </select>
                            <button type="button" onClick={() => mutate((w) => ({ ...w, chapters: w.chapters.filter((c) => c.id !== ch.id) }))} className="md:col-span-1 text-red-700 justify-self-end cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'scenes' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-arch text-xs uppercase font-bold">Interactive Scenes ({selected.scenes.length})</span>
                      <button
                        type="button"
                        onClick={() => {
                          const sc: WalkthroughScene = {
                            id: makeId('sc'),
                            floorId: selected.floors[0]?.id || '',
                            title: `Scene ${selected.scenes.length + 1}`,
                            classification: 'interior',
                            type: 'image',
                            order: selected.scenes.length,
                            description: '',
                            thumbnail: '',
                            hotspots: [],
                          };
                          mutate((w) => ({ ...w, scenes: [...w.scenes, sc] }));
                        }}
                        className="px-3 py-1.5 bg-[#A78BFA] text-[#0D0A16] text-[10px] font-mono-arch uppercase font-bold cursor-pointer"
                      >
                        + Add Scene
                      </button>
                    </div>
                    {selected.scenes.map((sc) => (
                      <div key={sc.id} className="border border-[#242421]/20 p-3 space-y-2 bg-[#EAE6DD]/30">
                        <div className="flex flex-wrap gap-2 items-center">
                          <input type="text" value={sc.title} onChange={(e) => mutate((w) => ({ ...w, scenes: w.scenes.map((s) => (s.id === sc.id ? { ...s, title: e.target.value } : s)) }))} className="flex-1 min-w-[160px] border border-[#242421]/25 px-2.5 py-1 text-sm font-semibold bg-transparent" />
                          <select value={sc.type} onChange={(e) => mutate((w) => ({ ...w, scenes: w.scenes.map((s) => (s.id === sc.id ? { ...s, type: e.target.value as WalkthroughSceneType } : s)) }))} className="border border-[#242421]/25 px-2 py-1 text-xs bg-[#F4F2ED] font-mono-arch">
                            <option value="video">Video Segment</option>
                            <option value="panorama">360° Panorama</option>
                            <option value="image">Still Render</option>
                            <option value="model3d">3D Model (GLB/GLTF)</option>
                          </select>
                          <select value={sc.classification} onChange={(e) => mutate((w) => ({ ...w, scenes: w.scenes.map((s) => (s.id === sc.id ? { ...s, classification: e.target.value as SpaceClassification } : s)) }))} className="border border-[#242421]/25 px-2 py-1 text-xs bg-[#F4F2ED]">
                            <option value="exterior">Exterior</option>
                            <option value="interior">Interior</option>
                          </select>
                          <button type="button" onClick={() => mutate((w) => ({ ...w, scenes: w.scenes.filter((s) => s.id !== sc.id) }))} className="p-1.5 border border-red-400/40 text-red-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-arch">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] uppercase cursor-pointer">
                            <Upload className="w-3 h-3" />
                            <span>
                              {uploading === `sc:${sc.id}`
                                ? 'Uploading...'
                                : sc.type === 'video'
                                ? 'Upload MP4/WebM'
                                : sc.type === 'panorama'
                                ? 'Upload 2:1 360°'
                                : sc.type === 'model3d'
                                ? 'Upload GLB/GLTF'
                                : 'Upload Image'}
                            </span>
                            <input
                              type="file"
                              accept={
                                sc.type === 'video'
                                  ? 'video/mp4,video/webm'
                                  : sc.type === 'model3d'
                                  ? '.glb,.gltf,model/gltf-binary,model/gltf+json'
                                  : 'image/jpeg,image/png,image/webp'
                              }
                              className="hidden"
                              onChange={(e) =>
                                void handleUpload(
                                  `sc:${sc.id}`,
                                  e.target.files?.[0],
                                  sc.type === 'video' ? 'video' : sc.type === 'panorama' ? 'panorama' : sc.type === 'model3d' ? 'model3d' : 'image',
                                  (r) =>
                                    mutate((w) => ({
                                      ...w,
                                      scenes: w.scenes.map((s) =>
                                        s.id === sc.id
                                          ? {
                                              ...s,
                                              ...(s.type === 'video'
                                                ? { videoUrl: r.url }
                                                : s.type === 'panorama'
                                                ? { panoramaUrl: r.url, panoramaWidth: r.width, panoramaHeight: r.height, thumbnail: s.thumbnail || r.url }
                                                : s.type === 'model3d'
                                                ? { modelUrl: r.url }
                                                : { imageUrl: r.url, thumbnail: s.thumbnail || r.url }),
                                            }
                                          : s
                                      ),
                                    }))
                                )
                              }
                            />
                          </label>
                          <span className="text-[10px] text-[#77746E] truncate max-w-md">
                            {sc.videoUrl || sc.panoramaUrl || sc.modelUrl || sc.imageUrl || 'No media uploaded yet'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === 'hotspots' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <select value={hsSceneId} onChange={(e) => setHsSceneId(e.target.value)} className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-1.5 text-xs font-mono-arch">
                        {selected.scenes.map((s) => <option key={s.id} value={s.id}>{s.title} ({s.type})</option>)}
                      </select>
                      <span className="text-[10px] font-mono-arch text-[#77746E]">
                        {hsScene?.type === 'image'
                          ? 'Click anywhere on the still image to place an overlay hotspot'
                          : hsScene?.type === 'video'
                          ? 'Video scenes use timestamped overlay links (not flat spatial pins)'
                          : 'Use Virtual Tours (360°) for spherical yaw/pitch editing'}
                      </span>
                    </div>

                    {hsScene?.type === 'image' && hsScene.imageUrl && (
                      <div
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100);
                          const y = Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * 100);
                          const hs: WalkthroughHotspot = {
                            id: makeId('whs'),
                            type: 'info',
                            label: 'Feature Note',
                            icon: 'info',
                            x,
                            y,
                            infoTitle: 'Architectural Detail',
                            infoBody: 'Describe verified feature here.',
                          };
                          mutate((w) => ({
                            ...w,
                            scenes: w.scenes.map((s) => (s.id === hsScene.id ? { ...s, hotspots: [...s.hotspots, hs] } : s)),
                          }));
                        }}
                        className="relative max-w-2xl border border-[#242421]/25 cursor-crosshair overflow-hidden"
                      >
                        <img src={hsScene.imageUrl} alt={hsScene.title} className="w-full h-auto block" />
                        {hsScene.hotspots.map((h) => (
                          <span key={h.id} style={{ left: `${h.x}%`, top: `${h.y}%` }} className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-[#A78BFA] text-[#0D0A16] text-[10px] font-mono-arch font-bold">
                            {h.label}
                          </span>
                        ))}
                      </div>
                    )}

                    {hsScene && (
                      <div className="space-y-2">
                        {hsScene.hotspots.map((h) => (
                          <div key={h.id} className="flex flex-wrap items-center gap-2 border border-[#242421]/15 p-2 text-xs font-mono-arch">
                            <input type="text" value={h.label} onChange={(e) => mutate((w) => ({ ...w, scenes: w.scenes.map((s) => (s.id === hsScene.id ? { ...s, hotspots: s.hotspots.map((x) => (x.id === h.id ? { ...x, label: e.target.value } : x)) } : s)) }))} className="border border-[#242421]/20 px-2 py-1 bg-transparent" />
                            <select value={h.type} onChange={(e) => mutate((w) => ({ ...w, scenes: w.scenes.map((s) => (s.id === hsScene.id ? { ...s, hotspots: s.hotspots.map((x) => (x.id === h.id ? { ...x, type: e.target.value as 'navigation' | 'info' } : x)) } : s)) }))} className="border border-[#242421]/20 px-2 py-1 bg-[#F4F2ED]">
                              <option value="info">Info</option>
                              <option value="navigation">Navigate</option>
                            </select>
                            {h.type === 'navigation' && (
                              <select value={h.targetSceneId || ''} onChange={(e) => mutate((w) => ({ ...w, scenes: w.scenes.map((s) => (s.id === hsScene.id ? { ...s, hotspots: s.hotspots.map((x) => (x.id === h.id ? { ...x, targetSceneId: e.target.value } : x)) } : s)) }))} className="border border-[#242421]/20 px-2 py-1 bg-[#F4F2ED]">
                                <option value="">Target scene...</option>
                                {selected.scenes.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                              </select>
                            )}
                            <button type="button" onClick={() => mutate((w) => ({ ...w, scenes: w.scenes.map((s) => (s.id === hsScene.id ? { ...s, hotspots: s.hotspots.filter((x) => x.id !== h.id) } : s)) }))} className="text-red-700 cursor-pointer ml-auto">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'floorplans' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <select value={planFloorId} onChange={(e) => setPlanFloorId(e.target.value)} className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-1.5 text-xs font-mono-arch">
                        {selected.floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                      {activeFloor && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>{uploading === 'fp' ? 'Uploading...' : 'Upload Floor Plan'}</span>
                          <input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" className="hidden" onChange={(e) => void handleUpload('fp', e.target.files?.[0], 'floorplan', (r) => mutate((w) => ({ ...w, floors: w.floors.map((f) => (f.id === activeFloor.id ? { ...f, floorPlan: { url: r.url, width: r.width || 1000, height: r.height || 700, markers: f.floorPlan?.markers || [] } } : f)) })))} />
                        </label>
                      )}
                      {activeFloor?.floorPlan && (
                        <>
                          <select value={newMarkerSceneId} onChange={(e) => setNewMarkerSceneId(e.target.value)} className="border border-[#242421]/25 bg-[#F4F2ED] px-2.5 py-1.5 text-xs">
                            {selected.scenes.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const sc = selected.scenes.find((s) => s.id === newMarkerSceneId);
                              if (!sc || !activeFloor.floorPlan) return;
                              mutate((w) => ({
                                ...w,
                                floors: w.floors.map((f) =>
                                  f.id === activeFloor.id && f.floorPlan
                                    ? { ...f, floorPlan: { ...f.floorPlan, markers: [...f.floorPlan.markers, { id: makeId('wmk'), sceneId: sc.id, label: sc.title, x: 50, y: 50 }] } }
                                    : f
                                ),
                              }));
                            }}
                            className="px-3 py-1.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase font-bold cursor-pointer"
                          >
                            + Add Marker
                          </button>
                        </>
                      )}
                    </div>
                    {activeFloor?.floorPlan?.url && (
                      <div
                        ref={planRef}
                        onPointerMove={(e) => draggingMarkerId && moveMarker(e.clientX, e.clientY, draggingMarkerId)}
                        onPointerUp={() => setDraggingMarkerId(null)}
                        onPointerLeave={() => setDraggingMarkerId(null)}
                        className="relative max-w-2xl border border-[#242421]/25 bg-white select-none overflow-hidden"
                      >
                        <img src={activeFloor.floorPlan.url} alt={activeFloor.name} draggable={false} className="w-full h-auto block" />
                        {activeFloor.floorPlan.markers.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              setDraggingMarkerId(m.id);
                            }}
                            style={{ left: `${m.x}%`, top: `${m.y}%` }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded-full bg-[#A78BFA] text-[#0D0A16] border-2 border-[#0D0A16] text-[10px] font-mono-arch font-bold cursor-move whitespace-nowrap"
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <dialog ref={deleteDialogRef} aria-labelledby="wt-del-title" onClose={() => setDeleteId(null)} className="m-auto w-[min(420px,calc(100vw-2rem))] bg-[#141022] text-[#F4F2FB] border border-red-400/50 p-6 shadow-2xl backdrop:bg-black/70">
        <div className="space-y-4">
          <h2 id="wt-del-title" className="font-display text-2xl">Delete Walkthrough?</h2>
          <p className="text-xs text-[#D8D3E8]">Removes this walkthrough and its uploaded video, image, and 3D assets.</p>
          <div className="flex justify-end gap-2">
            <button type="button" autoFocus onClick={() => setDeleteId(null)} className="px-4 py-2 border border-white/25 font-mono-arch text-[11px] uppercase cursor-pointer">Cancel</button>
            <button type="button" onClick={() => void handleDeleteConfirm()} className="px-4 py-2 bg-red-500 text-white font-mono-arch text-[11px] uppercase font-bold cursor-pointer">Delete</button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
