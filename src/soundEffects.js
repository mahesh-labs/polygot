/**
 * Minimal Soft Web Audio API Sound Effects & Optional Mobile Haptics
 * Zero external audio files — works 100% offline across Web, Android WebView, and Desktop.
 */

const MINIMAL_SCALE = 0.72;

const HAPTIC_PATTERNS = {
  select: 10,
  tileAdd: 10,
  tileRemove: 8,
  flip: 10,
  rate: 10,
  stroke: 8,
  bell: [10, 28, 12],
  correct: 14,
  wrong: [18, 35, 18],
  complete: [14, 40, 22]
};

let audioCtx = null;
let sfxEnabled = true;
let masterVolume = 0.6; // Default 60% so it complements TTS audio without overpowering it
let hapticsEnabled = true;
let lastSfxTime = {};

function clampVolume(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0.6;
  return Math.max(0.15, Math.min(1, Math.round(n * 100) / 100));
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx,
  { freq, endFreq = freq, type = 'sine', start = 0, dur = 0.08, gain = 0.25, filterHz = 0 }
) {
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  }

  const peak = Math.max(0.0001, gain * masterVolume);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.012, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  if (filterHz > 0) {
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filterHz, t0);
    osc.connect(flt);
    flt.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function playNoiseBurst(ctx, { start = 0, dur = 0.03, gain = 0.12, bandHz = 1800, q = 1.4 }) {
  const t0 = ctx.currentTime + start;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const flt = ctx.createBiquadFilter();
  flt.type = 'bandpass';
  flt.frequency.setValueAtTime(bandHz, t0);
  flt.Q.setValueAtTime(q, t0);

  const g = ctx.createGain();
  const peak = Math.max(0.0001, gain * masterVolume);
  g.gain.setValueAtTime(peak, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(flt);
  flt.connect(g);
  g.connect(ctx.destination);
  src.start(t0);
}

function playMinimalBell(ctx, freq, start, dur, gain) {
  playTone(ctx, {
    freq,
    type: 'sine',
    start,
    dur: dur * 0.75,
    gain: gain * 0.65,
    filterHz: 1600
  });
}

export function isHapticsSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function triggerHaptic(name = 'select') {
  if (!hapticsEnabled || !isHapticsSupported()) return;
  try {
    const pattern = HAPTIC_PATTERNS[name] ?? 10;
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration errors on unsupported WebViews
  }
}

export function configureSoundEffects({ enabled, volume, haptics } = {}) {
  if (typeof enabled === 'boolean') sfxEnabled = enabled;
  if (typeof volume === 'number') masterVolume = clampVolume(volume);
  if (typeof haptics === 'boolean') hapticsEnabled = haptics;
}

export function getSoundEffectsConfig() {
  return {
    enabled: sfxEnabled,
    volume: masterVolume,
    haptics: hapticsEnabled
  };
}

export function playSfx(name, options = {}) {
  const { forceSound = false, skipHaptic = false } = options || {};

  // Subtle tactile vibration on mobile (works independently of audio mute)
  if (!skipHaptic) {
    triggerHaptic(name);
  }

  if (!sfxEnabled && !forceSound) return;

  // Debounce identical rapid-fire cues within 35ms so double events never clip
  const now = Date.now();
  if (!forceSound && lastSfxTime[name] && now - lastSfxTime[name] < 35) return;
  lastSfxTime[name] = now;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (name === 'select') {
      playTone(ctx, {
        freq: 420,
        endFreq: 210,
        type: 'triangle',
        dur: 0.055,
        gain: 0.26 * MINIMAL_SCALE,
        filterHz: 1400
      });
      playNoiseBurst(ctx, { dur: 0.022, gain: 0.12 * MINIMAL_SCALE, bandHz: 2200, q: 1.8 });
    } else if (name === 'tileAdd') {
      playTone(ctx, {
        freq: 540,
        endFreq: 540 * 1.28,
        type: 'sine',
        dur: 0.065,
        gain: 0.24 * MINIMAL_SCALE
      });
      playNoiseBurst(ctx, { dur: 0.018, gain: 0.09 * MINIMAL_SCALE, bandHz: 2600, q: 2.0 });
    } else if (name === 'tileRemove') {
      playTone(ctx, {
        freq: 440,
        endFreq: 440 * 0.72,
        type: 'sine',
        dur: 0.06,
        gain: 0.2 * MINIMAL_SCALE
      });
    } else if (name === 'flip') {
      playNoiseBurst(ctx, { dur: 0.07, gain: 0.18 * MINIMAL_SCALE, bandHz: 1450, q: 0.9 });
      playTone(ctx, {
        freq: 290,
        endFreq: 520,
        type: 'sine',
        start: 0.015,
        dur: 0.06,
        gain: 0.12 * MINIMAL_SCALE
      });
    } else if (name === 'rate') {
      playTone(ctx, {
        freq: 494,
        endFreq: 554,
        type: 'sine',
        dur: 0.055,
        gain: 0.16 * MINIMAL_SCALE,
        filterHz: 1600
      });
    } else if (name === 'correct') {
      playMinimalBell(ctx, 523.25, 0.0, 0.16, 0.26); // C5
      playMinimalBell(ctx, 659.25, 0.075, 0.26, 0.3); // E5
    } else if (name === 'wrong') {
      playTone(ctx, {
        freq: 210,
        endFreq: 210 * 0.84,
        type: 'triangle',
        start: 0.0,
        dur: 0.11,
        gain: 0.26 * MINIMAL_SCALE,
        filterHz: 420
      });
      playTone(ctx, {
        freq: 155,
        endFreq: 155 * 0.8,
        type: 'triangle',
        start: 0.1,
        dur: 0.17,
        gain: 0.28 * MINIMAL_SCALE,
        filterHz: 360
      });
    } else if (name === 'stroke') {
      playMinimalBell(ctx, 587.33, 0.0, 0.11, 0.2); // D5
      playNoiseBurst(ctx, { dur: 0.02, gain: 0.07 * MINIMAL_SCALE, bandHz: 2400, q: 2.0 });
    } else if (name === 'bell') {
      // Bright golden goat-bell double chime (A5 + E6 metallic shimmer)
      playMinimalBell(ctx, 880.0, 0.0, 0.18, 0.24);
      playMinimalBell(ctx, 1318.51, 0.055, 0.28, 0.22);
      playMinimalBell(ctx, 1760.0, 0.065, 0.16, 0.11);
    } else if (name === 'complete') {
      playMinimalBell(ctx, 523.25, 0.0, 0.16, 0.24); // C5
      playMinimalBell(ctx, 659.25, 0.08, 0.16, 0.26); // E5
      playMinimalBell(ctx, 783.99, 0.16, 0.18, 0.28); // G5
      playMinimalBell(ctx, 1046.5, 0.25, 0.42, 0.32); // C6
    }
  } catch {
    // Fail silently if AudioContext is unavailable
  }
}

if (typeof window !== 'undefined') {
  window.POLYGOT_PLAY_SFX = playSfx;
}
