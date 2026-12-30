(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const MosaicGenerator = {
    id: 'mosaic',
    name: 'Bauhaus Mosaic',
    engine: '2d',
    controls: [
      { key: 'cols', label: 'Columnas', type: 'range', min: 3, max: 12, step: 1, default: 6 },
      { key: 'gap', label: 'Separación', type: 'range', min: 0, max: 16, step: 1, default: 4 },
      { key: 'motion', label: 'Movimiento', type: 'range', min: 0.0, max: 1.0, step: 0.05, default: 0.65 },
      {
        key: 'style',
        label: 'Estilo',
        type: 'select',
        default: 'bauhaus',
        options: [
          { value: 'bauhaus', label: 'Bauhaus Clásico' },
          { value: 'minimal', label: 'Arcos Minimal' },
          { value: 'duotone', label: 'Editorial Duotone' }
        ]
      }
    ],

    render(ctx, state) {
      const { width, height, colors, progress, seed, params } = state;
      const { createPRNG } = BGStudio.PRNG;
      const { hexToRgba, lerpColor } = BGStudio.Palettes;

      const rng = createPRNG(seed);
      const cols = Math.round(params.cols);
      const scale = Math.min(width, height) / 1080;
      const gap = params.gap * scale;
      const motion = params.motion;
      const style = params.style;
      const loopAngle = progress * Math.PI * 2;

      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, width, height);

      const cellSize = width / cols;
      const rows = Math.ceil(height / cellSize);
      const totalH = rows * cellSize;
      const offsetY = (height - totalH) * 0.5;

      const palette = style === 'duotone'
        ? [colors[1], colors[2], colors[2], colors[3]]
        : [colors[1], colors[2], colors[3]];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cellSize + gap * 0.5;
          const y = offsetY + r * cellSize + gap * 0.5;
          const s = Math.max(4, cellSize - gap);

          const shapeType = rng.int(0, style === 'minimal' ? 3 : 6);
          const baseRot = rng.int(0, 3) * (Math.PI * 0.5);
          const phase = rng.range(0, Math.PI * 2);
          const animDir = rng.next() > 0.5 ? 1 : -1;
          const cBg = rng.next() > 0.45 ? lerpColor(colors[0], colors[1], 0.35) : colors[0];
          const cPrimary = rng.pick(palette);
          const cSecondary = rng.pick(palette);

          // Smooth periodic breathing / quarter-turn sway
          const wave = Math.sin(loopAngle + phase);
          const rotAnim = motion * wave * (Math.PI * 0.25) * animDir;
          const pulse = 1 + motion * 0.14 * Math.cos(loopAngle + phase);

          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, s, s);
          ctx.clip();

          // Tile base
          ctx.fillStyle = cBg;
          ctx.fillRect(x, y, s, s);

          ctx.translate(x + s * 0.5, y + s * 0.5);
          ctx.rotate(baseRot + (shapeType <= 2 ? rotAnim : 0));

          const half = s * 0.5;

          if (shapeType === 0) {
            // Quarter circle
            ctx.fillStyle = cPrimary;
            ctx.beginPath();
            ctx.moveTo(-half, -half);
            ctx.arc(-half, -half, s * Math.min(1.05, 0.92 + motion * 0.08 * wave), 0, Math.PI * 0.5);
            ctx.closePath();
            ctx.fill();
          } else if (shapeType === 1) {
            // Dual opposing quarter arcs
            ctx.fillStyle = cPrimary;
            ctx.beginPath();
            ctx.moveTo(-half, -half);
            ctx.arc(-half, -half, half * pulse, 0, Math.PI * 0.5);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = cSecondary;
            ctx.beginPath();
            ctx.moveTo(half, half);
            ctx.arc(half, half, half * pulse, Math.PI, Math.PI * 1.5);
            ctx.closePath();
            ctx.fill();
          } else if (shapeType === 2) {
            // Half circle
            ctx.fillStyle = cPrimary;
            ctx.beginPath();
            ctx.arc(0, half, half * Math.min(1.15, pulse), Math.PI, 0);
            ctx.closePath();
            ctx.fill();
          } else if (shapeType === 3) {
            // Quarter ring stroke
            ctx.strokeStyle = cPrimary;
            ctx.lineWidth = s * 0.22;
            ctx.beginPath();
            ctx.arc(-half, -half, s * 0.62 * (0.94 + 0.06 * wave * motion), 0, Math.PI * 0.5);
            ctx.stroke();
          } else if (shapeType === 4) {
            // Diagonal split triangle
            ctx.fillStyle = cPrimary;
            ctx.beginPath();
            ctx.moveTo(-half, -half);
            ctx.lineTo(half, -half);
            ctx.lineTo(-half, half);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = hexToRgba(cSecondary, 0.85);
            ctx.beginPath();
            ctx.arc(half * 0.32, half * 0.32, half * 0.32 * pulse, 0, Math.PI * 2);
            ctx.fill();
          } else if (shapeType === 5) {
            // Concentric Bauhaus circles
            ctx.fillStyle = cPrimary;
            ctx.beginPath();
            ctx.arc(0, 0, half * 0.78 * Math.min(1.1, pulse), 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = cSecondary;
            ctx.beginPath();
            ctx.arc(0, 0, half * 0.38 * (2 - Math.min(1.1, pulse)), 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Geometric pill / rounded block
            const w = s * 0.78;
            const h = s * 0.38 * pulse;
            const rad = h * 0.5;
            ctx.fillStyle = cPrimary;
            ctx.beginPath();
            ctx.roundRect(-w * 0.5, -h * 0.5, w, h, rad);
            ctx.fill();
          }

          ctx.restore();
        }
      }
    }
  };

  BGStudio.generators.push(MosaicGenerator);
})(window);
