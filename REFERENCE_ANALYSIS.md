# REFERENCE_ANALYSIS.md — Study of `https://telhaclarke.com.au/`

Observed across desktop (`1440×900`), project detail (`/work/armadale-office/`), and mobile (`390×844`) viewports.

---

## 1. Initial Loading & Intro-to-Hero Sequence
1. **Preloader Canvas (`0s–~4s`)**: Full-viewport solid black (`#000`) canvas with three metadata columns along the top edge (discipline, location, and incrementing percentage counter `0% → 100%`).
2. **Kinetic Wordmark Reveal**: Centered large geometric wordmark animates in via staggered vertical/horizontal masked slices before locking into a solid white wordmark.
3. **Connected Transition (`~4s–5.5s`)**: Top metadata labels mask out; the centered wordmark translates upward into a full-width black top band; a light editorial canvas framed by ~20px black side borders rises upward from below, revealing the navigation bar and centered architectural hero media.

## 2. Hero Composition & Scroll Expansion
- **Settled State**: Light canvas (`#FFFFFF` / warm off-white) framed by dark outer side borders (~20px) and a tall dark top band housing the full-width wordmark. Navigation links sit directly beneath the band (`Work`, `Process`, `Studio` left; live local time center; `Contact` right).
- **Hero Media**: Centered rectangular looping architectural video. Bottom-left holds a minimal `[Scroll down]` cue; bottom-right anchors the primary two-line H1.
- **Scroll Choreography (`0px–~700px`)**:
  - The hero section **pins** briefly while the centered rectangular video smoothly **expands to 100% full-bleed viewport**.
  - Simultaneously, the oversized wordmark scales down and docks into the left slot of a sticky top navigation bar.
  - Navigation links, H1, and scroll cue invert from dark ink to white ink over the expanding full-bleed video.
  - A dark floating bottom-center pill CTA (`Studio | Discover +`) fades into view.

## 3. Section Transitions & Synchronized Scroll Storytelling
- **01 — Studio**: Releases from the full-bleed hero back to the light canvas with subtle **corner crosshair ticks** (`+`) framing architectural containers. Asymmetrical two-column layout: portrait architectural image on the left with `"01 / STUDIO"` label; large editorial H2 statement and concise H3 studio overview on the right.
- **02 — Selected Works**: Header row with `"02"`, `"Selected Works"`, and year range at top-right. Vertical asymmetrical showcase of featured projects. As each project enters the viewport, the **bottom-center floating pill dynamically updates** to reflect the active project (`<Project Name> | Discover +`).
- **03 — Vision (Pinned Horizontal Typography + Image Expansion)**:
  - A central architectural frame expands to full-width and **pins** in the viewport.
  - While pinned, three oversized headings glide horizontally right-to-left across a horizontal `"03 --- VISION"` divider rule, synchronized with scroll scrub, paired with concise studio philosophy copy.
- **04 — Method (Interactive Process Selector)**:
  - Numbered 7-stage process selector (`01` through `07`) with slash-separated or stacked typography.
  - Selecting/clicking a stage swaps the right-hand architectural media (e.g., architectural line-art / floorplan drawing for early schematic stages, photography/renders for built stages) alongside scope descriptions.
- **Footer**: Mirrors the hero framing—full-width dark wordmark band at the bottom, dark floating pill near the top edge, contact CTA, newsletter/enquiry input, navigation columns, studio details, copyright, and `"Back to top"`.

## 4. Navigation & Project Detail Pages
- **Desktop**: Sticky minimal top bar; inverts ink color cleanly when over dark/full-bleed media vs. light sections.
- **Mobile (`390×844`) & Tablet (`862×722`)**: Collapses inline links into a `"Menu"` toggle that opens a fullscreen light-grey overlay inside the outer dark border with oversized stacked navigation links and `"Close"` button.
- **Project Detail Page**: Full-width header + 4-column metadata strip (`Client`, `Typology`, `Year`, `Status`), full-bleed architectural hero image, sticky bottom-center `"< Back to all works"` pill, numbered editorial narrative sections (`01`, `02`, `03`), and a dark `"Go to next project"` transition bar above the footer.

## 5. Observed Limitations & Adaptation Notes for MARK3
- Exact easing curves and internal GSAP timeline durations of `telhaclarke.com.au` are compiled in production bundles and cannot be read as source code; MARK3 will implement custom-tuned GSAP `ScrollTrigger` timelines (`power3.out`, `power2.inOut`, `scrub: 1`) verified visually in-browser.
- MARK3 will adopt the **kinetic architectural framing, synchronized scroll expansion, pinned horizontal-type choreography, dynamic floating pill, and editorial asymmetry**, while establishing an **original MARK3 visual identity** (warm stone/charcoal palette `#0E0E0D` / `#F5F3EE` / `#A68966` bronze accent, `Instrument Serif` + `Plus Jakarta Sans` + `Space Mono` typography, and MARK3's own architectural renders and D5 films).
