# ASK Studio — Performance Report

**Date:** 2026-12-24  
**Build Tool:** Vite `6.4.6` (`tsc -b && vite build`, `1797` modules, `10.74s`)

## 1. Bundle Optimization Results (Before vs After `manualChunks`)
| Chunk | Baseline Size | After Optimization | Gzipped (After) | Change |
|---|---:|---:|---:|---|
| `index-*.js` (initial entry) | `571.81 kB` (`176.85 kB` gzip) | **`423.93 kB`** | **`124.25 kB`** | **-29.7% gzip** |
| `GLTFLoader-*.js` (3D loader) | `627.69 kB` (`158.81 kB` gzip) | **`47.01 kB`** | **`14.00 kB`** | **-91.2% gzip** (Three.js isolated) |
| `react-vendor-*.js` (cached) | *(inside `index`)* | `52.71 kB` | `18.55 kB` | Long-term cacheable |
| `gsap-vendor-*.js` (cached) | *(inside `index`)* | `97.00 kB` | `35.08 kB` | Long-term cacheable |
| `three-vendor-*.js` (lazy 3D) | *(inside `GLTFLoader`)* | `581.55 kB` | `145.69 kB` | Loaded only on 3D pages |
| `BlueprintsPage-*.js` (lazy PDF) | `572.89 kB` | `572.96 kB` | `174.53 kB` | Lazy route (unchanged) |
| `pdf.worker.min-*.mjs` (worker) | `1,327.59 kB` | `1,327.59 kB` | — | Dedicated Web Worker |
| `NotFoundPage-*.js` (new lazy 404) | — | `2.39 kB` | `1.15 kB` | Negligible |
| `index-*.css` | `73.56 kB` | `75.27 kB` | `13.39 kB` | +0.36 kB gzip (dark map + skip link) |

## 2. Static Media & Uploaded 3D Model Sizes
- **Static `public/` assets:** `~13.6 MB` total. Largest files:
  - `public/assets/video/hero-d5-medium.mp4` (`3,250 KB`)
  - `public/assets/video/chapter-twilight.mp4` (`1,677 KB`)
  - `public/assets/video/hero-d5-low.mp4` (`1,530 KB`)
  - `public/assets/video/chapter-courtyard.mp4` (`873 KB`)
  - `public/assets/video/chapter-interior.mp4` (`529 KB`)
- **Uploaded 3D models (`server/uploads/`, `498.62 MB`):**
  - `ASK-01/v1798042262832` (`house.skp`, `448.72 MB`): `high.glb` `131.43 MB`, `medium.glb` `117.07 MB`, `low.glb` `103.38 MB`, `mobile.glb` `96.84 MB`
    - **Measured `mobile.glb` breakdown (`96.84 MB`):** `8.23 MB` geometry (`357` meshes, `400,006` unique vertices) vs **`87.99 MB` (`91%`) uncompressed `image/png` textures** (`32` images; largest: `Image_22` `15.36 MB`, `Image_6` `12.48 MB`, `Image_21` `10.68 MB`, `Image_31` `7.01 MB`, `Image_16` `6.02 MB`, `Image_25` `5.18 MB`). Root cause: `server/blender-optimize.py:175` exports with `export_image_format="AUTO"`, keeping PNGs lossless across all LODs.
  - `ASK-01/v1797968770734` (`skp1.skp`, `49.91 MB`): `high.glb` `19.60 MB`, `medium.glb` `12.19 MB`, `low.glb` `9.63 MB`, `mobile.glb` `8.49 MB`

## 3. Existing Adaptive Quality & Resource Controls
- Separate desktop (`hero-d5-medium.mp4`) and mobile (`hero-d5-low.mp4`) video selection via `matchMedia`.
- Lazy-loaded routes via `React.lazy()` and lazy panorama loading in Marzipano.
- Adaptive quality (`Low`/`Medium`/`High` DPR scaling) and full geometry/material/texture disposal in `FirstPerson3DViewer.tsx` and `ModelsPage.tsx`.
- Live theme switch on `/locations` now requires **zero** network re-fetches (pure CSS `.ask-map-dark .leaflet-tile` filter).

## 4. Measurement Limitations & Recommendations
- **Lighthouse CLI & Playwright** are not installed locally, so CWV scores (`LCP`, `INP`, `CLS`) and hardware FPS profiling on RTX 3050 / integrated GPUs / mid-range mobile were **not** captured in this pass.
- **High-impact future optimization:** `house.skp` `mobile.glb` is `96.84 MB`, which is too heavy for low-memory mobile devices. Consider texture resizing / aggressive decimation / meshopt compression inside Blender (kept untouched here to preserve user model quality).
- `ffmpeg`/`ffprobe` are not installed locally; HLS/DASH adaptive streaming and automated video transcoding remain manual/external.
