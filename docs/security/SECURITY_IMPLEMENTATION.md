# Security Implementation Summary

## Files Added
- `server/security-utils.mjs` — Zero-dependency security primitives (Argon2id/scrypt hashing, password policy, RFC 6238 TOTP MFA, atomic JSON writes, headers, Host/Origin/cookie/Range/path/GLB/glTF/SVG/upload validators, bounded rate limiters, redacted JSONL audit logger, schema validators).
- `src/lib/security.ts` — Frontend XSS escaping (`escapeHtml`), `sanitizeUrl`, `isDarkHexColor`, CSRF-aware `secureFetch`, `safeParseJson`.
- `src/lib/consent.ts` — Versioned privacy consent storage + event bus + optional server receipt POST.
- `src/components/ErrorBoundary.tsx` — Production-safe error recovery without stack traces.
- `src/components/PrivacyConsentBanner.tsx` — Non-dark-pattern consent banner (optional storage OFF by default).
- `src/components/admin/AdminSecurityPanel.tsx` — Admin Security Center (alerts, posture, TOTP MFA setup/disable, password change, session revocation, audit log, contact enquiries).
- `src/pages/PrivacyPage.tsx`, `TermsPage.tsx`, `CookiesPage.tsx`, `DataRequestPage.tsx`.
- `scripts/generate-sbom.mjs` & `docs/security/sbom.cdx.json` — CycloneDX 1.5 SBOM generator.
- `tests/security/security.test.mjs` & `tests/security/test_zip_helper.py` — Automated security unit & integration test suites.
- `.github/dependabot.yml` — Automated weekly npm & Actions dependency update PRs.

## Files Hardened / Modified
- `.gitignore` — Excluded `server/data/`, `server/uploads/`, `server/local-tmp/`, `server/local-output/`, `__pycache__/`, `*.pyc`, `*.session-secret`.
- `server/cms-server.mjs` — Full hardening (headers, Host/Origin/CSRF, Argon2id/scrypt, revocable sessions, TOTP MFA, RBAC helpers, atomic locked writes, strict upload validation, optional ClamAV hook, safe Range serving, `/api/contact`, `/api/privacy/*`, `/api/projects`, `/api/security/*`).
- `server/local-3d-processor.mjs` — Fixed LOD overwrite bug, Draco compatibility, path containment, host-path redaction, concurrency/timeout limits, deep GLB validation, dynamic Python discovery.
- `server/zip-helper.py` — Streamed byte caps (anti-zip-bomb), compression ratio guard, entry count cap, symlink blocking, GLB magic validation, safe asset extension allowlist.
- `server/blender-optimize.py` — `use_scripts=False` for untrusted `.blend`, configurable Draco (default off), shared-mesh dedup guard, safe texture resizing.
- `vite.config.ts` & `index.html` — Build-only CSP `<meta>` (preserves Vite dev HMR), security headers on dev/preview, `index.html` base-path rewriting.
- `src/data/cmsStore.tsx` & `src/data/projectStore.tsx` — Debounced draft sync outside state updater, CSRF via `secureFetch`, unified `/api/projects` sync, explicit error handling, `idb://` blob cleanup, dark-mode inline var fix.
- `src/components/admin/AdminAuthGate.tsx`, `AdminLocal3DProcessor.tsx`, `AdminMediaManager.tsx`, `AdminPagesEditor.tsx`, `src/pages/AdminPage.tsx`.
- `src/pages/LocationsPage.tsx`, `BlueprintsPage.tsx`, `ModelsPage.tsx`, `AskProjectDetailPage.tsx`, `ContactPage.tsx`, `StudioPage.tsx`.
- `src/components/CmsCustomSections.tsx`, `VisionPinnedScene.tsx`, `ImageMaskReveal.tsx`, `SmartCursor.tsx`, `Model3DExplorer.tsx`, `Navbar.tsx`, `PageTransition.tsx`, `LogoIntro.tsx`, `Footer.tsx`, `src/App.tsx`, `src/hooks/useDocumentMeta.ts`, `src/index.css`.
- `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `package.json`.
