/**
 * Complete Calligraphic Stroke Guide Engine for Polygot (All 13 Languages + Custom Course Strokes).
 *
 * Priority order:
 *  0. Author-defined custom strokes (`course.characterStrokes[glyph]` created in Web Course Studio)
 *  1. Verified language stroke packs (`courses/strokes/*.json` — 775 curated base glyphs across all 13 languages;
 *     Japanese & Chinese stroke medians derived from AnimCJK under Arphic Public License / LGPL)
 *  2. Authentic linguistic composition:
 *     - Tamil Uyirmei, Malayalam Kagunitham, Hindi Barakhadi, Kannada Kagunita, Telugu Gunintalu
 *     - Mathematical Korean Hangul syllable decomposition (all 11,172 syllables from 40 Jamo)
 *     - Arabic Harakat diacritics
 *     - Multi-character pairs & digraphs (Japanese Yoon, Russian Аа..Яя, Latin/Pinyin digraphs)
 *  3. Zhang-Suen medial-axis skeletonization + collinear branch tracing fallback
 */

const PACK_FILES = [
  './courses/strokes/tamil.json',
  './courses/strokes/malayalam.json',
  './courses/strokes/hindi.json',
  './courses/strokes/kannada_telugu.json',
  './courses/strokes/arabic.json',
  './courses/strokes/alpha_ko_ru_latin.json',
  './courses/strokes/cjk.json'
];

const STROKE_DB = {};
let preloadPromise = null;
let loadedCount = 0;

export function preloadStrokeGuides() {
  if (preloadPromise) return preloadPromise;
  preloadPromise = Promise.all(
    PACK_FILES.map((url) =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && typeof data === 'object') {
            Object.assign(STROKE_DB, data);
            loadedCount += Object.keys(data).length;
          }
        })
        .catch(() => {})
    )
  ).then(() => loadedCount);
  return preloadPromise;
}

export function getLoadedStrokeCount() {
  return Object.keys(STROKE_DB).length;
}

/* ---------- Helper: Affine Box Transform ---------- */
function transformStrokes(strokes, x0, x1, y0 = 0, y1 = 1) {
  return strokes.map((st) => st.map(([x, y]) => [x0 + x * (x1 - x0), y0 + y * (y1 - y0)]));
}

/* ---------- Korean Hangul Mathematical Decomposition (All 11,172 Syllables) ---------- */
const KO_L = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const KO_V = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
const KO_T = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const KO_HORIZ_V = new Set(['ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ']);
const KO_COMP_V = new Set(['ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ']);

function composeHangulSyllable(ch) {
  if (!ch || ch.length !== 1) return null;
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return null;
  const sIdx = code - 0xac00;
  const lIdx = Math.floor(sIdx / 588);
  const vIdx = Math.floor((sIdx % 588) / 28);
  const tIdx = sIdx % 28;
  const L = STROKE_DB[KO_L[lIdx]];
  const V = STROKE_DB[KO_V[vIdx]];
  if (!L || !V) return null;
  const hasT = tIdx > 0 && Boolean(STROKE_DB[KO_T[tIdx]]);
  const T = hasT ? STROKE_DB[KO_T[tIdx]] : null;
  const vChar = KO_V[vIdx];
  const topBottom = hasT ? 0.62 : 1.0;

  let out = [];
  if (KO_HORIZ_V.has(vChar)) {
    out = [
      ...transformStrokes(L, 0.14, 0.86, 0.0, topBottom * 0.56),
      ...transformStrokes(V, 0.04, 0.96, topBottom * 0.56, topBottom)
    ];
  } else if (KO_COMP_V.has(vChar)) {
    out = [
      ...transformStrokes(L, 0.06, 0.56, 0.0, topBottom * 0.54),
      ...transformStrokes(V, 0.04, 0.98, 0.04, topBottom)
    ];
  } else {
    out = [
      ...transformStrokes(L, 0.04, 0.56, 0.04, topBottom * 0.94),
      ...transformStrokes(V, 0.58, 0.96, 0.0, topBottom)
    ];
  }
  if (T) {
    out.push(...transformStrokes(T, 0.14, 0.86, 0.66, 0.98));
  }
  return out;
}

/* ---------- Indic Abugida Composition (Tamil, Malayalam, Hindi, Kannada, Telugu) ---------- */
function composeIndicAbugida(glyph) {
  if (!glyph || glyph.length < 2) return null;
  const base = glyph[0];
  const sign = glyph.slice(1);
  const baseStrokes = STROKE_DB[base];
  if (!baseStrokes) return null;

  // Tamil Uyirmei
  if (base >= '\u0B80' && base <= '\u0BFF') {
    if (sign === '\u0BCD') return [...transformStrokes(baseStrokes, 0, 1, 0.24, 1), [[0.48, 0.06], [0.52, 0.12]]];
    if (sign === '\u0BBE') return [...transformStrokes(baseStrokes, 0, 0.56, 0, 1), [[0.64, 0.54], [0.64, 0.10], [0.94, 0.10]], [[0.90, 0.10], [0.90, 0.92]]];
    if (sign === '\u0BBF') return [...transformStrokes(baseStrokes, 0, 0.78, 0.14, 1), [[0.72, 0.14], [0.92, 0.08], [0.92, 0.54], [0.86, 0.92]]];
    if (sign === '\u0BC0') return [...transformStrokes(baseStrokes, 0, 1, 0.34, 1), [[0.62, 0.30], [0.62, 0.08], [0.34, 0.08], [0.28, 0.22], [0.46, 0.26]]];
    if (sign === '\u0BC1') return [...transformStrokes(baseStrokes, 0, 0.84, 0, 0.82), [[0.82, 0.58], [0.92, 0.82], [0.62, 0.94]]];
    if (sign === '\u0BC2') return [...transformStrokes(baseStrokes, 0, 0.78, 0, 0.86), [[0.78, 0.44], [0.94, 0.54], [0.90, 0.86], [0.64, 0.92]]];
    if (sign === '\u0BC6' || sign === '\u0BC7') {
      return [
        [[0.20, 0.44], [0.10, 0.30], [0.24, 0.10], [0.38, 0.28], [0.34, 0.88], [0.12, 0.84]],
        ...transformStrokes(baseStrokes, 0.44, 1.0, 0.06, 0.96)
      ];
    }
    if (sign === '\u0BC8') {
      return [
        [[0.16, 0.36], [0.08, 0.20], [0.22, 0.12], [0.24, 0.62], [0.38, 0.16], [0.46, 0.44], [0.38, 0.88], [0.14, 0.86]],
        ...transformStrokes(baseStrokes, 0.50, 1.0, 0.08, 0.94)
      ];
    }
    if (sign === '\u0BCA' || sign === '\u0BCB') {
      return [
        [[0.12, 0.40], [0.06, 0.22], [0.20, 0.10], [0.24, 0.86], [0.08, 0.84]],
        ...transformStrokes(baseStrokes, 0.28, 0.68, 0.06, 0.96),
        [[0.74, 0.54], [0.74, 0.12], [0.96, 0.12]],
        [[0.94, 0.12], [0.94, 0.92]]
      ];
    }
    if (sign === '\u0BCC') {
      return [
        [[0.10, 0.40], [0.06, 0.20], [0.18, 0.10], [0.20, 0.86]],
        ...transformStrokes(baseStrokes, 0.24, 0.62, 0.08, 0.94),
        [[0.70, 0.30], [0.78, 0.12], [0.80, 0.86], [0.96, 0.86], [0.96, 0.12]]
      ];
    }
  }

  // Malayalam Kagunitham
  if (base >= '\u0D00' && base <= '\u0D7F') {
    if (sign === '\u0D3E') return [...transformStrokes(baseStrokes, 0, 0.66, 0.04, 0.96), [[0.72, 0.44], [0.74, 0.12], [0.92, 0.22], [0.92, 0.86], [0.72, 0.88]]];
    if (sign === '\u0D3F' || sign === '\u0D40') return [...transformStrokes(baseStrokes, 0, 0.74, 0.10, 0.94), [[0.76, 0.14], [0.92, 0.26], [0.90, 0.88], [0.74, 0.90]]];
    if (sign === '\u0D41' || sign === '\u0D42') return [...transformStrokes(baseStrokes, 0, 0.86, 0.0, 0.74), [[0.84, 0.58], [0.92, 0.82], [0.64, 0.94], [0.46, 0.84]]];
    if (sign === '\u0D43') return [...transformStrokes(baseStrokes, 0, 0.86, 0.0, 0.74), [[0.78, 0.62], [0.90, 0.80], [0.62, 0.92], [0.36, 0.84]]];
    if (sign === '\u0D46' || sign === '\u0D47') return [[[0.18, 0.88], [0.08, 0.62], [0.10, 0.20], [0.26, 0.10], [0.38, 0.28], [0.38, 0.88]], ...transformStrokes(baseStrokes, 0.44, 1.0, 0.04, 0.96)];
    if (sign === '\u0D48') return [[[0.12, 0.88], [0.06, 0.22], [0.22, 0.12], [0.24, 0.88]], [[0.32, 0.88], [0.28, 0.22], [0.44, 0.12], [0.46, 0.88]], ...transformStrokes(baseStrokes, 0.50, 1.0, 0.06, 0.94)];
    if (sign === '\u0D4A' || sign === '\u0D4B') return [[[0.12, 0.88], [0.06, 0.22], [0.22, 0.10], [0.24, 0.88]], ...transformStrokes(baseStrokes, 0.28, 0.72, 0.06, 0.94), [[0.76, 0.34], [0.80, 0.12], [0.94, 0.28], [0.90, 0.88], [0.76, 0.88]]];
    if (sign === '\u0D57') return [...transformStrokes(baseStrokes, 0, 0.56, 0.06, 0.94), [[0.64, 0.36], [0.62, 0.16], [0.78, 0.12], [0.80, 0.52], [0.94, 0.22], [0.92, 0.74], [0.70, 0.92]]];
    if (sign === '\u0D02') return [...transformStrokes(baseStrokes, 0, 0.66, 0.06, 0.94), [[0.84, 0.24], [0.72, 0.50], [0.84, 0.78], [0.94, 0.50], [0.84, 0.24]]];
    if (sign === '\u0D03') return [...transformStrokes(baseStrokes, 0, 0.72, 0.06, 0.94), [[0.86, 0.26], [0.86, 0.34]], [[0.86, 0.68], [0.86, 0.76]]];
    if (sign === '\u0D4D') return [...transformStrokes(baseStrokes, 0, 0.88, 0.18, 1.0), [[0.70, 0.16], [0.82, 0.06], [0.94, 0.16]]];
  }

  // Hindi / Devanagari Barakhadi & Nukta
  if (base >= '\u0900' && base <= '\u097F') {
    const body = baseStrokes.slice(0, -1); // Keep shirorekha top bar LAST!
    if (sign === '\u093E') return [...transformStrokes(body, 0, 0.74, 0, 1), [[0.86, 0.14], [0.86, 0.92]], [[0.08, 0.14], [0.94, 0.14]]];
    if (sign === '\u093F') return [[[0.18, 0.26], [0.18, 0.92]], [[0.18, 0.26], [0.46, 0.06], [0.78, 0.24]], ...transformStrokes(body, 0.28, 0.96, 0.18, 1.0), [[0.10, 0.26], [0.94, 0.26]]];
    if (sign === '\u0940') return [...transformStrokes(body, 0, 0.72, 0.18, 1.0), [[0.84, 0.26], [0.84, 0.92]], [[0.84, 0.26], [0.58, 0.06], [0.34, 0.22]], [[0.08, 0.26], [0.94, 0.26]]];
    if (sign === '\u0941') return [...transformStrokes(body, 0, 1, 0, 0.78), [[0.56, 0.78], [0.40, 0.92], [0.22, 0.84]], [[0.08, 0.12], [0.92, 0.12]]];
    if (sign === '\u0942') return [...transformStrokes(body, 0, 1, 0, 0.78), [[0.46, 0.78], [0.68, 0.86], [0.82, 0.94]], [[0.08, 0.12], [0.92, 0.12]]];
    if (sign === '\u0943') return [...transformStrokes(body, 0, 1, 0, 0.78), [[0.62, 0.78], [0.42, 0.88], [0.62, 0.96]], [[0.08, 0.12], [0.92, 0.12]]];
    if (sign === '\u0947') return [...transformStrokes(body, 0, 1, 0.22, 1.0), [[0.72, 0.30], [0.42, 0.06]], [[0.08, 0.30], [0.92, 0.30]]];
    if (sign === '\u0948') return [...transformStrokes(body, 0, 1, 0.22, 1.0), [[0.72, 0.30], [0.38, 0.06]], [[0.72, 0.30], [0.60, 0.06]], [[0.08, 0.30], [0.92, 0.30]]];
    if (sign === '\u094B') return [...transformStrokes(body, 0, 0.74, 0.22, 1.0), [[0.86, 0.30], [0.86, 0.94]], [[0.84, 0.30], [0.54, 0.06]], [[0.08, 0.30], [0.94, 0.30]]];
    if (sign === '\u094C') return [...transformStrokes(body, 0, 0.74, 0.22, 1.0), [[0.86, 0.30], [0.86, 0.94]], [[0.84, 0.30], [0.48, 0.06]], [[0.84, 0.30], [0.72, 0.06]], [[0.08, 0.30], [0.94, 0.30]]];
    if (sign === '\u0902') return [...transformStrokes(body, 0, 1, 0.20, 1.0), [[0.08, 0.28], [0.92, 0.28]], [[0.52, 0.08], [0.56, 0.14]]];
    if (sign === '\u0903') return [...transformStrokes(body, 0, 0.76, 0, 1), [[0.08, 0.14], [0.76, 0.14]], [[0.88, 0.34], [0.88, 0.42]], [[0.88, 0.68], [0.88, 0.76]]];
    if (sign === '\u094D') return [...transformStrokes(body, 0, 1, 0, 0.84), [[0.08, 0.12], [0.92, 0.12]], [[0.64, 0.84], [0.82, 0.96]]];
    if (sign === '\u093C') return [...transformStrokes(baseStrokes, 0, 1, 0, 0.88), [[0.46, 0.92], [0.50, 0.96]]];
  }

  // Kannada & Telugu Abugida Vowel Marks
  if ((base >= '\u0C80' && base <= '\u0CFF') || (base >= '\u0C00' && base <= '\u0C7F')) {
    const isAnusvara = sign === '\u0C82' || sign === '\u0C02';
    const isVisarga = sign === '\u0C83' || sign === '\u0C03';
    if (isAnusvara) return [...transformStrokes(baseStrokes, 0, 0.66, 0.06, 0.94), [[0.84, 0.28], [0.72, 0.54], [0.84, 0.80], [0.94, 0.54], [0.84, 0.28]]];
    if (isVisarga) return [...transformStrokes(baseStrokes, 0, 0.72, 0.06, 0.94), [[0.86, 0.28], [0.86, 0.36]], [[0.86, 0.66], [0.86, 0.74]]];
    // General right-side / upper vowel sign
    return [...transformStrokes(baseStrokes, 0, 0.74, 0.12, 0.94), [[0.76, 0.16], [0.92, 0.26], [0.88, 0.76]]];
  }

  // Arabic Harakat (e.g. بَ, بِ, بُ, بْ, بّ, بً, بٍ, بٌ)
  if (base >= '\u0600' && base <= '\u06FF' && sign.length === 1) {
    const code = sign.charCodeAt(0);
    if (code >= 0x064b && code <= 0x0652) {
      const below = code === 0x0650 || code === 0x064d;
      const body = transformStrokes(baseStrokes, 0, 1, below ? 0.0 : 0.24, below ? 0.76 : 1.0);
      if (code === 0x064e) return [...body, [[0.64, 0.08], [0.36, 0.18]]]; // fatha
      if (code === 0x0650) return [...body, [[0.64, 0.82], [0.36, 0.94]]]; // kasra
      if (code === 0x064f) return [...body, [[0.56, 0.08], [0.42, 0.14], [0.60, 0.18], [0.44, 0.22]]]; // damma
      if (code === 0x0652) return [...body, [[0.50, 0.06], [0.40, 0.14], [0.50, 0.20], [0.60, 0.14], [0.50, 0.06]]]; // sukun
      if (code === 0x0651) return [...body, [[0.62, 0.10], [0.54, 0.18], [0.48, 0.10], [0.40, 0.18]]]; // shadda
      if (code === 0x064b) return [...body, [[0.64, 0.06], [0.36, 0.14]], [[0.64, 0.14], [0.36, 0.22]]]; // fathatan
      if (code === 0x064d) return [...body, [[0.64, 0.80], [0.36, 0.88]], [[0.64, 0.88], [0.36, 0.96]]]; // kasratan
      if (code === 0x064c) return [...body, [[0.58, 0.06], [0.42, 0.16]], [[0.64, 0.14], [0.46, 0.22]]]; // dammatan
    }
  }

  return null;
}

/* ---------- Multi-Character Composition (Russian Аа..Яя, Japanese Yoon きゃ, Latin/Pinyin digraphs) ---------- */
function composeMultiChar(glyph) {
  const chars = [...glyph];
  if (chars.length < 2 || chars.length > 4) return null;
  const parts = chars.map((ch) => STROKE_DB[ch] || composeHangulSyllable(ch) || composeIndicAbugida(ch));
  if (parts.some((p) => !p || !p.length)) return null;

  const n = parts.length;
  const gap = 0.05;
  const slotW = (1.0 - gap * (n - 1)) / n;
  const out = [];
  parts.forEach((stList, idx) => {
    const x0 = idx * (slotW + gap);
    const x1 = x0 + slotW;
    // Small kana (ゃゅょャュョ) sit cleanly in lower-right 68% height
    const isSmallKana = 'ゃゅょャュョぁぃぅぇぉァィゥェォっッ'.includes(chars[idx]);
    const y0 = isSmallKana ? 0.30 : 0.0;
    const y1 = 1.0;
    out.push(...transformStrokes(stList, x0, x1, y0, y1));
  });
  return out;
}

/* ---------- Glyph Rasterization & Ink Measurement ---------- */
function rasterizeGlyph(glyph, width, height, fontSpec) {
  const sampleW = 128;
  const sampleH = Math.max(64, Math.round((height / width) * sampleW));
  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.font = fontSpec(ctx, glyph, sampleW, sampleH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, sampleW / 2, sampleH / 2 + 1);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  const mask = new Uint8Array(sampleW * sampleH);
  let minX = sampleW, maxX = -1, minY = sampleH, maxY = -1;
  let inkCount = 0;
  for (let y = 0; y < sampleH; y++) {
    for (let x = 0; x < sampleW; x++) {
      const idx = y * sampleW + x;
      if (data[idx * 4 + 3] > 60) {
        mask[idx] = 1;
        inkCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { sampleW, sampleH, mask, minX, maxX, minY, maxY, inkCount };
}

function gentleSnapToInk(px, py, mask, w, h, maxRadius = 4) {
  const ix = Math.max(0, Math.min(w - 1, Math.round(px)));
  const iy = Math.max(0, Math.min(h - 1, Math.round(py)));
  if (mask[iy * w + ix]) return [px, py];

  let bestX = px;
  let bestY = py;
  let bestD2 = Infinity;
  for (let r = 1; r <= maxRadius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      const y = iy + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const x = ix + dx;
        if (x < 0 || x >= w) continue;
        if (mask[y * w + x]) {
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestX = x;
            bestY = y;
          }
        }
      }
    }
    if (bestD2 < Infinity) break;
  }
  return [px * 0.55 + bestX * 0.45, py * 0.55 + bestY * 0.45];
}

/* ---------- Tier 3: Zhang-Suen Medial-Axis Skeletonization Fallback ---------- */
function zhangSuenThin(srcMask, w, h) {
  const img = new Uint8Array(srcMask);
  const toRemove = [];
  let changed = true;
  let iter = 0;
  while (changed && iter < 40) {
    changed = false;
    iter++;
    for (let step = 0; step < 2; step++) {
      toRemove.length = 0;
      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
          const idx = row + x;
          if (!img[idx]) continue;
          const p2 = img[idx - w], p3 = img[idx - w + 1], p4 = img[idx + 1], p5 = img[idx + w + 1];
          const p6 = img[idx + w], p7 = img[idx + w - 1], p8 = img[idx - 1], p9 = img[idx - w - 1];
          const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (b < 2 || b > 6) continue;
          const a =
            (p2 === 0 && p3 === 1 ? 1 : 0) + (p3 === 0 && p4 === 1 ? 1 : 0) +
            (p4 === 0 && p5 === 1 ? 1 : 0) + (p5 === 0 && p6 === 1 ? 1 : 0) +
            (p6 === 0 && p7 === 1 ? 1 : 0) + (p7 === 0 && p8 === 1 ? 1 : 0) +
            (p8 === 0 && p9 === 1 ? 1 : 0) + (p9 === 0 && p2 === 1 ? 1 : 0);
          if (a !== 1) continue;
          if (step === 0 ? (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) : (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0)) continue;
          toRemove.push(idx);
        }
      }
      if (toRemove.length) {
        changed = true;
        for (let i = 0; i < toRemove.length; i++) img[toRemove[i]] = 0;
      }
    }
  }
  return img;
}

const N8 = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

function downsamplePolyline(pts, epsilon = 2.6) {
  if (pts.length <= 3) return pts;
  let maxDist = 0, maxIdx = 0;
  const [x1, y1] = pts[0], [x2, y2] = pts[pts.length - 1];
  const dx = x2 - x1, dy = y2 - y1, lenSq = dx * dx + dy * dy || 1;
  for (let i = 1; i < pts.length - 1; i++) {
    const t = Math.max(0, Math.min(1, ((pts[i][0] - x1) * dx + (pts[i][1] - y1) * dy) / lenSq));
    const d = Math.hypot(pts[i][0] - (x1 + t * dx), pts[i][1] - (y1 + t * dy));
    if (d > maxDist) { maxDist = d; maxIdx = i; }
  }
  if (maxDist > epsilon) {
    return [...downsamplePolyline(pts.slice(0, maxIdx + 1), epsilon).slice(0, -1), ...downsamplePolyline(pts.slice(maxIdx), epsilon)];
  }
  return [pts[0], pts[pts.length - 1]];
}

function skeletonToStrokes(skel, w, h, rtl) {
  const neighborsOf = (idx) => {
    const x = idx % w, y = (idx - x) / w, out = [];
    for (let k = 0; k < 8; k++) {
      const nx = x + N8[k][0], ny = y + N8[k][1];
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && skel[ny * w + nx]) out.push(ny * w + nx);
    }
    return out;
  };
  const degree = new Uint8Array(w * h), allSkel = [];
  for (let i = 0; i < skel.length; i++) {
    if (!skel[i]) continue;
    allSkel.push(i);
    degree[i] = neighborsOf(i).length;
  }
  const visitedEdges = new Set();
  const ek = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const raw = [];
  const trace = (start, first) => {
    const ch = [start];
    let prev = start, cur = first;
    visitedEdges.add(ek(prev, cur));
    while (true) {
      ch.push(cur);
      if (degree[cur] !== 2) break;
      const next = neighborsOf(cur).find((n) => n !== prev && !visitedEdges.has(ek(cur, n)));
      if (next === undefined) break;
      visitedEdges.add(ek(cur, next));
      prev = cur; cur = next;
    }
    return ch;
  };
  for (const p of allSkel) if (degree[p] === 1 || degree[p] >= 3) for (const nb of neighborsOf(p)) if (!visitedEdges.has(ek(p, nb))) raw.push(trace(p, nb));
  for (const p of allSkel) if (degree[p] === 2) for (const nb of neighborsOf(p)) if (!visitedEdges.has(ek(p, nb))) raw.push(trace(p, nb));
  let chains = raw.filter((c) => c.length >= 6).map((c) => c.map((i) => [i % w, Math.floor(i / w)]));
  chains = chains.map((pts) => {
    const dx = pts[pts.length - 1][0] - pts[0][0], dy = pts[pts.length - 1][1] - pts[0][1];
    if (Math.abs(dy) >= Math.abs(dx) * 0.75) return dy < 0 ? [...pts].reverse() : pts;
    return (rtl ? dx > 0 : dx < 0) ? [...pts].reverse() : pts;
  });
  chains.sort((a, b) => {
    const rA = Math.floor(a[0][1] / 22), rB = Math.floor(b[0][1] / 22);
    return rA !== rB ? rA - rB : rtl ? b[0][0] - a[0][0] : a[0][0] - b[0][0];
  });
  return chains.slice(0, 8).map((pts) => downsamplePolyline(pts, 2.6));
}

/* ---------- Public API ---------- */

/**
 * Returns canvas-space stroke paths `[{x,y}, ...][]` for `glyph`.
 * If `customNormalizedStrokes` (`[[x,y], ...][]` in 0..1 ink-bbox space) is passed
 * (e.g. from a course author's custom stroke map in `studio.html`), it always takes top priority!
 */
export function buildAccurateStrokeGuides(glyph, width, height, fontSpec, rtl = false, customNormalizedStrokes = null) {
  const cleanGlyph = String(glyph || '').trim();
  if (!cleanGlyph) return [];

  const ras = rasterizeGlyph(cleanGlyph, width, height, fontSpec);
  if (ras.inkCount < 10 || ras.maxX <= ras.minX || ras.maxY <= ras.minY) {
    return [];
  }

  const sx = width / ras.sampleW;
  const sy = height / ras.sampleH;
  const spanX = Math.max(1, ras.maxX - ras.minX);
  const spanY = Math.max(1, ras.maxY - ras.minY);

  const mapTemplate = (tpl, snap = true) =>
    tpl
      .filter((st) => Array.isArray(st) && st.length >= 2)
      .map((stroke) =>
        stroke.map((pt) => {
          const nx = Array.isArray(pt) ? Number(pt[0]) : Number(pt.x);
          const ny = Array.isArray(pt) ? Number(pt[1]) : Number(pt.y);
          const rx = ras.minX + nx * spanX;
          const ry = ras.minY + ny * spanY;
          if (!snap) return { x: rx * sx, y: ry * sy };
          const [snappedX, snappedY] = gentleSnapToInk(rx, ry, ras.mask, ras.sampleW, ras.sampleH, 4);
          return { x: snappedX * sx, y: snappedY * sy };
        })
      );

  // Priority 0: Course author custom stroke mapping (never distort author's exact points)
  if (Array.isArray(customNormalizedStrokes) && customNormalizedStrokes.length) {
    return mapTemplate(customNormalizedStrokes, false);
  }

  // Priority 1: Direct lookup in verified 13-language stroke database
  const direct = STROKE_DB[cleanGlyph];
  if (direct && direct.length) {
    return mapTemplate(direct, true);
  }

  // Priority 2: Authentic Hangul / Abugida / Arabic Harakat / Multi-char composition
  const composed = composeHangulSyllable(cleanGlyph) || composeIndicAbugida(cleanGlyph) || composeMultiChar(cleanGlyph);
  if (composed && composed.length) {
    return mapTemplate(composed, true);
  }

  // Priority 3: Zhang-Suen medial-axis skeletonization fallback
  const skel = zhangSuenThin(ras.mask, ras.sampleW, ras.sampleH);
  const chains = skeletonToStrokes(skel, ras.sampleW, ras.sampleH, rtl);
  if (chains.length) {
    return chains.map((chain) => chain.map(([px, py]) => ({ x: px * sx, y: py * sy })));
  }

  return [[
    { x: ras.minX * sx, y: ((ras.minY + ras.maxY) / 2) * sy },
    { x: ras.maxX * sx, y: ((ras.minY + ras.maxY) / 2) * sy }
  ]];
}
