export type WalkthroughStatus = 'draft' | 'published';
export type WalkthroughSceneType = 'video' | 'panorama' | 'image' | 'model3d';
export type SpaceClassification = 'exterior' | 'interior';
export type WalkthroughHotspotIcon = 'arrow' | 'door' | 'stairs' | 'info' | 'material' | 'light';

export interface WalkthroughMainVideo {
  desktopUrl: string;
  mobileUrl: string;
  posterUrl: string;
  captionsUrl: string;
  durationSec: number;
  autoplay: boolean;
  muted: boolean;
  loop: boolean;
  defaultSpeed: number;
}

export interface WalkthroughChapter {
  id: string;
  title: string;
  description: string;
  classification: SpaceClassification;
  timestampSec: number;
  thumbnail: string;
  linkedSceneId?: string;
}

export interface WalkthroughHotspot {
  id: string;
  type: 'navigation' | 'info';
  label: string;
  icon: WalkthroughHotspotIcon;
  x: number; // 0..100 for still image overlays
  y: number;
  yaw?: number; // spherical coords for panorama scenes
  pitch?: number;
  timestampSec?: number; // video overlay trigger time
  targetSceneId?: string;
  description?: string;
  infoTitle?: string;
  infoBody?: string;
  infoImage?: string;
}

export interface WalkthroughFloorPlanMarker {
  id: string;
  sceneId: string;
  label: string;
  x: number;
  y: number;
}

export interface WalkthroughFloor {
  id: string;
  name: string;
  order: number;
  floorPlan: {
    url: string;
    width: number;
    height: number;
    markers: WalkthroughFloorPlanMarker[];
  } | null;
}

export interface WalkthroughScene {
  id: string;
  floorId: string;
  title: string;
  classification: SpaceClassification;
  type: WalkthroughSceneType;
  order: number;
  description: string;
  thumbnail: string;
  videoUrl?: string;
  posterUrl?: string;
  panoramaUrl?: string;
  panoramaWidth?: number;
  panoramaHeight?: number;
  imageUrl?: string;
  modelUrl?: string;
  hotspots: WalkthroughHotspot[];
}

export interface WalkthroughModelAsset {
  id: string;
  label: string;
  url: string;
  size: number;
  format: 'GLB' | 'GLTF';
  status: 'pending' | 'ready' | 'failed';
}

export interface WalkthroughProject {
  id: string;
  projectId: string;
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  location: string;
  category: string;
  designConcept?: string;
  coverImage: string;
  thumbnail: string;
  status: WalkthroughStatus;
  featured: boolean;
  isDemo?: boolean;
  verifiedArea?: string;
  verifiedFloors?: string;
  seoTitle?: string;
  seoDescription?: string;
  mainVideo: WalkthroughMainVideo;
  chapters: WalkthroughChapter[];
  floors: WalkthroughFloor[];
  scenes: WalkthroughScene[];
  models: WalkthroughModelAsset[];
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
}
