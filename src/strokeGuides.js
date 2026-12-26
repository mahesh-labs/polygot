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

import { applyScriptOverrides, LIVE_SCRIPT_OVERRIDES_KEY } from './scripts.js';

const PACK_FILES = [
  './courses/strokes/tamil.json',
  './courses/strokes/malayalam.json',
  './courses/strokes/hindi.json',
  './courses/strokes/kannada_telugu.json',
  './courses/strokes/arabic.json',
  './courses/strokes/alpha_ko_ru_latin.json',
  './courses/strokes/cjk.json'
];

// Single shared memory store on globalThis so every importer (app.js, drawboard.js, studio.html)
// ALWAYS sees the exact same live strokes even if a URL ever carries a cache-bust query string!
const _SHARED = (globalThis.__polygotStrokeState = globalThis.__polygotStrokeState || {
  STROKE_DB: {},
  ADMIN_STROKE_OVERRIDES: {},
  LIVE_STROKE_OVERRIDES: {},
  LIVE_PEN_NODES: {},
  LIVE_STROKE_WIDTHS: {},
  LIVE_GUIDE_LINES: {},
  LIVE_AUDIO_INDEX: {},
  LIVE_SYNC_META: {},
  prevLiveOverrideKeys: new Set()
});
if (!_SHARED.LIVE_PEN_NODES) _SHARED.LIVE_PEN_NODES = {};
if (!_SHARED.LIVE_STROKE_WIDTHS) _SHARED.LIVE_STROKE_WIDTHS = {};
if (!_SHARED.LIVE_GUIDE_LINES) _SHARED.LIVE_GUIDE_LINES = {};
if (!_SHARED.LIVE_AUDIO_INDEX) _SHARED.LIVE_AUDIO_INDEX = {};
if (!_SHARED.LIVE_SYNC_META) _SHARED.LIVE_SYNC_META = {};
const STROKE_DB = _SHARED.STROKE_DB;
const ADMIN_STROKE_OVERRIDE_KEY = 'polygot_admin_stroke_overrides_v1';
const LIVE_STROKE_CACHE_KEY = 'polygot_live_stroke_overrides_v1';
const LIVE_PEN_NODES_CACHE_KEY = 'polygot_live_pen_nodes_v1';
const LIVE_WIDTHS_CACHE_KEY = 'polygot_live_stroke_widths_v1';
const LIVE_GUIDELINES_CACHE_KEY = 'polygot_live_guide_lines_v1';
const LIVE_GHOST_IDB_NAME = 'polygot_live_cache_v1';
const LIVE_GHOST_IDB_STORE = 'kv';
const LIVE_GHOST_DATA_KEY = 'ghost_shapes_v1';
const LIVE_GHOST_META_KEY = 'polygot_live_ghost_updated_at_v1';
const LIVE_AUDIO_INDEX_DATA_KEY = 'audio_index_v1';
const LIVE_AUDIO_META_KEY = 'polygot_live_audio_updated_at_v1';
const LIVE_AUDIO_CLIP_IDB_PREFIX = 'audio_clip_v1:';
const _liveAudioBlobUrls = new Map();
let ADMIN_STROKE_OVERRIDES = _SHARED.ADMIN_STROKE_OVERRIDES;
let LIVE_STROKE_OVERRIDES = _SHARED.LIVE_STROKE_OVERRIDES;
let preloadPromise = null;
let liveSyncPromise = null;
let lastLiveSyncAt = 0;
let liveGhostSyncPromise = null;
let liveAudioSyncPromise = null;
let prevLiveOverrideKeys = _SHARED.prevLiveOverrideKeys;
let loadedCount = 0;

try {
  const rp = JSON.parse(localStorage.getItem(LIVE_PEN_NODES_CACHE_KEY) || 'null');
  if (rp && typeof rp === 'object') _SHARED.LIVE_PEN_NODES = rp;
  const rw = JSON.parse(localStorage.getItem(LIVE_WIDTHS_CACHE_KEY) || 'null');
  if (rw && typeof rw === 'object') _SHARED.LIVE_STROKE_WIDTHS = rw;
  const rg = JSON.parse(localStorage.getItem(LIVE_GUIDELINES_CACHE_KEY) || 'null');
  if (rg && typeof rg === 'object') _SHARED.LIVE_GUIDE_LINES = rg;
} catch {}

export function evalCubicBezierPt(p0, c1, c2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p0[0] + 3 * mt2 * t * c1[0] + 3 * mt * t2 * c2[0] + t2 * t * p3[0],
    mt2 * mt * p0[1] + 3 * mt2 * t * c1[1] + 3 * mt * t2 * c2[1] + t2 * t * p3[1]
  ];
}

function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function strictPenNodesMatchStroke(normNodes, stroke, maxTol = 0.015) {
  if (!Array.isArray(normNodes) || normNodes.length < 2 || !Array.isArray(stroke) || stroke.length < 2) return false;
  const p0 = normNodes[0]?.p;
  const p1 = normNodes[normNodes.length - 1]?.p;
  const s0 = stroke[0];
  const s1 = stroke[stroke.length - 1];
  const toXY = (pt) => Array.isArray(pt) ? [Number(pt[0]), Number(pt[1])] : [Number(pt?.x), Number(pt?.y)];
  if (!p0 || !p1 || !s0 || !s1) return false;
  const [np0x, np0y] = toXY(p0);
  const [np1x, np1y] = toXY(p1);
  const [sp0x, sp0y] = toXY(s0);
  const [sp1x, sp1y] = toXY(s1);
  if (![np0x, np0y, np1x, np1y, sp0x, sp0y, sp1x, sp1y].every(Number.isFinite)) return false;
  // Endpoints must match tightly (1.5% of glyph box, not 6%!)
  if (Math.hypot(np0x - sp0x, np0y - sp0y) > maxTol || Math.hypot(np1x - sp1x, np1y - sp1y) > maxTol) return false;
  // Sample the cubic Bézier curve densely and verify EVERY vertex of `stroke` lies close to it
  const dense = [];
  for (let i = 0; i < normNodes.length - 1; i++) {
    const a = normNodes[i];
    const b = normNodes[i + 1];
    if (!a?.p || !b?.p) return false;
    const pa = toXY(a.p);
    const pb = toXY(b.p);
    const c1 = a.hOut ? toXY(a.hOut) : pa;
    const c2 = b.hIn ? toXY(b.hIn) : pb;
    const steps = (!a.hOut && !b.hIn) ? 2 : 12;
    if (i === 0) dense.push(pa);
    for (let s = 1; s <= steps; s++) {
      dense.push(evalCubicBezierPt(pa, c1, c2, pb, s / steps));
    }
  }
  if (dense.length < 2) return false;
  // Check interior stroke vertices against sampled Bézier
  for (let k = 1; k < stroke.length - 1; k++) {
    const [vx, vy] = toXY(stroke[k]);
    if (!Number.isFinite(vx) || !Number.isFinite(vy)) return false;
    let minD = Infinity;
    for (let j = 0; j < dense.length - 1; j++) {
      const d = pointToSegmentDist(vx, vy, dense[j][0], dense[j][1], dense[j + 1][0], dense[j + 1][1]);
      if (d < minD) minD = d;
      if (minD <= maxTol) break;
    }
    if (minD > maxTol) return false;
  }
  // Check Bézier anchor points against stroke polyline (catches extra loops/bulges in penNodes)
  for (let i = 1; i < normNodes.length - 1; i++) {
    const [ax, ay] = toXY(normNodes[i].p);
    let minD = Infinity;
    for (let j = 0; j < stroke.length - 1; j++) {
      const [sAx, sAy] = toXY(stroke[j]);
      const [sBx, sBy] = toXY(stroke[j + 1]);
      const d = pointToSegmentDist(ax, ay, sAx, sAy, sBx, sBy);
      if (d < minD) minD = d;
      if (minD <= maxTol) break;
    }
    if (minD > maxTol) return false;
  }
  return true;
}

export function getLivePenNodes(glyph, strokeIdx = null) {
  const g = String(glyph || '').trim();
  if (!g) return null;
  const map = _SHARED.LIVE_PEN_NODES?.[g];
  if (!map || typeof map !== 'object') return null;
  if (strokeIdx !== null) {
    const hit = map[String(strokeIdx)];
    return Array.isArray(hit) && hit.length >= 2 ? hit : null;
  }
  return map;
}

export function getLiveStrokeWidth(glyph) {
  const g = String(glyph || '').trim();
  if (!g) return 1;
  const w = Number(_SHARED.LIVE_STROKE_WIDTHS?.[g]);
  return Number.isFinite(w) && w > 0 ? Math.max(0.25, Math.min(3.0, w)) : 1;
}

export function getLiveGuideLines(langCode) {
  const lc = String(langCode || '').trim().toLowerCase();
  if (lc && _SHARED.LIVE_GUIDE_LINES?.[lc]) return _SHARED.LIVE_GUIDE_LINES[lc];
  return null;
}

export function getLiveSyncMeta() {
  return { ...(_SHARED.LIVE_SYNC_META || {}) };
}

function openLiveCacheIdb() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(LIVE_GHOST_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LIVE_GHOST_IDB_STORE)) {
          db.createObjectStore(LIVE_GHOST_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbCacheGet(key) {
  const db = await openLiveCacheIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LIVE_GHOST_IDB_STORE, 'readonly');
      const req = tx.objectStore(LIVE_GHOST_IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbCacheSet(key, val) {
  const db = await openLiveCacheIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LIVE_GHOST_IDB_STORE, 'readwrite');
      tx.objectStore(LIVE_GHOST_IDB_STORE).put(val, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function hydrateLiveGhostShapes() {
  try {
    const [cached, cachedAudio] = await Promise.all([
      idbCacheGet(LIVE_GHOST_DATA_KEY),
      idbCacheGet(LIVE_AUDIO_INDEX_DATA_KEY)
    ]);
    if (cachedAudio && typeof cachedAudio === 'object') {
      _SHARED.LIVE_AUDIO_INDEX = cachedAudio;
    }
    if (cached && typeof cached === 'object' && Object.keys(cached).length) {
      globalThis.__polygotGhostShapes = cached;
      return cached;
    }
  } catch {}
  return globalThis.__polygotGhostShapes || {};
}

async function syncLiveAudioIndexFromServer(base, remoteUpdatedAt) {
  if (liveAudioSyncPromise) return liveAudioSyncPromise;
  liveAudioSyncPromise = fetch(`${base}/api/audio-index?t=${Date.now()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store'
  })
    .then((r) => (r.ok ? r.json() : null))
    .then(async (aData) => {
      if (aData?.ok && aData.clips && typeof aData.clips === 'object') {
        _SHARED.LIVE_AUDIO_INDEX = aData.clips;
        await idbCacheSet(LIVE_AUDIO_INDEX_DATA_KEY, aData.clips);
        try {
          if (aData.updatedAt || remoteUpdatedAt) {
            localStorage.setItem(LIVE_AUDIO_META_KEY, String(aData.updatedAt || remoteUpdatedAt));
          }
        } catch {}
        return aData.clips;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      liveAudioSyncPromise = null;
    });
  return liveAudioSyncPromise;
}

export async function tryPlayLiveCloudAudio(text, apiBaseUrl = '', playbackRate = 1) {
  const key = String(text || '').trim().normalize('NFC');
  const base = String(apiBaseUrl || '').replace(/\/+$/, '');
  if (!key || !base) return false;
  const entry = _SHARED.LIVE_AUDIO_INDEX?.[key];
  if (!entry || !entry.id) return false;
  const cacheKey = `${entry.id}:${entry.rev || '1'}`;
  try {
    let url = _liveAudioBlobUrls.get(cacheKey);
    if (!url) {
      let blob = await idbCacheGet(LIVE_AUDIO_CLIP_IDB_PREFIX + cacheKey);
      if (!blob) {
        const res = await fetch(`${base}/api/audio/${encodeURIComponent(entry.id)}?r=${encodeURIComponent(entry.rev || '1')}`);
        if (!res.ok) return false;
        blob = await res.blob();
        if (!blob || blob.size < 100) return false;
        await idbCacheSet(LIVE_AUDIO_CLIP_IDB_PREFIX + cacheKey, blob);
      }
      url = URL.createObjectURL(blob);
      _liveAudioBlobUrls.set(cacheKey, url);
    }
    const el = new Audio(url);
    el.playbackRate = Math.max(0.7, Math.min(1.2, Number(playbackRate) || 1));
    await el.play();
    return true;
  } catch {
    return false;
  }
}

async function syncLiveGhostShapesFromServer(base, remoteUpdatedAt) {
  if (liveGhostSyncPromise) return liveGhostSyncPromise;
  liveGhostSyncPromise = fetch(`${base}/api/ghost-shapes?t=${Date.now()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store'
  })
    .then((r) => (r.ok ? r.json() : null))
    .then(async (gData) => {
      if (gData?.ok && gData.ghostShapes && typeof gData.ghostShapes === 'object') {
        globalThis.__polygotGhostShapes = gData.ghostShapes;
        await idbCacheSet(LIVE_GHOST_DATA_KEY, gData.ghostShapes);
        try {
          if (gData.updatedAt || remoteUpdatedAt) {
            localStorage.setItem(LIVE_GHOST_META_KEY, String(gData.updatedAt || remoteUpdatedAt));
          }
        } catch {}
        return gData.ghostShapes;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      liveGhostSyncPromise = null;
    });
  return liveGhostSyncPromise;
}

export function getLastLiveSyncAt() {
  return lastLiveSyncAt;
}

export function loadLiveStrokeOverrides() {
  try {
    const raw = JSON.parse(localStorage.getItem(LIVE_STROKE_CACHE_KEY) || 'null');
    LIVE_STROKE_OVERRIDES = raw && typeof raw === 'object' ? raw : {};
    _SHARED.LIVE_STROKE_OVERRIDES = LIVE_STROKE_OVERRIDES;
    prevLiveOverrideKeys = new Set(Object.keys(LIVE_STROKE_OVERRIDES));
    _SHARED.prevLiveOverrideKeys = prevLiveOverrideKeys;
  } catch {
    LIVE_STROKE_OVERRIDES = {};
    _SHARED.LIVE_STROKE_OVERRIDES = LIVE_STROKE_OVERRIDES;
  }
  return LIVE_STROKE_OVERRIDES;
}

export async function syncLiveStrokeGuides(apiBaseUrl = '', { force = false, minIntervalMs = 8000, skipGhostHydrate = false, skipAudioHydrate = false } = {}) {
  const base = String(apiBaseUrl || '').replace(/\/+$/, '');
  if (!base || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return LIVE_STROKE_OVERRIDES;
  }
  if (!force && lastLiveSyncAt && Date.now() - lastLiveSyncAt < minIntervalMs) {
    return LIVE_STROKE_OVERRIDES;
  }
  if (liveSyncPromise) return liveSyncPromise;
  liveSyncPromise = fetch(`${base}/api/strokes?t=${Date.now()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store'
  })
    .then((r) => (r.ok ? r.json() : null))
    .then(async (data) => {
      lastLiveSyncAt = Date.now();
      if (data?.ok) {
        _SHARED.LIVE_SYNC_META = {
          updatedAt: data.updatedAt || null,
          count: Number(data.count) || 0,
          ghostUpdatedAt: data.ghostUpdatedAt || null,
          ghostCount: Number(data.ghostCount) || 0,
          audioUpdatedAt: data.audioUpdatedAt || null,
          audioCount: Number(data.audioCount) || 0,
          structureUpdatedAt: data.structureUpdatedAt || null,
          structureVersion: data.structureVersion || null
        };
      }
      if (data?.ok && data.strokes && typeof data.strokes === 'object') {
        prevLiveOverrideKeys.forEach((oldKey) => {
          if (!Object.prototype.hasOwnProperty.call(data.strokes, oldKey)) {
            delete STROKE_DB[oldKey];
          }
        });
        LIVE_STROKE_OVERRIDES = { ...data.strokes };
        _SHARED.LIVE_STROKE_OVERRIDES = LIVE_STROKE_OVERRIDES;
        prevLiveOverrideKeys = new Set(Object.keys(LIVE_STROKE_OVERRIDES));
        _SHARED.prevLiveOverrideKeys = prevLiveOverrideKeys;
        Object.assign(STROKE_DB, LIVE_STROKE_OVERRIDES);
        try {
          if (Object.keys(LIVE_STROKE_OVERRIDES).length) {
            localStorage.setItem(LIVE_STROKE_CACHE_KEY, JSON.stringify(LIVE_STROKE_OVERRIDES));
          } else {
            localStorage.removeItem(LIVE_STROKE_CACHE_KEY);
          }
        } catch {}
      }
      if (data?.ok && data.penNodes && typeof data.penNodes === 'object') {
        _SHARED.LIVE_PEN_NODES = { ...data.penNodes };
        try {
          if (Object.keys(_SHARED.LIVE_PEN_NODES).length) {
            localStorage.setItem(LIVE_PEN_NODES_CACHE_KEY, JSON.stringify(_SHARED.LIVE_PEN_NODES));
          } else {
            localStorage.removeItem(LIVE_PEN_NODES_CACHE_KEY);
          }
        } catch {}
      }
      if (data?.ok && data.strokeWidths && typeof data.strokeWidths === 'object') {
        _SHARED.LIVE_STROKE_WIDTHS = { ...data.strokeWidths };
        try {
          if (Object.keys(_SHARED.LIVE_STROKE_WIDTHS).length) {
            localStorage.setItem(LIVE_WIDTHS_CACHE_KEY, JSON.stringify(_SHARED.LIVE_STROKE_WIDTHS));
          } else {
            localStorage.removeItem(LIVE_WIDTHS_CACHE_KEY);
          }
        } catch {}
      }
      if (data?.ok && data.guideLines && typeof data.guideLines === 'object') {
        _SHARED.LIVE_GUIDE_LINES = { ...data.guideLines };
        try {
          if (Object.keys(_SHARED.LIVE_GUIDE_LINES).length) {
            localStorage.setItem(LIVE_GUIDELINES_CACHE_KEY, JSON.stringify(_SHARED.LIVE_GUIDE_LINES));
          } else {
            localStorage.removeItem(LIVE_GUIDELINES_CACHE_KEY);
          }
        } catch {}
      }
      if (data?.ok && data.scriptOverrides && typeof data.scriptOverrides === 'object') {
        try {
          if (Object.keys(data.scriptOverrides).length) {
            localStorage.setItem(LIVE_SCRIPT_OVERRIDES_KEY, JSON.stringify(data.scriptOverrides));
          } else {
            localStorage.removeItem(LIVE_SCRIPT_OVERRIDES_KEY);
          }
        } catch {}
        applyScriptOverrides(data.scriptOverrides);
      }
      const extras = [];
      if (data?.ok && !skipGhostHydrate && data.ghostUpdatedAt) {
        let cachedTs = '';
        try { cachedTs = localStorage.getItem(LIVE_GHOST_META_KEY) || ''; } catch {}
        const hasMemGhosts = Boolean(globalThis.__polygotGhostShapes && Object.keys(globalThis.__polygotGhostShapes).length);
        if (force || cachedTs !== data.ghostUpdatedAt || !hasMemGhosts) {
          extras.push(syncLiveGhostShapesFromServer(base, data.ghostUpdatedAt));
        }
      }
      if (data?.ok && !skipAudioHydrate && data.audioUpdatedAt) {
        let cachedATs = '';
        try { cachedATs = localStorage.getItem(LIVE_AUDIO_META_KEY) || ''; } catch {}
        const hasMemAudio = Boolean(_SHARED.LIVE_AUDIO_INDEX && Object.keys(_SHARED.LIVE_AUDIO_INDEX).length);
        if (force || cachedATs !== data.audioUpdatedAt || !hasMemAudio) {
          extras.push(syncLiveAudioIndexFromServer(base, data.audioUpdatedAt));
        }
      }
      if (extras.length) await Promise.all(extras);
      if (data?.ok && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        try { window.dispatchEvent(new CustomEvent('polygot:live-sync', { detail: _SHARED.LIVE_SYNC_META })); } catch {}
      }
      return LIVE_STROKE_OVERRIDES;
    })
    .catch(() => LIVE_STROKE_OVERRIDES)
    .finally(() => {
      liveSyncPromise = null;
    });
  return liveSyncPromise;
}

export function loadAdminStrokeOverrides() {
  try {
    const raw = JSON.parse(localStorage.getItem(ADMIN_STROKE_OVERRIDE_KEY) || 'null');
    ADMIN_STROKE_OVERRIDES = raw && typeof raw === 'object' ? raw : {};
    _SHARED.ADMIN_STROKE_OVERRIDES = ADMIN_STROKE_OVERRIDES;
  } catch {
    ADMIN_STROKE_OVERRIDES = {};
    _SHARED.ADMIN_STROKE_OVERRIDES = ADMIN_STROKE_OVERRIDES;
  }
  return ADMIN_STROKE_OVERRIDES;
}

export function saveAdminStrokeOverrides(overrides) {
  ADMIN_STROKE_OVERRIDES = overrides && typeof overrides === 'object' ? { ...overrides } : {};
  _SHARED.ADMIN_STROKE_OVERRIDES = ADMIN_STROKE_OVERRIDES;
  try {
    if (Object.keys(ADMIN_STROKE_OVERRIDES).length) {
      localStorage.setItem(ADMIN_STROKE_OVERRIDE_KEY, JSON.stringify(ADMIN_STROKE_OVERRIDES));
    } else {
      localStorage.removeItem(ADMIN_STROKE_OVERRIDE_KEY);
    }
  } catch {}
  return ADMIN_STROKE_OVERRIDES;
}

export function getRawStrokeDb() {
  return STROKE_DB;
}

loadAdminStrokeOverrides();
loadLiveStrokeOverrides();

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
  ).then(() => {
    if (LIVE_STROKE_OVERRIDES && Object.keys(LIVE_STROKE_OVERRIDES).length) {
      Object.assign(STROKE_DB, LIVE_STROKE_OVERRIDES);
    }
    return loadedCount;
  });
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
      ...transformStrokes(L, 0.16, 0.84, 0.02, topBottom * 0.52),
      ...transformStrokes(V, 0.04, 0.96, topBottom * 0.58, topBottom)
    ];
  } else if (KO_COMP_V.has(vChar)) {
    out = [
      ...transformStrokes(L, 0.08, 0.54, 0.02, topBottom * 0.50),
      ...transformStrokes(V, 0.04, 0.98, 0.04, topBottom)
    ];
  } else {
    out = [
      ...transformStrokes(L, 0.04, 0.54, 0.10, topBottom * 0.86),
      ...transformStrokes(V, 0.60, 0.96, 0.0, topBottom)
    ];
  }
  if (T) {
    out.push(...transformStrokes(T, 0.18, 0.84, 0.66, 0.98));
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

  // Tamil Uyirmei (authentic Tamil Nadu school shapes)
  if (base >= '\u0B80' && base <= '\u0BFF') {
    if (sign === '\u0BCD') return [...transformStrokes(baseStrokes, 0.04, 0.96, 0.28, 1.0), [[0.48, 0.04], [0.54, 0.12]]];
    if (sign === '\u0BBE') return [...transformStrokes(baseStrokes, 0.0, 0.55, 0.02, 0.98), [[0.62, 0.44], [0.62, 0.08], [0.94, 0.08], [0.94, 0.94]]];
    if (sign === '\u0BBF') {
      if (base === 'ட') return [[[0.18, 0.12], [0.18, 0.92], [0.88, 0.92]], [[0.18, 0.12], [0.46, 0.04], [0.56, 0.24], [0.36, 0.34]]];
      return [...transformStrokes(baseStrokes, 0.0, 0.78, 0.14, 0.98), [[0.72, 0.16], [0.88, 0.06], [0.94, 0.36], [0.88, 0.94]]];
    }
    if (sign === '\u0BC0') {
      if (base === 'ட') return [[[0.18, 0.30], [0.18, 0.94], [0.88, 0.94]], [[0.20, 0.28], [0.32, 0.08], [0.56, 0.10], [0.56, 0.28], [0.36, 0.28]]];
      return [...transformStrokes(baseStrokes, 0.02, 0.98, 0.36, 1.0), [[0.62, 0.34], [0.62, 0.10], [0.38, 0.06], [0.30, 0.20], [0.46, 0.26]]];
    }
    if (sign === '\u0BC1') {
      if (base === 'ட') return [[[0.16, 0.06], [0.16, 0.62], [0.74, 0.62]], [[0.74, 0.34], [0.74, 0.88], [0.34, 0.94]]];
      if ('பமயவலளழ'.includes(base)) return [...transformStrokes(baseStrokes, 0.0, 0.88, 0.0, 0.72), [[0.86, 0.68], [0.86, 0.96]]];
      if ('கசதநரறனணஞங'.includes(base)) return [...transformStrokes(baseStrokes, 0.0, 0.80, 0.0, 0.82), [[0.78, 0.56], [0.94, 0.68], [0.88, 0.92], [0.58, 0.94]]];
      return [...transformStrokes(baseStrokes, 0.0, 0.82, 0.0, 0.80), [[0.80, 0.56], [0.94, 0.78], [0.62, 0.94]]];
    }
    if (sign === '\u0BC2') {
      if (base === 'ட') return [[[0.16, 0.06], [0.16, 0.62], [0.72, 0.62]], [[0.72, 0.26], [0.72, 0.92]], [[0.72, 0.58], [0.94, 0.64], [0.88, 0.92], [0.58, 0.94]]];
      if ('பமயவலளழ'.includes(base)) return [...transformStrokes(baseStrokes, 0.0, 0.78, 0.0, 0.72), [[0.76, 0.68], [0.76, 0.94], [0.94, 0.84], [0.90, 0.54]]];
      return [...transformStrokes(baseStrokes, 0.0, 0.72, 0.02, 0.86), [[0.72, 0.50], [0.94, 0.54], [0.90, 0.88], [0.58, 0.94]]];
    }
    if (sign === '\u0BC6') {
      return [
        [[0.22, 0.54], [0.14, 0.42], [0.18, 0.22], [0.30, 0.14], [0.40, 0.30], [0.34, 0.86], [0.10, 0.84]],
        ...transformStrokes(baseStrokes, 0.44, 0.98, 0.06, 0.94)
      ];
    }
    if (sign === '\u0BC7') {
      return [
        [[0.22, 0.74], [0.14, 0.66], [0.22, 0.56], [0.34, 0.64], [0.38, 0.26], [0.26, 0.10], [0.10, 0.28], [0.10, 0.86], [0.34, 0.86]],
        ...transformStrokes(baseStrokes, 0.44, 0.98, 0.06, 0.94)
      ];
    }
    if (sign === '\u0BC8') {
      return [
        [[0.16, 0.34], [0.08, 0.20], [0.22, 0.12], [0.24, 0.62], [0.38, 0.16], [0.46, 0.46], [0.36, 0.88], [0.12, 0.86]],
        ...transformStrokes(baseStrokes, 0.50, 0.98, 0.08, 0.94)
      ];
    }
    if (sign === '\u0BCA' || sign === '\u0BCB') {
      return [
        [[0.14, 0.48], [0.08, 0.26], [0.20, 0.12], [0.26, 0.34], [0.22, 0.86], [0.06, 0.84]],
        ...transformStrokes(baseStrokes, 0.30, 0.68, 0.06, 0.94),
        [[0.74, 0.44], [0.74, 0.12], [0.96, 0.12], [0.96, 0.92]]
      ];
    }
    if (sign === '\u0BCC') {
      return [
        [[0.12, 0.48], [0.06, 0.24], [0.18, 0.12], [0.22, 0.86], [0.06, 0.84]],
        ...transformStrokes(baseStrokes, 0.25, 0.60, 0.08, 0.94),
        [[0.66, 0.32], [0.74, 0.14], [0.78, 0.86], [0.96, 0.86], [0.96, 0.14]]
      ];
    }
  }

  // Malayalam Kagunitham (aligned to Noto Sans Malayalam shapes)
  if (base >= '\u0D00' && base <= '\u0D7F') {
    if (sign === '\u0D3E') return [...transformStrokes(baseStrokes, 0.0, 0.66, 0.04, 0.96), [[0.72, 0.46], [0.74, 0.14], [0.90, 0.14], [0.94, 0.54], [0.88, 0.88], [0.72, 0.88]]];
    if (sign === '\u0D3F') return [...transformStrokes(baseStrokes, 0.0, 0.72, 0.14, 0.96), [[0.76, 0.12], [0.90, 0.12], [0.92, 0.56], [0.88, 0.92], [0.76, 0.92]]];
    if (sign === '\u0D40') return [...transformStrokes(baseStrokes, 0.0, 0.72, 0.18, 0.96), [[0.78, 0.18], [0.86, 0.06], [0.94, 0.16], [0.92, 0.58], [0.88, 0.92], [0.74, 0.92]]];
    if (sign === '\u0D41') return [...transformStrokes(baseStrokes, 0.0, 0.74, 0.04, 0.84), [[0.78, 0.18], [0.90, 0.20], [0.92, 0.72], [0.78, 0.92], [0.58, 0.92]]];
    if (sign === '\u0D42') return [...transformStrokes(baseStrokes, 0.0, 0.72, 0.04, 0.82), [[0.78, 0.18], [0.90, 0.20], [0.92, 0.72], [0.74, 0.92], [0.56, 0.88], [0.64, 0.76], [0.84, 0.82]]];
    if (sign === '\u0D43') return [...transformStrokes(baseStrokes, 0.0, 0.76, 0.04, 0.78), [[0.84, 0.18], [0.88, 0.56], [0.84, 0.86], [0.60, 0.92], [0.42, 0.82]]];
    if (sign === '\u0D46') return [[[0.18, 0.88], [0.06, 0.56], [0.10, 0.18], [0.24, 0.10], [0.36, 0.30], [0.36, 0.88]], ...transformStrokes(baseStrokes, 0.42, 0.98, 0.04, 0.96)];
    if (sign === '\u0D47') return [[[0.22, 0.86], [0.08, 0.66], [0.08, 0.24], [0.24, 0.10], [0.38, 0.28], [0.38, 0.74], [0.24, 0.88], [0.14, 0.72]], ...transformStrokes(baseStrokes, 0.44, 0.98, 0.04, 0.96)];
    if (sign === '\u0D48') return [[[0.10, 0.86], [0.06, 0.22], [0.20, 0.12], [0.22, 0.86]], [[0.30, 0.86], [0.26, 0.22], [0.40, 0.12], [0.42, 0.86]], ...transformStrokes(baseStrokes, 0.48, 0.98, 0.06, 0.94)];
    if (sign === '\u0D4A' || sign === '\u0D4B') return [[[0.10, 0.86], [0.06, 0.22], [0.20, 0.12], [0.22, 0.86]], ...transformStrokes(baseStrokes, 0.26, 0.70, 0.06, 0.94), [[0.76, 0.36], [0.78, 0.14], [0.92, 0.20], [0.92, 0.86], [0.76, 0.88]]];
    if (sign === '\u0D57') return [...transformStrokes(baseStrokes, 0.0, 0.56, 0.06, 0.94), [[0.62, 0.38], [0.62, 0.16], [0.76, 0.12], [0.78, 0.54], [0.92, 0.22], [0.92, 0.74], [0.68, 0.92]]];
    if (sign === '\u0D02') return [...transformStrokes(baseStrokes, 0.0, 0.66, 0.06, 0.94), [[0.84, 0.24], [0.72, 0.50], [0.84, 0.78], [0.94, 0.50], [0.84, 0.24]]];
    if (sign === '\u0D03') return [...transformStrokes(baseStrokes, 0.0, 0.72, 0.06, 0.94), [[0.86, 0.26], [0.86, 0.34]], [[0.86, 0.68], [0.86, 0.76]]];
    if (sign === '\u0D4D') return [...transformStrokes(baseStrokes, 0.0, 0.88, 0.20, 0.98), [[0.68, 0.16], [0.80, 0.06], [0.92, 0.16]]];
  }

  // Hindi / Devanagari Barakhadi & Nukta (shirorekha ALWAYS last!)
  if (base >= '\u0900' && base <= '\u097F') {
    const body = baseStrokes.slice(0, -1);
    if (base === 'र' && sign === '\u0941') return [...transformStrokes(body, 0.06, 0.88, 0.14, 0.96), [[0.56, 0.48], [0.82, 0.54], [0.90, 0.72]], [[0.08, 0.12], [0.92, 0.12]]];
    if (base === 'र' && sign === '\u0942') return [...transformStrokes(body, 0.06, 0.88, 0.14, 0.96), [[0.54, 0.48], [0.78, 0.42], [0.90, 0.58], [0.76, 0.74]], [[0.08, 0.12], [0.92, 0.12]]];
    if (sign === '\u093E') return [...transformStrokes(body, 0.02, 0.72, 0.04, 0.98), [[0.86, 0.14], [0.86, 0.94]], [[0.06, 0.14], [0.94, 0.14]]];
    if (sign === '\u093F') return [[[0.18, 0.28], [0.18, 0.94]], [[0.18, 0.28], [0.36, 0.06], [0.64, 0.08], [0.78, 0.26]], ...transformStrokes(body, 0.30, 0.96, 0.22, 0.98), [[0.08, 0.28], [0.94, 0.28]]];
    if (sign === '\u0940') return [...transformStrokes(body, 0.02, 0.70, 0.22, 0.98), [[0.84, 0.28], [0.84, 0.94]], [[0.84, 0.28], [0.66, 0.06], [0.42, 0.10], [0.34, 0.24]], [[0.06, 0.28], [0.94, 0.28]]];
    if (sign === '\u0941') return [...transformStrokes(body, 0.04, 0.96, 0.02, 0.76), [[0.58, 0.78], [0.46, 0.92], [0.24, 0.86]], [[0.08, 0.12], [0.92, 0.12]]];
    if (sign === '\u0942') return [...transformStrokes(body, 0.04, 0.96, 0.02, 0.76), [[0.46, 0.78], [0.66, 0.84], [0.84, 0.94]], [[0.08, 0.12], [0.92, 0.12]]];
    if (sign === '\u0943') return [...transformStrokes(body, 0.04, 0.96, 0.02, 0.76), [[0.64, 0.76], [0.44, 0.84], [0.58, 0.96]], [[0.08, 0.12], [0.92, 0.12]]];
    if (sign === '\u0947') return [...transformStrokes(body, 0.04, 0.96, 0.24, 0.98), [[0.72, 0.32], [0.40, 0.06]], [[0.08, 0.32], [0.92, 0.32]]];
    if (sign === '\u0948') return [...transformStrokes(body, 0.04, 0.96, 0.24, 0.98), [[0.72, 0.32], [0.36, 0.06]], [[0.72, 0.32], [0.60, 0.06]], [[0.08, 0.32], [0.92, 0.32]]];
    if (sign === '\u094B') return [...transformStrokes(body, 0.02, 0.72, 0.24, 0.98), [[0.86, 0.32], [0.86, 0.94]], [[0.84, 0.32], [0.52, 0.06]], [[0.06, 0.32], [0.94, 0.32]]];
    if (sign === '\u094C') return [...transformStrokes(body, 0.02, 0.72, 0.24, 0.98), [[0.86, 0.32], [0.86, 0.94]], [[0.84, 0.32], [0.46, 0.06]], [[0.84, 0.32], [0.72, 0.06]], [[0.06, 0.32], [0.94, 0.32]]];
    if (sign === '\u0902') return [...transformStrokes(body, 0.04, 0.96, 0.22, 0.98), [[0.08, 0.30], [0.92, 0.30]], [[0.52, 0.08], [0.56, 0.14]]];
    if (sign === '\u0903') return [...transformStrokes(body, 0.02, 0.76, 0.02, 0.98), [[0.06, 0.14], [0.76, 0.14]], [[0.88, 0.34], [0.88, 0.42]], [[0.88, 0.68], [0.88, 0.76]]];
    if (sign === '\u094D') return [...transformStrokes(body, 0.04, 0.96, 0.02, 0.84), [[0.08, 0.12], [0.92, 0.12]], [[0.62, 0.84], [0.82, 0.96]]];
    if (sign === '\u093C') return [...transformStrokes(baseStrokes, 0.04, 0.96, 0.02, 0.86), [[0.46, 0.92], [0.52, 0.96]]];
  }

  // Kannada Kagunita (all 15 authentic Kannada vowel signs)
  if (base >= '\u0C80' && base <= '\u0CFF') {
    const core = baseStrokes.length > 1 ? baseStrokes.slice(0, -1) : baseStrokes;
    if (sign === '\u0CBE') return [...transformStrokes(core, 0.0, 0.72, 0.14, 0.96), [[0.34, 0.14], [0.84, 0.14], [0.92, 0.28], [0.84, 0.44], [0.72, 0.36]]]; // ಾ
    if (sign === '\u0CBF') return [...transformStrokes(core, 0.02, 0.96, 0.26, 0.98), [[0.32, 0.28], [0.24, 0.10], [0.52, 0.06], [0.78, 0.16], [0.66, 0.30]]]; // ಿ
    if (sign === '\u0CC0') return [...transformStrokes(core, 0.0, 0.68, 0.26, 0.98), [[0.24, 0.26], [0.20, 0.10], [0.46, 0.06], [0.64, 0.18]], [[0.76, 0.32], [0.92, 0.28], [0.88, 0.82], [0.72, 0.90]]]; // ೀ
    if (sign === '\u0CC1') return [...transformStrokes(baseStrokes, 0.0, 0.66, 0.04, 0.96), [[0.66, 0.76], [0.86, 0.92], [0.94, 0.64], [0.80, 0.46], [0.74, 0.20]]]; // ು
    if (sign === '\u0CC2') return [...transformStrokes(baseStrokes, 0.0, 0.60, 0.04, 0.96), [[0.60, 0.76], [0.78, 0.92], [0.84, 0.66], [0.74, 0.44]], [[0.84, 0.76], [0.96, 0.88], [0.96, 0.48], [0.84, 0.22]]]; // ೂ
    if (sign === '\u0CC3') return [...transformStrokes(baseStrokes, 0.0, 0.66, 0.02, 0.80), [[0.68, 0.76], [0.92, 0.86], [0.88, 0.56], [0.76, 0.42]], [[0.50, 0.86], [0.74, 0.96], [0.94, 0.84]]]; // ೃ
    if (sign === '\u0CC6') return [...transformStrokes(core, 0.02, 0.96, 0.28, 0.98), [[0.56, 0.28], [0.22, 0.16], [0.46, 0.06], [0.78, 0.12]]]; // ೆ
    if (sign === '\u0CC7') return [...transformStrokes(core, 0.0, 0.68, 0.26, 0.98), [[0.46, 0.26], [0.18, 0.16], [0.44, 0.06], [0.66, 0.14]], [[0.76, 0.34], [0.92, 0.28], [0.88, 0.82], [0.72, 0.90]]]; // ೇ
    if (sign === '\u0CC8') return [...transformStrokes(core, 0.0, 0.74, 0.24, 0.84), [[0.48, 0.24], [0.18, 0.14], [0.48, 0.06], [0.72, 0.12]], [[0.76, 0.72], [0.92, 0.86], [0.72, 0.96], [0.58, 0.86]]]; // ೈ
    if (sign === '\u0CCA') return [...transformStrokes(core, 0.0, 0.68, 0.26, 0.98), [[0.44, 0.26], [0.18, 0.16], [0.46, 0.06], [0.78, 0.14], [0.92, 0.32], [0.78, 0.46]]]; // ೊ
    if (sign === '\u0CCB') return [...transformStrokes(core, 0.0, 0.58, 0.24, 0.98), [[0.38, 0.24], [0.16, 0.14], [0.42, 0.06], [0.70, 0.16]], [[0.78, 0.34], [0.94, 0.28], [0.90, 0.82], [0.74, 0.90]]]; // ೋ
    if (sign === '\u0CCC') return [...transformStrokes(core, 0.02, 0.96, 0.30, 0.98), [[0.24, 0.28], [0.68, 0.26], [0.82, 0.08], [0.52, 0.06], [0.44, 0.20]]]; // ೌ
    if (sign === '\u0C82') return [...transformStrokes(baseStrokes, 0.0, 0.66, 0.06, 0.94), [[0.84, 0.28], [0.72, 0.54], [0.84, 0.80], [0.94, 0.54], [0.84, 0.28]]]; // ಂ
    if (sign === '\u0C83') return [...transformStrokes(baseStrokes, 0.0, 0.72, 0.06, 0.94), [[0.86, 0.28], [0.86, 0.36]], [[0.86, 0.66], [0.86, 0.74]]]; // ಃ
    if (sign === '\u0CCD') return [...transformStrokes(core, 0.02, 0.94, 0.26, 0.98), [[0.30, 0.26], [0.66, 0.24], [0.86, 0.08]]]; // ್
  }

  // Telugu Gunintalu (all 15 authentic Telugu vowel signs)
  if (base >= '\u0C00' && base <= '\u0C7F') {
    const core = baseStrokes.length > 1 ? baseStrokes.slice(0, -1) : baseStrokes;
    if (sign === '\u0C3E') return [...transformStrokes(core, 0.0, 0.72, 0.18, 0.96), [[0.32, 0.18], [0.86, 0.16], [0.94, 0.28], [0.80, 0.38]]]; // ా
    if (sign === '\u0C3F') return [...transformStrokes(core, 0.02, 0.96, 0.28, 0.98), [[0.36, 0.26], [0.30, 0.10], [0.54, 0.06], [0.74, 0.18], [0.58, 0.28]]]; // ి
    if (sign === '\u0C40') return [...transformStrokes(core, 0.02, 0.96, 0.32, 0.98), [[0.36, 0.30], [0.28, 0.14], [0.54, 0.10], [0.76, 0.20], [0.68, 0.04]]]; // ీ
    if (sign === '\u0C41') return [...transformStrokes(baseStrokes, 0.0, 0.62, 0.06, 0.96), [[0.64, 0.66], [0.82, 0.92], [0.94, 0.64], [0.82, 0.30], [0.70, 0.20]]]; // ు
    if (sign === '\u0C42') return [...transformStrokes(baseStrokes, 0.0, 0.56, 0.06, 0.96), [[0.58, 0.66], [0.74, 0.92], [0.82, 0.62], [0.74, 0.32]], [[0.82, 0.66], [0.94, 0.90], [0.96, 0.52], [0.86, 0.24]]]; // ూ
    if (sign === '\u0C43') return [...transformStrokes(baseStrokes, 0.0, 0.62, 0.04, 0.82), [[0.64, 0.72], [0.82, 0.94], [0.94, 0.68], [0.82, 0.36]], [[0.66, 0.48], [0.88, 0.44]]]; // ృ
    if (sign === '\u0C46') return [...transformStrokes(core, 0.02, 0.96, 0.28, 0.98), [[0.58, 0.26], [0.24, 0.20], [0.46, 0.06], [0.76, 0.10]]]; // ె
    if (sign === '\u0C47') return [...transformStrokes(core, 0.02, 0.96, 0.32, 0.98), [[0.56, 0.30], [0.22, 0.22], [0.44, 0.10], [0.72, 0.14], [0.66, 0.04]]]; // ే
    if (sign === '\u0C48') return [...transformStrokes(core, 0.02, 0.96, 0.26, 0.80), [[0.56, 0.24], [0.24, 0.18], [0.46, 0.06], [0.74, 0.10]], [[0.34, 0.84], [0.58, 0.96], [0.82, 0.86]]]; // ై
    if (sign === '\u0C4A') return [...transformStrokes(core, 0.0, 0.78, 0.28, 0.98), [[0.46, 0.26], [0.22, 0.18], [0.48, 0.06], [0.84, 0.14], [0.92, 0.32]]]; // ొ
    if (sign === '\u0C4B') return [...transformStrokes(core, 0.0, 0.78, 0.30, 0.98), [[0.44, 0.28], [0.22, 0.18], [0.48, 0.08], [0.82, 0.14], [0.92, 0.06]]]; // ో
    if (sign === '\u0C4C') return [...transformStrokes(core, 0.02, 0.96, 0.32, 0.98), [[0.26, 0.28], [0.66, 0.24], [0.82, 0.08], [0.52, 0.06], [0.48, 0.20]]]; // ౌ
    if (sign === '\u0C02') return [...transformStrokes(baseStrokes, 0.0, 0.66, 0.06, 0.94), [[0.84, 0.28], [0.72, 0.54], [0.84, 0.80], [0.94, 0.54], [0.84, 0.28]]]; // ం
    if (sign === '\u0C03') return [...transformStrokes(baseStrokes, 0.0, 0.72, 0.06, 0.94), [[0.86, 0.28], [0.86, 0.36]], [[0.86, 0.66], [0.86, 0.74]]]; // ః
    if (sign === '\u0C4D') return [...transformStrokes(core, 0.02, 0.94, 0.28, 0.98), [[0.26, 0.26], [0.58, 0.26], [0.84, 0.08]]]; // ్
  }

  // Arabic Harakat (e.g. بَ, بِ, بُ, بْ, بّ, بً, بٍ, بٌ)
  if (base >= '\u0600' && base <= '\u06FF' && sign.length === 1) {
    const code = sign.charCodeAt(0);
    if (code >= 0x064b && code <= 0x0652) {
      const below = code === 0x0650 || code === 0x064d;
      const body = transformStrokes(baseStrokes, 0.0, 1.0, below ? 0.0 : 0.28, below ? 0.72 : 1.0);
      if (code === 0x064e) return [...body, [[0.62, 0.06], [0.38, 0.18]]]; // fatha
      if (code === 0x0650) return [...body, [[0.62, 0.80], [0.38, 0.94]]]; // kasra
      if (code === 0x064f) return [...body, [[0.52, 0.06], [0.42, 0.12], [0.54, 0.16], [0.42, 0.22]]]; // damma
      if (code === 0x0652) return [...body, [[0.50, 0.05], [0.40, 0.12], [0.50, 0.20], [0.60, 0.12], [0.50, 0.05]]]; // sukun
      if (code === 0x0651) return [...body, [[0.60, 0.08], [0.53, 0.18], [0.47, 0.08], [0.40, 0.18]]]; // shadda
      if (code === 0x064b) return [...body, [[0.62, 0.04], [0.38, 0.13]], [[0.62, 0.12], [0.38, 0.22]]]; // fathatan
      if (code === 0x064d) return [...body, [[0.62, 0.78], [0.38, 0.87]], [[0.62, 0.86], [0.38, 0.96]]]; // kasratan
      if (code === 0x064c) return [...body, [[0.56, 0.04], [0.42, 0.14]], [[0.60, 0.13], [0.44, 0.22]]]; // dammatan
    }
  }

  return null;
}

/* ---------- True Per-Character Raster Multi-Char Composition (Аа..Яя, ch/oi/gn/eau, きゃ..ぴょ) ---------- */
function composeMultiCharRaster(glyph, fontSpec, ras) {
  const chars = [...glyph];
  if (chars.length < 2 || chars.length > 4) return null;
  const parts = chars.map((ch) => STROKE_DB[ch] || composeHangulSyllable(ch) || composeIndicAbugida(ch));
  if (parts.some((p) => !p || !p.length)) return null;

  const sampleW = ras.sampleW;
  const sampleH = ras.sampleH;
  const spanX = Math.max(1, ras.maxX - ras.minX);
  const spanY = Math.max(1, ras.maxY - ras.minY);

  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d');
  const fontStr = fontSpec(ctx, glyph, sampleW, sampleH);
  ctx.font = fontStr;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const totalW = ctx.measureText(glyph).width;
  const startX = sampleW / 2 - totalW / 2;
  const baseY = sampleH / 2 + 1;

  const out = [];
  for (let idx = 0; idx < chars.length; idx++) {
    const ch = chars[idx];
    const prefix = chars.slice(0, idx).join('');
    const cx = startX + ctx.measureText(prefix).width;

    ctx.clearRect(0, 0, sampleW, sampleH);
    ctx.fillStyle = '#000';
    ctx.font = fontStr;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, cx, baseY);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

    let cMinX = sampleW, cMaxX = -1, cMinY = sampleH, cMaxY = -1;
    for (let y = 0; y < sampleH; y++) {
      for (let x = 0; x < sampleW; x++) {
        if (data[(y * sampleW + x) * 4 + 3] > 60) {
          if (x < cMinX) cMinX = x;
          if (x > cMaxX) cMaxX = x;
          if (y < cMinY) cMinY = y;
          if (y > cMaxY) cMaxY = y;
        }
      }
    }
    if (cMaxX <= cMinX || cMaxY <= cMinY) return null;

    // Normalize this character's exact pixel box into overall glyph ink-bbox [0..1]
    const x0 = (cMinX - ras.minX) / spanX;
    const x1 = (cMaxX - ras.minX) / spanX;
    const y0 = (cMinY - ras.minY) / spanY;
    const y1 = (cMaxY - ras.minY) / spanY;
    out.push(...transformStrokes(parts[idx], x0, x1, y0, y1));
  }
  return out;
}

/* ---------- Glyph Rasterization & Ink Measurement ---------- */
function rasterizeGlyph(glyph, width, height, fontSpec, ghostDrawer = null) {
  const sampleW = width === height ? 640 : 256;
  const sampleH = Math.max(96, Math.round((height / width) * sampleW));
  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  if (typeof ghostDrawer === 'function') {
    ghostDrawer(ctx, glyph, sampleW / 2, sampleH / 2, sampleW, sampleH, fontSpec);
  } else {
    ctx.font = fontSpec(ctx, glyph, sampleW, sampleH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, sampleW / 2, sampleH / 2);
  }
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
export function buildAccurateStrokeGuides(glyph, width, height, fontSpec, rtl = false, customNormalizedStrokes = null, ghostDrawer = null) {
  const cleanGlyph = String(glyph || '').trim();
  if (!cleanGlyph) return [];

  const ras = rasterizeGlyph(cleanGlyph, width, height, fontSpec, ghostDrawer);
  if (ras.inkCount < 10 || ras.maxX <= ras.minX || ras.maxY <= ras.minY) {
    return [];
  }

  const sx = width / ras.sampleW;
  const sy = height / ras.sampleH;
  const spanX = Math.max(1, ras.maxX - ras.minX);
  const spanY = Math.max(1, ras.maxY - ras.minY);

  const mapTemplate = (tpl, snap = true) =>
    tpl
      .filter((st) => Array.isArray(st) && st.length >= 1)
      .map((stroke) => {
        const mapped = stroke.map((pt) => {
          const nx = Array.isArray(pt) ? Number(pt[0]) : Number(pt.x);
          const ny = Array.isArray(pt) ? Number(pt[1]) : Number(pt.y);
          const rx = ras.minX + nx * spanX;
          const ry = ras.minY + ny * spanY;
          if (!snap) return { x: rx * sx, y: ry * sy };
          const [snappedX, snappedY] = gentleSnapToInk(rx, ry, ras.mask, ras.sampleW, ras.sampleH, 2);
          return { x: snappedX * sx, y: snappedY * sy };
        });
        return mapped.length === 1 ? [mapped[0], { ...mapped[0] }] : mapped;
      });

  // Priority 0: Course author custom stroke mapping (never distort author's exact points)
  if (Array.isArray(customNormalizedStrokes) && customNormalizedStrokes.length) {
    return mapTemplate(customNormalizedStrokes, false);
  }

  // Priority 0.5: Live published stroke overrides synced from polygot-api (ALWAYS beats stale local cache!)
  const liveOverride = LIVE_STROKE_OVERRIDES[cleanGlyph];
  if (Array.isArray(liveOverride) && liveOverride.length) {
    return mapTemplate(liveOverride, false);
  }

  // Priority 0.75: Admin local stroke overrides saved from Course Studio (offline fallback when not yet live)
  const adminOverride = ADMIN_STROKE_OVERRIDES[cleanGlyph];
  if (Array.isArray(adminOverride) && adminOverride.length) {
    return mapTemplate(adminOverride, false);
  }

  // Priority 1: Direct lookup in verified skeleton-traced 13-language stroke database
  const direct = STROKE_DB[cleanGlyph];
  if (direct && direct.length) {
    return mapTemplate(direct, false);
  }

  // Priority 2: Authentic Hangul / Abugida / Arabic Harakat / Per-character Raster Multi-char composition
  const composed = composeHangulSyllable(cleanGlyph) || composeIndicAbugida(cleanGlyph) || composeMultiCharRaster(cleanGlyph, fontSpec, ras);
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

/**
 * Returns mapped cubic Bézier pen curves (in canvas px) for glyphs that have live
 * `penNodes` published from Course Studio, using the EXACT same glyph bounding box
 * as `buildAccurateStrokeGuides()` so Web/Android render byte-for-byte identical curves.
 */
export function getMappedPenCurvesForGlyph(glyph, width, height, fontSpec, ghostDrawer = null) {
  const cleanGlyph = String(glyph || '').trim();
  if (!cleanGlyph) return null;
  const rawPenMap = getLivePenNodes(cleanGlyph);
  const liveStrokes = LIVE_STROKE_OVERRIDES[cleanGlyph];
  if (!rawPenMap || !Array.isArray(liveStrokes) || !liveStrokes.length) return null;

  const ras = rasterizeGlyph(cleanGlyph, width, height, fontSpec, ghostDrawer);
  if (ras.inkCount < 10 || ras.maxX <= ras.minX || ras.maxY <= ras.minY) return null;

  const sx = width / ras.sampleW;
  const sy = height / ras.sampleH;
  const spanX = Math.max(1, ras.maxX - ras.minX);
  const spanY = Math.max(1, ras.maxY - ras.minY);
  const mapPt = (pt) => {
    if (!Array.isArray(pt) || pt.length < 2) return null;
    const nx = Number(pt[0]);
    const ny = Number(pt[1]);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null;
    return { x: (ras.minX + nx * spanX) * sx, y: (ras.minY + ny * spanY) * sy };
  };

  const out = {};
  liveStrokes.forEach((st, idx) => {
    const nodes = rawPenMap[String(idx)];
    if (!Array.isArray(nodes) || nodes.length < 2) return;
    if (!strictPenNodesMatchStroke(nodes, st, 0.02)) return;
    const mapped = nodes
      .map((nd) => {
        const p = mapPt(nd?.p);
        if (!p) return null;
        return {
          p,
          hIn: nd?.hIn ? mapPt(nd.hIn) : null,
          hOut: nd?.hOut ? mapPt(nd.hOut) : null
        };
      })
      .filter(Boolean);
    if (mapped.length >= 2) out[idx] = mapped;
  });
  return Object.keys(out).length ? out : null;
}
