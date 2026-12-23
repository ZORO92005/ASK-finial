# ASK Studio — Security Audit Summary

**Date:** 2026-12-24  
**Reference:** [VULNERABILITY_REGISTER.md](../security/VULNERABILITY_REGISTER.md)

## 1. Automated Security Verification
- **`npm run test:security`:** **PASS**
  - Node tests: **`9 / 9` passed** (`security.test.mjs`, `virtual_tours.test.mjs`, `walkthroughs.test.mjs`)
  - Python tests: **`4 / 4` passed** (`test_zip_helper.py`)
- **`npm audit --audit-level=low` (all dependencies incl. dev):** **PASS** — `found 0 vulnerabilities`
- **Static code safety scan (`src/`):**
  - `eval(` / `new Function`: `0`
  - `dangerouslySetInnerHTML`: `0`
  - `console.log(`: `0`
  - `<img ...>` missing `alt`: `0`
  - `target="_blank"` missing `rel="noopener noreferrer"`: `0` (verified manually on `AdminVirtualTours.tsx:658` and `LocationsPage.tsx:378`)
  - `innerHTML = ''`: used only to clear Three.js/Marzipano mount containers on init/unmount

## 2. CSP & Third-Party Changes in This Audit
- Updated `PROD_CSP` in `vite.config.ts` (`img-src` and `connect-src`) from `https://*.basemaps.cartocdn.com` to `https://tile.openstreetmap.org https://*.tile.openstreetmap.org`.
- Added `<script type="application/ld+json">` (`ArchitecturalService`) in `index.html`; verified non-executable data block parses cleanly with zero CSP violations.
- Added `rel="noopener noreferrer"` on the OpenStreetMap copyright link in `LocationsPage.tsx`.
- Updated `PrivacyPage.tsx` third-party disclosure from CartoDB to OpenStreetMap.

## 3. Open / External Security Items
- **ASK-SEC-001 (P0 — PENDING manual action):** Previously committed `server/data/.session-secret`, `auth.json`, and `cms-db.json` were untracked and `.gitignore`d in an earlier hardening pass, **but secret/password rotation and Git history scrubbing on `origin` still require explicit user approval.**
- **ASK-SEC-016 (PARTIAL):** `sitemap.xml` and `robots.txt` still contain relative paths pending the official `https://` production domain.
- **Missing local security scanners:** `gitleaks`, `semgrep`, `trivy`, and `clamscan` are not installed on this machine (CI workflows cover automated checks when pushed to GitHub).
- **Important disclaimer:** This audit reduces identified risks but does **not** certify the application as "100% secure" or formally ISO/PCI/SOC 2 compliant.
