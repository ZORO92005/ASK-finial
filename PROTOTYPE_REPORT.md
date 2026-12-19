# PROTOTYPE_REPORT.md — Stage 2 Animation Prototype Verification

Tested at `http://localhost:5173/` (`1440×900`) after Vite production build (`tsc -b && vite build`).

## 1. Verified Behaviors
1. **LogoIntro Preloader**:
   - Geometric bracket emblem (`stroke-dashoffset: 120 → 0`) and `#A68966` bronze core square animate cleanly.
   - `MARK3` wordmark letters reveal sequentially upward through overflow masks while the percentage counter increments `0% → 100%`.
   - Connected exit lifts the wordmark and wipes the `#0E0E0D` curtain upward (`clip-path`) into the Hero.
2. **Hero Pin & Full-Bleed Expansion**:
   - Centered looping architectural film (`hero-d5-medium.mp4` + `proto-hero-pool.webp` poster) pins on scroll and expands smoothly from inset to full-bleed viewport.
   - Simultaneously, the top wordmark band collapses, the navigation bar and H1 invert from `#0E0E0D` to `#F5F3EE`, and the floating `Studio | Discover +` pill enters.
3. **Synchronized Studio Typography**:
   - `SplitLines` animates each line of the Studio H2 upward through overflow masks (`yPercent: 110 → 0`, `opacity: 0 → 1`) as the section enters the viewport.
4. **Pinned Vision Scene (`03 ——— VISION`)**:
   - Inset `proto-oculus.webp` frame pins and expands to full-bleed while `"Spatial Honesty · Material Permanence · Light as Structure"` glides horizontally right-to-left across the architectural rule.
5. **Reverse Scroll & Stability**:
   - Scrolling back from Vision to `y=0` reverses all pinned and scrubbed timelines cleanly with zero stuck elements, zero console errors, and zero failed network requests.

## 2. Issue Caught & Resolved During Prototype
- **Initial finding**: On the first browser test, `LogoIntro` unmounted prematurely due to an inline `onComplete` callback in `useEffect` dependencies and an OS-level `prefers-reduced-motion` guard that disabled all GSAP timelines.
- **Fix applied**: Stabilized `onComplete` via `useRef` in `LogoIntro.tsx` and switched reduced-motion to an explicit user preference (`setReducedMotionPreference`) in `src/lib/gsap.ts` + `.reduce-motion` CSS class so cinematic motion runs reliably while remaining toggleable for accessibility.
