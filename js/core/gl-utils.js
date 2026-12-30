(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});

  const FULLSCREEN_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 v_uv;
void main() {
  vec2 p = POS[gl_VertexID];
  v_uv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

  const POST_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_grain;
uniform float u_vignette;
uniform float u_glow;
uniform float u_time;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec4 base = texture(u_texture, v_uv);
  vec3 col = base.rgb;

  // Soft radial glow / bloom on bright highlights
  if (u_glow > 0.001) {
    vec2 texel = (1.0 / u_resolution) * (3.5 + u_glow * 8.0);
    vec3 blur = vec3(0.0);
    blur += texture(u_texture, v_uv + vec2(-texel.x, -texel.y)).rgb;
    blur += texture(u_texture, v_uv + vec2( 0.0,     -texel.y)).rgb * 2.0;
    blur += texture(u_texture, v_uv + vec2( texel.x, -texel.y)).rgb;
    blur += texture(u_texture, v_uv + vec2(-texel.x,  0.0    )).rgb * 2.0;
    blur += col * 4.0;
    blur += texture(u_texture, v_uv + vec2( texel.x,  0.0    )).rgb * 2.0;
    blur += texture(u_texture, v_uv + vec2(-texel.x,  texel.y)).rgb;
    blur += texture(u_texture, v_uv + vec2( 0.0,      texel.y)).rgb * 2.0;
    blur += texture(u_texture, v_uv + vec2( texel.x,  texel.y)).rgb;
    blur /= 16.0;

    float luma = dot(blur, vec3(0.2126, 0.7152, 0.0722));
    vec3 bloom = blur * smoothstep(0.25, 0.95, luma);
    col = 1.0 - (1.0 - col) * (1.0 - bloom * u_glow * 0.75);
  }

  // Aspect-aware vignette
  if (u_vignette > 0.001) {
    vec2 uv = v_uv - 0.5;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    uv.x *= mix(1.0, aspect, 0.35);
    float dist = length(uv) * 1.4142;
    float vig = smoothstep(0.35, 1.15, dist);
    col *= mix(1.0, 1.0 - vig * 0.85, u_vignette);
  }

  // Animated film grain (soft luminance-aware)
  if (u_grain > 0.001) {
    vec2 pixel = floor(gl_FragCoord.xy);
    float seed = fract(u_time * 13.37);
    float n = hash12(pixel + vec2(seed * 1000.0, seed * 573.0)) - 0.5;
    float strength = u_grain * 0.22;
    col += n * strength;
  }

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Shader compile error: ' + log);
    }
    return shader;
  }

  function createProgram(gl, vertSrc, fragSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error('Program link error: ' + log);
    }
    return prog;
  }

  function createTexture(gl, width, height) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (width && height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    return tex;
  }

  function createContext(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    if (!gl) return null;

    const vao = gl.createVertexArray();
    const postProgram = createProgram(gl, FULLSCREEN_VERT, POST_FRAG);
    const postUniforms = {
      u_texture: gl.getUniformLocation(postProgram, 'u_texture'),
      u_resolution: gl.getUniformLocation(postProgram, 'u_resolution'),
      u_grain: gl.getUniformLocation(postProgram, 'u_grain'),
      u_vignette: gl.getUniformLocation(postProgram, 'u_vignette'),
      u_glow: gl.getUniformLocation(postProgram, 'u_glow'),
      u_time: gl.getUniformLocation(postProgram, 'u_time')
    };

    const canvas2dTex = createTexture(gl, 2, 2);
    const sceneFbo = gl.createFramebuffer();
    let sceneTex = createTexture(gl, canvas.width || 2, canvas.height || 2);
    let fboWidth = canvas.width || 2;
    let fboHeight = canvas.height || 2;

    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const programCache = new Map();

    function ensureSize(w, h) {
      if (fboWidth === w && fboHeight === h) return;
      fboWidth = w;
      fboHeight = h;
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    function getFullscreenProgram(key, fragSrc) {
      if (programCache.has(key)) return programCache.get(key);
      const prog = createProgram(gl, FULLSCREEN_VERT, fragSrc);
      programCache.set(key, prog);
      return prog;
    }

    function bindSceneFBO(w, h) {
      ensureSize(w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
      gl.viewport(0, 0, w, h);
    }

    function uploadCanvas2D(sourceCanvas) {
      gl.bindTexture(gl.TEXTURE_2D, canvas2dTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return canvas2dTex;
    }

    function drawFullscreen() {
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }

    function renderPostProcess(sourceTex, width, height, postState, timeSec) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(postProgram);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sourceTex);
      gl.uniform1i(postUniforms.u_texture, 0);
      gl.uniform2f(postUniforms.u_resolution, width, height);
      gl.uniform1f(postUniforms.u_grain, postState.grain || 0);
      gl.uniform1f(postUniforms.u_vignette, postState.vignette || 0);
      gl.uniform1f(postUniforms.u_glow, postState.glow || 0);
      gl.uniform1f(postUniforms.u_time, timeSec || 0);

      drawFullscreen();
    }

    return {
      gl,
      get sceneTexture() {
        return sceneTex;
      },
      ensureSize,
      getFullscreenProgram,
      bindSceneFBO,
      uploadCanvas2D,
      drawFullscreen,
      renderPostProcess
    };
  }

  BGStudio.GLUtils = {
    FULLSCREEN_VERT,
    compileShader,
    createProgram,
    createContext
  };
})(window);
