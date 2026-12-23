# ASK Studio — Interactive 360° Virtual Tour Guide

## Architecture Adaptation
ASK Studio runs on **React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + React Router v7 + GSAP + Three.js** backed by **`server/cms-server.mjs`** (not Astro). The virtual-tour module is integrated natively into this existing stack without rebuilding the site or replacing the CMS.

- **360° Engine:** `marzipano@0.10.2` (Apache-2.0, pinned exact)
- **Public Routes:**
  - `/virtual-tour` — Published virtual tours gallery (`VirtualToursPage.tsx`)
  - `/virtual-tour/:slug` — Full-viewport interactive walkthrough (`VirtualTourDetailPage.tsx`)
  - Project Detail integration — Automatically shows **Enter 360° Virtual Tour** on `/projects/:slug` when a published tour links to that `projectId`.
- **Admin Module:** `/admin` → **Virtual Tours (360°)** (`AdminVirtualTours.tsx`)

## Data Schema & Storage
Metadata is stored in `server/data/virtual-tours.json` (atomic writes via `writeJsonAtomic` and `withWriteLock`). **No binary image data is stored in JSON.**

Entities embedded per tour record:
- `VirtualTour`: `id`, `projectId`, `slug`, `title`, `subtitle`, `description`, `location`, `category`, `coverImage`, `thumbnail`, `status` (`draft` | `published`), `featured`, `isDemo`, `startSceneId`, `seoTitle`, `seoDescription`, `createdAt`, `updatedAt`, `publishedAt`
- `floors[]` (`TourFloor`): `id`, `name`, `order`, `floorPlan` (`url`, `width`, `height`, `markers[]`)
- `scenes[]` (`TourScene`): `id`, `floorId`, `title`, `order`, `projection` (`equirectangular` | `cubemap`), `panorama` (`url`, `thumbUrl`, `originalUrl` [private], `width`, `height`, `size`, `processingStatus`, `validationNote`), `thumbnail`, `initialView` (`yaw`, `pitch`, `fov`), `transition` (`fade` | `zoom`), `hotspots[]`
- `hotspots[]` (`TourHotspot`): `id`, `type` (`navigation` | `info`), `yaw`, `pitch`, `label`, `icon`, `targetSceneId`, `infoTitle`, `infoBody`, `infoImage`
- `processingJobs[]` (`TourProcessingJob`): Upload/validation records (stripped from public API responses)

Media paths:
- **Public/authorized optimized assets:** `server/uploads/tours/<tourId>/` (published tours served with `Cache-Control: public, max-age=604800, immutable`; draft tours require valid `STAFF_ROLES` session cookie, otherwise `404`).
- **Private originals:** `server/uploads/tours-originals/<tourId>/` (**never publicly served** — `/uploads/tours-originals/*` always returns `404`).

### Seeded Demonstration Tour
On first boot when `server/data/virtual-tours.json` does not exist, the server seeds one clearly labelled demo tour (`ask-courtyard-residence-demo`, marked `isDemo: true`) reusing ASK Studio's existing 5 × `1536×768` (2:1) equirectangular panoramas in `public/assets/panoramas/` and 2 SVG floor plans in `public/assets/floorplans/`. No unverified room dimensions or material specifications are claimed.

## Environment Variables
| Variable | Default | Purpose |
|---|---|---|
| `ASK_MAX_TOUR_UPLOAD_MB` | `50` | Maximum upload size per panorama / floor-plan / thumbnail upload. |
| `ASK_ENABLE_CLAMAV` | `0` | Set to `1` to enforce fail-closed ClamAV malware scanning on uploaded tour media. |
| `ASK_DATA_DIR` | `server/data` | Location of `virtual-tours.json`. |
| `ASK_UPLOAD_DIR` | `server/uploads` | Root directory containing `tours/` and `tours-originals/`. |

## Admin User Guide
1. Sign in at `/admin` and open **Virtual Tours (360°)**.
2. Click **New Tour** (or select the seeded demo tour to inspect/copy).
3. **1. Details & SEO:** Fill title, slug, linked project (`ASK-XX`), location, category, description, cover/thumbnail, and SEO tags.
4. **2. Floors & Rooms:** Add floors (`Ground Floor`, `First Floor`, etc.) and rooms. Click **Upload 2:1 Panorama** — the browser validates the `2:1` aspect ratio, optimizes oversized images to max `4096×2048` WebP/JPEG, generates a `480px` thumbnail, and uploads to the server (which re-verifies magic bytes and dimensions).
5. **3. Visual Hotspot Editor:** Select a room, click directly anywhere inside the 360° panorama to capture `(yaw, pitch)`, choose **Navigation Arrow** (select destination room) or **Information Point** (title, text, optional image), and save. Click any existing pin to edit or remove it.
6. **4. Floor-Plan Editor:** Pick a floor, upload a PNG/JPG/WebP/SVG floor plan, add room markers, and drag markers into place.
7. Click **Save Changes**, open **Preview** (`/virtual-tour/<slug>?preview=1`), and click **Publish Tour** when every room has a valid panorama.

## Deployment & Migration Notes
- Deploying to a server running `node server/cms-server.mjs`: ensure persistent writable storage for `server/data/` and `server/uploads/tours*` (excluded from Git). Run behind HTTPS with a reverse proxy serving `dist/` and proxying `/api/*` and `/uploads/*` to Node.
- Static-only hosting (e.g. GitHub Pages without Node backend) cannot run `/api/virtual-tours` uploads or draft access checks; use a Node/VPS/container host for full CMS + virtual tour authoring.
- Existing `cms-db.json`, `auth.json`, `media.json`, and `projects-db.json` schemas are completely untouched.

## Security & Verification
Run `npm run test:security` to verify:
- Unauthenticated `401` and missing-CSRF `403` enforcement
- Public filtering (draft tours & draft media return `404`; `tours-originals/` always returns `404`)
- Incomplete tour publish blocked (`400`)
- Non-2:1 equirectangular uploads rejected (`400`)
- Valid 2:1 upload, publish, duplicate, shared-media delete safety, and audit logging.
