import { safeParseJson, secureFetch } from './security';

export interface PanoramaValidationResult {
  width: number;
  height: number;
  aspectRatio: number;
  isEquirectangular: boolean;
  warning: string | null;
  error: string | null;
}

export interface UploadedTourMedia {
  url: string;
  mimeType: string;
  width: number;
  height: number;
  aspectRatio: number | null;
  size: number;
  validationStatus: 'ok' | 'warning';
  validationNote: string | null;
  thumbUrl?: string;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file in browser.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    } catch {
      resolve(null);
    }
  });
}

export async function inspectAndOptimizePanorama(
  file: File,
  projection: 'equirectangular' | 'cubemap' = 'equirectangular'
): Promise<{
  validation: PanoramaValidationResult;
  optimizedFile: File;
  thumbFile: File | null;
}> {
  const img = await loadImageElement(file);
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const aspectRatio = Number((width / Math.max(1, height)).toFixed(2));

  let error: string | null = null;
  let warning: string | null = null;
  const isEquirectangular = aspectRatio >= 1.85 && aspectRatio <= 2.15;

  if (projection === 'equirectangular' && !isEquirectangular) {
    error = `Equirectangular 360° panoramas require a 2:1 aspect ratio. This image is ${width}×${height} (${aspectRatio}:1).`;
  } else if (width < 1024) {
    warning = `Low resolution (${width}×${height}). At least 2048×1024 is recommended for crisp viewing.`;
  }

  let optimizedFile = file;
  let thumbFile: File | null = null;

  // Client-side resize caps huge panoramas to 4096×2048 so mobile/low-end GPUs render smoothly
  const MAX_WIDTH = 4096;
  const shouldResize = width > MAX_WIDTH || file.size > 6 * 1024 * 1024;
  if (!error && shouldResize) {
    const scale = Math.min(1, MAX_WIDTH / Math.max(1, width));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.86);
      const blob = webpBlob && webpBlob.type === 'image/webp'
        ? webpBlob
        : await canvasToBlob(canvas, 'image/jpeg', 0.88);
      if (blob && blob.size < file.size) {
        const ext = blob.type === 'image/webp' ? '.webp' : '.jpg';
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'panorama';
        optimizedFile = new File([blob], `${baseName}${ext}`, { type: blob.type });
      }
    }
  }

  // Generate lightweight 480px thumbnail for room selector & progressive preview
  if (!error) {
    const tw = Math.min(480, width);
    const th = Math.max(1, Math.round((tw / Math.max(1, width)) * height));
    const tCanvas = document.createElement('canvas');
    tCanvas.width = tw;
    tCanvas.height = th;
    const tCtx = tCanvas.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(img, 0, 0, tw, th);
      const tBlob =
        (await canvasToBlob(tCanvas, 'image/webp', 0.78)) ||
        (await canvasToBlob(tCanvas, 'image/jpeg', 0.8));
      if (tBlob) {
        const ext = tBlob.type === 'image/webp' ? '.webp' : '.jpg';
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'thumb';
        thumbFile = new File([tBlob], `${baseName}-thumb${ext}`, { type: tBlob.type });
      }
    }
  }

  return {
    validation: { width, height, aspectRatio, isEquirectangular, warning, error },
    optimizedFile,
    thumbFile,
  };
}

export async function uploadTourMediaFile(
  tourId: string,
  file: File,
  opts: {
    assetKind: 'panorama' | 'thumbnail' | 'floorplan' | 'cover' | 'hotspot-image';
    projection?: 'equirectangular' | 'cubemap';
    sceneId?: string;
    floorId?: string;
  }
): Promise<UploadedTourMedia> {
  const res = await secureFetch(`/api/virtual-tours/${encodeURIComponent(tourId)}/media`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
      'X-Asset-Kind': opts.assetKind,
      'X-Projection': opts.projection || 'equirectangular',
      'X-Scene-Id': opts.sceneId || '',
      'X-Floor-Id': opts.floorId || '',
    },
    body: file,
  });
  const json = await safeParseJson<UploadedTourMedia & { error?: string }>(res);
  if (!res.ok || !json?.url) {
    throw new Error(json?.error || `Upload failed (${res.status})`);
  }
  return json;
}
