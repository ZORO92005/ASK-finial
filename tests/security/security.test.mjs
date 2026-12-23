import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  buildTotpUri,
  computeTotpAtStep,
  createRateLimiter,
  generateTotpSecret,
  hashPassword,
  isAllowedHost,
  isAllowedOrigin,
  parseCookiesSafe,
  parseHttpRange,
  redactSensitive,
  resolveSafeChildPath,
  sanitizeFilename,
  sanitizeSvgContent,
  validateContactEnquiry,
  validateGlbBuffer,
  validateGltfExternalUris,
  validatePasswordStrength,
  validatePrivacyRequest,
  validateUploadedFile,
  verifyPassword,
  verifyTotp,
} from '../../server/security-utils.mjs';

function makeMinimalValidGlb() {
  const jsonBytes = Buffer.from(JSON.stringify({ asset: { version: '2.0' } }), 'utf8');
  const padLen = (4 - (jsonBytes.length % 4)) % 4;
  const paddedJson = Buffer.concat([jsonBytes, Buffer.alloc(padLen, 0x20)]);
  const totalLen = 12 + 8 + paddedJson.length;
  const buf = Buffer.alloc(totalLen);
  buf.write('glTF', 0, 'ascii');
  buf.writeUInt32LE(2, 4);
  buf.writeUInt32LE(totalLen, 8);
  buf.writeUInt32LE(paddedJson.length, 12);
  buf.writeUInt32LE(0x4e4f534a, 16); // JSON
  paddedJson.copy(buf, 20);
  return buf;
}

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

test('Password hashing & verification (current algo + legacy scrypt upgrade)', () => {
  const pw = 'Str0ng!Arch#Pass2026';
  const rec = hashPassword(pw);
  assert.equal(verifyPassword(pw, rec), true);
  assert.equal(verifyPassword('WrongPassword123!', rec), false);

  const legacySalt = crypto.randomBytes(16).toString('hex');
  const legacyHash = crypto.scryptSync(pw, legacySalt, 64).toString('hex');
  assert.equal(verifyPassword(pw, { salt: legacySalt, hash: legacyHash }), true);
  assert.equal(verifyPassword('nope', { salt: legacySalt, hash: legacyHash }), false);
});

test('Password strength policy rejects weak passwords and accepts strong ones', () => {
  assert.equal(validatePasswordStrength('short1A!').ok, false);
  assert.equal(validatePasswordStrength('password1234').ok, false);
  assert.equal(validatePasswordStrength('aaaaaaaaaaaa').ok, false);
  assert.equal(validatePasswordStrength('onlylowercaseonly').ok, false);
  assert.equal(validatePasswordStrength('GoodPass#2026').ok, true);
  assert.equal(validatePasswordStrength('correct horse battery staple').ok, true);
});

test('TOTP MFA generation, verification, and replay blocking', () => {
  const secret = generateTotpSecret();
  const uri = buildTotpUri(secret, 'admin@example.com');
  assert.match(uri, /^otpauth:\/\/totp\//);
  const nowMs = 1_700_000_000_000;
  const step = Math.floor(nowMs / 30_000);
  const code = computeTotpAtStep(secret, step);
  const first = verifyTotp(secret, code, { nowMs });
  assert.equal(first.valid, true);
  assert.equal(first.step, step);
  // Replaying same step must fail
  const replay = verifyTotp(secret, code, { nowMs, lastStep: first.step });
  assert.equal(replay.valid, false);
});

test('Upload validation checks extension allowlist, magic bytes, SVG XSS, and GLB/GLTF safety', () => {
  assert.equal(validateUploadedFile(Buffer.from('<h1>x</h1>'), 'evil.html').ok, false);
  assert.equal(validateUploadedFile(Buffer.from('not a jpg'), 'fake.jpg').ok, false);
  assert.equal(validateUploadedFile(VALID_PNG, 'plan.png').ok, true);
  assert.equal(validateUploadedFile(Buffer.from('<svg><script>alert(1)</script></svg>'), 'xss.svg').ok, false);
  assert.equal(validateUploadedFile(Buffer.from('<svg onload="alert(1)"></svg>'), 'xss2.svg').ok, false);
  assert.equal(validateUploadedFile(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>'), 'safe.svg').ok, true);
  assert.equal(validateGlbBuffer(makeMinimalValidGlb()).ok, true);
  assert.equal(validateGlbBuffer(Buffer.from('glTFcorrupt')).ok, false);
  assert.ok(validateGltfExternalUris({ buffers: [{ uri: '../../etc/passwd' }] }));
  assert.ok(validateGltfExternalUris({ images: [{ uri: 'https://evil.example/a.png' }] }));
  assert.equal(validateGltfExternalUris({ buffers: [{ uri: 'data:application/octet-stream;base64,AA==' }] }), null);
  assert.equal(sanitizeSvgContent('<svg><foreignObject></foreignObject></svg>').ok, false);
  assert.equal(sanitizeFilename('../../etc/passwd%00.png'), 'passwd.png');
});

test('Path containment blocks traversal, drive letters, and sibling prefix bypass', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-path-test-'));
  const uploads = path.join(tmp, 'uploads');
  const evilSibling = path.join(tmp, 'uploads-evil');
  fs.mkdirSync(uploads, { recursive: true });
  fs.mkdirSync(evilSibling, { recursive: true });
  fs.writeFileSync(path.join(uploads, 'ok.txt'), 'ok');
  fs.writeFileSync(path.join(evilSibling, 'secret.txt'), 'nope');
  try {
    assert.ok(resolveSafeChildPath(uploads, 'ok.txt'));
    assert.equal(resolveSafeChildPath(uploads, '../uploads-evil/secret.txt'), null);
    assert.equal(resolveSafeChildPath(uploads, '%2e%2e/uploads-evil/secret.txt'), null);
    assert.equal(resolveSafeChildPath(uploads, 'C:\\Windows\\System32\\cmd.exe'), null);
    assert.equal(resolveSafeChildPath(uploads, 'ok.txt\0.png'), null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Host, Origin, Cookie, Range, Rate Limit, Redaction & Schema validators', () => {
  assert.equal(isAllowedHost('127.0.0.1:4175'), true);
  assert.equal(isAllowedHost('evil.attacker.com'), false);
  assert.equal(isAllowedOrigin('http://localhost:5173'), true);
  assert.equal(isAllowedOrigin('https://evil.example'), false);

  const cookies = parseCookiesSafe('a=1; bad=%E0%A4%A; __proto__=polluted; ok=hello%20world');
  assert.equal(cookies.a, '1');
  assert.equal(cookies.ok, 'hello world');
  assert.equal(cookies.__proto__, undefined);

  assert.deepEqual(parseHttpRange('bytes=0-9', 100), { ok: true, start: 0, end: 9 });
  assert.equal(parseHttpRange('bytes=500-600', 100).invalid, true);
  assert.equal(parseHttpRange('bytes=50-10', 100).invalid, true);

  const limiter = createRateLimiter({ max: 2, windowMs: 10_000, maxKeys: 10 });
  limiter.hit('k1', 1000);
  limiter.hit('k1', 1000);
  assert.equal(limiter.check('k1', 1000).allowed, false);
  assert.equal(limiter.check('k1', 12000).allowed, true);

  const redacted = redactSensitive({ actor: 'a@b.com', password: 'secret', csrfToken: 'abc', nested: { hash: 'xyz' } });
  assert.equal(redacted.password, '[REDACTED]');
  assert.equal(redacted.csrfToken, '[REDACTED]');
  assert.equal(redacted.nested.hash, '[REDACTED]');

  assert.equal(validateContactEnquiry({ fullName: 'A', email: 'a@b.com', message: 'hello world!!', consentGiven: true }).ok, false);
  assert.equal(validateContactEnquiry({ fullName: 'Karan', email: 'k@example.com', message: 'Need villa design', consentGiven: false }).ok, false);
  assert.equal(validateContactEnquiry({ fullName: 'Karan', email: 'k@example.com', message: 'Need villa design', consentGiven: true }).ok, true);
  assert.equal(validatePrivacyRequest({ requestType: 'deletion', fullName: 'Karan', email: 'k@example.com', details: 'Delete my enquiry record' }).ok, true);
});

async function waitForServer(baseUrl, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/auth/session`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error('Test CMS server failed to start');
}

function getCookiePair(res) {
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const pairs = setCookies.map((c) => c.split(';')[0]).filter(Boolean);
  return pairs.join('; ');
}

test('Integration: live CMS server security controls, CSRF, MFA, uploads, traversal, rate limit & logout', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-cms-int-'));
  const port = 4390 + Math.floor(Math.random() * 400);
  const baseUrl = `http://127.0.0.1:${port}`;
  const proc = spawn(process.execPath, [path.resolve('server/cms-server.mjs')], {
    env: {
      ...process.env,
      ASK_CMS_PORT: String(port),
      ASK_DATA_DIR: path.join(tmpRoot, 'data'),
      ASK_UPLOAD_DIR: path.join(tmpRoot, 'uploads'),
      ASK_LOCAL_TMP_DIR: path.join(tmpRoot, 'tmp'),
      ASK_LOCAL_OUT_DIR: path.join(tmpRoot, 'out'),
    },
    stdio: 'ignore',
  });

  try {
    await waitForServer(baseUrl);

    // 1. Security headers + unauthenticated rejection
    const unauth = await fetch(`${baseUrl}/api/cms/admin`);
    assert.equal(unauth.status, 401);
    assert.equal(unauth.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(unauth.headers.get('x-frame-options'), 'DENY');
    assert.match(unauth.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);

    // 2. Cross-origin POST blocked
    const csrfOrigin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: 'x' }),
    });
    assert.equal(csrfOrigin.status, 403);

    // 3. Malformed JSON returns 400 (not 500)
    const badJson = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(badJson.status, 400);

    // 4. Weak password rejected on setup
    const weakSetup = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'short' }),
    });
    assert.equal(weakSetup.status, 400);

    // 5. Strong setup succeeds with HttpOnly cookie & CSRF token
    const setupRes = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'Strong!Password2026' }),
    });
    assert.equal(setupRes.status, 201);
    const setCookieHeader = setupRes.headers.getSetCookie().join('; ');
    assert.match(setCookieHeader, /HttpOnly/i);
    const setupJson = await setupRes.json();
    let cookieHeader = getCookiePair(setupRes);
    let csrfToken = setupJson.csrfToken;
    assert.ok(csrfToken);

    // 6. Mutating route WITHOUT CSRF header blocked (403)
    const noCsrf = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'PUT',
      headers: { Cookie: cookieHeader, 'X-File-Name': 'test.png' },
      body: VALID_PNG,
    });
    assert.equal(noCsrf.status, 403);

    // 7. Malicious upload rejected (HTML & spoofed PNG & script SVG)
    const htmlUp = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'PUT',
      headers: { Cookie: cookieHeader, 'X-CSRF-Token': csrfToken, 'X-File-Name': 'evil.html' },
      body: Buffer.from('<script>alert(1)</script>'),
    });
    assert.equal(htmlUp.status, 415);

    const fakePng = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'PUT',
      headers: { Cookie: cookieHeader, 'X-CSRF-Token': csrfToken, 'X-File-Name': 'fake.png' },
      body: Buffer.from('not-a-png'),
    });
    assert.equal(fakePng.status, 415);

    const svgXss = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'PUT',
      headers: { Cookie: cookieHeader, 'X-CSRF-Token': csrfToken, 'X-File-Name': 'bad.svg' },
      body: Buffer.from('<svg><script>alert(1)</script></svg>'),
    });
    assert.equal(svgXss.status, 415);

    // 8. Valid PNG upload succeeds & serves with nosniff + Range 416 guard
    const okUp = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'PUT',
      headers: { Cookie: cookieHeader, 'X-CSRF-Token': csrfToken, 'X-File-Name': 'valid.png' },
      body: VALID_PNG,
    });
    assert.equal(okUp.status, 201);
    const upJson = await okUp.json();
    const served = await fetch(`${baseUrl}${upJson.item.url}`);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get('x-content-type-options'), 'nosniff');

    const badRange = await fetch(`${baseUrl}${upJson.item.url}`, {
      headers: { Range: 'bytes=99999-100000' },
    });
    assert.equal(badRange.status, 416);

    // 9. Path traversal & preview allowlist blocked
    const trav1 = await fetch(`${baseUrl}/uploads/%2e%2e/data/auth.json`);
    assert.equal(trav1.status, 404);
    const badPrev = await fetch(`${baseUrl}/api/local-3d/preview/job1/../../auth.json`, {
      headers: { Cookie: cookieHeader },
    });
    assert.ok([400, 404].includes(badPrev.status));

    // 10. TOTP MFA setup + enable
    const mfaSetupRes = await fetch(`${baseUrl}/api/auth/mfa/setup`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, 'X-CSRF-Token': csrfToken },
    });
    assert.equal(mfaSetupRes.status, 200);
    const { secret } = await mfaSetupRes.json();
    const code = computeTotpAtStep(secret, Math.floor(Date.now() / 30_000));
    const mfaEnableRes = await fetch(`${baseUrl}/api/auth/mfa/enable`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ totpCode: code }),
    });
    assert.equal(mfaEnableRes.status, 200);

    // 11. Contact enquiry & privacy DSR endpoints
    const contactRes = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Client',
        email: 'client@example.com',
        message: 'Looking for residential villa planning in Bilaspur.',
        consentGiven: true,
      }),
    });
    assert.equal(contactRes.status, 201);
    const dsrRes = await fetch(`${baseUrl}/api/privacy/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestType: 'access',
        fullName: 'Test Client',
        email: 'client@example.com',
        details: 'Please provide a copy of my enquiry record.',
      }),
    });
    assert.equal(dsrRes.status, 201);

    // 12. Logout invalidates session server-side
    const oldCookie = cookieHeader;
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(logoutRes.status, 200);
    const reuseRes = await fetch(`${baseUrl}/api/cms/admin`, {
      headers: { Cookie: oldCookie },
    });
    assert.equal(reuseRes.status, 401);

    // 13. Login rate limiting works even when X-Forwarded-For is spoofed
    for (let i = 0; i < 5; i += 1) {
      const fail = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': `203.0.113.${i}`,
        },
        body: JSON.stringify({ email: 'admin@example.com', password: 'WrongPassword!' }),
      });
      assert.equal(fail.status, 401);
    }
    const locked = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '198.51.100.99',
      },
      body: JSON.stringify({ email: 'admin@example.com', password: 'WrongPassword!' }),
    });
    assert.equal(locked.status, 429);
  } finally {
    proc.kill();
    await new Promise((r) => setTimeout(r, 150));
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
