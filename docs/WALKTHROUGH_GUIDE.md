# ASK Studio — Cinematic 3D Walkthrough System Guide

## Phase 1 Reference & Repository Audit Summary
- **Reference (`https://www.archidyll.in/rani-kothi-3d-walkthrough`):** Uses a pre-rendered `<canvas>` orbital frame sequence (`Day`/`Evening`/`Night` lighting stops), a vertical floor-stack sidebar with 2D plan hotspot drill-downs, and a scroll-driven HTML5 `<video>` with 14 chapters (`Choose your view`), scrub bar, and `Skip` button — **no live WebGL 3D model**.
- **Secondary Reference (`https://www.archidyll.in/360mycasa`):** Embeds a separate external 360° cubemap panoramic tour inside an `<iframe>` with directional arrow hotspots, fullscreen, and project switcher (already reproduced natively inside ASK Studio via Marzipano at `/virtual-tour/:slug`).
- **ASK Studio Stack:** React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + React Router v7 + GSAP + Three.js + Marzipano + Node `server/cms-server.mjs` (not Astro). All features integrate natively without rebuilding or replacing the CMS.
- **Improvements over Reference:** Adds real MP4/WebM chaptered film controls (volume, speed, captions, mobile source switching, fullscreen), unified multi-format Scene Explorer (`video` / `panorama` / `image` / `model3d`), genuine Three.js first-person 3D walking mode (WASD/arrows + touch D-pad + raycast wall guard + lighting moods + graphics quality), and full no-code Admin Portal management.

## Routes & Components
- **Public Gallery:** `/walkthrough` (`src/pages/WalkthroughsPage.tsx`)
- **Public Showcase:** `/walkthrough/:slug` (`src/pages/WalkthroughDetailPage.tsx` → `WalkthroughViewer.tsx`)
- **Optional First-Person 3D:** `src/components/walkthrough/FirstPerson3DViewer.tsx`
- **360° Panorama Mode:** Reuses `src/components/virtual-tour/VirtualTourViewer.tsx` embedded
- **Project Detail Link:** `AskProjectDetailPage.tsx` shows **Watch Walkthrough Film** when a published walkthrough links to `project.id`.
- **Admin Module:** `/admin` → **Walkthroughs (Film + 3D)** (`src/components/admin/AdminWalkthroughs.tsx`)

## Data Architecture & Storage
Metadata stored atomically in `server/data/walkthroughs.json` (zero binary data inside JSON):
- `WalkthroughProject` → `mainVideo` (`desktopUrl`, `mobileUrl`, `posterUrl`, `captionsUrl`, settings), `chapters[]`, `floors[]` (`floorPlan` + `markers[]`), `scenes[]` (`video` | `panorama` | `image` | `model3d` + `hotspots[]`), `models[]`, `processingJobs[]`, `revisions[]`.
- **Public/Authorized Assets:** `server/uploads/walkthroughs/<id>/` (draft walkthrough media returns `404` publicly unless signed in as `STAFF_ROLES`).
- **Private Originals:** `server/uploads/walkthroughs-originals/<id>/` (always returns `404` publicly).
- **Seeded Demo:** `ask-courtyard-walkthrough-demo` (`isDemo: true`) reuses ASK Studio's existing MP4 clips (`hero-d5-medium.mp4`, `hero-d5-low.mp4`, `chapter-courtyard.mp4`, `chapter-twilight.mp4`), 2:1 WebP panoramas, SVG floor plans, and `indore-courtyard-pavilion.glb`. No unverified area/floor/dimension claims are included.

## Environment Variables
| Variable | Default | Purpose |
|---|---|---|
| `ASK_MAX_WT_UPLOAD_MB` | `250` | Max upload size per walkthrough video / model / image asset. |
| `ASK_APPROVED_VIDEO_HOSTS` | *(empty = any HTTPS)* | Optional comma-separated allowlist for external video URLs. |
| `ASK_ENABLE_CLAMAV` | `0` | Set to `1` for fail-closed ClamAV malware scanning on uploads. |

## Media Processing Notes (Honest Scope)
- **`ffmpeg` / `ffprobe` are not installed locally on this workstation**, so automatic server-side video transcoding / HLS adaptive streaming is not enabled. Upload separate desktop and mobile MP4/WebM variants directly in `/admin` → **Walkthroughs** → **2. Video & Chapters** (and keep original `.mp4` / `.glb` files protected under `walkthroughs-originals/`).
- Proprietary `.drs`, `.d5a`, `.d5mesh`, `.skp`, `.rvt`, and `.max` files are refused on `/api/walkthroughs/:id/media` (`415`); convert `.skp` through **Local 3D Processor** first to get web-ready `.glb` LODs.

## Security & Verification
Run `npm run test:security` to execute `tests/security/walkthroughs.test.mjs`, `virtual_tours.test.mjs`, `security.test.mjs`, and `test_zip_helper.py` (verifies auth `401`, CSRF `403`, draft/private media `404`, D5 rejection `415`, unsafe `.vtt` rejection `400`, GLB validation, publish completeness gate, duplicate media isolation, and delete cleanup).

## Deployment Notes
Host the Node backend (`server/cms-server.mjs`) behind HTTPS with persistent volumes for `server/data/` and `server/uploads/walkthroughs*`, serving `dist/` and proxying `/api/*` and `/uploads/*` to Node.
