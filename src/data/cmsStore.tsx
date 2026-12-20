import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  ASK_PHILOSOPHY_PILLARS,
  ASK_PROCESS_STAGES,
  ASK_SERVICES,
  ASK_STUDIO,
} from './askStudioData';
import { saveMediaFile } from '../lib/mediaStorage';

export type CmsPageId =
  | 'home'
  | 'studio'
  | 'services'
  | 'projects'
  | 'locations'
  | 'models'
  | 'blueprints'
  | 'contact';

export type SectionType =
  | 'hero'
  | 'intro'
  | 'vision'
  | 'blueprint-stages'
  | 'page-header'
  | 'editorial-media'
  | 'fullscreen-media'
  | 'cta-banner';

export interface CmsButton {
  label: string;
  link: string;
}

export interface CmsSection {
  id: string;
  type: SectionType;
  label: string;
  visible: boolean;
  locked?: boolean;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  body?: string;
  background?: string;
  textColor?: string;
  spacing?: 'compact' | 'normal' | 'spacious';
  mediaType?: 'image' | 'video';
  imageUrl?: string;
  mobileImageUrl?: string;
  videoUrl?: string;
  mobileVideoUrl?: string;
  posterUrl?: string;
  scrimOpacity?: number;
  buttons?: CmsButton[];
  extraImages?: { label: string; caption: string; url: string }[];
}

export interface CmsServiceItem {
  id: string;
  index: string;
  title: string;
  description: string;
  capabilities: string[];
  image: string;
  videoUrl?: string;
}

export interface AnimationSettings {
  scrollTriggered: boolean;
  fadeAnimations: boolean;
  imageReveals: boolean;
  textReveals: boolean;
  parallax: boolean;
  parallaxIntensity: number;
  scrollScrub: boolean;
  videoAutoplay: boolean;
  videoMuted: boolean;
  videoLoop: boolean;
  durationMultiplier: number;
  delayMs: number;
  transitionSpeedMs: number;
  sectionTransitions: boolean;
}

export interface DesignSettings {
  logoText: string;
  logoItalic: string;
  logoImageUrl: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  bgWarm: string;
  bgStone: string;
  inkCharcoal: string;
  accentPurple: string;
  sectionSpacing: 'compact' | 'normal' | 'spacious';
  buttonRadius: '0px' | '4px' | '9999px';
  showLoadingScreen: boolean;
  showFooter: boolean;
}

export interface ModelViewerDefaults {
  enableRotate: boolean;
  enableZoom: boolean;
  enablePan: boolean;
  defaultCameraPreset: 'aerial' | 'elevation' | 'courtyard' | 'top' | 'street';
  autoLoadHighQuality: boolean;
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  folder: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  uploadedAt: string;
  isBuiltIn?: boolean;
}

export interface CmsRevision {
  id: string;
  timestamp: string;
  actor: string;
  summary: string;
  snapshot: CmsSnapshot;
}

export interface CmsActivity {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
}

export interface CmsSnapshot {
  pages: Record<CmsPageId, CmsSection[]>;
  services: CmsServiceItem[];
  philosophy: typeof ASK_PHILOSOPHY_PILLARS;
  processStages: typeof ASK_PROCESS_STAGES;
  studioInfo: typeof ASK_STUDIO;
  animations: AnimationSettings;
  design: DesignSettings;
  modelDefaults: ModelViewerDefaults;
}

export const DEFAULT_CMS_SNAPSHOT: CmsSnapshot = {
  pages: {
    home: [
      {
        id: 'home-hero',
        type: 'hero',
        label: 'Hero Showcase (Video & Headline)',
        visible: true,
        locked: true,
        eyebrow: ASK_STUDIO.locations,
        heading: 'Architecture Designed Around Life.',
        subheading:
          'Residential & commercial architecture, 3D visualisation, and structural planning — established 2020.',
        mediaType: 'video',
        videoUrl: '/assets/video/hero-d5-medium.mp4',
        mobileVideoUrl: '/assets/video/hero-d5-low.mp4',
        posterUrl: '/assets/cinema/proto-hero-pool.webp',
        imageUrl: '/assets/cinema/proto-hero-pool.webp',
        scrimOpacity: 0.16,
        spacing: 'normal',
        buttons: [
          { label: 'Explore Projects →', link: '/projects' },
          { label: 'Contact', link: '/contact' },
        ],
      },
      {
        id: 'home-studio-intro',
        type: 'intro',
        label: '01 — Studio Introduction',
        visible: true,
        locked: true,
        eyebrow: '01 — Studio Introduction',
        heading: 'ASK Architectural Studio was established in 2020 around functional design.',
        body: 'Working across residential architecture, commercial design, architectural planning, structural planning, and 3D architectural visualisation, ASK Architectural Studio pairs clear floor plans with articulated 3D elevations.',
        mediaType: 'image',
        imageUrl: '/assets/projects/gautham-residence.webp',
        background: '#F4F2ED',
        spacing: 'normal',
        buttons: [{ label: 'About the Studio →', link: '/studio' }],
      },
      {
        id: 'home-vision-scene',
        type: 'vision',
        label: 'Pinned Vision & Oculus Scene',
        visible: true,
        locked: true,
        eyebrow: 'ASK ARCHITECTURAL STUDIO',
        heading: 'Thoughtful Planning · Structural Clarity · 3D Visualisation',
        body: 'Choreographed daylight, structural honesty, and spatial calm.',
        mediaType: 'image',
        imageUrl: '/assets/cinema/proto-oculus.webp',
        videoUrl: '/assets/video/chapter-courtyard.mp4',
        background: '#242421',
        spacing: 'normal',
      },
      {
        id: 'home-blueprint-stages',
        type: 'blueprint-stages',
        label: 'Blueprint-to-Reality Stages',
        visible: true,
        locked: true,
        eyebrow: 'Design / Delivery Approach',
        heading: 'Blueprint-to-Reality Transformation',
        body: 'Short narrative supported by process imagery, sketches, models or material details.',
        background: '#141413',
        spacing: 'normal',
        extraImages: [
          {
            label: 'Architectural Sketch',
            caption: 'Early spatial massing and circulation diagram.',
            url: '/assets/floorplans/indore-ground-floor.svg',
          },
          {
            label: 'Technical Blueprint',
            caption: 'Coordinated level geometry and structural grid.',
            url: '/assets/floorplans/indore-first-floor.svg',
          },
          {
            label: 'Structural Envelope',
            caption: 'Cantilevered slab and daylight aperture study.',
            url: '/assets/cinema/proto-canopy.webp',
          },
          {
            label: 'Realistic Visualization',
            caption: 'Calibrated daylight, atmosphere, and material surface.',
            url: '/assets/d5/d5-golden-aerial.webp',
          },
        ],
      },
    ],
    studio: [
      {
        id: 'studio-header',
        type: 'page-header',
        label: 'Studio Header & Hero Panorama',
        visible: true,
        locked: true,
        eyebrow: `Est. ${ASK_STUDIO.established} · ${ASK_STUDIO.industry}`,
        heading: 'ASK Architectural Studio',
        subheading:
          'An architecture and design practice established in 2020, associated with Dhar, Madhya Pradesh, and delivering residential and commercial projects across Bilaspur, Chhattisgarh.',
        mediaType: 'image',
        imageUrl: '/assets/d5/d5-oval-courtyard.webp',
        spacing: 'normal',
      },
    ],
    services: [
      {
        id: 'services-header',
        type: 'page-header',
        label: 'Services Overview Header',
        visible: true,
        locked: true,
        eyebrow: 'Practice Capabilities',
        heading: 'Architectural Services',
        subheading:
          'ASK Architectural Studio offers architectural design, residential and commercial planning, 3D architectural visualisation, structural planning, floor plans, and Vastu-oriented residential planning where applicable.',
        spacing: 'normal',
      },
    ],
    projects: [
      {
        id: 'projects-header',
        type: 'page-header',
        label: 'Projects Archive Header',
        visible: true,
        locked: true,
        eyebrow: 'Portfolio Archive',
        heading: 'Selected Projects',
        subheading:
          'Residential, commercial, residential complex, and bungalow commissions. Representative architectural visuals are displayed where project-specific photographs are pending.',
        spacing: 'normal',
      },
    ],
    locations: [
      {
        id: 'locations-header',
        type: 'page-header',
        label: 'Locations Directory Header',
        visible: true,
        locked: true,
        eyebrow: 'Geographic Directory · Spatial Index',
        heading: 'Project Locations',
        subheading:
          "Explore ASK Architectural Studio commissions plotted across Bilaspur and central India. Select any architectural marker to inspect site context, launch Google Maps directions, or jump directly to the project's 3D model and blueprint set.",
        spacing: 'normal',
      },
    ],
    models: [
      {
        id: 'models-header',
        type: 'page-header',
        label: '3D Models Gallery Header',
        visible: true,
        locked: true,
        eyebrow: 'Interactive Spatial Gallery · GLB / GLTF',
        heading: 'Project 3D Models',
        subheading:
          "Orbit, zoom, and pan through ASK Architectural Studio's 3D massing studies. Models are lazy-loaded individually on demand; high-resolution geometry is fetched only when requested.",
        spacing: 'normal',
      },
    ],
    blueprints: [
      {
        id: 'blueprints-header',
        type: 'page-header',
        label: 'Blueprints Library Header',
        visible: true,
        locked: true,
        eyebrow: 'Technical Drawing Archive · PDF / PNG / JPG',
        heading: 'Architectural Blueprints',
        subheading:
          'Browse coordinated floor plans, elevations, sections, site plans, structural drawings, and MEP layouts organized by project. Pan, zoom, and inspect sheets with controlled studio distribution.',
        spacing: 'normal',
      },
    ],
    contact: [
      {
        id: 'contact-header',
        type: 'page-header',
        label: 'Contact Page Header',
        visible: true,
        locked: true,
        eyebrow: 'Project Enquiries',
        heading: 'Contact ASK Architectural Studio',
        subheading:
          'Share your plot location, project category, and planning requirements to start a conversation.',
        spacing: 'normal',
      },
    ],
  },
  services: ASK_SERVICES,
  philosophy: ASK_PHILOSOPHY_PILLARS,
  processStages: ASK_PROCESS_STAGES,
  studioInfo: ASK_STUDIO,
  animations: {
    scrollTriggered: true,
    fadeAnimations: true,
    imageReveals: true,
    textReveals: true,
    parallax: true,
    parallaxIntensity: 1,
    scrollScrub: true,
    videoAutoplay: true,
    videoMuted: true,
    videoLoop: true,
    durationMultiplier: 1,
    delayMs: 0,
    transitionSpeedMs: 600,
    sectionTransitions: true,
  },
  design: {
    logoText: 'ASK',
    logoItalic: 'Architectural Studio',
    logoImageUrl: '',
    displayFont: 'Instrument Serif',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'Space Mono',
    bgWarm: '#F4F2ED',
    bgStone: '#D9D5CD',
    inkCharcoal: '#242421',
    accentPurple: '#A78BFA',
    sectionSpacing: 'normal',
    buttonRadius: '0px',
    showLoadingScreen: true,
    showFooter: true,
  },
  modelDefaults: {
    enableRotate: true,
    enableZoom: true,
    enablePan: true,
    defaultCameraPreset: 'aerial',
    autoLoadHighQuality: false,
  },
};

export const BUILTIN_MEDIA_ASSETS: MediaAsset[] = [
  { id: 'builtin-v1', name: 'hero-d5-medium.mp4', url: '/assets/video/hero-d5-medium.mp4', folder: 'videos', mimeType: 'video/mp4', size: 4200000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-v2', name: 'hero-d5-low.mp4', url: '/assets/video/hero-d5-low.mp4', folder: 'videos', mimeType: 'video/mp4', size: 2100000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-v3', name: 'chapter-courtyard.mp4', url: '/assets/video/chapter-courtyard.mp4', folder: 'videos', mimeType: 'video/mp4', size: 3100000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-v4', name: 'chapter-interior.mp4', url: '/assets/video/chapter-interior.mp4', folder: 'videos', mimeType: 'video/mp4', size: 2900000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-v5', name: 'chapter-twilight.mp4', url: '/assets/video/chapter-twilight.mp4', folder: 'videos', mimeType: 'video/mp4', size: 2800000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i1', name: 'proto-hero-pool.webp', url: '/assets/cinema/proto-hero-pool.webp', folder: 'cinema', mimeType: 'image/webp', size: 240000, width: 1920, height: 1080, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i2', name: 'proto-oculus.webp', url: '/assets/cinema/proto-oculus.webp', folder: 'cinema', mimeType: 'image/webp', size: 210000, width: 1920, height: 1080, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i3', name: 'proto-canopy.webp', url: '/assets/cinema/proto-canopy.webp', folder: 'cinema', mimeType: 'image/webp', size: 195000, width: 1920, height: 1080, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i4', name: 'hero-cantilever-pool.webp', url: '/assets/cinema/hero-cantilever-pool.webp', folder: 'cinema', mimeType: 'image/webp', size: 280000, width: 1920, height: 1080, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i5', name: 'hero-sunlit-ridge.webp', url: '/assets/cinema/hero-sunlit-ridge.webp', folder: 'cinema', mimeType: 'image/webp', size: 260000, width: 1920, height: 1080, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i6', name: 'gautham-residence.webp', url: '/assets/projects/gautham-residence.webp', folder: 'projects', mimeType: 'image/webp', size: 230000, width: 1600, height: 1000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i7', name: 'd5-oval-courtyard.webp', url: '/assets/d5/d5-oval-courtyard.webp', folder: 'renders', mimeType: 'image/webp', size: 250000, width: 1920, height: 1080, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-i8', name: 'd5-golden-aerial.webp', url: '/assets/d5/d5-golden-aerial.webp', folder: 'renders', mimeType: 'image/webp', size: 270000, width: 1920, height: 1080, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-m1', name: 'cantilever-villa-levels.glb', url: '/assets/models/cantilever-villa-levels.glb', folder: 'models', mimeType: 'model/gltf-binary', size: 1200000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-m2', name: 'indore-courtyard-pavilion.glb', url: '/assets/models/indore-courtyard-pavilion.glb', folder: 'models', mimeType: 'model/gltf-binary', size: 1400000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-b1', name: 'ask-floor-plan.pdf', url: '/assets/blueprints/ask-floor-plan.pdf', folder: 'blueprints', mimeType: 'application/pdf', size: 18000, uploadedAt: '2026-01-01', isBuiltIn: true },
  { id: 'builtin-b2', name: 'indore-ground-floor.svg', url: '/assets/floorplans/indore-ground-floor.svg', folder: 'blueprints', mimeType: 'image/svg+xml', size: 24000, uploadedAt: '2026-01-01', isBuiltIn: true },
];

const DRAFT_KEY = 'ask_cms_draft_v1';
const PUB_KEY = 'ask_cms_published_v1';
const MEDIA_KEY = 'ask_cms_media_v1';
const REV_KEY = 'ask_cms_revisions_v1';

interface CmsContextValue {
  /** Active snapshot shown on public pages (published, or draft if previewMode is on) */
  activeSnapshot: CmsSnapshot;
  draft: CmsSnapshot;
  published: CmsSnapshot;
  previewMode: boolean;
  setPreviewMode: (val: boolean) => void;
  serverConnected: boolean;
  lastUpdatedAt: string | null;
  revisions: CmsRevision[];
  activityLog: CmsActivity[];
  mediaLibrary: MediaAsset[];
  storageStats: { usedBytes: number; quotaBytes: number; maxUploadBytes: number };
  updateDraft: (updater: (prev: CmsSnapshot) => CmsSnapshot, activityLabel?: string) => void;
  publishChanges: (summary?: string) => Promise<void>;
  revertToRevision: (revisionId: string) => Promise<void>;
  uploadMediaAsset: (file: File, folder?: string, dims?: { width?: number; height?: number }) => Promise<MediaAsset>;
  deleteMediaAsset: (asset: MediaAsset, force?: boolean) => Promise<{ ok: boolean; error?: string }>;
  renameMediaAsset: (id: string, name: string, folder?: string) => Promise<void>;
  replaceMediaEverywhere: (oldUrl: string, newUrl: string) => void;
  findMediaUsage: (url: string) => string[];
  refreshFromServer: () => Promise<void>;
}

const CmsContext = createContext<CmsContextValue>({} as CmsContextValue);

export function useCms() {
  return useContext(CmsContext);
}

function loadLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function CmsStoreProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<CmsSnapshot>(() =>
    loadLocal(DRAFT_KEY, DEFAULT_CMS_SNAPSHOT)
  );
  const [published, setPublished] = useState<CmsSnapshot>(() =>
    loadLocal(PUB_KEY, DEFAULT_CMS_SNAPSHOT)
  );
  const [previewMode, setPreviewMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem('ask_cms_preview') === '1';
  });
  const [serverConnected, setServerConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<CmsRevision[]>(() => loadLocal(REV_KEY, []));
  const [activityLog, setActivityLog] = useState<CmsActivity[]>([]);
  const [uploadedMedia, setUploadedMedia] = useState<MediaAsset[]>(() =>
    loadLocal(MEDIA_KEY, [])
  );
  const [storageStats, setStorageStats] = useState({
    usedBytes: 0,
    quotaBytes: 100 * 1024 * 1024 * 1024,
    maxUploadBytes: 500 * 1024 * 1024,
  });

  const refreshFromServer = useCallback(async () => {
    try {
      const pubRes = await fetch('/api/cms/public');
      if (pubRes.ok) {
        setServerConnected(true);
        const pubJson = await pubRes.json();
        if (pubJson.published) {
          setPublished(pubJson.published);
          setLastUpdatedAt(pubJson.updatedAt || null);
        }
      }
      const isAdminRoute =
        typeof window !== 'undefined' && window.location.pathname.includes('/admin');
      if (isAdminRoute) {
        const adminRes = await fetch('/api/cms/admin');
        if (adminRes.ok) {
          const adminJson = await adminRes.json();
          if (adminJson.draft) setDraft(adminJson.draft);
          if (adminJson.published) setPublished(adminJson.published);
          if (adminJson.revisions) setRevisions(adminJson.revisions);
          if (adminJson.activityLog) setActivityLog(adminJson.activityLog);
          if (adminJson.media) setUploadedMedia(adminJson.media);
          if (adminJson.storage) setStorageStats(adminJson.storage);
          setLastUpdatedAt(adminJson.updatedAt || null);
        }
      }
    } catch {
      setServerConnected(false);
    }
  }, []);

  useEffect(() => {
    refreshFromServer();
  }, [refreshFromServer]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      window.localStorage.setItem(PUB_KEY, JSON.stringify(published));
      window.localStorage.setItem(MEDIA_KEY, JSON.stringify(uploadedMedia));
      window.localStorage.setItem(REV_KEY, JSON.stringify(revisions));
    } catch {
      // ignore storage errors
    }
  }, [draft, published, uploadedMedia, revisions]);

  const handleSetPreviewMode = useCallback((val: boolean) => {
    setPreviewMode(val);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('ask_cms_preview', val ? '1' : '0');
    }
  }, []);

  const activeSnapshot = previewMode ? draft : published;

  // Apply global design CSS variables live
  useEffect(() => {
    const root = document.documentElement;
    const d = activeSnapshot.design;
    if (!root.classList.contains('dark')) {
      root.style.setProperty('--bg-warm', d.bgWarm);
      root.style.setProperty('--bg-stone', d.bgStone);
      root.style.setProperty('--ink-charcoal', d.inkCharcoal);
    }
    root.style.setProperty('--accent-purple', d.accentPurple);
  }, [activeSnapshot.design]);

  const updateDraft = useCallback(
    (updater: (prev: CmsSnapshot) => CmsSnapshot, activityLabel?: string) => {
      setDraft((prev) => {
        const next = updater(prev);
        if (serverConnected) {
          fetch('/api/cms/draft', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ draft: next, summary: activityLabel }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
              if (json?.updatedAt) setLastUpdatedAt(json.updatedAt);
              if (json?.activityLog) setActivityLog(json.activityLog);
            })
            .catch(() => {});
        }
        return next;
      });
    },
    [serverConnected]
  );

  const publishChanges = useCallback(
    async (summary = 'Published studio updates') => {
      setPublished(draft);
      const now = new Date().toISOString();
      setLastUpdatedAt(now);
      if (serverConnected) {
        const res = await fetch('/api/cms/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ snapshot: draft, summary }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json.revisions) setRevisions(json.revisions);
          if (json.activityLog) setActivityLog(json.activityLog);
          return;
        }
      }
      const localRev: CmsRevision = {
        id: `rev-${Date.now()}`,
        timestamp: now,
        actor: 'Studio Admin',
        summary,
        snapshot: draft,
      };
      setRevisions((prev) => [localRev, ...prev].slice(0, 20));
    },
    [draft, serverConnected]
  );

  const revertToRevision = useCallback(
    async (revisionId: string) => {
      const target = revisions.find((r) => r.id === revisionId);
      if (!target) return;
      setDraft(target.snapshot);
      setPublished(target.snapshot);
      if (serverConnected) {
        await fetch('/api/cms/revert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revisionId }),
        });
        await refreshFromServer();
      }
    },
    [revisions, serverConnected, refreshFromServer]
  );

  const uploadMediaAsset = useCallback(
    async (
      file: File,
      folder = 'general',
      dims?: { width?: number; height?: number }
    ): Promise<MediaAsset> => {
      if (serverConnected) {
        const res = await fetch('/api/media/upload', {
          method: 'PUT',
          headers: {
            'X-File-Name': encodeURIComponent(file.name),
            'X-Folder': folder,
            'X-Mime-Type': file.type || 'application/octet-stream',
            'X-Width': String(dims?.width || ''),
            'X-Height': String(dims?.height || ''),
          },
          body: file,
        });
        if (res.ok) {
          const json = await res.json();
          setUploadedMedia((prev) => [json.item, ...prev]);
          if (json.storage) setStorageStats(json.storage);
          return json.item as MediaAsset;
        }
      }
      const idbUrl = await saveMediaFile(file);
      const localAsset: MediaAsset = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        url: idbUrl,
        folder,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        width: dims?.width,
        height: dims?.height,
        uploadedAt: new Date().toISOString(),
      };
      setUploadedMedia((prev) => [localAsset, ...prev]);
      return localAsset;
    },
    [serverConnected]
  );

  const findMediaUsage = useCallback(
    (url: string): string[] => {
      const places: string[] = [];
      (Object.keys(draft.pages) as CmsPageId[]).forEach((pageId) => {
        draft.pages[pageId].forEach((sec) => {
          if (
            sec.imageUrl === url ||
            sec.videoUrl === url ||
            sec.mobileVideoUrl === url ||
            sec.posterUrl === url ||
            sec.extraImages?.some((e) => e.url === url)
          ) {
            places.push(`${pageId.toUpperCase()} -> ${sec.label}`);
          }
        });
      });
      draft.services.forEach((srv) => {
        if (srv.image === url || srv.videoUrl === url) {
          places.push(`Service -> ${srv.title}`);
        }
      });
      return places;
    },
    [draft]
  );

  const deleteMediaAsset = useCallback(
    async (asset: MediaAsset, force = false): Promise<{ ok: boolean; error?: string }> => {
      const used = findMediaUsage(asset.url);
      if (used.length > 0 && !force) {
        return { ok: false, error: `In use at: ${used.join(', ')}` };
      }
      if (serverConnected && !asset.isBuiltIn && !asset.url.startsWith('idb://')) {
        const res = await fetch(`/api/media/${asset.id}?force=${force ? 'true' : 'false'}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          return { ok: false, error: j.error || 'Delete failed' };
        }
        const j = await res.json().catch(() => ({}));
        if (j.storage) setStorageStats(j.storage);
      }
      setUploadedMedia((prev) => prev.filter((m) => m.id !== asset.id));
      return { ok: true };
    },
    [findMediaUsage, serverConnected]
  );

  const renameMediaAsset = useCallback(
    async (id: string, name: string, folder?: string) => {
      if (serverConnected) {
        await fetch(`/api/media/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, folder }),
        }).catch(() => {});
      }
      setUploadedMedia((prev) =>
        prev.map((m) => (m.id === id ? { ...m, name, folder: folder || m.folder } : m))
      );
    },
    [serverConnected]
  );

  const replaceMediaEverywhere = useCallback(
    (oldUrl: string, newUrl: string) => {
      if (!oldUrl || !newUrl) return;
      updateDraft((prev) => {
        const nextPages = { ...prev.pages };
        (Object.keys(nextPages) as CmsPageId[]).forEach((pid) => {
          nextPages[pid] = nextPages[pid].map((sec) => ({
            ...sec,
            imageUrl: sec.imageUrl === oldUrl ? newUrl : sec.imageUrl,
            videoUrl: sec.videoUrl === oldUrl ? newUrl : sec.videoUrl,
            mobileVideoUrl: sec.mobileVideoUrl === oldUrl ? newUrl : sec.mobileVideoUrl,
            posterUrl: sec.posterUrl === oldUrl ? newUrl : sec.posterUrl,
            extraImages: sec.extraImages?.map((ex) =>
              ex.url === oldUrl ? { ...ex, url: newUrl } : ex
            ),
          }));
        });
        return {
          ...prev,
          pages: nextPages,
          services: prev.services.map((s) => ({
            ...s,
            image: s.image === oldUrl ? newUrl : s.image,
            videoUrl: s.videoUrl === oldUrl ? newUrl : s.videoUrl,
          })),
        };
      }, `Replaced asset ${oldUrl} everywhere`);
    },
    [updateDraft]
  );

  const mediaLibrary = useMemo(
    () => [...uploadedMedia, ...BUILTIN_MEDIA_ASSETS],
    [uploadedMedia]
  );

  return (
    <CmsContext.Provider
      value={{
        activeSnapshot,
        draft,
        published,
        previewMode,
        setPreviewMode: handleSetPreviewMode,
        serverConnected,
        lastUpdatedAt,
        revisions,
        activityLog,
        mediaLibrary,
        storageStats,
        updateDraft,
        publishChanges,
        revertToRevision,
        uploadMediaAsset,
        deleteMediaAsset,
        renameMediaAsset,
        replaceMediaEverywhere,
        findMediaUsage,
        refreshFromServer,
      }}
    >
      {children}
    </CmsContext.Provider>
  );
}
