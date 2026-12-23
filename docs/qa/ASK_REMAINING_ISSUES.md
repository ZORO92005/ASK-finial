# ASK Studio — Remaining Issues, Limitations & Next Steps

**Date:** 2026-12-24

## 1. External / Approval-Blocked Items
1. **`ASK-SEC-001` (P0 — Secret Rotation & Git History Scrub):** Verified in Git history: commit `7dc6c58` (`2026-12-20 upadate 2`) committed `server/data/.session-secret`, `server/data/auth.json`, and `server/data/cms-db.json` (remote: `https://github.com/ZORO92005/ASK-studio.git`). They are already untracked from HEAD (`git ls-files -- server/data/` is empty), **but rotating live secrets/admin password and scrubbing commit `7dc6c58` (`git filter-repo` + force-push) require explicit owner approval.**
2. **Official Production Domain (`ASK-SEC-016`):** Update relative URLs in `public/sitemap.xml`, `public/robots.txt`, and `og:image` / `twitter:image` in `index.html` to your canonical `https://` origin before submitting to search engines.
3. **Studio Placeholder Copy (`BUG-013`):** Replace `"Draft editorial note:"`, `"Short narrative..."`, `"[Editable placeholder — Founder name...]"`, `"(Official office address to be confirmed)"`, and placeholder email/phone values on `/`, `/studio`, and `/contact` with verified real studio details.
4. **Demo Showcase Assets:** `/virtual-tour/ask-courtyard-residence-demo` and `/walkthrough/ask-courtyard-walkthrough-demo` reuse existing ASK representative assets and are explicitly badged `Demo Showcase`. Replace or unpublish them once final commission tours/walkthroughs are uploaded via `/admin`.

## 2. Minor Visual / Performance Items
1. **Heavy Uploaded Model (`house.skp`):** `server/uploads/models/ASK-01/v1798042262832/mobile.glb` is `96.84 MB` (**`87.99 MB` / `91%` uncompressed PNG textures**, `8.23 MB` geometry). Left untouched to preserve your model; switching `server/blender-optimize.py:175` to per-LOD WebP/JPEG compression + resizing textures for `low`/`mobile` will shrink future mobile exports dramatically (requires approval + Blender re-export test).
2. **Legacy Unreferenced Files:** `_backup_pre_ask/` and 11 unreferenced source files (`ContactSection`, `FeaturedStorySection`, `JournalSection`, `MaterialsSection`, `ProjectsSection`, `ServicesSection`, `AboutPage`, `ArchitecturePage`, `WorksPage`, `ProjectDetailPage`, `StudioSection` + `studioData.ts`) were left intact pending owner confirmation to remove.
3. **Git Ownership Warning:** Windows reports `dubious ownership` on the repository directory due to SID mismatch. Run `git config --global --add safe.directory 'D:/Antigravity projects/Kunal website/repication'` if you wish to use `git` commands from the current user account.

## 3. Environment Limitations (Not Tested Here)
- **Not installed locally:** `playwright`, `lighthouse`, `eslint`, `ffmpeg`, `ffprobe`, `gitleaks`, `semgrep`, `trivy`, `clamscan`.
- **Untested environments:** Authenticated browser CRUD inside `/admin`, real `/api/contact` email/persistence submission, physical iOS/Android multi-touch pinch hardware, WebXR headsets, Firefox/Safari/Edge live engines, and Lighthouse Core Web Vitals (`LCP`/`INP`/`CLS`).
- **Deployment requirement:** Full functionality (CMS uploads, draft privacy, contact/privacy endpoints, 3D processing) requires hosting the Node server (`server/cms-server.mjs`) alongside the built `dist/` frontend.
