'use strict';

const els = {
  youtubeUrl: document.getElementById('youtubeUrl'),
  clearUrlButton: document.getElementById('clearUrlButton'),
  youtubeStatus: document.getElementById('youtubeStatus'),
  youtubeMeta: document.getElementById('youtubeMeta'),
  videoIdOutput: document.getElementById('videoIdOutput'),
  thumbnailPreview: document.getElementById('thumbnailPreview'),
  videoFile: document.getElementById('videoFile'),
  video: document.getElementById('video'),
  videoStatus: document.getElementById('videoStatus'),
  frameWidth: document.getElementById('frameWidth'),
  columns: document.getElementById('columns'),
  intervalPercent: document.getElementById('intervalPercent'),
  outputFormat: document.getElementById('outputFormat'),
  jpegQuality: document.getElementById('jpegQuality'),
  jpegQualityValue: document.getElementById('jpegQualityValue'),
  jpegQualityField: document.getElementById('jpegQualityField'),
  memoryWarning: document.getElementById('memoryWarning'),
  generateButton: document.getElementById('generateButton'),
  resetButton: document.getElementById('resetButton'),
  progressBar: document.getElementById('progressBar'),
  progressText: document.getElementById('progressText'),
  errorBox: document.getElementById('errorBox'),
  downloadButton: document.getElementById('downloadButton'),
  outputDetails: document.getElementById('outputDetails'),
  contactSheetPreview: document.getElementById('contactSheetPreview'),
  emptyPreview: document.getElementById('emptyPreview'),
  aiPrompt: document.getElementById('aiPrompt'),
  copyPromptButton: document.getElementById('copyPromptButton'),
  copyStatus: document.getElementById('copyStatus')
};

const state = {
  youtubeVideoId: '',
  localVideoUrl: '',
  outputUrl: '',
  outputBlob: null,
  videoReady: false,
  videoFileName: '',
  generating: false
};

const LABEL_HEIGHT = 46;
const SHEET_PADDING = 24;
const FRAME_GAP = 18;
const SAFE_END_OFFSET_SECONDS = 0.1;

function extractYouTubeId(input) {
  const value = input.trim();
  if (!value) return '';

  // Plain 11-character video IDs are accepted as a convenience.
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value;

  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      return cleanVideoId(url.pathname.split('/').filter(Boolean)[0] || '');
    }

    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      if (url.pathname === '/watch') {
        return cleanVideoId(url.searchParams.get('v') || '');
      }

      const parts = url.pathname.split('/').filter(Boolean);
      const supportedPrefixes = new Set(['shorts', 'embed', 'live']);
      if (supportedPrefixes.has(parts[0])) {
        return cleanVideoId(parts[1] || '');
      }
    }
  } catch (error) {
    return '';
  }

  return '';
}

function cleanVideoId(id) {
  const match = String(id).match(/[a-zA-Z0-9_-]{11}/);
  return match ? match[0] : '';
}

function updateYouTubeInfo() {
  const url = els.youtubeUrl.value.trim();
  const videoId = extractYouTubeId(url);
  state.youtubeVideoId = videoId;

  if (!url) {
    els.youtubeStatus.textContent = 'Paste a YouTube watch, youtu.be, Shorts, or embed URL.';
    els.youtubeMeta.classList.add('is-hidden');
  } else if (!videoId) {
    els.youtubeStatus.textContent = 'Invalid or unsupported YouTube URL. Try youtube.com/watch?v=, youtu.be/, youtube.com/shorts/, or youtube.com/embed/.';
    els.youtubeMeta.classList.add('is-hidden');
  } else {
    els.youtubeStatus.textContent = 'YouTube video ID detected. This link is reference-only.';
    els.videoIdOutput.textContent = videoId;
    els.thumbnailPreview.src = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
    els.thumbnailPreview.onerror = () => {
      els.thumbnailPreview.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    };
    els.youtubeMeta.classList.remove('is-hidden');
  }

  updatePrompt();
  updateMemoryWarning();
}

function updatePrompt() {
  const url = els.youtubeUrl.value.trim() || '[insert pasted URL]';
  els.aiPrompt.value = `Analyze this YouTube video contact sheet. The frames are sampled throughout the video and labeled with percentages and timestamps. Based on the visual progression, infer what the video is about and recommend:\n1. 10 clickable YouTube title options\n2. A polished YouTube description\n3. 20–40 relevant YouTube tags\n4. 5 thumbnail text ideas\n5. Any missing context you would need from me\n\nThe YouTube video URL is:\n${url}`;
}

function setError(message) {
  if (!message) {
    els.errorBox.textContent = '';
    els.errorBox.classList.add('is-hidden');
    return;
  }
  els.errorBox.textContent = message;
  els.errorBox.classList.remove('is-hidden');
}

function setProgress(percent, text) {
  els.progressBar.value = Math.max(0, Math.min(100, percent));
  els.progressText.textContent = text;
}

function formatTimestamp(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safeSeconds / 3600);
  const m = Math.floor((safeSeconds % 3600) / 60);
  const s = safeSeconds % 60;
  return [h, m, s].map(part => String(part).padStart(2, '0')).join(':');
}

function getCapturePercentages(interval) {
  const values = [];
  const step = Math.max(1, Number(interval) || 5);

  for (let percent = 0; percent < 100; percent += step) {
    values.push(Math.round(percent * 100) / 100);
  }

  if (values[values.length - 1] !== 100) values.push(100);
  return values;
}

function updateMemoryWarning() {
  const duration = Number.isFinite(els.video.duration) ? els.video.duration : 0;
  const videoWidth = els.video.videoWidth || 16;
  const videoHeight = els.video.videoHeight || 9;
  const frameWidth = clampNumber(els.frameWidth.value, 160, 1920, 640);
  const columns = clampNumber(els.columns.value, 1, 10, 4);
  const interval = clampNumber(els.intervalPercent.value, 1, 50, 5);
  const percentages = getCapturePercentages(interval);
  const scale = frameWidth / videoWidth;
  const frameHeight = Math.max(1, Math.round(videoHeight * scale));
  const rows = Math.ceil(percentages.length / columns);
  const sheetWidth = SHEET_PADDING * 2 + columns * frameWidth + (columns - 1) * FRAME_GAP;
  const sheetHeight = SHEET_PADDING * 2 + rows * (frameHeight + LABEL_HEIGHT) + (rows - 1) * FRAME_GAP;
  const megapixels = (sheetWidth * sheetHeight) / 1_000_000;

  const notes = [];
  if (duration > 60 * 60) {
    notes.push('This looks like a very long video. Frame capture may take a while in the browser.');
  }
  if (megapixels > 60) {
    notes.push(`Estimated output is about ${megapixels.toFixed(1)} megapixels, which may exceed memory limits on some devices. Consider reducing frame width or increasing the interval percentage.`);
  } else if (megapixels > 32) {
    notes.push(`Estimated output is about ${megapixels.toFixed(1)} megapixels. This should work on many desktops, but may be heavy for mobile browsers.`);
  }

  if (notes.length) {
    els.memoryWarning.textContent = notes.join(' ');
    els.memoryWarning.classList.remove('is-hidden');
  } else {
    els.memoryWarning.textContent = '';
    els.memoryWarning.classList.add('is-hidden');
  }
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function resetOutput() {
  if (state.outputUrl) URL.revokeObjectURL(state.outputUrl);
  state.outputUrl = '';
  state.outputBlob = null;
  els.contactSheetPreview.removeAttribute('src');
  els.contactSheetPreview.classList.remove('has-output');
  els.emptyPreview.classList.remove('is-hidden');
  els.downloadButton.removeAttribute('href');
  els.downloadButton.classList.add('button--disabled');
  els.downloadButton.setAttribute('aria-disabled', 'true');
  els.outputDetails.textContent = 'No contact sheet generated yet.';
  setProgress(0, 'Ready.');
  setError('');
}

function handleVideoFileChange() {
  const file = els.videoFile.files && els.videoFile.files[0];
  state.videoReady = false;
  setError('');
  resetOutput();

  if (state.localVideoUrl) URL.revokeObjectURL(state.localVideoUrl);
  state.localVideoUrl = '';
  state.videoFileName = '';
  els.video.classList.remove('has-video');
  els.video.removeAttribute('src');
  els.video.load();

  if (!file) {
    els.videoStatus.textContent = 'No video loaded yet.';
    return;
  }

  if (!file.type.startsWith('video/')) {
    els.videoStatus.textContent = 'The selected file does not look like a video.';
    setError('Unsupported file type. Please choose a browser-supported video file such as MP4, MOV, or WebM.');
    return;
  }

  state.videoFileName = file.name;
  state.localVideoUrl = URL.createObjectURL(file);
  els.video.src = state.localVideoUrl;
  els.video.classList.add('has-video');
  els.videoStatus.textContent = `Loading metadata for ${file.name}...`;
}

function onVideoMetadataLoaded() {
  state.videoReady = true;
  const duration = formatTimestamp(els.video.duration || 0);
  const size = `${els.video.videoWidth || '?'}×${els.video.videoHeight || '?'}`;
  els.videoStatus.textContent = `Loaded ${state.videoFileName || 'video'} • Duration ${duration} • ${size}`;
  updateMemoryWarning();
}

function onVideoError() {
  state.videoReady = false;
  els.videoStatus.textContent = 'Browser could not decode this video file.';
  setError('Browser cannot decode the uploaded file. Try converting it to an H.264 MP4 or another format supported by your browser.');
}

function waitForEvent(target, eventName, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    let timer;
    const cleanup = () => {
      clearTimeout(timer);
      target.removeEventListener(eventName, onEvent);
      target.removeEventListener('error', onError);
    };
    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error(`Video error while waiting for ${eventName}.`));
    };
    timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out while waiting for ${eventName}.`));
    }, timeoutMs);
    target.addEventListener(eventName, onEvent, { once: true });
    target.addEventListener('error', onError, { once: true });
  });
}

async function seekVideoSafely(video, targetTime, percent) {
  const duration = video.duration;
  const safeTarget = percent >= 100 ? Math.max(0, duration - SAFE_END_OFFSET_SECONDS) : Math.min(duration, Math.max(0, targetTime));

  try {
    if (Math.abs(video.currentTime - safeTarget) < 0.025) {
      return safeTarget;
    }
    video.currentTime = safeTarget;
    await waitForEvent(video, 'seeked', 12000);
    return safeTarget;
  } catch (firstError) {
    // Some browsers are fussy near exact endpoints. Retry slightly earlier.
    const fallback = Math.max(0, Math.min(duration - SAFE_END_OFFSET_SECONDS, safeTarget - 0.25));
    if (Math.abs(video.currentTime - fallback) >= 0.025) {
      video.currentTime = fallback;
      await waitForEvent(video, 'seeked', 12000);
    }
    return fallback;
  }
}

function drawFrameToCanvas(video, frameWidth, frameHeight, label) {
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = frameWidth;
  frameCanvas.height = frameHeight + LABEL_HEIGHT;
  const ctx = frameCanvas.getContext('2d');

  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, frameCanvas.width, frameCanvas.height);
  ctx.drawImage(video, 0, 0, frameWidth, frameHeight);

  const gradient = ctx.createLinearGradient(0, frameHeight - 42, 0, frameHeight);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, frameHeight - 42, frameWidth, 42);

  ctx.fillStyle = '#0b101a';
  ctx.fillRect(0, frameHeight, frameWidth, LABEL_HEIGHT);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, frameHeight + 0.5);
  ctx.lineTo(frameWidth, frameHeight + 0.5);
  ctx.stroke();

  ctx.fillStyle = '#f7fbff';
  ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(label.primary, 16, frameHeight + 30);

  ctx.fillStyle = '#aab4c8';
  ctx.font = '600 15px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(label.secondary, frameWidth - 16, frameHeight + 29);
  ctx.textAlign = 'left';

  return frameCanvas;
}

function composeContactSheet(frames, options) {
  const { frameWidth, frameHeight, columns, title } = options;
  const rows = Math.ceil(frames.length / columns);
  const titleHeight = 78;
  const sheetWidth = SHEET_PADDING * 2 + columns * frameWidth + (columns - 1) * FRAME_GAP;
  const sheetHeight = SHEET_PADDING * 2 + titleHeight + rows * (frameHeight + LABEL_HEIGHT) + (rows - 1) * FRAME_GAP;

  const sheet = document.createElement('canvas');
  sheet.width = sheetWidth;
  sheet.height = sheetHeight;
  const ctx = sheet.getContext('2d');

  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, sheetWidth, sheetHeight);

  ctx.fillStyle = '#edf2ff';
  ctx.font = '800 30px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('YouTube Contact Sheet', SHEET_PADDING, 44);
  ctx.fillStyle = '#aab4c8';
  ctx.font = '500 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(title, SHEET_PADDING, 70);

  frames.forEach((frame, index) => {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const x = SHEET_PADDING + col * (frameWidth + FRAME_GAP);
    const y = SHEET_PADDING + titleHeight + row * (frameHeight + LABEL_HEIGHT + FRAME_GAP);
    ctx.drawImage(frame, x, y);
  });

  return sheet;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export the contact sheet. The image may be too large for this browser.'));
    }, type, quality);
  });
}

async function generateContactSheet() {
  if (state.generating) return;
  setError('');
  resetOutput();

  if (!els.videoFile.files || !els.videoFile.files[0]) {
    setError('No video uploaded. Choose a local video file before generating a contact sheet.');
    return;
  }

  if (!state.videoReady || !Number.isFinite(els.video.duration) || els.video.duration <= 0) {
    setError('Video metadata is not ready yet, or this browser cannot read the video duration.');
    return;
  }

  const video = els.video;
  const videoWidth = video.videoWidth;
  const videoHeight = video.videoHeight;
  if (!videoWidth || !videoHeight) {
    setError('Could not read video dimensions. Try another browser-supported video file.');
    return;
  }

  const frameWidth = clampNumber(els.frameWidth.value, 160, 1920, 640);
  const columns = clampNumber(els.columns.value, 1, 10, 4);
  const interval = clampNumber(els.intervalPercent.value, 1, 50, 5);
  const format = els.outputFormat.value;
  const quality = Number(els.jpegQuality.value) || 0.92;
  const percentages = getCapturePercentages(interval);
  const frameHeight = Math.round((videoHeight / videoWidth) * frameWidth);

  els.frameWidth.value = frameWidth;
  els.columns.value = columns;
  els.intervalPercent.value = interval;

  state.generating = true;
  els.generateButton.disabled = true;
  setProgress(0, `Preparing to capture ${percentages.length} frames...`);

  const frames = [];
  const wasPaused = video.paused;
  video.pause();

  try {
    for (let i = 0; i < percentages.length; i += 1) {
      const percent = percentages[i];
      const target = percent >= 100 ? video.duration : (video.duration * percent / 100);
      setProgress((i / percentages.length) * 88, `Seeking to ${percent}%...`);
      const actualTime = await seekVideoSafely(video, target, percent);

      // Give the decoded frame a brief moment to paint on browsers that need it.
      await new Promise(requestAnimationFrame);

      const label = {
        primary: `${percent}% • ${formatTimestamp(actualTime)}`,
        secondary: `Frame ${i + 1} of ${percentages.length}`
      };
      frames.push(drawFrameToCanvas(video, frameWidth, frameHeight, label));
      setProgress(((i + 1) / percentages.length) * 88, `Captured ${i + 1} of ${percentages.length} frames.`);
    }

    setProgress(92, 'Composing final contact sheet...');
    const titleParts = [];
    if (state.youtubeVideoId) titleParts.push(`Video ID: ${state.youtubeVideoId}`);
    if (state.videoFileName) titleParts.push(`Local file: ${state.videoFileName}`);
    titleParts.push(`${percentages.length} frames sampled every ${interval}%`);

    const sheetCanvas = composeContactSheet(frames, {
      frameWidth,
      frameHeight,
      columns,
      title: titleParts.join(' • ')
    });

    setProgress(96, 'Exporting image...');
    const blob = await canvasToBlob(sheetCanvas, format, format === 'image/jpeg' ? quality : undefined);
    const outputUrl = URL.createObjectURL(blob);
    const extension = format === 'image/jpeg' ? 'jpg' : 'png';
    const idPart = state.youtubeVideoId ? `-${state.youtubeVideoId}` : '';
    const filename = `youtube-contact-sheet${idPart}.${extension}`;

    state.outputUrl = outputUrl;
    state.outputBlob = blob;
    els.contactSheetPreview.src = outputUrl;
    els.contactSheetPreview.classList.add('has-output');
    els.emptyPreview.classList.add('is-hidden');
    els.downloadButton.href = outputUrl;
    els.downloadButton.download = filename;
    els.downloadButton.classList.remove('button--disabled');
    els.downloadButton.setAttribute('aria-disabled', 'false');
    els.outputDetails.textContent = `${filename} • ${(blob.size / 1024 / 1024).toFixed(2)} MB • ${sheetCanvas.width}×${sheetCanvas.height}px`;
    setProgress(100, 'Done. Contact sheet is ready to download.');
  } catch (error) {
    console.error(error);
    setError(`Generation failed: ${error.message || 'Unknown seek or export failure.'}`);
    setProgress(0, 'Generation failed.');
  } finally {
    if (!wasPaused) video.pause();
    state.generating = false;
    els.generateButton.disabled = false;
  }
}

async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(els.aiPrompt.value);
    els.copyStatus.textContent = 'Copied.';
  } catch (error) {
    els.aiPrompt.focus();
    els.aiPrompt.select();
    els.copyStatus.textContent = 'Could not copy automatically. Select the text and copy manually.';
  }
  window.setTimeout(() => {
    els.copyStatus.textContent = '';
  }, 3500);
}

function updateFormatControls() {
  const isJpeg = els.outputFormat.value === 'image/jpeg';
  els.jpegQualityField.style.opacity = isJpeg ? '1' : '0.55';
  els.jpegQuality.disabled = !isJpeg;
}

els.youtubeUrl.addEventListener('input', updateYouTubeInfo);
els.clearUrlButton.addEventListener('click', () => {
  els.youtubeUrl.value = '';
  updateYouTubeInfo();
});
els.videoFile.addEventListener('change', handleVideoFileChange);
els.video.addEventListener('loadedmetadata', onVideoMetadataLoaded);
els.video.addEventListener('error', onVideoError);
els.generateButton.addEventListener('click', generateContactSheet);
els.resetButton.addEventListener('click', resetOutput);
els.copyPromptButton.addEventListener('click', copyPrompt);

[els.frameWidth, els.columns, els.intervalPercent].forEach(input => {
  input.addEventListener('input', updateMemoryWarning);
});

els.outputFormat.addEventListener('change', updateFormatControls);
els.jpegQuality.addEventListener('input', () => {
  els.jpegQualityValue.textContent = Number(els.jpegQuality.value).toFixed(2);
});

window.addEventListener('beforeunload', () => {
  if (state.localVideoUrl) URL.revokeObjectURL(state.localVideoUrl);
  if (state.outputUrl) URL.revokeObjectURL(state.outputUrl);
});

updatePrompt();
updateFormatControls();
updateMemoryWarning();
