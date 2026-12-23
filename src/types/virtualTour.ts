export type TourStatus = 'draft' | 'published';
export type TourProjection = 'equirectangular' | 'cubemap';
export type HotspotType = 'navigation' | 'info';
export type HotspotIcon = 'arrow' | 'door' | 'stairs' | 'info' | 'material' | 'light';

export interface TourFloorPlanMarker {
  id: string;
  sceneId: string;
  label: string;
  x: number; // 0..100 percentage
  y: number; // 0..100 percentage
}

export interface TourFloorPlan {
  url: string;
  width: number;
  height: number;
  markers: TourFloorPlanMarker[];
}

export interface TourFloor {
  id: string;
  name: string;
  order: number;
  floorPlan: TourFloorPlan | null;
}

export interface TourPanorama {
  url: string;
  thumbUrl?: string;
  originalUrl?: string;
  width: number;
  height: number;
  size: number;
  processingStatus?: 'pending' | 'processing' | 'ready' | 'failed';
  validationNote?: string;
}

export interface TourHotspot {
  id: string;
  type: HotspotType;
  yaw: number;
  pitch: number;
  label: string;
  icon: HotspotIcon;
  targetSceneId?: string;
  infoTitle?: string;
  infoBody?: string;
  infoImage?: string;
}

export interface TourScene {
  id: string;
  floorId: string;
  title: string;
  order: number;
  projection: TourProjection;
  panorama: TourPanorama;
  thumbnail: string;
  initialView: {
    yaw: number;
    pitch: number;
    fov: number;
  };
  transition: 'fade' | 'zoom';
  hotspots: TourHotspot[];
}

export interface TourProcessingJob {
  id: string;
  assetKind: string;
  sceneId?: string;
  floorId?: string;
  fileName: string;
  width: number;
  height: number;
  size: number;
  status: string;
  validationStatus?: string;
  validationNote?: string;
  createdAt: string;
}

export interface VirtualTour {
  id: string;
  projectId: string;
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  location: string;
  category: string;
  coverImage: string;
  thumbnail: string;
  status: TourStatus;
  featured: boolean;
  isDemo?: boolean;
  startSceneId: string;
  seoTitle?: string;
  seoDescription?: string;
  floors: TourFloor[];
  scenes: TourScene[];
  processingJobs?: TourProcessingJob[];
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
}
