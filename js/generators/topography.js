(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  let cachedSeed = null;
  let cachedNoise = null;

  // Marching Squares edge lookup table (each pair of edges forms a line segment)
  // Edges: 0=top, 1=right, 2=bottom, 3=left
  const MS_TABLE = [
    [],
    [[3, 2]],
    [[2, 1]],
    [[3, 1]],
    [[0, 1]],
    [[3, 0], [2, 1]],
    [[0, 2]],
    [[3, 0]],
    [[0, 3]],
    [[0, 2]],
    [[0, 1], [3, 2]],
    [[0, 1]],
    [[1, 3]],
    [[1, 2]],
    [[2, 3]],
    []
  ];

  const TopographyGenerator = {
    id: 'topography',
    name: 'Topography',
    engine: '2d',
    controls: [
      { key: 'levels', label: 'Niveles', type: 'range', min: 4, max: 20, step: 1, default: 11 },
      { key: 'scale', label: 'Escala Ruido', type: 'range', min: 1.0, max: 7.5, step: 0.1, default: 3.2 },
      { key: 'lineWidth', label: 'Grosor Línea', type: 'range', min: 0.8, max: 5.0, step: 0.1, default: 2.0 },
      { key: 'motion', label: 'Evolución', type: 'range', min: 0.0, max: 1.4, step: 0.05, default: 0.5 }
    ],

    render(ctx, state) {
      const { width, height, colors, progress, seed, params } = state;
      const { createSimplexNoise } = BGStudio.PRNG;
      const { hexToRgba, samplePalette } = BGStudio.Palettes;

      if (cachedSeed !== seed || !cachedNoise) {
        cachedSeed = seed;
        cachedNoise = createSimplexNoise(seed);
      }

      const noise3D = cachedNoise.noise3D;
      const levels = Math.round(params.levels);
      const noiseScale = params.scale;
      const lineWidth = params.lineWidth * (Math.min(width, height) / 1080);
      const motion = params.motion;
      const loopAngle = progress * Math.PI * 2;

      // Subtle dark studio background
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, colors[0]);
      bgGrad.addColorStop(1, BGStudio.Palettes.lerpColor(colors[0], colors[1], 0.42));
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Adaptive grid resolution for smooth contours at 60 FPS
      const aspect = width / height;
      const maxCells = 84;
      const cols = aspect >= 1 ? maxCells : Math.max(32, Math.round(maxCells * aspect));
      const rows = aspect >= 1 ? Math.max(32, Math.round(maxCells / aspect)) : maxCells;

      const cellW = width / cols;
      const cellH = height / rows;
      const field = new Float32Array((cols + 1) * (rows + 1));

      // Seamless periodic morphing via circular orbit in noise space
      const zA = Math.cos(loopAngle) * motion;
      const zB = Math.sin(loopAngle) * motion;

      for (let j = 0; j <= rows; j++) {
        const ny = (j / rows) * noiseScale * (aspect >= 1 ? 1 / aspect : 1);
        const rowOffset = j * (cols + 1);
        for (let i = 0; i <= cols; i++) {
          const nx = (i / cols) * noiseScale * (aspect >= 1 ? 1 : aspect);
          const v1 = noise3D(nx, ny, zA);
          const v2 = noise3D(nx * 1.9 + 13.7, ny * 1.9 + 7.3, zB) * 0.38;
          field[rowOffset + i] = v1 + v2;
        }
      }

      const minVal = -1.05;
      const maxVal = 1.05;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let l = 0; l < levels; l++) {
        const frac = levels > 1 ? l / (levels - 1) : 0.5;
        const threshold = minVal + (maxVal - minVal) * ((l + 0.5) / levels);
        const isMajor = l % 3 === 0;

        const col = samplePalette(colors.slice(1), frac);
        ctx.strokeStyle = hexToRgba(col, isMajor ? 0.92 : 0.52);
        ctx.lineWidth = Math.max(0.7, lineWidth * (isMajor ? 1.35 : 0.8));

        ctx.beginPath();

        for (let j = 0; j < rows; j++) {
          const row0 = j * (cols + 1);
          const row1 = (j + 1) * (cols + 1);
          const y0 = j * cellH;
          const y1 = y0 + cellH;

          for (let i = 0; i < cols; i++) {
            const tl = field[row0 + i];
            const tr = field[row0 + i + 1];
            const br = field[row1 + i + 1];
            const bl = field[row1 + i];

            let idx = 0;
            if (tl >= threshold) idx |= 8;
            if (tr >= threshold) idx |= 4;
            if (br >= threshold) idx |= 2;
            if (bl >= threshold) idx |= 1;

            const segs = MS_TABLE[idx];
            if (segs.length === 0) continue;

            const x0 = i * cellW;
            const x1 = x0 + cellW;

            for (let s = 0; s < segs.length; s++) {
              const [e1, e2] = segs[s];
              const p1 = edgePoint(e1, x0, y0, x1, y1, tl, tr, br, bl, threshold);
              const p2 = edgePoint(e2, x0, y0, x1, y1, tl, tr, br, bl, threshold);
              ctx.moveTo(p1[0], p1[1]);
              ctx.lineTo(p2[0], p2[1]);
            }
          }
        }

        ctx.stroke();
      }
    }
  };

  function interp(v1, v2, t) {
    const d = v2 - v1;
    if (Math.abs(d) < 1e-6) return 0.5;
    return Math.max(0, Math.min(1, (t - v1) / d));
  }

  function edgePoint(edge, x0, y0, x1, y1, tl, tr, br, bl, t) {
    switch (edge) {
      case 0: return [x0 + interp(tl, tr, t) * (x1 - x0), y0];
      case 1: return [x1, y0 + interp(tr, br, t) * (y1 - y0)];
      case 2: return [x0 + interp(bl, br, t) * (x1 - x0), y1];
      default: return [x0, y0 + interp(tl, bl, t) * (y1 - y0)];
    }
  }

  BGStudio.generators.push(TopographyGenerator);
})(window);
