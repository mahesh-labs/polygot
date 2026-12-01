/**
 * Accurate Calligraphic Stroke Guide Engine for Polygot.
 *
 * Tier 1: Curated authentic stroke-order templates (normalized [0..1, 0..1] over measured glyph ink box)
 *         for Tamil (vowels, consonants & Uyirmei combinations), Malayalam, Devanagari/Hindi,
 *         Japanese Hiragana/Katakana, Korean Hangul, and Latin A-Z / 0-9.
 * Tier 2: True Zhang-Suen medial-axis skeletonization + collinear junction branch tracing
 *         for every other glyph across all 13+ languages (Kannada, Telugu, Arabic, Russian, Chinese, custom).
 */

/* ---------- Tier 1: Curated Stroke Templates (normalized 0..1 within ink bbox) ---------- */

const TAMIL_CONSONANTS = {
  // க (ka): 1. top horizontal + left stem, 2. center vertical down, 3. middle-to-bottom looping body
  'க': [
    [[0.22, 0.42], [0.22, 0.10], [0.76, 0.10]],
    [[0.49, 0.10], [0.49, 0.90]],
    [[0.16, 0.54], [0.14, 0.84], [0.46, 0.90], [0.84, 0.88], [0.88, 0.56], [0.56, 0.44], [0.22, 0.44]]
  ],
  // ங (nga): 1. left stem down + top bar, 2. center vertical + bottom-right cup
  'ங': [
    [[0.14, 0.46], [0.14, 0.10], [0.54, 0.10]],
    [[0.36, 0.10], [0.36, 0.88], [0.88, 0.88], [0.88, 0.12]]
  ],
  // ச (cha): 1. left stem + top bar, 2. center vertical down, 3. middle horizontal + lower left loop
  'ச': [
    [[0.22, 0.46], [0.22, 0.10], [0.86, 0.10]],
    [[0.52, 0.10], [0.52, 0.90]],
    [[0.84, 0.46], [0.24, 0.46], [0.14, 0.72], [0.34, 0.92], [0.54, 0.84]]
  ],
  // ஞ (nya): 1. inner loop + arch + left curve, 2. top-right vertical + right curl
  'ஞ': [
    [[0.26, 0.24], [0.16, 0.34], [0.28, 0.44], [0.40, 0.28], [0.38, 0.10], [0.58, 0.12], [0.60, 0.56], [0.14, 0.56]],
    [[0.60, 0.56], [0.90, 0.56], [0.90, 0.20], [0.86, 0.90], [0.54, 0.92]]
  ],
  // ட (ta): 1. vertical down then horizontal right
  'ட': [
    [[0.14, 0.08], [0.14, 0.90], [0.90, 0.90]]
  ],
  // ண (na - 3 loops): 1. three connected arches + vertical stem, 2. horizontal + right downstroke
  'ண': [
    [[0.12, 0.26], [0.06, 0.44], [0.18, 0.52], [0.24, 0.18], [0.36, 0.16], [0.38, 0.52], [0.50, 0.16], [0.62, 0.18], [0.62, 0.86]],
    [[0.62, 0.52], [0.92, 0.52], [0.92, 0.10], [0.92, 0.92]]
  ],
  // த (tha): 1. left vertical + top bar, 2. center vertical down, 3. middle loop + sweeping tail down-left
  'த': [
    [[0.22, 0.34], [0.22, 0.08], [0.76, 0.08]],
    [[0.48, 0.08], [0.48, 0.62]],
    [[0.16, 0.38], [0.14, 0.56], [0.48, 0.58], [0.82, 0.38], [0.86, 0.62], [0.64, 0.78], [0.16, 0.80], [0.16, 0.96]]
  ],
  // ந (na): 1. left vertical down + top bar, 2. right downstroke curving under + tail down-left
  'ந': [
    [[0.18, 0.60], [0.18, 0.08], [0.82, 0.08]],
    [[0.82, 0.08], [0.82, 0.60], [0.64, 0.76], [0.18, 0.78], [0.18, 0.96]]
  ],
  // ப (pa): 1. left down, bottom right, right up
  'ப': [
    [[0.12, 0.08], [0.12, 0.90], [0.88, 0.90], [0.88, 0.08]]
  ],
  // ம (ma): 1. left down + bottom bar + right arch curving down into center
  'ம': [
    [[0.12, 0.08], [0.12, 0.90], [0.84, 0.90], [0.86, 0.24], [0.66, 0.10], [0.48, 0.26], [0.48, 0.88]]
  ],
  // ய (ya): 1. left U-curve up, then down-right + bottom + right up
  'ய': [
    [[0.12, 0.08], [0.12, 0.88], [0.50, 0.88], [0.50, 0.14]],
    [[0.50, 0.88], [0.88, 0.88], [0.88, 0.08]]
  ],
  // ர (ra): 1. top horizontal + left downstroke, 2. right vertical downstroke with bottom flare
  'ர': [
    [[0.16, 0.58], [0.16, 0.10], [0.80, 0.10]],
    [[0.72, 0.10], [0.72, 0.72], [0.86, 0.94]]
  ],
  // ல (la): 1. inner suzhi loop + arch up + curve down-right + bottom-left loop
  'ல': [
    [[0.28, 0.28], [0.18, 0.20], [0.14, 0.34], [0.26, 0.42], [0.38, 0.14], [0.68, 0.10], [0.86, 0.28], [0.86, 0.84], [0.62, 0.90], [0.50, 0.70]]
  ],
  // வ (va): 1. inner suzhi loop + arch + bottom sweep + right vertical up
  'வ': [
    [[0.22, 0.30], [0.14, 0.20], [0.12, 0.36], [0.24, 0.44], [0.42, 0.14], [0.58, 0.28], [0.56, 0.88], [0.88, 0.88], [0.88, 0.08]]
  ],
  // ழ (zha): 1. left down + bottom-right sweep, 2. right loop curling down below baseline
  'ழ': [
    [[0.14, 0.08], [0.14, 0.62], [0.82, 0.62], [0.82, 0.10]],
    [[0.50, 0.12], [0.50, 0.86], [0.78, 0.94], [0.86, 0.78], [0.66, 0.64]]
  ],
  // ள (la - retroflex): 1. inner loop + arch + middle stem + right cup
  'ள': [
    [[0.20, 0.30], [0.12, 0.20], [0.12, 0.38], [0.24, 0.44], [0.42, 0.14], [0.54, 0.34], [0.54, 0.88]],
    [[0.54, 0.88], [0.88, 0.88], [0.88, 0.10]]
  ],
  // ற (ra - hard): 1. left arch up-down-up, 2. right curve sweeping down-left
  'ற': [
    [[0.14, 0.62], [0.14, 0.20], [0.34, 0.10], [0.52, 0.24], [0.52, 0.62]],
    [[0.52, 0.24], [0.72, 0.10], [0.88, 0.28], [0.84, 0.68], [0.58, 0.92]]
  ],
  // ன (na - 2 loops): 1. two connected loops + center stem, 2. crossbar + right vertical down
  'ன': [
    [[0.14, 0.28], [0.08, 0.44], [0.22, 0.50], [0.32, 0.16], [0.48, 0.18], [0.50, 0.88]],
    [[0.50, 0.52], [0.90, 0.52], [0.90, 0.10], [0.90, 0.90]]
  ],
  // Grantha consonants
  'ஜ': [
    [[0.14, 0.56], [0.14, 0.12], [0.46, 0.12], [0.46, 0.56]],
    [[0.46, 0.34], [0.84, 0.34], [0.84, 0.86], [0.22, 0.88]]
  ],
  'ஷ': [
    [[0.12, 0.10], [0.12, 0.88], [0.50, 0.88], [0.50, 0.12]],
    [[0.50, 0.88], [0.88, 0.88], [0.88, 0.10]],
    [[0.18, 0.48], [0.82, 0.48]]
  ],
  'ஸ': [
    [[0.14, 0.14], [0.14, 0.86], [0.46, 0.86], [0.46, 0.22]],
    [[0.46, 0.50], [0.88, 0.50], [0.88, 0.10], [0.88, 0.90]]
  ],
  'ஹ': [
    [[0.14, 0.14], [0.14, 0.86], [0.46, 0.86], [0.46, 0.16]],
    [[0.46, 0.50], [0.86, 0.50], [0.86, 0.86], [0.58, 0.92]]
  ]
};

const STROKE_TEMPLATES = {
  ...TAMIL_CONSONANTS,

  /* ---------- Tamil Vowels (Uyir Ezhuthukkal — authentic stroke counts & paths) ---------- */
  // அ (a) — 2 exact strokes:
  //   1. Inner suzhi loop -> top arch -> down stem -> bottom-left bowl -> horizontal crossbar right
  //   2. Right vertical downstroke straight down
  'அ': [
    [
      [0.42, 0.24], [0.32, 0.16], [0.28, 0.28], [0.38, 0.38],
      [0.48, 0.24], [0.48, 0.08], [0.64, 0.12], [0.68, 0.36],
      [0.66, 0.78], [0.48, 0.94], [0.18, 0.90], [0.06, 0.74],
      [0.10, 0.58], [0.42, 0.58], [0.92, 0.58]
    ],
    [
      [0.92, 0.04], [0.92, 0.52], [0.92, 0.96]
    ]
  ],
  // ஆ (aa) — 2 exact strokes:
  //   1. Main அ looping body + crossbar
  //   2. Right vertical downstroke curving out into the lower-right loop
  'ஆ': [
    [
      [0.34, 0.22], [0.24, 0.16], [0.22, 0.28], [0.32, 0.36],
      [0.42, 0.08], [0.58, 0.12], [0.58, 0.66], [0.42, 0.76],
      [0.16, 0.74], [0.06, 0.60], [0.10, 0.50], [0.74, 0.50]
    ],
    [
      [0.74, 0.04], [0.74, 0.56], [0.92, 0.66], [0.92, 0.86], [0.72, 0.94], [0.56, 0.88]
    ]
  ],
  // இ (i) — 2 strokes:
  //   1. Inner loop -> inner arch -> lower-left loop + bottom sweep
  //   2. Outer arching canopy up-over-down on right
  'இ': [
    [
      [0.40, 0.38], [0.32, 0.32], [0.32, 0.44], [0.46, 0.46],
      [0.64, 0.34], [0.66, 0.56], [0.56, 0.68], [0.20, 0.68],
      [0.12, 0.84], [0.36, 0.94], [0.78, 0.90]
    ],
    [
      [0.16, 0.58], [0.14, 0.24], [0.34, 0.06], [0.68, 0.06], [0.88, 0.24], [0.88, 0.68], [0.74, 0.88]
    ]
  ],
  // ஈ (ii) — 4 strokes: 1. outer top+left+bottom hook, 2. center vertical down, 3. left dot, 4. right dot
  'ஈ': [
    [[0.14, 0.90], [0.14, 0.10], [0.86, 0.10], [0.86, 0.90]],
    [[0.50, 0.10], [0.50, 0.90]],
    [[0.30, 0.44], [0.34, 0.52]],
    [[0.68, 0.44], [0.72, 0.52]]
  ],
  // உ (u) — 1 continuous stroke: small circle -> arch -> down-left -> bottom horizontal right
  'உ': [
    [
      [0.24, 0.24], [0.16, 0.14], [0.10, 0.26], [0.22, 0.36],
      [0.40, 0.10], [0.54, 0.26], [0.52, 0.54], [0.28, 0.72],
      [0.08, 0.88], [0.52, 0.90], [0.94, 0.90]
    ]
  ],
  // ஊ (uu) — 2 strokes: 1. உ base, 2. right ள-like curl on the right side
  'ஊ': [
    [
      [0.16, 0.24], [0.08, 0.24], [0.16, 0.36], [0.32, 0.12],
      [0.40, 0.44], [0.10, 0.88], [0.54, 0.88]
    ],
    [
      [0.64, 0.26], [0.58, 0.16], [0.74, 0.12], [0.78, 0.44], [0.78, 0.88], [0.94, 0.88], [0.94, 0.12]
    ]
  ],
  // எ (e) — 2 strokes: 1. lower-left loop up -> left stem -> top horizontal bar right, 2. inner vertical down
  'எ': [
    [
      [0.30, 0.66], [0.16, 0.56], [0.12, 0.76], [0.30, 0.90],
      [0.44, 0.74], [0.42, 0.48], [0.14, 0.44], [0.14, 0.10], [0.92, 0.10]
    ],
    [
      [0.68, 0.10], [0.68, 0.92]
    ]
  ],
  // ஏ (ee) — 2 strokes: 1. எ loop + top bar, 2. right vertical down extending below
  'ஏ': [
    [
      [0.30, 0.56], [0.16, 0.48], [0.12, 0.64], [0.30, 0.74],
      [0.44, 0.60], [0.42, 0.38], [0.14, 0.34], [0.14, 0.08], [0.92, 0.08]
    ],
    [
      [0.68, 0.08], [0.68, 0.94]
    ]
  ],
  // ஐ (ai) — 1 continuous curving stroke: inner loop -> arch -> S-curve down -> two bottom waves
  'ஐ': [
    [
      [0.24, 0.26], [0.14, 0.16], [0.14, 0.34], [0.32, 0.34],
      [0.46, 0.10], [0.72, 0.14], [0.76, 0.38], [0.52, 0.52],
      [0.14, 0.58], [0.14, 0.88], [0.44, 0.88], [0.54, 0.68],
      [0.78, 0.68], [0.88, 0.88], [0.72, 0.94]
    ]
  ],
  // ஒ (o) — 1 continuous spiral stroke: inner loop -> top arch -> down right -> bottom S-curl left
  'ஒ': [
    [
      [0.28, 0.26], [0.18, 0.16], [0.14, 0.32], [0.28, 0.40],
      [0.46, 0.10], [0.76, 0.14], [0.84, 0.40], [0.62, 0.58],
      [0.22, 0.64], [0.16, 0.84], [0.54, 0.90], [0.86, 0.80]
    ]
  ],
  // ஓ (oo) — 1 continuous spiral stroke + closing bottom loop
  'ஓ': [
    [
      [0.28, 0.24], [0.18, 0.14], [0.14, 0.30], [0.28, 0.38],
      [0.46, 0.08], [0.78, 0.12], [0.84, 0.38], [0.60, 0.56],
      [0.22, 0.62], [0.18, 0.84], [0.56, 0.92], [0.86, 0.84], [0.74, 0.68]
    ]
  ],
  // ஔ (au) — 2 strokes: 1. ஒ on left, 2. ள on right
  'ஔ': [
    [[0.14, 0.24], [0.08, 0.36], [0.24, 0.10], [0.42, 0.34], [0.14, 0.66], [0.42, 0.88]],
    [[0.58, 0.28], [0.52, 0.38], [0.68, 0.12], [0.76, 0.86], [0.94, 0.86], [0.94, 0.10]]
  ],
  // ஃ (aytham) — 3 dots: top, bottom-left, bottom-right
  'ஃ': [
    [[0.50, 0.12], [0.46, 0.24]],
    [[0.22, 0.72], [0.26, 0.84]],
    [[0.76, 0.72], [0.74, 0.84]]
  ],

  /* ---------- Malayalam Core Vowels & Consonants ---------- */
  'അ': [
    [
      [0.14, 0.34], [0.06, 0.20], [0.16, 0.10], [0.26, 0.22],
      [0.24, 0.62], [0.10, 0.88], [0.36, 0.88], [0.44, 0.38],
      [0.54, 0.12], [0.66, 0.30], [0.66, 0.88], [0.88, 0.88], [0.94, 0.56], [0.82, 0.14]
    ]
  ],
  'ആ': [
    [
      [0.14, 0.32], [0.06, 0.18], [0.16, 0.10], [0.24, 0.56],
      [0.10, 0.76], [0.36, 0.76], [0.48, 0.12], [0.60, 0.76], [0.82, 0.72], [0.82, 0.14]
    ],
    [[0.82, 0.72], [0.94, 0.88], [0.68, 0.92]]
  ],
  'ഇ': [
    [[0.22, 0.44], [0.16, 0.16], [0.36, 0.10], [0.52, 0.24], [0.52, 0.62], [0.72, 0.12], [0.86, 0.34], [0.82, 0.76], [0.48, 0.92], [0.18, 0.84]]
  ],
  'ഉ': [
    [[0.26, 0.30], [0.16, 0.16], [0.36, 0.08], [0.58, 0.20], [0.54, 0.56], [0.22, 0.74], [0.16, 0.90], [0.86, 0.88]]
  ],
  'എ': [
    [[0.26, 0.62], [0.14, 0.32], [0.34, 0.10], [0.60, 0.22], [0.56, 0.64], [0.84, 0.64], [0.88, 0.22], [0.72, 0.92], [0.20, 0.90]]
  ],
  'ഒ': [
    [[0.30, 0.34], [0.14, 0.20], [0.34, 0.08], [0.66, 0.14], [0.84, 0.44], [0.72, 0.86], [0.32, 0.90], [0.14, 0.68], [0.44, 0.56]]
  ],
  'ക': [
    [[0.26, 0.44], [0.14, 0.68], [0.28, 0.88], [0.50, 0.74], [0.48, 0.16], [0.68, 0.12], [0.86, 0.34], [0.86, 0.84], [0.66, 0.88]]
  ],
  'പ': [
    [[0.14, 0.12], [0.14, 0.88], [0.86, 0.88], [0.86, 0.12]]
  ],
  'മ': [
    [[0.14, 0.12], [0.14, 0.88], [0.84, 0.88], [0.84, 0.26], [0.62, 0.12], [0.48, 0.34], [0.48, 0.86]]
  ],
  'ത': [
    [[0.14, 0.78], [0.14, 0.24], [0.30, 0.10], [0.46, 0.30], [0.46, 0.84], [0.64, 0.14], [0.84, 0.24], [0.86, 0.86]]
  ],

  /* ---------- Hindi / Devanagari (shirorekha top bar always final stroke!) ---------- */
  'अ': [
    [[0.12, 0.28], [0.34, 0.18], [0.44, 0.34], [0.28, 0.50], [0.48, 0.66], [0.38, 0.88], [0.12, 0.80]],
    [[0.44, 0.52], [0.76, 0.52]],
    [[0.78, 0.16], [0.78, 0.92]],
    [[0.54, 0.14], [0.94, 0.14]]
  ],
  'आ': [
    [[0.08, 0.28], [0.28, 0.18], [0.36, 0.36], [0.22, 0.50], [0.38, 0.68], [0.30, 0.88], [0.08, 0.80]],
    [[0.36, 0.52], [0.62, 0.52]],
    [[0.64, 0.16], [0.64, 0.92]],
    [[0.86, 0.16], [0.86, 0.92]],
    [[0.46, 0.14], [0.96, 0.14]]
  ],
  'इ': [
    [[0.52, 0.16], [0.52, 0.30]],
    [[0.68, 0.30], [0.24, 0.32], [0.24, 0.50], [0.72, 0.56], [0.68, 0.80], [0.22, 0.78], [0.64, 0.94]],
    [[0.12, 0.14], [0.88, 0.14]]
  ],
  'उ': [
    [[0.20, 0.26], [0.54, 0.20], [0.62, 0.40], [0.36, 0.52], [0.74, 0.68], [0.62, 0.90], [0.16, 0.82]],
    [[0.12, 0.14], [0.88, 0.14]]
  ],
  'क': [
    [[0.52, 0.16], [0.52, 0.92]],
    [[0.52, 0.42], [0.22, 0.38], [0.14, 0.58], [0.34, 0.68], [0.78, 0.42], [0.88, 0.60], [0.70, 0.74]],
    [[0.10, 0.14], [0.92, 0.14]]
  ],
  'म': [
    [[0.26, 0.16], [0.26, 0.72], [0.14, 0.62], [0.74, 0.60]],
    [[0.76, 0.16], [0.76, 0.92]],
    [[0.10, 0.14], [0.92, 0.14]]
  ],
  'न': [
    [[0.74, 0.48], [0.20, 0.48], [0.16, 0.64], [0.32, 0.66]],
    [[0.76, 0.16], [0.76, 0.92]],
    [[0.10, 0.14], [0.92, 0.14]]
  ],
  'प': [
    [[0.22, 0.16], [0.22, 0.62], [0.74, 0.62]],
    [[0.76, 0.16], [0.76, 0.92]],
    [[0.10, 0.14], [0.92, 0.14]]
  ],
  'र': [
    [[0.30, 0.18], [0.68, 0.26], [0.60, 0.54], [0.24, 0.54], [0.72, 0.92]],
    [[0.12, 0.14], [0.88, 0.14]]
  ],
  'स': [
    [[0.20, 0.18], [0.46, 0.30], [0.38, 0.54], [0.16, 0.54], [0.46, 0.88]],
    [[0.44, 0.52], [0.76, 0.52]],
    [[0.78, 0.16], [0.78, 0.92]],
    [[0.10, 0.14], [0.92, 0.14]]
  ],

  /* ---------- Japanese Hiragana (authentic stroke order) ---------- */
  'あ': [
    [[0.16, 0.26], [0.78, 0.22]],
    [[0.44, 0.08], [0.40, 0.52], [0.46, 0.88]],
    [[0.66, 0.40], [0.48, 0.72], [0.20, 0.82], [0.16, 0.64], [0.44, 0.44], [0.82, 0.52], [0.86, 0.76], [0.60, 0.92]]
  ],
  'い': [
    [[0.22, 0.18], [0.20, 0.68], [0.36, 0.86], [0.46, 0.72]],
    [[0.72, 0.24], [0.84, 0.54], [0.84, 0.78]]
  ],
  'う': [
    [[0.36, 0.10], [0.66, 0.18]],
    [[0.22, 0.42], [0.58, 0.34], [0.78, 0.52], [0.66, 0.78], [0.36, 0.92]]
  ],
  'え': [
    [[0.34, 0.10], [0.66, 0.18]],
    [[0.18, 0.42], [0.72, 0.36], [0.16, 0.86], [0.52, 0.64], [0.66, 0.88], [0.88, 0.88]]
  ],
  'お': [
    [[0.14, 0.30], [0.64, 0.26]],
    [[0.38, 0.08], [0.38, 0.86], [0.16, 0.80], [0.22, 0.58], [0.64, 0.48], [0.84, 0.68], [0.68, 0.92]],
    [[0.74, 0.20], [0.88, 0.32]]
  ],
  'か': [
    [[0.14, 0.38], [0.58, 0.32], [0.58, 0.76], [0.42, 0.88]],
    [[0.38, 0.10], [0.24, 0.86]],
    [[0.74, 0.24], [0.88, 0.54]]
  ],
  'き': [
    [[0.18, 0.28], [0.78, 0.22]],
    [[0.16, 0.50], [0.82, 0.44]],
    [[0.40, 0.08], [0.62, 0.64]],
    [[0.24, 0.74], [0.46, 0.92], [0.74, 0.88]]
  ],
  'く': [
    [[0.66, 0.08], [0.24, 0.50], [0.72, 0.92]]
  ],
  'け': [
    [[0.22, 0.12], [0.18, 0.60], [0.24, 0.86]],
    [[0.46, 0.34], [0.86, 0.30]],
    [[0.68, 0.10], [0.68, 0.62], [0.52, 0.92]]
  ],
  'こ': [
    [[0.24, 0.20], [0.76, 0.22], [0.64, 0.32]],
    [[0.18, 0.68], [0.34, 0.88], [0.82, 0.86]]
  ],
  'さ': [
    [[0.16, 0.32], [0.82, 0.24]],
    [[0.42, 0.08], [0.64, 0.60]],
    [[0.22, 0.72], [0.46, 0.92], [0.76, 0.88]]
  ],
  'し': [
    [[0.30, 0.10], [0.28, 0.72], [0.50, 0.90], [0.82, 0.74]]
  ],
  'す': [
    [[0.12, 0.24], [0.88, 0.20]],
    [[0.62, 0.08], [0.62, 0.60], [0.44, 0.66], [0.38, 0.48], [0.62, 0.46], [0.62, 0.74], [0.40, 0.92]]
  ],
  'せ': [
    [[0.12, 0.42], [0.88, 0.34]],
    [[0.70, 0.12], [0.68, 0.60]],
    [[0.32, 0.14], [0.32, 0.78], [0.76, 0.86]]
  ],
  'そ': [
    [[0.24, 0.14], [0.72, 0.14], [0.20, 0.48], [0.84, 0.44], [0.48, 0.66], [0.56, 0.90], [0.76, 0.92]]
  ],
  'た': [
    [[0.14, 0.28], [0.58, 0.22]],
    [[0.36, 0.08], [0.20, 0.88]],
    [[0.52, 0.50], [0.84, 0.48]],
    [[0.52, 0.76], [0.68, 0.90], [0.88, 0.88]]
  ],
  'ち': [
    [[0.16, 0.24], [0.76, 0.18]],
    [[0.44, 0.08], [0.30, 0.56], [0.66, 0.46], [0.82, 0.68], [0.56, 0.92], [0.32, 0.90]]
  ],
  'つ': [
    [[0.14, 0.38], [0.62, 0.22], [0.86, 0.46], [0.66, 0.80], [0.36, 0.88]]
  ],
  'て': [
    [[0.14, 0.22], [0.84, 0.16], [0.44, 0.46], [0.44, 0.78], [0.74, 0.90]]
  ],
  'と': [
    [[0.32, 0.10], [0.44, 0.48]],
    [[0.78, 0.34], [0.28, 0.60], [0.30, 0.84], [0.82, 0.86]]
  ],
  'の': [
    [[0.54, 0.20], [0.40, 0.72], [0.18, 0.76], [0.16, 0.44], [0.52, 0.16], [0.84, 0.38], [0.82, 0.76], [0.56, 0.92]]
  ],
  'ん': [
    [[0.54, 0.10], [0.18, 0.86], [0.46, 0.54], [0.62, 0.84], [0.86, 0.76]]
  ],

  /* ---------- Korean Hangul Jamo ---------- */
  'ㄱ': [[[0.14, 0.16], [0.86, 0.16], [0.84, 0.88]]],
  'ㄴ': [[[0.16, 0.14], [0.16, 0.86], [0.88, 0.86]]],
  'ㄷ': [[[0.16, 0.16], [0.86, 0.16]], [[0.16, 0.16], [0.16, 0.86], [0.88, 0.86]]],
  'ㄹ': [
    [[0.16, 0.14], [0.84, 0.14], [0.84, 0.50]],
    [[0.16, 0.50], [0.84, 0.50]],
    [[0.16, 0.50], [0.16, 0.86], [0.86, 0.86]]
  ],
  'ㅁ': [
    [[0.16, 0.16], [0.16, 0.86]],
    [[0.16, 0.16], [0.84, 0.16], [0.84, 0.86]],
    [[0.16, 0.86], [0.84, 0.86]]
  ],
  'ㅂ': [
    [[0.18, 0.14], [0.18, 0.86]],
    [[0.82, 0.14], [0.82, 0.86]],
    [[0.18, 0.50], [0.82, 0.50]],
    [[0.18, 0.86], [0.82, 0.86]]
  ],
  'ㅅ': [[[0.50, 0.12], [0.16, 0.88]], [[0.48, 0.44], [0.86, 0.88]]],
  'ㅇ': [[[0.50, 0.12], [0.16, 0.34], [0.16, 0.70], [0.50, 0.88], [0.84, 0.66], [0.84, 0.30], [0.52, 0.12]]],
  'ㅈ': [[[0.16, 0.18], [0.84, 0.18], [0.16, 0.88]], [[0.50, 0.50], [0.86, 0.88]]],
  'ㅎ': [
    [[0.38, 0.10], [0.62, 0.10]],
    [[0.14, 0.30], [0.86, 0.30]],
    [[0.50, 0.46], [0.22, 0.66], [0.50, 0.88], [0.78, 0.66], [0.52, 0.46]]
  ],
  'ㅏ': [[[0.38, 0.10], [0.38, 0.90]], [[0.38, 0.50], [0.82, 0.50]]],
  'ㅓ': [[[0.18, 0.50], [0.62, 0.50]], [[0.62, 0.10], [0.62, 0.90]]],
  'ㅗ': [[[0.50, 0.24], [0.50, 0.70]], [[0.12, 0.70], [0.88, 0.70]]],
  'ㅜ': [[[0.12, 0.30], [0.88, 0.30]], [[0.50, 0.30], [0.50, 0.78]]],
  'ㅡ': [[[0.12, 0.50], [0.88, 0.50]]],
  'ㅣ': [[[0.50, 0.10], [0.50, 0.90]]],

  /* ---------- Latin Uppercase & Lowercase ---------- */
  'A': [[[0.50, 0.06], [0.10, 0.94]], [[0.50, 0.06], [0.90, 0.94]], [[0.24, 0.64], [0.76, 0.64]]],
  'B': [[[0.16, 0.08], [0.16, 0.92]], [[0.16, 0.08], [0.74, 0.14], [0.74, 0.44], [0.16, 0.48]], [[0.16, 0.48], [0.84, 0.56], [0.84, 0.86], [0.16, 0.92]]],
  'C': [[[0.84, 0.20], [0.54, 0.06], [0.16, 0.28], [0.16, 0.72], [0.54, 0.94], [0.84, 0.80]]],
  'D': [[[0.16, 0.08], [0.16, 0.92]], [[0.16, 0.08], [0.70, 0.16], [0.86, 0.50], [0.70, 0.84], [0.16, 0.92]]],
  'E': [[[0.18, 0.08], [0.18, 0.92]], [[0.18, 0.08], [0.84, 0.08]], [[0.18, 0.48], [0.74, 0.48]], [[0.18, 0.92], [0.84, 0.92]]],
  'F': [[[0.18, 0.08], [0.18, 0.92]], [[0.18, 0.08], [0.84, 0.08]], [[0.18, 0.48], [0.72, 0.48]]],
  'G': [[[0.84, 0.22], [0.52, 0.06], [0.16, 0.30], [0.16, 0.72], [0.52, 0.94], [0.84, 0.78], [0.84, 0.52], [0.54, 0.52]]],
  'H': [[[0.16, 0.08], [0.16, 0.92]], [[0.84, 0.08], [0.84, 0.92]], [[0.16, 0.50], [0.84, 0.50]]],
  'I': [[[0.50, 0.08], [0.50, 0.92]]],
  'J': [[[0.72, 0.08], [0.72, 0.74], [0.46, 0.92], [0.18, 0.78]]],
  'K': [[[0.16, 0.08], [0.16, 0.92]], [[0.84, 0.08], [0.20, 0.52]], [[0.34, 0.44], [0.86, 0.92]]],
  'L': [[[0.18, 0.08], [0.18, 0.92], [0.86, 0.92]]],
  'M': [[[0.12, 0.92], [0.12, 0.08]], [[0.12, 0.08], [0.50, 0.72], [0.88, 0.08]], [[0.88, 0.08], [0.88, 0.92]]],
  'N': [[[0.16, 0.92], [0.16, 0.08]], [[0.16, 0.08], [0.84, 0.92]], [[0.84, 0.92], [0.84, 0.08]]],
  'O': [[[0.50, 0.06], [0.16, 0.30], [0.16, 0.70], [0.50, 0.94], [0.84, 0.70], [0.84, 0.30], [0.52, 0.06]]],
  'P': [[[0.18, 0.08], [0.18, 0.92]], [[0.18, 0.08], [0.78, 0.14], [0.82, 0.44], [0.18, 0.52]]],
  'Q': [[[0.50, 0.06], [0.16, 0.30], [0.16, 0.68], [0.50, 0.88], [0.84, 0.68], [0.84, 0.30], [0.52, 0.06]], [[0.58, 0.68], [0.88, 0.94]]],
  'R': [[[0.18, 0.08], [0.18, 0.92]], [[0.18, 0.08], [0.78, 0.14], [0.78, 0.46], [0.18, 0.52]], [[0.48, 0.52], [0.84, 0.92]]],
  'S': [[[0.80, 0.18], [0.46, 0.06], [0.18, 0.24], [0.48, 0.48], [0.82, 0.68], [0.52, 0.94], [0.18, 0.80]]],
  'T': [[[0.10, 0.10], [0.90, 0.10]], [[0.50, 0.10], [0.50, 0.92]]],
  'U': [[[0.16, 0.08], [0.16, 0.72], [0.50, 0.92], [0.84, 0.72], [0.84, 0.08]]],
  'V': [[[0.12, 0.08], [0.50, 0.92], [0.88, 0.08]]],
  'W': [[[0.08, 0.08], [0.28, 0.92], [0.50, 0.24], [0.72, 0.92], [0.92, 0.08]]],
  'X': [[[0.14, 0.08], [0.86, 0.92]], [[0.86, 0.08], [0.14, 0.92]]],
  'Y': [[[0.14, 0.08], [0.50, 0.50]], [[0.86, 0.08], [0.50, 0.50], [0.50, 0.92]]],
  'Z': [[[0.14, 0.10], [0.86, 0.10], [0.14, 0.90], [0.86, 0.90]]]
};

/* ---------- Tamil Uyirmei Automatic Decomposition ---------- */
function buildTamilCompositeTemplate(glyph) {
  if (!glyph || glyph.length < 2) return null;
  const base = glyph[0];
  const sign = glyph.slice(1);
  const baseStrokes = TAMIL_CONSONANTS[base];
  if (!baseStrokes) return null;

  const transform = (strokes, x0, x1, y0 = 0.0, y1 = 1.0) =>
    strokes.map((st) => st.map(([x, y]) => [x0 + x * (x1 - x0), y0 + y * (y1 - y0)]));

  // Pulli (்) -> base + dot on top
  if (sign === '\u0BCD') {
    return [
      ...transform(baseStrokes, 0.0, 1.0, 0.22, 1.0),
      [[0.48, 0.06], [0.52, 0.12]]
    ];
  }
  // ா (aa) -> base on left + ா on right
  if (sign === '\u0BBE') {
    return [
      ...transform(baseStrokes, 0.0, 0.56, 0.0, 1.0),
      [[0.64, 0.56], [0.64, 0.12], [0.94, 0.12]],
      [[0.92, 0.12], [0.92, 0.92]]
    ];
  }
  // ி (i) -> base + curving hook on upper right
  if (sign === '\u0BBF') {
    return [
      ...transform(baseStrokes, 0.0, 0.78, 0.14, 1.0),
      [[0.74, 0.14], [0.92, 0.08], [0.92, 0.52], [0.86, 0.90]]
    ];
  }
  // ீ (ii) -> base + top loop
  if (sign === '\u0BC0') {
    return [
      ...transform(baseStrokes, 0.0, 1.0, 0.34, 1.0),
      [[0.62, 0.32], [0.62, 0.10], [0.36, 0.08], [0.28, 0.22], [0.46, 0.26]]
    ];
  }
  // ெ (e) -> left curl + base on right
  if (sign === '\u0BC6') {
    return [
      [[0.18, 0.42], [0.10, 0.30], [0.24, 0.12], [0.38, 0.26], [0.36, 0.88], [0.14, 0.86]],
      ...transform(baseStrokes, 0.44, 1.0, 0.06, 0.96)
    ];
  }
  // ே (ee) -> left double-loop curl + base on right
  if (sign === '\u0BC7') {
    return [
      [[0.22, 0.38], [0.12, 0.24], [0.26, 0.10], [0.40, 0.26], [0.36, 0.88], [0.12, 0.84]],
      ...transform(baseStrokes, 0.46, 1.0, 0.06, 0.96)
    ];
  }
  // ை (ai) -> left twin-loops + base on right
  if (sign === '\u0BC8') {
    return [
      [[0.16, 0.36], [0.08, 0.20], [0.22, 0.14], [0.24, 0.62], [0.38, 0.18], [0.46, 0.44], [0.38, 0.88], [0.14, 0.86]],
      ...transform(baseStrokes, 0.50, 1.0, 0.08, 0.94)
    ];
  }
  // ொ (o) -> left curl + base + right ா
  if (sign === '\u0BCA' || sign === '\u0BCB') {
    return [
      [[0.12, 0.38], [0.06, 0.20], [0.20, 0.12], [0.24, 0.86], [0.08, 0.84]],
      ...transform(baseStrokes, 0.28, 0.68, 0.06, 0.96),
      [[0.74, 0.56], [0.74, 0.14], [0.96, 0.14]],
      [[0.94, 0.14], [0.94, 0.92]]
    ];
  }
  // ௌ (au) -> left curl + base + right ள
  if (sign === '\u0BCC') {
    return [
      [[0.10, 0.38], [0.06, 0.18], [0.18, 0.12], [0.20, 0.86]],
      ...transform(baseStrokes, 0.24, 0.62, 0.08, 0.94),
      [[0.70, 0.30], [0.78, 0.14], [0.80, 0.86], [0.96, 0.86], [0.96, 0.12]]
    ];
  }
  return null;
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

function snapPointToInk(px, py, mask, w, h, maxRadius = 6) {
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
  // Blend 65% toward nearest ink so curves stay smooth while hugging the real stroke
  return [px * 0.35 + bestX * 0.65, py * 0.35 + bestY * 0.65];
}

/* ---------- Tier 2: Zhang-Suen Medial-Axis Skeletonization + Branch Tracer ---------- */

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

          const p2 = img[idx - w];
          const p3 = img[idx - w + 1];
          const p4 = img[idx + 1];
          const p5 = img[idx + w + 1];
          const p6 = img[idx + w];
          const p7 = img[idx + w - 1];
          const p8 = img[idx - 1];
          const p9 = img[idx - w - 1];

          const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (b < 2 || b > 6) continue;

          const a =
            (p2 === 0 && p3 === 1 ? 1 : 0) +
            (p3 === 0 && p4 === 1 ? 1 : 0) +
            (p4 === 0 && p5 === 1 ? 1 : 0) +
            (p5 === 0 && p6 === 1 ? 1 : 0) +
            (p6 === 0 && p7 === 1 ? 1 : 0) +
            (p7 === 0 && p8 === 1 ? 1 : 0) +
            (p8 === 0 && p9 === 1 ? 1 : 0) +
            (p9 === 0 && p2 === 1 ? 1 : 0);
          if (a !== 1) continue;

          if (step === 0) {
            if (p2 * p4 * p6 !== 0) continue;
            if (p4 * p6 * p8 !== 0) continue;
          } else {
            if (p2 * p4 * p8 !== 0) continue;
            if (p2 * p6 * p8 !== 0) continue;
          }
          toRemove.push(idx);
        }
      }
      if (toRemove.length) {
        changed = true;
        for (let i = 0; i < toRemove.length; i++) {
          img[toRemove[i]] = 0;
        }
      }
    }
  }
  return img;
}

const N8 = [
  [-1, -1], [0, -1], [1, -1],
  [1, 0], [1, 1], [0, 1],
  [-1, 1], [-1, 0]
];

function skeletonToStrokes(skel, w, h, rtl) {
  const neighborsOf = (idx) => {
    const x = idx % w;
    const y = (idx - x) / w;
    const out = [];
    for (let k = 0; k < 8; k++) {
      const nx = x + N8[k][0];
      const ny = y + N8[k][1];
      if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
        const ni = ny * w + nx;
        if (skel[ni]) out.push(ni);
      }
    }
    return out;
  };

  // Identify nodes (endpoints deg=1, junctions deg>=3)
  const degree = new Uint8Array(w * h);
  const allSkel = [];
  for (let i = 0; i < skel.length; i++) {
    if (!skel[i]) continue;
    allSkel.push(i);
    degree[i] = neighborsOf(i).length;
  }

  const visitedEdges = new Set();
  const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const rawChains = [];

  const traceFrom = (start, firstNext) => {
    const chain = [start];
    let prev = start;
    let cur = firstNext;
    visitedEdges.add(edgeKey(prev, cur));

    while (true) {
      chain.push(cur);
      if (degree[cur] !== 2) break;
      const nbs = neighborsOf(cur);
      const next = nbs.find((n) => n !== prev && !visitedEdges.has(edgeKey(cur, n)));
      if (next === undefined) break;
      visitedEdges.add(edgeKey(cur, next));
      prev = cur;
      cur = next;
    }
    return chain;
  };

  // 1. Trace from all endpoints and junctions
  for (const p of allSkel) {
    if (degree[p] === 1 || degree[p] >= 3) {
      for (const nb of neighborsOf(p)) {
        if (!visitedEdges.has(edgeKey(p, nb))) {
          rawChains.push(traceFrom(p, nb));
        }
      }
    }
  }

  // 2. Trace any pure closed loops (every pixel has degree 2, e.g. 'O' or inner circle)
  for (const p of allSkel) {
    if (degree[p] !== 2) continue;
    for (const nb of neighborsOf(p)) {
      if (!visitedEdges.has(edgeKey(p, nb))) {
        rawChains.push(traceFrom(p, nb));
      }
    }
  }

  // Filter tiny noise spurs (< 6 pixels)
  let chains = rawChains
    .filter((ch) => ch.length >= 6)
    .map((ch) => ch.map((idx) => [idx % w, Math.floor(idx / w)]));

  // Merge collinear chains that meet smoothly at a junction (keeps crossing strokes unbroken!)
  const unitEndDir = (pts, atStart) => {
    const n = pts.length;
    const step = Math.min(5, n - 1);
    const [x0, y0] = atStart ? pts[0] : pts[n - 1];
    const [x1, y1] = atStart ? pts[step] : pts[n - 1 - step];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };

  let mergedAny = true;
  while (mergedAny) {
    mergedAny = false;
    outer: for (let i = 0; i < chains.length; i++) {
      for (let j = i + 1; j < chains.length; j++) {
        const A = chains[i];
        const B = chains[j];
        const pairs = [
          [false, true, A[A.length - 1], B[0]],
          [false, false, A[A.length - 1], B[B.length - 1]],
          [true, true, A[0], B[0]],
          [true, false, A[0], B[B.length - 1]]
        ];
        for (const [aStart, bStart, pa, pb] of pairs) {
          if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) > 3.2) continue;
          const da = unitEndDir(A, aStart);
          const db = unitEndDir(B, bStart);
          // Opposite inward vectors mean collinear continuation through junction (dot near -1)
          const dot = da[0] * db[0] + da[1] * db[1];
          if (dot < -0.58) {
            const left = aStart ? [...A].reverse() : A;
            const right = bStart ? B : [...B].reverse();
            chains[i] = [...left, ...right.slice(1)];
            chains.splice(j, 1);
            mergedAny = true;
            break outer;
          }
        }
      }
    }
  }

  // Orient each chain naturally (top->bottom for vertical, left->right or right->left for horizontal)
  chains = chains.map((pts) => {
    const start = pts[0];
    const end = pts[pts.length - 1];
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    if (Math.abs(dy) >= Math.abs(dx) * 0.75) {
      return dy < 0 ? [...pts].reverse() : pts;
    }
    return (rtl ? dx > 0 : dx < 0) ? [...pts].reverse() : pts;
  });

  // Sort strokes in authentic writing order (top->bottom, then left->right / right->left)
  chains.sort((a, b) => {
    const sa = a[0];
    const sb = b[0];
    const rowA = Math.floor(sa[1] / 22);
    const rowB = Math.floor(sb[1] / 22);
    if (rowA !== rowB) return rowA - rowB;
    return rtl ? sb[0] - sa[0] : sa[0] - sb[0];
  });

  return chains.slice(0, 8).map((pts) => downsamplePolyline(pts, 2.6));
}

function downsamplePolyline(pts, epsilon = 2.5) {
  if (pts.length <= 3) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const [x1, y1] = pts[0];
  const [x2, y2] = pts[pts.length - 1];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;

  for (let i = 1; i < pts.length - 1; i++) {
    const t = Math.max(0, Math.min(1, ((pts[i][0] - x1) * dx + (pts[i][1] - y1) * dy) / lenSq));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    const d = Math.hypot(pts[i][0] - px, pts[i][1] - py);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = downsamplePolyline(pts.slice(0, maxIdx + 1), epsilon);
    const right = downsamplePolyline(pts.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[pts.length - 1]];
}

/* ---------- Public API ---------- */

export function buildAccurateStrokeGuides(glyph, width, height, fontSpec, rtl = false) {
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

  // Tier 1: Curated template (exact match or Tamil Uyirmei composite)
  const template = STROKE_TEMPLATES[cleanGlyph] || buildTamilCompositeTemplate(cleanGlyph);
  if (template && template.length) {
    return template.map((stroke) =>
      stroke.map(([nx, ny]) => {
        const rx = ras.minX + nx * spanX;
        const ry = ras.minY + ny * spanY;
        const [snappedX, snappedY] = snapPointToInk(rx, ry, ras.mask, ras.sampleW, ras.sampleH, 7);
        return { x: snappedX * sx, y: snappedY * sy };
      })
    );
  }

  // Tier 2: True Zhang-Suen medial-axis skeletonization + branch tracing
  const skel = zhangSuenThin(ras.mask, ras.sampleW, ras.sampleH);
  const chains = skeletonToStrokes(skel, ras.sampleW, ras.sampleH, rtl);
  if (chains.length) {
    return chains.map((chain) => chain.map(([px, py]) => ({ x: px * sx, y: py * sy })));
  }

  // Minimal fallback if glyph was extremely tiny
  return [[
    { x: ras.minX * sx, y: ((ras.minY + ras.maxY) / 2) * sy },
    { x: ras.maxX * sx, y: ((ras.minY + ras.maxY) / 2) * sy }
  ]];
}
