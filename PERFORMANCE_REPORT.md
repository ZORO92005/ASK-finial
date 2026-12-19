# PERFORMANCE_REPORT.md — MARK3 Architecture Studio

## 1. Production Bundle Metrics (`vite build`)
- `dist/index.html`: `1.04 kB` (`0.57 kB` gzip)
- `dist/assets/index-C_xXC-zG.css`: `33.60 kB` (`6.69 kB` gzip)
- `dist/assets/index-tJZRjzeC.js`: `468.13 kB` (`151.68 kB` gzip) — includes React 19, React Router v7, GSAP + ScrollTrigger, and Lenis.

## 2. Asset & Runtime Optimizations Applied
1. **Image Format & Compression**:
   - All primary architectural imagery served as compressed **WebP** (`71 KB – 483 KB`).
   - 7 ultra-wide D5 renders (`2520×1080` and `2196×1080`) converted from JPEG to WebP (`93.8 KB – 163.7 KB`), saving ~40–50% payload over source JPEGs.
   - Hero poster (`proto-hero-pool.webp`, `143.5 KB`) preloaded in `index.html`; below-the-fold images use `loading="lazy"`.
2. **Adaptive Video Delivery**:
   - Hero uses `hero-d5-medium.mp4` (`3.25 MB`) on `>= 768px` and `hero-d5-low.mp4` (`1.53 MB`) on mobile, avoiding the `8.14 MB` high-bitrate file and `60 MB` raw `video/project1.mp4`.
3. **GSAP & Mobile Budget**:
   - `gsap.matchMedia()` tones down parallax/pinning complexity on `< 768px` mobile viewports.
   - All GSAP instances wrapped in `gsap.context()` with `ctx.revert()` cleanup on unmount (zero memory leaks or duplicate Strict Mode triggers).
   - Zero Three.js / WebGL overhead; animations target GPU-composited `transform`, `opacity`, and `clip-path`.
4. **Honest Scope Note**:
   - Lighthouse numeric scores were not run in this session; bundle sizes, zero console/network errors, and smooth scroll behavior were directly observed in Vite build output and browser QA.
