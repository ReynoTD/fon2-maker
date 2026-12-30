# Fon2 Maker

> **Idioma:** [English](README.md) | Español

**Fon2 Maker** es un estudio web **100% local y sin dependencias externas** para generar fondos estáticos y animados en *loop* perfecto destinados a producción de video, usando **Canvas 2D** y **WebGL2**.

Sin `npm`, sin bundlers, sin frameworks y sin necesidad de servidor local: simplemente abre `index.html` con doble clic en tu navegador (`file://`) y empieza a crear.

---

## Características

- **11 Generadores Procedurales (7 Canvas 2D + 4 WebGL2):**
  - **Canvas 2D:** `Waves`, `Grids` (*Wavy*, *Dot Matrix*, *Perspective*), `Stripes` (*Paralelas*, *Concéntricas*, *Chevron*), `Topography` (*Marching Squares*), `Bauhaus Mosaic`, `Trigradient / Low-Poly` e `Isometric Scales` (*Cubos* y *Escamas 3D*).
  - **WebGL2 (GLSL ES 3.00):** `Mesh Gradient`, `Spotlights / Aurora`, `Planet / 3D Orb` y `Wormhole / Vortex`.
- **Post-Procesado Unificado en GPU:** Efectos en tiempo real de **Film Grain**, **Vignette** y **Glow / Bloom** aplicados en WebGL2 a 60 FPS tanto sobre los generadores WebGL2 como sobre los de Canvas 2D.
- **Loops Perfectos:** Todas las animaciones son estrictamente periódicas sobre una duración configurable (`2s–16s`), garantizando que el frame final conecte sin cortes con el inicial en editores de video.
- **Formatos de Video:** Soporte nativo para `1920×1080 (16:9)`, `1080×1920 (9:16 Reels/Shorts)`, `1080×1080 (1:1)` y `3840×2160 (4K UHD)`.
- **Exportación PNG y Video WebM (60 FPS):** Descarga imágenes PNG en resolución exacta o graba 1 ciclo sincronizado completo en `.webm` (VP9/VP8 mediante `MediaRecorder`).
- **Semillas Deterministas y Paletas Curadas:** Generador PRNG por semilla (Mulberry32 + Simplex Noise 2D/3D), 10 paletas modernas, edición libre de 4 colores, botones de invertir/mezclar y presets locales en `localStorage`.
- **Escritorio y Móvil:** Tema oscuro minimalista en escritorio y diseño responsive optimizado para teléfonos con vista previa fija arriba, pestañas táctiles y accesos rápidos.

---

## Inicio Rápido

1. Clona o descarga este repositorio.
2. Haz doble clic en `index.html` para abrirlo en cualquier navegador moderno (Chrome, Edge, Firefox, Safari).
3. Elige un generador, ajusta colores y parámetros, y exporta a **PNG** o **WebM**.

### Atajos de Teclado (Escritorio)

- `Espacio` — Pausar / Reanudar animación
- `R` — Generar nueva semilla aleatoria

---

## Estructura del Proyecto

```text
fon2/
├── index.html               # Interfaz del estudio y carga de scripts clásicos
├── styles.css               # Tema oscuro minimalista + diseño responsive móvil
├── README.md                # Documentación (Inglés)
├── README.es.md             # Documentación (Español)
└── js/
    ├── core/
    │   ├── prng.js          # Hash determinista, Mulberry32 PRNG y Simplex Noise 2D/3D
    │   ├── palettes.js      # 10 paletas curadas y utilidades de color
    │   ├── gl-utils.js      # Shaders WebGL2, FBOs, carga 2D y post-procesado GPU
    │   └── exporter.js      # Exportación PNG alta res y grabación de loop WebM
    ├── generators/
    │   ├── waves.js         # [Canvas 2D] Ondas apiladas con degradados
    │   ├── grids.js         # [Canvas 2D] Rejillas Wavy, Dot Matrix y Perspective
    │   ├── stripes.js       # [Canvas 2D] Bandas paralelas, concéntricas y chevron
    │   ├── topography.js    # [Canvas 2D] Curvas de nivel con Marching Squares
    │   ├── mosaic.js        # [Canvas 2D] Mosaico geométrico estilo Bauhaus
    │   ├── trigradient.js   # [Canvas 2D] Degradados facetados Low-Poly
    │   ├── scales.js        # [Canvas 2D] Cubos isométricos y escamas 3D
    │   ├── mesh.js          # [WebGL2] Mesh gradient fluido con puntos orbitando
    │   ├── spotlights.js    # [WebGL2] Focos difusos / iluminación aurora
    │   ├── planet.js        # [WebGL2] Orbe 3D con atmósfera y estrellas
    │   └── wormhole.js      # [WebGL2] Túnel / vórtice infinito en loop
    └── app.js               # Controlador principal, loop de animación, UI y presets
```

---

## Requisitos del Navegador

- Cualquier navegador moderno con soporte para **HTML5 Canvas**, **WebGL2** y **MediaRecorder** (para exportación `.webm`).
- Funciona 100% offline desde `file://` sin peticiones externas.
