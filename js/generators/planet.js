(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  BGStudio.generators = BGStudio.generators || [];

  const PLANET_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_angle;
uniform vec3 u_colors[4];
uniform float u_seed;
uniform float u_size;
uniform float u_atmosphere;
uniform float u_surface;
uniform float u_lightOrbit;
uniform float u_stars;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = p * 2.05 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = v_uv - 0.5;
  p.x *= aspect;

  // Deep atmospheric space backdrop
  float bgGrad = clamp(v_uv.y * 0.7 + v_uv.x * 0.3, 0.0, 1.0);
  vec3 col = mix(u_colors[0] * 0.75, u_colors[1] * 0.45, bgGrad);

  // Subtle ambient nebula wash
  float neb = fbm(p * 1.8 + vec2(u_seed * 0.13, 0.0) + vec2(cos(u_angle), sin(u_angle)) * 0.12);
  col += mix(u_colors[1], u_colors[2], neb) * smoothstep(0.3, 0.9, neb) * 0.18;

  // Subtle twinkling starfield
  if (u_stars > 0.01) {
    vec2 sg = p * 38.0 + u_seed * 0.7;
    vec2 sid = floor(sg);
    vec2 sf = fract(sg) - 0.5;
    float h = hash21(sid);
    if (h > 0.92) {
      vec2 offset = (vec2(hash21(sid + 11.3), hash21(sid + 29.1)) - 0.5) * 0.65;
      float d = length(sf - offset);
      float twinkle = 0.55 + 0.45 * sin(u_angle + h * 62.8318);
      float star = smoothstep(0.09, 0.01, d) * twinkle * u_stars;
      col += mix(vec3(1.0), u_colors[3], 0.35) * star;
    }
  }

  // Planet center with gentle vertical breathing
  vec2 center = vec2(0.0, sin(u_angle) * 0.015);
  vec2 rel = p - center;
  float r = u_size * 0.58;
  float dist = length(rel);

  // Orbiting light direction (periodic 100% seamless)
  float lightA = u_seed * 0.01 + mix(0.65, u_angle, u_lightOrbit);
  vec3 L = normalize(vec3(cos(lightA) * 0.85, 0.35 + sin(u_angle) * 0.18 * u_lightOrbit, sin(lightA) * 0.65 + 0.45));

  // Outer atmospheric glow / eclipse halo
  float haloDist = max(0.0, dist - r);
  float halo = exp(-haloDist * (5.8 / max(0.25, u_atmosphere))) * u_atmosphere;
  float lightBias = 0.45 + 0.55 * clamp(dot(normalize(vec3(rel, 0.15)), L), -0.2, 1.0);
  col += mix(u_colors[2], u_colors[3], 0.55) * halo * lightBias * 0.85;

  // Sphere surface rendering
  if (dist < r) {
    float z = sqrt(max(0.0, r * r - dist * dist));
    vec3 N = normalize(vec3(rel, z));
    vec3 V = vec3(0.0, 0.0, 1.0);

    // Seamless spherical surface bands/clouds
    float lon = atan(N.x, N.z);
    float lat = asin(clamp(N.y, -1.0, 1.0));
    vec2 surfUV = vec2(
      cos(lon + u_angle) * 1.4 + sin(lon + u_angle) * 0.6,
      lat * 2.6 + u_seed * 0.05
    );
    float pattern = fbm(surfUV * 1.6 + vec2(0.0, sin(lat * 4.0) * 0.35));
    vec3 albedo = mix(u_colors[1], u_colors[2], smoothstep(0.25, 0.78, pattern * u_surface + (1.0 - u_surface) * (0.5 + 0.5 * N.y)));
    albedo = mix(albedo, u_colors[3], smoothstep(0.65, 0.95, pattern) * u_surface * 0.55);

    // Diffuse lighting + soft terminator
    float ndl = dot(N, L);
    float diff = smoothstep(-0.22, 0.95, ndl);
    vec3 shadowCol = u_colors[0] * 0.55;

    // Fresnel rim lighting
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    float rimMask = smoothstep(-0.35, 0.85, ndl);

    // Soft specular highlight
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 28.0) * 0.35;

    vec3 sphereCol = mix(shadowCol, albedo * 1.12, diff);
    sphereCol += mix(u_colors[2], u_colors[3], 0.65) * fresnel * (0.25 + 0.95 * rimMask) * u_atmosphere;
    sphereCol += u_colors[3] * spec;

    // Anti-aliased limb blend
    float aa = smoothstep(r, r - 0.004, dist);
    col = mix(col, sphereCol, aa);
  }

  // Filmic soft tone-map
  col = 1.0 - exp(-col * 1.25);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  let cachedProg = null;
  let cachedUniforms = null;

  const PlanetGenerator = {
    id: 'planet',
    name: 'Planet / 3D Orb',
    engine: 'webgl2',
    controls: [
      { key: 'size', label: 'Tamaño Orbe', type: 'range', min: 0.22, max: 0.78, step: 0.02, default: 0.48 },
      { key: 'atmosphere', label: 'Atmósfera', type: 'range', min: 0.1, max: 1.5, step: 0.05, default: 0.8 },
      { key: 'surface', label: 'Superficie', type: 'range', min: 0.0, max: 1.2, step: 0.05, default: 0.55 },
      { key: 'lightOrbit', label: 'Órbita Luz', type: 'range', min: 0.0, max: 1.0, step: 0.05, default: 0.7 },
      { key: 'stars', label: 'Estrellas', type: 'range', min: 0.0, max: 1.0, step: 0.05, default: 0.5 }
    ],

    render(gl, state, glUtils) {
      const prog = glUtils.getFullscreenProgram('planet', PLANET_FRAG);
      if (prog !== cachedProg) {
        cachedProg = prog;
        cachedUniforms = {
          u_resolution: gl.getUniformLocation(prog, 'u_resolution'),
          u_angle: gl.getUniformLocation(prog, 'u_angle'),
          u_colors: gl.getUniformLocation(prog, 'u_colors'),
          u_seed: gl.getUniformLocation(prog, 'u_seed'),
          u_size: gl.getUniformLocation(prog, 'u_size'),
          u_atmosphere: gl.getUniformLocation(prog, 'u_atmosphere'),
          u_surface: gl.getUniformLocation(prog, 'u_surface'),
          u_lightOrbit: gl.getUniformLocation(prog, 'u_lightOrbit'),
          u_stars: gl.getUniformLocation(prog, 'u_stars')
        };
      }

      const { width, height, colors, progress, seed, params } = state;
      const seedInt = BGStudio.PRNG.hashString(seed) % 10000;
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
      gl.uniform1f(cachedUniforms.u_angle, progress * Math.PI * 2);
      gl.uniform3fv(cachedUniforms.u_colors, colorData);
      gl.uniform1f(cachedUniforms.u_seed, seedInt);
      gl.uniform1f(cachedUniforms.u_size, params.size);
      gl.uniform1f(cachedUniforms.u_atmosphere, params.atmosphere);
      gl.uniform1f(cachedUniforms.u_surface, params.surface);
      gl.uniform1f(cachedUniforms.u_lightOrbit, params.lightOrbit);
      gl.uniform1f(cachedUniforms.u_stars, params.stars);

      glUtils.drawFullscreen();
    }
  };

  BGStudio.generators.push(PlanetGenerator);
})(window);
