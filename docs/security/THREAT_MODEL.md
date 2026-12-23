# Threat Model (STRIDE) — ASK Architectural Studio

| Threat ID | Category | Asset / Flow | Attack Scenario | Existing Mitigation | Residual Risk / Status |
|---|---|---|---|---|---|
| TM-01 | Information Disclosure | Git repo → `server/data/` | Attacker reads `.session-secret` & `auth.json` from public repo, forges session cookies, cracks password hash offline | Untracked via `git rm --cached`; `.gitignore` updated | **PENDING** user rotation + history purge |
| TM-02 | Tampering / Spoofing | Leaflet markers (`/locations`) | Malicious project title/district injects `<img onerror=...>` into `divIcon` or tooltip HTML | `escapeHtml()` + DOM `textContent` construction | **PASS** (verified in code/tests) |
| TM-03 | Tampering / Elevation | Media Upload (`/api/media/upload`) | Attacker uploads `.html` or script-bearing `.svg` or spoofed `.png` to execute stored XSS | Allowlist + magic bytes + SVG sanitizer + sandboxed CSP + `nosniff` | **PASS** (ClamAV `PENDING`) |
| TM-04 | Tampering | `/uploads/*` & `selectedModelEntry` | Path traversal (`../`, `%2e%2e/`, sibling prefix `/uploads-evil`, symlink escape) reads `auth.json` or host files | `resolveSafeChildPath()` with `+ path.sep` and `realpathSync` | **PASS** |
| TM-05 | Spoofing | Admin Auth (`/api/auth/login`) | Credential stuffing or brute force bypassing rate limit via fake `X-Forwarded-For` | Dual bounded limiters; `X-Forwarded-For` ignored unless `ASK_TRUST_PROXY=1`; optional TOTP MFA | **PASS** |
| TM-06 | Elevation / Repudiation | Admin Session Cookies | Reusing logged-out cookie, session fixation, CSRF POST from attacker page | Server-side revocable session store, rotation on login/password change, `HttpOnly`, `Origin` + `X-CSRF-Token` | **PASS** |
| TM-07 | Denial of Service | ZIP & 3D Processing | Zip bomb (spoofed headers), huge entry count, concurrent Blender jobs exhaust disk/CPU | Streamed byte counters, 200:1 ratio guard, entry cap, 2-job concurrency limit, 10-min timeout | **PASS** |
| TM-08 | Tampering / RCE | Untrusted `.blend` / `.gltf` | Embedded Python script in `.blend` or traversal URI in `.gltf` | Blender `--factory-startup` + `use_scripts=False`; glTF external URI allowlist | **PARTIAL** (OS sandbox/container `PENDING`) |
| TM-09 | Information Disclosure | Static-mode `/admin` (GitHub Pages) | Attacker bypasses client-side `sessionStorage` demo gate | Clear warning banner; no real backend data exists on static host | **NOT APPLICABLE** to real secrets (demo only) |
| TM-10 | Spoofing / DNS Rebinding | Local CMS `127.0.0.1:4175` | Malicious webpage rebinds DNS to `127.0.0.1` and hits local CMS API | Strict `Host` header allowlist + `Origin` check + CSRF token | **PASS** |
| TM-11 | Denial of Service | Public `/api/contact` & `/api/privacy/request` | Spam flooding | 5 req / 15 min per IP rate limit + body size & field length caps | **PARTIAL** (no CAPTCHA/WAF on public host) |
| TM-12 | Supply Chain | npm / GitHub Actions | Compromised dependency or leaked secret in PR | `npm audit`, CycloneDX SBOM, Dependabot, Gitleaks & Semgrep in CI | **PARTIAL** (CI runs on GitHub push) |
