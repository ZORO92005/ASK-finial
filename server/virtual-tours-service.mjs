import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readJson, resolveSafeChildPath, writeJsonAtomic } from './security-utils.mjs';

export function parseImageDimensions(buf, ext) {
  try {
    if (!Buffer.isBuffer(buf) || buf.length < 24) return null;
    if (ext === '.png') {
      if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        const width = buf.readUInt32BE(16);
        const height = buf.readUInt32BE(20);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      return null;
    }
    if (ext === '.webp') {
      if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
        return null;
      }
      const chunk = buf.subarray(12, 16).toString('ascii');
      if (chunk === 'VP8X' && buf.length >= 30) {
        return {
          width: 1 + buf.readUIntLE(24, 3),
          height: 1 + buf.readUIntLE(27, 3),
        };
      }
      if (chunk === 'VP8 ' && buf.length >= 30) {
        return {
          width: buf.readUInt16LE(26) & 0x3fff,
          height: buf.readUInt16LE(28) & 0x3fff,
        };
      }
      if (chunk === 'VP8L' && buf.length >= 25) {
        const bits = buf.readUInt32LE(21);
        return {
          width: (bits & 0x3fff) + 1,
          height: ((bits >> 14) & 0x3fff) + 1,
        };
      }
      return null;
    }
    if (ext === '.jpg' || ext === '.jpeg') {
      if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
      let offset = 2;
      while (offset + 4 < buf.length) {
        if (buf[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = buf[offset + 1];
        if (marker === 0xd9 || marker === 0xda) break; // EOI / SOS
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
          offset += 2;
          continue;
        }
        const segLen = buf.readUInt16BE(offset + 2);
        if (segLen < 2 || offset + 2 + segLen > buf.length) break;
        if (
          marker === 0xc0 ||
          marker === 0xc1 ||
          marker === 0xc2 ||
          marker === 0xc3 ||
          marker === 0xc5 ||
          marker === 0xc6 ||
          marker === 0xc7 ||
          marker === 0xc9 ||
          marker === 0xca ||
          marker === 0xcb ||
          marker === 0xcd ||
          marker === 0xce ||
          marker === 0xcf
        ) {
          if (offset + 9 <= buf.length) {
            const height = buf.readUInt16BE(offset + 5);
            const width = buf.readUInt16BE(offset + 7);
            return width > 0 && height > 0 ? { width, height } : null;
          }
        }
        offset += 2 + segLen;
      }
      return null;
    }
    if (ext === '.svg') {
      const text = buf.toString('utf8', 0, Math.min(buf.length, 4096));
      const vb = /viewBox=["']\s*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(text);
      if (vb) {
        const width = Math.round(Number(vb[1]));
        const height = Math.round(Number(vb[2]));
        if (width > 0 && height > 0) return { width, height };
      }
      const wm = /\bwidth=["']([\d.]+)/i.exec(text);
      const hm = /\bheight=["']([\d.]+)/i.exec(text);
      if (wm && hm) {
        const width = Math.round(Number(wm[1]));
        const height = Math.round(Number(hm[1]));
        if (width > 0 && height > 0) return { width, height };
      }
      return null;
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeTourSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function sanitizeTourId(raw) {
  const cleaned = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 80);
}

export function isSafeAssetUrl(raw) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..') && !trimmed.includes('\0');
  }
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanText(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function getDefaultDemoTour() {
  const now = new Date().toISOString();
  return {
    id: 'tour-demo-courtyard',
    projectId: 'ASK-04',
    slug: 'ask-courtyard-residence-demo',
    title: 'ASK Courtyard Residence — 360° Demo Tour',
    subtitle: 'Demonstration Virtual Tour',
    description:
      'A clearly labelled demonstration virtual tour built from ASK Studio representative 2:1 equirectangular interiors and architectural floor-plan drawings. Replace with project-specific photography in the Admin Portal.',
    location: 'Representative Studio Showcase',
    category: 'Residential',
    coverImage: '/assets/panoramas/courtyard-terrace.webp',
    thumbnail: '/assets/panoramas/living-room.webp',
    status: 'published',
    featured: true,
    isDemo: true,
    startSceneId: 'scene-foyer',
    seoTitle: 'ASK Courtyard Residence — Interactive 360° Virtual Tour Demo',
    seoDescription:
      'Explore ASK Architectural Studio’s interactive 360° panoramic virtual tour demonstration with room hotspots and multi-floor plan navigation.',
    floors: [
      {
        id: 'floor-ground',
        name: 'Ground Floor',
        order: 0,
        floorPlan: {
          url: '/assets/floorplans/indore-ground-floor.svg',
          width: 1000,
          height: 700,
          markers: [
            { id: 'mk-foyer', sceneId: 'scene-foyer', label: 'Entrance Foyer', x: 26, y: 74 },
            { id: 'mk-living', sceneId: 'scene-living', label: 'Living Room', x: 52, y: 58 },
            { id: 'mk-dining', sceneId: 'scene-dining', label: 'Dining & Kitchen', x: 74, y: 40 },
            { id: 'mk-courtyard', sceneId: 'scene-courtyard', label: 'Courtyard Terrace', x: 48, y: 26 },
          ],
        },
      },
      {
        id: 'floor-first',
        name: 'First Floor',
        order: 1,
        floorPlan: {
          url: '/assets/floorplans/indore-first-floor.svg',
          width: 1000,
          height: 700,
          markers: [
            { id: 'mk-master', sceneId: 'scene-master', label: 'Master Suite', x: 24, y: 36 },
          ],
        },
      },
    ],
    scenes: [
      {
        id: 'scene-foyer',
        floorId: 'floor-ground',
        title: 'Entrance Foyer',
        order: 0,
        projection: 'equirectangular',
        panorama: {
          url: '/assets/panoramas/entrance-foyer.webp',
          thumbUrl: '/assets/panoramas/entrance-foyer.webp',
          width: 1536,
          height: 768,
          size: 20404,
          processingStatus: 'ready',
        },
        thumbnail: '/assets/panoramas/entrance-foyer.webp',
        initialView: { yaw: 0, pitch: 0, fov: 1.25 },
        transition: 'fade',
        hotspots: [
          {
            id: 'hs-foyer-living',
            type: 'navigation',
            yaw: 0.25,
            pitch: -0.05,
            label: 'Living Room',
            icon: 'arrow',
            targetSceneId: 'scene-living',
          },
          {
            id: 'hs-foyer-info',
            type: 'info',
            yaw: -0.9,
            pitch: 0.08,
            label: 'Threshold Note',
            icon: 'info',
            infoTitle: 'Arrival Sequence (Demo Note)',
            infoBody:
              'Demonstration hotspot: explain entry materiality, threshold lighting, or acoustic transitions here once project photography is uploaded.',
          },
        ],
      },
      {
        id: 'scene-living',
        floorId: 'floor-ground',
        title: 'Living Room',
        order: 1,
        projection: 'equirectangular',
        panorama: {
          url: '/assets/panoramas/living-room.webp',
          thumbUrl: '/assets/panoramas/living-room.webp',
          width: 1536,
          height: 768,
          size: 22562,
          processingStatus: 'ready',
        },
        thumbnail: '/assets/panoramas/living-room.webp',
        initialView: { yaw: 0.1, pitch: 0, fov: 1.25 },
        transition: 'fade',
        hotspots: [
          {
            id: 'hs-living-foyer',
            type: 'navigation',
            yaw: -2.8,
            pitch: -0.06,
            label: 'Entrance Foyer',
            icon: 'arrow',
            targetSceneId: 'scene-foyer',
          },
          {
            id: 'hs-living-dining',
            type: 'navigation',
            yaw: 0.65,
            pitch: -0.05,
            label: 'Dining & Kitchen',
            icon: 'arrow',
            targetSceneId: 'scene-dining',
          },
          {
            id: 'hs-living-courtyard',
            type: 'navigation',
            yaw: -0.75,
            pitch: -0.05,
            label: 'Courtyard Terrace',
            icon: 'door',
            targetSceneId: 'scene-courtyard',
          },
          {
            id: 'hs-living-master',
            type: 'navigation',
            yaw: 1.85,
            pitch: 0.12,
            label: 'First Floor — Master Suite',
            icon: 'stairs',
            targetSceneId: 'scene-master',
          },
          {
            id: 'hs-living-info',
            type: 'info',
            yaw: 0.0,
            pitch: 0.18,
            label: 'Daylight & Volume',
            icon: 'info',
            infoTitle: 'Living Volume (Demo Note)',
            infoBody:
              'Demonstration annotation: add verified ceiling heights, glazing specs, finishes, and furniture details from the ASK Admin Portal.',
          },
        ],
      },
      {
        id: 'scene-dining',
        floorId: 'floor-ground',
        title: 'Dining & Kitchen',
        order: 2,
        projection: 'equirectangular',
        panorama: {
          url: '/assets/panoramas/dining-kitchen.webp',
          thumbUrl: '/assets/panoramas/dining-kitchen.webp',
          width: 1536,
          height: 768,
          size: 20832,
          processingStatus: 'ready',
        },
        thumbnail: '/assets/panoramas/dining-kitchen.webp',
        initialView: { yaw: 0, pitch: 0, fov: 1.25 },
        transition: 'fade',
        hotspots: [
          {
            id: 'hs-dining-living',
            type: 'navigation',
            yaw: -2.5,
            pitch: -0.06,
            label: 'Living Room',
            icon: 'arrow',
            targetSceneId: 'scene-living',
          },
          {
            id: 'hs-dining-courtyard',
            type: 'navigation',
            yaw: 1.05,
            pitch: -0.05,
            label: 'Courtyard Terrace',
            icon: 'door',
            targetSceneId: 'scene-courtyard',
          },
          {
            id: 'hs-dining-info',
            type: 'info',
            yaw: 0.15,
            pitch: -0.05,
            label: 'Material Sample',
            icon: 'material',
            infoTitle: 'Surface Palette (Demo Note)',
            infoBody:
              'Demonstration hotspot supporting text and optional reference images for stone, timber, millwork, and lighting fixtures.',
          },
        ],
      },
      {
        id: 'scene-courtyard',
        floorId: 'floor-ground',
        title: 'Courtyard Terrace',
        order: 3,
        projection: 'equirectangular',
        panorama: {
          url: '/assets/panoramas/courtyard-terrace.webp',
          thumbUrl: '/assets/panoramas/courtyard-terrace.webp',
          width: 1536,
          height: 768,
          size: 27558,
          processingStatus: 'ready',
        },
        thumbnail: '/assets/panoramas/courtyard-terrace.webp',
        initialView: { yaw: 0.2, pitch: -0.04, fov: 1.28 },
        transition: 'fade',
        hotspots: [
          {
            id: 'hs-courtyard-living',
            type: 'navigation',
            yaw: 2.35,
            pitch: -0.06,
            label: 'Living Room',
            icon: 'door',
            targetSceneId: 'scene-living',
          },
          {
            id: 'hs-courtyard-dining',
            type: 'navigation',
            yaw: -1.35,
            pitch: -0.06,
            label: 'Dining & Kitchen',
            icon: 'arrow',
            targetSceneId: 'scene-dining',
          },
          {
            id: 'hs-courtyard-info',
            type: 'info',
            yaw: 0.0,
            pitch: 0.1,
            label: 'Courtyard Microclimate',
            icon: 'info',
            infoTitle: 'Outdoor Connection (Demo Note)',
            infoBody:
              'Demonstration annotation: document cross-ventilation strategies, planting palettes, and shading geometry once confirmed for the project.',
          },
        ],
      },
      {
        id: 'scene-master',
        floorId: 'floor-first',
        title: 'Master Suite',
        order: 4,
        projection: 'equirectangular',
        panorama: {
          url: '/assets/panoramas/master-suite.webp',
          thumbUrl: '/assets/panoramas/master-suite.webp',
          width: 1536,
          height: 768,
          size: 18630,
          processingStatus: 'ready',
        },
        thumbnail: '/assets/panoramas/master-suite.webp',
        initialView: { yaw: 0, pitch: 0, fov: 1.25 },
        transition: 'fade',
        hotspots: [
          {
            id: 'hs-master-down',
            type: 'navigation',
            yaw: 2.9,
            pitch: -0.1,
            label: 'Ground Floor — Living Room',
            icon: 'stairs',
            targetSceneId: 'scene-living',
          },
          {
            id: 'hs-master-info',
            type: 'info',
            yaw: -0.4,
            pitch: 0.06,
            label: 'Suite Details',
            icon: 'info',
            infoTitle: 'Private Suite (Demo Note)',
            infoBody:
              'Demonstration annotation: use info hotspots to highlight acoustic detailing, custom joinery, or verified room specifications.',
          },
        ],
      },
    ],
    processingJobs: [],
    createdAt: now,
    updatedAt: now,
    publishedAt: now,
  };
}

export function ensureSeedDemoTour(toursFile) {
  if (fs.existsSync(toursFile)) return;
  writeJsonAtomic(toursFile, [getDefaultDemoTour()]);
}

export function loadTours(toursFile) {
  ensureSeedDemoTour(toursFile);
  const list = readJson(toursFile, []);
  return Array.isArray(list) ? list : [];
}

export function saveTours(toursFile, tours) {
  writeJsonAtomic(toursFile, tours);
}

export function stripPrivateTourFields(tour) {
  if (!tour || typeof tour !== 'object') return null;
  const scenes = Array.isArray(tour.scenes)
    ? tour.scenes.map((s) => {
        const pan = s?.panorama && typeof s.panorama === 'object' ? { ...s.panorama } : {};
        delete pan.originalUrl;
        delete pan.originalPath;
        return { ...s, panorama: pan };
      })
    : [];
  const { processingJobs, ...publicFields } = tour;
  return { ...publicFields, scenes };
}

export function validateTourPayload(raw, { requireComplete = false, existingId = null } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Virtual tour payload must be an object.' };
  }
  const title = cleanText(raw.title, 140);
  if (title.length < 2) return { ok: false, error: 'Tour title is required (min 2 characters).' };

  const slug = sanitizeTourSlug(raw.slug || title);
  if (slug.length < 2) return { ok: false, error: 'Valid tour slug is required.' };

  const status = raw.status === 'published' ? 'published' : 'draft';
  const id = existingId || sanitizeTourId(raw.id) || `tour-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;

  const coverImage = cleanText(raw.coverImage, 400);
  const thumbnail = cleanText(raw.thumbnail, 400);
  if (coverImage && !isSafeAssetUrl(coverImage)) {
    return { ok: false, error: 'Invalid cover image URL.' };
  }
  if (thumbnail && !isSafeAssetUrl(thumbnail)) {
    return { ok: false, error: 'Invalid tour thumbnail URL.' };
  }

  const rawFloors = Array.isArray(raw.floors) ? raw.floors.slice(0, 20) : [];
  const floorIds = new Set();
  const floors = rawFloors.map((f, idx) => {
    const fId = sanitizeTourId(f?.id) || `floor-${idx + 1}`;
    floorIds.add(fId);
    let floorPlan = null;
    if (f?.floorPlan && typeof f.floorPlan === 'object' && f.floorPlan.url) {
      const fpUrl = cleanText(f.floorPlan.url, 400);
      if (isSafeAssetUrl(fpUrl)) {
        const markers = Array.isArray(f.floorPlan.markers)
          ? f.floorPlan.markers.slice(0, 60).map((m, mi) => ({
              id: sanitizeTourId(m?.id) || `mk-${mi + 1}`,
              sceneId: sanitizeTourId(m?.sceneId),
              label: cleanText(m?.label, 80),
              x: clampNumber(m?.x, 0, 100, 50),
              y: clampNumber(m?.y, 0, 100, 50),
            }))
          : [];
        floorPlan = {
          url: fpUrl,
          width: clampNumber(f.floorPlan.width, 1, 20000, 1000),
          height: clampNumber(f.floorPlan.height, 1, 20000, 700),
          markers,
        };
      }
    }
    return {
      id: fId,
      name: cleanText(f?.name, 80) || `Floor ${idx + 1}`,
      order: clampNumber(f?.order, 0, 100, idx),
      floorPlan,
    };
  });

  const rawScenes = Array.isArray(raw.scenes) ? raw.scenes.slice(0, 80) : [];
  const sceneIds = new Set();
  const scenes = rawScenes.map((s, idx) => {
    const sId = sanitizeTourId(s?.id) || `scene-${idx + 1}`;
    sceneIds.add(sId);
    const pan = s?.panorama && typeof s.panorama === 'object' ? s.panorama : {};
    const panUrl = cleanText(pan.url, 400);
    const thumbUrl = cleanText(pan.thumbUrl || s?.thumbnail, 400);
    const origUrl = cleanText(pan.originalUrl, 400);
    const projection = pan.projection === 'cubemap' || s?.projection === 'cubemap' ? 'cubemap' : 'equirectangular';
    return {
      id: sId,
      floorId: sanitizeTourId(s?.floorId) || (floors[0]?.id || 'floor-1'),
      title: cleanText(s?.title, 100) || `Room ${idx + 1}`,
      order: clampNumber(s?.order, 0, 500, idx),
      projection,
      panorama: {
        url: panUrl && isSafeAssetUrl(panUrl) ? panUrl : '',
        thumbUrl: thumbUrl && isSafeAssetUrl(thumbUrl) ? thumbUrl : '',
        originalUrl: origUrl && isSafeAssetUrl(origUrl) ? origUrl : undefined,
        width: clampNumber(pan.width, 0, 32768, 0),
        height: clampNumber(pan.height, 0, 32768, 0),
        size: clampNumber(pan.size, 0, 500 * 1024 * 1024, 0),
        processingStatus: ['pending', 'processing', 'ready', 'failed'].includes(pan.processingStatus)
          ? pan.processingStatus
          : panUrl
          ? 'ready'
          : 'pending',
        validationNote: cleanText(pan.validationNote, 240) || undefined,
      },
      thumbnail: thumbUrl && isSafeAssetUrl(thumbUrl) ? thumbUrl : '',
      initialView: {
        yaw: clampNumber(s?.initialView?.yaw, -Math.PI * 2, Math.PI * 2, 0),
        pitch: clampNumber(s?.initialView?.pitch, -Math.PI / 2, Math.PI / 2, 0),
        fov: clampNumber(s?.initialView?.fov, 0.4, 2.2, 1.25),
      },
      transition: s?.transition === 'zoom' ? 'zoom' : 'fade',
      hotspots: Array.isArray(s?.hotspots)
        ? s.hotspots.slice(0, 60).map((h, hi) => {
            const type = h?.type === 'info' ? 'info' : 'navigation';
            const infoImage = cleanText(h?.infoImage, 400);
            return {
              id: sanitizeTourId(h?.id) || `hs-${hi + 1}`,
              type,
              yaw: clampNumber(h?.yaw, -Math.PI * 2, Math.PI * 2, 0),
              pitch: clampNumber(h?.pitch, -Math.PI / 2, Math.PI / 2, 0),
              label: cleanText(h?.label, 80) || (type === 'info' ? 'Details' : 'Next Room'),
              icon: ['arrow', 'door', 'stairs', 'info', 'material', 'light'].includes(h?.icon)
                ? h.icon
                : type === 'info'
                ? 'info'
                : 'arrow',
              targetSceneId: type === 'navigation' ? sanitizeTourId(h?.targetSceneId) : undefined,
              infoTitle: type === 'info' ? cleanText(h?.infoTitle, 120) : undefined,
              infoBody: type === 'info' ? cleanText(h?.infoBody, 2000) : undefined,
              infoImage: type === 'info' && infoImage && isSafeAssetUrl(infoImage) ? infoImage : undefined,
            };
          })
        : [],
    };
  });

  // Drop orphan marker scene references / validate completeness when publishing
  for (const f of floors) {
    if (f.floorPlan?.markers) {
      f.floorPlan.markers = f.floorPlan.markers.filter((m) => sceneIds.has(m.sceneId));
    }
  }
  for (const s of scenes) {
    if (floors.length > 0 && !floorIds.has(s.floorId)) {
      s.floorId = floors[0].id;
    }
    s.hotspots = s.hotspots.filter((h) => h.type === 'info' || !h.targetSceneId || sceneIds.has(h.targetSceneId));
  }

  const startSceneId = sceneIds.has(sanitizeTourId(raw.startSceneId))
    ? sanitizeTourId(raw.startSceneId)
    : scenes[0]?.id || '';

  if (requireComplete || status === 'published') {
    if (scenes.length === 0) {
      return { ok: false, error: 'Cannot publish a tour with zero rooms/scenes.' };
    }
    const missingPan = scenes.find((s) => !s.panorama?.url);
    if (missingPan) {
      return { ok: false, error: `Cannot publish: room "${missingPan.title}" is missing a panorama image.` };
    }
    if (!startSceneId || !sceneIds.has(startSceneId)) {
      return { ok: false, error: 'Cannot publish: starting room is missing or invalid.' };
    }
  }

  const now = new Date().toISOString();
  const tour = {
    id,
    projectId: cleanText(raw.projectId, 64),
    slug,
    title,
    subtitle: cleanText(raw.subtitle, 120),
    description: cleanText(raw.description, 2000),
    location: cleanText(raw.location, 160),
    category: cleanText(raw.category, 60) || 'Residential',
    coverImage: coverImage || scenes[0]?.thumbnail || scenes[0]?.panorama?.url || '',
    thumbnail: thumbnail || scenes[0]?.thumbnail || scenes[0]?.panorama?.url || '',
    status,
    featured: Boolean(raw.featured),
    isDemo: Boolean(raw.isDemo),
    startSceneId,
    seoTitle: cleanText(raw.seoTitle, 140),
    seoDescription: cleanText(raw.seoDescription, 320),
    floors: floors.sort((a, b) => a.order - b.order),
    scenes: scenes.sort((a, b) => a.order - b.order),
    processingJobs: Array.isArray(raw.processingJobs) ? raw.processingJobs.slice(0, 50) : [],
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now,
    updatedAt: now,
    publishedAt: status === 'published' ? (typeof raw.publishedAt === 'string' && raw.publishedAt ? raw.publishedAt : now) : null,
  };
  return { ok: true, tour };
}

export function deleteTourMediaDirs(uploadDir, tourId) {
  const safeId = sanitizeTourId(tourId);
  if (!safeId) return;
  for (const sub of ['tours', 'tours-originals']) {
    const root = path.join(uploadDir, sub);
    const target = resolveSafeChildPath(root, safeId, { mustExist: true });
    if (target) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
}
