import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const COMMON_WEAK_PASSWORDS = new Set([
  'password1234',
  'password12345',
  '123456789012',
  'qwerty123456',
  'admin1234567',
  'askstudio123',
  'letmein12345',
  'welcome12345',
  'changeme1234',
  'iloveyou1234',
]);

export const UPLOAD_ALLOWED_TYPES = {
  '.jpg': { mime: 'image/jpeg', disposition: 'inline', category: 'image' },
  '.jpeg': { mime: 'image/jpeg', disposition: 'inline', category: 'image' },
  '.png': { mime: 'image/png', disposition: 'inline', category: 'image' },
  '.webp': { mime: 'image/webp', disposition: 'inline', category: 'image' },
  '.avif': { mime: 'image/avif', disposition: 'inline', category: 'image' },
  '.svg': { mime: 'image/svg+xml', disposition: 'inline', category: 'image-svg' },
  '.mp4': { mime: 'video/mp4', disposition: 'inline', category: 'video' },
  '.webm': { mime: 'video/webm', disposition: 'inline', category: 'video' },
  '.glb': { mime: 'model/gltf-binary', disposition: 'inline', category: 'model' },
  '.gltf': { mime: 'model/gltf+json', disposition: 'inline', category: 'model' },
  '.pdf': { mime: 'application/pdf', disposition: 'inline', category: 'document' },
};

export const PREVIEW_ALLOWED_FILES = new Map([
  ['high.glb', 'model/gltf-binary'],
  ['medium.glb', 'model/gltf-binary'],
  ['low.glb', 'model/gltf-binary'],
  ['mobile.glb', 'model/gltf-binary'],
  ['manifest.json', 'application/json; charset=utf-8'],
]);

export const HAS_ARGON2 = typeof crypto.argon2Sync === 'function';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  if (HAS_ARGON2) {
    const params = { memory: 65536, passes: 3, parallelism: 1, tagLength: 32 };
    const hash = crypto.argon2Sync('argon2id', {
      message: password,
      nonce: salt,
      ...params,
    });
    return {
      algo: 'argon2id',
      params,
      salt: salt.toString('hex'),
      hash: hash.toString('hex'),
    };
  }
  const params = { N: 32768, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 };
  const hash = crypto.scryptSync(password, salt.toString('hex'), params.keylen, {
    N: params.N,
    r: params.r,
    p: params.p,
    maxmem: params.maxmem,
  });
  return {
    algo: 'scrypt',
    params: { N: params.N, r: params.r, p: params.p, keylen: params.keylen },
    salt: salt.toString('hex'),
    hash: hash.toString('hex'),
  };
}

export function verifyPassword(password, record) {
  if (!record || typeof record.salt !== 'string' || typeof record.hash !== 'string') {
    return false;
  }
  try {
    const expected = Buffer.from(record.hash, 'hex');
    if (expected.length === 0) return false;

    if (record.algo === 'argon2id') {
      if (!HAS_ARGON2) return false;
      const p = record.params || { memory: 65536, passes: 3, parallelism: 1, tagLength: 32 };
      const derived = crypto.argon2Sync('argon2id', {
        message: password,
        nonce: Buffer.from(record.salt, 'hex'),
        memory: Number(p.memory) || 65536,
        passes: Number(p.passes) || 3,
        parallelism: Number(p.parallelism) || 1,
        tagLength: expected.length,
      });
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    }

    if (record.algo === 'scrypt') {
      const p = record.params || { N: 32768, r: 8, p: 1, keylen: expected.length };
      const derived = crypto.scryptSync(password, record.salt, expected.length, {
        N: Number(p.N) || 32768,
        r: Number(p.r) || 8,
        p: Number(p.p) || 1,
        maxmem: 128 * 1024 * 1024,
      });
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    }

    // Legacy compatibility (original Node default scrypt params)
    const derived = crypto.scryptSync(password, record.salt, expected.length);
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function needsPasswordRehash(record) {
  if (!record) return false;
  if (HAS_ARGON2) return record.algo !== 'argon2id';
  return record.algo !== 'scrypt';
}

export function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    return { ok: false, error: 'Password is required.' };
  }
  if (password.length < 12) {
    return { ok: false, error: 'Password must be at least 12 characters long.' };
  }
  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  const lower = password.toLowerCase().trim();
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    return { ok: false, error: 'Password is too common. Choose a stronger password or passphrase.' };
  }
  if (/^(.)\1+$/.test(password)) {
    return { ok: false, error: 'Password cannot consist of repeated identical characters.' };
  }
  const classes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
  const wordCount = password.trim().split(/\s+/).filter((w) => w.length >= 2).length;
  if (classes < 3 && !(password.length >= 16 && wordCount >= 3)) {
    return {
      ok: false,
      error:
        'Use at least 3 character classes (uppercase, lowercase, number, symbol) or a 16+ character multi-word passphrase.',
    };
  }
  return { ok: true };
}

export function base32Encode(buf) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(str) {
  const clean = String(str || '').toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error('Invalid Base32 character');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}

export function buildTotpUri(secret, email, issuer = 'ASK Architectural Studio') {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const iss = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${iss}&algorithm=SHA1&digits=6&period=30`;
}

export function computeTotpAtStep(secret, step) {
  const key = base32Decode(secret);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function verifyTotp(secret, token, { window = 1, lastStep = null, nowMs = Date.now() } = {}) {
  const clean = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean) || !secret) return { valid: false, step: null };
  const currentStep = Math.floor(nowMs / 30_000);
  const given = Buffer.from(clean, 'utf8');
  for (let delta = -window; delta <= window; delta += 1) {
    const step = currentStep + delta;
    if (step < 0) continue;
    if (lastStep !== null && step <= lastStep) continue;
    const expected = Buffer.from(computeTotpAtStep(secret, step), 'utf8');
    if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) {
      return { valid: true, step };
    }
  }
  return { valid: false, step: null };
}

export function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(file, data, { sensitive = false } = {}) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = path.join(dir, `.${path.basename(file)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  const payload = JSON.stringify(data, null, 2);
  let fd;
  try {
    fd = fs.openSync(tmpFile, 'w', sensitive ? 0o600 : 0o644);
    fs.writeFileSync(fd, payload, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tmpFile, file);
    if (sensitive) {
      try {
        fs.chmodSync(file, 0o600);
      } catch {
        // Windows NTFS permissions may ignore POSIX chmod
      }
    }
  } catch (err) {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore
    }
    throw err;
  }
}

export function buildSecurityHeaders({ isHttps = false, kind = 'api' } = {}) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=()',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };

  if (isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }

  if (kind === 'upload-sandbox') {
    headers['Content-Security-Policy'] = "default-src 'none'; sandbox; frame-ancestors 'none'";
  } else if (kind === 'upload-inline') {
    headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'self'";
    headers['X-Frame-Options'] = 'SAMEORIGIN';
    headers['Cross-Origin-Resource-Policy'] = 'same-origin';
  } else {
    headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'";
  }

  return headers;
}

export function parseCookiesSafe(cookieHeader) {
  const out = Object.create(null);
  const header = String(cookieHeader || '');
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      // Skip malformed percent-encoding instead of crashing with 500
    }
  }
  return out;
}

export function isAllowedHost(hostHeader, extraHosts = []) {
  const raw = String(hostHeader || '').trim().toLowerCase();
  if (!raw) return false;
  // Strip port (handling IPv6 bracketed hosts)
  let hostname = raw;
  if (raw.startsWith('[')) {
    const closeIdx = raw.indexOf(']');
    if (closeIdx === -1) return false;
    hostname = raw.slice(0, closeIdx + 1);
  } else {
    hostname = raw.split(':')[0];
  }
  const allowed = new Set(['127.0.0.1', 'localhost', '[::1]', ...extraHosts.map((h) => h.toLowerCase())]);
  return allowed.has(hostname);
}

export function isAllowedOrigin(originHeader, extraOrigins = []) {
  if (!originHeader) return true; // Non-browser clients / same-origin GETs may omit Origin
  try {
    const parsed = new URL(originHeader);
    const protocol = parsed.protocol.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();
    // Allow any local loopback port for dev/preview servers (e.g. Vite 5173, 5174, 4173, 4175)
    if (
      (protocol === 'http:' || protocol === 'https:') &&
      (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]')
    ) {
      return true;
    }
    const normalized = `${protocol}//${parsed.host}`.toLowerCase();
    const allowed = new Set(extraOrigins.map((o) => o.trim().toLowerCase()).filter(Boolean));
    return allowed.has(normalized);
  } catch {
    return false;
  }
}

export function resolveSafeChildPath(baseDir, untrustedRelPath, { mustExist = true, checkRealpath = true } = {}) {
  if (typeof untrustedRelPath !== 'string' || !untrustedRelPath) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(untrustedRelPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  // Reject Windows drive letters and leading slashes
  const unified = decoded.replace(/\\/g, '/');
  if (unified.startsWith('/') || /^[a-zA-Z]:/.test(unified)) return null;
  const parts = unified.split('/');
  if (parts.some((p) => p === '..' || p.includes(':'))) return null;

  const baseResolved = path.resolve(baseDir);
  const candidate = path.resolve(baseResolved, ...parts.filter(Boolean));
  if (!candidate.startsWith(baseResolved + path.sep)) return null;

  if (mustExist && !fs.existsSync(candidate)) return null;

  if (checkRealpath && fs.existsSync(candidate)) {
    const baseReal = fs.realpathSync(baseResolved);
    const candReal = fs.realpathSync(candidate);
    if (!candReal.startsWith(baseReal + path.sep)) return null;
    return candReal;
  }

  return candidate;
}

export function parseHttpRange(rangeHeader, totalSize) {
  if (!rangeHeader || typeof rangeHeader !== 'string') return { ok: false, empty: true };
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match || (match[1] === '' && match[2] === '')) {
    return { ok: false, invalid: true };
  }
  let start;
  let end;
  if (match[1] === '') {
    // Suffix byte range: bytes=-500
    const suffixLen = Number.parseInt(match[2], 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return { ok: false, invalid: true };
    start = Math.max(0, totalSize - suffixLen);
    end = totalSize - 1;
  } else {
    start = Number.parseInt(match[1], 10);
    end = match[2] === '' ? totalSize - 1 : Number.parseInt(match[2], 10);
  }
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end < start ||
    start >= totalSize
  ) {
    return { ok: false, invalid: true };
  }
  end = Math.min(end, totalSize - 1);
  return { ok: true, start, end };
}

export function sanitizeFilename(rawName) {
  let decoded = String(rawName || 'asset.bin');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    decoded = 'asset.bin';
  }
  const base = path.basename(decoded.replace(/\\/g, '/')).replace(/[\0-\x1f\x7f]/g, '');
  const clean = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return (clean || 'asset.bin').slice(0, 120);
}

export function validateGlbBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 20) {
    return { ok: false, error: 'GLB file is truncated or too small.' };
  }
  const magic = buf.toString('ascii', 0, 4);
  if (magic !== 'glTF') {
    return { ok: false, error: 'Invalid GLB magic header.' };
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) {
    return { ok: false, error: `Unsupported GLB version (${version}); expected version 2.` };
  }
  const totalLen = buf.readUInt32LE(8);
  if (totalLen !== buf.length) {
    return { ok: false, error: 'GLB declared length does not match actual file size.' };
  }
  const chunkLen = buf.readUInt32LE(12);
  const chunkType = buf.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a || 20 + chunkLen > buf.length) {
    return { ok: false, error: 'GLB JSON chunk header is malformed or out of bounds.' };
  }
  try {
    const jsonSlice = buf.subarray(20, 20 + chunkLen).toString('utf8');
    const parsed = JSON.parse(jsonSlice);
    if (!parsed || typeof parsed !== 'object' || !parsed.asset) {
      return { ok: false, error: 'GLB JSON chunk missing required asset descriptor.' };
    }
    const extRefErr = validateGltfExternalUris(parsed);
    if (extRefErr) return { ok: false, error: extRefErr };
  } catch {
    return { ok: false, error: 'GLB JSON chunk is not valid UTF-8 JSON.' };
  }
  return { ok: true };
}

export function validateGltfExternalUris(gltfObj) {
  const checkUri = (uri) => {
    if (typeof uri !== 'string') return null;
    const trimmed = uri.trim().toLowerCase();
    if (trimmed.startsWith('data:')) return null;
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('file://') ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('/') ||
      /^[a-z]:/i.test(uri) ||
      uri.includes('..') ||
      uri.includes('\\')
    ) {
      return `Unsafe external or traversal URI in glTF asset: "${uri.slice(0, 60)}"`;
    }
    return null;
  };
  for (const list of [gltfObj.buffers, gltfObj.images]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const err = checkUri(item?.uri);
      if (err) return err;
    }
  }
  return null;
}

export function sanitizeSvgContent(svgText) {
  const raw = String(svgText || '');
  if (!raw.trim() || !/<svg[\s>]/i.test(raw)) {
    return { ok: false, error: 'Invalid SVG document.' };
  }
  const forbiddenPatterns = [
    /<\s*script\b/i,
    /<\s*foreignObject\b/i,
    /<\s*iframe\b/i,
    /<\s*object\b/i,
    /<\s*embed\b/i,
    /<\s*applet\b/i,
    /\bon[a-z]+\s*=/i,
    /javascript\s*:/i,
    /vbscript\s*:/i,
    /data\s*:\s*text\/html/i,
    /@import\b/i,
    /expression\s*\(/i,
    /(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|file:)/i,
  ];
  for (const pat of forbiddenPatterns) {
    if (pat.test(raw)) {
      return { ok: false, error: 'SVG contains active or external content disallowed by security policy.' };
    }
  }
  return { ok: true };
}

export function validateUploadedFile(buf, rawName) {
  const cleanName = sanitizeFilename(rawName);
  const ext = path.extname(cleanName).toLowerCase();
  const meta = UPLOAD_ALLOWED_TYPES[ext];
  if (!meta) {
    return {
      ok: false,
      error: `File type "${ext || '(none)'}" is not permitted. Allowed: ${Object.keys(UPLOAD_ALLOWED_TYPES).join(', ')}.`,
    };
  }
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }

  let validSig = false;
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      validSig = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      break;
    case '.png':
      validSig =
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a;
      break;
    case '.webp':
      validSig =
        buf.length >= 12 &&
        buf.toString('ascii', 0, 4) === 'RIFF' &&
        buf.toString('ascii', 8, 12) === 'WEBP';
      break;
    case '.avif': {
      const brand = buf.length >= 12 ? buf.toString('ascii', 4, 12) : '';
      validSig = brand.startsWith('ftyp') && /(avif|avis|mif1|msf1)/.test(brand);
      break;
    }
    case '.mp4':
      validSig = buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp';
      break;
    case '.webm':
      validSig =
        buf.length >= 4 &&
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3;
      break;
    case '.pdf':
      validSig = buf.length >= 5 && buf.toString('ascii', 0, 5) === '%PDF-';
      break;
    case '.glb': {
      const glbRes = validateGlbBuffer(buf);
      if (!glbRes.ok) return glbRes;
      validSig = true;
      break;
    }
    case '.gltf': {
      try {
        const obj = JSON.parse(buf.toString('utf8'));
        if (!obj || typeof obj !== 'object' || !obj.asset) {
          return { ok: false, error: 'Invalid glTF JSON missing asset metadata.' };
        }
        const uriErr = validateGltfExternalUris(obj);
        if (uriErr) return { ok: false, error: uriErr };
        validSig = true;
      } catch {
        return { ok: false, error: 'Malformed glTF JSON file.' };
      }
      break;
    }
    case '.svg': {
      const svgRes = sanitizeSvgContent(buf.toString('utf8'));
      if (!svgRes.ok) return svgRes;
      validSig = true;
      break;
    }
    default:
      validSig = false;
  }

  if (!validSig) {
    return { ok: false, error: `File content signature does not match extension "${ext}".` };
  }

  return {
    ok: true,
    cleanName,
    ext,
    mimeType: meta.mime,
    category: meta.category,
  };
}

export function createRateLimiter({ max = 10, windowMs = 60_000, maxKeys = 5000 } = {}) {
  const buckets = new Map();

  function prune(now) {
    if (buckets.size < maxKeys / 2) return;
    for (const [k, rec] of buckets) {
      if (now > rec.resetAt) buckets.delete(k);
    }
    while (buckets.size >= maxKeys) {
      const firstKey = buckets.keys().next().value;
      if (firstKey === undefined) break;
      buckets.delete(firstKey);
    }
  }

  return {
    check(key, now = Date.now()) {
      const rec = buckets.get(key);
      if (!rec || now > rec.resetAt) {
        return { allowed: true, remaining: max, retrySec: 0 };
      }
      if (rec.count >= max) {
        return {
          allowed: false,
          remaining: 0,
          retrySec: Math.max(1, Math.ceil((rec.resetAt - now) / 1000)),
        };
      }
      return { allowed: true, remaining: max - rec.count, retrySec: 0 };
    },
    hit(key, now = Date.now()) {
      prune(now);
      const rec = buckets.get(key);
      if (!rec || now > rec.resetAt) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return { count: 1, remaining: max - 1 };
      }
      rec.count += 1;
      buckets.set(key, rec);
      return { count: rec.count, remaining: Math.max(0, max - rec.count) };
    },
    reset(key) {
      buckets.delete(key);
    },
    size() {
      return buckets.size;
    },
  };
}

export function isPlainObject(val) {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val));
}

export function validateEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (clean.length < 5 || clean.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) return null;
  return clean;
}

export function isSafeWebUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('idb://')) return false; // Server must not store browser-only idb:// URLs in public assets
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateCmsDraft(draft) {
  if (!isPlainObject(draft)) return { ok: false, error: 'Draft must be a JSON object.' };
  if (!isPlainObject(draft.pages)) return { ok: false, error: 'Draft.pages must be an object.' };
  if (!Array.isArray(draft.services)) return { ok: false, error: 'Draft.services must be an array.' };
  if (isPlainObject(draft.design)) {
    const safeFontRe = /^[A-Za-z0-9 \-]{1,60}$/;
    for (const key of ['displayFont', 'bodyFont', 'monoFont']) {
      const val = draft.design[key];
      if (val !== undefined && (typeof val !== 'string' || !safeFontRe.test(val.trim()))) {
        return { ok: false, error: `Invalid font name for design.${key}.` };
      }
    }
  }
  return { ok: true };
}

export function validateProjectsPayload(projects) {
  if (!Array.isArray(projects)) return { ok: false, error: 'Projects must be an array.' };
  if (projects.length > 500) return { ok: false, error: 'Maximum of 500 projects supported.' };
  for (const p of projects) {
    if (!isPlainObject(p) || typeof p.id !== 'string' || typeof p.slug !== 'string' || typeof p.title !== 'string') {
      return { ok: false, error: 'Each project must include string id, slug, and title.' };
    }
    const lat = p.coordinates?.lat;
    const lng = p.coordinates?.lng;
    if (typeof lat !== 'number' || typeof lng !== 'number' || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return { ok: false, error: `Invalid coordinates for project "${p.id}".` };
    }
  }
  return { ok: true };
}

export function validateContactEnquiry(body) {
  if (!isPlainObject(body)) return { ok: false, error: 'Invalid enquiry payload.' };
  const fullName = String(body.fullName || '').trim().slice(0, 120);
  const email = validateEmail(body.email);
  const phone = String(body.phone || '').trim().slice(0, 40);
  const organisation = String(body.organisation || '').trim().slice(0, 120);
  const enquiryType = String(body.enquiryType || '').trim().slice(0, 120);
  const projectLocation = String(body.projectLocation || '').trim().slice(0, 200);
  const budget = String(body.budget || '').trim().slice(0, 120);
  const message = String(body.message || '').trim().slice(0, 4000);
  const consentGiven = Boolean(body.consentGiven);

  if (fullName.length < 2) return { ok: false, error: 'Full name is required (min 2 chars).' };
  if (!email) return { ok: false, error: 'A valid email address is required.' };
  if (message.length < 10) return { ok: false, error: 'Project details must be at least 10 characters.' };
  if (!consentGiven) {
    return { ok: false, error: 'Please confirm consent to process your enquiry under our Privacy Policy.' };
  }
  return {
    ok: true,
    data: { fullName, email, phone, organisation, enquiryType, projectLocation, budget, message, consentGiven },
  };
}

export function validatePrivacyRequest(body) {
  if (!isPlainObject(body)) return { ok: false, error: 'Invalid privacy request payload.' };
  const allowedTypes = new Set(['access', 'correction', 'deletion', 'grievance', 'consent_withdrawal']);
  const requestType = String(body.requestType || '').trim();
  const fullName = String(body.fullName || '').trim().slice(0, 120);
  const email = validateEmail(body.email);
  const details = String(body.details || '').trim().slice(0, 3000);
  const jurisdiction = String(body.jurisdiction || 'India (DPDP)').trim().slice(0, 80);

  if (!allowedTypes.has(requestType)) return { ok: false, error: 'Invalid request type.' };
  if (fullName.length < 2) return { ok: false, error: 'Full name is required.' };
  if (!email) return { ok: false, error: 'Valid email address is required.' };
  if (details.length < 10) return { ok: false, error: 'Please describe your request (min 10 characters).' };
  return { ok: true, data: { requestType, fullName, email, details, jurisdiction } };
}

const REDACT_KEYS = /password|secret|token|cookie|authorization|totp|salt|hash/i;

export function redactSensitive(obj) {
  if (!isPlainObject(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (REDACT_KEYS.test(k)) out[k] = '[REDACTED]';
    else if (typeof v === 'string') out[k] = v.slice(0, 240);
    else if (isPlainObject(v)) out[k] = redactSensitive(v);
    else out[k] = v;
  }
  return out;
}

const MAX_AUDIT_BYTES = 5 * 1024 * 1024;

export function appendAuditEvent(auditFile, event) {
  try {
    fs.mkdirSync(path.dirname(auditFile), { recursive: true });
    if (fs.existsSync(auditFile) && fs.statSync(auditFile).size > MAX_AUDIT_BYTES) {
      const rotated = `${auditFile}.1`;
      fs.renameSync(auditFile, rotated);
    }
    const entry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      ...redactSensitive(event),
    };
    fs.appendFileSync(auditFile, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 });
    return entry;
  } catch {
    return null;
  }
}

export function readRecentAuditEvents(auditFile, limit = 100) {
  try {
    if (!fs.existsSync(auditFile)) return [];
    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 250);
    const lines = fs.readFileSync(auditFile, 'utf8').trim().split('\n').filter(Boolean);
    const parsed = [];
    for (let i = lines.length - 1; i >= 0 && parsed.length < safeLimit; i -= 1) {
      try {
        parsed.push(JSON.parse(lines[i]));
      } catch {
        // skip corrupt line
      }
    }
    return parsed;
  } catch {
    return [];
  }
}

export function safeJsonParse(rawText) {
  if (!rawText || !rawText.trim()) return { ok: true, value: {} };
  try {
    const value = JSON.parse(rawText);
    return { ok: true, value };
  } catch {
    return { ok: false, error: 'Invalid JSON request body.' };
  }
}

export function sanitizeProjectFolderId(raw) {
  const clean = String(raw || 'ASK-PROJECT').replace(/[^a-zA-Z0-9_-]/g, '');
  return (clean || 'ASK-PROJECT').slice(0, 64);
}
