(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const StripesGenerator = {
    id: 'stripes',
    name: 'Stripes',
    engine: '2d',
    controls: [
      {
        key: 'mode',
        label: 'Estilo',
        type: 'select',
        default: 'parallel',
        options: [
          { value: 'parallel', label: 'Paralelas / Diagonales' },
          { value: 'concentric', label: 'Concéntricas' },
          { value: 'chevron', label: 'Geométricas (Chevron)' }
        ]
      },
      { key: 'count', label: 'Cantidad', type: 'range', min: 4, max: 36, step: 1, default: 14 },
      { key: 'rotation', label: 'Rotación (°)', type: 'range', min: -180, max: 180, step: 1, default: -28 },
      { key: 'spacing', label: 'Cobertura', type: 'range', min: 0.2, max: 0.98, step: 0.02, default: 0.68 },
      { key: 'widthMod', label: 'Modulación', type: 'range', min: 0, max: 1, step: 0.02, default: 0.48 }
    ],

    render(ctx, state) {
      const { width, height, colors, progress, seed, params } = state;
      const { createPRNG } = BGStudio.PRNG;
      const { hexToRgba, samplePalette } = BGStudio.Palettes;

      const rng = createPRNG(seed);
      const seedPhase = rng.range(0, Math.PI * 2);
      const loopAngle = progress * Math.PI * 2;

      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, width, height);

      const mode = params.mode;
      const count = Math.round(params.count);
      const rotRad = (params.rotation * Math.PI) / 180;
      const coverage = params.spacing;
      const widthMod = params.widthMod;
      const diag = Math.hypot(width, height) * 1.25;

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(rotRad);

      if (mode === 'parallel') {
        const pitch = diag / count;
        const offset = progress * pitch;

        for (let i = -2; i <= count + 2; i++) {
          const yCenter = -diag * 0.5 + i * pitch + offset;
          const norm = (yCenter + diag * 0.5) / diag;
          const harmonic = Math.sin(norm * Math.PI * 4 + seedPhase - loopAngle);
          const bandH = Math.max(2, pitch * coverage * (1 - widthMod * 0.45 + widthMod * 0.45 * harmonic));

          const colorT = ((i % count) + count) % count / Math.max(1, count - 1);
          const c1 = samplePalette(colors.slice(1), colorT);
          const c2 = samplePalette(colors.slice(1), (colorT + 0.35) % 1);

          const grad = ctx.createLinearGradient(-diag * 0.5, yCenter, diag * 0.5, yCenter);
          grad.addColorStop(0, hexToRgba(c1, 0.92));
          grad.addColorStop(0.5, hexToRgba(c2, 0.98));
          grad.addColorStop(1, hexToRgba(c1, 0.92));

          ctx.fillStyle = grad;
          ctx.fillRect(-diag * 0.5, yCenter - bandH * 0.5, diag, bandH);
        }
      } else if (mode === 'concentric') {
        const maxR = diag * 0.55;
        const pitch = maxR / count;
        const shift = progress * pitch;

        for (let i = count + 1; i >= 0; i--) {
          const r = i * pitch + shift;
          if (r <= 0.5) continue;
          const norm = r / maxR;
          const harmonic = Math.sin(norm * Math.PI * 4 + seedPhase - loopAngle);
          const strokeW = Math.max(1.5, pitch * coverage * (1 - widthMod * 0.45 + widthMod * 0.45 * harmonic));

          const col = samplePalette(colors.slice(1), Math.min(1, Math.max(0, norm)));
          ctx.strokeStyle = hexToRgba(col, 0.9);
          ctx.lineWidth = strokeW;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (mode === 'chevron') {
        const pitch = diag / count;
        const offset = progress * pitch;
        const toothW = diag / Math.max(4, Math.round(count * 0.6));
        const toothH = pitch * (0.65 + widthMod * 0.9);

        for (let i = -3; i <= count + 3; i++) {
          const yBase = -diag * 0.5 + i * pitch + offset;
          const norm = Math.max(0, Math.min(1, (yBase + diag * 0.5) / diag));
          const harmonic = Math.sin(norm * Math.PI * 4 + seedPhase - loopAngle);
          const strokeW = Math.max(2, pitch * coverage * 0.65 * (1 - widthMod * 0.4 + widthMod * 0.4 * harmonic));

          const col = samplePalette(colors.slice(1), norm);
          ctx.strokeStyle = hexToRgba(col, 0.92);
          ctx.lineWidth = strokeW;
          ctx.lineJoin = 'miter';

          ctx.beginPath();
          let stepIdx = 0;
          for (let x = -diag * 0.55; x <= diag * 0.55 + toothW; x += toothW * 0.5) {
            const y = yBase + (stepIdx % 2 === 0 ? -toothH * 0.5 : toothH * 0.5);
            if (stepIdx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            stepIdx++;
          }
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  };

  BGStudio.generators.push(StripesGenerator);
})(window);
