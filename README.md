# ASK Architectural Studio

Web application for **ASK Architectural Studio** (Est. 2020) — showcasing residential architecture, commercial design, structural planning, floor plans, and 3D architectural visualisation.

## Tech Stack

- **Framework:** React 19 + TypeScript
- **Build Tool:** Vite 6
- **Styling:** Tailwind CSS v4
- **Motion & Scroll:** GSAP + ScrollTrigger, Lenis
- **3D Visualisation:** Three.js

## Features

- **Light & Dark Mode:** Warm Stone light theme and Black & Purple dark theme (`ThemeProvider`), persisted in `localStorage`.
- **Responsive & Aspect-Ratio Adaptive:** Fluid `clamp()` typography, `100dvh` full-bleed pinned scenes, safe-area support, and automatic `ScrollTrigger` recalibration on resize and orientation changes.
- **Interactive Portfolio & Tools:** Category filtering (`All`, `Residential`, `Commercial`), blueprint-to-reality comparison, material explorer, and interactive 3D model explorer.
- **Accessibility:** Reduced-motion toggle (`Motion: Reduced / Cinematic`) in the footer.

## Getting Started

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```
