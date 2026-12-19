# FINAL_TEST_REPORT.md — MARK3 Architecture Studio

Verified on `http://localhost:5173/` across Desktop (`1440×900`) and Mobile (`390×844`), plus production build (`npm run build`).

---

## 1. Test Summary

| Area | Desktop (`1440×900`) | Mobile (`390×844`) | Status |
|---|---|---|---|
| **LogoIntro Preloader** | Bracket SVG draw, bronze core, staggered `MARK3` letters, `00%→100%`, curtain wipe | Preserved cleanly | Pass |
| **Hero Pin & Expansion** | Centered D5 video expands full-bleed while navbar/H1 invert | Responsive inset-to-full-bleed | Pass |
| **Studio (`01`)** | `SplitLines` reveal + counter-moving `STUDIO PRACTICE` watermark | Single-column stack | Pass |
| **Selected Works (`02`)** | Asymmetrical layouts + dynamic `FloatingPill` updates | Stacked layout | Pass |
| **Featured Monograph** | *Cantilever Pool Villa* specs + 3 plates loaded | Stacked layout | Pass |
| **Vision (`03`) Pinned** | Pins & expands full-bleed; 3 headings glide right-to-left | Pinned horizontal slide | Pass |
| **Method & Services (`04`)** | Interactive 6-stage selector swaps SVG floorplans & D5 renders | Stacked selector + media | Pass |
| **Materials (`05`) & Journal (`06`)** | 6 material plates + 3 journal essays loaded | Responsive grid | Pass |
| **Contact (`07`)** | Inline validation (`"Please enter your name."`) + `"Enquiry Prepared"` mailto state | Full-width form | Pass |
| **Project Detail (`/work/:slug`)** | 4-column metadata strip, hero, `01/02/03` chapters, Next Monograph, Back pill | Responsive stack | Pass |
| **Archive (`/work`)** | Category filters (`All` = 6, `Luxury Villa` = 1, `Spatial Pavilion` = 1) | Responsive grid | Pass |
| **Mobile Menu** | Inline desktop nav | Fullscreen `Site Navigation` dialog open/close | Pass |
| **Horizontal Overflow** | 0px overflow | 0px overflow (`375px` within `390px` viewport) | Pass |
| **Console & Network** | 0 console errors · 0 HTTP 4xx/5xx across 50 requests | 0 console errors · 0 HTTP 4xx/5xx | Pass |

## 2. Production Build Verification
- Command: `tsc -b && vite build`
- Result: Passed with 0 TypeScript or bundler errors (`70 modules transformed`, built in `3.22s`).
