import { useState } from 'react';
import {
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  Monitor,
  Plus,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import { CmsPageId, CmsSection, SectionType, useCms } from '../../data/cmsStore';
import { ResolvedImage } from '../ResolvedImage';
import { ResolvedVideo } from '../ResolvedVideo';
import { AdminMediaManager } from './AdminMediaManager';

const PAGE_LABELS: { id: CmsPageId; label: string; route: string }[] = [
  { id: 'home', label: 'Home', route: '/' },
  { id: 'studio', label: 'Studio / About', route: '/studio' },
  { id: 'services', label: 'Services', route: '/services' },
  { id: 'projects', label: 'Projects', route: '/projects' },
  { id: 'locations', label: 'Locations', route: '/locations' },
  { id: 'models', label: 'Project Models', route: '/models' },
  { id: 'blueprints', label: 'Blueprints', route: '/blueprints' },
  { id: 'contact', label: 'Contact', route: '/contact' },
];

type MediaTarget =
  | { kind: 'section-image'; sectionId: string }
  | { kind: 'section-video'; sectionId: string }
  | { kind: 'section-mobile-video'; sectionId: string }
  | { kind: 'section-poster'; sectionId: string }
  | { kind: 'stage-image'; sectionId: string; stageIdx: number }
  | { kind: 'service-image'; serviceId: string }
  | { kind: 'service-video'; serviceId: string };

export function AdminPagesEditor() {
  const { draft, updateDraft, uploadMediaAsset, setPreviewMode } = useCms();
  const [selectedPage, setSelectedPage] = useState<CmsPageId>('home');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [pickerTarget, setPickerTarget] = useState<MediaTarget | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile' | null>(null);

  const sections = draft.pages[selectedPage] || [];

  const updateSection = (sectionId: string, updater: (sec: CmsSection) => CmsSection) => {
    updateDraft(
      (prev) => ({
        ...prev,
        pages: {
          ...prev.pages,
          [selectedPage]: prev.pages[selectedPage].map((s) =>
            s.id === sectionId ? updater(s) : s
          ),
        },
      }),
      `Edited ${selectedPage} section`
    );
  };

  const addNewSection = (type: SectionType) => {
    const newSec: CmsSection = {
      id: `${selectedPage}-custom-${Date.now().toString(36)}`,
      type,
      label: `Custom ${type.replace('-', ' ')}`,
      visible: true,
      eyebrow: 'ASK Architectural Studio',
      heading: 'New Architectural Section',
      body: 'Add editorial narrative, project highlights, or visual showcases.',
      background: '#F4F2ED',
      spacing: 'normal',
      mediaType: 'image',
      imageUrl: '/assets/cinema/hero-sunlit-ridge.webp',
      buttons: [{ label: 'Explore Projects →', link: '/projects' }],
    };
    updateDraft(
      (prev) => ({
        ...prev,
        pages: {
          ...prev.pages,
          [selectedPage]: [...prev.pages[selectedPage], newSec],
        },
      }),
      `Added section to ${selectedPage}`
    );
  };

  const removeSection = (sectionId: string) => {
    updateDraft(
      (prev) => ({
        ...prev,
        pages: {
          ...prev.pages,
          [selectedPage]: prev.pages[selectedPage].filter((s) => s.id !== sectionId),
        },
      }),
      `Removed section from ${selectedPage}`
    );
  };

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    updateDraft((prev) => {
      const list = [...prev.pages[selectedPage]];
      const [moved] = list.splice(dragIdx, 1);
      list.splice(targetIdx, 0, moved);
      return {
        ...prev,
        pages: { ...prev.pages, [selectedPage]: list },
      };
    }, `Reordered ${selectedPage} sections`);
    setDragIdx(null);
  };

  const applyMediaUrl = (target: MediaTarget, url: string) => {
    if (target.kind === 'section-image') {
      // Preserve active video mode when editing hero/video sections so changing a poster or photo never disables playback.
      updateSection(target.sectionId, (s) => ({
        ...s,
        mediaType: s.mediaType === 'video' ? 'video' : 'image',
        imageUrl: url,
        ...(s.mediaType === 'video' ? { posterUrl: url } : {}),
      }));
    } else if (target.kind === 'section-video') {
      updateSection(target.sectionId, (s) => ({
        ...s,
        mediaType: 'video',
        videoUrl: url,
        // Clear old bundled demo mobile video so mobile visitors also see the newly uploaded video.
        ...(s.mobileVideoUrl === '/assets/video/hero-d5-low.mp4' ? { mobileVideoUrl: '' } : {}),
      }));
    } else if (target.kind === 'section-mobile-video') {
      updateSection(target.sectionId, (s) => ({ ...s, mobileVideoUrl: url }));
    } else if (target.kind === 'section-poster') {
      updateSection(target.sectionId, (s) => ({ ...s, posterUrl: url }));
    } else if (target.kind === 'stage-image') {
      updateSection(target.sectionId, (s) => ({
        ...s,
        extraImages: (s.extraImages || []).map((ex, i) =>
          i === target.stageIdx ? { ...ex, url } : ex
        ),
      }));
    } else if (target.kind === 'service-image') {
      updateDraft((prev) => ({
        ...prev,
        services: prev.services.map((srv) =>
          srv.id === target.serviceId ? { ...srv, image: url, videoUrl: undefined } : srv
        ),
      }), 'Updated service image');
    } else if (target.kind === 'service-video') {
      updateDraft((prev) => ({
        ...prev,
        services: prev.services.map((srv) =>
          srv.id === target.serviceId ? { ...srv, videoUrl: url } : srv
        ),
      }), 'Updated service video');
    }
  };

  const handleDirectUpload = async (target: MediaTarget, file: File | undefined) => {
    if (!file) return;
    const folder = file.type.startsWith('video/') ? 'videos' : 'general';
    const asset = await uploadMediaAsset(file, folder);
    applyMediaUrl(target, asset.url);
  };

  const activeRoute = PAGE_LABELS.find((p) => p.id === selectedPage)?.route || '/';
  const previewSrc = `${(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}${activeRoute}`;

  return (
    <div className="space-y-6">
      {/* Page Selector + Responsive Live Preview */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#242421]/15 pb-4">
        <div className="flex flex-wrap gap-1.5">
          {PAGE_LABELS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPage(p.id)}
              className={`px-3 py-1.5 font-mono-arch text-[11px] uppercase border cursor-pointer ${
                selectedPage === p.id
                  ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                  : 'border-[#242421]/20 hover:border-[#242421]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono-arch text-[10px] uppercase text-[#77746E] mr-1">
            Preview:
          </span>
          {(
            [
              ['desktop', Monitor],
              ['tablet', Tablet],
              ['mobile', Smartphone],
            ] as const
          ).map(([mode, Icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setPreviewMode(true);
                setPreviewViewport((prev) => (prev === mode ? null : mode));
              }}
              className={`p-2 border cursor-pointer ${
                previewViewport === mode
                  ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]'
                  : 'border-[#242421]/20'
              }`}
              title={`Preview ${mode}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Live Website Preview Frame */}
      {previewViewport && (
        <div className="border border-[#A78BFA] bg-[#141413] p-4">
          <div className="flex items-center justify-between text-[#F4F2ED] font-mono-arch text-[10px] uppercase mb-3">
            <span>Live Draft Preview — {activeRoute} ({previewViewport})</span>
            <button
              type="button"
              onClick={() => setPreviewViewport(null)}
              className="px-2 py-1 border border-[#F4F2ED]/25 cursor-pointer"
            >
              Close Preview
            </button>
          </div>
          <div className="flex justify-center overflow-x-auto">
            <iframe
              title="Live CMS Preview"
              src={previewSrc}
              sandbox="allow-scripts allow-same-origin allow-forms"
              className="bg-white border border-[#F4F2ED]/20 h-[540px] transition-all"
              style={{
                width:
                  previewViewport === 'mobile'
                    ? '390px'
                    : previewViewport === 'tablet'
                    ? '768px'
                    : '100%',
              }}
            />
          </div>
        </div>
      )}

      {/* Media Picker Modal */}
      {pickerTarget && (
        <div className="border-2 border-[#A78BFA] bg-[#F4F2ED] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-arch text-xs uppercase text-[#A78BFA]">
              Select Image or Video from Media Library
            </span>
            <button
              type="button"
              onClick={() => setPickerTarget(null)}
              className="px-3 py-1 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer"
            >
              Close
            </button>
          </div>
          <AdminMediaManager
            onSelectAsset={(asset) => {
              applyMediaUrl(pickerTarget, asset.url);
              setPickerTarget(null);
            }}
          />
        </div>
      )}

      {/* Add New Custom Section */}
      <div className="flex flex-wrap items-center gap-2 border border-[#242421]/20 p-4">
        <span className="font-mono-arch text-[11px] uppercase text-[#77746E] mr-2">
          Add Section to {selectedPage}:
        </span>
        {(
          [
            ['editorial-media', 'Editorial Image/Video Split'],
            ['fullscreen-media', 'Fullscreen Showcase'],
            ['cta-banner', 'CTA Banner'],
          ] as [SectionType, string][]
        ).map(([type, label]) => (
          <button
            key={type}
            type="button"
            onClick={() => addNewSection(type)}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#242421]/25 font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Drag & Drop Section Cards */}
      <div className="space-y-4">
        {sections.map((sec, idx) => (
          <div
            key={sec.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(idx)}
            className="border border-[#242421]/25 p-5 bg-[#F4F2ED] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#242421]/12">
              <div className="flex items-center gap-2.5">
                <GripVertical className="w-4 h-4 text-[#77746E] cursor-grab" />
                <span className="font-mono-arch text-xs uppercase text-[#A78BFA]">
                  {sec.type}
                </span>
                <span className="font-display text-2xl">{sec.label}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateSection(sec.id, (s) => ({ ...s, visible: !s.visible }))}
                  className="flex items-center gap-1.5 px-2.5 py-1 border border-[#242421]/25 font-mono-arch text-[10px] uppercase cursor-pointer"
                >
                  {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>{sec.visible ? 'Visible' : 'Hidden'}</span>
                </button>
                {!sec.locked && (
                  <button
                    type="button"
                    onClick={() => removeSection(sec.id)}
                    className="p-1.5 border border-red-500/40 text-red-600 cursor-pointer"
                    aria-label="Remove section"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Eyebrow / Kicker
                </label>
                <input
                  type="text"
                  value={sec.eyebrow || ''}
                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, eyebrow: e.target.value }))}
                  className="w-full border border-[#242421]/20 px-3 py-2 text-sm bg-transparent"
                />
              </div>
              <div>
                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Heading
                </label>
                <input
                  type="text"
                  value={sec.heading || ''}
                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, heading: e.target.value }))}
                  className="w-full border border-[#242421]/20 px-3 py-2 text-sm bg-transparent"
                />
              </div>
            </div>

            {(sec.subheading !== undefined || sec.body !== undefined) && (
              <div>
                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Description / Body Copy
                </label>
                <textarea
                  rows={2}
                  value={sec.body ?? sec.subheading ?? ''}
                  onChange={(e) =>
                    updateSection(sec.id, (s) => ({
                      ...s,
                      ...(s.body !== undefined ? { body: e.target.value } : {}),
                      ...(s.subheading !== undefined ? { subheading: e.target.value } : {}),
                    }))
                  }
                  className="w-full border border-[#242421]/20 px-3 py-2 text-sm bg-transparent"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Background Color
                </label>
                <input
                  type="text"
                  value={sec.background || '#F4F2ED'}
                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, background: e.target.value }))}
                  className="w-full border border-[#242421]/20 px-3 py-1.5 text-xs font-mono-arch bg-transparent"
                />
              </div>
              <div>
                <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                  Spacing
                </label>
                <select
                  value={sec.spacing || 'normal'}
                  onChange={(e) =>
                    updateSection(sec.id, (s) => ({
                      ...s,
                      spacing: e.target.value as CmsSection['spacing'],
                    }))
                  }
                  className="w-full border border-[#242421]/20 px-3 py-1.5 text-xs bg-[#F4F2ED]"
                >
                  <option value="compact">Compact</option>
                  <option value="normal">Normal</option>
                  <option value="spacious">Spacious</option>
                </select>
              </div>
              {sec.mediaType && (
                <div>
                  <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                    Active Media Mode
                  </label>
                  <select
                    value={sec.mediaType}
                    onChange={(e) =>
                      updateSection(sec.id, (s) => ({
                        ...s,
                        mediaType: e.target.value as 'image' | 'video',
                      }))
                    }
                    className="w-full border border-[#242421]/20 px-3 py-1.5 text-xs bg-[#F4F2ED]"
                  >
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                  </select>
                </div>
              )}
            </div>

            {/* Active media indicator for Hero / Video sections */}
            {sec.mediaType && (
              <div className="px-3 py-2 border border-[#242421]/15 bg-[#EAE6DD]/45 font-mono-arch text-[10px] uppercase tracking-[0.08em] text-[#242421]">
                {sec.mediaType === 'video'
                  ? 'Public site displays: VIDEO (with poster thumbnail shown while loading). Switch Active Media Mode to Image to show a static photo instead.'
                  : 'Public site displays: STATIC IMAGE. Switch Active Media Mode to Video (or upload a video below) to play the hero video.'}
              </div>
            )}

            {/* Image & Video Replacement Controls */}
            {(sec.imageUrl !== undefined || sec.videoUrl !== undefined || sec.mediaType) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#242421]/10">
                <div className="space-y-2">
                  <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">
                    {sec.mediaType === 'video' ? 'Video Poster Image (Keeps Video Active)' : 'Section Image'}
                  </div>
                  {(sec.mediaType === 'video' ? sec.posterUrl || sec.imageUrl : sec.imageUrl) && (
                    <div className="aspect-[16/9] overflow-hidden border border-[#242421]/15 bg-[#141413]">
                      <ResolvedImage
                        src={sec.mediaType === 'video' ? sec.posterUrl || sec.imageUrl || '' : sec.imageUrl || ''}
                        alt={sec.label}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]">
                      <Upload className="w-3 h-3" />
                      <span>{sec.mediaType === 'video' ? 'Upload Poster' : 'Upload Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleDirectUpload(
                            { kind: sec.mediaType === 'video' ? 'section-poster' : 'section-image', sectionId: sec.id },
                            e.target.files?.[0]
                          )
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setPickerTarget({
                          kind: sec.mediaType === 'video' ? 'section-poster' : 'section-image',
                          sectionId: sec.id,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
                    >
                      <FolderOpen className="w-3 h-3" />
                      <span>Library</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">
                    Section Video (MP4 / WebM)
                  </div>
                  {sec.videoUrl && (
                    <div className="aspect-[16/9] overflow-hidden border border-[#242421]/15 bg-[#141413]">
                      <ResolvedVideo
                        src={sec.videoUrl}
                        poster={sec.posterUrl || sec.imageUrl}
                        autoPlay={false}
                        controls
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]">
                      <Upload className="w-3 h-3" />
                      <span>Upload Video</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm"
                        className="hidden"
                        onChange={(e) =>
                          handleDirectUpload({ kind: 'section-video', sectionId: sec.id }, e.target.files?.[0])
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setPickerTarget({ kind: 'section-video', sectionId: sec.id })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
                    >
                      <FolderOpen className="w-3 h-3" />
                      <span>Library</span>
                    </button>
                    {sec.videoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(sec.id, (s) => ({ ...s, mediaType: 'image', videoUrl: undefined }))
                        }
                        className="px-2.5 py-1.5 border border-red-500/40 text-red-600 font-mono-arch text-[10px] uppercase cursor-pointer"
                      >
                        Remove Video
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Blueprint-to-Reality Stage Images */}
            {sec.extraImages && sec.extraImages.length > 0 && (
              <div className="pt-3 border-t border-[#242421]/10">
                <div className="font-mono-arch text-[10px] uppercase text-[#77746E] mb-3">
                  Stage Images ({sec.extraImages.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {sec.extraImages.map((st, sIdx) => (
                    <div key={sIdx} className="border border-[#242421]/15 p-2.5 space-y-2">
                      <div className="aspect-[16/10] bg-[#141413] overflow-hidden">
                        <ResolvedImage src={st.url} alt={st.label} className="w-full h-full object-cover" />
                      </div>
                      <input
                        type="text"
                        value={st.label}
                        onChange={(e) =>
                          updateSection(sec.id, (s) => ({
                            ...s,
                            extraImages: s.extraImages?.map((ex, i) =>
                              i === sIdx ? { ...ex, label: e.target.value } : ex
                            ),
                          }))
                        }
                        className="w-full border border-[#242421]/20 px-2 py-1 text-xs"
                      />
                      <div className="flex gap-1.5">
                        <label className="flex-1 text-center px-2 py-1 border border-[#242421]/25 font-mono-arch text-[9px] uppercase cursor-pointer">
                          Upload
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleDirectUpload(
                                { kind: 'stage-image', sectionId: sec.id, stageIdx: sIdx },
                                e.target.files?.[0]
                              )
                            }
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setPickerTarget({ kind: 'stage-image', sectionId: sec.id, stageIdx: sIdx })
                          }
                          className="flex-1 px-2 py-1 border border-[#242421]/25 font-mono-arch text-[9px] uppercase cursor-pointer"
                        >
                          Library
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Services Page Visuals Editor */}
      {selectedPage === 'services' && (
        <div className="border border-[#242421]/25 p-5 space-y-4">
          <div className="font-mono-arch text-xs uppercase text-[#A78BFA]">
            Services Media &amp; Copy ({draft.services.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {draft.services.map((srv) => (
              <div key={srv.id} className="border border-[#242421]/15 p-4 space-y-3">
                <div className="aspect-[16/10] bg-[#141413] overflow-hidden">
                  {srv.videoUrl ? (
                    <ResolvedVideo src={srv.videoUrl} autoPlay={false} controls className="w-full h-full object-cover" />
                  ) : (
                    <ResolvedImage src={srv.image} alt={srv.title} className="w-full h-full object-cover" />
                  )}
                </div>
                <input
                  type="text"
                  value={srv.title}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      services: prev.services.map((s) =>
                        s.id === srv.id ? { ...s, title: e.target.value } : s
                      ),
                    }))
                  }
                  className="w-full border border-[#242421]/20 px-2.5 py-1.5 text-sm font-medium"
                />
                <textarea
                  rows={2}
                  value={srv.description}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      services: prev.services.map((s) =>
                        s.id === srv.id ? { ...s, description: e.target.value } : s
                      ),
                    }))
                  }
                  className="w-full border border-[#242421]/20 px-2.5 py-1.5 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <label className="px-2.5 py-1 border border-[#242421]/25 font-mono-arch text-[10px] uppercase cursor-pointer">
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleDirectUpload({ kind: 'service-image', serviceId: srv.id }, e.target.files?.[0])
                      }
                    />
                  </label>
                  <label className="px-2.5 py-1 border border-[#242421]/25 font-mono-arch text-[10px] uppercase cursor-pointer">
                    Upload Video
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) =>
                        handleDirectUpload({ kind: 'service-video', serviceId: srv.id }, e.target.files?.[0])
                      }
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setPickerTarget({ kind: 'service-image', serviceId: srv.id })}
                    className="px-2.5 py-1 border border-[#242421]/25 font-mono-arch text-[10px] uppercase cursor-pointer"
                  >
                    Library
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
