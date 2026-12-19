# TECHNICAL_PLAN.md — MARK3 Architecture Studio

Target Directory: `D:\Antigravity projects\Kunal website\repication`

---

## 1. Technology Stack
- **Framework**: React 19 + TypeScript + Vite
- **Routing**: `react-router-dom` (Home `/`, Project Detail `/work/:slug`, Projects Index `/work`, Studio `/studio`, Contact `/contact`)
- **Animation Engine**: `gsap` + `gsap/ScrollTrigger` (registered once in `src/lib/gsap.ts`)
- **Text Splitting**: Custom lightweight zero-dependency `SplitText` utility (`src/utils/splitText.tsx`) splitting lines/words/chars into `overflow-hidden` mask spans without layout thrashing or paid plugin dependencies.
- **Smooth Scrolling**: `lenis` synchronized with `ScrollTrigger.update` via `gsap.ticker` (`lagSmoothing(0)`).
- **Styling**: Tailwind CSS v4 (or v3) + custom CSS variables for the MARK3 Design System (`--bg-stone: #F5F3EE`, `--ink-obsidian: #0E0E0D`, `--accent-bronze: #A68966`).
- **Fonts**: Google Fonts (`Instrument Serif` for editorial display, `Plus Jakarta Sans` for body/UI, `Space Mono` for architectural indices & coordinates).

---

## 2. Reusable Animation Architecture (`src/components/motion/` & `src/lib/gsap.ts`)
1. `src/lib/gsap.ts` — Registers `ScrollTrigger`, defines reusable presets (`EASE_EDITORIAL`, `EASE_EXPO`, `DURATION_REVEAL`), and provides `prefersReducedMotion()` helper.
2. `RevealLine.tsx` — Overflow-masked line/word reveal triggered on scroll or timeline.
3. `ImageMaskReveal.tsx` — `clip-path` + inner `scale` reveal synchronized with `ScrollTrigger`.
4. `ParallaxLayer.tsx` — Controlled `y` / `x` scroll-scrubbed layer (automatically toned down on `< 768px` mobile).
5. `CornerTicks.tsx` — Architectural `+` crosshair corner markers.
6. `useLenis.ts` — Lenis smooth scroll lifecycle + `ScrollTrigger` sync + `scrollTo` helper for nav & "Back to top".

---

## 3. Lifecycle & Performance Safeguards
- Every GSAP setup uses `gsap.context(() => { ... }, containerRef)` inside `useEffect` with `ctx.revert()` on unmount (React Strict Mode safe).
- `ScrollTrigger.refresh()` called after hero media / fonts settle, and debounced on resize.
- `gsap.matchMedia()` separates desktop (`(min-width: 768px)`) pinned/complex parallax from mobile (`(max-width: 767px)`) lighter choreography.
- `prefers-reduced-motion: reduce` disables scrub/pinning and falls back to clean instant/fade visibility.
- Images: WebP assets copied into `public/assets/`, below-the-fold images `loading="lazy"`, explicit `width`/`height` or `aspect-ratio` to prevent CLS.
- Video: `hero-d5-medium.mp4` (3.25 MB) on desktop, `hero-d5-low.mp4` (1.53 MB) on mobile, `poster` image preloaded, `playsInline muted loop`.

---

## 4. Staged Build Plan
1. **Stage 2 (Prototype)**: Scaffold Vite + React + TS + GSAP + Lenis in `repication/`, copy initial prototype assets, and build a focused prototype route/view validating: Logo Intro → Hero Entrance → Hero Scroll Expansion → Synchronized Typography → Pinned Vision Scene → Reverse Scroll. Verify in browser and write `PROTOTYPE_REPORT.md`.
2. **Stage 3 (Full Website)**: Copy all curated assets, build all 11 sections, reusable `ProjectDetailPage` (`/work/:slug`), fullscreen mobile menu, dynamic floating pill, interactive Method selector, Materials gallery, Journal, and validated Contact form.
3. **Stage 4 (Testing & Refinement)**: Test desktop (`1440×900`), tablet (`862×722`), mobile (`390×844`), forward/reverse scroll, console errors, reduced motion, and production build; deliver `FINAL_TEST_REPORT.md`, `PERFORMANCE_REPORT.md`, and `RESOURCE_USAGE.md`.
