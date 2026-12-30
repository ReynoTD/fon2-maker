(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});
  const PRESETS_STORAGE_KEY = 'bgstudio_presets_v1';

  const state = {
    generatorId: 'waves',
    width: 1920,
    height: 1080,
    colors: BGStudio.Palettes.PRESETS[0].colors.slice(),
    seed: 'STUDIO1',
    duration: 6.0,
    speed: 1.0,
    playing: true,
    progress: 0,
    post: {
      grain: 0.18,
      vignette: 0.35,
      glow: 0.25
    },
    paramsByGenerator: {}
  };

  let stageCanvas;
  let glCtx = null;
  let canvas2d;
  let ctx2d;
  let fallback2dCtx = null;

  let isRecording = false;
  let activeRecorder = null;
  let lastFrameTime = performance.now();
  let loopElapsed = 0;
  let fpsFrames = 0;
  let fpsLastCheck = performance.now();
  let toastTimer = null;

  // DOM refs
  const dom = {};

  function getGenerator(id) {
    return (
      BGStudio.generators.find((g) => g.id === id) ||
      BGStudio.generators[0]
    );
  }

  function initGeneratorDefaults() {
    BGStudio.generators.forEach((gen) => {
      if (!state.paramsByGenerator[gen.id]) {
        const defaults = {};
        gen.controls.forEach((ctrl) => {
          defaults[ctrl.key] = ctrl.default;
        });
        state.paramsByGenerator[gen.id] = defaults;
      }
    });
  }

  function showToast(message) {
    if (!dom.statusToast) return;
    dom.statusToast.textContent = message;
    dom.statusToast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.statusToast.classList.add('hidden');
    }, 2400);
  }

  function setCanvasResolution(w, h) {
    state.width = w;
    state.height = h;
    stageCanvas.width = w;
    stageCanvas.height = h;
    canvas2d.width = w;
    canvas2d.height = h;
    if (glCtx) {
      glCtx.ensureSize(w, h);
    }
    dom.metaResolution.textContent = `${w} × ${h}`;
    updateStageAspect();
    renderFrame(state.progress, loopElapsed);
  }

  function updateStageAspect() {
    stageCanvas.style.aspectRatio = `${state.width} / ${state.height}`;
    const isMobile = window.matchMedia('(max-width: 899px)').matches;
    if (isMobile) {
      stageCanvas.style.width = '';
      stageCanvas.style.height = '';
      return;
    }
    const aspect = state.width / state.height;
    if (aspect < 1) {
      stageCanvas.style.height = 'calc(100dvh - 96px)';
      stageCanvas.style.width = 'auto';
    } else {
      stageCanvas.style.width = '100%';
      stageCanvas.style.height = 'auto';
    }
  }

  function renderFrame(progress, timeSec) {
    const gen = getGenerator(state.generatorId);
    if (!gen) return;

    const frameState = {
      width: state.width,
      height: state.height,
      colors: state.colors,
      progress,
      seed: state.seed,
      params: state.paramsByGenerator[gen.id] || {}
    };

    if (glCtx) {
      if (gen.engine === '2d') {
        gen.render(ctx2d, frameState);
        const tex = glCtx.uploadCanvas2D(canvas2d);
        glCtx.renderPostProcess(tex, state.width, state.height, state.post, timeSec);
      } else {
        glCtx.bindSceneFBO(state.width, state.height);
        gen.render(glCtx.gl, frameState, glCtx);
        glCtx.renderPostProcess(glCtx.sceneTexture, state.width, state.height, state.post, timeSec);
      }
    } else if (fallback2dCtx) {
      if (gen.engine === '2d') {
        gen.render(fallback2dCtx, frameState);
      } else {
        fallback2dCtx.fillStyle = '#09090b';
        fallback2dCtx.fillRect(0, 0, state.width, state.height);
        fallback2dCtx.fillStyle = '#a1a1aa';
        fallback2dCtx.font = '28px sans-serif';
        fallback2dCtx.textAlign = 'center';
        fallback2dCtx.fillText('WebGL2 no disponible en este navegador', state.width / 2, state.height / 2);
      }
    }

    if (dom.loopIndicator) {
      dom.loopIndicator.style.width = `${(progress * 100).toFixed(1)}%`;
    }
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (!isRecording) {
      if (state.playing) {
        loopElapsed += dt * state.speed;
        state.progress = ((loopElapsed % state.duration) + state.duration) % state.duration / state.duration;
      }
      renderFrame(state.progress, loopElapsed);
    }

    fpsFrames++;
    if (now - fpsLastCheck >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (now - fpsLastCheck));
      if (dom.fpsCounter) dom.fpsCounter.textContent = `${fps} FPS`;
      fpsFrames = 0;
      fpsLastCheck = now;
    }

    requestAnimationFrame(tick);
  }

  // UI Builders
  function populateGenerators() {
    dom.generatorSelect.innerHTML = '';
    BGStudio.generators.forEach((gen) => {
      const opt = document.createElement('option');
      opt.value = gen.id;
      opt.textContent = `${gen.name} (${gen.engine === 'webgl2' ? 'WebGL2' : 'Canvas 2D'})`;
      dom.generatorSelect.appendChild(opt);
    });
    dom.generatorSelect.value = state.generatorId;
    updateGeneratorMeta();
  }

  function updateGeneratorMeta() {
    const gen = getGenerator(state.generatorId);
    if (!gen) return;
    dom.metaGenerator.textContent = gen.name;
    dom.engineBadge.textContent = gen.engine === 'webgl2' ? 'WebGL2' : '2D';
  }

  function renderDynamicControls() {
    const gen = getGenerator(state.generatorId);
    if (!gen) return;
    const params = state.paramsByGenerator[gen.id];
    dom.dynamicControls.innerHTML = '';

    gen.controls.forEach((ctrl) => {
      const field = document.createElement('div');
      field.className = 'field';

      if (ctrl.type === 'range') {
        const head = document.createElement('div');
        head.className = 'field-head';

        const lbl = document.createElement('label');
        lbl.textContent = ctrl.label;
        const valSpan = document.createElement('span');
        valSpan.className = 'val';
        valSpan.textContent = formatRangeValue(params[ctrl.key], ctrl.step);

        head.appendChild(lbl);
        head.appendChild(valSpan);

        const input = document.createElement('input');
        input.type = 'range';
        input.min = ctrl.min;
        input.max = ctrl.max;
        input.step = ctrl.step;
        input.value = params[ctrl.key];

        input.addEventListener('input', () => {
          const num = parseFloat(input.value);
          params[ctrl.key] = num;
          valSpan.textContent = formatRangeValue(num, ctrl.step);
          if (!state.playing) renderFrame(state.progress, loopElapsed);
        });

        field.appendChild(head);
        field.appendChild(input);
      } else if (ctrl.type === 'select') {
        const lbl = document.createElement('label');
        lbl.textContent = ctrl.label;

        const select = document.createElement('select');
        ctrl.options.forEach((o) => {
          const opt = document.createElement('option');
          opt.value = o.value;
          opt.textContent = o.label;
          select.appendChild(opt);
        });
        select.value = params[ctrl.key];

        select.addEventListener('change', () => {
          params[ctrl.key] = select.value;
          if (!state.playing) renderFrame(state.progress, loopElapsed);
        });

        field.appendChild(lbl);
        field.appendChild(select);
      }

      dom.dynamicControls.appendChild(field);
    });
  }

  function formatRangeValue(val, step) {
    if (step >= 1) return String(Math.round(val));
    if (step >= 0.1) return Number(val).toFixed(1);
    return Number(val).toFixed(2);
  }

  function populatePalettes() {
    dom.palettePresetSelect.innerHTML = '';
    BGStudio.Palettes.PRESETS.forEach((p, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = p.name;
      dom.palettePresetSelect.appendChild(opt);
    });
    syncColorInputs();
  }

  function syncColorInputs() {
    const inputs = dom.colorSwatches.querySelectorAll('input[type="color"]');
    inputs.forEach((inp) => {
      const idx = parseInt(inp.getAttribute('data-color-idx'), 10);
      inp.value = state.colors[idx] || '#000000';
    });
  }

  function syncGlobalControls() {
    dom.generatorSelect.value = state.generatorId;
    dom.resolutionSelect.value = `${state.width}x${state.height}`;
    dom.seedInput.value = state.seed;
    dom.grainRange.value = Math.round(state.post.grain * 100);
    dom.grainVal.textContent = `${Math.round(state.post.grain * 100)}%`;
    dom.vignetteRange.value = Math.round(state.post.vignette * 100);
    dom.vignetteVal.textContent = `${Math.round(state.post.vignette * 100)}%`;
    dom.glowRange.value = Math.round(state.post.glow * 100);
    dom.glowVal.textContent = `${Math.round(state.post.glow * 100)}%`;
    dom.durationRange.value = state.duration;
    dom.durationVal.textContent = `${state.duration.toFixed(1)}s`;
    dom.speedRange.value = state.speed;
    dom.speedVal.textContent = `${state.speed.toFixed(2)}×`;
    dom.playPauseBtn.textContent = state.playing ? 'Pausar Animación' : 'Reanudar Animación';
    if (dom.mobilePlayBtn) {
      dom.mobilePlayBtn.textContent = state.playing ? '⏸' : '▶';
    }
    syncColorInputs();
    updateGeneratorMeta();
    renderDynamicControls();
  }

  // Presets (localStorage)
  function readSavedPresets() {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function writeSavedPresets(list) {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {
      showToast('No se pudo acceder a localStorage');
    }
  }

  function refreshPresetsDropdown(selectedName) {
    const list = readSavedPresets();
    dom.savedPresetsSelect.innerHTML = '';
    if (list.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '-- Sin presets guardados --';
      dom.savedPresetsSelect.appendChild(opt);
      return;
    }
    list.forEach((p, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${p.name} (${p.generatorId})`;
      dom.savedPresetsSelect.appendChild(opt);
      if (selectedName && p.name === selectedName) {
        dom.savedPresetsSelect.value = String(idx);
      }
    });
  }

  function saveCurrentPreset() {
    const name = dom.presetNameInput.value.trim() || `${state.generatorId}-${state.seed}`;
    const list = readSavedPresets().filter((p) => p.name !== name);
    list.unshift({
      name,
      generatorId: state.generatorId,
      width: state.width,
      height: state.height,
      colors: state.colors.slice(),
      seed: state.seed,
      duration: state.duration,
      speed: state.speed,
      post: Object.assign({}, state.post),
      params: Object.assign({}, state.paramsByGenerator[state.generatorId])
    });
    writeSavedPresets(list);
    dom.presetNameInput.value = '';
    refreshPresetsDropdown(name);
    showToast(`Preset "${name}" guardado`);
  }

  function loadSelectedPreset() {
    const idx = parseInt(dom.savedPresetsSelect.value, 10);
    const list = readSavedPresets();
    if (Number.isNaN(idx) || !list[idx]) return;
    const p = list[idx];

    state.generatorId = p.generatorId || 'waves';
    state.colors = Array.isArray(p.colors) && p.colors.length === 4 ? p.colors.slice() : state.colors;
    state.seed = p.seed || state.seed;
    state.duration = p.duration || 6;
    state.speed = p.speed || 1;
    if (p.post) state.post = Object.assign({}, state.post, p.post);
    if (p.params) {
      state.paramsByGenerator[state.generatorId] = Object.assign(
        {},
        state.paramsByGenerator[state.generatorId],
        p.params
      );
    }

    syncGlobalControls();
    setCanvasResolution(p.width || 1920, p.height || 1080);
    showToast(`Preset "${p.name}" cargado`);
  }

  function deleteSelectedPreset() {
    const idx = parseInt(dom.savedPresetsSelect.value, 10);
    const list = readSavedPresets();
    if (Number.isNaN(idx) || !list[idx]) return;
    const removed = list.splice(idx, 1)[0];
    writeSavedPresets(list);
    refreshPresetsDropdown();
    showToast(`Preset "${removed.name}" eliminado`);
  }

  // Recording UI
  function toggleRecording() {
    if (isRecording && activeRecorder) {
      activeRecorder.cancel();
      finishRecordingUI();
      showToast('Grabación cancelada');
      return;
    }

    isRecording = true;
    dom.recordWebmBtn.textContent = 'Cancelar Grabación';
    dom.exportPngBtn.disabled = true;
    dom.recordProgressWrap.classList.remove('hidden');
    dom.recOverlay.classList.remove('hidden');
    dom.recordProgressBar.style.width = '0%';
    dom.recordProgressText.textContent = 'Grabando 0%';

    const filename = `fon2-maker-${state.generatorId}-${state.width}x${state.height}-${state.seed}.webm`;

    activeRecorder = BGStudio.Exporter.recordLoopWebM({
      canvas: stageCanvas,
      durationSec: state.duration,
      fps: 60,
      filename,
      onRenderProgress(p, tSec) {
        renderFrame(p, tSec);
      },
      onProgress(p) {
        const pct = Math.round(p * 100);
        dom.recordProgressBar.style.width = `${pct}%`;
        dom.recordProgressText.textContent = `Grabando ${pct}%`;
      },
      onComplete() {
        finishRecordingUI();
        showToast('Video WebM exportado');
      },
      onError(err) {
        finishRecordingUI();
        showToast(err && err.message ? err.message : 'Error al grabar video');
      }
    });
  }

  function finishRecordingUI() {
    isRecording = false;
    activeRecorder = null;
    dom.recordWebmBtn.textContent = 'Grabar Loop (WebM)';
    dom.exportPngBtn.disabled = false;
    dom.recordProgressWrap.classList.add('hidden');
    dom.recOverlay.classList.add('hidden');
  }

  function bindEvents() {
    dom.generatorSelect.addEventListener('change', () => {
      state.generatorId = dom.generatorSelect.value;
      updateGeneratorMeta();
      renderDynamicControls();
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.resolutionSelect.addEventListener('change', () => {
      const [w, h] = dom.resolutionSelect.value.split('x').map(Number);
      setCanvasResolution(w, h);
    });

    dom.seedInput.addEventListener('input', () => {
      state.seed = dom.seedInput.value || '0';
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.newSeedBtn.addEventListener('click', () => {
      state.seed = BGStudio.PRNG.randomSeedString();
      dom.seedInput.value = state.seed;
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.palettePresetSelect.addEventListener('change', () => {
      const idx = parseInt(dom.palettePresetSelect.value, 10);
      const preset = BGStudio.Palettes.PRESETS[idx];
      if (!preset) return;
      state.colors = preset.colors.slice();
      syncColorInputs();
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.colorSwatches.querySelectorAll('input[type="color"]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.getAttribute('data-color-idx'), 10);
        state.colors[idx] = inp.value;
        if (!state.playing) renderFrame(state.progress, loopElapsed);
      });
    });

    dom.invertPaletteBtn.addEventListener('click', () => {
      state.colors = BGStudio.Palettes.invertPalette(state.colors);
      syncColorInputs();
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.shufflePaletteBtn.addEventListener('click', () => {
      state.colors = BGStudio.Palettes.shufflePalette(state.colors);
      syncColorInputs();
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.grainRange.addEventListener('input', () => {
      const v = parseInt(dom.grainRange.value, 10);
      state.post.grain = v / 100;
      dom.grainVal.textContent = `${v}%`;
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.vignetteRange.addEventListener('input', () => {
      const v = parseInt(dom.vignetteRange.value, 10);
      state.post.vignette = v / 100;
      dom.vignetteVal.textContent = `${v}%`;
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.glowRange.addEventListener('input', () => {
      const v = parseInt(dom.glowRange.value, 10);
      state.post.glow = v / 100;
      dom.glowVal.textContent = `${v}%`;
      if (!state.playing) renderFrame(state.progress, loopElapsed);
    });

    dom.durationRange.addEventListener('input', () => {
      state.duration = parseFloat(dom.durationRange.value);
      dom.durationVal.textContent = `${state.duration.toFixed(1)}s`;
    });

    dom.speedRange.addEventListener('input', () => {
      state.speed = parseFloat(dom.speedRange.value);
      dom.speedVal.textContent = `${state.speed.toFixed(2)}×`;
    });

    dom.playPauseBtn.addEventListener('click', togglePlayPause);

    if (dom.mobilePlayBtn) {
      dom.mobilePlayBtn.addEventListener('click', togglePlayPause);
    }

    if (dom.mobileSeedBtn) {
      dom.mobileSeedBtn.addEventListener('click', () => {
        state.seed = BGStudio.PRNG.randomSeedString();
        dom.seedInput.value = state.seed;
        if (!state.playing) renderFrame(state.progress, loopElapsed);
        showToast(`Semilla: ${state.seed}`);
      });
    }

    if (dom.mobileTabs) {
      const tabBtns = dom.mobileTabs.querySelectorAll('.mobile-tab');
      tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          setActiveMobileTab(btn.getAttribute('data-tab'));
        });
      });
    }

    window.addEventListener('resize', updateStageAspect);

    dom.savePresetBtn.addEventListener('click', saveCurrentPreset);
    dom.loadPresetBtn.addEventListener('click', loadSelectedPreset);
    dom.deletePresetBtn.addEventListener('click', deleteSelectedPreset);

    dom.exportPngBtn.addEventListener('click', () => {
      const filename = `fon2-maker-${state.generatorId}-${state.width}x${state.height}-${state.seed}.png`;
      BGStudio.Exporter.exportPNG(stageCanvas, () => renderFrame(state.progress, loopElapsed), filename);
      showToast(`PNG ${state.width}×${state.height} exportado`);
    });

    dom.recordWebmBtn.addEventListener('click', toggleRecording);

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (isRecording) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        state.seed = BGStudio.PRNG.randomSeedString();
        dom.seedInput.value = state.seed;
        if (!state.playing) renderFrame(state.progress, loopElapsed);
        showToast(`Semilla: ${state.seed}`);
      }
    });
  }

  function setActiveMobileTab(tabKey) {
    if (!dom.mobileTabs) return;
    dom.mobileTabs.querySelectorAll('.mobile-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabKey);
    });
    document.querySelectorAll('.panel[data-tab-panel]').forEach((panel) => {
      panel.classList.toggle('tab-active', panel.getAttribute('data-tab-panel') === tabKey);
    });
    const scrollEl = document.querySelector('.sidebar-scroll');
    if (scrollEl) scrollEl.scrollTop = 0;
  }

  function togglePlayPause() {
    state.playing = !state.playing;
    dom.playPauseBtn.textContent = state.playing ? 'Pausar Animación' : 'Reanudar Animación';
    if (dom.mobilePlayBtn) {
      dom.mobilePlayBtn.textContent = state.playing ? '⏸' : '▶';
    }
  }

  function init() {
    stageCanvas = document.getElementById('stage');
    canvas2d = document.createElement('canvas');
    canvas2d.width = state.width;
    canvas2d.height = state.height;
    ctx2d = canvas2d.getContext('2d');

    glCtx = BGStudio.GLUtils.createContext(stageCanvas);
    if (!glCtx) {
      fallback2dCtx = stageCanvas.getContext('2d');
    }

    dom.generatorSelect = document.getElementById('generatorSelect');
    dom.engineBadge = document.getElementById('engineBadge');
    dom.resolutionSelect = document.getElementById('resolutionSelect');
    dom.seedInput = document.getElementById('seedInput');
    dom.newSeedBtn = document.getElementById('newSeedBtn');
    dom.palettePresetSelect = document.getElementById('palettePresetSelect');
    dom.colorSwatches = document.getElementById('colorSwatches');
    dom.invertPaletteBtn = document.getElementById('invertPaletteBtn');
    dom.shufflePaletteBtn = document.getElementById('shufflePaletteBtn');
    dom.dynamicControls = document.getElementById('dynamicControls');
    dom.grainRange = document.getElementById('grainRange');
    dom.grainVal = document.getElementById('grainVal');
    dom.vignetteRange = document.getElementById('vignetteRange');
    dom.vignetteVal = document.getElementById('vignetteVal');
    dom.glowRange = document.getElementById('glowRange');
    dom.glowVal = document.getElementById('glowVal');
    dom.durationRange = document.getElementById('durationRange');
    dom.durationVal = document.getElementById('durationVal');
    dom.speedRange = document.getElementById('speedRange');
    dom.speedVal = document.getElementById('speedVal');
    dom.playPauseBtn = document.getElementById('playPauseBtn');
    dom.presetNameInput = document.getElementById('presetNameInput');
    dom.savePresetBtn = document.getElementById('savePresetBtn');
    dom.savedPresetsSelect = document.getElementById('savedPresetsSelect');
    dom.loadPresetBtn = document.getElementById('loadPresetBtn');
    dom.deletePresetBtn = document.getElementById('deletePresetBtn');
    dom.exportPngBtn = document.getElementById('exportPngBtn');
    dom.recordWebmBtn = document.getElementById('recordWebmBtn');
    dom.recordProgressWrap = document.getElementById('recordProgressWrap');
    dom.recordProgressBar = document.getElementById('recordProgressBar');
    dom.recordProgressText = document.getElementById('recordProgressText');
    dom.metaGenerator = document.getElementById('metaGenerator');
    dom.metaResolution = document.getElementById('metaResolution');
    dom.loopIndicator = document.getElementById('loopIndicator');
    dom.fpsCounter = document.getElementById('fpsCounter');
    dom.recOverlay = document.getElementById('recOverlay');
    dom.statusToast = document.getElementById('statusToast');
    dom.mobileTabs = document.getElementById('mobileTabs');
    dom.mobilePlayBtn = document.getElementById('mobilePlayBtn');
    dom.mobileSeedBtn = document.getElementById('mobileSeedBtn');

    initGeneratorDefaults();
    populateGenerators();
    populatePalettes();
    syncGlobalControls();
    refreshPresetsDropdown();
    setActiveMobileTab('scene');
    bindEvents();
    setCanvasResolution(state.width, state.height);

    lastFrameTime = performance.now();
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
