import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { MediaAsset, useCms } from '../../data/cmsStore';
import { ResolvedImage } from '../ResolvedImage';
import { ResolvedVideo } from '../ResolvedVideo';

interface AdminMediaManagerProps {
  onSelectAsset?: (asset: MediaAsset) => void;
  filterType?: 'all' | 'image' | 'video' | 'model' | 'pdf';
}

const FOLDERS = ['all', 'videos', 'cinema', 'projects', 'renders', 'models', 'blueprints', 'general'];

async function optimizeImageFile(file: File, maxDim = 1920, quality = 0.84): Promise<{ file: File; width?: number; height?: number }> {
  // Preserve SVGs, animated GIFs, and already-compressed WebP files untouched
  if (
    !file.type.startsWith('image/') ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/gif' ||
    file.type === 'image/webp'
  ) {
    return { file };
  }
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ file, width: img.width, height: img.height });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve({ file, width, height });
            return;
          }
          const webpName = file.name.replace(/\.[^.]+$/, '.webp');
          resolve({
            file: new File([blob], webpName, { type: 'image/webp' }),
            width,
            height,
          });
        },
        'image/webp',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ file });
    };
    img.src = url;
  });
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminMediaManager({ onSelectAsset, filterType = 'all' }: AdminMediaManagerProps) {
  const {
    mediaLibrary,
    uploadMediaAsset,
    deleteMediaAsset,
    renameMediaAsset,
    replaceMediaEverywhere,
    findMediaUsage,
  } = useCms();

  const [folder, setFolder] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video' | 'model' | 'pdf'>(filterType);
  const [search, setSearch] = useState('');
  const [uploadFolder, setUploadFolder] = useState('general');
  const [optimizeImages, setOptimizeImages] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [replaceSourceUrl, setReplaceSourceUrl] = useState<string | null>(null);
  const [confirmDeleteAsset, setConfirmDeleteAsset] = useState<{ asset: MediaAsset; usage: string[] } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaLibrary.filter((m) => {
      if (folder !== 'all' && m.folder !== folder) return false;
      if (typeFilter === 'image' && !m.mimeType.startsWith('image/')) return false;
      if (typeFilter === 'video' && !m.mimeType.startsWith('video/')) return false;
      if (typeFilter === 'model' && !m.name.match(/\.(glb|gltf)$/i)) return false;
      if (typeFilter === 'pdf' && m.mimeType !== 'application/pdf') return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.folder.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [mediaLibrary, folder, typeFilter, search]);

  const handleMultiUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      let count = 0;
      const failures: string[] = [];
      for (const rawFile of Array.from(files)) {
        try {
          if (optimizeImages && rawFile.type.startsWith('image/')) {
            const { file, width, height } = await optimizeImageFile(rawFile);
            await uploadMediaAsset(file, uploadFolder, { width, height });
          } else {
            await uploadMediaAsset(rawFile, uploadFolder);
          }
          count += 1;
        } catch (err) {
          failures.push(`${rawFile.name}: ${err instanceof Error ? err.message : 'failed'}`);
        }
      }
      if (failures.length > 0) {
        setNotice(`Uploaded ${count}, failed ${failures.length} (${failures[0]})`);
      } else {
        setNotice(`Uploaded ${count} asset(s) to "${uploadFolder}".`);
      }
      setTimeout(() => setNotice(null), 5000);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteClick = async (asset: MediaAsset) => {
    const usage = findMediaUsage(asset.url);
    if (usage.length > 0) {
      setConfirmDeleteAsset({ asset, usage });
      return;
    }
    const res = await deleteMediaAsset(asset, false);
    if (!res.ok && res.error) {
      setConfirmDeleteAsset({ asset, usage: [res.error] });
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Bar */}
      <div className="border border-[#242421]/20 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-xs uppercase tracking-[0.12em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Uploading...' : 'Upload Files (Multi)'}</span>
            <input
              type="file"
              multiple
              accept="image/*,video/mp4,video/webm,.glb,.gltf,.pdf"
              className="hidden"
              onChange={(e) => handleMultiUpload(e.target.files)}
            />
          </label>

          <select
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            className="border border-[#242421]/25 bg-[#F4F2ED] px-3 py-2 font-mono-arch text-xs"
          >
            {FOLDERS.filter((f) => f !== 'all').map((f) => (
              <option key={f} value={f}>
                Folder: {f}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 font-mono-arch text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={optimizeImages}
              onChange={(e) => setOptimizeImages(e.target.checked)}
            />
            <span>Optimize Images (WebP)</span>
          </label>
        </div>

        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[#77746E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search media..."
            className="w-full border border-[#242421]/25 bg-transparent pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {replaceSourceUrl && (
        <div className="px-4 py-3 bg-[#242421] text-[#F4F2ED] font-mono-arch text-xs flex flex-wrap items-center justify-between gap-3">
          <span>
            <strong>Replace Everywhere Mode:</strong> Click any replacement asset below to swap{' '}
            <code className="text-[#A78BFA]">{replaceSourceUrl}</code> across all pages &amp; services.
          </span>
          <button
            type="button"
            onClick={() => setReplaceSourceUrl(null)}
            className="px-3 py-1 border border-[#F4F2ED]/30 uppercase cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {confirmDeleteAsset && (
        <div className="p-4 border border-red-500/50 bg-red-500/10 space-y-3">
          <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-red-700">
            <AlertTriangle className="w-4 h-4" />
            <span>Asset In Use — Confirm Deletion</span>
          </div>
          <p className="text-xs">
            <strong>{confirmDeleteAsset.asset.name}</strong> is currently used in:{' '}
            {confirmDeleteAsset.usage.join(' · ')}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await deleteMediaAsset(confirmDeleteAsset.asset, true);
                setConfirmDeleteAsset(null);
              }}
              className="px-3 py-1.5 bg-red-600 text-white font-mono-arch text-[10px] uppercase cursor-pointer"
            >
              Delete Anyway
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteAsset(null)}
              className="px-3 py-1.5 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Folder & Type Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FOLDERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolder(f)}
              className={`px-2.5 py-1 font-mono-arch text-[10px] uppercase border cursor-pointer ${
                folder === f ? 'bg-[#242421] text-[#F4F2ED] border-[#242421]' : 'border-[#242421]/20'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'image', 'video', 'model', 'pdf'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-2.5 py-1 font-mono-arch text-[10px] uppercase border cursor-pointer ${
                typeFilter === t ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA]' : 'border-[#242421]/20'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Asset Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((asset) => {
          const isImg = asset.mimeType.startsWith('image/');
          const isVid = asset.mimeType.startsWith('video/');
          const isModel = /\.(glb|gltf)$/i.test(asset.name);
          const usage = findMediaUsage(asset.url);

          return (
            <div key={asset.id} className="border border-[#242421]/20 p-3.5 flex flex-col justify-between bg-[#F4F2ED]">
              <div>
                <div className="aspect-[16/10] bg-[#141413] overflow-hidden mb-3 flex items-center justify-center relative">
                  {isImg ? (
                    <ResolvedImage src={asset.url} alt={asset.name} className="w-full h-full object-cover" />
                  ) : isVid ? (
                    <ResolvedVideo src={asset.url} autoPlay={false} controls className="w-full h-full object-cover" />
                  ) : isModel ? (
                    <div className="text-[#A78BFA] flex flex-col items-center gap-1 font-mono-arch text-[10px] uppercase">
                      <Layers className="w-8 h-8" />
                      <span>3D Model</span>
                    </div>
                  ) : (
                    <div className="text-[#F4F2ED] flex flex-col items-center gap-1 font-mono-arch text-[10px] uppercase">
                      <FileText className="w-8 h-8 text-[#A78BFA]" />
                      <span>Document</span>
                    </div>
                  )}
                  <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#0D0A16]/80 text-[#F4F2ED] font-mono-arch text-[9px] uppercase">
                    {isImg ? <ImageIcon className="w-3 h-3 inline mr-1" /> : isVid ? <Film className="w-3 h-3 inline mr-1" /> : null}
                    {asset.folder}
                  </span>
                </div>

                {renamingId === asset.id ? (
                  <div className="flex gap-1.5 mb-2">
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="flex-1 border border-[#242421]/30 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        renameMediaAsset(asset.id, renameValue);
                        setRenamingId(null);
                      }}
                      className="px-2 py-1 bg-[#242421] text-[#F4F2ED] text-[10px] font-mono-arch uppercase cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="font-mono-arch text-xs font-bold truncate mb-1" title={asset.name}>
                    {asset.name}
                  </div>
                )}

                <div className="font-mono-arch text-[10px] text-[#77746E] mb-2">
                  {formatSize(asset.size)}
                  {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                  {asset.isBuiltIn ? ' · Built-in' : ''}
                </div>

                {usage.length > 0 && (
                  <div className="font-mono-arch text-[9px] text-[#A78BFA] mb-2 truncate" title={usage.join(', ')}>
                    Used in: {usage.join(', ')}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#242421]/10">
                {onSelectAsset && (
                  <button
                    type="button"
                    onClick={() => onSelectAsset(asset)}
                    className="flex-1 px-2.5 py-1.5 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase font-bold cursor-pointer"
                  >
                    Use This
                  </button>
                )}

                {replaceSourceUrl && replaceSourceUrl !== asset.url && (
                  <button
                    type="button"
                    onClick={() => {
                      replaceMediaEverywhere(replaceSourceUrl, asset.url);
                      setReplaceSourceUrl(null);
                      setNotice(`Replaced asset everywhere with ${asset.name}`);
                    }}
                    className="flex-1 px-2.5 py-1.5 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[10px] uppercase cursor-pointer"
                  >
                    Replace With This
                  </button>
                )}

                {!onSelectAsset && (
                  <button
                    type="button"
                    onClick={() => setReplaceSourceUrl(asset.url)}
                    className="px-2 py-1.5 border border-[#242421]/25 font-mono-arch text-[10px] uppercase hover:border-[#A78BFA] cursor-pointer"
                    title="Replace everywhere this asset is used"
                  >
                    <RefreshCw className="w-3 h-3 inline mr-1" />
                    Replace
                  </button>
                )}

                {!asset.isBuiltIn && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(asset.id);
                        setRenameValue(asset.name);
                      }}
                      className="p-1.5 border border-[#242421]/25 cursor-pointer"
                      aria-label="Rename"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(asset)}
                      className="p-1.5 border border-red-500/40 text-red-600 cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
