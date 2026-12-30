(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const MESH_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_angle;
uniform vec3 u_colors[4];
uniform vec4 u_points[6]; // xy = base pos, z = phase, w = dir (+1 or -1)
uniform int u_pointCount;
uniform float u_blend;
uniform float u_warp;
uniform float u_motion;

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = uv - 0.5;
  p.x *= aspect;

  // Periodic organic domain warp (100% seamless loop)
  if (u_warp > 0.001) {
    float wx = sin(p.y * 3.1 + u_angle) * 0.14 + cos((p.x + p.y) * 2.4 - u_angle) * 0.10;
    float wy = cos(p.x * 3.3 - u_angle) * 0.14 + sin((p.x - p.y) * 2.2 + u_angle) * 0.10;
    p += vec2(wx, wy) * u_warp;
  }

  vec3 accum = vec3(0.0);
  float totalW = 0.0;
  float falloff = mix(3.8, 0.9, clamp((u_blend - 0.2) / 2.3, 0.0, 1.0));

  for (int i = 0; i < 6; i++) {
    if (i >= u_pointCount) break;
    vec4 pt = u_points[i];
    float dir = pt.w;
    float ph = pt.z;

    vec2 center = pt.xy - 0.5;
    center.x *= aspect;
    center += vec2(
      cos(u_angle * dir + ph),
      sin(u_angle * dir + ph * 1.37)
    ) * u_motion * vec2(aspect * 0.75, 0.75);

    float d = length(p - center);
    float w = exp(-d * d * falloff) + 0.08 / (d * d + 0.18 * u_blend);

    // Map 6 points cleanly across the 4 palette colors
    vec3 c;
    int ci = i % 4;
    if (ci == 0) c = u_colors[0];
    else if (ci == 1) c = u_colors[1];
    else if (ci == 2) c = u_colors[2];
    else c = u_colors[3];

    accum += c * w;
    totalW += w;
  }

  vec3 col = accum / max(totalW, 0.0001);

  // Subtle depth contrast curve
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  let cachedUniforms = null;
  let cachedProg = null;

  const MeshGenerator = {
    id: 'mesh',
    name: 'Mesh Gradient',
    engine: 'webgl2',
    controls: [
      { key: 'blend', label: 'Suavizado', type: 'range', min: 0.2, max: 2.5, step: 0.05, default: 1.15 },
      { key: 'warp', label: 'Distorsión', type: 'range', min: 0.0, max: 1.5, step: 0.05, default: 0.55 },
      { key: 'motion', label: 'Movimiento', type: 'range', min: 0.04, max: 0.48, step: 0.02, default: 0.24 },
      { key: 'points', label: 'Puntos Color', type: 'range', min: 4, max: 6, step: 1, default: 6 }
    ],

    render(gl, state, glUtils) {
      const prog = glUtils.getFullscreenProgram('mesh', MESH_FRAG);
      if (prog !== cachedProg) {
        cachedProg = prog;
        cachedUniforms = {
          u_resolution: gl.getUniformLocation(prog, 'u_resolution'),
          u_angle: gl.getUniformLocation(prog, 'u_angle'),
          u_colors: gl.getUniformLocation(prog, 'u_colors'),
          u_points: gl.getUniformLocation(prog, 'u_points'),
          u_pointCount: gl.getUniformLocation(prog, 'u_pointCount'),
          u_blend: gl.getUniformLocation(prog, 'u_blend'),
          u_warp: gl.getUniformLocation(prog, 'u_warp'),
          u_motion: gl.getUniformLocation(prog, 'u_motion')
        };
      }

      const { width, height, colors, progress, seed, params } = state;
      const rng = BGStudio.PRNG.createPRNG(seed);
      const { hexToRgbNorm } = BGStudio.Palettes;

      const colorData = new Float32Array(12);
      for (let i = 0; i < 4; i++) {
        const rgb = hexToRgbNorm(colors[i] || '#000000');
        colorData[i * 3] = rgb[0];
        colorData[i * 3 + 1] = rgb[1];
        colorData[i * 3 + 2] = rgb[2];
      }

      const pointData = new Float32Array(24);
      for (let i = 0; i < 6; i++) {
        pointData[i * 4] = rng.range(0.15, 0.85);
        pointData[i * 4 + 1] = rng.range(0.15, 0.85);
        pointData[i * 4 + 2] = rng.range(0, Math.PI * 2);
        pointData[i * 4 + 3] = i % 2 === 0 ? 1.0 : -1.0;
      }

      gl.useProgram(prog);
      gl.uniform2f(cachedUniforms.u_resolution, width, height);
      gl.uniform1f(cachedUniforms.u_angle, progress * Math.PI * 2);
      gl.uniform3fv(cachedUniforms.u_colors, colorData);
      gl.uniform4fv(cachedUniforms.u_points, pointData);
      gl.uniform1i(cachedUniforms.u_pointCount, Math.round(params.points));
      gl.uniform1f(cachedUniforms.u_blend, params.blend);
      gl.uniform1f(cachedUniforms.u_warp, params.warp);
      gl.uniform1f(cachedUniforms.u_motion, params.motion);

      glUtils.drawFullscreen();
    }
  };

  BGStudio.generators.push(MeshGenerator);
})(window);
