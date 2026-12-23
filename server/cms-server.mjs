import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  LOCAL_OUT_ROOT,
  LOCAL_TMP_ROOT,
  cancelJob,
  cleanupJobArtifacts,
  createLocalJob,
  deleteJob,
  getActiveJobIds,
  getJobOutputFile,
  getJobStatus,
  getSystemTelemetry,
  inspectArchiveOrFile,
  listJobs,
  openNativeZipPicker,
  removeJobFromMemory,
  resolvePythonCommand,
} from './local-3d-processor.mjs';
import { runAutomaticCleanup } from './cleanup-service.mjs';
import {
  deleteTourMediaDirs,
  loadTours,
  parseImageDimensions,
  sanitizeTourId,
  sanitizeTourSlug,
  saveTours,
  stripPrivateTourFields,
  validateTourPayload,
} from './virtual-tours-service.mjs';
import {
  deleteWalkthroughMediaDirs,
  loadWalkthroughs,
  saveWalkthroughs,
  stripPrivateWalkthroughFields,
  validateWalkthroughPayload,
} from './walkthroughs-service.mjs';
import {
  HAS_ARGON2,
  PREVIEW_ALLOWED_FILES,
  appendAuditEvent,
  buildSecurityHeaders,
  buildTotpUri,
  createRateLimiter,
  generateTotpSecret,
  hashPassword,
  isAllowedHost,
  isAllowedOrigin,
  isPlainObject,
  needsPasswordRehash,
  parseCookiesSafe,
  parseHttpRange,
  readJson,
  readRecentAuditEvents,
  resolveSafeChildPath,
  safeJsonParse,
  sanitizeProjectFolderId,
  validateCmsDraft,
  validateContactEnquiry,
  validateEmail,
  validatePasswordStrength,
  validatePrivacyRequest,
  validateProjectsPayload,
  validateUploadedFile,
  verifyPassword,
  verifyTotp,
  writeJsonAtomic,
} from './security-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(process.env.ASK_DATA_DIR || path.join(__dirname, 'data'));
const UPLOAD_DIR = path.resolve(process.env.ASK_UPLOAD_DIR || path.join(__dirname, 'uploads'));
const ORIGINALS_DIR = path.join(UPLOAD_DIR, 'originals');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(ORIGINALS_DIR, { recursive: true });

const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const DB_FILE = path.join(DATA_DIR, 'cms-db.json');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects-db.json');
const MEDIA_FILE = path.join(DATA_DIR, 'media.json');
const ENQUIRIES_FILE = path.join(DATA_DIR, 'enquiries.json');
const PRIVACY_REQ_FILE = path.join(DATA_DIR, 'privacy-requests.json');
const CONSENT_FILE = path.join(DATA_DIR, 'consent-records.json');
const AUDIT_FILE = path.join(DATA_DIR, 'security-audit.jsonl');
const TOURS_FILE = path.join(DATA_DIR, 'virtual-tours.json');
const TOURS_PUBLIC_DIR = path.join(UPLOAD_DIR, 'tours');
const TOURS_ORIGINALS_DIR = path.join(UPLOAD_DIR, 'tours-originals');
const MAX_TOUR_UPLOAD_BYTES = Number(process.env.ASK_MAX_TOUR_UPLOAD_MB || 50) * 1024 * 1024;
const WALKTHROUGHS_FILE = path.join(DATA_DIR, 'walkthroughs.json');
const WT_PUBLIC_DIR = path.join(UPLOAD_DIR, 'walkthroughs');
const WT_ORIGINALS_DIR = path.join(UPLOAD_DIR, 'walkthroughs-originals');
const MAX_WT_UPLOAD_BYTES = Number(process.env.ASK_MAX_WT_UPLOAD_MB || 250) * 1024 * 1024;
fs.mkdirSync(TOURS_PUBLIC_DIR, { recursive: true });
fs.mkdirSync(TOURS_ORIGINALS_DIR, { recursive: true });
fs.mkdirSync(WT_PUBLIC_DIR, { recursive: true });
fs.mkdirSync(WT_ORIGINALS_DIR, { recursive: true });
loadTours(TOURS_FILE); // seed demo tour on first run
loadWalkthroughs(WALKTHROUGHS_FILE); // seed demo walkthrough on first run

const PORT = Number(process.env.ASK_CMS_PORT || 4175);
const BIND_HOST = process.env.ASK_BIND_HOST || '127.0.0.1';
const TRUST_PROXY = process.env.ASK_TRUST_PROXY === '1';
const ENABLE_CLAMAV = process.env.ASK_ENABLE_CLAMAV === '1';
const FORCE_SECURE_COOKIE = process.env.ASK_COOKIE_SECURE === '1';
const SESSION_ABSOLUTE_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const SESSION_IDLE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const STORAGE_QUOTA_BYTES = Number(process.env.ASK_STORAGE_QUOTA_GB || 100) * 1024 * 1024 * 1024;
const MAX_UPLOAD_BYTES = Number(process.env.ASK_MAX_UPLOAD_MB || 500) * 1024 * 1024;
const MAX_UPLOAD_FILES = Number(process.env.ASK_MAX_UPLOAD_FILES || 5000);
const EXTRA_HOSTS = String(process.env.ASK_ALLOWED_HOSTS || '').split(',').map((s) => s.trim()).filter(Boolean);
const EXTRA_ORIGINS = String(process.env.ASK_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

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

const ADMIN_ROLES = new Set(['Super Administrator', 'Administrator', 'super_admin']);
const STAFF_ROLES = new Set(['Super Administrator', 'Administrator', 'super_admin', 'Staff']);
const ALL_CMS_ROLES = new Set(['Super Administrator', 'Administrator', 'super_admin', 'Staff', 'Architect']);

// Rate limiters (bounded Maps with automatic expiry pruning)
const globalLimiter = createRateLimiter({ max: 240, windowMs: 60_000 });
const loginEmailLimiter = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 });
const loginIpLimiter = createRateLimiter({ max: 20, windowMs: 15 * 60 * 1000 });
const uploadLimiter = createRateLimiter({ max: 30, windowMs: 15 * 60 * 1000 });
const enquiryLimiter = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 });

// Serialized write lock per file to prevent read-modify-write corruption
const writeQueues = new Map();
function withWriteLock(key, fn) {
  const prev = writeQueues.get(key) || Promise.resolve();
  const next = prev.then(() => fn(), () => fn());
  writeQueues.set(key, next.finally(() => {
    if (writeQueues.get(key) === next) writeQueues.delete(key);
  }));
  return next;
}

function getClientIp(req) {
  if (TRUST_PROXY && req.headers['x-forwarded-for']) {
    return String(req.headers['x-forwarded-for']).split(',')[0].trim();
  }
  return String(req.socket.remoteAddress || 'unknown').trim();
}

function isRequestHttps(req) {
  if (FORCE_SECURE_COOKIE) return true;
  if (req.socket?.encrypted) return true;
  if (TRUST_PROXY && String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https') return true;
  return false;
}

function signToken(rawId) {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(rawId).digest('base64url');
  return `${rawId}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const idx = token.lastIndexOf('.');
  const rawId = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  if (!rawId || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(rawId).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return rawId;
}

function loadSessions() {
  const now = Date.now();
  const list = readJson(SESSIONS_FILE, []);
  if (!Array.isArray(list)) return [];
  return list.filter((s) => s && s.exp > now && s.lastSeenAt + SESSION_IDLE_TTL_MS > now);
}

function saveSessions(sessions) {
  writeJsonAtomic(SESSIONS_FILE, sessions, { sensitive: true });
}

function createServerSession(user, req) {
  const now = Date.now();
  const sessionId = crypto.randomBytes(24).toString('base64url');
  const csrfToken = crypto.randomBytes(24).toString('base64url');
  const exp = now + SESSION_ABSOLUTE_TTL_MS;
  const record = {
    id: sessionId,
    email: user.email,
    role: user.role || 'Administrator',
    csrfToken,
    createdAt: now,
    lastSeenAt: now,
    exp,
    ip: getClientIp(req),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 160),
  };
  const sessions = loadSessions();
  // Cap active sessions per user to 10 (evict oldest)
  const userSessions = sessions.filter((s) => s.email === user.email);
  const others = sessions.filter((s) => s.email !== user.email);
  const trimmedUser = [...userSessions.slice(-9), record];
  saveSessions([...others, ...trimmedUser]);
  return record;
}

function getActiveSession(req, { touch = false } = {}) {
  const cookies = parseCookiesSafe(req.headers.cookie);
  const sid = verifySignedToken(cookies.ask_cms_session);
  if (!sid) return null;
  const sessions = loadSessions();
  const idx = sessions.findIndex((s) => s.id === sid);
  if (idx === -1) return null;
  const sess = sessions[idx];
  const now = Date.now();
  if (now > sess.exp || now > sess.lastSeenAt + SESSION_IDLE_TTL_MS) {
    sessions.splice(idx, 1);
    saveSessions(sessions);
    return null;
  }
  if (touch && now - sess.lastSeenAt > 60_000) {
    sess.lastSeenAt = now;
    saveSessions(sessions);
  }
  return sess;
}

function revokeSessionById(sessionId) {
  const sessions = loadSessions().filter((s) => s.id !== sessionId);
  saveSessions(sessions);
}

function revokeUserSessions(email, exceptSessionId = null) {
  const sessions = loadSessions().filter(
    (s) => s.email !== email || (exceptSessionId && s.id === exceptSessionId)
  );
  saveSessions(sessions);
}

function buildAuthCookies(session, req) {
  const secureAttr = isRequestHttps(req) ? '; Secure' : '';
  const maxAge = Math.floor(SESSION_ABSOLUTE_TTL_MS / 1000);
  const signed = signToken(session.id);
  return [
    `ask_cms_session=${encodeURIComponent(signed)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secureAttr}`,
    `ask_cms_csrf=${encodeURIComponent(session.csrfToken)}; SameSite=Lax; Path=/; Max-Age=${maxAge}${secureAttr}`,
  ];
}

function buildLogoutCookies(req) {
  const secureAttr = isRequestHttps(req) ? '; Secure' : '';
  return [
    `ask_cms_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureAttr}`,
    `ask_cms_csrf=; SameSite=Lax; Path=/; Max-Age=0${secureAttr}`,
  ];
}

function applyCorsHeaders(req, headers) {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin, EXTRA_ORIGINS)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function sendJson(req, res, status, body, extraHeaders = {}) {
  const json = JSON.stringify(body);
  const headers = applyCorsHeaders(req, {
    ...buildSecurityHeaders({ isHttps: isRequestHttps(req), kind: 'api' }),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.writeHead(status, headers);
  res.end(json);
}

function sendError(req, res, status, message, extraHeaders = {}) {
  sendJson(req, res, status, { error: message }, extraHeaders);
}

function readBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > maxBytes) {
        aborted = true;
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

async function readJsonBody(req, res, maxBytes = 10 * 1024 * 1024) {
  const buf = await readBody(req, maxBytes);
  const parsed = safeJsonParse(buf.toString('utf8'));
  if (!parsed.ok) {
    sendError(req, res, 400, parsed.error);
    return { ok: false, body: null };
  }
  if (!isPlainObject(parsed.value)) {
    sendError(req, res, 400, 'JSON object body required.');
    return { ok: false, body: null };
  }
  return { ok: true, body: parsed.value };
}

function verifyCsrf(req, session) {
  const headerToken = String(req.headers['x-csrf-token'] || '');
  if (!headerToken || !session?.csrfToken) return false;
  const a = Buffer.from(headerToken);
  const b = Buffer.from(session.csrfToken);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function requireAuth(req, res, { roles = ALL_CMS_ROLES, requireCsrf = false } = {}) {
  const session = getActiveSession(req, { touch: true });
  if (!session) {
    sendError(req, res, 401, 'Authentication required');
    return null;
  }
  if (roles && !roles.has(session.role)) {
    appendAuditEvent(AUDIT_FILE, {
      event: 'AUTHZ_DENY',
      actor: session.email,
      ip: getClientIp(req),
      target: req.url,
      outcome: 'denied',
    });
    sendError(req, res, 403, 'Insufficient permissions');
    return null;
  }
  if (requireCsrf && !verifyCsrf(req, session)) {
    appendAuditEvent(AUDIT_FILE, {
      event: 'CSRF_FAIL',
      actor: session.email,
      ip: getClientIp(req),
      target: req.url,
      outcome: 'blocked',
    });
    sendError(req, res, 403, 'Invalid or missing CSRF token');
    return null;
  }
  return session;
}

function getMediaUsage(mediaUrl, db, projects) {
  const raw = JSON.stringify(db?.draft || {}) + JSON.stringify(db?.published || {}) + JSON.stringify(projects || []);
  return raw.includes(mediaUrl);
}

function computeStorageStats(mediaList) {
  const usedBytes = mediaList.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
  return {
    usedBytes,
    quotaBytes: STORAGE_QUOTA_BYTES,
    maxUploadBytes: MAX_UPLOAD_BYTES,
    assetCount: mediaList.length,
    maxAssetCount: MAX_UPLOAD_FILES,
  };
}

function logActivity(db, actor, action, target) {
  db.activityLog = [
    {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      actor,
      action,
      target: String(target || '').slice(0, 200),
    },
    ...(db.activityLog || []),
  ].slice(0, 100);
}

function scanWithClamAv(filePath) {
  return new Promise((resolve) => {
    if (!ENABLE_CLAMAV) {
      resolve({ clean: true, scanned: false });
      return;
    }
    const proc = spawn('clamscan', ['--no-summary', filePath]);
    let out = '';
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.stderr.on('data', (d) => (out += d.toString()));
    proc.on('error', () => resolve({ clean: false, scanned: false, error: 'ClamAV unavailable (fail-closed)' }));
    proc.on('close', (code) => {
      if (code === 0) resolve({ clean: true, scanned: true });
      else if (code === 1) resolve({ clean: false, scanned: true, error: 'Malware signature detected' });
      else resolve({ clean: false, scanned: false, error: 'Malware scan failed' });
    });
  });
}

function publicSessionView(session, authRecord = null) {
  return {
    email: session.email,
    role: session.role,
    exp: session.exp,
    mfaEnabled: Boolean(authRecord?.mfa?.enabled),
  };
}

function mapMimeForUploadExt(ext) {
  if (ext === '.svg') return { mime: 'image/svg+xml', kind: 'upload-sandbox' };
  if (ext === '.pdf') return { mime: 'application/pdf', kind: 'upload-sandbox' };
  const map = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
  };
  return { mime: map[ext] || 'application/octet-stream', kind: map[ext] ? 'upload-inline' : 'upload-sandbox' };
}

const server = http.createServer(async (req, res) => {
  const clientIp = getClientIp(req);
  const method = (req.method || 'GET').toUpperCase();

  try {
    // 1. Host header validation (mitigates DNS rebinding against 127.0.0.1)
    const hostHeader = req.headers.host || '';
    if (!isAllowedHost(hostHeader, EXTRA_HOSTS)) {
      appendAuditEvent(AUDIT_FILE, {
        event: 'SUSPICIOUS_REQUEST',
        ip: clientIp,
        target: `Invalid Host: ${hostHeader}`,
        outcome: 'blocked',
      });
      sendError(req, res, 403, 'Disallowed Host header');
      return;
    }

    // 2. Parse URL safely inside try/catch
    let url;
    try {
      url = new URL(req.url || '/', `http://${hostHeader}`);
    } catch {
      sendError(req, res, 400, 'Malformed request URL');
      return;
    }
    const pathname = url.pathname;

    // 3. Origin validation on state-changing requests
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const origin = req.headers.origin;
      if (origin && !isAllowedOrigin(origin, EXTRA_ORIGINS)) {
        appendAuditEvent(AUDIT_FILE, {
          event: 'ORIGIN_FAIL',
          ip: clientIp,
          target: `${method} ${pathname} (${origin})`,
          outcome: 'blocked',
        });
        sendError(req, res, 403, 'Cross-origin request rejected');
        return;
      }
    }

    // 4. CORS preflight
    if (method === 'OPTIONS') {
      const origin = req.headers.origin;
      if (!origin || !isAllowedOrigin(origin, EXTRA_ORIGINS)) {
        sendError(req, res, 403, 'Origin not allowed');
        return;
      }
      res.writeHead(204, applyCorsHeaders(req, {
        ...buildSecurityHeaders({ isHttps: isRequestHttps(req), kind: 'api' }),
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token, X-File-Name, X-Folder, X-Width, X-Height',
        'Access-Control-Max-Age': '600',
      }));
      res.end();
      return;
    }

    // 5. Global API rate limit
    if (pathname.startsWith('/api/')) {
      const gCheck = globalLimiter.check(clientIp);
      if (!gCheck.allowed) {
        sendError(req, res, 429, 'Rate limit exceeded. Slow down and try again.', {
          'Retry-After': String(gCheck.retrySec),
        });
        return;
      }
      globalLimiter.hit(clientIp);
    }

    // 6. Serve uploaded files safely with path/symlink containment & validated Range support
    if (pathname.startsWith('/uploads/') && method === 'GET') {
      const rawRel = pathname.slice('/uploads/'.length);
      const normRel = rawRel.replace(/\\/g, '/');
      // Private original panoramas & walkthrough originals are never publicly served
      if (
        normRel === 'tours-originals' ||
        normRel.startsWith('tours-originals/') ||
        normRel === 'walkthroughs-originals' ||
        normRel.startsWith('walkthroughs-originals/')
      ) {
        sendError(req, res, 404, 'Not found');
        return;
      }
      // Enforce published-only access on /uploads/tours/:tourId/* unless staff/admin session is active
      if (normRel.startsWith('tours/')) {
        const tourId = normRel.split('/')[1] || '';
        const tours = loadTours(TOURS_FILE);
        const tour = tours.find((t) => t.id === tourId);
        const session = getActiveSession(req);
        const isStaff = session && STAFF_ROLES.has(session.role);
        if (!tour || (tour.status !== 'published' && !isStaff)) {
          sendError(req, res, 404, 'Not found');
          return;
        }
      }
      // Enforce published-only access on /uploads/walkthroughs/:wtId/* unless staff/admin session is active
      if (normRel.startsWith('walkthroughs/')) {
        const wtId = normRel.split('/')[1] || '';
        const list = loadWalkthroughs(WALKTHROUGHS_FILE);
        const wt = list.find((w) => w.id === wtId);
        const session = getActiveSession(req);
        const isStaff = session && STAFF_ROLES.has(session.role);
        if (!wt || (wt.status !== 'published' && !isStaff)) {
          sendError(req, res, 404, 'Not found');
          return;
        }
      }
      const fullPath = resolveSafeChildPath(UPLOAD_DIR, rawRel, { mustExist: true, checkRealpath: true });
      if (!fullPath) {
        sendError(req, res, 404, 'Not found');
        return;
      }
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) {
        sendError(req, res, 404, 'Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      const { mime, kind } = mapMimeForUploadExt(ext);
      const secHeaders = buildSecurityHeaders({ isHttps: isRequestHttps(req), kind });
      if (ext === '.svg' && url.searchParams.get('download') === '1') {
        secHeaders['Content-Disposition'] = `attachment; filename="${path.basename(fullPath)}"`;
      }
      if (normRel.startsWith('tours/') || normRel.startsWith('walkthroughs/')) {
        secHeaders['Cache-Control'] = 'public, max-age=604800, immutable';
      }

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const parsedRange = parseHttpRange(rangeHeader, stat.size);
        if (parsedRange.invalid) {
          res.writeHead(416, {
            ...secHeaders,
            'Content-Range': `bytes */${stat.size}`,
          });
          res.end();
          return;
        }
        if (parsedRange.ok) {
          res.writeHead(206, {
            ...secHeaders,
            'Content-Range': `bytes ${parsedRange.start}-${parsedRange.end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': parsedRange.end - parsedRange.start + 1,
            'Content-Type': mime,
          });
          const stream = fs.createReadStream(fullPath, { start: parsedRange.start, end: parsedRange.end });
          stream.on('error', () => {
            if (!res.headersSent) res.writeHead(500);
            res.end();
          });
          stream.pipe(res);
          return;
        }
      }

      res.writeHead(200, {
        ...secHeaders,
        'Content-Type': mime,
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      const stream = fs.createReadStream(fullPath);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
      stream.pipe(res);
      return;
    }

    // AUTH: Session status
    if (pathname === '/api/auth/session' && method === 'GET') {
      const auth = readJson(AUTH_FILE, { admins: [] });
      const needsSetup = !auth.admins || auth.admins.length === 0;
      const session = getActiveSession(req, { touch: true });
      const admin = session ? (auth.admins || []).find((a) => a.email === session.email) : null;
      sendJson(req, res, 200, {
        authenticated: Boolean(session),
        needsSetup,
        csrfToken: session ? session.csrfToken : null,
        passwordAlgorithm: HAS_ARGON2 ? 'argon2id' : 'scrypt',
        user: session ? publicSessionView(session, admin) : null,
      });
      return;
    }

    // AUTH: First-time admin setup (only allowed when no admins exist)
    if (pathname === '/api/auth/setup' && method === 'POST') {
      const ipCheck = loginIpLimiter.check(clientIp);
      if (!ipCheck.allowed) {
        sendError(req, res, 429, `Too many requests. Try again in ${ipCheck.retrySec}s.`, {
          'Retry-After': String(ipCheck.retrySec),
        });
        return;
      }
      const { ok, body } = await readJsonBody(req, res, 64 * 1024);
      if (!ok) return;

      await withWriteLock(AUTH_FILE, async () => {
        const auth = readJson(AUTH_FILE, { admins: [] });
        if (auth.admins && auth.admins.length > 0) {
          sendError(req, res, 403, 'Admin account already configured');
          return;
        }
        const email = validateEmail(body.email);
        const password = String(body.password || '');
        if (!email) {
          sendError(req, res, 400, 'Valid administrator email required.');
          return;
        }
        const strength = validatePasswordStrength(password);
        if (!strength.ok) {
          sendError(req, res, 400, strength.error);
          return;
        }
        const pwRecord = hashPassword(password);
        const admin = {
          email,
          ...pwRecord,
          role: 'Administrator',
          mfa: { enabled: false },
          createdAt: new Date().toISOString(),
        };
        auth.admins = [admin];
        writeJsonAtomic(AUTH_FILE, auth, { sensitive: true });

        const session = createServerSession(admin, req);
        appendAuditEvent(AUDIT_FILE, {
          event: 'ADMIN_SETUP',
          actor: email,
          ip: clientIp,
          outcome: 'success',
        });
        sendJson(
          req,
          res,
          201,
          { authenticated: true, csrfToken: session.csrfToken, user: publicSessionView(session, admin) },
          { 'Set-Cookie': buildAuthCookies(session, req) }
        );
      });
      return;
    }

    // AUTH: Login with dual rate-limit, password rehash upgrade, optional TOTP MFA, session rotation
    if (pathname === '/api/auth/login' && method === 'POST') {
      const ipCheck = loginIpLimiter.check(clientIp);
      if (!ipCheck.allowed) {
        appendAuditEvent(AUDIT_FILE, {
          event: 'AUTH_LOCKOUT',
          ip: clientIp,
          target: 'ip-limit',
          outcome: 'blocked',
        });
        sendError(req, res, 429, `Too many login attempts from this IP. Try again in ${ipCheck.retrySec}s.`, {
          'Retry-After': String(ipCheck.retrySec),
        });
        return;
      }

      const { ok, body } = await readJsonBody(req, res, 64 * 1024);
      if (!ok) return;

      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const totpCode = String(body.totpCode || '');
      const emailKey = `${clientIp}:${email}`;
      const emailCheck = loginEmailLimiter.check(emailKey);
      if (!emailCheck.allowed) {
        appendAuditEvent(AUDIT_FILE, {
          event: 'AUTH_LOCKOUT',
          actor: email,
          ip: clientIp,
          outcome: 'blocked',
        });
        sendError(req, res, 429, `Too many failed attempts. Try again in ${emailCheck.retrySec}s.`, {
          'Retry-After': String(emailCheck.retrySec),
        });
        return;
      }

      const auth = readJson(AUTH_FILE, { admins: [] });
      const adminIdx = (auth.admins || []).findIndex((a) => a.email === email);
      const admin = adminIdx >= 0 ? auth.admins[adminIdx] : null;
      const passwordValid = admin ? verifyPassword(password, admin) : false;

      if (!admin || !passwordValid) {
        loginEmailLimiter.hit(emailKey);
        loginIpLimiter.hit(clientIp);
        appendAuditEvent(AUDIT_FILE, {
          event: 'AUTH_FAIL',
          actor: email || 'unknown',
          ip: clientIp,
          outcome: 'denied',
        });
        sendError(req, res, 401, 'Invalid credentials');
        return;
      }

      if (admin.mfa?.enabled) {
        if (!totpCode) {
          sendJson(req, res, 401, { error: 'Multi-factor authentication code required.', mfaRequired: true });
          return;
        }
        const mfaResult = verifyTotp(admin.mfa.secret, totpCode, {
          window: 1,
          lastStep: admin.mfa.lastStep ?? null,
        });
        if (!mfaResult.valid) {
          loginEmailLimiter.hit(emailKey);
          loginIpLimiter.hit(clientIp);
          appendAuditEvent(AUDIT_FILE, {
            event: 'MFA_FAIL',
            actor: email,
            ip: clientIp,
            outcome: 'denied',
          });
          sendJson(req, res, 401, { error: 'Invalid or already-used authentication code.', mfaRequired: true });
          return;
        }
        admin.mfa.lastStep = mfaResult.step;
      }

      // Transparently upgrade password hash algorithm (e.g. legacy scrypt -> Argon2id)
      let authChanged = Boolean(admin.mfa?.enabled);
      if (needsPasswordRehash(admin)) {
        const upgraded = hashPassword(password);
        auth.admins[adminIdx] = { ...admin, ...upgraded, updatedAt: new Date().toISOString() };
        authChanged = true;
      } else if (authChanged) {
        auth.admins[adminIdx] = admin;
      }
      if (authChanged) {
        await withWriteLock(AUTH_FILE, () => writeJsonAtomic(AUTH_FILE, auth, { sensitive: true }));
      }

      // Revoke any pre-existing session cookie (session fixation protection / rotation)
      const prevSession = getActiveSession(req);
      if (prevSession) revokeSessionById(prevSession.id);

      loginEmailLimiter.reset(emailKey);
      const session = createServerSession(auth.admins[adminIdx], req);
      appendAuditEvent(AUDIT_FILE, {
        event: 'AUTH_SUCCESS',
        actor: admin.email,
        ip: clientIp,
        outcome: 'success',
      });
      sendJson(
        req,
        res,
        200,
        {
          authenticated: true,
          csrfToken: session.csrfToken,
          user: publicSessionView(session, auth.admins[adminIdx]),
        },
        { 'Set-Cookie': buildAuthCookies(session, req) }
      );
      return;
    }

    // AUTH: Logout (server-side revocation)
    if (pathname === '/api/auth/logout' && method === 'POST') {
      const session = getActiveSession(req);
      if (session) {
        revokeSessionById(session.id);
        appendAuditEvent(AUDIT_FILE, {
          event: 'AUTH_LOGOUT',
          actor: session.email,
          ip: clientIp,
          outcome: 'success',
        });
      }
      sendJson(req, res, 200, { authenticated: false }, { 'Set-Cookie': buildLogoutCookies(req) });
      return;
    }

    // AUTH: Change Password (requires current password + rotates session + revokes others)
    if (pathname === '/api/auth/password' && method === 'POST') {
      const session = requireAuth(req, res, { requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 64 * 1024);
      if (!ok) return;

      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      const strength = validatePasswordStrength(newPassword);
      if (!strength.ok) {
        sendError(req, res, 400, strength.error);
        return;
      }

      await withWriteLock(AUTH_FILE, async () => {
        const auth = readJson(AUTH_FILE, { admins: [] });
        const idx = (auth.admins || []).findIndex((a) => a.email === session.email);
        if (idx === -1 || !verifyPassword(currentPassword, auth.admins[idx])) {
          appendAuditEvent(AUDIT_FILE, {
            event: 'PASSWORD_CHANGE_FAIL',
            actor: session.email,
            ip: clientIp,
            outcome: 'denied',
          });
          sendError(req, res, 401, 'Current password is incorrect.');
          return;
        }
        const nextHash = hashPassword(newPassword);
        auth.admins[idx] = { ...auth.admins[idx], ...nextHash, passwordChangedAt: new Date().toISOString() };
        writeJsonAtomic(AUTH_FILE, auth, { sensitive: true });

        revokeUserSessions(session.email);
        const newSess = createServerSession(auth.admins[idx], req);
        appendAuditEvent(AUDIT_FILE, {
          event: 'PASSWORD_CHANGE',
          actor: session.email,
          ip: clientIp,
          outcome: 'success',
        });
        sendJson(
          req,
          res,
          200,
          { ok: true, csrfToken: newSess.csrfToken, user: publicSessionView(newSess, auth.admins[idx]) },
          { 'Set-Cookie': buildAuthCookies(newSess, req) }
        );
      });
      return;
    }

    // AUTH: Active sessions list & revoke all others
    if (pathname === '/api/auth/sessions' && method === 'GET') {
      const session = requireAuth(req, res);
      if (!session) return;
      const list = loadSessions()
        .filter((s) => s.email === session.email)
        .map((s) => ({
          id: s.id.slice(0, 8),
          current: s.id === session.id,
          createdAt: new Date(s.createdAt).toISOString(),
          lastSeenAt: new Date(s.lastSeenAt).toISOString(),
          exp: new Date(s.exp).toISOString(),
          ip: s.ip,
          userAgent: s.userAgent,
        }));
      sendJson(req, res, 200, { sessions: list });
      return;
    }

    if (pathname === '/api/auth/sessions/revoke-others' && method === 'POST') {
      const session = requireAuth(req, res, { requireCsrf: true });
      if (!session) return;
      revokeUserSessions(session.email, session.id);
      appendAuditEvent(AUDIT_FILE, {
        event: 'SESSION_REVOKE_OTHERS',
        actor: session.email,
        ip: clientIp,
        outcome: 'success',
      });
      sendJson(req, res, 200, { ok: true });
      return;
    }

    // AUTH: TOTP MFA Setup / Enable / Disable
    if (pathname === '/api/auth/mfa/setup' && method === 'POST') {
      const session = requireAuth(req, res, { requireCsrf: true });
      if (!session) return;
      const secret = generateTotpSecret();
      await withWriteLock(AUTH_FILE, () => {
        const auth = readJson(AUTH_FILE, { admins: [] });
        const idx = (auth.admins || []).findIndex((a) => a.email === session.email);
        if (idx === -1) return sendError(req, res, 404, 'Account not found');
        auth.admins[idx].mfaPending = { secret, createdAt: Date.now() };
        writeJsonAtomic(AUTH_FILE, auth, { sensitive: true });
        sendJson(req, res, 200, {
          secret,
          otpauthUri: buildTotpUri(secret, session.email),
        });
      });
      return;
    }

    if (pathname === '/api/auth/mfa/enable' && method === 'POST') {
      const session = requireAuth(req, res, { requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 16 * 1024);
      if (!ok) return;
      const code = String(body.totpCode || '');
      await withWriteLock(AUTH_FILE, () => {
        const auth = readJson(AUTH_FILE, { admins: [] });
        const idx = (auth.admins || []).findIndex((a) => a.email === session.email);
        const admin = idx >= 0 ? auth.admins[idx] : null;
        if (!admin?.mfaPending?.secret) {
          sendError(req, res, 400, 'Start MFA setup first.');
          return;
        }
        const check = verifyTotp(admin.mfaPending.secret, code, { window: 1 });
        if (!check.valid) {
          sendError(req, res, 400, 'Invalid verification code.');
          return;
        }
        admin.mfa = {
          enabled: true,
          secret: admin.mfaPending.secret,
          lastStep: check.step,
          enabledAt: new Date().toISOString(),
        };
        delete admin.mfaPending;
        writeJsonAtomic(AUTH_FILE, auth, { sensitive: true });
        appendAuditEvent(AUDIT_FILE, {
          event: 'MFA_ENABLED',
          actor: session.email,
          ip: clientIp,
          outcome: 'success',
        });
        sendJson(req, res, 200, { ok: true, mfaEnabled: true });
      });
      return;
    }

    if (pathname === '/api/auth/mfa/disable' && method === 'POST') {
      const session = requireAuth(req, res, { requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 16 * 1024);
      if (!ok) return;
      await withWriteLock(AUTH_FILE, () => {
        const auth = readJson(AUTH_FILE, { admins: [] });
        const idx = (auth.admins || []).findIndex((a) => a.email === session.email);
        const admin = idx >= 0 ? auth.admins[idx] : null;
        if (!admin || !verifyPassword(String(body.password || ''), admin)) {
          sendError(req, res, 401, 'Password confirmation failed.');
          return;
        }
        admin.mfa = { enabled: false };
        delete admin.mfaPending;
        writeJsonAtomic(AUTH_FILE, auth, { sensitive: true });
        appendAuditEvent(AUDIT_FILE, {
          event: 'MFA_DISABLED',
          actor: session.email,
          ip: clientIp,
          outcome: 'success',
        });
        sendJson(req, res, 200, { ok: true, mfaEnabled: false });
      });
      return;
    }

    // SECURITY MONITORING: Audit log & posture summary (Admin-only)
    if (pathname === '/api/security/audit' && method === 'GET') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES });
      if (!session) return;
      const limit = Number(url.searchParams.get('limit') || 60);
      sendJson(req, res, 200, { events: readRecentAuditEvents(AUDIT_FILE, limit) });
      return;
    }

    if (pathname === '/api/security/status' && method === 'GET') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES });
      if (!session) return;
      const events = readRecentAuditEvents(AUDIT_FILE, 250);
      const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      const recent = events.filter((e) => new Date(e.timestamp).getTime() >= dayAgo);
      const auth = readJson(AUTH_FILE, { admins: [] });
      const admin = (auth.admins || []).find((a) => a.email === session.email);
      const enquiries = readJson(ENQUIRIES_FILE, []);
      const privacyReqs = readJson(PRIVACY_REQ_FILE, []);
      const counts = {
        authFailures24h: recent.filter((e) => e.event === 'AUTH_FAIL' || e.event === 'MFA_FAIL').length,
        lockouts24h: recent.filter((e) => e.event === 'AUTH_LOCKOUT').length,
        blockedRequests24h: recent.filter((e) =>
          ['CSRF_FAIL', 'ORIGIN_FAIL', 'UPLOAD_REJECT', 'SUSPICIOUS_REQUEST', 'AUTHZ_DENY'].includes(e.event)
        ).length,
      };
      sendJson(req, res, 200, {
        passwordAlgorithm: HAS_ARGON2 ? 'argon2id' : 'scrypt',
        mfaEnabled: Boolean(admin?.mfa?.enabled),
        activeSessions: loadSessions().filter((s) => s.email === session.email).length,
        clamavEnabled: ENABLE_CLAMAV,
        trustProxy: TRUST_PROXY,
        pendingEnquiries: Array.isArray(enquiries) ? enquiries.length : 0,
        pendingPrivacyRequests: Array.isArray(privacyReqs) ? privacyReqs.filter((r) => r.status === 'open').length : 0,
        ...counts,
        alerts: [
          ...(counts.lockouts24h > 0 ? ['Repeated login lockouts detected in last 24h.'] : []),
          ...(counts.blockedRequests24h >= 5 ? ['Elevated blocked CSRF/origin/upload events in last 24h.'] : []),
          ...(!admin?.mfa?.enabled ? ['TOTP multi-factor authentication is not enabled for this admin account.'] : []),
        ],
      });
      return;
    }

    // PUBLIC: Contact enquiry submission (validated, rate-limited, stored server-side)
    if (pathname === '/api/contact' && method === 'POST') {
      const check = enquiryLimiter.check(clientIp);
      if (!check.allowed) {
        sendError(req, res, 429, `Too many enquiries submitted. Please wait ${check.retrySec}s.`, {
          'Retry-After': String(check.retrySec),
        });
        return;
      }
      const { ok, body } = await readJsonBody(req, res, 32 * 1024);
      if (!ok) return;
      const valid = validateContactEnquiry(body);
      if (!valid.ok) {
        sendError(req, res, 400, valid.error);
        return;
      }
      enquiryLimiter.hit(clientIp);
      const record = {
        id: `ENQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        receivedAt: new Date().toISOString(),
        ...valid.data,
      };
      await withWriteLock(ENQUIRIES_FILE, () => {
        const list = readJson(ENQUIRIES_FILE, []);
        writeJsonAtomic(ENQUIRIES_FILE, [record, ...(Array.isArray(list) ? list : [])].slice(0, 500), {
          sensitive: true,
        });
      });
      appendAuditEvent(AUDIT_FILE, {
        event: 'ENQUIRY_SUBMIT',
        ip: clientIp,
        target: record.id,
        outcome: 'stored',
      });
      sendJson(req, res, 201, { ok: true, referenceId: record.id });
      return;
    }

    // ADMIN: Read contact enquiries
    if (pathname === '/api/contact' && method === 'GET') {
      const session = requireAuth(req, res, { roles: STAFF_ROLES });
      if (!session) return;
      const list = readJson(ENQUIRIES_FILE, []);
      sendJson(req, res, 200, { enquiries: Array.isArray(list) ? list.slice(0, 100) : [] });
      return;
    }

    // PUBLIC: Privacy / Data Subject Request (DPDP / GDPR / UK GDPR / CCPA)
    if (pathname === '/api/privacy/request' && method === 'POST') {
      const check = enquiryLimiter.check(`dsr:${clientIp}`);
      if (!check.allowed) {
        sendError(req, res, 429, `Too many requests. Please wait ${check.retrySec}s.`, {
          'Retry-After': String(check.retrySec),
        });
        return;
      }
      const { ok, body } = await readJsonBody(req, res, 32 * 1024);
      if (!ok) return;
      const valid = validatePrivacyRequest(body);
      if (!valid.ok) {
        sendError(req, res, 400, valid.error);
        return;
      }
      enquiryLimiter.hit(`dsr:${clientIp}`);
      const record = {
        id: `DSR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        status: 'open',
        receivedAt: new Date().toISOString(),
        ...valid.data,
      };
      await withWriteLock(PRIVACY_REQ_FILE, () => {
        const list = readJson(PRIVACY_REQ_FILE, []);
        writeJsonAtomic(PRIVACY_REQ_FILE, [record, ...(Array.isArray(list) ? list : [])].slice(0, 500), {
          sensitive: true,
        });
      });
      appendAuditEvent(AUDIT_FILE, {
        event: 'PRIVACY_REQUEST',
        ip: clientIp,
        target: `${record.id} (${record.requestType})`,
        outcome: 'stored',
      });
      sendJson(req, res, 201, { ok: true, referenceId: record.id });
      return;
    }

    // PUBLIC: Record privacy consent preference receipt
    if (pathname === '/api/privacy/consent' && method === 'POST') {
      const { ok, body } = await readJsonBody(req, res, 8 * 1024);
      if (!ok) return;
      const receipt = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        policyVersion: String(body.policyVersion || '1.0').slice(0, 20),
        preferences: {
          necessary: true,
          externalMedia: Boolean(body.preferences?.externalMedia),
          analytics: Boolean(body.preferences?.analytics),
        },
      };
      await withWriteLock(CONSENT_FILE, () => {
        const list = readJson(CONSENT_FILE, []);
        writeJsonAtomic(CONSENT_FILE, [receipt, ...(Array.isArray(list) ? list : [])].slice(0, 2000));
      });
      sendJson(req, res, 201, { ok: true, receiptId: receipt.id });
      return;
    }

    // PROJECTS: Unified server persistence (public reads visible published; admin reads/writes all)
    if (pathname === '/api/projects' && method === 'GET') {
      const projects = readJson(PROJECTS_FILE, null);
      if (!Array.isArray(projects)) {
        sendJson(req, res, 200, { projects: null });
        return;
      }
      const session = getActiveSession(req);
      const isAdmin = session && STAFF_ROLES.has(session.role);
      const visible = isAdmin
        ? projects
        : projects.filter((p) => p.visibility === 'visible' && p.publicationStatus === 'Published');
      sendJson(req, res, 200, { projects: visible });
      return;
    }

    if (pathname === '/api/projects' && method === 'PUT') {
      const session = requireAuth(req, res, { roles: STAFF_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 5 * 1024 * 1024);
      if (!ok) return;
      const valid = validateProjectsPayload(body.projects);
      if (!valid.ok) {
        sendError(req, res, 400, valid.error);
        return;
      }
      await withWriteLock(PROJECTS_FILE, () => {
        writeJsonAtomic(PROJECTS_FILE, body.projects);
      });
      appendAuditEvent(AUDIT_FILE, {
        event: 'PROJECTS_UPDATE',
        actor: session.email,
        ip: clientIp,
        target: `${body.projects.length} projects`,
        outcome: 'success',
      });
      sendJson(req, res, 200, { ok: true, count: body.projects.length });
      return;
    }

    // CMS: Public published snapshot
    if (pathname === '/api/cms/public' && method === 'GET') {
      const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
      sendJson(req, res, 200, { published: db.published, updatedAt: db.updatedAt || null });
      return;
    }

    // CMS: Admin full state
    if (pathname === '/api/cms/admin' && method === 'GET') {
      const session = requireAuth(req, res, { roles: STAFF_ROLES });
      if (!session) return;
      const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
      const media = readJson(MEDIA_FILE, []);
      sendJson(req, res, 200, {
        ...db,
        media,
        storage: computeStorageStats(media),
      });
      return;
    }

    // CMS: Save draft
    if (pathname === '/api/cms/draft' && method === 'PUT') {
      const session = requireAuth(req, res, { roles: STAFF_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 10 * 1024 * 1024);
      if (!ok) return;
      const valid = validateCmsDraft(body.draft);
      if (!valid.ok) {
        sendError(req, res, 400, valid.error);
        return;
      }
      await withWriteLock(DB_FILE, () => {
        const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
        db.draft = body.draft;
        db.updatedAt = new Date().toISOString();
        if (!db.published) db.published = body.draft;
        logActivity(db, session.email, 'Saved Draft', body.summary || 'Updated draft workspace');
        writeJsonAtomic(DB_FILE, db);
        sendJson(req, res, 200, { ok: true, updatedAt: db.updatedAt, activityLog: db.activityLog });
      });
      return;
    }

    // CMS: Publish draft + record revision
    if (pathname === '/api/cms/publish' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 10 * 1024 * 1024);
      if (!ok) return;
      await withWriteLock(DB_FILE, () => {
        const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
        const snapshot = body.snapshot ?? db.draft;
        const valid = validateCmsDraft(snapshot);
        if (!valid.ok) {
          sendError(req, res, 400, valid.error);
          return;
        }
        db.draft = snapshot;
        db.published = snapshot;
        db.updatedAt = new Date().toISOString();
        const rev = {
          id: `rev-${Date.now()}`,
          timestamp: db.updatedAt,
          actor: session.email,
          summary: String(body.summary || 'Published website update').slice(0, 200),
          snapshot,
        };
        db.revisions = [rev, ...(db.revisions || [])].slice(0, 25);
        logActivity(db, session.email, 'Published', rev.summary);
        writeJsonAtomic(DB_FILE, db);
        appendAuditEvent(AUDIT_FILE, {
          event: 'CMS_PUBLISH',
          actor: session.email,
          ip: clientIp,
          target: rev.id,
          outcome: 'success',
        });
        sendJson(req, res, 200, {
          ok: true,
          updatedAt: db.updatedAt,
          revisions: db.revisions,
          activityLog: db.activityLog,
        });
      });
      return;
    }

    // CMS: Revert to revision
    if (pathname === '/api/cms/revert' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 64 * 1024);
      if (!ok) return;
      await withWriteLock(DB_FILE, () => {
        const db = readJson(DB_FILE, { published: null, draft: null, revisions: [], activityLog: [] });
        const rev = (db.revisions || []).find((r) => r.id === body.revisionId);
        if (!rev) {
          sendError(req, res, 404, 'Revision not found');
          return;
        }
        db.draft = rev.snapshot;
        db.published = rev.snapshot;
        db.updatedAt = new Date().toISOString();
        logActivity(db, session.email, 'Reverted', `Restored revision ${rev.id}`);
        writeJsonAtomic(DB_FILE, db);
        appendAuditEvent(AUDIT_FILE, {
          event: 'CMS_REVERT',
          actor: session.email,
          ip: clientIp,
          target: rev.id,
          outcome: 'success',
        });
        sendJson(req, res, 200, { ok: true, draft: db.draft, published: db.published, activityLog: db.activityLog });
      });
      return;
    }

    // MEDIA: List library
    if (pathname === '/api/media' && method === 'GET') {
      const session = requireAuth(req, res, { roles: STAFF_ROLES });
      if (!session) return;
      const media = readJson(MEDIA_FILE, []);
      const db = readJson(DB_FILE, {});
      const projects = readJson(PROJECTS_FILE, []);
      const enriched = media.map((m) => ({ ...m, inUse: getMediaUsage(m.url, db, projects) }));
      sendJson(req, res, 200, { media: enriched, storage: computeStorageStats(media) });
      return;
    }

    // MEDIA: Upload file (strict extension allowlist, magic-byte signature, quota, optional ClamAV)
    if (pathname === '/api/media/upload' && method === 'PUT') {
      const session = requireAuth(req, res, { roles: STAFF_ROLES, requireCsrf: true });
      if (!session) return;
      const upCheck = uploadLimiter.check(clientIp);
      if (!upCheck.allowed) {
        sendError(req, res, 429, `Upload rate limit exceeded. Try again in ${upCheck.retrySec}s.`, {
          'Retry-After': String(upCheck.retrySec),
        });
        return;
      }
      uploadLimiter.hit(clientIp);

      const rawName = String(req.headers['x-file-name'] || 'asset.bin');
      const folder = String(req.headers['x-folder'] || 'general').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'general';
      const width = Number(req.headers['x-width'] || 0) || undefined;
      const height = Number(req.headers['x-height'] || 0) || undefined;

      const mediaBefore = readJson(MEDIA_FILE, []);
      if (mediaBefore.length >= MAX_UPLOAD_FILES) {
        sendError(req, res, 409, 'Media library file count limit reached.');
        return;
      }
      const currentUsed = mediaBefore.reduce((s, m) => s + (Number(m.size) || 0), 0);
      if (currentUsed >= STORAGE_QUOTA_BYTES) {
        sendError(req, res, 507, 'Storage quota exceeded.');
        return;
      }

      const buffer = await readBody(req, MAX_UPLOAD_BYTES);
      if (currentUsed + buffer.length > STORAGE_QUOTA_BYTES) {
        sendError(req, res, 507, 'Upload would exceed storage quota.');
        return;
      }

      const validated = validateUploadedFile(buffer, rawName);
      if (!validated.ok) {
        appendAuditEvent(AUDIT_FILE, {
          event: 'UPLOAD_REJECT',
          actor: session.email,
          ip: clientIp,
          target: rawName.slice(0, 120),
          outcome: validated.error,
        });
        sendError(req, res, 415, validated.error);
        return;
      }

      // Automatic content deduplication: reuse existing file if an identical SHA-256 asset is already stored
      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
      const existingDup = mediaBefore.find((m) => {
        if (!m || m.sha256 !== sha256 || !m.storedName) return false;
        const p = resolveSafeChildPath(ORIGINALS_DIR, m.storedName, { mustExist: true });
        return Boolean(p);
      });
      if (existingDup) {
        sendJson(req, res, 200, {
          item: existingDup,
          deduplicated: true,
          storage: computeStorageStats(mediaBefore),
        });
        return;
      }

      const storedName = `${Date.now()}-${crypto.randomUUID()}${validated.ext}`;
      const outPath = path.join(ORIGINALS_DIR, storedName);
      fs.writeFileSync(outPath, buffer);

      const scan = await scanWithClamAv(outPath);
      if (!scan.clean) {
        try { fs.unlinkSync(outPath); } catch { /* ignore */ }
        appendAuditEvent(AUDIT_FILE, {
          event: 'UPLOAD_MALWARE_BLOCK',
          actor: session.email,
          ip: clientIp,
          target: validated.cleanName,
          outcome: scan.error || 'blocked',
        });
        sendError(req, res, 422, scan.error || 'File rejected by malware scanner.');
        return;
      }

      const urlPath = `/uploads/originals/${storedName}`;
      const item = {
        id: crypto.randomUUID(),
        name: validated.cleanName,
        storedName,
        sha256,
        url: urlPath,
        folder,
        mimeType: validated.mimeType,
        size: buffer.length,
        width: width && Number.isFinite(width) && width > 0 ? Math.min(20000, width) : undefined,
        height: height && Number.isFinite(height) && height > 0 ? Math.min(20000, height) : undefined,
        uploadedAt: new Date().toISOString(),
        uploadedBy: session.email,
        virusScanned: scan.scanned,
      };

      await withWriteLock(MEDIA_FILE, () => {
        const media = readJson(MEDIA_FILE, []);
        media.unshift(item);
        writeJsonAtomic(MEDIA_FILE, media);
        const db = readJson(DB_FILE, { activityLog: [] });
        logActivity(db, session.email, 'Uploaded Media', `${validated.cleanName} (${folder})`);
        writeJsonAtomic(DB_FILE, db);
        appendAuditEvent(AUDIT_FILE, {
          event: 'UPLOAD_OK',
          actor: session.email,
          ip: clientIp,
          target: `${validated.cleanName} (${buffer.length} bytes)`,
          outcome: 'success',
        });
        sendJson(req, res, 201, { item, storage: computeStorageStats(media) });
      });
      return;
    }

    // MEDIA: Rename / move folder
    if (pathname.startsWith('/api/media/') && method === 'PATCH') {
      const session = requireAuth(req, res, { roles: STAFF_ROLES, requireCsrf: true });
      if (!session) return;
      const id = pathname.slice('/api/media/'.length);
      const { ok, body } = await readJsonBody(req, res, 16 * 1024);
      if (!ok) return;
      await withWriteLock(MEDIA_FILE, () => {
        const media = readJson(MEDIA_FILE, []);
        const idx = media.findIndex((m) => m.id === id);
        if (idx === -1) {
          sendError(req, res, 404, 'Media asset not found');
          return;
        }
        if (typeof body.name === 'string' && body.name.trim()) {
          media[idx].name = body.name.trim().slice(0, 120);
        }
        if (typeof body.folder === 'string' && body.folder.trim()) {
          media[idx].folder = body.folder.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'general';
        }
        writeJsonAtomic(MEDIA_FILE, media);
        sendJson(req, res, 200, { item: media[idx] });
      });
      return;
    }

    // MEDIA: Delete asset (safe containment check)
    if (pathname.startsWith('/api/media/') && method === 'DELETE') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const id = pathname.slice('/api/media/'.length);
      const force = url.searchParams.get('force') === 'true';
      await withWriteLock(MEDIA_FILE, () => {
        const media = readJson(MEDIA_FILE, []);
        const idx = media.findIndex((m) => m.id === id);
        if (idx === -1) {
          sendError(req, res, 404, 'Media asset not found');
          return;
        }
        const target = media[idx];
        const db = readJson(DB_FILE, {});
        const projects = readJson(PROJECTS_FILE, []);
        if (getMediaUsage(target.url, db, projects) && !force) {
          sendJson(req, res, 409, { error: 'Asset is currently used on the website', inUse: true });
          return;
        }
        const safeName = path.basename(String(target.storedName || ''));
        const resolved = safeName ? resolveSafeChildPath(ORIGINALS_DIR, safeName, { mustExist: false, checkRealpath: true }) : null;
        if (resolved && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
        media.splice(idx, 1);
        writeJsonAtomic(MEDIA_FILE, media);
        logActivity(db, session.email, 'Deleted Media', target.name);
        writeJsonAtomic(DB_FILE, db);
        appendAuditEvent(AUDIT_FILE, {
          event: 'MEDIA_DELETE',
          actor: session.email,
          ip: clientIp,
          target: target.name,
          outcome: 'success',
        });
        sendJson(req, res, 200, { ok: true, storage: computeStorageStats(media) });
      });
      return;
    }

    // LOCAL 3D PROCESSOR: System Telemetry
    if (pathname === '/api/local-3d/telemetry' && method === 'GET') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES });
      if (!session) return;
      sendJson(req, res, 200, getSystemTelemetry());
      return;
    }

    // LOCAL 3D PROCESSOR: Native OS File Picker
    if (pathname === '/api/local-3d/pick-zip' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const picked = await openNativeZipPicker();
      sendJson(req, res, 200, { filePath: picked });
      return;
    }

    // LOCAL 3D PROCESSOR: Inspect ZIP or 3D file locally
    if (pathname === '/api/local-3d/inspect' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 32 * 1024);
      if (!ok) return;
      const info = await inspectArchiveOrFile(String(body.filePath || ''));
      sendJson(req, res, 200, info);
      return;
    }

    // WALKTHROUGHS: Public list (published only) & Admin full list
    if (pathname === '/api/walkthroughs' && method === 'GET') {
      const list = loadWalkthroughs(WALKTHROUGHS_FILE);
      const session = getActiveSession(req);
      const isStaff = session && STAFF_ROLES.has(session.role);
      const visible = isStaff
        ? list
        : list.filter((w) => w.status === 'published').map(stripPrivateWalkthroughFields);
      sendJson(req, res, 200, { walkthroughs: visible });
      return;
    }

    // WALKTHROUGHS: Create new walkthrough project (Admin only)
    if (pathname === '/api/walkthroughs' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 1024 * 1024);
      if (!ok) return;
      const validated = validateWalkthroughPayload(body);
      if (!validated.ok) {
        sendError(req, res, 400, validated.error);
        return;
      }
      await withWriteLock(WALKTHROUGHS_FILE, () => {
        const list = loadWalkthroughs(WALKTHROUGHS_FILE);
        if (list.some((w) => w.slug === validated.walkthrough.slug)) {
          validated.walkthrough.slug = `${validated.walkthrough.slug}-${crypto.randomBytes(2).toString('hex')}`;
        }
        list.unshift(validated.walkthrough);
        saveWalkthroughs(WALKTHROUGHS_FILE, list);
        appendAuditEvent(AUDIT_FILE, {
          event: 'WALKTHROUGH_CREATE',
          actor: session.email,
          ip: clientIp,
          target: `${validated.walkthrough.id} (${validated.walkthrough.slug})`,
          outcome: 'success',
        });
      });
      sendJson(req, res, 201, { walkthrough: validated.walkthrough });
      return;
    }

    // WALKTHROUGHS: Upload validated video / poster / caption / panorama / image / floorplan / GLB
    if (pathname.startsWith('/api/walkthroughs/') && pathname.endsWith('/media') && method === 'PUT') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const upCheck = uploadLimiter.check(clientIp);
      if (!upCheck.allowed) {
        sendError(req, res, 429, `Upload rate limit exceeded. Try again in ${upCheck.retrySec}s.`, {
          'Retry-After': String(upCheck.retrySec),
        });
        return;
      }
      uploadLimiter.hit(clientIp);

      const wtId = sanitizeTourId(pathname.slice('/api/walkthroughs/'.length, -'/media'.length));
      if (!loadWalkthroughs(WALKTHROUGHS_FILE).some((w) => w.id === wtId)) {
        sendError(req, res, 404, 'Walkthrough project not found.');
        return;
      }
      const rawName = String(req.headers['x-file-name'] || 'asset.bin');
      const assetKind = String(req.headers['x-asset-kind'] || 'video').toLowerCase();
      const buffer = await readBody(req, MAX_WT_UPLOAD_BYTES);

      // Special safe handling for WebVTT subtitle files
      let ext = path.extname(rawName).toLowerCase();
      let mimeType = 'application/octet-stream';
      let dims = null;
      if (assetKind === 'captions') {
        if (ext !== '.vtt') {
          sendError(req, res, 415, 'Subtitles must be WebVTT (.vtt) files.');
          return;
        }
        const vttText = buffer.toString('utf8');
        if (!vttText.trimStart().startsWith('WEBVTT') || /<\s*script\b/i.test(vttText)) {
          sendError(req, res, 400, 'Invalid or unsafe WebVTT captions file.');
          return;
        }
        mimeType = 'text/vtt';
      } else {
        if (['.drs', '.d5a', '.d5mesh', '.skp', '.rvt', '.max'].includes(ext)) {
          sendError(
            req,
            res,
            415,
            `${ext.toUpperCase()} is not a web-ready walkthrough asset. Convert .SKP via Local 3D Processor or export .GLB/.GLTF/.MP4/.WebM/.WebP.`
          );
          return;
        }
        const validated = validateUploadedFile(buffer, rawName);
        if (!validated.ok) {
          sendError(req, res, 415, validated.error);
          return;
        }
        ext = validated.ext;
        mimeType = validated.mimeType;
        const allowedByKind = {
          video: new Set(['.mp4', '.webm']),
          panorama: new Set(['.jpg', '.jpeg', '.png', '.webp']),
          image: new Set(['.jpg', '.jpeg', '.png', '.webp']),
          poster: new Set(['.jpg', '.jpeg', '.png', '.webp']),
          thumbnail: new Set(['.jpg', '.jpeg', '.png', '.webp']),
          cover: new Set(['.jpg', '.jpeg', '.png', '.webp']),
          floorplan: new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg']),
          model3d: new Set(['.glb', '.gltf']),
        };
        const set = allowedByKind[assetKind] || allowedByKind.image;
        if (!set.has(ext)) {
          sendError(req, res, 415, `File type ${ext.toUpperCase()} is not allowed for ${assetKind}.`);
          return;
        }
        if (['.jpg', '.jpeg', '.png', '.webp', '.svg'].includes(ext)) {
          dims = parseImageDimensions(buffer, ext);
        }
        if (assetKind === 'panorama' && dims) {
          const ratio = dims.width / Math.max(1, dims.height);
          if (ratio < 1.85 || ratio > 2.15) {
            sendError(
              req,
              res,
              400,
              `Panorama requires 2:1 equirectangular aspect ratio (${dims.width}×${dims.height}, ratio ${ratio.toFixed(2)}:1).`
            );
            return;
          }
        }
      }

      const digest = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
      const prefix = assetKind.replace(/[^a-z0-9-]/g, '') || 'asset';
      const storedName = `${prefix}-${digest}${ext}`;
      const pubDir = resolveSafeChildPath(WT_PUBLIC_DIR, wtId, { mustExist: false });
      const origDir = resolveSafeChildPath(WT_ORIGINALS_DIR, wtId, { mustExist: false });
      if (!pubDir || !origDir) {
        sendError(req, res, 400, 'Invalid walkthrough ID.');
        return;
      }
      fs.mkdirSync(pubDir, { recursive: true });
      fs.mkdirSync(origDir, { recursive: true });
      const outPub = path.join(pubDir, storedName);
      if (!fs.existsSync(outPub)) {
        fs.writeFileSync(outPub, buffer);
        const scan = await scanWithClamAv(outPub);
        if (!scan.clean) {
          try { fs.unlinkSync(outPub); } catch { /* ignore */ }
          sendError(req, res, 422, scan.error || 'File rejected by malware scanner.');
          return;
        }
      }
      if (['video', 'panorama', 'model3d'].includes(assetKind)) {
        const outOrig = path.join(origDir, storedName);
        if (!fs.existsSync(outOrig)) fs.writeFileSync(outOrig, buffer);
      }

      const job = {
        id: `wpj-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        assetKind,
        fileName: path.basename(decodeURIComponent(rawName)).slice(0, 120),
        width: dims?.width || 0,
        height: dims?.height || 0,
        size: buffer.length,
        status: 'ready',
        createdAt: new Date().toISOString(),
      };
      await withWriteLock(WALKTHROUGHS_FILE, () => {
        const list = loadWalkthroughs(WALKTHROUGHS_FILE);
        const idx = list.findIndex((w) => w.id === wtId);
        if (idx !== -1) {
          list[idx].processingJobs = [job, ...(list[idx].processingJobs || [])].slice(0, 50);
          list[idx].updatedAt = new Date().toISOString();
          saveWalkthroughs(WALKTHROUGHS_FILE, list);
        }
      });

      appendAuditEvent(AUDIT_FILE, {
        event: 'WALKTHROUGH_MEDIA_UPLOAD',
        actor: session.email,
        ip: clientIp,
        target: `${wtId} ${assetKind} (${buffer.length} B)`,
        outcome: 'success',
      });
      sendJson(req, res, 201, {
        url: `/uploads/walkthroughs/${wtId}/${storedName}`,
        mimeType,
        width: dims?.width || 0,
        height: dims?.height || 0,
        size: buffer.length,
        processingJob: job,
      });
      return;
    }

    // WALKTHROUGHS: Publish / Unpublish toggle
    if (pathname.startsWith('/api/walkthroughs/') && pathname.endsWith('/publish') && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const wtId = sanitizeTourId(pathname.slice('/api/walkthroughs/'.length, -'/publish'.length));
      const { ok, body } = await readJsonBody(req, res, 16 * 1024);
      if (!ok) return;
      const publish = body?.publish !== false;
      let updated = null;
      let validationError = null;
      await withWriteLock(WALKTHROUGHS_FILE, () => {
        const list = loadWalkthroughs(WALKTHROUGHS_FILE);
        const idx = list.findIndex((w) => w.id === wtId);
        if (idx === -1) return;
        const validated = validateWalkthroughPayload(
          { ...list[idx], status: publish ? 'published' : 'draft' },
          { requireComplete: publish, existingId: wtId }
        );
        if (!validated.ok) {
          validationError = validated.error;
          return;
        }
        list[idx] = validated.walkthrough;
        updated = validated.walkthrough;
        saveWalkthroughs(WALKTHROUGHS_FILE, list);
        appendAuditEvent(AUDIT_FILE, {
          event: publish ? 'WALKTHROUGH_PUBLISH' : 'WALKTHROUGH_UNPUBLISH',
          actor: session.email,
          ip: clientIp,
          target: `${wtId} (${validated.walkthrough.slug})`,
          outcome: 'success',
        });
      });
      if (validationError) {
        sendError(req, res, 400, validationError);
        return;
      }
      if (!updated) {
        sendError(req, res, 404, 'Walkthrough not found.');
        return;
      }
      sendJson(req, res, 200, { walkthrough: updated });
      return;
    }

    // WALKTHROUGHS: Duplicate with isolated media folder copy
    if (pathname.startsWith('/api/walkthroughs/') && pathname.endsWith('/duplicate') && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const wtId = sanitizeTourId(pathname.slice('/api/walkthroughs/'.length, -'/duplicate'.length));
      let copy = null;
      await withWriteLock(WALKTHROUGHS_FILE, () => {
        const list = loadWalkthroughs(WALKTHROUGHS_FILE);
        const src = list.find((w) => w.id === wtId);
        if (!src) return;
        const now = new Date().toISOString();
        const suffix = crypto.randomBytes(2).toString('hex');
        const newId = `wt-${Date.now().toString(36)}-${suffix}`;
        let clonedStr = JSON.stringify(src);
        const srcPub = resolveSafeChildPath(WT_PUBLIC_DIR, src.id, { mustExist: true });
        if (srcPub && fs.existsSync(srcPub)) {
          fs.cpSync(srcPub, path.join(WT_PUBLIC_DIR, newId), { recursive: true });
          const srcOrig = resolveSafeChildPath(WT_ORIGINALS_DIR, src.id, { mustExist: true });
          if (srcOrig && fs.existsSync(srcOrig)) {
            fs.cpSync(srcOrig, path.join(WT_ORIGINALS_DIR, newId), { recursive: true });
          }
          clonedStr = clonedStr.split(`/uploads/walkthroughs/${src.id}/`).join(`/uploads/walkthroughs/${newId}/`);
        }
        copy = {
          ...JSON.parse(clonedStr),
          id: newId,
          slug: sanitizeTourSlug(`${src.slug}-copy-${suffix}`),
          title: `${src.title} (Copy)`.slice(0, 160),
          status: 'draft',
          featured: false,
          publishedAt: null,
          createdAt: now,
          updatedAt: now,
          processingJobs: [],
          revisions: [],
        };
        list.unshift(copy);
        saveWalkthroughs(WALKTHROUGHS_FILE, list);
      });
      if (!copy) {
        sendError(req, res, 404, 'Walkthrough not found.');
        return;
      }
      sendJson(req, res, 201, { walkthrough: copy });
      return;
    }

    // WALKTHROUGHS: Single get by slug or id (drafts require staff/admin)
    if (pathname.startsWith('/api/walkthroughs/') && method === 'GET') {
      const key = decodeURIComponent(pathname.slice('/api/walkthroughs/'.length));
      const wt = loadWalkthroughs(WALKTHROUGHS_FILE).find((w) => w.slug === key || w.id === key);
      if (!wt) {
        sendError(req, res, 404, 'Walkthrough not found.');
        return;
      }
      const session = getActiveSession(req);
      const isStaff = session && STAFF_ROLES.has(session.role);
      if (wt.status !== 'published' && !isStaff) {
        sendError(req, res, 404, 'Walkthrough not found.');
        return;
      }
      sendJson(req, res, 200, { walkthrough: isStaff ? wt : stripPrivateWalkthroughFields(wt) });
      return;
    }

    // WALKTHROUGHS: Update project (Admin only)
    if (pathname.startsWith('/api/walkthroughs/') && method === 'PUT') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const wtId = sanitizeTourId(pathname.slice('/api/walkthroughs/'.length));
      const { ok, body } = await readJsonBody(req, res, 2 * 1024 * 1024);
      if (!ok) return;
      let updated = null;
      let errorMsg = null;
      await withWriteLock(WALKTHROUGHS_FILE, () => {
        const list = loadWalkthroughs(WALKTHROUGHS_FILE);
        const idx = list.findIndex((w) => w.id === wtId);
        if (idx === -1) return;
        const validated = validateWalkthroughPayload(
          { ...list[idx], ...body, createdAt: list[idx].createdAt },
          { existingId: wtId }
        );
        if (!validated.ok) {
          errorMsg = validated.error;
          return;
        }
        if (list.some((w, i) => i !== idx && w.slug === validated.walkthrough.slug)) {
          errorMsg = `Slug "${validated.walkthrough.slug}" is already in use.`;
          return;
        }
        const rev = {
          id: `wrev-${Date.now().toString(36)}`,
          at: new Date().toISOString(),
          actor: session.email,
          status: validated.walkthrough.status,
        };
        validated.walkthrough.revisions = [rev, ...(list[idx].revisions || [])].slice(0, 20);
        list[idx] = validated.walkthrough;
        updated = validated.walkthrough;
        saveWalkthroughs(WALKTHROUGHS_FILE, list);
        appendAuditEvent(AUDIT_FILE, {
          event: 'WALKTHROUGH_UPDATE',
          actor: session.email,
          ip: clientIp,
          target: `${wtId} (${validated.walkthrough.status})`,
          outcome: 'success',
        });
      });
      if (errorMsg) {
        sendError(req, res, 400, errorMsg);
        return;
      }
      if (!updated) {
        sendError(req, res, 404, 'Walkthrough not found.');
        return;
      }
      sendJson(req, res, 200, { walkthrough: updated });
      return;
    }

    // WALKTHROUGHS: Delete project & isolated media folders (Admin only)
    if (pathname.startsWith('/api/walkthroughs/') && method === 'DELETE') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const wtId = sanitizeTourId(pathname.slice('/api/walkthroughs/'.length));
      let deleted = false;
      await withWriteLock(WALKTHROUGHS_FILE, () => {
        const list = loadWalkthroughs(WALKTHROUGHS_FILE);
        const idx = list.findIndex((w) => w.id === wtId);
        if (idx === -1) return;
        list.splice(idx, 1);
        saveWalkthroughs(WALKTHROUGHS_FILE, list);
        deleteWalkthroughMediaDirs(UPLOAD_DIR, wtId);
        deleted = true;
        appendAuditEvent(AUDIT_FILE, {
          event: 'WALKTHROUGH_DELETE',
          actor: session.email,
          ip: clientIp,
          target: wtId,
          outcome: 'success',
        });
      });
      if (!deleted) {
        sendError(req, res, 404, 'Walkthrough not found.');
        return;
      }
      sendJson(req, res, 200, { ok: true, deleted: wtId });
      return;
    }

    // VIRTUAL TOURS: Public list (published only) & Admin full list
    if (pathname === '/api/virtual-tours' && method === 'GET') {
      const tours = loadTours(TOURS_FILE);
      const session = getActiveSession(req);
      const isStaff = session && STAFF_ROLES.has(session.role);
      const visible = isStaff
        ? tours
        : tours.filter((t) => t.status === 'published').map(stripPrivateTourFields);
      sendJson(req, res, 200, { tours: visible });
      return;
    }

    // VIRTUAL TOURS: Create new tour (Admin only)
    if (pathname === '/api/virtual-tours' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 1024 * 1024);
      if (!ok) return;
      const validated = validateTourPayload(body);
      if (!validated.ok) {
        sendError(req, res, 400, validated.error);
        return;
      }
      await withWriteLock(TOURS_FILE, () => {
        const tours = loadTours(TOURS_FILE);
        if (tours.some((t) => t.slug === validated.tour.slug)) {
          validated.tour.slug = `${validated.tour.slug}-${crypto.randomBytes(2).toString('hex')}`;
        }
        tours.unshift(validated.tour);
        saveTours(TOURS_FILE, tours);
        appendAuditEvent(AUDIT_FILE, {
          event: 'TOUR_CREATE',
          actor: session.email,
          ip: clientIp,
          target: `${validated.tour.id} (${validated.tour.slug})`,
          outcome: 'success',
        });
      });
      sendJson(req, res, 201, { tour: validated.tour });
      return;
    }

    // VIRTUAL TOURS: Upload validated panorama / thumbnail / floorplan / hotspot image
    if (pathname.startsWith('/api/virtual-tours/') && pathname.endsWith('/media') && method === 'PUT') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const upCheck = uploadLimiter.check(clientIp);
      if (!upCheck.allowed) {
        sendError(req, res, 429, `Upload rate limit exceeded. Try again in ${upCheck.retrySec}s.`, {
          'Retry-After': String(upCheck.retrySec),
        });
        return;
      }
      uploadLimiter.hit(clientIp);

      const tourId = sanitizeTourId(pathname.slice('/api/virtual-tours/'.length, -'/media'.length));
      const toursSnapshot = loadTours(TOURS_FILE);
      if (!toursSnapshot.some((t) => t.id === tourId)) {
        sendError(req, res, 404, 'Virtual tour not found.');
        return;
      }
      const rawName = String(req.headers['x-file-name'] || 'asset.jpg');
      const assetKind = String(req.headers['x-asset-kind'] || 'panorama').toLowerCase();
      const projection = String(req.headers['x-projection'] || 'equirectangular').toLowerCase();
      const sceneId = sanitizeTourId(req.headers['x-scene-id'] || '');
      const floorId = sanitizeTourId(req.headers['x-floor-id'] || '');

      const buffer = await readBody(req, MAX_TOUR_UPLOAD_BYTES);
      const validated = validateUploadedFile(buffer, rawName);
      if (!validated.ok) {
        sendError(req, res, 415, validated.error);
        return;
      }
      const allowedExts =
        assetKind === 'floorplan'
          ? new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg'])
          : new Set(['.jpg', '.jpeg', '.png', '.webp']);
      if (!allowedExts.has(validated.ext)) {
        sendError(
          req,
          res,
          415,
          assetKind === 'floorplan'
            ? 'Floor plans must be JPG, PNG, WebP, or sanitized SVG.'
            : 'Panoramas and thumbnails must be JPG, PNG, or WebP.'
        );
        return;
      }

      const dims = parseImageDimensions(buffer, validated.ext);
      let validationStatus = 'ok';
      let validationNote = '';
      if (assetKind === 'panorama') {
        if (!dims) {
          sendError(req, res, 400, 'Could not read panorama image dimensions. File may be corrupted.');
          return;
        }
        const ratio = dims.width / Math.max(1, dims.height);
        if (projection === 'equirectangular' && (ratio < 1.85 || ratio > 2.15)) {
          sendError(
            req,
            res,
            400,
            `Equirectangular 360° panoramas require a 2:1 aspect ratio. Uploaded image is ${dims.width}×${dims.height} (ratio ${ratio.toFixed(2)}:1).`
          );
          return;
        }
        if (dims.width < 1024) {
          validationStatus = 'warning';
          validationNote = `Low resolution (${dims.width}×${dims.height}); 2048×1024 or higher recommended.`;
        }
      }

      const digest = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
      const prefix = assetKind.replace(/[^a-z-]/g, '') || 'asset';
      const storedName = `${prefix}-${digest}${validated.ext}`;

      const publicDir = resolveSafeChildPath(TOURS_PUBLIC_DIR, tourId, { mustExist: false });
      const origDir = resolveSafeChildPath(TOURS_ORIGINALS_DIR, tourId, { mustExist: false });
      if (!publicDir || !origDir) {
        sendError(req, res, 400, 'Invalid tour ID.');
        return;
      }
      fs.mkdirSync(publicDir, { recursive: true });
      fs.mkdirSync(origDir, { recursive: true });

      const outPublic = path.join(publicDir, storedName);
      if (!fs.existsSync(outPublic)) {
        fs.writeFileSync(outPublic, buffer);
        const scan = await scanWithClamAv(outPublic);
        if (!scan.clean) {
          try { fs.unlinkSync(outPublic); } catch { /* ignore */ }
          sendError(req, res, 422, scan.error || 'File rejected by malware scanner.');
          return;
        }
      }
      if (assetKind === 'panorama') {
        const outOrig = path.join(origDir, storedName);
        if (!fs.existsSync(outOrig)) {
          fs.writeFileSync(outOrig, buffer);
        }
      }

      const jobRecord = {
        id: `tpj-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        assetKind,
        sceneId: sceneId || undefined,
        floorId: floorId || undefined,
        fileName: validated.cleanName,
        width: dims?.width || 0,
        height: dims?.height || 0,
        size: buffer.length,
        status: 'ready',
        validationStatus,
        validationNote: validationNote || undefined,
        createdAt: new Date().toISOString(),
      };

      await withWriteLock(TOURS_FILE, () => {
        const tours = loadTours(TOURS_FILE);
        const idx = tours.findIndex((t) => t.id === tourId);
        if (idx !== -1) {
          const existing = Array.isArray(tours[idx].processingJobs) ? tours[idx].processingJobs : [];
          tours[idx].processingJobs = [jobRecord, ...existing].slice(0, 50);
          tours[idx].updatedAt = new Date().toISOString();
          saveTours(TOURS_FILE, tours);
        }
      });

      appendAuditEvent(AUDIT_FILE, {
        event: 'TOUR_MEDIA_UPLOAD',
        actor: session.email,
        ip: clientIp,
        target: `${tourId} ${assetKind} (${dims ? `${dims.width}x${dims.height}` : 'unknown'}, ${buffer.length} B)`,
        outcome: 'success',
      });

      sendJson(req, res, 201, {
        url: `/uploads/tours/${tourId}/${storedName}`,
        mimeType: validated.mimeType,
        width: dims?.width || 0,
        height: dims?.height || 0,
        aspectRatio: dims ? Number((dims.width / Math.max(1, dims.height)).toFixed(2)) : null,
        size: buffer.length,
        validationStatus,
        validationNote: validationNote || null,
        processingJob: jobRecord,
      });
      return;
    }

    // VIRTUAL TOURS: Publish / Unpublish toggle (completeness gated)
    if (pathname.startsWith('/api/virtual-tours/') && pathname.endsWith('/publish') && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const tourId = sanitizeTourId(pathname.slice('/api/virtual-tours/'.length, -'/publish'.length));
      const { ok, body } = await readJsonBody(req, res, 16 * 1024);
      if (!ok) return;
      const publish = body?.publish !== false;
      let updated = null;
      let validationError = null;
      await withWriteLock(TOURS_FILE, () => {
        const tours = loadTours(TOURS_FILE);
        const idx = tours.findIndex((t) => t.id === tourId);
        if (idx === -1) return;
        const candidate = { ...tours[idx], status: publish ? 'published' : 'draft' };
        const validated = validateTourPayload(candidate, { requireComplete: publish, existingId: tourId });
        if (!validated.ok) {
          validationError = validated.error;
          return;
        }
        tours[idx] = validated.tour;
        updated = validated.tour;
        saveTours(TOURS_FILE, tours);
        appendAuditEvent(AUDIT_FILE, {
          event: publish ? 'TOUR_PUBLISH' : 'TOUR_UNPUBLISH',
          actor: session.email,
          ip: clientIp,
          target: `${tourId} (${validated.tour.slug})`,
          outcome: 'success',
        });
      });
      if (validationError) {
        sendError(req, res, 400, validationError);
        return;
      }
      if (!updated) {
        sendError(req, res, 404, 'Virtual tour not found.');
        return;
      }
      sendJson(req, res, 200, { tour: updated });
      return;
    }

    // VIRTUAL TOURS: Duplicate tour as draft
    if (pathname.startsWith('/api/virtual-tours/') && pathname.endsWith('/duplicate') && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const tourId = sanitizeTourId(pathname.slice('/api/virtual-tours/'.length, -'/duplicate'.length));
      let copy = null;
      await withWriteLock(TOURS_FILE, () => {
        const tours = loadTours(TOURS_FILE);
        const src = tours.find((t) => t.id === tourId);
        if (!src) return;
        const now = new Date().toISOString();
        const suffix = crypto.randomBytes(2).toString('hex');
        const newId = `tour-${Date.now().toString(36)}-${suffix}`;
        let clonedStr = JSON.stringify(src);
        const srcMediaDir = resolveSafeChildPath(TOURS_PUBLIC_DIR, src.id, { mustExist: true });
        if (srcMediaDir && fs.existsSync(srcMediaDir)) {
          const dstMediaDir = path.join(TOURS_PUBLIC_DIR, newId);
          fs.cpSync(srcMediaDir, dstMediaDir, { recursive: true });
          const srcOrigDir = resolveSafeChildPath(TOURS_ORIGINALS_DIR, src.id, { mustExist: true });
          if (srcOrigDir && fs.existsSync(srcOrigDir)) {
            fs.cpSync(srcOrigDir, path.join(TOURS_ORIGINALS_DIR, newId), { recursive: true });
          }
          clonedStr = clonedStr.split(`/uploads/tours/${src.id}/`).join(`/uploads/tours/${newId}/`);
        }
        copy = {
          ...JSON.parse(clonedStr),
          id: newId,
          slug: sanitizeTourSlug(`${src.slug}-copy-${suffix}`),
          title: `${src.title} (Copy)`.slice(0, 140),
          status: 'draft',
          featured: false,
          publishedAt: null,
          createdAt: now,
          updatedAt: now,
          processingJobs: [],
        };
        tours.unshift(copy);
        saveTours(TOURS_FILE, tours);
      });
      if (!copy) {
        sendError(req, res, 404, 'Virtual tour not found.');
        return;
      }
      sendJson(req, res, 201, { tour: copy });
      return;
    }

    // VIRTUAL TOURS: Get single tour by slug or id (drafts require staff/admin ?preview=1)
    if (pathname.startsWith('/api/virtual-tours/') && method === 'GET') {
      const key = decodeURIComponent(pathname.slice('/api/virtual-tours/'.length));
      const tours = loadTours(TOURS_FILE);
      const tour = tours.find((t) => t.slug === key || t.id === key);
      if (!tour) {
        sendError(req, res, 404, 'Virtual tour not found.');
        return;
      }
      const session = getActiveSession(req);
      const isStaff = session && STAFF_ROLES.has(session.role);
      if (tour.status !== 'published' && !isStaff) {
        sendError(req, res, 404, 'Virtual tour not found.');
        return;
      }
      sendJson(req, res, 200, { tour: isStaff ? tour : stripPrivateTourFields(tour) });
      return;
    }

    // VIRTUAL TOURS: Update tour (Admin only)
    if (pathname.startsWith('/api/virtual-tours/') && method === 'PUT') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const tourId = sanitizeTourId(pathname.slice('/api/virtual-tours/'.length));
      const { ok, body } = await readJsonBody(req, res, 2 * 1024 * 1024);
      if (!ok) return;
      let updated = null;
      let errorMsg = null;
      await withWriteLock(TOURS_FILE, () => {
        const tours = loadTours(TOURS_FILE);
        const idx = tours.findIndex((t) => t.id === tourId);
        if (idx === -1) return;
        const validated = validateTourPayload(
          { ...tours[idx], ...body, createdAt: tours[idx].createdAt },
          { existingId: tourId }
        );
        if (!validated.ok) {
          errorMsg = validated.error;
          return;
        }
        if (tours.some((t, i) => i !== idx && t.slug === validated.tour.slug)) {
          errorMsg = `Slug "${validated.tour.slug}" is already used by another virtual tour.`;
          return;
        }
        tours[idx] = validated.tour;
        updated = validated.tour;
        saveTours(TOURS_FILE, tours);
        appendAuditEvent(AUDIT_FILE, {
          event: 'TOUR_UPDATE',
          actor: session.email,
          ip: clientIp,
          target: `${tourId} (${validated.tour.status})`,
          outcome: 'success',
        });
      });
      if (errorMsg) {
        sendError(req, res, 400, errorMsg);
        return;
      }
      if (!updated) {
        sendError(req, res, 404, 'Virtual tour not found.');
        return;
      }
      sendJson(req, res, 200, { tour: updated });
      return;
    }

    // VIRTUAL TOURS: Delete tour & media folders (Admin only)
    if (pathname.startsWith('/api/virtual-tours/') && method === 'DELETE') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const tourId = sanitizeTourId(pathname.slice('/api/virtual-tours/'.length));
      let deleted = false;
      await withWriteLock(TOURS_FILE, () => {
        const tours = loadTours(TOURS_FILE);
        const idx = tours.findIndex((t) => t.id === tourId);
        if (idx === -1) return;
        tours.splice(idx, 1);
        saveTours(TOURS_FILE, tours);
        // Only remove media directory when no remaining duplicated tour references it
        const stillReferenced = JSON.stringify(tours).includes(`/uploads/tours/${tourId}/`);
        if (!stillReferenced) {
          deleteTourMediaDirs(UPLOAD_DIR, tourId);
        }
        deleted = true;
        appendAuditEvent(AUDIT_FILE, {
          event: 'TOUR_DELETE',
          actor: session.email,
          ip: clientIp,
          target: tourId,
          outcome: 'success',
        });
      });
      if (!deleted) {
        sendError(req, res, 404, 'Virtual tour not found.');
        return;
      }
      sendJson(req, res, 200, { ok: true, deleted: tourId });
      return;
    }

    // ADMIN: Automatic Duplicate & Cache Cleanup (manual trigger or dry-run preview)
    if (pathname === '/api/admin/cleanup' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 8 * 1024);
      if (!ok) return;
      const report = runAutomaticCleanup({
        repoRoot: path.resolve(__dirname, '..'),
        uploadDir: UPLOAD_DIR,
        dataDir: DATA_DIR,
        localTmpRoot: LOCAL_TMP_ROOT,
        localOutRoot: LOCAL_OUT_ROOT,
        activeJobIds: getActiveJobIds(),
        onRemoveJob: removeJobFromMemory,
        dryRun: Boolean(body?.dryRun),
      });
      if (!report.dryRun && report.removedCount > 0) {
        appendAuditEvent(AUDIT_FILE, {
          event: 'ADMIN_CLEANUP',
          actor: session.email,
          ip: clientIp,
          target: `${report.removedCount} items (${report.freedBytes} bytes)`,
          outcome: 'success',
        });
      }
      sendJson(req, res, 200, report);
      return;
    }

    // LOCAL 3D PROCESSOR: List Active & Pending Ready Jobs (survives browser refresh & server restart)
    if (pathname === '/api/local-3d/jobs' && method === 'GET') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES });
      if (!session) return;
      sendJson(req, res, 200, { jobs: listJobs() });
      return;
    }

    // LOCAL 3D PROCESSOR: Start Optimization Job
    if (pathname === '/api/local-3d/jobs' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 32 * 1024);
      if (!ok) return;
      const job = createLocalJob(body);
      appendAuditEvent(AUDIT_FILE, {
        event: 'LOCAL_3D_JOB',
        actor: session.email,
        ip: clientIp,
        target: `${job.id} (${job.projectId})`,
        outcome: 'started',
      });
      sendJson(req, res, 201, getJobStatus(job.id));
      return;
    }

    // LOCAL 3D PROCESSOR: Job Status & Cancel
    if (pathname.startsWith('/api/local-3d/jobs/') && method === 'GET') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES });
      if (!session) return;
      const jobId = pathname.slice('/api/local-3d/jobs/'.length);
      const status = getJobStatus(jobId);
      if (!status) {
        sendError(req, res, 404, 'Job not found');
        return;
      }
      sendJson(req, res, 200, status);
      return;
    }

    if (pathname.startsWith('/api/local-3d/jobs/') && method === 'DELETE') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const jobId = pathname.slice('/api/local-3d/jobs/'.length);
      sendJson(req, res, 200, { deleted: deleteJob(jobId) });
      return;
    }

    if (pathname.startsWith('/api/local-3d/jobs/') && pathname.endsWith('/cancel') && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const jobId = pathname.slice('/api/local-3d/jobs/'.length, -'/cancel'.length);
      sendJson(req, res, 200, { cancelled: cancelJob(jobId) });
      return;
    }

    // LOCAL 3D PROCESSOR: Local Preview Asset Streaming (strict allowlist)
    if (pathname.startsWith('/api/local-3d/preview/') && method === 'GET') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES });
      if (!session) return;
      const parts = pathname.slice('/api/local-3d/preview/'.length).split('/');
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        sendError(req, res, 400, 'Invalid preview path');
        return;
      }
      const [jobId, fileName] = parts;
      const mime = PREVIEW_ALLOWED_FILES.get(fileName);
      if (!mime) {
        sendError(req, res, 404, 'Preview asset not found');
        return;
      }
      const full = getJobOutputFile(jobId, fileName);
      if (!full) {
        sendError(req, res, 404, 'Not found');
        return;
      }
      const stat = fs.statSync(full);
      res.writeHead(200, {
        ...buildSecurityHeaders({ isHttps: isRequestHttps(req), kind: 'upload-inline' }),
        'Content-Type': mime,
        'Content-Length': stat.size,
      });
      const stream = fs.createReadStream(full);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
      stream.pipe(res);
      return;
    }

    // LOCAL 3D PROCESSOR: Publish ONLY optimized assets atomically (instant move on same drive, async copy fallback)
    if (pathname === '/api/local-3d/publish' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 32 * 1024);
      if (!ok) return;
      const { jobId, projectId } = body;
      const job = getJobStatus(jobId);
      if (!job || job.status !== 'ready') {
        sendError(req, res, 400, 'Job is not ready to publish (if the server restarted, please re-run optimization).');
        return;
      }
      const safeProj = sanitizeProjectFolderId(projectId || job.projectId);
      const version = `v${Date.now()}`;
      const modelsRoot = path.join(UPLOAD_DIR, 'models', safeProj);
      const stageDir = path.join(modelsRoot, `.tmp-${version}-${crypto.randomBytes(3).toString('hex')}`);
      const destDir = path.join(modelsRoot, version);
      await fs.promises.mkdir(stageDir, { recursive: true });

      const files = ['high.glb', 'medium.glb', 'low.glb', 'mobile.glb', 'manifest.json'];
      const publishedUrls = {};
      const movedPairs = [];
      try {
        for (const f of files) {
          const src = getJobOutputFile(jobId, f);
          if (!src) continue;
          const target = path.join(stageDir, f);
          try {
            // Instant atomic move on same drive — avoids blocking the event loop on 100+ MB GLBs
            await fs.promises.rename(src, target);
            movedPairs.push([src, target]);
          } catch (moveErr) {
            if (moveErr && moveErr.code === 'EXDEV') {
              await fs.promises.copyFile(src, target);
            } else {
              throw moveErr;
            }
          }
          publishedUrls[f.replace(/\..+$/, '')] = `/uploads/models/${safeProj}/${version}/${f}`;
        }
        await fs.promises.rename(stageDir, destDir);
      } catch (pubErr) {
        // Restore any moved files so the job remains publishable after a retry
        for (const [src, target] of movedPairs) {
          try {
            if (fs.existsSync(target) && !fs.existsSync(src)) {
              await fs.promises.rename(target, src);
            }
          } catch {
            // best-effort rollback
          }
        }
        await fs.promises.rm(stageDir, { recursive: true, force: true }).catch(() => {});
        throw pubErr;
      }

      await withWriteLock(DB_FILE, () => {
        const db = readJson(DB_FILE, { activityLog: [] });
        logActivity(db, session.email, 'Published 3D LODs', `${safeProj} (${version})`);
        writeJsonAtomic(DB_FILE, db);
      });
      cleanupJobArtifacts(jobId);

      sendJson(req, res, 200, {
        ok: true,
        projectId: safeProj,
        version,
        urls: publishedUrls,
        manifest: job.manifest,
      });
      return;
    }

    // LOCAL 3D PROCESSOR: Import optimized images/videos/blueprints from ASK_READY.zip
    if (pathname === '/api/local-3d/import-assets' && method === 'POST') {
      const session = requireAuth(req, res, { roles: ADMIN_ROLES, requireCsrf: true });
      if (!session) return;
      const { ok, body } = await readJsonBody(req, res, 32 * 1024);
      if (!ok) return;
      const { projectId } = body;
      const rawFilePath = String(body.filePath || '').trim();
      const filePath =
        (rawFilePath.startsWith('"') && rawFilePath.endsWith('"')) ||
        (rawFilePath.startsWith("'") && rawFilePath.endsWith("'"))
          ? rawFilePath.slice(1, -1).trim()
          : rawFilePath;
      if (!filePath || filePath.includes('\0') || !fs.existsSync(filePath)) {
        sendError(req, res, 404, 'ZIP file not found on disk');
        return;
      }
      if (path.extname(filePath).toLowerCase() !== '.zip' || !fs.statSync(filePath).isFile()) {
        sendError(req, res, 400, 'Expected a regular .ZIP archive file.');
        return;
      }
      const safeProj = sanitizeProjectFolderId(projectId);
      const version = `v${Date.now()}`;
      const destDir = path.join(UPLOAD_DIR, 'packages', safeProj, version);
      fs.mkdirSync(destDir, { recursive: true });

      const pyHelper = path.join(__dirname, 'zip-helper.py');
      const pyBin = resolvePythonCommand();
      const result = await new Promise((resolve, reject) => {
        const py = spawn(pyBin.cmd, [...pyBin.prefixArgs, pyHelper, 'extract-assets', filePath, destDir]);
        let stdout = '';
        let stderr = '';
        const timer = setTimeout(() => {
          py.kill();
          reject(new Error('Asset extraction timed out'));
        }, 5 * 60 * 1000);
        py.stdout.on('data', (d) => (stdout += d.toString()));
        py.stderr.on('data', (d) => (stderr += d.toString()));
        py.on('error', (e) => {
          clearTimeout(timer);
          reject(e);
        });
        py.on('close', (code) => {
          clearTimeout(timer);
          if (code !== 0) reject(new Error(stderr.trim() || 'Asset extraction failed'));
          else {
            const parsed = safeJsonParse(stdout);
            if (!parsed.ok) reject(new Error('Invalid asset extraction output'));
            else resolve(parsed.value);
          }
        });
      });

      const encodeRel = (r) =>
        String(r)
          .split('/')
          .map((seg) => encodeURIComponent(seg))
          .join('/');
      const basePrefix = `/uploads/packages/${safeProj}/${version}`;
      const importedUrls = {
        images: (result.imported?.images || []).map((r) => `${basePrefix}/${encodeRel(r)}`),
        thumbnails: (result.imported?.thumbnails || []).map((r) => `${basePrefix}/${encodeRel(r)}`),
        videos: (result.imported?.videos || []).map((r) => `${basePrefix}/${encodeRel(r)}`),
        blueprints: (result.imported?.blueprints || []).map((r) => `${basePrefix}/${encodeRel(r)}`),
      };

      await withWriteLock(DB_FILE, () => {
        const db = readJson(DB_FILE, { activityLog: [] });
        logActivity(
          db,
          session.email,
          'Imported ASK Package Assets',
          `${safeProj} (${importedUrls.images.length} images, ${importedUrls.videos.length} videos, ${importedUrls.blueprints.length} PDFs)`
        );
        writeJsonAtomic(DB_FILE, db);
      });

      sendJson(req, res, 200, {
        ok: true,
        projectId: safeProj,
        version,
        imported: importedUrls,
      });
      return;
    }

    sendError(req, res, 404, 'Endpoint not found');
  } catch (err) {
    const status = Number(err?.statusCode) || 500;
    if (status >= 500) {
      console.error('[ASK CMS Server Error]', err instanceof Error ? err.message : err);
      sendError(req, res, 500, 'Internal server error');
    } else {
      sendError(req, res, status, err instanceof Error ? err.message : 'Request error');
    }
  }
});

const AUTO_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours
function executeScheduledCleanup(cleanTmpImmediately = false) {
  try {
    const report = runAutomaticCleanup({
      repoRoot: path.resolve(__dirname, '..'),
      uploadDir: UPLOAD_DIR,
      dataDir: DATA_DIR,
      localTmpRoot: LOCAL_TMP_ROOT,
      localOutRoot: LOCAL_OUT_ROOT,
      activeJobIds: getActiveJobIds(),
      onRemoveJob: removeJobFromMemory,
      cleanTmpImmediately,
    });
    if (report.removedCount > 0) {
      console.log(
        `[ASK Cleanup] Removed ${report.removedCount} duplicate/cache item(s), freed ${(report.freedBytes / (1024 * 1024)).toFixed(1)} MB.`
      );
    }
  } catch (err) {
    console.error('[ASK Cleanup Error]', err instanceof Error ? err.message : err);
  }
}

server.listen(PORT, BIND_HOST, () => {
  console.log(`[ASK CMS Server] Listening on http://${BIND_HOST}:${PORT} (pw-algo: ${HAS_ARGON2 ? 'argon2id' : 'scrypt'})`);
  executeScheduledCleanup(true);
});

const cleanupTimer = setInterval(() => executeScheduledCleanup(false), AUTO_CLEANUP_INTERVAL_MS);
cleanupTimer.unref();
