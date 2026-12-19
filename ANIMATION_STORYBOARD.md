# ANIMATION_STORYBOARD.md — MARK3 Scroll-Driven Film

Every major scene uses a **shared GSAP timeline** so typography, architectural imagery, framing lines, and UI indicators move as one synchronized composition.

---

## Scene 1 — Logo Intro (`LogoIntro.tsx`)
- **Duration**: ~2.4s (skipped/shortened to 0.3s on repeat session visits via `sessionStorage` or `prefers-reduced-motion`).
- **Visual**: Full-viewport `#0E0E0D` obsidian canvas. Top-edge architectural metadata (`STUDIO / ARCHITECTURE & SPATIAL DESIGN`, `INDORE · GLOBAL`, `00% → 100%`).
- **Motion**:
  1. Geometric MARK3 bracket emblem draws in via SVG `strokeDashoffset` + central `#A68966` bronze square scales in (`0 → 1`).
  2. Oversized `MARK3` wordmark letters reveal through vertical overflow masks with a staggered upward slide (`yPercent: 110 → 0`, stagger `0.045s`).
  3. Top metadata masks out; the wordmark translates smoothly upward to dock into the top header band while the warm stone canvas (`#F5F3EE`) rises from below with a clip-path curtain, handing off seamlessly to Scene 2.

## Scene 2 — Hero Entrance & Full-Bleed Expansion (`HeroSection.tsx`)
- **Settled Composition**: Warm stone canvas `#F5F3EE` inside a `16px` `#0E0E0D` architectural frame. Centered 16:9 looping D5 architectural film (`hero-d5-medium.mp4` + `proto-hero-pool.webp` poster). Bottom-left `[Scroll to explore]`; bottom-right oversized two-line serif H1.
- **Scroll-Scrubbed Shared Timeline (`pin: true`, `scrub: 1`, `end: "+=110%"`)**:
  1. `0% → 65%`: Centered video frame expands from `width: 58vw, height: 52vh` to `100vw × 100vh` (`clip-path` + `scale`), covering the stone canvas.
  2. Simultaneously, the oversized `MARK3` wordmark scales down (`scale: 1 → 0.28`) and docks into the sticky navbar; nav links and H1 invert from `#0E0E0D` to `#F5F3EE`.
  3. `40% → 85%`: H1 translates slightly upward and scales down (`y: -40`, `scale: 0.94`) while a subtle dark scrim deepens for legibility.
  4. `70% → 100%`: Floating bottom-center dark pill (`Studio | Discover +`) rises into view.

## Scene 3 — Studio Philosophy (`StudioSection.tsx`)
- **Composition**: Light `#F5F3EE` canvas with 1px `#0E0E0D/15` architectural hairlines and corner crosshair ticks (`+`). Left: portrait architectural render (`gautham-residence.webp`) inside a masked frame. Right: `01 / STUDIO` index, large editorial H2 (line-by-line masked reveal), and concise philosophy copy.
- **Synchronized Motion**: As the portrait image unmasks (`clip-path: inset(12% 0 0 0) → inset(0%)`) and inner-scales (`1.12 → 1.0`), the `STUDIO` watermark moves horizontally in the opposite direction (`x: 60 → -40`) behind the image frame, creating layered parallax depth.

## Scene 4 — Selected Projects (`ProjectsSection.tsx`)
- **Composition**: `02 / SELECTED WORKS` header. Four distinct asymmetrical editorial compositions (alternating wide landscape and tall portrait frames with D5 renders: *Cantilever Pool Villa*, *Gautham Residence*, *Cannes Sunset Villa*, *N-Cube Courtyard*).
- **Synchronized Motion**: Each project's oversized title moves horizontally/vertically in counter-motion to its image (`y: 40 → -30` on title, `scale: 1.08 → 1.0` on image). As each project crosses the viewport center, the floating bottom-center pill updates smoothly to `<Project Title> | Discover +`.

## Scene 5 — Pinned Vision Story (`VisionSection.tsx`)
- **Composition**: `03 / VISION` — A centered architectural frame (`proto-oculus.webp`) expands to full-bleed and **pins** (`pin: true`, `scrub: 1`, `end: "+=160%"`).
- **Synchronized Motion**:
  - While pinned, a horizontal architectural rule (`03 ——— VISION`) spans the center.
  - Three oversized display statements (**"Spatial Honesty"**, **"Material Permanence"**, **"Light as Structure"**) glide horizontally right-to-left across the rule in sequence, passing behind/in front of a subtle floating architectural detail card, while the background render slowly zooms (`1.0 → 1.12`).

## Scene 6 — Services & Architectural Method (`ServicesSection.tsx`)
- **Composition**: `04 / METHOD & SERVICES` — Interactive 6-stage architectural process (`01 Schematic Design`, `02 Spatial & 3D Visualization`, `03 Interior Architecture`, `04 Material Curation`, `05 Landscape Integration`, `06 Construction Documentation`).
- **Synchronized Motion**: Clicking or hovering a stage triggers a cross-dissolve + clip-path wipe on the right-hand media frame (swapping between SVG floorplans, D5 interior renders, and material textures).

## Scene 7 — Materials & Details (`MaterialsSection.tsx`)
- **Composition**: `05 / MATERIALITY` — Horizontal showcase of curated 1024×1024 architectural material plates (*Gran Pietra Stone*, *Walnut Timber*, *Mineral Plaster*, *Brushed Metal*, *Carrara Marble*, *Warm Oak*).
- **Synchronized Motion**: Subtle scroll-linked horizontal drift (`xPercent`) with masked captions.

## Scene 8 — Journal & Insights (`JournalSection.tsx`)
- **Composition**: `06 / JOURNAL` — Editorial 3-column magazine layout with crisp hairline dividers, dates, categories, and masked image hover reveals.

## Scene 9 — Contact & Footer (`ContactSection.tsx`, `Footer.tsx`)
- **Composition**: `07 / ENQUIRY` — Minimalist architectural enquiry form (Project Type, Name, Email, Message) with client-side validation and clear demo/mailto submission state.
- **Footer**: Mirrors the Hero—full-width `#0E0E0D` band with oversized `#F5F3EE` `MARK3` wordmark, navigation links, and `"Back to top"` smooth Lenis scroll-to-zero trigger.
