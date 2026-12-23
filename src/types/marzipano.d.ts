declare module 'marzipano' {
  export interface Coords {
    yaw: number;
    pitch: number;
  }

  export interface RectilinearViewParams {
    yaw?: number;
    pitch?: number;
    fov?: number;
    roll?: number;
  }

  export interface HotspotHandle {
    destroy(): void;
    setPosition(coords: Coords): void;
  }

  export interface HotspotContainer {
    createHotspot(element: HTMLElement, coords: Coords, opts?: Record<string, unknown>): HotspotHandle;
    destroyHotspot(hotspot: HotspotHandle): void;
    listHotspots(): HotspotHandle[];
  }

  export class RectilinearView {
    static limit: {
      traditional(faceSize: number, maxVFov: number, maxHFov?: number): unknown;
    };
    constructor(params?: RectilinearViewParams, limiter?: unknown);
    yaw(): number;
    pitch(): number;
    fov(): number;
    setYaw(yaw: number): void;
    setPitch(pitch: number): void;
    setFov(fov: number): void;
    setParameters(params: RectilinearViewParams): void;
    parameters(): Required<RectilinearViewParams>;
    screenToCoordinates(screen: { x: number; y: number }): Coords | null;
    coordinatesToScreen(coords: Coords): { x: number; y: number } | null;
    offsetYaw(delta: number): void;
    offsetPitch(delta: number): void;
    offsetFov(delta: number): void;
  }

  export class EquirectGeometry {
    constructor(levelPropertiesList: Array<{ width: number }>);
  }

  export class CubeGeometry {
    constructor(levelPropertiesList: Array<{ tileSize: number; size: number; fallbackOnly?: boolean }>);
  }

  export class ImageUrlSource {
    static fromString(url: string, opts?: Record<string, unknown>): unknown;
  }

  export interface MarzipanoScene {
    switchTo(opts?: { transitionDuration?: number }, done?: () => void): void;
    view(): RectilinearView;
    hotspotContainer(): HotspotContainer;
    destroy(): void;
  }

  export class Viewer {
    constructor(
      domElement: HTMLElement,
      opts?: {
        controls?: { mouseViewMode?: string; scrollZoom?: boolean; pinchZoom?: boolean };
        stage?: { progressive?: boolean };
      }
    );
    createScene(opts: {
      source: unknown;
      geometry: EquirectGeometry | CubeGeometry;
      view: RectilinearView;
      pinFirstLevel?: boolean;
    }): MarzipanoScene;
    destroyScene(scene: MarzipanoScene): void;
    destroy(): void;
    updateSize(): void;
    lookTo(params: RectilinearViewParams, opts?: { transitionDuration?: number }): void;
    controls(): {
      disable(): void;
      enable(): void;
    };
  }

  const Marzipano: {
    Viewer: typeof Viewer;
    EquirectGeometry: typeof EquirectGeometry;
    CubeGeometry: typeof CubeGeometry;
    ImageUrlSource: typeof ImageUrlSource;
    RectilinearView: typeof RectilinearView;
  };
  export default Marzipano;
}
