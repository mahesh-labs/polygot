/**
 * Poly The Goat — Official Animated Scalable Vector Mascot for Polygot
 * Porcelain-cream kid goat with outward indigo horns, droopy indigo-lined ears,
 * knotted emerald bandana (Royal Gold amber + crown in Premium), and a ringing golden bell.
 *
 * Part-rigged for smooth 60fps CSS animations (blinking, ear flicks, tail wag,
 * head tilt/nod, bandana flutter, swinging golden bell + chime waves, animated mood props,
 * and tap-to-ring interactive delight). Zero extra bundle/memory overhead.
 *
 * Supported moods: 'happy' | 'cheer' | 'writing' | 'thinking' | 'sleepy'
 */

let mascotInteractionsBound = false;
let mascotPokeCallback = null;

export function initMascotInteractions(onPoke) {
  if (typeof onPoke === 'function') {
    mascotPokeCallback = onPoke;
  }
  if (mascotInteractionsBound || typeof document === 'undefined') return;
  mascotInteractionsBound = true;

  const triggerPoke = (svg) => {
    if (!svg || !svg.classList) return;
    if (svg._pokeTimer) {
      clearTimeout(svg._pokeTimer);
      svg._pokeTimer = null;
    }
    svg.classList.remove('polygoat-poked');
    // Force reflow so rapid taps replay the spring & bell-ring cleanly
    void svg.getBoundingClientRect();
    svg.classList.add('polygoat-poked');
    svg._pokeTimer = setTimeout(() => {
      svg.classList.remove('polygoat-poked');
      svg._pokeTimer = null;
    }, 780);
    if (typeof mascotPokeCallback === 'function') {
      try {
        mascotPokeCallback(svg);
      } catch {
        // Never block UI if SFX fails
      }
    }
  };

  document.addEventListener('click', (e) => {
    const svg = e.target?.closest?.('.polygoat-svg[data-interactive="true"]');
    if (!svg) return;
    triggerPoke(svg);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const svg = e.target?.closest?.('.polygoat-svg[data-interactive="true"]');
    if (!svg) return;
    e.preventDefault();
    triggerPoke(svg);
  });
}

export function getCurrentMascotSeason(date = new Date()) {
  const month = date.getMonth() + 1; // 1..12
  const day = date.getDate(); // 1..31
  if (month === 12) return 'christmas';
  if (month === 1 && day <= 7) return 'newyear';
  if ((month === 10 && day >= 24) || (month === 11 && day === 1)) return 'halloween';
  return 'none';
}

export function renderMascot(
  mood = 'happy',
  { size = 112, premium = false, animate = true, interactive = animate, className = '', season = 'auto' } = {}
) {
  const safeMood = ['happy', 'cheer', 'writing', 'thinking', 'sleepy', 'sad'].includes(mood) ? mood : 'happy';
  const px = Math.max(28, Number(size) || 112);

  const fur = '#FAF6EE';
  const furShade = '#EAE1CF';
  const furHi = '#FFFFFF';
  const furOutline = '#D5CBB8';
  const horn = '#4F46E5';
  const hornHi = '#818CF8';
  const earIn = '#6366F1';
  const earInDeep = '#4338CA';
  const hoof = '#3730A3';
  const bandana = premium ? '#D97706' : '#10B981';
  const bandanaShade = premium ? '#B45309' : '#059669';
  const bandanaHi = premium ? '#FBBF24' : '#34D399';
  const bell = '#FACC15';
  const bellShade = '#B45309';
  const bellHi = '#FEF08A';
  const eyeDark = '#1E1B4B';

  let eyes = '';
  let mouth = '';

  if (safeMood === 'cheer') {
    eyes = `
      <g class="pg-eye-left">
        <path d="M97 119 Q108 105 119 119" stroke="${eyeDark}" stroke-width="5.2" stroke-linecap="round" fill="none"/>
      </g>
      <g class="pg-eye-right">
        <path d="M151 119 Q162 105 173 119" stroke="${eyeDark}" stroke-width="5.2" stroke-linecap="round" fill="none"/>
      </g>
    `;
    mouth = `
      <g class="pg-mouth">
        <path d="M126 135 Q135 141 144 135" stroke="${eyeDark}" stroke-width="3.5" stroke-linecap="round" fill="none"/>
        <path d="M135 138 L135 144" stroke="${eyeDark}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M122 144 Q135 161 148 144 Z" fill="#FB7185" stroke="${eyeDark}" stroke-width="3.2" stroke-linejoin="round"/>
      </g>
    `;
  } else if (safeMood === 'sleepy') {
    eyes = `
      <g class="pg-eye-left">
        <path d="M97 121 Q108 129 119 121" stroke="${eyeDark}" stroke-width="4.8" stroke-linecap="round" fill="none"/>
      </g>
      <g class="pg-eye-right">
        <path d="M151 121 Q162 129 173 121" stroke="${eyeDark}" stroke-width="4.8" stroke-linecap="round" fill="none"/>
      </g>
    `;
    mouth = `
      <g class="pg-mouth">
        <path d="M128 136 Q135 141 142 136" stroke="${eyeDark}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <ellipse class="pg-sleep-mouth" cx="135" cy="147" rx="5" ry="3.8" fill="${eyeDark}" opacity="0.85"/>
      </g>
    `;
  } else if (safeMood === 'thinking') {
    eyes = `
      <g class="pg-eye-left">
        <ellipse cx="108" cy="118" rx="13.5" ry="15" fill="#FFFFFF" stroke="${furOutline}" stroke-width="1.2"/>
        <g class="pg-pupil">
          <ellipse cx="111" cy="115" rx="9.2" ry="10.8" fill="${eyeDark}"/>
          <circle cx="107" cy="111" r="3.6" fill="#FFFFFF"/>
          <circle cx="114" cy="119" r="1.7" fill="#FFFFFF" opacity="0.85"/>
        </g>
      </g>
      <g class="pg-eye-right">
        <ellipse cx="162" cy="118" rx="13.5" ry="15" fill="#FFFFFF" stroke="${furOutline}" stroke-width="1.2"/>
        <g class="pg-pupil">
          <ellipse cx="165" cy="115" rx="9.2" ry="10.8" fill="${eyeDark}"/>
          <circle cx="161" cy="111" r="3.6" fill="#FFFFFF"/>
          <circle cx="168" cy="119" r="1.7" fill="#FFFFFF" opacity="0.85"/>
        </g>
      </g>
      <g class="pg-brows">
        <path d="M96 99 Q108 95 119 100" stroke="${horn}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
        <path d="M151 96 Q162 91 174 97" stroke="${horn}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
      </g>
    `;
    mouth = `
      <g class="pg-mouth">
        <path d="M128 136 Q135 141 142 136" stroke="${eyeDark}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M126 147 Q136 144 145 148" stroke="${eyeDark}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
      </g>
    `;
  } else if (safeMood === 'sad') {
    eyes = `
      <g class="pg-eye-left">
        <ellipse cx="108" cy="120" rx="13" ry="14" fill="#FFFFFF" stroke="${furOutline}" stroke-width="1.2"/>
        <g class="pg-pupil">
          <ellipse cx="109" cy="123" rx="8.8" ry="10" fill="${eyeDark}"/>
          <circle cx="106" cy="119" r="3.4" fill="#FFFFFF"/>
          <circle cx="112" cy="126" r="1.6" fill="#FFFFFF" opacity="0.8"/>
        </g>
        <path d="M98 131 Q95 139 99 144 Q103 139 100 131 Z" fill="#60A5FA" opacity="0.9"/>
      </g>
      <g class="pg-eye-right">
        <ellipse cx="162" cy="120" rx="13" ry="14" fill="#FFFFFF" stroke="${furOutline}" stroke-width="1.2"/>
        <g class="pg-pupil">
          <ellipse cx="161" cy="123" rx="8.8" ry="10" fill="${eyeDark}"/>
          <circle cx="158" cy="119" r="3.4" fill="#FFFFFF"/>
          <circle cx="164" cy="126" r="1.6" fill="#FFFFFF" opacity="0.8"/>
        </g>
      </g>
      <g class="pg-brows">
        <path d="M97 104 Q106 101 118 96" stroke="${horn}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
        <path d="M173 104 Q164 101 152 96" stroke="${horn}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
      </g>
    `;
    mouth = `
      <g class="pg-mouth">
        <path d="M128 136 Q135 140 142 136" stroke="${eyeDark}" stroke-width="3.1" stroke-linecap="round" fill="none"/>
        <path d="M123 151 Q135 141 147 151" stroke="${eyeDark}" stroke-width="3.5" stroke-linecap="round" fill="none"/>
      </g>
    `;
  } else {
    eyes = `
      <g class="pg-eye-left">
        <ellipse cx="108" cy="118" rx="13.5" ry="15" fill="#FFFFFF" stroke="${furOutline}" stroke-width="1.2"/>
        <g class="pg-pupil">
          <ellipse cx="109" cy="119" rx="9.5" ry="11.2" fill="${eyeDark}"/>
          <circle cx="105" cy="114" r="3.8" fill="#FFFFFF"/>
          <circle cx="112" cy="123" r="1.8" fill="#FFFFFF" opacity="0.85"/>
        </g>
      </g>
      <g class="pg-eye-right">
        <ellipse cx="162" cy="118" rx="13.5" ry="15" fill="#FFFFFF" stroke="${furOutline}" stroke-width="1.2"/>
        <g class="pg-pupil">
          <ellipse cx="161" cy="119" rx="9.5" ry="11.2" fill="${eyeDark}"/>
          <circle cx="157" cy="114" r="3.8" fill="#FFFFFF"/>
          <circle cx="164" cy="123" r="1.8" fill="#FFFFFF" opacity="0.85"/>
        </g>
      </g>
    `;
    mouth = `
      <g class="pg-mouth">
        <path d="M127 135 Q135 141 143 135" stroke="${eyeDark}" stroke-width="3.3" stroke-linecap="round" fill="none"/>
        <path d="M135 138 L135 144" stroke="${eyeDark}" stroke-width="3.1" stroke-linecap="round"/>
        <path d="M121 143 Q135 154 149 143" stroke="${eyeDark}" stroke-width="3.5" stroke-linecap="round" fill="none"/>
      </g>
    `;
  }

  let extra = '';
  if (safeMood === 'cheer') {
    extra = `
      <g class="pg-extra">
        <path class="pg-sparkle-1" d="M40 62 L44 72 L54 76 L44 80 L40 90 L36 80 L26 76 L36 72 Z" fill="#10B981"/>
        <path class="pg-sparkle-2" d="M230 52 L233 60 L241 63 L233 66 L230 74 L227 66 L219 63 L227 60 Z" fill="#F59E0B"/>
        <circle class="pg-confetti-1" cx="216" cy="96" r="4.5" fill="#6366F1"/>
        <circle class="pg-confetti-2" cx="56" cy="108" r="4" fill="#38BDF8"/>
      </g>
    `;
  } else if (safeMood === 'writing') {
    extra = `
      <g class="pg-extra">
        <path class="pg-ink-stroke" pathLength="100" d="M214 224 Q228 214 239 224 Q249 232 260 218" stroke="#10B981" stroke-width="4.2" stroke-linecap="round" fill="none"/>
        <g class="pg-pencil-rig">
          <g transform="translate(222, 182) rotate(-26)">
            <rect x="-5.5" y="-36" width="11" height="54" rx="5.5" fill="#6366F1"/>
            <rect x="-5.5" y="-36" width="11" height="12" rx="4.5" fill="#10B981"/>
            <polygon points="-5.5,18 5.5,18 0,31" fill="#FAF6EE" stroke="#D5CBB8" stroke-width="1"/>
            <polygon points="-2.2,25 2.2,25 0,31" fill="#10B981"/>
          </g>
        </g>
      </g>
    `;
  } else if (safeMood === 'thinking') {
    extra = `
      <g class="pg-extra">
        <circle class="pg-thought-1" cx="206" cy="82" r="5" fill="#6366F1" opacity="0.82"/>
        <circle class="pg-thought-2" cx="220" cy="68" r="7.5" fill="#6366F1" opacity="0.92"/>
        <g class="pg-thought-bubble">
          <g transform="translate(226, 34)">
            <rect x="0" y="0" width="32" height="28" rx="12" fill="#4F46E5"/>
            <text x="16" y="20" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="800" font-family="sans-serif">?</text>
          </g>
        </g>
      </g>
    `;
  } else if (safeMood === 'sleepy') {
    extra = `
      <g class="pg-extra">
        <g class="pg-zzz-1">
          <text x="196" y="82" fill="#6366F1" font-size="18" font-weight="800" font-family="sans-serif">z</text>
        </g>
        <g class="pg-zzz-2">
          <text x="212" y="64" fill="#818CF8" font-size="22" font-weight="800" font-family="sans-serif">Z</text>
        </g>
        <g class="pg-zzz-3">
          <text x="230" y="47" fill="#10B981" font-size="16" font-weight="800" font-family="sans-serif">z</text>
        </g>
      </g>
    `;
  }

  const crown = premium
    ? `
      <g transform="translate(135, 50) rotate(-3)">
        <g class="pg-crown">
          <path d="M-24 14 L-28 -10 L-10 2 L0 -16 L10 2 L28 -10 L24 14 Z" fill="#FACC15" stroke="#B45309" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="-24" y="11" width="48" height="7" rx="3.5" fill="#F59E0B"/>
          <circle cx="0" cy="-16" r="4" fill="#FEF08A"/>
          <circle cx="-28" cy="-10" r="3.2" fill="#FEF08A"/>
          <circle cx="28" cy="-10" r="3.2" fill="#FEF08A"/>
        </g>
      </g>
    `
    : '';

  const animCls = animate ? `polygoat-svg polygoat-${safeMood}` : 'polygoat-svg';
  const interCls = interactive ? 'polygoat-interactive' : '';
  const cls = [animCls, interCls, className].filter(Boolean).join(' ');
  const interAttrs = interactive
    ? ' data-interactive="true" tabindex="0" title="Tap Poly The Goat to ring the bell!"'
    : '';

  return `<svg class="${cls}"${interAttrs} width="${px}" height="${px}" viewBox="0 0 270 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Poly The Goat mascot">
    <ellipse class="pg-shadow" cx="135" cy="247" rx="64" ry="10.5" fill="#0F172A" opacity="0.22"/>
    <g class="pg-character">
      <g class="pg-tail">
        <path d="M180 205 C197 199, 206 184, 198 175 C192 181, 187 185, 177 189 Z" fill="${fur}" stroke="${furOutline}" stroke-width="2.2" stroke-linejoin="round"/>
      </g>
      <g class="pg-torso">
        <path d="M90 166 C81 195, 86 232, 108 240 L166 240 C188 232, 193 195, 180 166 Z" fill="${fur}" stroke="${furOutline}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M158 184 C177 191, 185 218, 173 237 L152 237 C156 220, 152 200, 158 184 Z" fill="${furShade}"/>
      </g>
      <g class="pg-legs">
        <path d="M104 198 L102 235 C102 240, 118 240, 119 235 L121 198 Z" fill="${furHi}" stroke="${furOutline}" stroke-width="2"/>
        <path d="M134 198 L135 235 C135 240, 151 240, 152 235 L150 198 Z" fill="${furHi}" stroke="${furOutline}" stroke-width="2"/>
        <path d="M102 228 L119 228 L119 236 C119 240, 102 240, 102 236 Z" fill="${hoof}"/>
        <path d="M135 228 L152 228 L152 236 C152 240, 135 240, 135 236 Z" fill="${hoof}"/>
        <path d="M164 230 L177 230 L177 237 C177 240, 164 240, 164 237 Z" fill="${hoof}" opacity="0.9"/>
      </g>
      <g class="pg-head-group">
        <g class="pg-ear-left">
          <path d="M86 96 C58 94, 34 108, 32 119 C38 130, 64 134, 88 119 Z" fill="${fur}" stroke="${furOutline}" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M81 103 C60 103, 44 112, 42 118 C48 125, 66 127, 83 116 Z" fill="${earIn}"/>
          <path d="M81 106 C67 107, 54 112, 51 117 C56 121, 68 122, 81 114 Z" fill="${earInDeep}" opacity="0.4"/>
        </g>
        <g class="pg-ear-right">
          <path d="M184 96 C212 94, 236 108, 238 119 C232 130, 206 134, 182 119 Z" fill="${fur}" stroke="${furOutline}" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M189 103 C210 103, 226 112, 228 118 C222 125, 204 127, 187 116 Z" fill="${earIn}"/>
          <path d="M189 106 C203 107, 216 112, 219 117 C214 121, 202 122, 189 114 Z" fill="${earInDeep}" opacity="0.4"/>
        </g>
        <path d="M107 74 C98 56, 86 44, 88 38 C98 38, 114 52, 121 70 Z" fill="${horn}"/>
        <path d="M93 43 C100 49, 108 58, 114 67" stroke="${hornHi}" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.72"/>
        <path d="M163 74 C172 56, 184 44, 182 38 C172 38, 156 52, 149 70 Z" fill="${horn}"/>
        <path d="M177 43 C170 49, 162 58, 156 67" stroke="${hornHi}" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.72"/>
        ${(() => {
          const activeSeason = season === 'auto' ? getCurrentMascotSeason() : season;
          if (activeSeason === 'christmas') {
            return `
              <g class="pg-seasonal-hat" transform="translate(135, 68) rotate(-5)">
                <path d="M-40 2 C-34 -34, -4 -58, 28 -44 C40 -38, 48 -24, 52 -10 C42 -12, 34 -16, 28 -24 C22 -14, 18 -4, 38 2 Z" fill="#DC2626" stroke="#991B1B" stroke-width="2.2" stroke-linejoin="round"/>
                <path d="M-24 -8 C-16 -28, 2 -40, 22 -34" stroke="#FCA5A5" stroke-width="3.2" stroke-linecap="round" fill="none" opacity="0.55"/>
                <rect x="-44" y="-3" width="88" height="17" rx="8.5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
                <circle cx="52" cy="-9" r="9.5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
              </g>
            `;
          }
          if (activeSeason === 'newyear') {
            return `
              <g class="pg-seasonal-hat" transform="translate(135, 66) rotate(-6)">
                <polygon points="-28,6 0,-48 28,6" fill="#4F46E5" stroke="#312E81" stroke-width="2.2" stroke-linejoin="round"/>
                <path d="M-16,-14 L18,-14 M-10,-28 L12,-28" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/>
                <circle cx="0" cy="-50" r="7" fill="#FACC15" stroke="#B45309" stroke-width="1.8"/>
              </g>
            `;
          }
          if (activeSeason === 'halloween') {
            return `
              <g class="pg-seasonal-hat" transform="translate(135, 68) rotate(-4)">
                <ellipse cx="0" cy="4" rx="48" ry="10" fill="#312E81" stroke="#1E1B4B" stroke-width="2"/>
                <path d="M-26 3 L-4 -48 C0 -56, 12 -46, 20 -34 L12 -32 L26 3 Z" fill="#4338CA" stroke="#1E1B4B" stroke-width="2.2" stroke-linejoin="round"/>
                <rect x="-24" y="-6" width="48" height="8" rx="3" fill="#10B981"/>
                <rect x="-7" y="-8" width="14" height="12" rx="2.5" fill="#FACC15" stroke="#B45309" stroke-width="1.6"/>
              </g>
            `;
          }
          return crown;
        })()}
        <path d="M78 119 C78 81, 102 63, 135 63 C168 63, 192 81, 192 119 C192 150, 168 168, 135 168 C102 168, 78 150, 78 119 Z" fill="${fur}" stroke="${furOutline}" stroke-width="2.4"/>
        <path d="M81 124 L72 132 L85 139" fill="${fur}" stroke="${furOutline}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M189 124 L198 132 L185 139" fill="${fur}" stroke="${furOutline}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M123 65 C127 50, 138 50, 138 62 C145 53, 153 57, 146 67" fill="${furHi}" stroke="${furOutline}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M97 152 C111 163, 159 163, 173 152 C161 167, 109 167, 97 152 Z" fill="${furShade}"/>
        <g class="pg-blush">
          <ellipse cx="93" cy="136" rx="9" ry="5" fill="#FDA4AF" opacity="0.42"/>
          <ellipse cx="177" cy="136" rx="9" ry="5" fill="#FDA4AF" opacity="0.42"/>
        </g>
        ${eyes}
        ${mouth}
      </g>
      <g class="pg-bandana-group">
        <g class="pg-bandana-tails">
          <path d="M174 166 C192 158, 206 161, 210 169 C202 175, 190 176, 176 174 Z" fill="${bandana}"/>
          <path d="M174 172 C188 176, 198 186, 196 194 C186 192, 178 184, 170 176 Z" fill="${bandanaShade}"/>
        </g>
        <circle cx="174" cy="171" r="7" fill="${bandanaHi}"/>
        <path d="M91 158 C114 170, 156 170, 179 158 C181 168, 178 176, 172 182 L135 204 L98 182 C92 176, 89 168, 91 158 Z" fill="${bandana}"/>
        <path d="M96 175 C118 183, 152 183, 174 175 L135 204 Z" fill="${bandanaShade}" opacity="0.45"/>
        <path d="M96 162 C118 172, 152 172, 174 162" stroke="${bandanaHi}" stroke-width="3.5" stroke-linecap="round" fill="none" opacity="0.82"/>
        <g transform="translate(135, 184)">
          <g class="pg-bell-chime-l">
            <path d="M-19 2 Q-24 9 -19 16" stroke="${bell}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <path d="M-25 -1 Q-32 9 -25 19" stroke="${bellHi}" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.85"/>
          </g>
          <g class="pg-bell-chime-r">
            <path d="M19 2 Q24 9 19 16" stroke="${bell}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <path d="M25 -1 Q32 9 25 19" stroke="${bellHi}" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.85"/>
          </g>
          <g class="pg-bell-swing">
            <circle cx="0" cy="-4" r="4.5" fill="none" stroke="${bellShade}" stroke-width="2.5"/>
            <circle cx="0" cy="8.5" r="11.8" fill="${bell}" stroke="${bellShade}" stroke-width="2"/>
            <ellipse cx="-4" cy="4.2" rx="3.4" ry="2.2" transform="rotate(-25 -4 4.2)" fill="${bellHi}"/>
            <path d="M-11.2 9.5 Q0 13.5 11.2 9.5" stroke="${bellShade}" stroke-width="2" fill="none"/>
            <circle cx="0" cy="14" r="2.3" fill="#78350F"/>
            <path d="M-5.2 15.5 Q0 18 5.2 15.5" stroke="#78350F" stroke-width="1.8" stroke-linecap="round" fill="none"/>
          </g>
        </g>
      </g>
    </g>
    ${extra}
  </svg>`;
}
