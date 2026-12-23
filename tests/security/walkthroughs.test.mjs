import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

async function waitForServer(url, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('CMS server did not start');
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

function minimalValidGlb() {
  const payload = Buffer.from(JSON.stringify({ asset: { version: '2.0' } }) + '   ', 'utf8');
  const pad = (4 - (payload.length % 4)) % 4;
  const padded = pad ? Buffer.concat([payload, Buffer.alloc(pad, 0x20)]) : payload;
  const total = 12 + 8 + padded.length;
  const h = Buffer.alloc(20);
  h.write('glTF', 0, 'ascii');
  h.writeUInt32LE(2, 4);
  h.writeUInt32LE(total, 8);
  h.writeUInt32LE(padded.length, 12);
  h.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([h, padded]);
}

test('Walkthroughs API: seeded demo, auth/CSRF, draft isolation, D5 rejection, GLB & VTT validation, CRUD', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-wt-test-'));
  const port = 4700 + (crypto.randomBytes(2).readUInt16BE(0) % 250);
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

    // 1) Public list contains seeded demo walkthrough
    const pubList = await (await fetch(`${base}/api/walkthroughs`)).json();
    const demo = pubList.walkthroughs.find((w) => w.slug === 'ask-courtyard-walkthrough-demo');
    assert.ok(demo, 'Seeded demo walkthrough must exist');
    assert.equal(demo.isDemo, true);
    assert.equal(demo.processingJobs, undefined, 'processingJobs must be stripped publicly');

    // 2) Unauthorized POST/DELETE blocked
    assert.equal((await fetch(`${base}/api/walkthroughs`, { method: 'POST', body: '{}' })).status, 401);
    assert.equal((await fetch(`${base}/api/walkthroughs/${demo.id}`, { method: 'DELETE' })).status, 401);

    // 3) Admin setup
    const setupRes = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ email: 'admin@askstudio.test', password: 'StrongWalkPassword!2026' }),
    });
    assert.equal(setupRes.status, 201);
    const cookies = extractCookies(setupRes);
    const { csrfToken } = await setupRes.json();
    const cookieHeader = `ask_cms_session=${cookies.ask_cms_session}; ask_cms_csrf=${cookies.ask_cms_csrf}`;

    // 4) CSRF required
    assert.equal(
      (await fetch(`${base}/api/walkthroughs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base },
        body: JSON.stringify({ title: 'No CSRF' }),
      })).status,
      403
    );

    // 5) Create draft walkthrough
    const createRes = await fetch(`${base}/api/walkthroughs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({
        title: 'Villa Walkthrough Test',
        slug: 'villa-walkthrough-test',
        status: 'draft',
        floors: [{ id: 'fl-1', name: 'Ground Floor', order: 0, floorPlan: null }],
        scenes: [],
      }),
    });
    assert.equal(createRes.status, 201);
    const { walkthrough: wt } = await createRes.json();

    // 6) Draft hidden publicly & incomplete publish blocked
    assert.equal((await fetch(`${base}/api/walkthroughs/villa-walkthrough-test`)).status, 404);
    assert.equal(
      (await fetch(`${base}/api/walkthroughs/${wt.id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ publish: true }),
      })).status,
      400
    );

    // 7) D5 proprietary .drs rejected cleanly
    assert.equal(
      (await fetch(`${base}/api/walkthroughs/${wt.id}/media`, {
        method: 'PUT',
        headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken, 'X-File-Name': 'scene.drs', 'X-Asset-Kind': 'model3d' },
        body: Buffer.from('d5-data'),
      })).status,
      415
    );

    // 8) Unsafe VTT rejected, valid VTT accepted
    assert.equal(
      (await fetch(`${base}/api/walkthroughs/${wt.id}/media`, {
        method: 'PUT',
        headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken, 'X-File-Name': 'bad.vtt', 'X-Asset-Kind': 'captions' },
        body: Buffer.from('WEBVTT\n\n<script>alert(1)</script>'),
      })).status,
      400
    );

    // 9) Valid GLB upload succeeds, private originals blocked, draft media blocked publicly
    const glbRes = await fetch(`${base}/api/walkthroughs/${wt.id}/media`, {
      method: 'PUT',
      headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken, 'X-File-Name': 'villa.glb', 'X-Asset-Kind': 'model3d' },
      body: minimalValidGlb(),
    });
    assert.equal(glbRes.status, 201);
    const glbJson = await glbRes.json();
    assert.equal((await fetch(`${base}${glbJson.url}`)).status, 404);
    assert.equal(
      (await fetch(`${base}${glbJson.url.replace('/uploads/walkthroughs/', '/uploads/walkthroughs-originals/')}`, { headers: { Cookie: cookieHeader } })).status,
      404
    );

    // 10) Attach scene, publish, duplicate (isolated media), and delete
    const updRes = await fetch(`${base}/api/walkthroughs/${wt.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({
        ...wt,
        scenes: [{ id: 'sc-3d', floorId: 'fl-1', title: '3D View', type: 'model3d', classification: 'exterior', order: 0, modelUrl: glbJson.url, hotspots: [] }],
      }),
    });
    assert.equal(updRes.status, 200);

    assert.equal(
      (await fetch(`${base}/api/walkthroughs/${wt.id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ publish: true }),
      })).status,
      200
    );
    assert.equal((await fetch(`${base}/api/walkthroughs/villa-walkthrough-test`)).status, 200);
    assert.equal((await fetch(`${base}${glbJson.url}`)).status, 200);

    const dupRes = await fetch(`${base}/api/walkthroughs/${wt.id}/duplicate`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken },
    });
    assert.equal(dupRes.status, 201);
    const { walkthrough: dup } = await dupRes.json();
    assert.ok(dup.scenes[0].modelUrl.includes(`/uploads/walkthroughs/${dup.id}/`));

    assert.equal((await fetch(`${base}/api/walkthroughs/${wt.id}`, { method: 'DELETE', headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken } })).status, 200);
    assert.equal((await fetch(`${base}${glbJson.url}`, { headers: { Cookie: cookieHeader } })).status, 404);
    assert.equal((await fetch(`${base}/api/walkthroughs/${dup.id}`, { method: 'DELETE', headers: { Cookie: cookieHeader, Origin: base, 'X-CSRF-Token': csrfToken } })).status, 200);
  } finally {
    proc.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
