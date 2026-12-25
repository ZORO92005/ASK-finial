// Exports ONLY published, non-secret public CMS content and <80 MB uploaded media
// into `public/static-data/` and `public/static-media/` so static hosts like
// GitHub Pages render the real hero video, poster, virtual tours, walkthroughs,
// and projects without exposing `server/data/` secrets, drafts, or originals.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'server', 'data');
const UPLOAD_DIR = path.join(ROOT, 'server', 'uploads');
const OUT_DATA_DIR = path.join(ROOT, 'public', 'static-data');
const OUT_MEDIA_DIR = path.join(ROOT, 'public', 'static-media');

const MAX_STATIC_FILE_BYTES = 80 * 1024 * 1024; // stay safely below GitHub's 100 MB limit
const FALLBACK_GLB = '/assets/models/cantilever-villa-levels.glb';
const FORBIDDEN_KEY_RE = /^(password|passwordHash|secret|sessionSecret|totpSecret|totpTempSecret|csrfToken|sessionId|token)$/i;

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.warn(`[export-static] Failed to read ${filePath}:`, err.message);
    return fallback;
  }
}

function assertNoForbiddenKeys(val, label, trail = '') {
  if (Array.isArray(val)) {
    val.forEach((item, i) => assertNoForbiddenKeys(item, label, `${trail}[${i}]`));
    return;
  }
  if (val && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) {
      if (FORBIDDEN_KEY_RE.test(k)) {
        throw new Error(`Refusing to export forbidden key "${k}" at ${label}:${trail}.${k}`);
      }
      assertNoForbiddenKeys(v, label, `${trail}.${k}`);
    }
  }
}

const copiedMap = new Map();
const skippedLarge = [];

function resolveUploadToStatic(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.startsWith('/uploads/')) return rawUrl;
  const rel = rawUrl.slice('/uploads/'.length).replace(/\\/g, '/');
  // Never export private original folders
  if (rel.startsWith('tours-originals/') || rel.startsWith('walkthroughs-originals/')) {
    return '';
  }
  if (copiedMap.has(rawUrl)) return copiedMap.get(rawUrl);

  const absSrc = path.resolve(UPLOAD_DIR, rel);
  if (!absSrc.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(absSrc)) {
    console.warn(`[export-static] Missing upload skipped: ${rawUrl}`);
    return '';
  }
  const stat = fs.statSync(absSrc);
  if (!stat.isFile()) return '';
  if (stat.size >= MAX_STATIC_FILE_BYTES) {
    const ext = path.extname(absSrc).toLowerCase();
    const fallback = ext === '.glb' || ext === '.gltf' ? FALLBACK_GLB : '';
    skippedLarge.push({ url: rawUrl, mb: +(stat.size / 1048576).toFixed(2), fallback });
    copiedMap.set(rawUrl, fallback);
    return fallback;
  }

  const absDst = path.resolve(OUT_MEDIA_DIR, rel);
  if (!absDst.startsWith(OUT_MEDIA_DIR + path.sep)) return '';
  fs.mkdirSync(path.dirname(absDst), { recursive: true });
  fs.copyFileSync(absSrc, absDst);
  const publicUrl = `/static-media/${rel}`;
  copiedMap.set(rawUrl, publicUrl);
  return publicUrl;
}

function rewriteUploads(val) {
  if (typeof val === 'string') {
    if (val.startsWith('/uploads/')) return resolveUploadToStatic(val);
    return val;
  }
  if (Array.isArray(val)) return val.map((item) => rewriteUploads(item));
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (k === 'processingJobs' || k === 'revisions' || k === 'originalUrl') continue;
      out[k] = rewriteUploads(v);
    }
    return out;
  }
  return val;
}

function stripFallbackModelIfOversized(project) {
  if (!project || !project.model3d) return project;
  const std = project.model3d.standardUrl;
  const lods = project.model3d.lods;
  if (std === FALLBACK_GLB && lods) {
    // Drop broken >80MB LOD pointers so static hosting cleanly loads the fallback GLB
    const cleanLods = {};
    let keptAny = false;
    for (const [k, v] of Object.entries(lods)) {
      if (k !== 'manifestUrl' && typeof v === 'string' && v.startsWith('/static-media/')) {
        cleanLods[k] = v;
        keptAny = true;
      }
    }
    project.model3d = {
      ...project.model3d,
      standardUrl: FALLBACK_GLB,
      highQualityUrl: FALLBACK_GLB,
      lods: keptAny ? cleanLods : undefined,
      notes: 'Static preview uses the bundled GLB because the uploaded high-res model exceeds GitHub’s 100 MB single-file limit.',
    };
  }
  return project;
}

// Clean output folders before exporting
fs.rmSync(OUT_DATA_DIR, { recursive: true, force: true });
fs.rmSync(OUT_MEDIA_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DATA_DIR, { recursive: true });
fs.mkdirSync(OUT_MEDIA_DIR, { recursive: true });

// 1. Published CMS snapshot (NEVER drafts/secrets)
const cmsDb = readJsonSafe(path.join(DATA_DIR, 'cms-db.json'), null);
if (cmsDb?.published) {
  const pub = rewriteUploads(cmsDb.published);
  const payload = { published: pub, updatedAt: cmsDb.updatedAt || new Date().toISOString() };
  assertNoForbiddenKeys(payload, 'cms-public.json');
  fs.writeFileSync(path.join(OUT_DATA_DIR, 'cms-public.json'), JSON.stringify(payload, null, 2), 'utf8');
}

// 2. Published Virtual Tours only
const allTours = readJsonSafe(path.join(DATA_DIR, 'virtual-tours.json'), []);
const pubTours = (Array.isArray(allTours) ? allTours : [])
  .filter((t) => t && t.status === 'published')
  .map((t) => rewriteUploads(t));
const toursPayload = { tours: pubTours };
assertNoForbiddenKeys(toursPayload, 'virtual-tours.json');
fs.writeFileSync(path.join(OUT_DATA_DIR, 'virtual-tours.json'), JSON.stringify(toursPayload, null, 2), 'utf8');

// 3. Published Walkthroughs only
const allWts = readJsonSafe(path.join(DATA_DIR, 'walkthroughs.json'), []);
const pubWts = (Array.isArray(allWts) ? allWts : [])
  .filter((w) => w && w.status === 'published')
  .map((w) => rewriteUploads(w));
const wtsPayload = { walkthroughs: pubWts };
assertNoForbiddenKeys(wtsPayload, 'walkthroughs.json');
fs.writeFileSync(path.join(OUT_DATA_DIR, 'walkthroughs.json'), JSON.stringify(wtsPayload, null, 2), 'utf8');

// 4. Public Projects
const allProjects = readJsonSafe(path.join(DATA_DIR, 'projects-db.json'), null);
if (Array.isArray(allProjects) && allProjects.length > 0) {
  const pubProjects = allProjects
    .filter((p) => p && p.publicationStatus !== 'Draft')
    .map((p) => stripFallbackModelIfOversized(rewriteUploads(p)));
  const projPayload = { projects: pubProjects };
  assertNoForbiddenKeys(projPayload, 'projects.json');
  fs.writeFileSync(path.join(OUT_DATA_DIR, 'projects.json'), JSON.stringify(projPayload, null, 2), 'utf8');
}

const totalBytes = [...new Set(copiedMap.values())]
  .filter((v) => v && v.startsWith('/static-media/'))
  .reduce((acc, v) => {
    const abs = path.join(ROOT, 'public', v.slice(1));
    return acc + (fs.existsSync(abs) ? fs.statSync(abs).size : 0);
  }, 0);

console.log(
  `[export-static] Exported ${copiedMap.size - skippedLarge.length} media file(s) (${(totalBytes / 1048576).toFixed(2)} MB) + ${pubTours.length} tour(s) + ${pubWts.length} walkthrough(s) cleanly.`
);
if (skippedLarge.length > 0) {
  console.warn('[export-static] Skipped files >= 80 MB (GitHub 100 MB limit):');
  for (const s of skippedLarge) {
    console.warn(`  - ${s.url} (${s.mb} MB) -> fallback: ${s.fallback || 'removed'}`);
  }
}
