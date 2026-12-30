(function (global) {
  'use strict';

  const BGStudio = (global.BGStudio = global.BGStudio || {});

  function triggerDownload(blobOrUrl, filename) {
    const isBlob = blobOrUrl instanceof Blob;
    const url = isBlob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (isBlob) {
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  }

  function exportPNG(canvas, renderFrameFn, filename) {
    if (typeof renderFrameFn === 'function') {
      renderFrameFn();
    }
    const safeName = filename || `fon2-maker-${Date.now()}.png`;
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (blob) {
          triggerDownload(blob, safeName);
        } else {
          triggerDownload(canvas.toDataURL('image/png'), safeName);
        }
      }, 'image/png');
    } else {
      triggerDownload(canvas.toDataURL('image/png'), safeName);
    }
  }

  function pickSupportedMimeType() {
    if (typeof MediaRecorder === 'undefined') return null;
    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (let i = 0; i < candidates.length; i++) {
      if (MediaRecorder.isTypeSupported(candidates[i])) {
        return candidates[i];
      }
    }
    return '';
  }

  /**
   * Record exactly 1 seamless loop cycle (progress 0.0 -> 1.0) to WebM.
   */
  function recordLoopWebM(options) {
    const {
      canvas,
      durationSec,
      fps = 60,
      filename,
      onRenderProgress,
      onProgress,
      onComplete,
      onError
    } = options;

    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      if (onError) onError(new Error('Tu navegador no soporta MediaRecorder o canvas.captureStream().'));
      return { cancel: function () {} };
    }

    const mimeType = pickSupportedMimeType();
    if (mimeType === null) {
      if (onError) onError(new Error('MediaRecorder no está disponible en este navegador.'));
      return { cancel: function () {} };
    }

    const pixelCount = canvas.width * canvas.height;
    const videoBitsPerSecond = pixelCount > 2500000 ? 30000000 : 16000000;

    let stream;
    let recorder;
    try {
      stream = canvas.captureStream(fps);
      const recOpts = { videoBitsPerSecond };
      if (mimeType) recOpts.mimeType = mimeType;
      recorder = new MediaRecorder(stream, recOpts);
    } catch (err) {
      if (onError) onError(err);
      return { cancel: function () {} };
    }

    const chunks = [];
    let cancelled = false;
    let rafId = null;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    recorder.onerror = (e) => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (onError) onError(e.error || new Error('Error durante la grabación de video.'));
    };

    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (cancelled) return;
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      triggerDownload(blob, filename || `fon2-maker-loop-${Date.now()}.webm`);
      if (onComplete) onComplete(blob);
    };

    // Draw initial frame (progress = 0) before starting recorder
    if (onRenderProgress) onRenderProgress(0, 0);

    const durationMs = Math.max(500, durationSec * 1000);
    const startTime = performance.now();

    recorder.start(250);

    function step(now) {
      if (cancelled) return;
      const elapsed = now - startTime;
      const p = Math.min(1, elapsed / durationMs);

      if (onRenderProgress) onRenderProgress(p >= 1 ? 0 : p, elapsed / 1000);
      if (onProgress) onProgress(p);

      if (elapsed >= durationMs) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(step);
    }

    rafId = requestAnimationFrame(step);

    return {
      cancel() {
        cancelled = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (recorder && recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch (_) {
            // ignore
          }
        }
        if (stream) {
          stream.getTracks().forEach((t) => t.stop());
        }
      }
    };
  }

  BGStudio.Exporter = {
    exportPNG,
    recordLoopWebM
  };
})(window);
