# Security Architecture — ASK Architectural Studio

## 1. Layered Defense-in-Depth Model

1. **Client / Browser Layer**
   - Production CSP `<meta>` injected on build (`vite.config.ts`) + HTTP security headers on Vite dev/preview (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`).
   - Context-aware XSS protection (`escapeHtml` + DOM node construction in Leaflet tooltips; `sanitizeUrl` in `CmsCustomSections` & `BlueprintsPage`).
   - React `ErrorBoundary` preventing internal stack trace disclosure in UI.
   - Non-dark-pattern `PrivacyConsentBanner` defaulting optional categories to OFF.
2. **Edge / Hosting Layer**
   - GitHub Pages serves static assets only (no backend execution surface).
   - Dynamic `VITE_BASE_PATH` rewriting in `vite.config.ts` covers `index.html`, JS chunks, and CSS/text assets.
   - Reverse proxy / WAF / TLS 1.3 / HSTS / DNSSEC remain deployment responsibilities documented in `INFRASTRUCTURE_SECURITY.md`.
3. **API & Authentication Layer (`server/cms-server.mjs`)**
   - Bound to `127.0.0.1` by default (never `0.0.0.0` unless explicitly configured).
   - `Host` allowlist check (anti-DNS-rebinding) + `Origin` check + synchronizer/double-submit CSRF token (`X-CSRF-Token`) on state-changing routes.
   - Argon2id password hashing (Node 26 native `crypto.argon2Sync`, scrypt fallback for Node 20/22) with transparent rehash-on-login.
   - Optional RFC 6238 TOTP MFA with timing-safe verification and anti-replay step tracking.
   - Server-side revocable sessions (`sessions.json`) with idle (30 min) and absolute (8 h) timeouts + rotation on login/password change.
   - Bounded rate limiters (global, login email, login IP, upload, enquiry/DSR) ignoring spoofed `X-Forwarded-For` unless `ASK_TRUST_PROXY=1`.
4. **File & 3D Processing Layer (`server/local-3d-processor.mjs`, `server/zip-helper.py`, `server/blender-optimize.py`)**
   - Strict extension allowlist + magic-byte signature verification + active SVG rejection + GLB/glTF structure & external URI checks.
   - Optional ClamAV fail-closed malware scan hook (`ASK_ENABLE_CLAMAV=1`).
   - Streamed byte counting (anti-zip-bomb), compression ratio guard, entry count cap, symlink rejection, and `realpath` containment checks.
   - Blender invoked with `--factory-startup` and `use_scripts=False` for `.blend` files; job concurrency cap (`2`) and hard timeout (`10 min`).
5. **Monitoring & Audit Layer**
   - Append-only redacted JSONL security log (`server/data/security-audit.jsonl`, rotated at 5 MB).
   - Admin Security Center (`AdminSecurityPanel.tsx`) surfaces alerts, active sessions, MFA setup, password rotation, and stored enquiries.

## 2. Standards Alignment Target
- **OWASP ASVS 5.0:** Targeted Level 2 controls for auth, sessions, CSRF, uploads, and API validation; `PARTIAL` overall pending external backend deployment, TLS/WAF, and independent verification.
- **OWASP Top 10 / API Security Top 10:** Addressed across code controls; documented limitations remain for static-mode GitHub Pages hosting.
- **NIST CSF 2.0 / SSDF / ISO 27001/27002/27701:** Used as engineering guidance only; **no certification is claimed**.
