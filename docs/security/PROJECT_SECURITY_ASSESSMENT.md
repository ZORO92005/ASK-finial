# Phase Zero — Project Security Assessment (`ASK Architectural Studio`)

**Assessment Date:** 2026-12-23  
**Project Root:** `D:\Antigravity projects\Kunal website\repication`  
**Git Baseline Checkpoint:** `backup/pre-security-hardening` → commit `7dc6c58` (`main...origin/main`)  
**Scope:** Existing full-stack codebase inspection (no secrets printed).

> **Note:** This assessment reflects observed source code, configuration, runtime checks, and dependency audit output prior to remediation. No certification or "100% secure" claim is made.

---

## 1. Current Architecture & Technology Stack

| Layer | Technology & Version | Notes |
|---|---|---|
| Frontend | React `19.0.0`, TypeScript `~5.7.2`, Vite `6.2.0`, Tailwind CSS `^4.0.9` | SPA with `BrowserRouter` (`basename: import.meta.env.BASE_URL`) |
| Routing & Motion | `react-router-dom ^7.2.0`, `gsap ^3.12.7`, `lenis ^1.1.20`, `lucide-react ^0.475.0` | `LocationsPage`, `ModelsPage`, `BlueprintsPage`, `AdminPage` lazy-loaded |
| 3D / Maps / PDF | `three ^0.187.0`, `leaflet ^1.9.4`, `pdfjs-dist ^6.5.438` | Loaded client-side; no backend transcoding required for static viewing |
| 3D Server Libs | `@gltf-transform/core ^4.5.1`, `@gltf-transform/functions ^4.5.1` | Node-side GLB optimization |
| Backend CMS | Node.js built-in `node:http` (`server/cms-server.mjs`, port `4175`, bound `127.0.0.1`) | Auto-spawned by Vite dev plugin; **not deployed on GitHub Pages** |
| Local Workers | `server/zip-helper.py` (Python stdlib `zipfile`), `server/blender-optimize.py` (`bpy`) | Python `3.15.3` installed; Blender not installed on this workstation |
| Database / Storage | Flat JSON files in `server/data/` (`auth.json`, `cms-db.json`, `media.json`), `server/uploads/`, browser `localStorage` & IndexedDB (`ask_studio_media_db`) | No SQL/NoSQL database server; split-brain between `cmsStore.tsx` and `projectStore.tsx` |
| Auth & Roles | Custom scrypt + HMAC-SHA256 stateless cookie (`ask_cms_session`), single `Administrator` role; static-mode unsalted SHA-256 fallback in `localStorage` | No MFA, no server-side session store/revocation, no password change endpoint |
| Payments / Email | **None implemented** | `ContactPage.tsx` is a client-side validation stub only |
| Third-Party Origins | Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`), CartoDB basemap tiles (`*.basemaps.cartocdn.com`), outbound Google Maps links | No analytics/tracking SDKs present |
| CI/CD & Hosting | `.github/workflows/ci.yml` (build check), `.github/workflows/deploy.yml` (GitHub Pages static deploy) | No SAST, secret scan, dependency audit, or security tests in CI |
| Runtime Versions | Node `v26.15.1`, npm `12.2.3`, Python `3.15.3` | `npm audit --audit-level=low` reports **0 vulnerabilities** at baseline |
| Security Tools Installed | `gitleaks`, `semgrep`, `trivy`, `nuclei`, `clamscan`, `osv-scanner`, `blender` | **None installed locally** on this machine (CI integration planned) |
| Legal / Privacy Docs | **None implemented** | No Privacy Policy, Terms, Cookie Policy, consent mechanism, or DSR workflow |

---

## 2. Trust Boundaries & Data Flows

1. **Public Browser ↔ Static Host (GitHub Pages)** — Serves HTML/JS/CSS/public assets over HTTPS; no server CMS API exists here.
2. **Browser ↔ Local Node CMS Server (`127.0.0.1:4175`)** — Proxied via Vite `/api` and `/uploads` in dev. Handles auth, CMS draft/publish, media upload/serve, and local 3D processing.
3. **Browser ↔ External Third Parties** — Google Fonts CSS/WOFF2, CartoDB PNG map tiles, external Google Maps links.
4. **CMS Server ↔ Local Filesystem & Subprocesses** — Reads/writes JSON DB, uploaded binaries, temp ZIP extraction (`local-tmp/`), spawns `python` (`zip-helper.py`), `blender` (`blender-optimize.py`), and `powershell.exe` (native file picker).

### Sensitive Data Inventory
- `server/data/.session-secret` — Session HMAC signing key (**CRITICAL**).
- `server/data/auth.json` — Administrator email, salt, password hash (**HIGH**).
- `server/data/cms-db.json` — Draft website state and activity logs (actor email + timestamps).
- Future enquiry & DSR submissions (`enquiries.json`, `privacy-requests.json`) — Personal Data (name, email, phone, location, message).
- Uploaded architectural files (`server/uploads/`) — Potentially confidential client drawings/models.

---

## 3. Baseline Vulnerability Inventory

| ID | Severity | Component | Summary |
|---|---|---|---|
| ASK-SEC-001 | **Critical** | Git / `server/data/` | `.session-secret`, `auth.json` (email + scrypt hash), and `cms-db.json` are tracked in git and pushed to `origin`. `.gitignore` omits `server/data/`, `server/uploads/`, `server/local-tmp/`, `server/local-output/`, `__pycache__/`. |
| ASK-SEC-002 | **High** | `src/pages/LocationsPage.tsx` | DOM XSS via unescaped interpolation into Leaflet `divIcon` HTML and `bindTooltip` HTML. |
| ASK-SEC-003 | **High** | `server/cms-server.mjs` | Unrestricted file upload (no extension/magic-byte allowlist, trusts client MIME, no quota check), inline `.svg` serving without sandbox CSP/`nosniff` (stored XSS). |
| ASK-SEC-004 | **High** | `server/cms-server.mjs` | `/uploads/` prefix check omits `+ path.sep` and lacks `realpath` symlink check; missing `decodeURIComponent`; `DELETE /api/media/:id` lacks `path.basename` / containment check. |
| ASK-SEC-005 | **High** | `server/local-3d-processor.mjs` | `selectedModelEntry` joined to `tmpDir` without containment check; absolute host paths exposed in `getJobStatus`. |
| ASK-SEC-006 | **High** | `server/cms-server.mjs` | Stateless HMAC cookies cannot be revoked on logout/compromise; no idle timeout, no MFA, no password change, no RBAC enforcement helper. |
| ASK-SEC-007 | **Medium** | `server/cms-server.mjs` | No HTTP security headers (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`). Missing `Host`/`Origin`/CSRF validation (DNS rebinding & CSRF risk). |
| ASK-SEC-008 | **Medium** | `server/cms-server.mjs` | `getClientIp()` trusts spoofable `X-Forwarded-For` (rate-limit bypass); `loginAttempts` Map never evicts expired entries. |
| ASK-SEC-009 | **Medium** | `server/zip-helper.py` | `extract_zip` trusts header `info.file_size` instead of counting streamed bytes; `extract_assets` has no byte cap, no ratio check, no symlink check, no entry count limit. |
| ASK-SEC-010 | **Medium** | `server/local-3d-processor.mjs` / `blender-optimize.py` | `optimizeGlbWithTransform` overwrites Blender's 4 decimated LODs with identical copies; Draco export incompatible with `NodeIO` and browser `GLTFLoader`. No job timeout/concurrency cap. |
| ASK-SEC-011 | **Medium** | `src/components/admin/AdminAuthGate.tsx` | Static-mode fallback uses unsalted SHA-256 and forgeable `sessionStorage` JSON; misleadingly presents as private account auth. `logout()` leaves draft/activity logs in `localStorage`. |
| ASK-SEC-012 | **Medium** | `server/cms-server.mjs` | Request/input robustness: `new URL()` outside `try/catch`, unvalidated Range header (no 416), non-atomic JSON writes, `JSON.parse`/`decodeURIComponent` returning 500, `db.draft` unvalidated, un-allowlisted preview `fileName`. |
| ASK-SEC-013 | **Medium** | `src/data/cmsStore.tsx` | Side-effect `PUT /api/cms/draft` inside React state updater causes duplicate racing writes (confirmed in `cms-db.json` 5–6 ms apart). Errors silently swallowed. |
| ASK-SEC-014 | **Medium** | `src/components/admin/AdminLocal3DProcessor.tsx` | Asset import writes legacy `secondaryImage`/`interiorImage`/`gallery` fields instead of `AskProject.galleryImages`; drops imported videos/blueprints. |
| ASK-SEC-015 | **Low** | Frontend / Privacy / Legal | Missing Privacy Policy, Terms, Cookie Policy, consent banner, and DSR workflow. `ContactPage` is non-functional. `SmartCursor` dead, `VisionPinnedScene` `bgImgRef` unattached, `BlueprintsPage` passive wheel bug. |
| ASK-SEC-016 | **Low** | `public/robots.txt`, `public/sitemap.xml`, `package.json`, CI | Relative sitemap URLs; `@types/*` in `dependencies`; no CI security scanning, secret scan, or Dependabot. |

---

## 4. Existing Functionality That Must Be Preserved

- All public routes (`/`, `/studio`, `/about`, `/projects`, `/work`, `/projects/:slug`, `/work/:slug`, `/locations`, `/models`, `/blueprints`, `/services`, `/architecture`, `/contact`) and `/admin`.
- Warm Stone light theme and Black & Purple dark theme (`ThemeProvider`).
- GSAP ScrollTrigger animations, Lenis smooth scroll, intro preloader, page curtain transitions, reduced-motion toggle.
- Leaflet interactive map with theme-aware tiles, status filtering, Google Maps directions link.
- Three.js GLB/GLTF 3D model viewer with presets, lighting modes, wireframe, grid, fullscreen, and lazy loading.
- PDF.js blueprint viewer with zoom, pan, CAD invert, pagination, search, discipline filters, and controlled download UX.
- Admin CMS dashboard, pages editor, media library, project editor, Local 3D Processor (including `ASK_STUDIO_PROJECT` v1.0 ZIP workflow), animations/design panels, and static-mode demo fallback when backend is absent.
- GitHub Pages build & dynamic `VITE_BASE_PATH` deployment compatibility.

---

## 5. Potential Breaking Changes & Mitigations

- **Removing `server/data/` from git tracking (`git rm --cached`)**: Local files stay untouched on disk. Fresh clones will show initial admin setup (intended secure behavior).
- **Stronger password rules (min 12 chars)**: Applied to **new** setup and password changes only — existing admin hashes continue to log in seamlessly and transparently upgrade hash algorithm on successful login.
- **CSRF double-submit token & Origin validation**: Frontend updated simultaneously via `secureFetch()` helper so admin operations continue working transparently.
- **CSP headers**: Explicitly allow Google Fonts, CartoDB tiles, `blob:`/`data:` for PDF.js/Three.js/image previews, and inline styles needed by Tailwind/Leaflet/GSAP dynamic transforms — verified by build and runtime testing.
- **Git history scrubbing & credential rotation**: **NOT** executed automatically (destructive/external action) — flagged as mandatory manual action for the repository owner.
