export const DEFAULT_APP_ICON_ID = 'polygot';

// Blank-center Polygot folded-P badge shell (256x256 quantized RGBA PNG) so custom
// language/symbol icons keep the exact same Polygot gradient, lavender ring, and 3D fold.
const POLYGOT_SHELL_DATA_URL = 'data:image/png;base64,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';

export const APP_ICON_PRESETS = [
  {
    id: 'polygot',
    glyph: 'A文',
    label: 'Polygot',
    isDefault: true,
    customImage: './assets/icons/polygot-icon.svg',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 74,
    bubbleY: 254
  },
  {
    id: 'ml',
    glyph: 'അ',
    label: 'Malayalam',
    fontFamily: "'Noto Sans Malayalam', 'Manjari', 'Noto Sans', sans-serif",
    bubbleFontSize: 66,
    bubbleY: 250
  },
  {
    id: 'en',
    glyph: 'A',
    label: 'English',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 88,
    bubbleY: 260
  },
  {
    id: 'ta',
    glyph: 'அ',
    label: 'Tamil',
    fontFamily: "'Noto Sans Tamil', 'Noto Sans', sans-serif",
    bubbleFontSize: 74,
    bubbleY: 254
  },
  {
    id: 'kn',
    glyph: 'ಅ',
    label: 'Kannada',
    fontFamily: "'Noto Sans Kannada', 'Noto Sans', sans-serif",
    bubbleFontSize: 78,
    bubbleY: 252
  },
  {
    id: 'te',
    glyph: 'అ',
    label: 'Telugu',
    fontFamily: "'Noto Sans Telugu', 'Noto Sans', sans-serif",
    bubbleFontSize: 78,
    bubbleY: 252
  },
  {
    id: 'hi',
    glyph: 'अ',
    label: 'Hindi',
    fontFamily: "'Noto Sans Devanagari', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 256
  },
  {
    id: 'ja',
    glyph: 'あ',
    label: 'Japanese',
    fontFamily: "'Noto Sans CJK JP', 'Hiragino Kaku Gothic ProN', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 258
  },
  {
    id: 'zh',
    glyph: '中',
    label: 'Chinese',
    fontFamily: "'Noto Sans CJK SC', 'PingFang SC', 'Noto Sans', sans-serif",
    bubbleFontSize: 84,
    bubbleY: 258
  },
  {
    id: 'ko',
    glyph: '한',
    label: 'Korean',
    fontFamily: "'Noto Sans CJK KR', 'Apple SD Gothic Neo', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 258
  },
  {
    id: 'ar',
    glyph: 'ع',
    label: 'Arabic',
    fontFamily: "'Noto Sans Arabic', 'Noto Sans', sans-serif",
    bubbleFontSize: 80,
    bubbleY: 242
  },
  {
    id: 'es',
    glyph: 'Ñ',
    label: 'Spanish',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 262
  },
  {
    id: 'fr',
    glyph: 'É',
    label: 'French',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 262
  },
  {
    id: 'ru',
    glyph: 'Я',
    label: 'Russian',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 86,
    bubbleY: 260
  },
  {
    id: 'star',
    glyph: '★',
    label: 'Star',
    fontFamily: "'Noto Sans Symbols 2', 'Noto Sans Symbols', 'DejaVu Sans', sans-serif",
    bubbleFontSize: 90,
    bubbleY: 260
  },
  {
    id: 'diamond',
    glyph: '◆',
    label: 'Diamond',
    fontFamily: "'Noto Sans Symbols 2', 'Noto Sans Symbols', 'DejaVu Sans', sans-serif",
    bubbleFontSize: 88,
    bubbleY: 256
  },
  {
    id: 'triangle',
    glyph: '▲',
    label: 'Triangle',
    fontFamily: "'Noto Sans Symbols 2', 'Noto Sans Symbols', 'DejaVu Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 254
  }
];

const iconUrlCache = new Map();

function getBubbleMetrics(preset) {
  const fSize = Number(preset?.bubbleFontSize) || Math.round((Number(preset?.fontSize) || 220) * 0.36);
  const bY = Number(preset?.bubbleY) || 256;
  return { fontSize: fSize, y: bY, x: 298 };
}

export function syncLanguageAppIcons(languages = []) {
  if (!Array.isArray(languages) || !languages.length) return APP_ICON_PRESETS;
  const symbolIds = new Set(['star', 'diamond', 'triangle']);
  let insertIdx = APP_ICON_PRESETS.findIndex((p) => symbolIds.has(p.id));
  if (insertIdx < 0) insertIdx = APP_ICON_PRESETS.length;

  languages.forEach((lang) => {
    const code = String(lang?.code || '').trim();
    const ic = lang?.icon;
    if (!code || !ic?.glyph) return;
    const existing = APP_ICON_PRESETS.find((p) => p.id === code);
    if (existing) {
      existing.glyph = ic.glyph;
      existing.label = lang.name || existing.label;
      if (ic.fontFamily) existing.fontFamily = ic.fontFamily;
      if (ic.bubbleFontSize) existing.bubbleFontSize = Number(ic.bubbleFontSize);
      if (ic.bubbleY) existing.bubbleY = Number(ic.bubbleY);
      iconUrlCache.delete(code);
    } else {
      APP_ICON_PRESETS.splice(insertIdx, 0, {
        id: code,
        glyph: ic.glyph,
        label: lang.name || code.toUpperCase(),
        fontFamily: ic.fontFamily || "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
        bubbleFontSize: Number(ic.bubbleFontSize) || Math.round((Number(ic.fontSize) || 220) * 0.36),
        bubbleY: Number(ic.bubbleY) || 256
      });
      insertIdx += 1;
    }
  });
  return APP_ICON_PRESETS;
}

export function getAppIconPreset(idOrGlyph) {
  if (!idOrGlyph) return APP_ICON_PRESETS[0];
  const found = APP_ICON_PRESETS.find((p) => p.id === idOrGlyph || p.glyph === idOrGlyph);
  return found || APP_ICON_PRESETS[0];
}

export function findPresetByGlyph(glyph) {
  if (!glyph) return null;
  return APP_ICON_PRESETS.find((p) => p.glyph === glyph) || null;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildAppIconSvg(preset) {
  const p = preset || APP_ICON_PRESETS[0];
  const { fontSize, y, x } = getBubbleMetrics(p);
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
    `  <image href="${POLYGOT_SHELL_DATA_URL}" x="0" y="0" width="512" height="512" />`,
    `  <text x="${x}" y="${y}" text-anchor="middle" fill="#ffffff" font-family="${escapeXml(p.fontFamily)}" font-size="${fontSize}" font-weight="900">${escapeXml(p.glyph)}</text>`,
    '</svg>'
  ].join('\n');
}

export function getAppIconDataUrl(idOrGlyph) {
  const preset = getAppIconPreset(idOrGlyph);
  if (preset.id === DEFAULT_APP_ICON_ID) {
    return './assets/icons/polygot-icon.svg';
  }
  if (iconUrlCache.has(preset.id)) {
    return iconUrlCache.get(preset.id);
  }
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildAppIconSvg(preset))}`;
  iconUrlCache.set(preset.id, url);
  return url;
}

let cachedShellImgPromise = null;
function loadShellImage() {
  if (cachedShellImgPromise) return cachedShellImgPromise;
  cachedShellImgPromise = new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = POLYGOT_SHELL_DATA_URL;
  });
  return cachedShellImgPromise;
}

async function renderIconPngDataUrl(preset, size = 192) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const scale = size / 512;
    ctx.clearRect(0, 0, size, size);

    const shellImg = await loadShellImage();
    if (shellImg) {
      ctx.drawImage(shellImg, 0, 0, size, size);
    } else {
      ctx.beginPath();
      ctx.arc(256 * scale, 256 * scale, 224 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#eab308';
      ctx.fill();
      ctx.lineWidth = 26 * scale;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();
    }

    const { fontSize, y, x } = getBubbleMetrics(preset);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `900 ${Math.round(fontSize * scale)}px ${preset.fontFamily}`;
    ctx.fillText(preset.glyph, x * scale, y * scale);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function applyDocumentAppIcon(idOrGlyph, { syncNative = false } = {}) {
  const preset = getAppIconPreset(idOrGlyph);
  if (typeof document !== 'undefined') {
    const svgHref = getAppIconDataUrl(preset.id);
    let svgLink = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    if (!svgLink) {
      svgLink = document.createElement('link');
      svgLink.rel = 'icon';
      svgLink.type = 'image/svg+xml';
      document.head.appendChild(svgLink);
    }
    svgLink.href = svgHref;

    const pngLink = document.querySelector('link[rel="icon"][type="image/png"]');
    const touchLink = document.querySelector('link[rel="apple-touch-icon"]');
    if (preset.id === DEFAULT_APP_ICON_ID) {
      if (pngLink) pngLink.href = './assets/icons/polygot-192.png';
      if (touchLink) touchLink.href = './assets/icons/polygot-192.png';
    } else {
      renderIconPngDataUrl(preset, 192).then((pngDataUrl) => {
        if (!pngDataUrl) return;
        if (pngLink) pngLink.href = pngDataUrl;
        if (touchLink) touchLink.href = pngDataUrl;
      });
    }
  }

  if (
    syncNative &&
    typeof window !== 'undefined' &&
    window.AndroidAppIcon &&
    typeof window.AndroidAppIcon.setAppIcon === 'function'
  ) {
    try {
      window.AndroidAppIcon.setAppIcon(preset.id);
    } catch {
      // Ignore native bridge error on unsupported launcher
    }
  }
  return preset;
}
