import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makeTestPng(width, height) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const raw = Buffer.alloc((width * 3 + 1) * height, 120);
  for (let y = 0; y < height; y++) raw[y * (width * 3 + 1)] = 0;
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

async function waitForServer(url, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`CMS server did not start within ${timeoutMs}ms`);
}

function extractCookies(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const map = {};
  for (const line of list) {
    const [pair] = line.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) map[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  return map;
}

test('Virtual Tours API: seed demo, auth/CSRF, draft isolation, aspect-ratio validation, full CRUD', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-vt-test-'));
  const port = 4300 + (crypto.randomBytes(2).readUInt16BE(0) % 400);
  const base = `http://127.0.0.1:${port}`;
  const proc = spawn(process.execPath, [path.join(REPO_ROOT, 'server', 'cms-server.mjs')], {
    env: {
      ...process.env,
      ASK_CMS_PORT: String(port),
      ASK_BIND_HOST: '127.0.0.1',
      ASK_DATA_DIR: path.join(tmp, 'data'),
      ASK_UPLOAD_DIR: path.join(tmp, 'uploads'),
      ASK_LOCAL_TMP_DIR: path.join(tmp, 'local-tmp'),
      ASK_LOCAL_OUT_DIR: path.join(tmp, 'local-out'),
      ASK_SESSION_SECRET: crypto.randomBytes(32).toString('hex'),
    },
    stdio: 'ignore',
  });

  try {
    await waitForServer(`${base}/api/auth/session`);

    // 1) Public list contains seeded demo tour
    const pubListRes = await fetch(`${base}/api/virtual-tours`);
    assert.equal(pubListRes.status, 200);
    const pubList = await pubListRes.json();
    assert.ok(pubList.tours.length >= 1);
    const demo = pubList.tours.find((t) => t.slug === 'ask-courtyard-residence-demo');
    assert.ok(demo, 'Seeded demo tour must be present');
    assert.equal(demo.isDemo, true);
    assert.equal(demo.status, 'published');
    assert.equal(demo.processingJobs, undefined, 'Public response must strip processingJobs');

    // 2) Unauthorized POST/DELETE/media upload blocked
    assert.equal((await fetch(`${base}/api/virtual-tours`, { method: 'POST', body: '{}' })).status, 401);
    assert.equal((await fetch(`${base}/api/virtual-tours/${demo.id}`, { method: 'DELETE' })).status, 401);

    // 3) Admin setup to obtain authenticated cookie + CSRF token
    const setupRes = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ email: 'admin@askstudio.test', password: 'StrongTourPassword!2026' }),
    });
    assert.equal(setupRes.status, 201);
    const cookies = extractCookies(setupRes);
    const setupJson = await setupRes.json();
    const cookieHeader = `ask_cms_session=${cookies.ask_cms_session}; ask_cms_csrf=${cookies.ask_cms_csrf}`;
    const csrf = setupJson.csrfToken;

    // 4) CSRF required on POST
    const noCsrf = await fetch(`${base}/api/virtual-tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base },
      body: JSON.stringify({ title: 'No CSRF Tour', slug: 'no-csrf' }),
    });
    assert.equal(noCsrf.status, 403);

    // 5) Create draft tour
    const createRes = await fetch(`${base}/api/virtual-tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrf },
      body: JSON.stringify({
        title: 'Private Villa Test',
        slug: 'private-villa-test',
        location: 'Indore',
        category: 'Residential',
        status: 'draft',
        floors: [{ id: 'fl-1', name: 'Ground Floor', order: 0, floorPlan: null }],
        scenes: [
          {
            id: 'sc-1',
            floorId: 'fl-1',
            title: 'Living',
            order: 0,
            projection: 'equirectangular',
            panorama: { url: '', width: 0, height: 0, size: 0 },
            initialView: { yaw: 0, pitch: 0, fov: 1.25 },
            hotspots: [],
          },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const { tour: draftTour } = await createRes.json();

    // 6) Draft tour hidden publicly (404), visible to admin
    assert.equal((await fetch(`${base}/api/virtual-tours/private-villa-test`)).status, 404);
    assert.equal(
      (await fetch(`${base}/api/virtual-tours/private-villa-test`, { headers: { Cookie: cookieHeader } })).status,
      200
    );

    // 7) Incomplete draft tour cannot be published (missing panorama)
    const badPub = await fetch(`${base}/api/virtual-tours/${draftTour.id}/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrf },
      body: JSON.stringify({ publish: true }),
    });
    assert.equal(badPub.status, 400);

    // 8) Non-2:1 equirectangular panorama upload rejected (400)
    const flatPng = makeTestPng(200, 200);
    const badUpload = await fetch(`${base}/api/virtual-tours/${draftTour.id}/media`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        Origin: base,
        'X-CSRF-Token': csrf,
        'X-File-Name': 'flat.png',
        'X-Asset-Kind': 'panorama',
        'X-Projection': 'equirectangular',
      },
      body: flatPng,
    });
    assert.equal(badUpload.status, 400);

    // 9) Valid 2:1 equirectangular PNG upload accepted (201)
    const panoPng = makeTestPng(1024, 512);
    const goodUpload = await fetch(`${base}/api/virtual-tours/${draftTour.id}/media`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        Origin: base,
        'X-CSRF-Token': csrf,
        'X-File-Name': 'living.png',
        'X-Asset-Kind': 'panorama',
        'X-Projection': 'equirectangular',
        'X-Scene-Id': 'sc-1',
      },
      body: panoPng,
    });
    assert.equal(goodUpload.status, 201);
    const upJson = await goodUpload.json();
    assert.equal(upJson.width, 1024);
    assert.equal(upJson.height, 512);
    assert.equal(upJson.aspectRatio, 2);

    // 10) Draft tour media blocked publicly (404), private originals ALWAYS blocked (404)
    assert.equal((await fetch(`${base}${upJson.url}`)).status, 404);
    const origUrl = upJson.url.replace('/uploads/tours/', '/uploads/tours-originals/');
    assert.equal((await fetch(`${base}${origUrl}`, { headers: { Cookie: cookieHeader } })).status, 404);
    assert.equal((await fetch(`${base}${upJson.url}`, { headers: { Cookie: cookieHeader } })).status, 200);

    // 11) Update tour with uploaded panorama + hotspot & publish
    const updRes = await fetch(`${base}/api/virtual-tours/${draftTour.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrf },
      body: JSON.stringify({
        ...draftTour,
        scenes: [
          {
            ...draftTour.scenes[0],
            panorama: { url: upJson.url, width: 1024, height: 512, size: panoPng.length, processingStatus: 'ready' },
            thumbnail: upJson.url,
            hotspots: [{ id: 'hs-1', type: 'info', yaw: 0.4, pitch: 0.1, label: 'Note', icon: 'info', infoTitle: 'Test', infoBody: 'Hello' }],
          },
        ],
      }),
    });
    assert.equal(updRes.status, 200);

    const pubRes = await fetch(`${base}/api/virtual-tours/${draftTour.id}/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrf },
      body: JSON.stringify({ publish: true }),
    });
    assert.equal(pubRes.status, 200);

    // Now public route & media both return 200
    assert.equal((await fetch(`${base}/api/virtual-tours/private-villa-test`)).status, 200);
    assert.equal((await fetch(`${base}${upJson.url}`)).status, 200);

    // 12) Duplicate & Delete cleanup
    const dupRes = await fetch(`${base}/api/virtual-tours/${draftTour.id}/duplicate`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrf },
    });
    assert.equal(dupRes.status, 201);
    const { tour: dupTour } = await dupRes.json();
    assert.equal(dupTour.status, 'draft');

    // Deleting original removes original media while duplicate owns its own isolated copy
    const dupUrl = dupTour.scenes[0].panorama.url;
    assert.ok(dupUrl.includes(`/uploads/tours/${dupTour.id}/`), 'Duplicate must own isolated media path');
    const delOrig = await fetch(`${base}/api/virtual-tours/${draftTour.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrf },
    });
    assert.equal(delOrig.status, 200);
    assert.equal((await fetch(`${base}${upJson.url}`, { headers: { Cookie: cookieHeader } })).status, 404);
    assert.equal((await fetch(`${base}${dupUrl}`)).status, 404, 'Draft duplicate media must be private');
    assert.equal((await fetch(`${base}${dupUrl}`, { headers: { Cookie: cookieHeader } })).status, 200);

    const delDup = await fetch(`${base}/api/virtual-tours/${dupTour.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrf },
    });
    assert.equal(delDup.status, 200);
  } finally {
    proc.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
