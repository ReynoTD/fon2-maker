(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const WORMHOLE_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_progress;
uniform float u_angle;
uniform vec3 u_colors[4];
uniform float u_seed;
uniform float u_twist;
uniform float u_rings;
uniform float u_depth;
uniform float u_warp;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

void main() {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = v_uv - 0.5;
  p.x *= aspect;

  // Periodic slight center sway (100% seamless loop)
  vec2 center = vec2(
    cos(u_angle + u_seed) * 0.08,
    sin(u_angle + u_seed * 1.3) * 0.06
  ) * u_warp;

  vec2 rel = p - center;
  float r = length(rel);
  float theta = atan(rel.y, rel.x);

  // Tunnel depth coordinate advancing seamlessly by integer cycles
  float z = u_depth / (r + 0.09);
  float flow = z * 0.55 - u_progress * 2.0;

  // Swirling polar warp
  float spiral = theta + z * u_twist * 0.35 + sin(u_angle) * 0.25 * u_warp;

  // Ring bands + radial energy ribs (integer harmonics for seamless wrap)
  float ringWave = 0.5 + 0.5 * sin(flow * TAU * (u_rings * 0.25));
  float radialRibs = 0.5 + 0.5 * cos(spiral * 6.0 + sin(flow * TAU) * 1.4);
  float fineRipple = 0.5 + 0.5 * sin(flow * TAU * (u_rings * 0.5) - spiral * 3.0);

  // Smooth palette blending across bands
  vec3 c1 = mix(u_colors[0], u_colors[1], smoothstep(0.08, 0.92, ringWave));
  vec3 c2 = mix(u_colors[2], u_colors[3], smoothstep(0.15, 0.95, radialRibs));
  vec3 col = mix(c1, c2, 0.42 + 0.48 * fineRipple);

  // Highlight crests
  float crest = pow(ringWave * radialRibs, 2.2);
  col += u_colors[3] * crest * 0.55;

  // Depth fog into the vanishing core so center never aliases
  float coreFade = smoothstep(0.015, 0.32, r);
  vec3 coreGlow = mix(u_colors[0], u_colors[2], 0.35) * 0.35;
  col = mix(coreGlow, col, coreFade);

  // Subtle rim energy at outer tunnel walls
  float outerBoost = smoothstep(0.2, 0.95, r);
  col *= (0.78 + 0.32 * outerBoost);

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  let cachedProg = null;
  let cachedUniforms = null;

  const WormholeGenerator = {
    id: 'wormhole',
    name: 'Wormhole / Vortex',
    engine: 'webgl2',
    controls: [
      { key: 'twist', label: 'Torsión', type: 'range', min: -6.0, max: 6.0, step: 0.2, default: 2.2 },
      { key: 'rings', label: 'Anillos', type: 'range', min: 2, max: 16, step: 1, default: 8 },
      { key: 'depth', label: 'Profundidad', type: 'range', min: 0.4, max: 2.4, step: 0.05, default: 1.15 },
      { key: 'warp', label: 'Oscilación', type: 'range', min: 0.0, max: 1.2, step: 0.05, default: 0.4 }
    ],

    render(gl, state, glUtils) {
      const prog = glUtils.getFullscreenProgram('wormhole', WORMHOLE_FRAG);
      if (prog !== cachedProg) {
        cachedProg = prog;
        cachedUniforms = {
          u_resolution: gl.getUniformLocation(prog, 'u_resolution'),
          u_progress: gl.getUniformLocation(prog, 'u_progress'),
          u_angle: gl.getUniformLocation(prog, 'u_angle'),
          u_colors: gl.getUniformLocation(prog, 'u_colors'),
          u_seed: gl.getUniformLocation(prog, 'u_seed'),
          u_twist: gl.getUniformLocation(prog, 'u_twist'),
          u_rings: gl.getUniformLocation(prog, 'u_rings'),
          u_depth: gl.getUniformLocation(prog, 'u_depth'),
          u_warp: gl.getUniformLocation(prog, 'u_warp')
        };
      }

      const { width, height, colors, progress, seed, params } = state;
      const seedVal = (BGStudio.PRNG.hashString(seed) % 1000) * 0.01;
      const { hexToRgbNorm } = BGStudio.Palettes;

      const colorData = new Float32Array(12);
      for (let i = 0; i < 4; i++) {
        const rgb = hexToRgbNorm(colors[i] || '#000000');
        colorData[i * 3] = rgb[0];
        colorData[i * 3 + 1] = rgb[1];
        colorData[i * 3 + 2] = rgb[2];
      }

      gl.useProgram(prog);
      gl.uniform2f(cachedUniforms.u_resolution, width, height);
      gl.uniform1f(cachedUniforms.u_progress, progress);
      gl.uniform1f(cachedUniforms.u_angle, progress * Math.PI * 2);
      gl.uniform3fv(cachedUniforms.u_colors, colorData);
      gl.uniform1f(cachedUniforms.u_seed, seedVal);
      gl.uniform1f(cachedUniforms.u_twist, params.twist);
      gl.uniform1f(cachedUniforms.u_rings, params.rings);
      gl.uniform1f(cachedUniforms.u_depth, params.depth);
      gl.uniform1f(cachedUniforms.u_warp, params.warp);

      glUtils.drawFullscreen();
    }
  };

  BGStudio.generators.push(WormholeGenerator);
})(window);
