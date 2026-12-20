import { FileText, FolderOpen, HardDrive, Layers, Plus, Sparkles } from 'lucide-react';
import { CmsPageId, useCms } from '../../data/cmsStore';
import { useProjectStore } from '../../data/projectStore';

interface AdminDashboardProps {
  onNavigateTab: (tab: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function AdminDashboard({ onNavigateTab }: AdminDashboardProps) {
  const { draft, published, mediaLibrary, storageStats, activityLog, lastUpdatedAt, serverConnected } =
    useCms();
  const { projects, visibleProjects } = useProjectStore();

  const totalPages = (Object.keys(draft.pages) as CmsPageId[]).length;
  const hasDraftDiff = JSON.stringify(draft) !== JSON.stringify(published);
  const usagePct = Math.min(
    100,
    ((storageStats.usedBytes / Math.max(1, storageStats.quotaBytes)) * 100).toFixed(4) as unknown as number
  );

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-[#242421]/20 p-5">
          <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
            Published Projects
          </div>
          <div className="font-display text-4xl">
            {visibleProjects.length} <span className="text-lg text-[#77746E]">/ {projects.length}</span>
          </div>
        </div>

        <div className="border border-[#242421]/20 p-5">
          <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
            Media Assets
          </div>
          <div className="font-display text-4xl">{mediaLibrary.length}</div>
        </div>

        <div className="border border-[#242421]/20 p-5">
          <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
            Managed Pages
          </div>
          <div className="font-display text-4xl">{totalPages}</div>
        </div>

        <div className="border border-[#242421]/20 p-5">
          <div className="font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#77746E] mb-2">
            Draft Status
          </div>
          <div className="font-display text-2xl mt-1">
            {hasDraftDiff ? (
              <span className="text-[#A78BFA]">Unpublished Draft</span>
            ) : (
              <span>All Published</span>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="border border-[#242421]/20 p-6">
        <div className="font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-4">
          Quick Studio Actions
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab('pages')}
            className="flex items-center gap-2.5 px-4 py-3 bg-[#242421] text-[#F4F2ED] font-mono-arch text-xs uppercase tracking-[0.12em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Edit Page Content</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('media')}
            className="flex items-center gap-2.5 px-4 py-3 border border-[#242421]/25 font-mono-arch text-xs uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-[#A78BFA]" />
            <span>Upload Media</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('projects')}
            className="flex items-center gap-2.5 px-4 py-3 border border-[#242421]/25 font-mono-arch text-xs uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#A78BFA]" />
            <span>Manage Projects</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('animations')}
            className="flex items-center gap-2.5 px-4 py-3 border border-[#242421]/25 font-mono-arch text-xs uppercase tracking-[0.12em] hover:border-[#A78BFA] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#A78BFA]" />
            <span>Animation Controls</span>
          </button>
        </div>
      </div>

      {/* Storage & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-[#242421]/20 p-6">
          <div className="flex items-center gap-2 font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-4">
            <HardDrive className="w-4 h-4 text-[#A78BFA]" />
            <span>Hosting Storage (100 GB Plan)</span>
          </div>
          <div className="font-display text-3xl mb-2">
            {formatBytes(storageStats.usedBytes)}{' '}
            <span className="text-base text-[#77746E]">/ 100 GB</span>
          </div>
          <div className="w-full h-2 bg-[#242421]/15 overflow-hidden mb-3">
            <div className="h-full bg-[#A78BFA]" style={{ width: `${Math.max(1, usagePct)}%` }} />
          </div>
          <div className="font-mono-arch text-[11px] text-[#77746E] space-y-1">
            <div>Max single upload: {formatBytes(storageStats.maxUploadBytes)}</div>
            <div>Backend mode: {serverConnected ? 'Node CMS Server Active' : 'Browser Local Persistence'}</div>
            <div>Last updated: {lastUpdatedAt ? new Date(lastUpdatedAt).toLocaleString() : 'Default Studio'}</div>
          </div>
        </div>

        <div className="lg:col-span-7 border border-[#242421]/20 p-6">
          <div className="flex items-center gap-2 font-mono-arch text-xs uppercase tracking-[0.16em] text-[#77746E] mb-4">
            <Layers className="w-4 h-4 text-[#A78BFA]" />
            <span>Recent Administrator Activity</span>
          </div>
          {activityLog.length === 0 ? (
            <p className="text-sm text-[#77746E]">
              No server activity logged yet. Edits, uploads, and publishes will appear here.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {activityLog.slice(0, 8).map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242421]/10 pb-2 text-xs"
                >
                  <div>
                    <span className="font-mono-arch uppercase text-[10px] text-[#A78BFA] mr-2">
                      {entry.action}
                    </span>
                    <span>{entry.target}</span>
                  </div>
                  <span className="font-mono-arch text-[10px] text-[#77746E]">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
