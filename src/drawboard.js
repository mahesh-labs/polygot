/**
 * Interactive Character, Word & Sentence Handwriting Canvas (Duolingo-style).
 * Supports single-glyph square tracing (280x280) and wide word/sentence writing (520x170)
 * across Japanese, Spanish, Malayalam, and any community language.
 */

function computeFittedFont(ctx, text, maxWidth, maxHeight) {
  let size = Math.round(maxHeight * 0.64);
  const minSize = 26;
  const family = '"Noto Sans JP", "Noto Sans Malayalam", "Noto Sans Tamil", "Noto Sans Kannada", "Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans CJK SC", "Noto Sans CJK KR", "Noto Sans Arabic", "Nunito", sans-serif';
  while (size > minSize) {
    ctx.font = `700 ${size}px ${family}`;
    const w = ctx.measureText(text).width;
    if (w <= maxWidth * 0.86) break;
    size -= 4;
  }
  return `700 ${size}px ${family}`;
}

function extractGlyphStrokeGuides(glyph, width, height, rtl = false) {
  const sampleW = 120;
  const sampleH = Math.max(60, Math.round((height / width) * sampleW));
  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.font = computeFittedFont(ctx, glyph, sampleW, sampleH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, sampleW / 2, sampleH / 2 + 1);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  const labels = new Int32Array(sampleW * sampleH);
  const comps = [];
  let nextLabel = 1;
  const stack = [];

  for (let y = 0; y < sampleH; y++) {
    for (let x = 0; x < sampleW; x++) {
      const p = y * sampleW + x;
      if (labels[p] !== 0 || data[p * 4 + 3] <= 50) continue;
      const lid = nextLabel++;
      const pts = [];
      stack.length = 0;
      stack.push(p);
      labels[p] = lid;
      let minX = x, maxX = x, minY = y, maxY = y;
      while (stack.length) {
        const cur = stack.pop();
        const cx = cur % sampleW;
        const cy = (cur - cx) / sampleW;
        pts.push([cx, cy]);
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= sampleH) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            if (nx < 0 || nx >= sampleW) continue;
            const np = ny * sampleW + nx;
            if (labels[np] === 0 && data[np * 4 + 3] > 50) {
              labels[np] = lid;
              stack.push(np);
            }
          }
        }
      }
      if (pts.length >= 10) {
        comps.push({ pts, minX, maxX, minY, maxY });
      }
    }
  }

  comps.sort((a, b) => {
    const rowA = Math.floor(a.minY / 18);
    const rowB = Math.floor(b.minY / 18);
    if (rowA !== rowB) return rowA - rowB;
    return rtl ? b.maxX - a.maxX : a.minX - b.minX;
  });

  const sx = width / sampleW;
  const sy = height / sampleH;
  const guides = [];

  comps.slice(0, 6).forEach((comp) => {
    const spanX = comp.maxX - comp.minX;
    const spanY = comp.maxY - comp.minY;
    const horizontal = spanX >= spanY * 1.05;
    const slices = 5;
    const path = [];

    if (horizontal) {
      for (let i = 0; i < slices; i++) {
        const t0 = i / slices;
        const t1 = (i + 1) / slices;
        const x0 = comp.minX + spanX * (rtl ? 1 - t1 : t0);
        const x1 = comp.minX + spanX * (rtl ? 1 - t0 : t1);
        let sumX = 0, sumY = 0, cnt = 0;
        for (const [px, py] of comp.pts) {
          if (px >= x0 && px <= x1) {
            sumX += px;
            sumY += py;
            cnt += 1;
          }
        }
        if (cnt > 0) path.push({ x: (sumX / cnt) * sx, y: (sumY / cnt) * sy });
      }
    } else {
      for (let i = 0; i < slices; i++) {
        const y0 = comp.minY + (spanY * i) / slices;
        const y1 = comp.minY + (spanY * (i + 1)) / slices;
        let sumX = 0, sumY = 0, cnt = 0;
        for (const [px, py] of comp.pts) {
          if (py >= y0 && py <= y1) {
            sumX += px;
            sumY += py;
            cnt += 1;
          }
        }
        if (cnt > 0) path.push({ x: (sumX / cnt) * sx, y: (sumY / cnt) * sy });
      }
    }

    if (path.length >= 2) {
      guides.push(path);
    }
  });

  return guides;
}

export function mountDrawBoard(container, {
  glyph,
  width = 280,
  height = 280,
  ruled = false,
  rtl = false,
  guideMode = 'arrows',
  strokeGuides = null,
  strokes = [],
  onStrokesChange
}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = container.querySelector('#char-draw-canvas') || container.querySelector('canvas');
  if (!canvas) return null;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = '100%';
  canvas.style.maxWidth = `${width}px`;
  canvas.style.aspectRatio = `${width} / ${height}`;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  let currentStrokes = strokes.map((s) => s.map((pt) => ({ ...pt })));
  let activeStroke = null;
  let overlayResult = false;
  const inkWidth = ruled ? 7 : 13;
  const computedGuides = Array.isArray(strokeGuides) && strokeGuides.length
    ? strokeGuides
    : extractGlyphStrokeGuides(glyph, width, height, rtl);

  function isLightTheme() {
    return document.body.classList.contains('theme-light');
  }

  function drawStrokeGuideArrows() {
    if (!computedGuides.length) return;
    const light = isLightTheme();
    const arrowColor = light ? 'rgba(180, 83, 9, 0.8)' : 'rgba(253, 224, 71, 0.88)';
    const dotBg = light ? '#eab308' : '#f5b800';
    const dotText = '#1a1204';

    ctx.save();
    computedGuides.forEach((pts, idx) => {
      if (pts.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = arrowColor;
      ctx.lineWidth = ruled ? 2 : 2.6;
      ctx.setLineDash([5, 4]);
      ctx.lineCap = 'round';
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const pEnd = pts[pts.length - 1];
      const pPrev = pts[pts.length - 2];
      const ang = Math.atan2(pEnd.y - pPrev.y, pEnd.x - pPrev.x);
      const headLen = ruled ? 7 : 9;
      ctx.fillStyle = arrowColor;
      ctx.beginPath();
      ctx.moveTo(pEnd.x, pEnd.y);
      ctx.lineTo(pEnd.x - headLen * Math.cos(ang - 0.5), pEnd.y - headLen * Math.sin(ang - 0.5));
      ctx.lineTo(pEnd.x - headLen * Math.cos(ang + 0.5), pEnd.y - headLen * Math.sin(ang + 0.5));
      ctx.closePath();
      ctx.fill();

      const r = ruled ? 8 : 10;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, r, 0, Math.PI * 2);
      ctx.fillStyle = dotBg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = light ? '#ffffff' : '#1c1810';
      ctx.stroke();

      ctx.fillStyle = dotText;
      ctx.font = `800 ${ruled ? 9 : 11}px "Nunito", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), pts[0].x, pts[0].y + 0.5);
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
      ctx.font = computeFittedFont(ctx, glyph, width, height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, width / 2, height / 2 + 3);
      ctx.restore();
      if (guideMode === 'arrows' && !overlayResult) {
        drawStrokeGuideArrows();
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
    currentStrokes.push(activeStroke);
    activeStroke = null;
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
    evaluate() {
      const res = evaluateDrawing(glyph, currentStrokes, width, height, ruled);
      overlayResult = true;
      redraw();
      return res;
    },
    getStrokes() {
      return currentStrokes;
    }
  };
}

export function evaluateDrawing(glyph, strokes, displayW = 280, displayH = 280, isWordMode = false) {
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

  // Final stroke-accurate score with explicit external-pixel subtraction & stray-stroke penalty
  const rawScore =
    0.36 * coverage +
    0.32 * strokePathAccuracy +
    0.20 * precision +
    0.12 * bboxScore -
    0.42 * outsideRatio -
    0.08 * strayStrokeCount;

  const score = Math.max(0, Math.min(100, Math.round(rawScore * 100)));

  const minCov = isWordMode ? 0.50 : 0.56;
  const minStrokeAcc = isWordMode ? 0.58 : 0.64;
  const maxOutside = isWordMode ? 0.62 : 0.50;
  const passScore = isWordMode ? 62 : 68;

  if (outsideRatio > maxOutside || offPathRatio > 0.42 || strayStrokeCount >= 2) {
    return {
      passed: false,
      score,
      feedback: `Too many strokes outside "${glyph}" (${score}% stroke accuracy) — trace closely along the outline.`
    };
  }
  if (coverage < minCov) {
    return {
      passed: false,
      score,
      feedback: `Finish tracing all strokes of "${glyph}" (${score}% stroke accuracy).`
    };
  }
  if (strokePathAccuracy < minStrokeAcc) {
    return {
      passed: false,
      score,
      feedback: `Keep your stroke paths aligned with "${glyph}" (${score}% stroke accuracy).`
    };
  }
  if (score >= passScore) {
    return {
      passed: true,
      score,
      feedback: `Great stroke accuracy! ${score}% match!`
    };
  }
  return {
    passed: false,
    score,
    feedback: `Almost there (${score}% stroke accuracy) — compare with the overlay and try again!`
  };
}
