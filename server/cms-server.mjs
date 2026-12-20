import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cancelJob,
  cleanupJobArtifacts,
  createLocalJob,
  getJobOutputFile,
  getJobStatus,
  getSystemTelemetry,
  inspectArchiveOrFile,
  openNativeZipPicker,
} from './local-3d-processor.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const ORIGINALS_DIR = path.join(UPLOAD_DIR, 'originals');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(ORIGINALS_DIR, { recursive: true });

const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const DB_FILE = path.join(DATA_DIR, 'cms-db.json');
const MEDIA_FILE = path.join(DATA_DIR, 'media.json');

const PORT = Number(process.env.ASK_CMS_PORT || 4175);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const STORAGE_QUOTA_BYTES = 100 * 1024 * 1024 * 1024; // 100 GB
const MAX_UPLOAD_BYTES = Number(process.env.ASK_MAX_UPLOAD_MB || 500) * 1024 * 1024;

// Persist secret key across restarts in server/data/.secret
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
let SESSION_SECRET = process.env.ASK_SESSION_SECRET || '';
if (!SESSION_SECRET) {
  if (fs.existsSync(SECRET_FILE)) {
    SESSION_SECRET = fs.readFileSync(SECRET_FILE, 'utf8').trim();
  } else {
    SESSION_SECRET = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, SESSION_SECRET, { mode: 0o600 });
  }
}

// Rate limiter: max 5 failed attempts per 15 min per IP+email
const loginAttempts = new Map();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password, salt, expectedHash) {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

function getClientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
}

function sendJson(res, status, body, extraHeaders = {}) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(json);
}

function readBody(req, maxBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function requireAuth(req, res) {
  const cookies = parseCookies(req);
  const session = verifySession(cookies.ask_cms_session);
  if (!session) {
    sendJson(res, 401, { error: 'Authentication required' });
    return null;
  }
  return session;
}

const MIME_MAP = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.pdf': 'application/pdf',
};

function getMediaUsage(mediaUrl, db) {
  const raw = JSON.stringify(db?.draft || {}) + JSON.stringify(db?.published || {});
  return raw.includes(mediaUrl);
}

function computeStorageStats(mediaList) {
  const usedBytes = mediaList.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
  return {
    usedBytes,
    quotaBytes: STORAGE_QUOTA_BYTES,
    maxUploadBytes: MAX_UPLOAD_BYTES,
    assetCount: mediaList.length,
  };
}

function logActivity(db, actor, action, target) {
  db.activityLog = [
    {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      actor,
      action,
      target,
    },
    ...(db.activityLog || []),
  ].slice(0, 60);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    // Serve uploaded files with Range support for video streaming
    if (pathname.startsWith('/uploads/') && req.method === 'GET') {
      const safeRel = path.normalize(pathname.replace(/^\/uploads\//, '')).replace(/^(\.\.[/\\])+/, '');
      const fullPath = path.join(UPLOAD_DIR, safeRel);
      if (!fullPath.startsWith(UPLOAD_DIR) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const stat = fs.statSync(fullPath);
      const ext = path.extname(fullPath).toLowerCase();
      const mime = MIME_MAP[ext] || 'application/octet-stream';
      const range = req.headers.range;

      if (range) {
        const match = /bytes=(\d+)-(\d*)/.exec(range);
        const start = match ? parseInt(match[1], 10) : 0;
        const end = match && match[2] ? parseInt(match[2], 10) : stat.size - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': mime,
        });
        fs.createReadStream(fullPath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': stat.size,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=31536000',
        });
        fs.createReadStream(fullPath).pipe(res);
      }
      return;
    }

    // AUTH: Session status
    if (pathname === '/api/auth/session' && req.method === 'GET') {
      const auth = readJson(AUTH_FILE, { admins: [] });
      const needsSetup = !auth.admins || auth.admins.length === 0;
      const cookies = parseCookies(req);
      const session = verifySession(cookies.ask_cms_session);
      sendJson(res, 200, {
        authenticated: Boolean(session),
        needsSetup,
        user: session ? { email: session.email, role: session.role, exp: session.exp } : null,
      });
      return;
    }

    // AUTH: First-time admin setup (only allowed when no admins exist)
    if (pathname === '/api/auth/setup' && req.method === 'POST') {
      const auth = readJson(AUTH_FILE, { admins: [] });
      if (auth.admins && auth.admins.length > 0) {
        sendJson(res, 403, { error: 'Admin account already configured' });
        return;
      }
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!email.includes('@') || password.length < 8) {
        sendJson(res, 400, { error: 'Valid email and password (min 8 chars) required' });
        return;
      }
      const { salt, hash } = hashPassword(password);
      auth.admins = [{ email, salt, hash, role: 'Administrator', createdAt: new Date().toISOString() }];
      writeJson(AUTH_FILE, auth);

      const exp = Date.now() + SESSION_TTL_MS;
      const token = signSession({ email, role: 'Administrator', exp });
      sendJson(
        res,
        201,
        { authenticated: true, user: { email, role: 'Administrator', exp } },
        {
          'Set-Cookie': `ask_cms_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
        }
      );
      return;
    }

    // AUTH: Login with rate limiting
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const ip = getClientIp(req);
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const key = `${ip}:${email}`;
      const now = Date.now();
      const record = loginAttempts.get(key) || { count: 0, resetAt: now + RATE_WINDOW_MS };
      if (now > record.resetAt) {
        record.count = 0;
        record.resetAt = now + RATE_WINDOW_MS;
      }
      if (record.count >= MAX_ATTEMPTS) {
        const retrySec = Math.ceil((record.resetAt - now) / 1000);
        sendJson(
          res,
          429,
          { error: `Too many failed attempts. Try again in ${retrySec}s.` },
          { 'Retry-After': String(retrySec) }
        );
        return;
      }

      const auth = readJson(AUTH_FILE, { admins: [] });
      const admin = (auth.admins || []).find((a) => a.email === email);
      if (!admin || !verifyPassword(password, admin.salt, admin.hash)) {
        record.count += 1;
        loginAttempts.set(key, record);
        sendJson(res, 401, { error: 'Invalid credentials' });
        return;
      }

      loginAttempts.delete(key);
      const exp = Date.now() + SESSION_TTL_MS;
      const token = signSession({ email: admin.email, role: admin.role, exp });
      sendJson(
        res,
        200,
        { authenticated: true, user: { email: admin.email, role: admin.role, exp } },
        {
          'Set-Cookie': `ask_cms_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
        }
      );
      return;
    }

    // AUTH: Logout
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      sendJson(
        res,
        200,
        { authenticated: false },
        { 'Set-Cookie': 'ask_cms_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' }
      );
      return;
    }

    // CMS: Public published snapshot
    if (pathname === '/api/cms/public' && req.method === 'GET') {
      const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
      sendJson(res, 200, { published: db.published, updatedAt: db.updatedAt || null });
      return;
    }

    // CMS: Admin full state
    if (pathname === '/api/cms/admin' && req.method === 'GET') {
      const session = requireAuth(req, res);
      if (!session) return;
      const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
      const media = readJson(MEDIA_FILE, []);
      sendJson(res, 200, {
        ...db,
        media,
        storage: computeStorageStats(media),
      });
      return;
    }

    // CMS: Save draft
    if (pathname === '/api/cms/draft' && req.method === 'PUT') {
      const session = requireAuth(req, res);
      if (!session) return;
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
      db.draft = body.draft;
      db.updatedAt = new Date().toISOString();
      if (!db.published) db.published = body.draft;
      logActivity(db, session.email, 'Saved Draft', body.summary || 'Updated draft workspace');
      writeJson(DB_FILE, db);
      sendJson(res, 200, { ok: true, updatedAt: db.updatedAt, activityLog: db.activityLog });
      return;
    }

    // CMS: Publish draft + record revision
    if (pathname === '/api/cms/publish' && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
      const snapshot = body.snapshot || db.draft;
      if (!snapshot) {
        sendJson(res, 400, { error: 'No draft snapshot to publish' });
        return;
      }
      db.draft = snapshot;
      db.published = snapshot;
      db.updatedAt = new Date().toISOString();
      const rev = {
        id: `rev-${Date.now()}`,
        timestamp: db.updatedAt,
        actor: session.email,
        summary: body.summary || 'Published website update',
        snapshot,
      };
      db.revisions = [rev, ...(db.revisions || [])].slice(0, 25);
      logActivity(db, session.email, 'Published', rev.summary);
      writeJson(DB_FILE, db);
      sendJson(res, 200, {
        ok: true,
        updatedAt: db.updatedAt,
        revisions: db.revisions,
        activityLog: db.activityLog,
      });
      return;
    }

    // CMS: Revert to revision
    if (pathname === '/api/cms/revert' && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
      const rev = (db.revisions || []).find((r) => r.id === body.revisionId);
      if (!rev) {
        sendJson(res, 404, { error: 'Revision not found' });
        return;
      }
      db.draft = rev.snapshot;
      db.published = rev.snapshot;
      db.updatedAt = new Date().toISOString();
      logActivity(db, session.email, 'Reverted', `Restored revision ${rev.id}`);
      writeJson(DB_FILE, db);
      sendJson(res, 200, { ok: true, draft: db.draft, published: db.published, activityLog: db.activityLog });
      return;
    }

    // MEDIA: List library
    if (pathname === '/api/media' && req.method === 'GET') {
      const session = requireAuth(req, res);
      if (!session) return;
      const media = readJson(MEDIA_FILE, []);
      const db = readJson(DB_FILE, {});
      const enriched = media.map((m) => ({ ...m, inUse: getMediaUsage(m.url, db) }));
      sendJson(res, 200, { media: enriched, storage: computeStorageStats(media) });
      return;
    }

    // MEDIA: Upload file (raw binary stream with metadata headers)
    if (pathname === '/api/media/upload' && req.method === 'PUT') {
      const session = requireAuth(req, res);
      if (!session) return;
      const rawName = decodeURIComponent(String(req.headers['x-file-name'] || 'asset.bin'));
      const folder = String(req.headers['x-folder'] || 'general').replace(/[^a-zA-Z0-9_-]/g, '');
      const mimeType = String(req.headers['x-mime-type'] || 'application/octet-stream');
      const width = Number(req.headers['x-width'] || 0) || undefined;
      const height = Number(req.headers['x-height'] || 0) || undefined;

      const buffer = await readBody(req, MAX_UPLOAD_BYTES);
      const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storedName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}`;
      const outPath = path.join(ORIGINALS_DIR, storedName);
      fs.writeFileSync(outPath, buffer);

      const urlPath = `/uploads/originals/${storedName}`;
      const item = {
        id: crypto.randomUUID(),
        name: rawName,
        storedName,
        url: urlPath,
        folder,
        mimeType,
        size: buffer.length,
        width,
        height,
        uploadedAt: new Date().toISOString(),
        uploadedBy: session.email,
      };
      const media = readJson(MEDIA_FILE, []);
      media.unshift(item);
      writeJson(MEDIA_FILE, media);

      const db = readJson(DB_FILE, { activityLog: [] });
      logActivity(db, session.email, 'Uploaded Media', `${rawName} (${folder})`);
      writeJson(DB_FILE, db);

      sendJson(res, 201, { item, storage: computeStorageStats(media) });
      return;
    }

    // MEDIA: Rename / move folder
    if (pathname.startsWith('/api/media/') && req.method === 'PATCH') {
      const session = requireAuth(req, res);
      if (!session) return;
      const id = pathname.slice('/api/media/'.length);
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const media = readJson(MEDIA_FILE, []);
      const idx = media.findIndex((m) => m.id === id);
      if (idx === -1) {
        sendJson(res, 404, { error: 'Media asset not found' });
        return;
      }
      if (body.name) media[idx].name = String(body.name);
      if (body.folder) media[idx].folder = String(body.folder);
      writeJson(MEDIA_FILE, media);
      sendJson(res, 200, { item: media[idx] });
      return;
    }

    // MEDIA: Delete asset (checks usage unless force=true)
    if (pathname.startsWith('/api/media/') && req.method === 'DELETE') {
      const session = requireAuth(req, res);
      if (!session) return;
      const id = pathname.slice('/api/media/'.length);
      const force = url.searchParams.get('force') === 'true';
      const media = readJson(MEDIA_FILE, []);
      const idx = media.findIndex((m) => m.id === id);
      if (idx === -1) {
        sendJson(res, 404, { error: 'Media asset not found' });
        return;
      }
      const target = media[idx];
      const db = readJson(DB_FILE, {});
      const inUse = getMediaUsage(target.url, db);
      if (inUse && !force) {
        sendJson(res, 409, { error: 'Asset is currently used on the website', inUse: true });
        return;
      }
      const fullPath = path.join(ORIGINALS_DIR, target.storedName);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      media.splice(idx, 1);
      writeJson(MEDIA_FILE, media);
      logActivity(db, session.email, 'Deleted Media', target.name);
      writeJson(DB_FILE, db);
      sendJson(res, 200, { ok: true, storage: computeStorageStats(media) });
      return;
    }

    // LOCAL 3D PROCESSOR: System Telemetry
    if (pathname === '/api/local-3d/telemetry' && req.method === 'GET') {
      const session = requireAuth(req, res);
      if (!session) return;
      sendJson(res, 200, getSystemTelemetry());
      return;
    }

    // LOCAL 3D PROCESSOR: Native OS File Picker (Zero browser memory)
    if (pathname === '/api/local-3d/pick-zip' && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const picked = await openNativeZipPicker();
      sendJson(res, 200, { filePath: picked });
      return;
    }

    // LOCAL 3D PROCESSOR: Inspect 5GB+ ZIP or 3D file locally
    if (pathname === '/api/local-3d/inspect' && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const info = await inspectArchiveOrFile(String(body.filePath || ''));
      sendJson(res, 200, info);
      return;
    }

    // LOCAL 3D PROCESSOR: Start Optimization Job
    if (pathname === '/api/local-3d/jobs' && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const job = createLocalJob(body);
      sendJson(res, 201, getJobStatus(job.id));
      return;
    }

    // LOCAL 3D PROCESSOR: Job Status & Cancel
    if (pathname.startsWith('/api/local-3d/jobs/') && req.method === 'GET') {
      const session = requireAuth(req, res);
      if (!session) return;
      const jobId = pathname.slice('/api/local-3d/jobs/'.length);
      const status = getJobStatus(jobId);
      if (!status) {
        sendJson(res, 404, { error: 'Job not found' });
        return;
      }
      sendJson(res, 200, status);
      return;
    }

    if (pathname.startsWith('/api/local-3d/jobs/') && pathname.endsWith('/cancel') && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const jobId = pathname.slice('/api/local-3d/jobs/'.length, -'/cancel'.length);
      sendJson(res, 200, { cancelled: cancelJob(jobId) });
      return;
    }

    // LOCAL 3D PROCESSOR: Local Preview Asset Streaming
    if (pathname.startsWith('/api/local-3d/preview/') && req.method === 'GET') {
      const session = requireAuth(req, res);
      if (!session) return;
      const parts = pathname.slice('/api/local-3d/preview/'.length).split('/');
      const [jobId, fileName] = parts;
      const full = getJobOutputFile(jobId, fileName || '');
      if (!full) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const stat = fs.statSync(full);
      const mime = fileName.endsWith('.json') ? 'application/json' : 'model/gltf-binary';
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': stat.size });
      fs.createReadStream(full).pipe(res);
      return;
    }

    // LOCAL 3D PROCESSOR: Publish ONLY optimized assets to project versioned folder
    if (pathname === '/api/local-3d/publish' && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const { jobId, projectId } = body;
      const job = getJobStatus(jobId);
      if (!job || job.status !== 'ready') {
        sendJson(res, 400, { error: 'Job is not ready to publish' });
        return;
      }
      const safeProj = String(projectId || job.projectId || 'ASK-PROJECT').replace(/[^a-zA-Z0-9_-]/g, '');
      const version = `v${Date.now()}`;
      const destDir = path.join(UPLOAD_DIR, 'models', safeProj, version);
      fs.mkdirSync(destDir, { recursive: true });

      const files = ['high.glb', 'medium.glb', 'low.glb', 'mobile.glb', 'manifest.json'];
      const publishedUrls = {};
      for (const f of files) {
        const src = getJobOutputFile(jobId, f);
        if (src) {
          fs.copyFileSync(src, path.join(destDir, f));
          publishedUrls[f.replace(/\..+$/, '')] = `/uploads/models/${safeProj}/${version}/${f}`;
        }
      }

      const db = readJson(DB_FILE, { activityLog: [] });
      logActivity(db, session.email, 'Published 3D LODs', `${safeProj} (${version})`);
      writeJson(DB_FILE, db);

      // Remove staging output & any remaining temp files now that compressed LODs are published
      cleanupJobArtifacts(jobId);

      sendJson(res, 200, {
        ok: true,
        projectId: safeProj,
        version,
        urls: publishedUrls,
        manifest: job.manifest,
      });
      return;
    }

    // LOCAL 3D PROCESSOR: Import optimized images/videos/blueprints from ASK_READY.zip
    if (pathname === '/api/local-3d/import-assets' && req.method === 'POST') {
      const session = requireAuth(req, res);
      if (!session) return;
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const { filePath, projectId } = body;
      if (!filePath || !fs.existsSync(filePath)) {
        sendJson(res, 404, { error: 'ZIP file not found on disk' });
        return;
      }
      const safeProj = String(projectId || 'ASK-PROJECT').replace(/[^a-zA-Z0-9_-]/g, '');
      const version = `v${Date.now()}`;
      const destDir = path.join(UPLOAD_DIR, 'packages', safeProj, version);
      fs.mkdirSync(destDir, { recursive: true });

      const pyHelper = path.join(__dirname, 'zip-helper.py');
      const result = await new Promise((resolve, reject) => {
        const py = spawn('python', [pyHelper, 'extract-assets', filePath, destDir]);
        let stdout = '';
        let stderr = '';
        py.stdout.on('data', (d) => (stdout += d.toString()));
        py.stderr.on('data', (d) => (stderr += d.toString()));
        py.on('close', (code) => {
          if (code !== 0) reject(new Error(stderr.trim() || 'Asset extraction failed'));
          else {
            try {
              resolve(JSON.parse(stdout));
            } catch {
              reject(new Error('Invalid asset extraction output'));
            }
          }
        });
      });

      const basePrefix = `/uploads/packages/${safeProj}/${version}`;
      const importedUrls = {
        images: (result.imported?.images || []).map((r) => `${basePrefix}/${r}`),
        thumbnails: (result.imported?.thumbnails || []).map((r) => `${basePrefix}/${r}`),
        videos: (result.imported?.videos || []).map((r) => `${basePrefix}/${r}`),
        blueprints: (result.imported?.blueprints || []).map((r) => `${basePrefix}/${r}`),
      };

      const db = readJson(DB_FILE, { activityLog: [] });
      logActivity(
        db,
        session.email,
        'Imported ASK Package Assets',
        `${safeProj} (${importedUrls.images.length} images, ${importedUrls.videos.length} videos, ${importedUrls.blueprints.length} PDFs)`
      );
      writeJson(DB_FILE, db);

      sendJson(res, 200, {
        ok: true,
        projectId: safeProj,
        version,
        imported: importedUrls,
      });
      return;
    }

    sendJson(res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Server error' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[ASK CMS Server] Listening on http://127.0.0.1:${PORT}`);
});
