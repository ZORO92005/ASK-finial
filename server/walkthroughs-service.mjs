import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readJson, resolveSafeChildPath, writeJsonAtomic } from './security-utils.mjs';
import { isSafeAssetUrl, sanitizeTourId, sanitizeTourSlug } from './virtual-tours-service.mjs';

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanText(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function isAllowedVideoUrl(raw) {
  if (!isSafeAssetUrl(raw)) return false;
  const trimmed = String(raw).trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    // Allow direct HTTPS media URLs or approved video hosts configured via env
    const extra = String(process.env.ASK_APPROVED_VIDEO_HOSTS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (extra.length > 0) {
      return extra.some((h) => host === h || host.endsWith(`.${h}`));
    }
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getDefaultDemoWalkthrough() {
  const now = new Date().toISOString();
  return {
    id: 'wt-demo-courtyard',
    projectId: 'ASK-04',
    slug: 'ask-courtyard-walkthrough-demo',
    title: 'ASK Courtyard Pavilion — Cinematic Walkthrough Demo',
    subtitle: 'Demonstration Walkthrough Film · 360° · Interactive 3D',
    description:
      'A clearly labelled demonstration walkthrough showcase combining ASK Studio’s representative architectural film, chapter navigation, floor-plan explorer, 360° panoramic scenes, and optional real-time Three.js 3D navigation.',
    location: 'Representative Studio Showcase',
    category: 'Residential',
    designConcept:
      'Demonstrates how a published ASK Studio commission pairs a full-screen walkthrough film with room-by-room interactive scenes, lighting moods, and optional first-person 3D exploration.',
    coverImage: '/assets/d5/d5-oval-courtyard.webp',
    thumbnail: '/assets/d5/d5-golden-aerial.webp',
    status: 'published',
    featured: true,
    isDemo: true,
    verifiedArea: '',
    verifiedFloors: '',
    seoTitle: 'ASK Courtyard Pavilion — Cinematic 3D Walkthrough Demo',
    seoDescription:
      'Experience ASK Architectural Studio’s cinematic walkthrough film with chapters, floor plans, 360° panoramas, and optional real-time 3D movement.',
    mainVideo: {
      desktopUrl: '/assets/video/hero-d5-medium.mp4',
      mobileUrl: '/assets/video/hero-d5-low.mp4',
      posterUrl: '/assets/d5/d5-oval-courtyard.webp',
      captionsUrl: '',
      durationSec: 0,
      autoplay: false,
      muted: true,
      loop: false,
      defaultSpeed: 1,
    },
    chapters: [
      {
        id: 'ch-exterior',
        title: 'Exterior & Arrival',
        description: 'Opening aerial approach and main architectural massing study (demo clip).',
        classification: 'exterior',
        timestampSec: 0,
        thumbnail: '/assets/d5/d5-golden-aerial.webp',
        linkedSceneId: 'sc-exterior-vid',
      },
      {
        id: 'ch-courtyard',
        title: 'Courtyard & Landscape',
        description: 'Open-to-sky courtyard volume and water edge sequence (demo clip).',
        classification: 'exterior',
        timestampSec: 3,
        thumbnail: '/assets/d5/d5-oval-courtyard.webp',
        linkedSceneId: 'sc-courtyard-pano',
      },
      {
        id: 'ch-living',
        title: 'Interior Living Volume',
        description: 'Representative interior framing and daylight transition (demo clip).',
        classification: 'interior',
        timestampSec: 6,
        thumbnail: '/assets/panoramas/living-room.webp',
        linkedSceneId: 'sc-living-pano',
      },
      {
        id: 'ch-twilight',
        title: 'Twilight Atmosphere',
        description: 'Evening architectural lighting mood study (demo clip).',
        classification: 'exterior',
        timestampSec: 9,
        thumbnail: '/assets/d5/d5-twilight-skylight.webp',
        linkedSceneId: 'sc-twilight-vid',
      },
    ],
    floors: [
      {
        id: 'fl-ground',
        name: 'Ground Floor',
        order: 0,
        floorPlan: {
          url: '/assets/floorplans/indore-ground-floor.svg',
          width: 1000,
          height: 700,
          markers: [
            { id: 'wmk-ext', sceneId: 'sc-exterior-vid', label: 'Arrival & Exterior', x: 24, y: 78 },
            { id: 'wmk-court', sceneId: 'sc-courtyard-pano', label: 'Courtyard 360°', x: 49, y: 27 },
            { id: 'wmk-liv', sceneId: 'sc-living-pano', label: 'Living Room 360°', x: 52, y: 58 },
            { id: 'wmk-3d', sceneId: 'sc-3d-walk', label: 'Real-Time 3D', x: 74, y: 42 },
          ],
        },
      },
      {
        id: 'fl-first',
        name: 'First Floor',
        order: 1,
        floorPlan: {
          url: '/assets/floorplans/indore-first-floor.svg',
          width: 1000,
          height: 700,
          markers: [
            { id: 'wmk-master', sceneId: 'sc-master-still', label: 'Master Suite Render', x: 24, y: 36 },
          ],
        },
      },
    ],
    scenes: [
      {
        id: 'sc-exterior-vid',
        floorId: 'fl-ground',
        title: 'Exterior Arrival Film',
        classification: 'exterior',
        type: 'video',
        order: 0,
        description: 'Short architectural arrival sequence showcasing volumetric proportion.',
        thumbnail: '/assets/d5/d5-golden-aerial.webp',
        videoUrl: '/assets/video/chapter-courtyard.mp4',
        posterUrl: '/assets/d5/d5-golden-aerial.webp',
        hotspots: [
          {
            id: 'whs-ext-1',
            type: 'navigation',
            label: 'Enter Courtyard 360°',
            icon: 'door',
            x: 50,
            y: 50,
            timestampSec: 0,
            targetSceneId: 'sc-courtyard-pano',
            description: 'Switch from video segment to interactive 360° courtyard view.',
          },
        ],
      },
      {
        id: 'sc-courtyard-pano',
        floorId: 'fl-ground',
        title: 'Courtyard Terrace (360°)',
        classification: 'exterior',
        type: 'panorama',
        order: 1,
        description: 'Interactive 360° equirectangular view of the representative courtyard.',
        thumbnail: '/assets/panoramas/courtyard-terrace.webp',
        panoramaUrl: '/assets/panoramas/courtyard-terrace.webp',
        panoramaWidth: 1536,
        panoramaHeight: 768,
        hotspots: [
          {
            id: 'whs-court-liv',
            type: 'navigation',
            label: 'Living Room 360°',
            icon: 'door',
            x: 50,
            y: 50,
            yaw: 2.35,
            pitch: -0.06,
            targetSceneId: 'sc-living-pano',
          },
          {
            id: 'whs-court-info',
            type: 'info',
            label: 'Courtyard Concept',
            icon: 'info',
            x: 50,
            y: 50,
            yaw: 0,
            pitch: 0.1,
            infoTitle: 'Courtyard Study (Demo Note)',
            infoBody: 'Replace this demo annotation in the Admin Walkthrough editor with verified project notes.',
          },
        ],
      },
      {
        id: 'sc-living-pano',
        floorId: 'fl-ground',
        title: 'Living Room (360°)',
        classification: 'interior',
        type: 'panorama',
        order: 2,
        description: 'Representative interior 360° panorama with drag-to-look controls.',
        thumbnail: '/assets/panoramas/living-room.webp',
        panoramaUrl: '/assets/panoramas/living-room.webp',
        panoramaWidth: 1536,
        panoramaHeight: 768,
        hotspots: [
          {
            id: 'whs-liv-court',
            type: 'navigation',
            label: 'Courtyard Terrace',
            icon: 'arrow',
            x: 50,
            y: 50,
            yaw: -0.75,
            pitch: -0.05,
            targetSceneId: 'sc-courtyard-pano',
          },
          {
            id: 'whs-liv-3d',
            type: 'navigation',
            label: 'Open Interactive 3D',
            icon: 'stairs',
            x: 50,
            y: 50,
            yaw: 1.5,
            pitch: 0.05,
            targetSceneId: 'sc-3d-walk',
          },
        ],
      },
      {
        id: 'sc-master-still',
        floorId: 'fl-first',
        title: 'Master Suite Study',
        classification: 'interior',
        type: 'image',
        order: 3,
        description: 'Still architectural interior visual with interactive info hotspot overlays.',
        thumbnail: '/assets/d5/d5-radial-living.webp',
        imageUrl: '/assets/d5/d5-radial-living.webp',
        hotspots: [
          {
            id: 'whs-img-info',
            type: 'info',
            label: 'Lighting Concept',
            icon: 'light',
            x: 48,
            y: 34,
            infoTitle: 'Daylight & Cove Study (Demo Note)',
            infoBody: 'Overlay hotspot placed directly on a still render via the Admin Visual Hotspot Editor.',
          },
          {
            id: 'whs-img-nav',
            type: 'navigation',
            label: 'Twilight Film',
            icon: 'arrow',
            x: 72,
            y: 62,
            targetSceneId: 'sc-twilight-vid',
          },
        ],
      },
      {
        id: 'sc-twilight-vid',
        floorId: 'fl-ground',
        title: 'Twilight Lighting Film',
        classification: 'exterior',
        type: 'video',
        order: 4,
        description: 'Evening exterior lighting mood video segment.',
        thumbnail: '/assets/d5/d5-twilight-skylight.webp',
        videoUrl: '/assets/video/chapter-twilight.mp4',
        posterUrl: '/assets/d5/d5-twilight-skylight.webp',
        hotspots: [],
      },
      {
        id: 'sc-3d-walk',
        floorId: 'fl-ground',
        title: 'Interactive 3D Pavilion',
        classification: 'exterior',
        type: 'model3d',
        order: 5,
        description: 'Real-time WebGL Three.js model with WASD / touch movement, lighting presets, and quality controls.',
        thumbnail: '/assets/d5/d5-curvilinear-soffit.webp',
        modelUrl: '/assets/models/indore-courtyard-pavilion.glb',
        hotspots: [],
      },
    ],
    models: [
      {
        id: 'wm-pavilion',
        label: 'Courtyard Pavilion (Demo GLB)',
        url: '/assets/models/indore-courtyard-pavilion.glb',
        size: 54192,
        format: 'GLB',
        status: 'ready',
      },
    ],
    processingJobs: [],
    revisions: [],
    createdAt: now,
    updatedAt: now,
    publishedAt: now,
  };
}

export function ensureSeedDemoWalkthrough(filePath) {
  if (fs.existsSync(filePath)) return;
  writeJsonAtomic(filePath, [getDefaultDemoWalkthrough()]);
}

export function loadWalkthroughs(filePath) {
  ensureSeedDemoWalkthrough(filePath);
  const list = readJson(filePath, []);
  return Array.isArray(list) ? list : [];
}

export function saveWalkthroughs(filePath, list) {
  writeJsonAtomic(filePath, list);
}

export function stripPrivateWalkthroughFields(wt) {
  if (!wt || typeof wt !== 'object') return null;
  const { processingJobs, revisions, ...pub } = wt;
  return pub;
}

export function validateWalkthroughPayload(raw, { requireComplete = false, existingId = null } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Walkthrough payload must be an object.' };
  }
  const title = cleanText(raw.title, 160);
  if (title.length < 2) return { ok: false, error: 'Project title is required (min 2 characters).' };
  const slug = sanitizeTourSlug(raw.slug || title);
  if (slug.length < 2) return { ok: false, error: 'Valid URL slug is required.' };
  const status = raw.status === 'published' ? 'published' : 'draft';
  const id = existingId || sanitizeTourId(raw.id) || `wt-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;

  const coverImage = cleanText(raw.coverImage, 400);
  const thumbnail = cleanText(raw.thumbnail, 400);
  if (coverImage && !isSafeAssetUrl(coverImage)) return { ok: false, error: 'Invalid cover image URL.' };
  if (thumbnail && !isSafeAssetUrl(thumbnail)) return { ok: false, error: 'Invalid thumbnail URL.' };

  const mv = raw.mainVideo && typeof raw.mainVideo === 'object' ? raw.mainVideo : {};
  const desktopUrl = cleanText(mv.desktopUrl, 500);
  const mobileUrl = cleanText(mv.mobileUrl, 500);
  const posterUrl = cleanText(mv.posterUrl, 400);
  const captionsUrl = cleanText(mv.captionsUrl, 400);
  if (desktopUrl && !isAllowedVideoUrl(desktopUrl)) return { ok: false, error: 'Invalid desktop video URL.' };
  if (mobileUrl && !isAllowedVideoUrl(mobileUrl)) return { ok: false, error: 'Invalid mobile video URL.' };
  if (posterUrl && !isSafeAssetUrl(posterUrl)) return { ok: false, error: 'Invalid poster URL.' };
  if (captionsUrl && !isSafeAssetUrl(captionsUrl)) return { ok: false, error: 'Invalid captions URL.' };

  const rawFloors = Array.isArray(raw.floors) ? raw.floors.slice(0, 20) : [];
  const floorIds = new Set();
  const floors = rawFloors.map((f, idx) => {
    const fId = sanitizeTourId(f?.id) || `fl-${idx + 1}`;
    floorIds.add(fId);
    let floorPlan = null;
    if (f?.floorPlan && typeof f.floorPlan === 'object' && f.floorPlan.url && isSafeAssetUrl(f.floorPlan.url)) {
      floorPlan = {
        url: cleanText(f.floorPlan.url, 400),
        width: clampNumber(f.floorPlan.width, 1, 20000, 1000),
        height: clampNumber(f.floorPlan.height, 1, 20000, 700),
        markers: Array.isArray(f.floorPlan.markers)
          ? f.floorPlan.markers.slice(0, 60).map((m, mi) => ({
              id: sanitizeTourId(m?.id) || `wmk-${mi + 1}`,
              sceneId: sanitizeTourId(m?.sceneId),
              label: cleanText(m?.label, 80),
              x: clampNumber(m?.x, 0, 100, 50),
              y: clampNumber(m?.y, 0, 100, 50),
            }))
          : [],
      };
    }
    return {
      id: fId,
      name: cleanText(f?.name, 80) || `Floor ${idx + 1}`,
      order: clampNumber(f?.order, 0, 100, idx),
      floorPlan,
    };
  });

  const rawScenes = Array.isArray(raw.scenes) ? raw.scenes.slice(0, 100) : [];
  const sceneIds = new Set();
  const scenes = rawScenes.map((s, idx) => {
    const sId = sanitizeTourId(s?.id) || `sc-${idx + 1}`;
    sceneIds.add(sId);
    const type = ['video', 'panorama', 'image', 'model3d'].includes(s?.type) ? s.type : 'image';
    const safeOpt = (u) => {
      const c = cleanText(u, 500);
      return c && isSafeAssetUrl(c) ? c : '';
    };
    const hotspots = Array.isArray(s?.hotspots)
      ? s.hotspots.slice(0, 60).map((h, hi) => {
          const ht = h?.type === 'info' ? 'info' : 'navigation';
          const infoImage = safeOpt(h?.infoImage);
          return {
            id: sanitizeTourId(h?.id) || `whs-${hi + 1}`,
            type: ht,
            label: cleanText(h?.label, 80) || (ht === 'info' ? 'Details' : 'Go'),
            icon: ['arrow', 'door', 'stairs', 'info', 'material', 'light'].includes(h?.icon) ? h.icon : ht === 'info' ? 'info' : 'arrow',
            x: clampNumber(h?.x, 0, 100, 50),
            y: clampNumber(h?.y, 0, 100, 50),
            yaw: h?.yaw !== undefined ? clampNumber(h.yaw, -Math.PI * 2, Math.PI * 2, 0) : undefined,
            pitch: h?.pitch !== undefined ? clampNumber(h.pitch, -Math.PI / 2, Math.PI / 2, 0) : undefined,
            timestampSec: h?.timestampSec !== undefined ? clampNumber(h.timestampSec, 0, 36000, 0) : undefined,
            targetSceneId: ht === 'navigation' ? sanitizeTourId(h?.targetSceneId) : undefined,
            description: cleanText(h?.description, 400) || undefined,
            infoTitle: ht === 'info' ? cleanText(h?.infoTitle, 120) : undefined,
            infoBody: ht === 'info' ? cleanText(h?.infoBody, 2000) : undefined,
            infoImage: infoImage || undefined,
          };
        })
      : [];

    return {
      id: sId,
      floorId: sanitizeTourId(s?.floorId) || (floors[0]?.id || 'fl-1'),
      title: cleanText(s?.title, 120) || `Scene ${idx + 1}`,
      classification: s?.classification === 'exterior' ? 'exterior' : 'interior',
      type,
      order: clampNumber(s?.order, 0, 500, idx),
      description: cleanText(s?.description, 1000),
      thumbnail: safeOpt(s?.thumbnail),
      videoUrl: safeOpt(s?.videoUrl),
      posterUrl: safeOpt(s?.posterUrl),
      panoramaUrl: safeOpt(s?.panoramaUrl),
      panoramaWidth: clampNumber(s?.panoramaWidth, 0, 32768, 0),
      panoramaHeight: clampNumber(s?.panoramaHeight, 0, 32768, 0),
      imageUrl: safeOpt(s?.imageUrl),
      modelUrl: safeOpt(s?.modelUrl),
      hotspots,
    };
  });

  // Referential cleanup
  for (const f of floors) {
    if (f.floorPlan?.markers) {
      f.floorPlan.markers = f.floorPlan.markers.filter((m) => sceneIds.has(m.sceneId));
    }
  }
  for (const s of scenes) {
    if (floors.length > 0 && !floorIds.has(s.floorId)) s.floorId = floors[0].id;
    s.hotspots = s.hotspots.filter((h) => h.type === 'info' || !h.targetSceneId || sceneIds.has(h.targetSceneId));
  }

  const chapters = (Array.isArray(raw.chapters) ? raw.chapters.slice(0, 60) : []).map((c, idx) => ({
    id: sanitizeTourId(c?.id) || `ch-${idx + 1}`,
    title: cleanText(c?.title, 100) || `Chapter ${idx + 1}`,
    description: cleanText(c?.description, 500),
    classification: c?.classification === 'exterior' ? 'exterior' : 'interior',
    timestampSec: clampNumber(c?.timestampSec, 0, 36000, 0),
    thumbnail: isSafeAssetUrl(String(c?.thumbnail || '')) ? cleanText(c.thumbnail, 400) : '',
    linkedSceneId: sceneIds.has(sanitizeTourId(c?.linkedSceneId)) ? sanitizeTourId(c?.linkedSceneId) : undefined,
  }));

  const models = (Array.isArray(raw.models) ? raw.models.slice(0, 12) : [])
    .filter((m) => m && typeof m.url === 'string' && isSafeAssetUrl(m.url))
    .map((m, idx) => ({
      id: sanitizeTourId(m?.id) || `wm-${idx + 1}`,
      label: cleanText(m?.label, 100) || `3D Model ${idx + 1}`,
      url: cleanText(m.url, 400),
      size: clampNumber(m?.size, 0, 500 * 1024 * 1024, 0),
      format: m?.format === 'GLTF' ? 'GLTF' : 'GLB',
      status: ['pending', 'ready', 'failed'].includes(m?.status) ? m.status : 'ready',
    }));

  if (requireComplete || status === 'published') {
    const hasMainVideo = Boolean(desktopUrl || mobileUrl);
    if (!hasMainVideo && scenes.length === 0) {
      return { ok: false, error: 'Cannot publish: add a main walkthrough video or at least one scene.' };
    }
    const brokenScene = scenes.find((s) => {
      if (s.type === 'video') return !s.videoUrl && !hasMainVideo;
      if (s.type === 'panorama') return !s.panoramaUrl;
      if (s.type === 'image') return !s.imageUrl;
      if (s.type === 'model3d') return !s.modelUrl;
      return false;
    });
    if (brokenScene) {
      return { ok: false, error: `Cannot publish: scene "${brokenScene.title}" (${brokenScene.type}) is missing its media asset.` };
    }
  }

  const now = new Date().toISOString();
  return {
    ok: true,
    walkthrough: {
      id,
      projectId: cleanText(raw.projectId, 64),
      slug,
      title,
      subtitle: cleanText(raw.subtitle, 140),
      description: cleanText(raw.description, 2500),
      location: cleanText(raw.location, 160),
      category: cleanText(raw.category, 60) || 'Residential',
      designConcept: cleanText(raw.designConcept, 2000),
      coverImage: coverImage || posterUrl || thumbnail || '',
      thumbnail: thumbnail || coverImage || posterUrl || '',
      status,
      featured: Boolean(raw.featured),
      isDemo: Boolean(raw.isDemo),
      verifiedArea: cleanText(raw.verifiedArea, 80),
      verifiedFloors: cleanText(raw.verifiedFloors, 60),
      seoTitle: cleanText(raw.seoTitle, 140),
      seoDescription: cleanText(raw.seoDescription, 320),
      mainVideo: {
        desktopUrl,
        mobileUrl,
        posterUrl,
        captionsUrl,
        durationSec: clampNumber(mv.durationSec, 0, 36000, 0),
        autoplay: Boolean(mv.autoplay),
        muted: mv.muted !== false,
        loop: Boolean(mv.loop),
        defaultSpeed: [0.5, 0.75, 1, 1.25, 1.5, 2].includes(Number(mv.defaultSpeed)) ? Number(mv.defaultSpeed) : 1,
      },
      chapters: chapters.sort((a, b) => a.timestampSec - b.timestampSec),
      floors: floors.sort((a, b) => a.order - b.order),
      scenes: scenes.sort((a, b) => a.order - b.order),
      models,
      processingJobs: Array.isArray(raw.processingJobs) ? raw.processingJobs.slice(0, 50) : [],
      revisions: Array.isArray(raw.revisions) ? raw.revisions.slice(0, 20) : [],
      createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now,
      updatedAt: now,
      publishedAt: status === 'published' ? (typeof raw.publishedAt === 'string' && raw.publishedAt ? raw.publishedAt : now) : null,
    },
  };
}

export function deleteWalkthroughMediaDirs(uploadDir, wtId) {
  const safeId = sanitizeTourId(wtId);
  if (!safeId) return;
  for (const sub of ['walkthroughs', 'walkthroughs-originals']) {
    const root = path.join(uploadDir, sub);
    const target = resolveSafeChildPath(root, safeId, { mustExist: true });
    if (target) fs.rmSync(target, { recursive: true, force: true });
  }
}
