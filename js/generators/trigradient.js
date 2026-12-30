(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const TrigradientGenerator = {
    id: 'trigradient',
    name: 'Trigradient / Low-Poly',
    engine: '2d',
    controls: [
      { key: 'density', label: 'Subdivisión', type: 'range', min: 3, max: 14, step: 1, default: 7 },
      { key: 'jitter', label: 'Irregularidad', type: 'range', min: 0.0, max: 0.46, step: 0.02, default: 0.34 },
      { key: 'motion', label: 'Respiración', type: 'range', min: 0.0, max: 1.0, step: 0.05, default: 0.55 },
      {
        key: 'wireframe',
        label: 'Aristas',
        type: 'select',
        default: 'subtle',
        options: [
          { value: 'none', label: 'Sin aristas' },
          { value: 'subtle', label: 'Sutiles' },
          { value: 'bright', label: 'Luminosas' }
        ]
      }
    ],

    render(ctx, state) {
      const { width, height, colors, progress, seed, params } = state;
      const { createPRNG } = BGStudio.PRNG;
      const { samplePalette, hexToRgba, lerpColor } = BGStudio.Palettes;

      const rng = createPRNG(seed);
      const density = Math.round(params.density);
      const aspect = width / height;
      const cols = aspect >= 1 ? density : Math.max(3, Math.round(density * aspect));
      const rows = aspect >= 1 ? Math.max(3, Math.round(density / aspect)) : density;

      const cellW = width / cols;
      const cellH = height / rows;
      const jitter = params.jitter;
      const motion = params.motion;
      const wireframe = params.wireframe;
      const loopAngle = progress * Math.PI * 2;

      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, width, height);

      // Build padded vertex grid (-1..cols+1, -1..rows+1) so canvas edges stay completely covered
      const gCols = cols + 3;
      const gRows = rows + 3;
      const verts = new Array(gRows * gCols);

      for (let j = 0; j < gRows; j++) {
        for (let i = 0; i < gCols; i++) {
          const bx = (i - 1) * cellW;
          const by = (j - 1) * cellH;
          const jx = rng.range(-1, 1) * cellW * jitter;
          const jy = rng.range(-1, 1) * cellH * jitter;
          const phase = rng.range(0, Math.PI * 2);
          const dir = rng.next() > 0.5 ? 1 : -1;
          const orbitR = rng.range(0.08, 0.24) * motion;

          const ox = Math.cos(loopAngle * dir + phase) * cellW * orbitR;
          const oy = Math.sin(loopAngle * dir + phase) * cellH * orbitR;

          verts[j * gCols + i] = {
            x: bx + jx + ox,
            y: by + jy + oy
          };
        }
      }

      const drawTriangle = (p1, p2, p3, shadeBias) => {
        const cx = (p1.x + p2.x + p3.x) / 3;
        const cy = (p1.y + p2.y + p3.y) / 3;

        const nx = Math.max(0, Math.min(1, cx / width));
        const ny = Math.max(0, Math.min(1, cy / height));

        // Animated light sweep across facets (seamless periodic)
        const wave = 0.5 + 0.5 * Math.sin((nx * 2.2 + ny * 1.6) * Math.PI + loopAngle);
        const t1 = Math.max(0, Math.min(1, nx * 0.65 + ny * 0.35 + (wave - 0.5) * 0.22 + shadeBias * 0.14));
        const t2 = Math.max(0, Math.min(1, t1 + 0.16));

        const colA = samplePalette(colors, t1);
        const colB = lerpColor(samplePalette(colors, t2), colors[3], wave * 0.18);

        const grad = ctx.createLinearGradient(p1.x, p1.y, p3.x, p3.y);
        grad.addColorStop(0, colA);
        grad.addColorStop(1, colB);

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();

        ctx.fillStyle = grad;
        ctx.fill();

        if (wireframe !== 'none') {
          ctx.strokeStyle = wireframe === 'bright'
            ? hexToRgba(colors[3], 0.42)
            : hexToRgba(colors[3], 0.12);
          ctx.lineWidth = Math.max(0.75, (wireframe === 'bright' ? 1.6 : 0.9) * (Math.min(width, height) / 1080));
          ctx.stroke();
        } else {
          // Hairline stroke in same gradient prevents anti-aliasing seams between polygons
          ctx.strokeStyle = grad;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      };

      for (let j = 0; j < gRows - 1; j++) {
        for (let i = 0; i < gCols - 1; i++) {
          const tl = verts[j * gCols + i];
          const tr = verts[j * gCols + (i + 1)];
          const bl = verts[(j + 1) * gCols + i];
          const br = verts[(j + 1) * gCols + (i + 1)];

          const flip = rng.next() > 0.5;
          const b1 = rng.range(-0.5, 0.5);
          const b2 = rng.range(-0.5, 0.5);

          if (flip) {
            drawTriangle(tl, tr, br, b1);
            drawTriangle(tl, br, bl, b2);
          } else {
            drawTriangle(tl, tr, bl, b1);
            drawTriangle(tr, br, bl, b2);
          }
        }
      }
    }
  };

  BGStudio.generators.push(TrigradientGenerator);
})(window);
