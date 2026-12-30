(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});

  const PRESET_PALETTES = [
    {
      id: 'obsidian-violet',
      name: 'Obsidian Violet',
      colors: ['#09090f', '#2e1065', '#7c3aed', '#e879f9']
    },
    {
      id: 'cyber-neon',
      name: 'Cyber Neon',
      colors: ['#050816', '#0f172a', '#06b6d4', '#f43f5e']
    },
    {
      id: 'sunset-cinema',
      name: 'Sunset Cinema',
      colors: ['#140a14', '#6d1d3a', '#ea580c', '#fbbf24']
    },
    {
      id: 'aurora-borealis',
      name: 'Aurora Borealis',
      colors: ['#041118', '#0f3d3e', '#10b981', '#38bdf8']
    },
    {
      id: 'editorial-cream',
      name: 'Editorial Sand',
      colors: ['#1c1917', '#57534e', '#d6b48e', '#f5f0e6']
    },
    {
      id: 'pastel-dream',
      name: 'Pastel Dream',
      colors: ['#1e1b4b', '#818cf8', '#f9a8d4', '#fde68a']
    },
    {
      id: 'cobalt-electric',
      name: 'Cobalt Electric',
      colors: ['#030712', '#1e3a8a', '#2563eb', '#93c5fd']
    },
    {
      id: 'crimson-noir',
      name: 'Crimson Noir',
      colors: ['#0a0507', '#450a0a', '#dc2626', '#fb7185']
    },
    {
      id: 'emerald-luxury',
      name: 'Emerald Studio',
      colors: ['#04100b', '#064e3b', '#059669', '#a7f3d0']
    },
    {
      id: 'monochrome-slate',
      name: 'Monochrome Slate',
      colors: ['#09090b', '#27272a', '#71717a', '#f4f4f5']
    }
  ];

  function hexToRgb(hex) {
    let h = String(hex || '#000000').replace('#', '').trim();
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    const num = parseInt(h, 16);
    if (Number.isNaN(num)) return [0, 0, 0];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function hexToRgbNorm(hex) {
    const [r, g, b] = hexToRgb(hex);
    return [r / 255, g / 255, b / 255];
  }

  function hexToRgba(hex, alpha) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function rgbToHex(r, g, b) {
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return (
      '#' +
      [clamp(r), clamp(g), clamp(b)]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
    );
  }

  function lerpColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return rgbToHex(
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    );
  }

  function samplePalette(colors, t) {
    if (!colors || colors.length === 0) return '#000000';
    if (colors.length === 1) return colors[0];
    const clamped = Math.max(0, Math.min(1, t));
    const scaled = clamped * (colors.length - 1);
    const idx = Math.floor(scaled);
    const frac = scaled - idx;
    const c1 = colors[Math.min(idx, colors.length - 1)];
    const c2 = colors[Math.min(idx + 1, colors.length - 1)];
    return lerpColor(c1, c2, frac);
  }

  function invertPalette(colors) {
    return colors.slice().reverse();
  }

  function shufflePalette(colors) {
    const arr = colors.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  BGStudio.Palettes = {
    PRESETS: PRESET_PALETTES,
    hexToRgb,
    hexToRgbNorm,
    hexToRgba,
    rgbToHex,
    lerpColor,
    samplePalette,
    invertPalette,
    shufflePalette
  };
})(window);
