# Fon2 Maker

> **Language:** English | [Español](README.es.md)

**Fon2 Maker** is a **100% local, zero-dependency** web studio for generating static and seamlessly looping animated video backgrounds using **Canvas 2D** and **WebGL2**.

No `npm`, no bundlers, no frameworks, and no local server required—just open `index.html` directly in your browser (`file://`) and start creating.

---

## Features

- **11 Procedural Generators (7 Canvas 2D + 4 WebGL2):**
  - **Canvas 2D:** `Waves`, `Grids` (*Wavy*, *Dot Matrix*, *Perspective*), `Stripes` (*Parallel*, *Concentric*, *Chevron*), `Topography` (*Marching Squares*), `Bauhaus Mosaic`, `Trigradient / Low-Poly`, and `Isometric Scales` (*Cubes* & *3D Scales*).
  - **WebGL2 (GLSL ES 3.00):** `Mesh Gradient`, `Spotlights / Aurora`, `Planet / 3D Orb`, and `Wormhole / Vortex`.
- **Unified GPU Post-Processing:** Real-time **Film Grain**, **Vignette**, and **Glow / Bloom** applied in WebGL2 on top of *both* Canvas 2D and WebGL2 generators at 60 FPS.
- **Perfect Seamless Loops:** Every animation is strictly periodic over a configurable loop duration (`2s–16s`), ensuring frame 0 connects seamlessly to the final frame for video editors.
- **Video-Ready Resolutions:** Native support for `1920×1080 (16:9)`, `1080×1920 (9:16 Reels/Shorts)`, `1080×1080 (1:1)`, and `3840×2160 (4K UHD)`.
- **High-Res PNG & 60 FPS WebM Export:** Export exact-resolution PNG frames or record 1 synchronized seamless loop directly to `.webm` (VP9/VP8 via `MediaRecorder`).
- **Deterministic Seeds & Curated Palettes:** Seeded PRNG (Mulberry32 + Simplex Noise 2D/3D), 10 curated palettes, custom 4-color editing, invert/shuffle actions, and local preset saving (`localStorage`).
- **Desktop & Mobile Ready:** Minimalist dark studio interface on desktop, plus a touch-friendly mobile layout with a pinned top preview, category tabs, and quick actions.

---

## Quick Start

1. Clone or download this repository.
2. Double-click `index.html` to open it in any modern browser (Chrome, Edge, Firefox, Safari).
3. Pick a generator, customize your palette/parameters, and export to **PNG** or **WebM**.

### Keyboard Shortcuts (Desktop)

- `Space` — Play / Pause animation
- `R` — Generate a new random seed

---

## Project Structure

```text
fon2/
├── index.html               # Studio UI layout and classic script loader
├── styles.css               # Dark studio theme + responsive mobile layout
├── README.md                # Documentation (English)
├── README.es.md             # Documentation (Spanish)
└── js/
    ├── core/
    │   ├── prng.js          # Deterministic hash, Mulberry32 PRNG, Simplex Noise 2D/3D
    │   ├── palettes.js      # 10 curated palettes and color utilities
    │   ├── gl-utils.js      # WebGL2 shaders, FBOs, 2D upload, and post-processing
    │   └── exporter.js      # High-res PNG and synchronized WebM loop recorder
    ├── generators/
    │   ├── waves.js         # [Canvas 2D] Layered smooth waves
    │   ├── grids.js         # [Canvas 2D] Wavy, Dot Matrix, and Perspective grids
    │   ├── stripes.js       # [Canvas 2D] Parallel, Concentric, and Chevron bands
    │   ├── topography.js    # [Canvas 2D] Marching Squares contour lines
    │   ├── mosaic.js        # [Canvas 2D] Bauhaus geometric mosaic
    │   ├── trigradient.js   # [Canvas 2D] Low-poly faceted gradients
    │   ├── scales.js        # [Canvas 2D] Isometric cubes & 3D scales
    │   ├── mesh.js          # [WebGL2] Fluid orbiting mesh gradient
    │   ├── spotlights.js    # [WebGL2] Diffuse spotlights / aurora glow
    │   ├── planet.js        # [WebGL2] 3D orb with atmosphere & starfield
    │   └── wormhole.js      # [WebGL2] Infinite vortex / tunnel loop
    └── app.js               # Main controller, animation loop, UI binding, and presets
```

---

## Browser Requirements

- Any modern browser with **HTML5 Canvas**, **WebGL2**, and **MediaRecorder** (for `.webm` video export).
- Works offline directly via `file://` with zero external requests.
