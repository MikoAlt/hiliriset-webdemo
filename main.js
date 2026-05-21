const LOADING_OVERLAY = document.getElementById('loading-overlay');
LOADING_OVERLAY.classList.add('show');

let cvReady = false;
let originalMat = null;
let grayMat = null;

function onOpenCvReady() {
  cvReady = true;
  LOADING_OVERLAY.classList.remove('show');
}

const UPLOAD_ZONE = document.getElementById('upload-zone');
const FILE_INPUT = document.getElementById('file-input');
const ALGO_SELECT = document.getElementById('algorithm');
const PARAM1_SLIDER = document.getElementById('param1');
const PARAM2_SLIDER = document.getElementById('param2');
const PARAM1_LABEL = document.getElementById('param1-label');
const PARAM2_LABEL = document.getElementById('param2-label');
const PARAM1_VAL = document.getElementById('param1-val');
const PARAM2_VAL = document.getElementById('param2-val');
const PARAM1_GROUP = document.getElementById('param1-group');
const PARAM2_GROUP = document.getElementById('param2-group');
const RESIZE_TOGGLE = document.getElementById('resize-toggle');
const RESIZE_SCALE = document.getElementById('resize-scale');
const SCALE_LABEL = document.getElementById('scale-label');
const SCALE_VAL = document.getElementById('scale-val');
const PANEL_ENHANCED_HEADER = document.getElementById('panel-enhanced-header');
const PLACEHOLDER_ORIG = document.getElementById('placeholder-orig');
const PLACEHOLDER_ENH = document.getElementById('placeholder-enh');
const CANVAS_ORIG = document.getElementById('canvas-original');
const CANVAS_ENH = document.getElementById('canvas-enhanced');
const CONTROLS_PANEL = document.getElementById('controls-panel');
const INFO_BAR = document.getElementById('info-bar');
const INFO_ORIGINAL = document.getElementById('info-original');
const INFO_WORKING = document.getElementById('info-working');
const INFO_LATENCY = document.getElementById('info-latency');

UPLOAD_ZONE.addEventListener('click', () => FILE_INPUT.click());
UPLOAD_ZONE.addEventListener('dragover', (e) => { e.preventDefault(); UPLOAD_ZONE.classList.add('dragover'); });
UPLOAD_ZONE.addEventListener('dragleave', () => UPLOAD_ZONE.classList.remove('dragover'));
UPLOAD_ZONE.addEventListener('drop', (e) => {
  e.preventDefault();
  UPLOAD_ZONE.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file) loadImage(file);
});
FILE_INPUT.addEventListener('change', () => {
  const file = FILE_INPUT.files[0];
  if (file) loadImage(file);
});

ALGO_SELECT.addEventListener('change', updateUIForAlgorithm);
PARAM1_SLIDER.addEventListener('input', () => { updateParamLabels(); if (grayMat) processImage(); });
PARAM2_SLIDER.addEventListener('input', () => { updateParamLabels(); if (grayMat) processImage(); });
RESIZE_TOGGLE.addEventListener('change', updateResizeUI);
RESIZE_SCALE.addEventListener('input', () => {
  const val = RESIZE_SCALE.value / 100;
  SCALE_LABEL.textContent = val.toFixed(2);
  SCALE_VAL.textContent = val.toFixed(2);
});
RESIZE_SCALE.addEventListener('change', () => { if (originalMat) reprocessFromOriginal(); });

const ALGO_NAMES = ['CLAHE', 'Global Histogram Equalization', 'Gamma Correction', 'Linear Contrast Stretching', 'White Top-Hat'];

function updateUIForAlgorithm() {
  const algo = parseInt(ALGO_SELECT.value);
  updateParamLabels();
  PARAM1_GROUP.style.display = (algo === 0 || algo === 2) ? '' : 'none';
  PARAM2_GROUP.style.display = (algo === 0 || algo === 4) ? '' : 'none';

  if (algo === 0) {
    PARAM1_GROUP.querySelector('label').childNodes[0].textContent = 'Clip Limit ';
    PARAM2_GROUP.querySelector('label').childNodes[0].textContent = 'Grid Size ';
    PARAM1_SLIDER.min = 1; PARAM1_SLIDER.max = 100; PARAM1_SLIDER.value = 10;
    PARAM2_SLIDER.min = 1; PARAM2_SLIDER.max = 32; PARAM2_SLIDER.value = 8;
  } else if (algo === 2) {
    PARAM1_GROUP.querySelector('label').childNodes[0].textContent = 'Gamma ';
    PARAM1_SLIDER.min = 1; PARAM1_SLIDER.max = 100; PARAM1_SLIDER.value = 22;
  } else if (algo === 4) {
    PARAM2_GROUP.querySelector('label').childNodes[0].textContent = 'Kernel Size ';
    PARAM2_SLIDER.min = 1; PARAM2_SLIDER.max = 32; PARAM2_SLIDER.value = 8;
  }

  PANEL_ENHANCED_HEADER.innerHTML = 'Enhanced &mdash; ' + ALGO_NAMES[algo];
  updateParamLabels();
  if (grayMat) processImage();
}

function updateParamLabels() {
  const algo = parseInt(ALGO_SELECT.value);
  if (algo === 0) {
    const clip = PARAM1_SLIDER.value / 10.0;
    PARAM1_LABEL.textContent = clip.toFixed(1);
    PARAM1_VAL.textContent = clip.toFixed(1);
    const gridSize = parseInt(PARAM2_SLIDER.value);
    PARAM2_LABEL.textContent = gridSize;
    PARAM2_VAL.textContent = gridSize;
  } else if (algo === 2) {
    const gamma = PARAM1_SLIDER.value / 10.0;
    PARAM1_LABEL.textContent = gamma.toFixed(1);
    PARAM1_VAL.textContent = gamma.toFixed(1);
  } else if (algo === 4) {
    const ksize = getOddKernelSize(parseInt(PARAM2_SLIDER.value));
    PARAM2_LABEL.textContent = ksize;
    PARAM2_VAL.textContent = ksize;
  }
}

function getOddKernelSize(v) { return v % 2 === 0 ? v + 1 : v; }

function updateResizeUI() {
  const visible = RESIZE_TOGGLE.checked;
  RESIZE_SCALE.style.display = visible ? '' : 'none';
  SCALE_VAL.style.display = visible ? '' : 'none';
}

function applyResize(mat, origW, origH) {
  if (!RESIZE_TOGGLE.checked) return mat;
  const scale = RESIZE_SCALE.value / 100;
  if (scale >= 1.0) return mat;
  const resized = new cv.Mat();
  cv.resize(mat, resized, new cv.Size(0, 0), scale, scale, cv.INTER_AREA);
  mat.delete();
  return resized;
}

function reprocessFromOriginal() {
  if (!originalMat) return;
  if (grayMat && grayMat !== originalMat) grayMat.delete();
  grayMat = applyResize(originalMat.clone(), originalMat.cols, originalMat.rows);
  displayOriginal(grayMat);
  updateInfoBar(originalMat, grayMat);
  processImage();
}

function updateInfoBar(origMat, workMat) {
  INFO_ORIGINAL.textContent = 'Original: ' + origMat.cols + '\u00d7' + origMat.rows + ' px';
  if (origMat.cols !== workMat.cols || origMat.rows !== workMat.rows) {
    INFO_WORKING.textContent = 'Working: ' + workMat.cols + '\u00d7' + workMat.rows + ' px';
  } else {
    INFO_WORKING.textContent = 'Working: ' + workMat.cols + '\u00d7' + workMat.rows + ' px (no resize)';
  }
  INFO_BAR.style.display = 'flex';
}

function finalizeLoad(mat, name) {
  const origW = mat.cols, origH = mat.rows;
  originalMat = mat.clone();

  grayMat = applyResize(mat, origW, origH);

  displayOriginal(grayMat);
  updateInfoBar(originalMat, grayMat);
  processImage();

  UPLOAD_ZONE.classList.add('has-image');
  UPLOAD_ZONE.querySelector('.icon').textContent = '\u2714';
  UPLOAD_ZONE.querySelector('p').textContent = name;
  CONTROLS_PANEL.classList.remove('disabled');
  document.getElementById('btn-download').classList.remove('hidden');
  document.getElementById('btn-drive').classList.remove('hidden');
  PLACEHOLDER_ORIG.style.display = 'none';
  PLACEHOLDER_ENH.style.display = 'none';
}

function loadImage(file) {
  if (!cvReady) { alert('OpenCV.js is still loading. Please wait.'); return; }

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const src = cv.imread(canvas);
      const mat = new cv.Mat();
      cv.cvtColor(src, mat, cv.COLOR_RGBA2GRAY);
      src.delete();

      finalizeLoad(mat, file.name);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function displayOriginal(mat) {
  const displayMat = new cv.Mat();
  cv.cvtColor(mat, displayMat, cv.COLOR_GRAY2RGBA);
  cv.imshow(CANVAS_ORIG, displayMat);
  displayMat.delete();
}

function processImage() {
  if (!grayMat) return;

  const t0 = performance.now();
  const algo = parseInt(ALGO_SELECT.value);
  const enhanced = new cv.Mat();

  try {
    if (algo === 0) {
      const clipLimit = PARAM1_SLIDER.value / 10.0;
      const gridSize = parseInt(PARAM2_SLIDER.value);
      const clahe = new cv.CLAHE(clipLimit, new cv.Size(gridSize, gridSize));
      clahe.apply(grayMat, enhanced);
      clahe.delete();
    } else if (algo === 1) {
      cv.equalizeHist(grayMat, enhanced);
    } else if (algo === 2) {
      const gamma = PARAM1_SLIDER.value / 10.0;
      const lut = new cv.Mat(1, 256, cv.CV_8U);
      for (let i = 0; i < 256; i++) {
        lut.data[i] = Math.round(255 * Math.pow(i / 255, gamma));
      }
      cv.LUT(grayMat, lut, enhanced);
      lut.delete();
    } else if (algo === 3) {
      cv.normalize(grayMat, enhanced, 0, 255, cv.NORM_MINMAX);
    } else if (algo === 4) {
      const ksize = getOddKernelSize(parseInt(PARAM2_SLIDER.value));
      const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(ksize, ksize));
      cv.morphologyEx(grayMat, enhanced, cv.MORPH_TOPHAT, kernel);
      kernel.delete();
    }

    const displayMat = new cv.Mat();
    cv.cvtColor(enhanced, displayMat, cv.COLOR_GRAY2RGBA);
    cv.imshow(CANVAS_ENH, displayMat);
    displayMat.delete();
  } catch (err) {
    console.error('Processing error:', err);
  }

  enhanced.delete();
  const t1 = performance.now();
  INFO_LATENCY.textContent = 'Latency: ' + (t1 - t0).toFixed(1) + ' ms';
}

function downloadImage() {
  const algo = parseInt(ALGO_SELECT.value);
  const algoShort = ['CLAHE', 'GHE', 'Gamma', 'LinearStretch', 'TopHat'][algo];
  let paramStr = '';
  if (algo === 0) {
    const clip = PARAM1_SLIDER.value / 10.0;
    const grid = parseInt(PARAM2_SLIDER.value);
    paramStr = '_clip' + clip.toFixed(1) + '_grid' + grid;
  } else if (algo === 2) {
    paramStr = '_gamma' + (PARAM1_SLIDER.value / 10.0).toFixed(1);
  } else if (algo === 4) {
    paramStr = '_kernel' + getOddKernelSize(parseInt(PARAM2_SLIDER.value));
  }
  const filename = 'NIR_' + algoShort + paramStr + '.png';

  const orig = CANVAS_ORIG;
  const enh = CANVAS_ENH;
  const w = orig.width + enh.width;
  const h = Math.max(orig.height, enh.height);

  const composite = document.createElement('canvas');
  composite.width = w;
  composite.height = h;
  const ctx = composite.getContext('2d');
  ctx.fillStyle = '#0f0f0f';
  ctx.fillRect(0, 0, w, h);

  ctx.drawImage(orig, 0, 0);
  ctx.drawImage(enh, orig.width, 0);

  const algoName = ALGO_NAMES[algo];
  const padding = 16;
  const fontSize = Math.max(14, Math.round(h * 0.03));
  ctx.font = 'bold ' + fontSize + 'px monospace';

  const line1 = algoName;
  let line2 = '';
  if (algo === 0) {
    line2 = 'Clip: ' + (PARAM1_SLIDER.value / 10.0).toFixed(1) + '  Grid: ' + parseInt(PARAM2_SLIDER.value);
  } else if (algo === 2) {
    line2 = 'Gamma: ' + (PARAM1_SLIDER.value / 10.0).toFixed(1);
  } else if (algo === 4) {
    line2 = 'Kernel: ' + getOddKernelSize(parseInt(PARAM2_SLIDER.value));
  }
  const lines = line2 ? [line1, line2] : [line1];
  const lineHeight = fontSize * 1.3;

  const startX = orig.width + padding;
  let textY = padding + fontSize;
  ctx.textBaseline = 'top';

  for (const line of lines) {
    const tm = ctx.measureText(line);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(startX - 4, textY - 2, tm.width + 8, lineHeight);
    ctx.fillStyle = '#00ff88';
    ctx.fillText(line, startX, textY);
    textY += lineHeight;
  }

  const link = document.createElement('a');
  link.download = filename;
  link.href = composite.toDataURL('image/png');
  link.click();
}

const DRIVE_LINK = 'https://drive.google.com/drive/folders/1WoT-3uuRua6dSPvBzjp_J-8IPHZAbLid?usp=sharing'; // TODO: replace with actual Google Drive URL

function openDrive() {
  window.open(DRIVE_LINK, '_blank');
}

function loadDefaultImage() {
  if (!cvReady) { alert('OpenCV.js is still loading. Please wait.'); return; }

  const img = new Image();
  img.onload = function() {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const src = cv.imread(canvas);
    const mat = new cv.Mat();
    cv.cvtColor(src, mat, cv.COLOR_RGBA2GRAY);
    src.delete();

    finalizeLoad(mat, 'C29-H.jpg (default)');
  };
  img.onerror = function() {
    alert('Failed to load C29-H.JPG');
  };
  img.src = 'C29-H.JPG';
}
