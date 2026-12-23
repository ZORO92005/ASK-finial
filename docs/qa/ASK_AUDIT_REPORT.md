# ASK Studio — Architecture & Feature Audit Report

**Audit Date:** 2026-12-24  
**Repository:** `D:\Antigravity projects\Kunal website\repication`  
**Audit Scope:** Full-stack discovery, responsive & visual QA, 3D/360°/walkthrough verification, backend/API health, SEO/accessibility, performance, and safe in-place fixes (no rebuild).

## 1. Technology Stack
- **Frontend:** React `19.0.0`, TypeScript `~5.7.2`, Vite `6.4.6` (`es2020`, `chrome80`, `edge80`, `firefox78`, `safari13.1`), Tailwind CSS `v4.0.9`, React Router `v7.2.0`
- **Motion & UI:** GSAP `3.12.7` + ScrollTrigger, Lenis `1.1.20`, `lucide-react`, dynamic Google Fonts catalog (`src/lib/fontCatalog.ts`, active preset: Montserrat)
- **3D, Panorama, Map & PDF:** Three.js `0.187.0` (`GLTFLoader`, `OrbitControls`), Marzipano `0.10.2`, Leaflet `1.9.4` (keyless OpenStreetMap tiles), `pdfjs-dist` `6.5.438` (legacy worker)
- **Backend / CMS:** Node.js HTTP server (`server/cms-server.mjs`, `127.0.0.1:4175`), JSON flat-file persistence (`server/data/`, `0.13 MB`), `local-3d-processor.mjs`, `skp-to-glb.mjs` (`openskp@1.11.0`), `blender-optimize.py`, `zip-helper.py`, `virtual-tours-service.mjs`, `walkthroughs-service.mjs`, `cleanup-service.mjs`, `security-utils.mjs`
- **Storage:** `public/` (`~13.6 MB` static assets) and `server/uploads/` (`498.62 MB` across 10 files)
- **CI/CD & Security Docs:** `.github/workflows/{ci,deploy}.yml`, `.github/dependabot.yml`, `docs/security/` (17 docs + `sbom.cdx.json`), `docs/VIRTUAL_TOUR_GUIDE.md`, `docs/WALKTHROUGH_GUIDE.md`

## 2. Route & Feature Inventory (Post-Fix)
| Route(s) | Feature | Status | Evidence |
|---|---|---|---|
| `/` | Home (Hero scroll-pin, Studio Intro, Featured Projects, Services, Philosophy, Blueprint-to-Reality, VisionPinnedScene, MaterialExplorer, Footer) | **PASS** | Zero hero overlap (`+50px`–`+199px` gaps), Light & Dark contrast verified, FloatingPill hides at footer |
| `/studio` (`/about`) | Studio overview, philosophy, process stages, embedded 3D explorer | **PASS** | Single-line Navbar at `1366`–`1920`, drawer below `1280`, `h1` unclipped at `768×1024` |
| `/projects` (`/work`), `/projects/:slug` (`/work/:slug`) | Project index with category filter & detail dossiers | **PASS** | All images load (`naturalWidth > 0`), links resolve cleanly |
| `/locations` | Interactive Leaflet directory with 8 Bilaspur markers & project panel | **PASS** | Keyless OpenStreetMap tiles, 8/8 full pills inside frame, live Light↔Dark toggle preserves `15/15` tiles & `.leaflet-container` |
| `/models` | Interactive 3D model showcase (`OrbitControls` + LOD switching) | **PASS** | WebGL canvas renders cleanly with 0 console/network errors |
| `/blueprints` | PDF blueprint viewer (`pdfjs-dist` legacy build) | **PASS** | Renders cleanly with 0 console/network errors |
| `/virtual-tour`, `/virtual-tour/:slug` | Marzipano 360° virtual tours, floor plans, hotspots | **PASS** | Demo tour loads cleanly with 0 console/network errors |
| `/walkthrough`, `/walkthrough/:slug` | Cinematic video film + chapter navigation + multi-format scenes + real-time Three.js first-person 3D | **PASS** | Film, chapters, 360°, 3D, zero-jump Auto Tour interruption & mobile layout verified |
| `/services` (`/architecture`) | Core architectural services | **PASS** | 6 cards, 6 images load cleanly |
| `/contact` | Enquiry form wired to `/api/contact` | **PASS** | Empty-form client validation verified; non-destructive testing only |
| `/privacy`, `/terms`, `/cookies`, `/data-request` | Legal & privacy request workflow | **PASS** | All load cleanly; `PrivacyPage.tsx` updated for OpenStreetMap |
| `/admin` | Protected CMS portal (auth gate, MFA, Local 3D Processor, Virtual Tours, Walkthroughs, Design/Typography) | **PARTIAL** | Login gate verified (expected `401` pre-auth); automated API tests pass; **full authenticated browser CRUD not re-run in this pass** |
| `*` (unknown routes) | Branded 404 (`NotFoundPage`) | **PASS** | Renders `Error 404 · Route Not Found` / `Space Not Mapped` with working `Return Home` |

## 3. Preserved Legacy / Unused Modules
Left intact per safe implementation rules (pending owner cleanup approval):
- `_backup_pre_ask/`
- 11 unreferenced source files (`ContactSection`, `FeaturedStorySection`, `JournalSection`, `MaterialsSection`, `ProjectsSection`, `ServicesSection`, `AboutPage`, `ArchitecturePage`, `WorksPage`, `ProjectDetailPage`, `StudioSection`) and `studioData.ts`
