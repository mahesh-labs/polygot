/**
 * Interactive Character, Word & Sentence Handwriting Canvas (Duolingo-style).
 * Supports single-glyph square tracing (280x280) and wide word/sentence writing (520x170)
 * across Japanese, Spanish, Malayalam, Tamil, Hindi, Arabic, and any community language.
 */

import {
  buildAccurateStrokeGuides,
  preloadStrokeGuides,
  getLoadedStrokeCount,
  getLiveStrokeWidth,
  getLiveGuideLines,
  getMappedPenCurvesForGlyph,
  evalCubicBezierPt
} from './strokeGuides.js';
import { playSfx } from './soundEffects.js';

export { preloadStrokeGuides };

function computeFittedFont(ctx, text, maxWidth, maxHeight) {
  let size = Math.round(maxHeight * 0.64);
  const minSize = Math.max(8, Math.round(maxHeight * 0.18));
  const singleStoreyG = String(text || '').trim() === 'g';
  const family = singleStoreyG
    ? '"Quicksand", "Century Gothic", "Futura", "URW Gothic", "Avant Garde", "Poppins", "Montserrat", "Noto Sans", "Nunito", sans-serif'
    : '"Noto Sans JP", "Noto Sans Malayalam", "Noto Sans Tamil", "Noto Sans Kannada", "Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans CJK SC", "Noto Sans CJK KR", "Noto Sans Arabic", "Nunito", sans-serif';
  while (size > minSize) {
    ctx.font = `700 ${size}px ${family}`;
    const w = ctx.measureText(text).width;
    if (w <= maxWidth * 0.86) break;
    size -= 4;
  }
  return `700 ${size}px ${family}`;
}

// Traditional vertical stacked ghost shapes for Malayalam ligatures whose default font renders linearly
export const STACKED_GHOST_PARTS = {
  'ഷ്ഠ': [
    { ch: 'ഷ', ox: 0, oy: -0.18, s: 0.68 },
    { ch: 'ഠ', ox: 0, oy: 0.24, s: 0.54 }
  ],
  'ഷ്ഠാ': [
    { ch: 'ഷ', ox: -0.14, oy: -0.18, s: 0.62 },
    { ch: 'ഠ', ox: -0.14, oy: 0.24, s: 0.48 },
    { ch: 'ാ', ox: 0.27, oy: 0.02, s: 0.72 }
  ],
  'ഷ്ട': [
    { ch: 'ഷ', ox: 0, oy: -0.18, s: 0.68 },
    { ch: 'ട', ox: 0, oy: 0.24, s: 0.54 }
  ],
  'ഷ്ടാ': [
    { ch: 'ഷ', ox: -0.14, oy: -0.18, s: 0.62 },
    { ch: 'ട', ox: -0.14, oy: 0.24, s: 0.48 },
    { ch: 'ാ', ox: 0.27, oy: 0.02, s: 0.72 }
  ]
};

function traceGhostBezierNodes(ctx, nodes, ox, oy, w, h, closed, append = false) {
  if (!Array.isArray(nodes) || !nodes.length) return false;
  const pt = (p) => [ox + p.x * w, oy + p.y * h];
  const p0 = pt(nodes[0].p || nodes[0]);
  if (!append) ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  const segCount = closed ? nodes.length : nodes.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const pa = pt(a.p || a);
    const pb = pt(b.p || b);
    const c1 = a.hOut ? pt(a.hOut) : pa;
    const c2 = b.hIn ? pt(b.hIn) : pb;
    if (a.hOut || b.hIn) {
      ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], pb[0], pb[1]);
    } else {
      ctx.lineTo(pb[0], pb[1]);
    }
  }
  if (closed && nodes.length >= 2) ctx.closePath();
  return true;
}

export function drawGhostLayers(ctx, layers, cx, cy, maxW, maxH, fontSpec, color = null) {
  if (!Array.isArray(layers) || !layers.length) return false;
  const baseFill = color || ctx.fillStyle;
  let drew = false;
  const left = cx - maxW / 2;
  const top = cy - maxH / 2;
  ctx.save();
  for (const layer of layers) {
    if (!layer || layer.visible === false) continue;
    const op = Number.isFinite(Number(layer.opacity)) ? Math.max(0, Math.min(1, Number(layer.opacity))) : 1;
    ctx.save();
    ctx.globalAlpha *= op;
    ctx.fillStyle = baseFill;
    ctx.strokeStyle = baseFill;
    if (layer.type === 'shape') {
      const nodes = Array.isArray(layer.nodes) ? layer.nodes : [];
      if (nodes.length >= 2) {
        const dx = (Number(layer.dx) || 0) * maxW;
        const dy = (Number(layer.dy) || 0) * maxH;
        const sx = Number.isFinite(Number(layer.scaleX)) ? Number(layer.scaleX) : 1;
        const sy = Number.isFinite(Number(layer.scaleY)) ? Number(layer.scaleY) : 1;
        const rot = Number(layer.rot) || 0;
        ctx.translate(cx + dx, cy + dy);
        if (rot) ctx.rotate((rot * Math.PI) / 180);
        ctx.scale(sx, sy);
        const closed = layer.closed !== false;
        const filled = layer.filled !== false && closed;
        const thick = Number.isFinite(Number(layer.thickness)) ? Math.max(0, Number(layer.thickness)) : 0;
        if (traceGhostBezierNodes(ctx, nodes, -maxW / 2, -maxH / 2, maxW, maxH, closed, false)) {
          if (Array.isArray(layer.holes)) {
            for (const hole of layer.holes) {
              if (Array.isArray(hole) && hole.length >= 3) {
                traceGhostBezierNodes(ctx, hole, -maxW / 2, -maxH / 2, maxW, maxH, true, true);
              }
            }
          }
          if (filled) {
            try { ctx.fill('evenodd'); } catch { ctx.fill(); }
          }
          const outlinePx = thick > 0 ? thick * Math.min(maxW, maxH) * 0.045 : (!filled ? Math.max(4, Math.min(maxW, maxH) * 0.065) : 0);
          if (outlinePx > 0.25) {
            ctx.lineWidth = outlinePx;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();
          }
          drew = true;
        }
      }
    } else if (layer.type === 'glyph' && layer.text) {
      const dx = (Number(layer.dx) || 0) * maxW;
      const dy = (Number(layer.dy) || 0) * maxH;
      const sx = Number.isFinite(Number(layer.scaleX)) ? Number(layer.scaleX) : 1;
      const sy = Number.isFinite(Number(layer.scaleY)) ? Number(layer.scaleY) : 1;
      const rot = Number(layer.rot) || 0;
      const sz = Number.isFinite(Number(layer.size)) ? Math.max(0.15, Math.min(2.0, Number(layer.size))) : 0.7;
      ctx.translate(cx + dx, cy + dy);
      if (rot) ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(sx, sy);
      ctx.font = fontSpec(ctx, layer.text, maxW * sz, maxH * sz);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.text, 0, 0);
      drew = true;
    }
    ctx.restore();
  }
  ctx.restore();
  void left; void top;
  return drew;
}

function getSavedGhostRecord(glyph) {
  const key = String(glyph || '').trim();
  if (!key) return null;
  try {
    const g = globalThis.__polygotGhostShapes;
    if (g && g[key] && typeof g[key] === 'object') return g[key];
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = JSON.parse(localStorage.getItem('polygot_studio_ghost_shapes_v1') || '{}');
      if (raw && raw[key] && typeof raw[key] === 'object') return raw[key];
    }
  } catch {}
  return null;
}

function getSavedGhostLayers(glyph) {
  const rec = getSavedGhostRecord(glyph);
  return rec && Array.isArray(rec.layers) && rec.layers.length ? rec.layers : null;
}

function flattenPenCurveNodes(nodes) {
  if (!Array.isArray(nodes) || nodes.length < 2) return [];
  const dense = [{ x: nodes[0].p.x, y: nodes[0].p.y }];
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const p0 = [a.p.x, a.p.y];
    const p3 = [b.p.x, b.p.y];
    const c1 = a.hOut ? [a.hOut.x, a.hOut.y] : p0;
    const c2 = b.hIn ? [b.hIn.x, b.hIn.y] : p3;
    if (!a.hOut && !b.hIn) {
      dense.push({ x: p3[0], y: p3[1] });
      continue;
    }
    const ctrlLen =
      Math.hypot(c1[0] - p0[0], c1[1] - p0[1]) +
      Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) +
      Math.hypot(p3[0] - c2[0], p3[1] - c2[1]);
    const steps = Math.max(10, Math.min(64, Math.ceil(ctrlLen / 5)));
    for (let s = 1; s <= steps; s++) {
      const [x, y] = evalCubicBezierPt(p0, c1, c2, p3, s / steps);
      dense.push({ x, y });
    }
  }
  return dense;
}

export function drawGhostGlyph(ctx, glyph, cx, cy, maxW, maxH, fontSpec, customLayers = null) {
  const rec = getSavedGhostRecord(glyph);
  const dxPx = Number.isFinite(Number(rec?.dx)) ? Number(rec.dx) * (maxW / 640) : 0;
  const dyPx = Number.isFinite(Number(rec?.dy)) ? Number(rec.dy) * (maxH / 640) : 0;
  const rotDeg = Number.isFinite(Number(rec?.rot)) ? Number(rec.rot) : 0;
  const sx = Number.isFinite(Number(rec?.scaleX)) ? Math.max(0.4, Math.min(2.0, Number(rec.scaleX))) : 1;
  const sy = Number.isFinite(Number(rec?.scaleY)) ? Math.max(0.4, Math.min(2.0, Number(rec.scaleY))) : 1;
  const hasWholeTransform = Math.abs(dxPx) > 0.01 || Math.abs(dyPx) > 0.01 || Math.abs(rotDeg) > 0.01 || Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001;

  const layers = Array.isArray(customLayers) && customLayers.length ? customLayers : (rec && Array.isArray(rec.layers) && rec.layers.length ? rec.layers : null);
  const drawBody = (dcx, dcy) => {
    if (layers && drawGhostLayers(ctx, layers, dcx, dcy, maxW, maxH, fontSpec)) {
      return;
    }
    const parts = STACKED_GHOST_PARTS[String(glyph || '').trim()];
    if (!parts) {
      ctx.font = fontSpec(ctx, glyph, maxW, maxH);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, dcx, dcy);
      return;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of parts) {
      ctx.font = fontSpec(ctx, p.ch, maxW * p.s, maxH * p.s);
      ctx.fillText(p.ch, dcx + p.ox * maxW, dcy + p.oy * maxH);
    }
  };
  if (hasWholeTransform) {
    ctx.save();
    ctx.translate(cx + dxPx, cy + dyPx);
    if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.scale(sx, sy);
    drawBody(0, 0);
    ctx.restore();
  } else {
    drawBody(cx, cy);
  }
}

export function hasCustomOrStackedGhost(glyph) {
  const key = String(glyph || '').trim();
  if (!key) return false;
  if (STACKED_GHOST_PARTS[key]) return true;
  const saved = getSavedGhostLayers(key);
  return Array.isArray(saved) && saved.length > 0;
}

export function paintGhostThumbCanvas(canvas, glyph, opts = {}) {
  if (!canvas || !glyph) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(18, Math.round(opts.width || rect.width || canvas.width || 36));
  const h = Math.max(18, Math.round(opts.height || rect.height || canvas.height || 36));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  let color = opts.color;
  if (!color) {
    try { color = getComputedStyle(canvas).color || '#f8fafc'; } catch { color = '#f8fafc'; }
  }
  const fontSpec = opts.fontSpec || computeFittedFont;
  // Render onto a hi-res offscreen square, auto-crop to ink bounds, and draw centered to fill ~88% of the thumbnail
  const S = 128;
  const off = document.createElement('canvas');
  off.width = S;
  off.height = S;
  const octx = off.getContext('2d');
  if (!octx) return;
  octx.fillStyle = color;
  drawGhostGlyph(octx, glyph, S / 2, S / 2, S, S, fontSpec, opts.layers || null);
  try {
    const img = octx.getImageData(0, 0, S, S).data;
    let minX = S, maxX = -1, minY = S, maxY = -1;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (img[(y * S + x) * 4 + 3] > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX >= minX && maxY >= minY) {
      const bw = Math.max(1, maxX - minX + 1);
      const bh = Math.max(1, maxY - minY + 1);
      const pad = 0.90;
      const scale = Math.min((w * pad) / bw, (h * pad) / bh);
      const dw = bw * scale;
      const dh = bh * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, minX, minY, bw, bh, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return;
    }
  } catch {}
  ctx.drawImage(off, 0, 0, w, h);
}

export function paintGhostThumbCanvases(root = document, opts = {}) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('canvas[data-ghost-thumb]').forEach((el) => {
    const g = el.getAttribute('data-ghost-thumb');
    if (g) paintGhostThumbCanvas(el, g, opts);
  });
}

export function mountDrawBoard(container, {
  glyph,
  width = 340,
  height = 340,
  ruled = false,
  rtl = false,
  guideMode = 'arrows',
  strokeGuides = null,
  customStrokes = null,
  strokes = [],
  onStrokesChange
}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = container.querySelector('#char-draw-canvas') || container.querySelector('canvas');
  if (!canvas) return null;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = '100%';
  canvas.style.maxWidth = '100%';
  canvas.style.aspectRatio = `${width} / ${height}`;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  let currentStrokes = strokes.map((s) => s.map((pt) => ({ ...pt })));
  let activeStroke = null;
  let overlayResult = false;
  let animRafId = null;
  const inkWidth = ruled ? 7 : 13;
  let computedGuides = Array.isArray(strokeGuides) && strokeGuides.length
    ? strokeGuides
    : buildAccurateStrokeGuides(glyph, width, height, computeFittedFont, rtl, customStrokes, drawGhostGlyph);
  let computedPenCurves = (!strokeGuides && !customStrokes)
    ? getMappedPenCurvesForGlyph(glyph, width, height, computeFittedFont, drawGhostGlyph)
    : null;

  // If stroke JSON packs are still finishing initial load, refresh guides cleanly once ready
  if (!strokeGuides && !customStrokes && getLoadedStrokeCount() === 0) {
    preloadStrokeGuides().then(() => {
      computedGuides = buildAccurateStrokeGuides(glyph, width, height, computeFittedFont, rtl, customStrokes, drawGhostGlyph);
      computedPenCurves = getMappedPenCurvesForGlyph(glyph, width, height, computeFittedFont, drawGhostGlyph);
      redraw();
    });
  }

  function isLightTheme() {
    return document.body.classList.contains('theme-light');
  }

  function drawArrowHead(x, y, ang, size, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size * Math.cos(ang - 0.52), y - size * Math.sin(ang - 0.52));
    ctx.lineTo(x - size * Math.cos(ang + 0.52), y - size * Math.sin(ang + 0.52));
    ctx.closePath();
    ctx.fill();
  }

  function drawStrokeGuideArrows(onlyStepIdx = null) {
    if (!computedGuides.length) return;
    const light = isLightTheme();
    const strokePalette = light
      ? ['#b45309', '#0369a1', '#047857', '#be123c', '#7c2d12', '#4338ca']
      : ['#facc15', '#38bdf8', '#34d399', '#fb7185', '#fb923c', '#a78bfa'];
    const badgeBgPalette = light
      ? ['#eab308', '#0284c7', '#059669', '#e11d48', '#ea580c', '#4f46e5']
      : ['#f5b800', '#38bdf8', '#34d399', '#fb7185', '#fb923c', '#a78bfa'];

    ctx.save();
    const placedBadges = [];

    computedGuides.forEach((pts, idx) => {
      if (onlyStepIdx !== null && idx > onlyStepIdx) return;
      const isFadedDone = onlyStepIdx !== null && idx < onlyStepIdx;
      if (!Array.isArray(pts) || pts.length < 1) return;
      const color = isFadedDone ? '#10b981' : strokePalette[idx % strokePalette.length];
      const badgeBg = isFadedDone ? '#10b981' : badgeBgPalette[idx % badgeBgPalette.length];
      const isDot = pts.length === 1 || (pts.length === 2 && Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) < 1.5);
      if (isDot) {
        const dr = ruled ? 5.5 : 8;
        ctx.save();
        ctx.fillStyle = color;
        ctx.globalAlpha = isFadedDone ? 0.35 : light ? 0.9 : 0.95;
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, dr, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = light ? '#ffffff' : '#0f172a';
        ctx.stroke();
        ctx.restore();
        placedBadges.push({ x: pts[0].x, y: pts[0].y });
        return;
      }

      // 1. Exact cubic Bézier curve (when published from Studio penNodes) — 100% WYSIWYG parity with Studio!
      const penCurve = computedPenCurves?.[idx] || null;
      const samplePts = penCurve ? flattenPenCurveNodes(penCurve) : pts;
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.globalAlpha = isFadedDone ? 0.28 : light ? 0.84 : 0.9;
      ctx.lineWidth = (isFadedDone ? (ruled ? 1.8 : 2.2) : (onlyStepIdx !== null ? (ruled ? 3.2 : 4.2) : (ruled ? 2.1 : 2.8))) * getLiveStrokeWidth(glyph);
      ctx.setLineDash(isFadedDone ? [] : [5, 4]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (penCurve && penCurve.length >= 2) {
        ctx.moveTo(penCurve[0].p.x, penCurve[0].p.y);
        for (let i = 0; i < penCurve.length - 1; i++) {
          const a = penCurve[i];
          const b = penCurve[i + 1];
          const c1 = a.hOut || a.p;
          const c2 = b.hIn || b.p;
          ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, b.p.x, b.p.y);
        }
      } else {
        ctx.moveTo(pts[0].x, pts[0].y);
        if (pts.length === 2) {
          ctx.lineTo(pts[1].x, pts[1].y);
        } else {
          for (let i = 1; i < pts.length - 1; i++) {
            const prev = pts[i - 1], cur = pts[i], nxt = pts[i + 1];
            const v1x = cur.x - prev.x, v1y = cur.y - prev.y;
            const v2x = nxt.x - cur.x, v2y = nxt.y - cur.y;
            const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
            const cosA = l1 > 0.01 && l2 > 0.01 ? (v1x * v2x + v1y * v2y) / (l1 * l2) : 1;
            if (cosA < 0.82) {
              ctx.lineTo(cur.x, cur.y);
            } else {
              const midX = (cur.x + nxt.x) / 2;
              const midY = (cur.y + nxt.y) / 2;
              ctx.quadraticCurveTo(cur.x, cur.y, midX, midY);
            }
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x, last.y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Evenly-spaced mid-stroke directional chevrons along the exact rendered curve (Bézier or quadratic)
      let totalLen = 0;
      const segLens = [];
      for (let i = 1; i < samplePts.length; i++) {
        const sl = Math.hypot(samplePts[i].x - samplePts[i - 1].x, samplePts[i].y - samplePts[i - 1].y);
        segLens.push(sl);
        totalLen += sl;
      }
      const chevronSpacing = ruled ? 52 : 68;
      const margin = ruled ? 20 : 28;
      if (totalLen > margin * 2 + 24 && samplePts.length >= 3) {
        const usable = totalLen - margin * 2;
        const count = Math.max(1, Math.min(8, Math.floor(usable / chevronSpacing) + 1));
        for (let k = 0; k < count; k++) {
          const targetD = margin + (usable * (k + 0.5)) / count;
          let acc = 0;
          for (let i = 0; i < segLens.length; i++) {
            if (acc + segLens[i] >= targetD && segLens[i] > 0.8) {
              const t = (targetD - acc) / segLens[i];
              const p0 = samplePts[i];
              const p1 = samplePts[i + 1];
              const mx = p0.x + (p1.x - p0.x) * t;
              const my = p0.y + (p1.y - p0.y) * t;
              const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
              drawArrowHead(mx, my, ang, ruled ? 5.5 : 7, color);
              break;
            }
            acc += segLens[i];
          }
        }
      }

      // 3. End arrowhead
      const pEnd = samplePts[samplePts.length - 1];
      const pPrev = samplePts[samplePts.length - 2];
      const endAng = Math.atan2(pEnd.y - pPrev.y, pEnd.x - pPrev.x);
      drawArrowHead(pEnd.x, pEnd.y, endAng, ruled ? 7.5 : 9.5, color);

      // 4. Numbered start badge (nudge slightly if colliding with an earlier stroke badge)
      const r = ruled ? 8 : 10;
      let bx = samplePts[0].x;
      let by = samplePts[0].y;
      for (const prev of placedBadges) {
        if (Math.hypot(bx - prev.x, by - prev.y) < r * 2.1) {
          bx = Math.min(width - r - 2, bx + r * 1.6);
          by = Math.max(r + 2, by - r * 1.1);
        }
      }
      placedBadges.push({ x: bx, y: by });

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = badgeBg;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = light ? '#ffffff' : '#18140d';
      ctx.stroke();

      ctx.fillStyle = idx === 0 || !light ? '#141006' : '#ffffff';
      ctx.font = `800 ${ruled ? 9 : 11}px "Nunito", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), bx, by + 0.5);
    });
    ctx.restore();
  }

  function redraw() {
    ctx.clearRect(0, 0, width, height);

    // 1. Practice grid (crosshair square for single chars, ruled writing lines for words/sentences)
    ctx.save();
    ctx.strokeStyle = isLightTheme() ? 'rgba(15, 23, 42, 0.13)' : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    if (ruled) {
      ctx.moveTo(14, height * 0.25);
      ctx.lineTo(width - 14, height * 0.25);
      ctx.moveTo(14, height * 0.52);
      ctx.lineTo(width - 14, height * 0.52);
      ctx.moveTo(14, height * 0.78);
      ctx.lineTo(width - 14, height * 0.78);
    } else {
      ctx.moveTo(width / 2, 10);
      ctx.lineTo(width / 2, height - 10);
      ctx.moveTo(10, height / 2);
      ctx.lineTo(width - 10, height / 2);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // Live cloud top/base writing guide lines from Studio (if configured for this language)
    if (!ruled) {
      const gl = getLiveGuideLines(globalThis.__polygotActiveLang || '');
      if (gl && Number.isFinite(Number(gl.top)) && Number.isFinite(Number(gl.bottom))) {
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = isLightTheme() ? 'rgba(14, 165, 233, 0.35)' : 'rgba(56, 189, 248, 0.28)';
        ctx.beginPath();
        ctx.moveTo(10, height * Number(gl.top));
        ctx.lineTo(width - 10, height * Number(gl.top));
        ctx.stroke();
        ctx.strokeStyle = isLightTheme() ? 'rgba(244, 63, 94, 0.35)' : 'rgba(251, 113, 133, 0.28)';
        ctx.beginPath();
        ctx.moveTo(10, height * Number(gl.bottom));
        ctx.lineTo(width - 10, height * Number(gl.bottom));
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();

    // 2. Ghost trace guide + optional Step 1 directional stroke arrows
    if (guideMode !== 'off' || overlayResult) {
      ctx.save();
      const alpha = overlayResult ? 0.34 : (guideMode === 'full' || guideMode === 'arrows') ? 0.24 : 0.1;
      ctx.fillStyle = overlayResult
        ? `rgba(16, 185, 129, ${alpha})`
        : isLightTheme()
          ? `rgba(15, 23, 42, ${alpha})`
          : `rgba(248, 250, 252, ${alpha})`;
      drawGhostGlyph(ctx, glyph, width / 2, height / 2, width, height, computeFittedFont);
      ctx.restore();
      if (guideMode === 'arrows' && !overlayResult) {
        drawStrokeGuideArrows(null);
      } else if (guideMode === 'step' && !overlayResult) {
        // #18: Beginner stroke-by-stroke mode — highlight only the next stroke to draw
        const stepIdx = Math.min(currentStrokes.length, Math.max(0, computedGuides.length - 1));
        drawStrokeGuideArrows(stepIdx);
      }
    }

    // 3. User ink strokes (Rich Yellow ink contrasting cleanly against the soft emerald overlay)
    ctx.save();
    ctx.strokeStyle = isLightTheme() ? '#ca8a04' : '#f5b800';
    ctx.lineWidth = inkWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const all = activeStroke ? [...currentStrokes, activeStroke] : currentStrokes;
    all.forEach((pts) => {
      if (!pts.length) return;
      ctx.beginPath();
      if (pts.length === 1) {
        ctx.arc(pts[0].x, pts[0].y, inkWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
        return;
      }
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    });
    ctx.restore();
  }

  function getPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * width,
      y: ((e.clientY - rect.top) / rect.height) * height
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    overlayResult = false;
    activeStroke = [getPoint(e)];
    redraw();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!activeStroke) return;
    e.preventDefault();
    const pt = getPoint(e);
    const prev = activeStroke[activeStroke.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 2.2) {
      activeStroke.push(pt);
      redraw();
    }
  });

  function finishStroke(e) {
    if (!activeStroke) return;
    if (e) e.preventDefault();
    const completed = activeStroke;
    currentStrokes.push(completed);
    activeStroke = null;
    if (completed.length >= 2) {
      playSfx('stroke');
    }
    if (onStrokesChange) onStrokesChange(currentStrokes);
    redraw();
  }

  canvas.addEventListener('pointerup', finishStroke);
  canvas.addEventListener('pointercancel', finishStroke);

  redraw();

  return {
    undo() {
      currentStrokes.pop();
      overlayResult = false;
      if (onStrokesChange) onStrokesChange(currentStrokes);
      redraw();
    },
    clear() {
      currentStrokes = [];
      activeStroke = null;
      overlayResult = false;
      if (onStrokesChange) onStrokesChange(currentStrokes);
      redraw();
    },
    setGuide(mode) {
      guideMode = mode;
      redraw();
    },
    showOverlay() {
      overlayResult = true;
      redraw();
    },
    getStrokeCount() {
      return computedGuides.length;
    },
    evaluate() {
      const res = evaluateDrawing(glyph, currentStrokes, width, height, ruled, computedGuides);
      overlayResult = true;
      redraw();
      return res;
    },
    stopAnimation() {
      if (animRafId) {
        cancelAnimationFrame(animRafId);
        animRafId = null;
        redraw();
      }
    },
    playAnimation(speed = 1, onDone = null) {
      if (animRafId) {
        cancelAnimationFrame(animRafId);
        animRafId = null;
      }
      if (!computedGuides.length) {
        if (onDone) onDone();
        return;
      }
      const light = isLightTheme();
      const palette = ['#facc15', '#38bdf8', '#34d399', '#fb7185', '#fb923c', '#a78bfa'];
      const tracks = computedGuides.map((pts, idx) => {
        const penCurve = computedPenCurves?.[idx] || null;
        const dense = penCurve && penCurve.length >= 2 ? flattenPenCurveNodes(penCurve) : flattenGuideQuadratic(pts);
        const isDot = dense.length <= 2 && Math.hypot(dense[dense.length - 1].x - dense[0].x, dense[dense.length - 1].y - dense[0].y) < 1.5;
        let totalLen = 0;
        const cum = [0];
        for (let i = 1; i < dense.length; i++) {
          totalLen += Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y);
          cum.push(totalLen);
        }
        return { pts: dense, cum, totalLen, isDot };
      });
      const clampedSpeed = Math.max(0.15, Math.min(3.0, Number(speed) || 0.5));
      const pxPerSec = Math.max(45, Math.min(width, height) * 0.9 * clampedSpeed);
      const pauseMs = Math.round(120 / Math.max(0.25, clampedSpeed));
      const durations = tracks.map((t) =>
        t.isDot ? Math.round(240 / Math.max(0.25, clampedSpeed)) : Math.max(180, Math.min(6800, Math.round((t.totalLen / pxPerSec) * 1000)))
      );
      const starts = [];
      let acc = 0;
      durations.forEach((d, i) => {
        starts.push(acc);
        acc += d + (i < durations.length - 1 ? pauseMs : 0);
      });
      const t0 = performance.now();
      const stepFrame = (now) => {
        const elapsed = now - t0;
        if (elapsed >= acc) {
          animRafId = null;
          redraw();
          if (onDone) onDone();
          return;
        }
        redraw();
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < tracks.length; i++) {
          if (elapsed < starts[i]) break;
          const tr = tracks[i];
          const col = palette[i % palette.length];
          const done = elapsed >= starts[i] + durations[i];
          const localT = done ? 1 : Math.max(0, Math.min(1, (elapsed - starts[i]) / Math.max(1, durations[i])));
          if (tr.isDot) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(tr.pts[0].x, tr.pts[0].y, (inkWidth * 0.55) * (done ? 1 : 0.7 + 0.3 * Math.sin(localT * Math.PI)), 0, Math.PI * 2);
            ctx.fill();
            continue;
          }
          const targetD = tr.totalLen * (done ? 1 : easeInOutCubic(localT));
          ctx.strokeStyle = col;
          ctx.lineWidth = done ? inkWidth * 0.7 : inkWidth * 0.85;
          ctx.beginPath();
          ctx.moveTo(tr.pts[0].x, tr.pts[0].y);
          let tip = tr.pts[0];
          for (let k = 1; k < tr.pts.length; k++) {
            if (tr.cum[k] <= targetD) {
              ctx.lineTo(tr.pts[k].x, tr.pts[k].y);
              tip = tr.pts[k];
            } else {
              const seg = Math.max(0.001, tr.cum[k] - tr.cum[k - 1]);
              const frac = (targetD - tr.cum[k - 1]) / seg;
              tip = {
                x: tr.pts[k - 1].x + (tr.pts[k].x - tr.pts[k - 1].x) * frac,
                y: tr.pts[k - 1].y + (tr.pts[k].y - tr.pts[k - 1].y) * frac
              };
              ctx.lineTo(tip.x, tip.y);
              break;
            }
          }
          ctx.stroke();
          if (!done && tip) {
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, inkWidth * 0.65, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = col;
            ctx.stroke();
          }
        }
        ctx.restore();
        animRafId = requestAnimationFrame(stepFrame);
      };
      animRafId = requestAnimationFrame(stepFrame);
    },
    getStrokes() {
      return currentStrokes;
    }
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function flattenGuideQuadratic(pts) {
  if (!Array.isArray(pts) || pts.length <= 2) return pts || [];
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = i === 1 ? pts[0] : { x: (pts[i - 1].x + pts[i].x) / 2, y: (pts[i - 1].y + pts[i].y) / 2 };
    const cp = pts[i];
    const p2 = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
    const segLen = Math.hypot(cp.x - p0.x, cp.y - p0.y) + Math.hypot(p2.x - cp.x, p2.y - cp.y);
    const steps = Math.max(4, Math.min(20, Math.ceil(segLen / 3)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      out.push({
        x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p2.x,
        y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p2.y
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function resamplePolyline(pts, n = 16) {
  if (!Array.isArray(pts) || !pts.length) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => ({ x: pts[0].x, y: pts[0].y }));
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (total < 1e-3) return Array.from({ length: n }, () => ({ x: pts[0].x, y: pts[0].y }));
  const step = total / (n - 1);
  const out = [{ x: pts[0].x, y: pts[0].y }];
  let d = 0;
  let i = 1;
  let prev = { x: pts[0].x, y: pts[0].y };
  while (i < pts.length && out.length < n) {
    const cur = pts[i];
    const seg = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    if (d + seg >= step && seg > 1e-5) {
      const frac = (step - d) / seg;
      const q = { x: prev.x + (cur.x - prev.x) * frac, y: prev.y + (cur.y - prev.y) * frac };
      out.push(q);
      prev = q;
      d = 0;
    } else {
      d += seg;
      prev = cur;
      i++;
    }
  }
  while (out.length < n) out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
  return out;
}

/**
 * #15: Stroke-based order, direction & shape similarity scoring.
 */
function scoreStrokeSequences(userStrokes, guideStrokes, width, height) {
  if (!Array.isArray(guideStrokes) || !guideStrokes.length || !Array.isArray(userStrokes) || !userStrokes.length) {
    return null;
  }
  const diag = Math.max(1, Math.hypot(width, height));
  const pairs = Math.min(userStrokes.length, guideStrokes.length);
  let sumShape = 0;
  let reversedCount = 0;
  const details = [];
  for (let i = 0; i < pairs; i++) {
    const u = resamplePolyline(userStrokes[i], 16);
    const g = resamplePolyline(guideStrokes[i], 16);
    let fwd = 0, rev = 0;
    for (let k = 0; k < 16; k++) {
      fwd += Math.hypot(u[k].x - g[k].x, u[k].y - g[k].y);
      rev += Math.hypot(u[k].x - g[15 - k].x, u[k].y - g[15 - k].y);
    }
    const fwdAvg = fwd / 16 / diag;
    const revAvg = rev / 16 / diag;
    const isRev = revAvg < fwdAvg * 0.72 && fwdAvg > 0.08;
    if (isRev) reversedCount++;
    const strokeScore = Math.max(0, Math.min(1, 1 - fwdAvg * 2.8));
    sumShape += strokeScore;
    details.push({ idx: i, score: Math.round(strokeScore * 100), reversed: isRev });
  }
  const countRatio = Math.min(userStrokes.length, guideStrokes.length) / Math.max(userStrokes.length, guideStrokes.length);
  const shapeAvg = pairs > 0 ? sumShape / pairs : 0;
  return {
    orderScore: Math.max(0, Math.min(1, shapeAvg * 0.75 + countRatio * 0.25)),
    reversedCount,
    strokeCountMatch: userStrokes.length === guideStrokes.length,
    details
  };
}

/**
 * #14: On-device Roughbook Stroke-to-Text recognizer.
 * Matches freehand strokes against candidate glyphs in the active script.
 */
export function matchRoughbookCharacter(userStrokes, candidateGlyphs = [], width = 340, height = 340, rtl = false) {
  if (!Array.isArray(userStrokes) || !userStrokes.length || !Array.isArray(candidateGlyphs) || !candidateGlyphs.length) {
    return [];
  }
  const results = [];
  for (const raw of candidateGlyphs.slice(0, 120)) {
    const g = typeof raw === 'string' ? raw : raw?.glyph;
    if (!g) continue;
    const guides = buildAccurateStrokeGuides(g, width, height, computeFittedFont, rtl, null, drawGhostGlyph);
    if (!guides.length) continue;
    const seq = scoreStrokeSequences(userStrokes, guides, width, height);
    if (!seq) continue;
    const pct = Math.round(seq.orderScore * 100);
    results.push({ glyph: g, romaji: raw?.romaji || '', score: pct, strokeCount: guides.length });
  }
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, 5);
}

export function evaluateDrawing(glyph, strokes, displayW = 280, displayH = 280, isWordMode = false, guideStrokes = null) {
  if (!strokes || strokes.length === 0) {
    return { passed: false, score: 0, feedback: 'Write on the board first before checking.' };
  }

  const scale = 0.5;
  const evalW = Math.round(displayW * scale);
  const evalH = Math.round(displayH * scale);

  function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = evalW;
    c.height = evalH;
    return c;
  }

  // 1. Render crisp target glyph core + tight corridor + medium corridor (no huge 44px blob!)
  const targetCoreCanvas = makeCanvas();
  const tc = targetCoreCanvas.getContext('2d');
  const fittedFont = computeFittedFont(tc, glyph, evalW, evalH);
  tc.fillStyle = '#000';
  tc.font = fittedFont;
  tc.textAlign = 'center';
  tc.textBaseline = 'middle';
  tc.fillText(glyph, evalW / 2, evalH / 2 + 2);
  const targetCore = tc.getImageData(0, 0, evalW, evalH).data;

  function makeTargetCorridor(lineWidth) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = lineWidth;
    ctx.font = fittedFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(glyph, evalW / 2, evalH / 2 + 2);
    ctx.fillText(glyph, evalW / 2, evalH / 2 + 2);
    return ctx.getImageData(0, 0, evalW, evalH).data;
  }

  const targetTight = makeTargetCorridor(isWordMode ? 7 : 10);
  const targetMedium = makeTargetCorridor(isWordMode ? 12 : 16);

  // 2. Render user strokes at realistic pen thickness (core + tight coverage band)
  function drawUser(lineWidth) {
    const uc = makeCanvas();
    const uctx = uc.getContext('2d');
    uctx.strokeStyle = '#000';
    uctx.fillStyle = '#000';
    uctx.lineWidth = lineWidth;
    uctx.lineCap = 'round';
    uctx.lineJoin = 'round';
    strokes.forEach((pts) => {
      if (!pts.length) return;
      uctx.beginPath();
      if (pts.length === 1) {
        uctx.arc(pts[0].x * scale, pts[0].y * scale, lineWidth / 2, 0, Math.PI * 2);
        uctx.fill();
        return;
      }
      uctx.moveTo(pts[0].x * scale, pts[0].y * scale);
      for (let i = 1; i < pts.length; i++) {
        uctx.lineTo(pts[i].x * scale, pts[i].y * scale);
      }
      uctx.stroke();
    });
    return uctx.getImageData(0, 0, evalW, evalH).data;
  }

  const userCore = drawUser(isWordMode ? 4 : 6);
  const userTight = drawUser(isWordMode ? 8 : 11);

  let targetTotal = 0;
  let targetCovered = 0;
  let userTotal = 0;
  let userInsideTight = 0;
  let userInsideMedium = 0;

  let txMin = evalW, txMax = 0, tyMin = evalH, tyMax = 0;
  let uxMin = evalW, uxMax = 0, uyMin = evalH, uyMax = 0;

  for (let y = 0; y < evalH; y++) {
    for (let x = 0; x < evalW; x++) {
      const idx = (y * evalW + x) * 4 + 3;
      const isTarget = targetCore[idx] > 45;
      const isTight = targetTight[idx] > 30;
      const isMed = targetMedium[idx] > 25;
      const isUser = userCore[idx] > 45;
      const isUserTight = userTight[idx] > 40;

      if (isTarget) {
        targetTotal += 1;
        if (x < txMin) txMin = x;
        if (x > txMax) txMax = x;
        if (y < tyMin) tyMin = y;
        if (y > tyMax) tyMax = y;
        if (isUserTight) targetCovered += 1;
      }
      if (isUser) {
        userTotal += 1;
        if (x < uxMin) uxMin = x;
        if (x > uxMax) uxMax = x;
        if (y < uyMin) uyMin = y;
        if (y > uyMax) uyMax = y;
        if (isTight) userInsideTight += 1;
        if (isMed) userInsideMedium += 1;
      }
    }
  }

  const minInk = isWordMode ? 45 : 30;
  if (userTotal < minInk) {
    return { passed: false, score: 0, feedback: 'Draw full strokes across the guide before checking.' };
  }

  // 3. Stroke-by-stroke path accuracy (sample every user stroke evenly along its trajectory)
  let strokeSamplesTotal = 0;
  let strokeSamplesTight = 0;
  let strokeSamplesOff = 0;
  let strayStrokeCount = 0;

  for (const pts of strokes) {
    if (!pts || !pts.length) continue;
    let sTotal = 0;
    let sOn = 0;
    const samplePt = (px, py) => {
      const sx = Math.max(0, Math.min(evalW - 1, Math.round(px * scale)));
      const sy = Math.max(0, Math.min(evalH - 1, Math.round(py * scale)));
      const aTight = targetTight[(sy * evalW + sx) * 4 + 3];
      const aMed = targetMedium[(sy * evalW + sx) * 4 + 3];
      sTotal += 1;
      strokeSamplesTotal += 1;
      if (aTight > 30) {
        sOn += 1;
        strokeSamplesTight += 1;
      } else if (aMed > 25) {
        sOn += 0.55;
        strokeSamplesTight += 0.55;
      } else {
        strokeSamplesOff += 1;
      }
    };

    if (pts.length === 1) {
      samplePt(pts[0].x, pts[0].y);
    } else {
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const steps = Math.max(1, Math.ceil(dist / 4));
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          samplePt(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t);
        }
      }
    }
    if (sTotal >= 4 && sOn / sTotal < 0.42) {
      strayStrokeCount += 1;
    }
  }

  const coverage = targetTotal > 0 ? targetCovered / targetTotal : 0;
  const precision = userTotal > 0 ? (0.72 * userInsideTight + 0.28 * userInsideMedium) / userTotal : 0;
  const strokePathAccuracy = strokeSamplesTotal > 0 ? strokeSamplesTight / strokeSamplesTotal : 0;

  // 4. Subtract external pixels drawn outside the glyph corridor (prevents scribbling/over-filling!)
  const outsidePixels = Math.max(0, userTotal - userInsideTight);
  const outsideRatio = targetTotal > 0 ? outsidePixels / targetTotal : 1;
  const offPathRatio = strokeSamplesTotal > 0 ? strokeSamplesOff / strokeSamplesTotal : 1;

  // 5. Bounding-box alignment & proportion score
  const tW = Math.max(1, txMax - txMin);
  const tH = Math.max(1, tyMax - tyMin);
  const uW = Math.max(1, uxMax - uxMin);
  const uH = Math.max(1, uyMax - uyMin);
  const wRatio = Math.min(uW / tW, tW / uW);
  const hRatio = Math.min(uH / tH, tH / uH);
  const centerShift = Math.hypot(
    ((uxMin + uxMax) / 2 - (txMin + txMax) / 2) / evalW,
    ((uyMin + uyMax) / 2 - (tyMin + tyMax) / 2) / evalH
  );
  const bboxScore = Math.max(0, Math.min(1, (0.45 * wRatio + 0.45 * hRatio + 0.1 * Math.max(0, 1 - centerShift * 3))));

  // #15: Blend stroke-order, direction & shape similarity scoring (when guide strokes are available)
  const seq = !isWordMode && Array.isArray(guideStrokes) && guideStrokes.length
    ? scoreStrokeSequences(strokes, guideStrokes, displayW, displayH)
    : null;
  const rawPixelScore =
    0.36 * coverage +
    0.32 * strokePathAccuracy +
    0.20 * precision +
    0.12 * bboxScore -
    0.42 * outsideRatio -
    0.08 * strayStrokeCount;
  const rawScore = seq
    ? 0.72 * rawPixelScore + 0.28 * seq.orderScore - (seq.reversedCount > 0 ? 0.06 * seq.reversedCount : 0)
    : rawPixelScore;

  const score = Math.max(0, Math.min(100, Math.round(rawScore * 100)));

  const minCov = isWordMode ? 0.50 : 0.56;
  const minStrokeAcc = isWordMode ? 0.58 : 0.64;
  const maxOutside = isWordMode ? 0.62 : 0.50;
  const passScore = isWordMode ? 62 : 68;

  if (outsideRatio > maxOutside || offPathRatio > 0.42 || strayStrokeCount >= 2) {
    return {
      passed: false,
      score,
      orderScore: seq ? Math.round(seq.orderScore * 100) : null,
      feedback: `Too many strokes outside "${glyph}" (${score}% stroke accuracy) — trace closely along the outline.`
    };
  }
  if (coverage < minCov) {
    return {
      passed: false,
      score,
      orderScore: seq ? Math.round(seq.orderScore * 100) : null,
      feedback: `Finish tracing all strokes of "${glyph}" (${score}% stroke accuracy).`
    };
  }
  if (strokePathAccuracy < minStrokeAcc) {
    return {
      passed: false,
      score,
      orderScore: seq ? Math.round(seq.orderScore * 100) : null,
      feedback: `Keep your stroke paths aligned with "${glyph}" (${score}% stroke accuracy).`
    };
  }
  if (seq && seq.reversedCount > 0 && score < passScore + 8) {
    const firstRev = seq.details.find((d) => d.reversed);
    return {
      passed: false,
      score,
      orderScore: Math.round(seq.orderScore * 100),
      feedback: `Stroke ${firstRev ? firstRev.idx + 1 : 1} looked reversed — follow the arrow direction (${score}% match).`
    };
  }
  if (score >= passScore) {
    return {
      passed: true,
      score,
      orderScore: seq ? Math.round(seq.orderScore * 100) : null,
      feedback: seq && seq.strokeCountMatch
        ? `Great stroke order & shape! ${score}% match!`
        : `Great stroke accuracy! ${score}% match!`
    };
  }
  return {
    passed: false,
    score,
    orderScore: seq ? Math.round(seq.orderScore * 100) : null,
    feedback: `Almost there (${score}% stroke accuracy) — compare with the overlay and try again!`
  };
}
