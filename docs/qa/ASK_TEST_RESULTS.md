# ASK Studio — Automated & Live Browser Test Results

**Date:** 2026-12-24  
**Environment:** `http://localhost:5173` (Vite `6.4.6` + proxied `http://127.0.0.1:4175` CMS server, Argon2id)

## 1. Automated CLI Checks
| Check | Command | Result |
|---|---|---|
| TypeScript strict typecheck | `npx tsc --noEmit` | **PASS** (`exit 0`) |
| Production build | `npm run build` (`tsc -b && vite build`) | **PASS** (`1797` modules, `10.74s`) |
| Security & API integration suite | `npm run test:security` | **PASS** (`9/9` Node, `4/4` Python) |
| Dependency audit | `npm audit --audit-level=low` | **PASS** (`0` vulnerabilities) |
| Asset integrity scan | All `/assets/*` references in `src/` vs `public/` | **PASS** (`0` missing) |

## 2. Live Browser Verification Matrix
### A. Routes & Desktop (`1440×900`)
- `/`, `/studio`, `/projects`, `/projects/commercial-design-industrial-area-tifra`, `/models`, `/blueprints`, `/virtual-tour`, `/virtual-tour/ask-courtyard-residence-demo`, `/walkthrough`, `/walkthrough/ask-courtyard-walkthrough-demo`, `/services`, `/contact`, `/privacy`, `/terms`, `/cookies`, `/data-request`: **PASS** (`0` broken images, `0` console errors)
- `/this-route-does-not-exist-404`: **PASS** (`Space Not Mapped` / `Error 404 · Route Not Found`, `Return Home` returns to `/`)
- `/admin`: **PASS** (Login gate renders; expected pre-auth `401` on `/api/cms/admin`)
- `/locations`: **PASS** (Light load `15/15` tiles → Live Dark toggle `15/15` tiles → Live Light toggle `15/15` tiles → Live Dark toggle `15/15` tiles, `hasLeafletClass: true`, `8/8` crisp marker pills inside frame, `0` failed requests, `0` console errors)
- `/api/projects` & `/api/cms/public`: **PASS** (HTTP `200`, `0` proxy `500` errors)

### B. Responsive Layout Checks
| Viewport | Route(s) | Result | Key Evidence |
|---|---|---|---|
| `1920×1080` | `/`, `/studio` | **PASS** | Hero gap **`+70.13px`**, single-line Navbar (`60.3px`) |
| `1440×900` | `/`, `/studio`, `/locations` | **PASS** | Hero gap **`+87.68px`**, Dark-mode hero & nav legible, pill hidden at footer, Footer has `360° Tours` & `Walkthroughs` |
| `1366×768` | `/`, `/studio`, `/projects` | **PASS** | Hero gap **`+50.21px`**, single-line Navbar (`brandNavGap: 145.3px`) |
| `1024×768` | `/studio` | **PASS** | Drawer mode (`Dark` + `Menu`), `0` clipped links |
| `768×1024` | `/studio` | **PASS** | Drawer mode, `h1` `"ASK Architectural Studio"` unclipped (`right: 676px <= 753px`) |
| `390×844` | `/`, `/walkthrough/...` | **PASS** | Hero gap **`+198.58px`**, Mobile Menu numbered `01`–`10` (`10 Contact`), `07 Walkthroughs` unclipped |
| `360×800` | `/`, `/projects` | **PASS** | Compact `ASK Studio` brand, `Light`/`Dark` & `Menu` (`right: 322.3px <= 360px`) |

### C. 3D Walkthrough Camera Control Telemetry (`FirstPerson3DViewer.tsx`)
All 7 scenarios passed earlier in this session (`1440×900` + `390×844`): Pause Tour freeze (bit-for-bit identical), mid-transition `pointerdown` freeze, active orbit horizontal drag look (`pos` unchanged), vertical drag & pitch clamp (`pos` unchanged), mouse wheel FOV zoom (`62° → 52° → 62°`, clamped `28°–82°`, `pos` unchanged), smooth `Resume Tour` cubic interpolation, and mobile `390×844` toolbar fit.

## 3. Not Tested in This Environment
- Authenticated browser CRUD inside `/admin` (API CRUD verified via automated Node tests)
- Physical iOS/Android hardware (two-finger pinch-to-zoom, touch inertia, low-RAM mobile GPUs) and WebXR headsets
- Cross-browser live engines beyond Chromium webview (Firefox, Safari, Edge)
- Lighthouse CWV (`LCP`, `INP`, `CLS`) and GPU frame-time profiling
- Live `/api/contact` submission (kept non-destructive; empty-form validation verified)
