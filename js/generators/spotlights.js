(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const SPOTLIGHTS_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_angle;
uniform vec3 u_colors[4];
uniform vec4 u_spots[6]; // xy = base pos, z = phase, w = dir
uniform int u_count;
uniform float u_intensity;
uniform float u_radius;
uniform float u_tilt;

mat2 rot2d(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = v_uv - 0.5;
  p.x *= aspect;

  vec2 rp = rot2d(u_tilt) * p;

  // Deep studio base color
  vec3 col = u_colors[0] * 0.88;

  // Subtle ambient aurora ribbon wave
  float ribbon = sin(rp.x * 2.4 + u_angle) * 0.14 + cos(rp.x * 4.2 - u_angle) * 0.06;

  for (int i = 0; i < 6; i++) {
    if (i >= u_count) break;
    vec4 sp = u_spots[i];
    float dir = sp.w;
    float ph = sp.z;

    vec2 c = sp.xy - 0.5;
    c.x *= aspect;
    c = rot2d(u_tilt) * c;

    // Seamless periodic orbital drift
    c += vec2(
      cos(u_angle * dir + ph) * 0.28 * aspect,
      sin(u_angle * dir + ph * 1.2) * 0.18
    );

    vec2 diff = rp - c;
    // Slightly elongated aurora-style light beam
    diff.y = (diff.y + ribbon * 0.35) * 1.35;
    diff.x *= 0.72;

    float d = length(diff);
    float r = max(0.08, u_radius * (0.75 + 0.35 * sin(ph + u_angle * dir)));
    float glow = exp(-(d * d) / (r * r * 0.55));
    float core = exp(-(d * d) / (r * r * 0.14)) * 0.45;

    // Pick light color from palette accents (colors[1..3])
    vec3 lightCol;
    int ci = i % 3;
    if (ci == 0) lightCol = u_colors[1];
    else if (ci == 1) lightCol = u_colors[2];
    else lightCol = u_colors[3];

    col += lightCol * (glow + core) * u_intensity * 0.65;
  }

  // Soft filmic tone-mapping to prevent harsh clipping on overlapping lights
  col = 1.0 - exp(-col * 1.15);

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  let cachedUniforms = null;
  let cachedProg = null;

  const SpotlightsGenerator = {
    id: 'spotlights',
    name: 'Spotlights / Aurora',
    engine: 'webgl2',
    controls: [
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0.3, max: 2.2, step: 0.05, default: 1.15 },
      { key: 'radius', label: 'Radio Difusión', type: 'range', min: 0.2, max: 1.35, step: 0.05, default: 0.68 },
      { key: 'count', label: 'Focos', type: 'range', min: 2, max: 6, step: 1, default: 4 },
      { key: 'tilt', label: 'Inclinación (°)', type: 'range', min: -90, max: 90, step: 1, default: -18 }
    ],

    render(gl, state, glUtils) {
      const prog = glUtils.getFullscreenProgram('spotlights', SPOTLIGHTS_FRAG);
      if (prog !== cachedProg) {
        cachedProg = prog;
        cachedUniforms = {
          u_resolution: gl.getUniformLocation(prog, 'u_resolution'),
          u_angle: gl.getUniformLocation(prog, 'u_angle'),
          u_colors: gl.getUniformLocation(prog, 'u_colors'),
          u_spots: gl.getUniformLocation(prog, 'u_spots'),
          u_count: gl.getUniformLocation(prog, 'u_count'),
          u_intensity: gl.getUniformLocation(prog, 'u_intensity'),
          u_radius: gl.getUniformLocation(prog, 'u_radius'),
          u_tilt: gl.getUniformLocation(prog, 'u_tilt')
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

      const spotData = new Float32Array(24);
      for (let i = 0; i < 6; i++) {
        spotData[i * 4] = rng.range(0.18, 0.82);
        spotData[i * 4 + 1] = rng.range(0.2, 0.8);
        spotData[i * 4 + 2] = rng.range(0, Math.PI * 2);
        spotData[i * 4 + 3] = i % 2 === 0 ? 1.0 : -1.0;
      }

      gl.useProgram(prog);
      gl.uniform2f(cachedUniforms.u_resolution, width, height);
      gl.uniform1f(cachedUniforms.u_angle, progress * Math.PI * 2);
      gl.uniform3fv(cachedUniforms.u_colors, colorData);
      gl.uniform4fv(cachedUniforms.u_spots, spotData);
      gl.uniform1i(cachedUniforms.u_count, Math.round(params.count));
      gl.uniform1f(cachedUniforms.u_intensity, params.intensity);
      gl.uniform1f(cachedUniforms.u_radius, params.radius);
      gl.uniform1f(cachedUniforms.u_tilt, (params.tilt * Math.PI) / 180);

      glUtils.drawFullscreen();
    }
  };

  BGStudio.generators.push(SpotlightsGenerator);
})(window);
