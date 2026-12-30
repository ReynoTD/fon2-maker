(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const GridsGenerator = {
    id: 'grids',
    name: 'Grids',
    engine: '2d',
    controls: [
      {
        key: 'mode',
        label: 'Sub-modo',
        type: 'select',
        default: 'wavy',
        options: [
          { value: 'wavy', label: 'Wavy Grid' },
          { value: 'dots', label: 'Dot Matrix' },
          { value: 'perspective', label: 'Perspective Grid' }
        ]
      },
      { key: 'density', label: 'Densidad', type: 'range', min: 8, max: 48, step: 1, default: 22 },
      { key: 'lineWidth', label: 'Grosor', type: 'range', min: 0.5, max: 6.0, step: 0.1, default: 1.8 },
      { key: 'distortion', label: 'Deformación', type: 'range', min: 0, max: 100, step: 1, default: 42 },
      { key: 'angle', label: 'Ángulo (°)', type: 'range', min: -90, max: 90, step: 1, default: 0 }
    ],

    render(ctx, state) {
      const { width, height, colors, progress, seed, params } = state;
      const { createPRNG } = BGStudio.PRNG;
      const { hexToRgba, samplePalette } = BGStudio.Palettes;

      const rng = createPRNG(seed);
      const phaseOffset = rng.range(0, Math.PI * 2);
      const loopAngle = progress * Math.PI * 2;
      const scale = Math.min(width, height) / 1080;

      // Ambient dark backdrop
      const radBg = ctx.createRadialGradient(
        width * 0.5, height * 0.5, 0,
        width * 0.5, height * 0.5, Math.hypot(width, height) * 0.6
      );
      radBg.addColorStop(0, BGStudio.Palettes.lerpColor(colors[0], colors[1], 0.5));
      radBg.addColorStop(1, colors[0]);
      ctx.fillStyle = radBg;
      ctx.fillRect(0, 0, width, height);

      const mode = params.mode;
      const density = Math.round(params.density);
      const lineWidth = Math.max(0.5, params.lineWidth * scale);
      const distortion = params.distortion / 100;
      const rotRad = (params.angle * Math.PI) / 180;

      if (mode === 'perspective') {
        this._renderPerspective(ctx, width, height, colors, progress, loopAngle, density, lineWidth, distortion, rotRad, scale);
        return;
      }

      const diag = Math.hypot(width, height) * 1.18;
      const spacing = diag / density;

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(rotRad);

      if (mode === 'wavy') {
        const strokeGrad = ctx.createLinearGradient(-diag * 0.5, -diag * 0.5, diag * 0.5, diag * 0.5);
        strokeGrad.addColorStop(0, hexToRgba(colors[1], 0.55));
        strokeGrad.addColorStop(0.5, hexToRgba(colors[2], 0.85));
        strokeGrad.addColorStop(1, hexToRgba(colors[3], 0.75));

        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = lineWidth;
        const amp = spacing * 0.9 * distortion;
        const half = diag * 0.5;
        const segments = 56;

        // Horizontal wavy lines
        for (let i = -density / 2; i <= density / 2; i++) {
          const y0 = i * spacing;
          ctx.beginPath();
          for (let s = 0; s <= segments; s++) {
            const t = s / segments;
            const x = -half + t * diag;
            const wave =
              Math.sin((x / diag) * Math.PI * 4 + phaseOffset + loopAngle) *
              Math.cos((y0 / diag) * Math.PI * 3 - loopAngle) *
              amp;
            const y = y0 + wave;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }

        // Vertical wavy lines
        for (let j = -density / 2; j <= density / 2; j++) {
          const x0 = j * spacing;
          ctx.beginPath();
          for (let s = 0; s <= segments; s++) {
            const t = s / segments;
            const y = -half + t * diag;
            const wave =
              Math.cos((y / diag) * Math.PI * 4 + phaseOffset - loopAngle) *
              Math.sin((x0 / diag) * Math.PI * 3 + loopAngle) *
              amp;
            const x = x0 + wave;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (mode === 'dots') {
        const half = Math.ceil(density / 2);
        const maxR = spacing * 0.34 * (0.5 + lineWidth / (3.0 * scale));
        const shiftAmp = spacing * 0.4 * distortion;

        for (let iy = -half; iy <= half; iy++) {
          for (let ix = -half; ix <= half; ix++) {
            const bx = ix * spacing;
            const by = iy * spacing;
            const nx = (ix / half) * Math.PI * 2;
            const ny = (iy / half) * Math.PI * 2;

            const pulse = 0.5 + 0.5 * Math.sin(nx * 1.2 + ny * 0.8 + phaseOffset + loopAngle);
            const dx = Math.sin(ny + loopAngle) * shiftAmp;
            const dy = Math.cos(nx - loopAngle) * shiftAmp;

            const r = Math.max(1.2 * scale, maxR * (0.22 + 0.78 * pulse));
            const col = samplePalette(colors.slice(1), pulse);

            ctx.fillStyle = hexToRgba(col, 0.35 + 0.65 * pulse);
            ctx.beginPath();
            ctx.arc(bx + dx, by + dy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
    },

    _renderPerspective(ctx, width, height, colors, progress, loopAngle, density, lineWidth, distortion, rotRad, scale) {
      const { hexToRgba } = BGStudio.Palettes;

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(rotRad * 0.25);
      ctx.translate(-width * 0.5, -height * 0.5);

      const horizonY = height * (0.44 + Math.sin(loopAngle) * 0.03 * distortion);
      const vpX = width * (0.5 + Math.cos(loopAngle) * 0.06 * distortion);

      // Horizon atmospheric glow
      const hGlow = ctx.createRadialGradient(vpX, horizonY, 0, vpX, horizonY, width * 0.55);
      hGlow.addColorStop(0, hexToRgba(colors[3], 0.42));
      hGlow.addColorStop(0.45, hexToRgba(colors[2], 0.18));
      hGlow.addColorStop(1, hexToRgba(colors[0], 0));
      ctx.fillStyle = hGlow;
      ctx.fillRect(0, 0, width, height);

      const drawPlane = (isCeiling) => {
        const edgeY = isCeiling ? -height * 0.15 : height * 1.15;
        const spanY = edgeY - horizonY;
        const alphaMul = isCeiling ? 0.42 : 0.92;

        // Vertical perspective rays
        const cols = Math.max(8, Math.round(density * 1.1));
        for (let i = -cols; i <= cols; i++) {
          const frac = i / cols;
          const bottomX = vpX + frac * width * 1.9;
          const grad = ctx.createLinearGradient(vpX, horizonY, bottomX, edgeY);
          grad.addColorStop(0, hexToRgba(colors[3], 0.05 * alphaMul));
          grad.addColorStop(0.35, hexToRgba(colors[2], 0.75 * alphaMul));
          grad.addColorStop(1, hexToRgba(colors[3], 0.95 * alphaMul));

          ctx.strokeStyle = grad;
          ctx.lineWidth = lineWidth;
          ctx.beginPath();
          ctx.moveTo(vpX, horizonY);
          ctx.lineTo(bottomX, edgeY);
          ctx.stroke();
        }

        // Horizontal depth lines advancing seamlessly
        const rows = Math.max(6, Math.round(density * 0.7));
        for (let r = 0; r < rows; r++) {
          const t = (r + progress) / rows;
          const depth = Math.pow(t, 2.35);
          const y = horizonY + depth * spanY;
          const alpha = Math.min(1, t * 1.3) * alphaMul;

          ctx.strokeStyle = hexToRgba(colors[2], alpha * 0.85);
          ctx.lineWidth = lineWidth * (0.45 + depth * 1.1);
          ctx.beginPath();
          ctx.moveTo(-width * 0.2, y);
          ctx.lineTo(width * 1.2, y);
          ctx.stroke();
        }
      };

      drawPlane(false);
      drawPlane(true);

      // Crisp horizon line
      const lineGrad = ctx.createLinearGradient(0, horizonY, width, horizonY);
      lineGrad.addColorStop(0, hexToRgba(colors[2], 0));
      lineGrad.addColorStop(0.5, hexToRgba(colors[3], 0.95));
      lineGrad.addColorStop(1, hexToRgba(colors[2], 0));
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = Math.max(1.5, 2.5 * scale);
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();

      ctx.restore();
    }
  };

  BGStudio.generators.push(GridsGenerator);
})(window);
