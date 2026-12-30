(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const WavesGenerator = {
    id: 'waves',
    name: 'Waves',
    engine: '2d',
    controls: [
      { key: 'layers', label: 'Capas', type: 'range', min: 3, max: 12, step: 1, default: 6 },
      { key: 'amplitude', label: 'Amplitud', type: 'range', min: 15, max: 220, step: 1, default: 90 },
      { key: 'frequency', label: 'Frecuencia', type: 'range', min: 0.5, max: 4.5, step: 0.1, default: 1.6 },
      { key: 'opacity', label: 'Opacidad', type: 'range', min: 0.15, max: 1.0, step: 0.05, default: 0.85 },
      {
        key: 'mode',
        label: 'Modo',
        type: 'select',
        default: 'both',
        options: [
          { value: 'fill', label: 'Relleno' },
          { value: 'stroke', label: 'Contorno' },
          { value: 'both', label: 'Relleno + Contorno' }
        ]
      }
    ],

    render(ctx, state) {
      const { width, height, colors, progress, seed, params } = state;
      const { createPRNG } = BGStudio.PRNG;
      const { hexToRgba, samplePalette } = BGStudio.Palettes;

      const rng = createPRNG(seed);
      const layers = Math.round(params.layers);
      const ampBase = (params.amplitude / 1080) * height;
      const freq = params.frequency;
      const opacity = params.opacity;
      const mode = params.mode;

      const loopAngle = progress * Math.PI * 2;

      // Studio background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, colors[0]);
      bgGrad.addColorStop(1, BGStudio.Palettes.lerpColor(colors[0], colors[1], 0.55));
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const steps = 44;
      const dx = width / steps;

      for (let i = 0; i < layers; i++) {
        const frac = layers > 1 ? i / (layers - 1) : 0.5;
        const baseY = height * (0.24 + frac * 0.62);
        const phase1 = rng.range(0, Math.PI * 2);
        const phase2 = rng.range(0, Math.PI * 2);
        const dir = i % 2 === 0 ? 1 : -1;
        const harmonic = rng.range(1.4, 2.3);
        const layerAmp = ampBase * (0.65 + rng.range(0, 0.55));

        const pts = [];
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = s * dx;
          const y1 = Math.sin(t * Math.PI * 2 * freq + phase1 + dir * loopAngle) * layerAmp;
          const y2 = Math.cos(t * Math.PI * 2 * freq * harmonic + phase2 - dir * loopAngle * 2) * (layerAmp * 0.32);
          pts.push({ x, y: baseY + y1 + y2 });
        }

        const mainColor = samplePalette(colors.slice(1), frac);
        const accentColor = samplePalette(colors.slice(1), Math.min(1, frac + 0.25));

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let s = 0; s < pts.length - 1; s++) {
          const xc = (pts[s].x + pts[s + 1].x) * 0.5;
          const yc = (pts[s].y + pts[s + 1].y) * 0.5;
          ctx.quadraticCurveTo(pts[s].x, pts[s].y, xc, yc);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);

        if (mode === 'fill' || mode === 'both') {
          ctx.lineTo(width, height);
          ctx.lineTo(0, height);
          ctx.closePath();

          const grad = ctx.createLinearGradient(0, baseY - layerAmp, width * 0.35, height);
          grad.addColorStop(0, hexToRgba(mainColor, opacity));
          grad.addColorStop(0.6, hexToRgba(accentColor, opacity * 0.55));
          grad.addColorStop(1, hexToRgba(colors[0], opacity * 0.92));

          ctx.fillStyle = grad;
          ctx.fill();
        }

        if (mode === 'stroke' || mode === 'both') {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let s = 0; s < pts.length - 1; s++) {
            const xc = (pts[s].x + pts[s + 1].x) * 0.5;
            const yc = (pts[s].y + pts[s + 1].y) * 0.5;
            ctx.quadraticCurveTo(pts[s].x, pts[s].y, xc, yc);
          }
          ctx.lineTo(last.x, last.y);

          const strokeGrad = ctx.createLinearGradient(0, 0, width, 0);
          strokeGrad.addColorStop(0, hexToRgba(mainColor, mode === 'stroke' ? opacity : opacity * 0.65));
          strokeGrad.addColorStop(0.5, hexToRgba(colors[3], mode === 'stroke' ? opacity : opacity * 0.85));
          strokeGrad.addColorStop(1, hexToRgba(mainColor, mode === 'stroke' ? opacity : opacity * 0.65));

          ctx.strokeStyle = strokeGrad;
          ctx.lineWidth = Math.max(1.2, (mode === 'stroke' ? 3.2 : 1.8) * (height / 1080));
          ctx.stroke();
        }

        ctx.restore();
      }
    }
  };

  BGStudio.generators.push(WavesGenerator);
})(window);
