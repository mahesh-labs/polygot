/**
 * Polygot Custom Achievement Logo & Crest SVG Designer.
 * Generates bespoke metallic tiered crest logos for every achievement step.
 */

const TIER_PALETTES = {
  1: {
    name: 'Bronze',
    bgTop: '#f5b889',
    bgMid: '#c47138',
    bgBot: '#6b3514',
    rimLight: '#fde0c2',
    rimDark: '#52250b',
    innerBg: '#3a1b08',
    glyphA: '#fff4e6',
    glyphB: '#f6b880',
    ribbonBg: '#4c220a',
    ribbonText: '#fde0c2',
    glow: 'rgba(205, 127, 50, 0.38)'
  },
  2: {
    name: 'Silver',
    bgTop: '#f8fafc',
    bgMid: '#b8c4d4',
    bgBot: '#5b6778',
    rimLight: '#ffffff',
    rimDark: '#3f4a5a',
    innerBg: '#232c38',
    glyphA: '#ffffff',
    glyphB: '#cbd5e1',
    ribbonBg: '#283240',
    ribbonText: '#f1f5f9',
    glow: 'rgba(184, 196, 212, 0.40)'
  },
  3: {
    name: 'Gold',
    bgTop: '#fef08a',
    bgMid: '#f5b800',
    bgBot: '#9a5f04',
    rimLight: '#fef9c3',
    rimDark: '#693d02',
    innerBg: '#3b2404',
    glyphA: '#fffbeb',
    glyphB: '#fde047',
    ribbonBg: '#472a03',
    ribbonText: '#fef08a',
    glow: 'rgba(245, 184, 0, 0.48)'
  },
  4: {
    name: 'Emerald',
    bgTop: '#6ee7b7',
    bgMid: '#10b981',
    bgBot: '#065f46',
    rimLight: '#fef08a',
    rimDark: '#064e3b',
    innerBg: '#043427',
    glyphA: '#ecfdf5',
    glyphB: '#6ee7b7',
    ribbonBg: '#064e3b',
    ribbonText: '#a7f3d0',
    glow: 'rgba(16, 185, 129, 0.44)'
  },
  5: {
    name: 'Sapphire',
    bgTop: '#7dd3fc',
    bgMid: '#2563eb',
    bgBot: '#1e3a8a',
    rimLight: '#fef08a',
    rimDark: '#172554',
    innerBg: '#0f2054',
    glyphA: '#f0f9ff',
    glyphB: '#7dd3fc',
    ribbonBg: '#172554',
    ribbonText: '#bae6fd',
    glow: 'rgba(56, 189, 248, 0.46)'
  },
  6: {
    name: 'Amethyst',
    bgTop: '#e9d5ff',
    bgMid: '#9333ea',
    bgBot: '#4c1d95',
    rimLight: '#fef08a',
    rimDark: '#3b0764',
    innerBg: '#270b52',
    glyphA: '#faf5ff',
    glyphB: '#d8b4fe',
    ribbonBg: '#3b0764',
    ribbonText: '#f3e8ff',
    glow: 'rgba(168, 85, 247, 0.48)'
  },
  7: {
    name: 'Ruby',
    bgTop: '#fda4af',
    bgMid: '#e11d48',
    bgBot: '#881337',
    rimLight: '#fef08a',
    rimDark: '#4c0519',
    innerBg: '#3d0818',
    glyphA: '#fff1f2',
    glyphB: '#fda4af',
    ribbonBg: '#4c0519',
    ribbonText: '#ffe4e6',
    glow: 'rgba(244, 63, 94, 0.50)'
  },
  8: {
    name: 'Diamond',
    bgTop: '#e0f2fe',
    bgMid: '#38bdf8',
    bgBot: '#7c3aed',
    rimLight: '#fef08a',
    rimDark: '#1e1b4b',
    innerBg: '#121536',
    glyphA: '#ffffff',
    glyphB: '#fde047',
    ribbonBg: '#1e1b4b',
    ribbonText: '#fef08a',
    glow: 'rgba(99, 211, 255, 0.58)'
  }
};

const LOCKED_PALETTE = {
  bgTop: '#4a4337',
  bgMid: '#322c23',
  bgBot: '#1d1913',
  rimLight: '#6b6254',
  rimDark: '#15120d',
  innerBg: '#191610',
  glyphA: '#948a78',
  glyphB: '#665d4f',
  ribbonBg: '#1d1913',
  ribbonText: '#9c9282',
  glow: 'none'
};

export function getTierName(tier) {
  return (TIER_PALETTES[tier] || TIER_PALETTES[1]).name;
}

function renderTierBackdrop(tier, id, pal) {
  // Progressive decorative silhouette behind the main crest
  if (tier >= 8) {
    // Celestial halo + imperial crown + 4-point star sparkles
    return `
      <circle cx="44" cy="42" r="37" fill="none" stroke="url(#rim-${id})" stroke-width="1.6" stroke-dasharray="3 3" opacity="0.85"/>
      <path d="M27 12 L33 4 L39 10 L44 2 L49 10 L55 4 L61 12 Z" fill="url(#rim-${id})" stroke="${pal.rimDark}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M10 24 L12 20 L14 24 L18 26 L14 28 L12 32 L10 28 L6 26 Z" fill="${pal.rimLight}" opacity="0.9"/>
      <path d="M74 24 L76 20 L78 24 L82 26 L78 28 L76 32 L74 28 L70 26 Z" fill="${pal.rimLight}" opacity="0.9"/>
      <path d="M8 46 Q4 35 13 28 L17 44 Z" fill="url(#rim-${id})" opacity="0.85"/>
      <path d="M80 46 Q84 35 75 28 L71 44 Z" fill="url(#rim-${id})" opacity="0.85"/>
    `;
  }
  if (tier === 7) {
    // Winged phoenix flourishes on both sides + top ruby gem
    return `
      <path d="M12 46 Q3 36 10 24 Q14 31 20 32 L18 48 Z" fill="url(#rim-${id})" stroke="${pal.rimDark}" stroke-width="1.1"/>
      <path d="M76 46 Q85 36 78 24 Q74 31 68 32 L70 48 Z" fill="url(#rim-${id})" stroke="${pal.rimDark}" stroke-width="1.1"/>
      <polygon points="44,3 50,11 44,15 38,11" fill="${pal.rimLight}" stroke="${pal.rimDark}" stroke-width="1"/>
    `;
  }
  if (tier === 6) {
    // Royal star spikes behind crest
    return `
      <polygon points="44,4 52,18 68,14 66,30 80,38 68,50 72,66 56,64 44,76 32,64 16,66 20,50 8,38 22,30 20,14 36,18" fill="url(#rim-${id})" opacity="0.45"/>
      <circle cx="14" cy="22" r="2.2" fill="${pal.rimLight}"/>
      <circle cx="74" cy="22" r="2.2" fill="${pal.rimLight}"/>
    `;
  }
  if (tier === 5) {
    // Academy laurel arcs left & right
    return `
      <path d="M14 55 C8 44, 10 28, 21 18" fill="none" stroke="url(#rim-${id})" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M74 55 C80 44, 78 28, 67 18" fill="none" stroke="url(#rim-${id})" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="11" cy="37" r="2.3" fill="${pal.rimLight}"/>
      <circle cx="77" cy="37" r="2.3" fill="${pal.rimLight}"/>
    `;
  }
  if (tier === 4) {
    // Subtle corner diamond accents
    return `
      <polygon points="44,5 48,10 44,14 40,10" fill="${pal.rimLight}" opacity="0.9"/>
    `;
  }
  if (tier === 3) {
    // Radiant gold outer ring
    return `
      <circle cx="44" cy="42" r="34" fill="none" stroke="url(#rim-${id})" stroke-width="1.5" opacity="0.55"/>
    `;
  }
  return '';
}

function renderCrestShape(tier, id, pal) {
  // Distinct crest geometry by tier
  if (tier === 1) {
    // Classic rounded coin medallion
    return `
      <circle cx="44" cy="42" r="29" fill="url(#bg-${id})" stroke="url(#rim-${id})" stroke-width="3"/>
      <circle cx="44" cy="42" r="22.5" fill="${pal.innerBg}" stroke="${pal.rimLight}" stroke-opacity="0.35" stroke-width="1.4"/>
    `;
  }
  if (tier === 2) {
    // Brushed silver hexagon crest
    return `
      <polygon points="44,12 70,27 70,57 44,72 18,57 18,27" fill="url(#bg-${id})" stroke="url(#rim-${id})" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="44,19 63,30 63,54 44,65 25,54 25,30" fill="${pal.innerBg}" stroke="${pal.rimLight}" stroke-opacity="0.35" stroke-width="1.3" stroke-linejoin="round"/>
    `;
  }
  if (tier === 3 || tier === 4) {
    // Faceted octagon gem medal
    return `
      <polygon points="31,13 57,13 73,29 73,55 57,71 31,71 15,55 15,29" fill="url(#bg-${id})" stroke="url(#rim-${id})" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="34,20 54,20 66,32 66,52 54,64 34,64 22,52 22,32" fill="${pal.innerBg}" stroke="${pal.rimLight}" stroke-opacity="0.4" stroke-width="1.4" stroke-linejoin="round"/>
    `;
  }
  if (tier === 5 || tier === 6) {
    // Heraldic curved shield
    return `
      <path d="M18 19 Q44 10 70 19 L70 45 C70 60 57 70 44 75 C31 70 18 60 18 45 Z" fill="url(#bg-${id})" stroke="url(#rim-${id})" stroke-width="3" stroke-linejoin="round"/>
      <path d="M24 24 Q44 17 64 24 L64 44 C64 56 54 64 44 68 C34 64 24 56 24 44 Z" fill="${pal.innerBg}" stroke="${pal.rimLight}" stroke-opacity="0.42" stroke-width="1.3"/>
    `;
  }
  // Tiers 7 & 8: Grand diamond-pointed royal shield
  return `
    <path d="M44 12 L71 22 L68 50 L44 75 L20 50 L17 22 Z" fill="url(#bg-${id})" stroke="url(#rim-${id})" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M44 19 L64 27 L61.5 48 L44 67 L26.5 48 L24 27 Z" fill="${pal.innerBg}" stroke="${pal.rimLight}" stroke-opacity="0.5" stroke-width="1.4" stroke-linejoin="round"/>
  `;
}

function renderCategoryEmblem(category, tier, id, pal) {
  const g = `url(#gly-${id})`;
  switch (category) {
    case 'days':
      // Sculpted layered flame; higher tiers add solar rays & inner spark
      return `
        ${tier >= 5 ? `<g stroke="${pal.glyphB}" stroke-width="1.5" stroke-linecap="round" opacity="0.65">
          <line x1="44" y1="21" x2="44" y2="24"/><line x1="28" y1="30" x2="31" y2="32"/>
          <line x1="60" y1="30" x2="57" y2="32"/><line x1="26" y1="44" x2="29" y2="44"/>
          <line x1="62" y1="44" x2="59" y2="44"/>
        </g>` : ''}
        <path d="M44 23 C49 30, 56 35, 56 44 C56 52, 50.5 57, 44 57 C37.5 57, 32 52, 32 44 C32 39, 34.5 34.5, 37.5 31.5 C37 35, 38.8 36.5, 40 36 C40 31, 41.5 26.5, 44 23 Z" fill="${g}"/>
        <path d="M44 36 C47 40, 49.5 42.8, 49.5 47 C49.5 51, 47 53.5, 44 53.5 C41 53.5, 38.5 51, 38.5 47 C38.5 44, 40.5 40.5, 44 36 Z" fill="${pal.innerBg}" opacity="0.45"/>
        <path d="M44 41 C45.8 43.5, 47 45.4, 47 48 C47 50.2, 45.7 51.6, 44 51.6 C42.3 51.6, 41 50.2, 41 48 C41 45.8, 42.2 43.5, 44 41 Z" fill="${pal.glyphA}"/>
      `;

    case 'xp':
      // Sculpted lightning bolt + energy ring for higher tiers
      return `
        ${tier >= 4 ? `<circle cx="44" cy="42" r="16.5" fill="none" stroke="${pal.glyphB}" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.6"/>` : ''}
        <path d="M47.5 23 L32 44.5 L42.5 44.5 L39.5 59 L56 37.5 L45.5 37.5 Z" fill="${g}" stroke="${pal.innerBg}" stroke-width="1" stroke-linejoin="round"/>
        ${tier >= 6 ? `<circle cx="31" cy="30" r="2" fill="${pal.glyphA}"/><circle cx="57" cy="52" r="2" fill="${pal.glyphA}"/>` : ''}
      `;

    case 'time':
      // Precision hourglass / chronometer
      return `
        <rect x="33" y="25" width="22" height="3.2" rx="1.6" fill="${g}"/>
        <rect x="33" y="54.8" width="22" height="3.2" rx="1.6" fill="${g}"/>
        <path d="M35.5 28.2 L52.5 28.2 L46.2 41.5 L52.5 54.8 L35.5 54.8 L41.8 41.5 Z" fill="none" stroke="${g}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M38.5 31.5 L49.5 31.5 L44 39.2 Z" fill="${pal.glyphB}" opacity="0.85"/>
        <path d="M38.5 52.5 L49.5 52.5 L44 45.8 Z" fill="${pal.glyphA}"/>
        <circle cx="44" cy="42.5" r="1.2" fill="${pal.glyphA}"/>
        ${tier >= 5 ? `<circle cx="29" cy="41.5" r="1.4" fill="${pal.glyphB}"/><circle cx="59" cy="41.5" r="1.4" fill="${pal.glyphB}"/>` : ''}
      `;

    case 'lessons':
      // Symmetrical open book + rising knowledge rays
      return `
        ${tier >= 4 ? `<path d="M44 22 L44 26 M36 24 L38 27.5 M52 24 L50 27.5" stroke="${pal.glyphB}" stroke-width="1.8" stroke-linecap="round"/>` : ''}
        <path d="M44 33 C39 30, 32 30, 27.5 32.2 L27.5 52.5 C32 50.4, 39 50.4, 44 53.5 C49 50.4, 56 50.4, 60.5 52.5 L60.5 32.2 C56 30, 49 30, 44 33 Z" fill="${g}"/>
        <line x1="44" y1="33" x2="44" y2="53.5" stroke="${pal.innerBg}" stroke-width="2"/>
        <path d="M31.5 37 L40 37.5 M31.5 42 L40 42.5 M48 37.5 L56.5 37 M48 42.5 L56.5 42" stroke="${pal.innerBg}" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
        <path d="M48 31.2 L52.5 31.2 L52.5 40 L50.25 38 L48 40 Z" fill="${pal.bgMid}"/>
      `;

    case 'chars':
      // Calligraphy fountain nib + sweeping ink stroke flourish
      return `
        <path d="M44 23 L54 42 L48 53 L40 53 L34 42 Z" fill="${g}" stroke="${pal.innerBg}" stroke-width="1.1" stroke-linejoin="round"/>
        <line x1="44" y1="24" x2="44" y2="39" stroke="${pal.innerBg}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="44" cy="40.5" r="2.6" fill="${pal.innerBg}"/>
        <rect x="38.5" y="53" width="11" height="3.2" rx="1.2" fill="${pal.glyphB}"/>
        <path d="M27 52 C31 58, 37 59, 44 57.5 C51 56, 56 57, 60 53" fill="none" stroke="${pal.glyphB}" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
      `;

    case 'cards':
      // 3 fanned flashcards with front card diamond emblem
      return `
        <rect x="28" y="31" width="19" height="24" rx="3" transform="rotate(-14 37 43)" fill="${pal.glyphB}" opacity="0.55" stroke="${pal.innerBg}" stroke-width="1"/>
        <rect x="41" y="31" width="19" height="24" rx="3" transform="rotate(14 50 43)" fill="${pal.glyphB}" opacity="0.72" stroke="${pal.innerBg}" stroke-width="1"/>
        <rect x="34" y="28" width="20" height="27" rx="3.4" fill="${g}" stroke="${pal.innerBg}" stroke-width="1.3"/>
        <polygon points="44,35 48.5,41.5 44,48 39.5,41.5" fill="${pal.innerBg}" opacity="0.72"/>
      `;

    case 'discord':
      // Custom Discord community crest mascot emblem with friendly eyes & headphones halo
      return `
        <path d="M56.8 31.6 C54.5 30.5 52.0 29.7 49.4 29.3 C49.1 29.9 48.7 30.7 48.4 31.3 C45.6 30.9 42.4 30.9 39.6 31.3 C39.3 30.7 38.9 29.9 38.6 29.3 C36.0 29.7 33.5 30.5 31.2 31.6 C26.6 38.4 25.3 45.0 26.0 51.5 C29.0 53.7 32.0 55.1 34.9 56.0 C35.6 55.0 36.2 54.0 36.8 52.8 C35.8 52.4 34.8 52.0 33.9 51.4 C34.1 51.2 34.4 51.0 34.6 50.8 C40.2 53.4 47.8 53.4 53.4 50.8 C53.6 51.0 53.9 51.2 54.1 51.4 C53.2 52.0 52.2 52.4 51.2 52.8 C51.8 54.0 52.4 55.0 53.1 56.0 C56.0 55.1 59.0 53.7 62.0 51.5 C62.8 43.9 60.7 37.4 56.8 31.6 Z" fill="${g}"/>
        <circle cx="38.2" cy="43.8" r="3.1" fill="${pal.innerBg}"/>
        <circle cx="49.8" cy="43.8" r="3.1" fill="${pal.innerBg}"/>
      `;

    case 'feedback':
      // Bug Hunter shield-with-spark emblem
      return `
        <ellipse cx="44" cy="44" rx="8.5" ry="10.5" fill="${g}"/>
        <circle cx="44" cy="31.5" r="4.8" fill="${g}"/>
        <line x1="44" y1="35" x2="44" y2="54" stroke="${pal.innerBg}" stroke-width="1.8"/>
        <path d="M35.5 38 L29.5 35 M35 44 L28.5 44 M36 50 L30.5 53 M52.5 38 L58.5 35 M53 44 L59.5 44 M52 50 L57.5 53" stroke="${pal.glyphB}" stroke-width="2" stroke-linecap="round"/>
        <path d="M40.5 27.5 L38 24 M47.5 27.5 L50 24" stroke="${pal.glyphA}" stroke-width="1.8" stroke-linecap="round"/>
      `;

    case 'widget':
      // Home Screen Widget card + progress bar + pin sparkle emblem
      return `
        <rect x="27" y="29" width="34" height="25" rx="6" fill="${g}" stroke="${pal.innerBg}" stroke-width="1.4"/>
        <circle cx="33.5" cy="36" r="2.8" fill="${pal.innerBg}"/>
        <rect x="38.5" y="34" width="12" height="2.6" rx="1.3" fill="${pal.innerBg}" opacity="0.8"/>
        <rect x="52.5" y="33.5" width="5.5" height="3.6" rx="1.8" fill="${pal.bgMid}"/>
        <rect x="31" y="42.5" width="26" height="3.2" rx="1.6" fill="${pal.innerBg}" opacity="0.35"/>
        <rect x="31" y="42.5" width="18" height="3.2" rx="1.6" fill="${pal.bgMid}"/>
        <rect x="44" y="48" width="13" height="3.2" rx="1.6" fill="${pal.innerBg}" opacity="0.82"/>
        <path d="M61 23 L62.3 26.2 L65.5 27.5 L62.3 28.8 L61 32 L59.7 28.8 L56.5 27.5 L59.7 26.2 Z" fill="${pal.glyphA}"/>
      `;

    case 'crown':
      // Imperial Premium Crown + diamond star emblem
      return `
        <path d="M26 51 L29 33 L38 41 L44 27 L50 41 L59 33 L62 51 Z" fill="${g}" stroke="${pal.innerBg}" stroke-width="1.2" stroke-linejoin="round"/>
        <rect x="27" y="52.5" width="34" height="4.5" rx="2.2" fill="${pal.glyphB}"/>
        <circle cx="29" cy="31.5" r="2.3" fill="${pal.glyphA}"/>
        <circle cx="44" cy="25.5" r="2.8" fill="${pal.glyphA}"/>
        <circle cx="59" cy="31.5" r="2.3" fill="${pal.glyphA}"/>
        <polygon points="44,39 47.2,44 44,49 40.8,44" fill="${pal.innerBg}" opacity="0.68"/>
      `;

    case 'languages':
    default:
      // Meridian globe with orbital ring
      return `
        <circle cx="44" cy="41.5" r="14.5" fill="none" stroke="${g}" stroke-width="2.4"/>
        <ellipse cx="44" cy="41.5" rx="7" ry="14.5" fill="none" stroke="${g}" stroke-width="1.8"/>
        <line x1="29.8" y1="41.5" x2="58.2" y2="41.5" stroke="${g}" stroke-width="1.8"/>
        <path d="M32 34.5 Q44 37.5 56 34.5 M32 48.5 Q44 45.5 56 48.5" fill="none" stroke="${g}" stroke-width="1.5"/>
        <ellipse cx="44" cy="41.5" rx="20" ry="6.5" transform="rotate(-22 44 41.5)" fill="none" stroke="${pal.glyphA}" stroke-width="1.5" opacity="0.85"/>
        <circle cx="60" cy="34" r="2.2" fill="${pal.glyphA}"/>
      `;
  }
}

/**
 * Render a custom SVG crest logo for a single achievement badge.
 * @param {object} opts
 * @param {string} opts.id - Unique achievement id (used for SVG gradient IDs)
 * @param {string} opts.category - 'days'|'xp'|'time'|'lessons'|'chars'|'cards'|'languages'
 * @param {number} opts.tier - 1..8 (Bronze..Diamond)
 * @param {string} opts.stepTag - Engraved label on bottom ribbon (e.g. '1D', '30D', '1Y', '10K', '5h')
 * @param {boolean} opts.unlocked
 * @param {number} [opts.size=64]
 */
export const SPECIAL_PALETTES = {
  discord: {
    name: 'Community',
    bgTop: '#8fa3ff',
    bgMid: '#5865f2',
    bgBot: '#343c9e',
    rimLight: '#fef08a',
    rimDark: '#1e2260',
    innerBg: '#23286b',
    glyphA: '#ffffff',
    glyphB: '#c7d2fe',
    ribbonBg: '#1e2260',
    ribbonText: '#fef08a',
    glow: 'rgba(88, 101, 242, 0.55)'
  },
  premium: {
    name: 'Premium',
    bgTop: '#fff4b8',
    bgMid: '#f5b800',
    bgBot: '#7c4a03',
    rimLight: '#fffbeb',
    rimDark: '#3b2202',
    innerBg: '#161108',
    glyphA: '#fef08a',
    glyphB: '#f59e0b',
    ribbonBg: '#1a1204',
    ribbonText: '#fde047',
    glow: 'rgba(245, 184, 0, 0.62)'
  }
};

export function renderAchievementLogo({ id, category, emblem, tier = 1, stepTag = '', unlocked = false, size = 64, paletteKey = '' }) {
  const safeId = String(id || 'badge').replace(/[^a-zA-Z0-9_-]/g, '');
  const clampedTier = Math.max(1, Math.min(8, Number(tier) || 1));
  const specialPal = paletteKey && SPECIAL_PALETTES[paletteKey] ? SPECIAL_PALETTES[paletteKey] : null;
  const pal = unlocked ? (specialPal || TIER_PALETTES[clampedTier] || TIER_PALETTES[1]) : LOCKED_PALETTE;
  const tagText = String(stepTag || '').slice(0, 7);
  const fontSize = tagText.length >= 6 ? 8.0 : tagText.length === 5 ? 9.0 : tagText.length === 4 ? 10.0 : 11.2;
  const iconKind = emblem || category;

  return `
    <svg class="ach-logo-svg ${unlocked ? 'is-unlocked' : 'is-locked'} tier-${clampedTier} ${paletteKey ? `pal-${paletteKey}` : ''}"
         width="${size}" height="${Math.round(size * 1.09)}" viewBox="0 0 88 96"
         xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"
         style="${unlocked && pal.glow !== 'none' ? `filter: drop-shadow(0 4px 10px ${pal.glow});` : ''}">
      <defs>
        <linearGradient id="bg-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${pal.bgTop}"/>
          <stop offset="52%" stop-color="${pal.bgMid}"/>
          <stop offset="100%" stop-color="${pal.bgBot}"/>
        </linearGradient>
        <linearGradient id="rim-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${pal.rimLight}"/>
          <stop offset="100%" stop-color="${pal.rimDark}"/>
        </linearGradient>
        <linearGradient id="gly-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${pal.glyphA}"/>
          <stop offset="100%" stop-color="${pal.glyphB}"/>
        </linearGradient>
      </defs>

      ${renderTierBackdrop(clampedTier, safeId, pal)}
      ${renderCrestShape(clampedTier, safeId, pal)}

      <!-- Specular top gloss arc -->
      <path d="M27 25 Q44 17 61 25" fill="none" stroke="#ffffff" stroke-opacity="${unlocked ? '0.34' : '0.10'}" stroke-width="2" stroke-linecap="round"/>

      ${renderCategoryEmblem(iconKind, clampedTier, safeId, pal)}

      <!-- Engraved milestone step ribbon -->
      <g>
        <path d="M16 69 L22 73 L16 83 L29 83 L29 69 Z" fill="${pal.rimDark}" opacity="0.88"/>
        <path d="M72 69 L66 73 L72 83 L59 83 L59 69 Z" fill="${pal.rimDark}" opacity="0.88"/>
        <rect x="20" y="66" width="48" height="20" rx="6" fill="${pal.ribbonBg}" stroke="url(#rim-${safeId})" stroke-width="2"/>
        <text x="44" y="79.5" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="0.4" fill="${pal.ribbonText}">${tagText}</text>
      </g>

      ${
        !unlocked
          ? `
            <g transform="translate(62, 6)">
              <circle cx="10" cy="10" r="9.5" fill="#1b1812" stroke="#574f42" stroke-width="1.5"/>
              <rect x="6.2" y="9.4" width="7.6" height="5.8" rx="1.4" fill="#9c9282"/>
              <path d="M7.8 9.4 V7.4 A2.2 2.2 0 0 1 12.2 7.4 V9.4" fill="none" stroke="#9c9282" stroke-width="1.5"/>
            </g>
          `
          : ''
      }
    </svg>
  `.trim();
}
