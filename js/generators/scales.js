(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const ScalesGenerator = {
    id: 'scales',
    name: 'Isometric Scales',
    engine: '2d',
    controls: [
      {
        key: 'mode',
        label: 'Patrón',
        type: 'select',
        default: 'cubes',
        options: [
          { value: 'cubes', label: 'Cubos Isométricos' },
          { value: 'scales', label: 'Escamas 3D' }
        ]
      },
      { key: 'size', label: 'Tamaño Celda', type: 'range', min: 42, max: 180, step: 2, default: 92 },
      { key: 'waveAmp', label: 'Onda de Luz', type: 'range', min: 0.0, max: 1.0, step: 0.05, default: 0.7 },
      { key: 'stroke', label: 'Contorno', type: 'range', min: 0.0, max: 3.0, step: 0.2, default: 1.0 }
    ],

    render(ctx, state) {
      const { width, height, colors, progress, seed, params } = state;
      const { createPRNG } = BGStudio.PRNG;
      const { lerpColor, hexToRgba } = BGStudio.Palettes;

      const rng = createPRNG(seed);
      const seedPhase = rng.range(0, Math.PI * 2);
      const scale = Math.min(width, height) / 1080;
      const size = params.size * scale;
      const waveAmp = params.waveAmp;
      const strokeW = params.stroke * scale;
      const loopAngle = progress * Math.PI * 2;

      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, width, height);

      if (params.mode === 'scales') {
        this._renderScales(ctx, width, height, colors, size, waveAmp, strokeW, loopAngle, seedPhase, lerpColor, hexToRgba);
        return;
      }

      // Isometric 3-face interlocking cubes
      const dx = size * Math.sqrt(3) * 0.5; // half horizontal span of hexagon
      const dy = size * 0.5;                // half vertical side
      const colStep = dx * 2;
      const rowStep = size * 1.5;

      const cols = Math.ceil(width / colStep) + 3;
      const rows = Math.ceil(height / rowStep) + 3;

      for (let r = -1; r < rows; r++) {
        for (let c = -1; c < cols; c++) {
          const cx = c * colStep + (r % 2 !== 0 ? dx : 0);
          const cy = r * rowStep;

          const nx = cx / width;
          const ny = cy / height;
          const wave = 0.5 + 0.5 * Math.sin((nx * 3.0 + ny * 2.2) * Math.PI + seedPhase - loopAngle);
          const lift = (wave - 0.5) * size * 0.22 * waveAmp;

          const x = cx;
          const y = cy - lift;

          const topCol = lerpColor(colors[2], colors[3], 0.25 + 0.7 * wave * waveAmp);
          const leftCol = lerpColor(colors[1], colors[2], 0.2 + 0.55 * wave * waveAmp);
          const rightCol = lerpColor(colors[0], colors[1], 0.35 + 0.5 * wave * waveAmp);

          // Top diamond face
          ctx.beginPath();
          ctx.moveTo(x, y - size);
          ctx.lineTo(x + dx, y - dy);
          ctx.lineTo(x, y);
          ctx.lineTo(x - dx, y - dy);
          ctx.closePath();
          ctx.fillStyle = topCol;
          ctx.fill();

          // Left face
          ctx.beginPath();
          ctx.moveTo(x - dx, y - dy);
          ctx.lineTo(x, y);
          ctx.lineTo(x, y + size);
          ctx.lineTo(x - dx, y + dy);
          ctx.closePath();
          ctx.fillStyle = leftCol;
          ctx.fill();

          // Right face
          ctx.beginPath();
          ctx.moveTo(x + dx, y - dy);
          ctx.lineTo(x, y);
          ctx.lineTo(x, y + size);
          ctx.lineTo(x + dx, y + dy);
          ctx.closePath();
          ctx.fillStyle = rightCol;
          ctx.fill();

          if (strokeW > 0.05) {
            ctx.strokeStyle = hexToRgba(colors[3], 0.22 + 0.2 * wave * waveAmp);
            ctx.lineWidth = strokeW;
            ctx.beginPath();
            ctx.moveTo(x, y - size);
            ctx.lineTo(x + dx, y - dy);
            ctx.lineTo(x + dx, y + dy);
            ctx.lineTo(x, y + size);
            ctx.lineTo(x - dx, y + dy);
            ctx.lineTo(x - dx, y - dy);
            ctx.closePath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + size);
            ctx.moveTo(x, y);
            ctx.lineTo(x + dx, y - dy);
            ctx.moveTo(x, y);
            ctx.lineTo(x - dx, y - dy);
            ctx.stroke();
          }
        }
      }
    },

    _renderScales(ctx, width, height, colors, size, waveAmp, strokeW, loopAngle, seedPhase, lerpColor, hexToRgba) {
      const r = size * 0.72;
      const colStep = r * 2;
      const rowStep = r * 0.88;

      const cols = Math.ceil(width / colStep) + 3;
      const rows = Math.ceil(height / rowStep) + 3;

      for (let row = -1; row < rows; row++) {
        for (let col = -1; col < cols; col++) {
          const cx = col * colStep + (row % 2 !== 0 ? r : 0);
          const cy = row * rowStep;

          const nx = cx / width;
          const ny = cy / height;
          const wave = 0.5 + 0.5 * Math.sin((nx * 2.6 - ny * 2.4) * Math.PI + seedPhase - loopAngle);

          const grad = ctx.createRadialGradient(
            cx - r * 0.2, cy - r * 0.35, r * 0.08,
            cx, cy, r * 1.05
          );
          grad.addColorStop(0, lerpColor(colors[2], colors[3], 0.25 + 0.72 * wave * waveAmp));
          grad.addColorStop(0.55, lerpColor(colors[1], colors[2], 0.35 + 0.4 * wave * waveAmp));
          grad.addColorStop(1, colors[0]);

          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();

          if (strokeW > 0.05) {
            ctx.strokeStyle = hexToRgba(colors[3], 0.18 + 0.32 * wave * waveAmp);
            ctx.lineWidth = strokeW;
            ctx.stroke();
          }
        }
      }
    }
  };

  BGStudio.generators.push(ScalesGenerator);
})(window);
