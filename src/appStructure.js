/**
 * Live Cloud App Structure (SDUI) Engine for Polygot.
 * Treats the installed app binary as a fast offline runtime and fetches the latest
 * pure-JSON App Structure blueprint in the background — from live `polygot-api`
 * (`/api/app-structure`) first, then GitHub raw (`courses/app-structure.json`),
 * then local bundled fallback. Atomically stages, verifies, swaps, and cleans old versions.
 *
 * 100% Google Play & F-Droid compliant: strictly declarative JSON (navigation,
 * feature flags, theme tokens, banners, home layout, copy overrides, config overrides,
 * content pointers) — zero remote JS execution.
 */

const ACTIVE_KEY = 'polygot_app_structure_active_v1';
const META_KEY = 'polygot_app_structure_meta_v1';
const STAGING_PREFIX = 'polygot_app_structure_staging_v1:';
const PREV_PREFIX = 'polygot_app_structure_prev_v1:';
const MIN_CHECK_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes unless forced

export const DEFAULT_APP_STRUCTURE = {
  schemaVersion: 1,
  structureVersion: '2026.12.24.1',
  minAppVersion: '0.2.0',
  updatedAt: '',
  contentPointers: {
    contentManifest: 'courses/content-manifest.json',
    courseRegistry: 'courses/registry.json',
    nodeRegistry: 'courses/nodes/registry.json',
    syllabus: 'courses/matrix/syllabus.json'
  },
  navigation: [
    { id: 'syllabus', label: 'Path', sidebarLabel: 'Learning Path', icon: 'map', enabled: true, order: 1 },
    { id: 'characters', label: 'Script', sidebarLabel: 'Characters', icon: 'type', enabled: true, order: 2 },
    { id: 'flashcards', label: 'Cards', sidebarLabel: 'Flashcards', icon: 'layers', enabled: true, order: 3 },
    { id: 'profile', label: 'Profile', sidebarLabel: 'Profile', icon: 'user', enabled: true, order: 4 },
    { id: 'settings', label: 'Settings', sidebarLabel: 'Settings', icon: 'settings', enabled: true, order: 5, sidebarOnly: true }
  ],
  features: {
    studioLink: true,
    roughbook: true,
    mascot: true,
    mascotSeasonalHat: true,
    homeWidget: true,
    liveStrokes: true,
    liveNodes: true,
    liveApprovedCourses: true,
    courseRatings: true,
    feedbackButton: true
  },
  homeLayout: {
    showMascot: true,
    showStreakCard: true,
    showDailyGoal: true,
    showSectionFilter: true
  },
  themeTokens: {},
  copyOverrides: {},
  configOverrides: {},
  announcement: null
};

let _activeStructure = null;
let _syncInFlight = null;

function safeCssVal(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s.length > 80) return '';
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  if (/^(rgba?|hsla?)\([0-9.,%\s/]+\)$/.test(s)) return s;
  if (/^[0-9]+(\.[0-9]+)?(px|rem|em|%|vw|vh)$/.test(s)) return s;
  if (/^linear-gradient\([a-zA-Z0-9#(),.%\s-]+\)$/.test(s)) return s;
  return '';
}

function safeHttpsUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

const VALID_NAV_IDS = new Set(['syllabus', 'characters', 'flashcards', 'profile', 'settings']);

function validateStructure(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (Number(raw.schemaVersion) !== 1) return null;
  const ver = String(raw.structureVersion || '').trim();
  if (!ver) return null;
  const nav = Array.isArray(raw.navigation) && raw.navigation.length
    ? raw.navigation
        .filter((n) => n && typeof n.id === 'string' && VALID_NAV_IDS.has(n.id.trim()))
        .map((n, idx) => {
          const id = String(n.id).trim();
          const def = DEFAULT_APP_STRUCTURE.navigation.find((d) => d.id === id) || {};
          return {
            id,
            label: String(n.label || def.label || id).slice(0, 28),
            sidebarLabel: String(n.sidebarLabel || n.label || def.sidebarLabel || id).slice(0, 36),
            icon: String(n.icon || def.icon || 'map').slice(0, 24),
            enabled: n.enabled !== false,
            sidebarOnly: n.sidebarOnly !== undefined ? Boolean(n.sidebarOnly) : Boolean(def.sidebarOnly),
            order: Number.isFinite(Number(n.order)) ? Number(n.order) : idx + 1
          };
        })
        .sort((a, b) => a.order - b.order)
    : DEFAULT_APP_STRUCTURE.navigation;
  const features = { ...DEFAULT_APP_STRUCTURE.features, ...(raw.features && typeof raw.features === 'object' ? raw.features : {}) };
  const homeLayout = { ...DEFAULT_APP_STRUCTURE.homeLayout, ...(raw.homeLayout && typeof raw.homeLayout === 'object' ? raw.homeLayout : {}) };
  const contentPointers = { ...DEFAULT_APP_STRUCTURE.contentPointers, ...(raw.contentPointers && typeof raw.contentPointers === 'object' ? raw.contentPointers : {}) };
  const themeTokens = {};
  if (raw.themeTokens && typeof raw.themeTokens === 'object') {
    for (const [k, v] of Object.entries(raw.themeTokens)) {
      if (!/^--[a-z0-9-]+$/i.test(k)) continue;
      const clean = safeCssVal(v);
      if (clean) themeTokens[k] = clean;
    }
  }
  const copyOverrides = {};
  if (raw.copyOverrides && typeof raw.copyOverrides === 'object') {
    for (const [k, v] of Object.entries(raw.copyOverrides)) {
      if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(k)) continue;
      if (typeof v === 'string' && v.trim()) copyOverrides[k] = v.trim().slice(0, 240);
    }
  }
  const configOverrides = {};
  if (raw.configOverrides && typeof raw.configOverrides === 'object') {
    if (typeof raw.configOverrides.discordUrl === 'string') {
      const u = safeHttpsUrl(raw.configOverrides.discordUrl);
      if (u) configOverrides.discordUrl = u;
    }
    if (raw.configOverrides.donations && typeof raw.configOverrides.donations === 'object') {
      const d = {};
      for (const dk of ['githubSponsors', 'kofi', 'buyMeACoffee', 'upiId']) {
        const val = raw.configOverrides.donations[dk];
        if (typeof val === 'string') d[dk] = dk === 'upiId' ? val.trim().slice(0, 80) : safeHttpsUrl(val);
      }
      configOverrides.donations = d;
    }
    if (Number.isFinite(Number(raw.configOverrides.defaultStrokeAnimSpeed))) {
      configOverrides.defaultStrokeAnimSpeed = Math.max(0.25, Math.min(2.0, Number(raw.configOverrides.defaultStrokeAnimSpeed)));
    }
  }
  let announcement = null;
  if (raw.announcement && typeof raw.announcement === 'object' && raw.announcement.id && raw.announcement.title) {
    announcement = {
      id: String(raw.announcement.id).slice(0, 64),
      title: String(raw.announcement.title).slice(0, 120),
      body: String(raw.announcement.body || '').slice(0, 320),
      ctaLabel: String(raw.announcement.ctaLabel || '').slice(0, 40),
      ctaView: String(raw.announcement.ctaView || '').slice(0, 40),
      ctaUrl: safeHttpsUrl(raw.announcement.ctaUrl || ''),
      tone: ['info', 'success', 'warning', 'accent'].includes(raw.announcement.tone) ? raw.announcement.tone : 'accent',
      dismissible: raw.announcement.dismissible !== false
    };
  }
  return {
    schemaVersion: 1,
    structureVersion: ver,
    minAppVersion: String(raw.minAppVersion || '0.0.0'),
    updatedAt: String(raw.updatedAt || ''),
    contentPointers,
    navigation: nav.length ? nav : DEFAULT_APP_STRUCTURE.navigation,
    features,
    homeLayout,
    themeTokens,
    copyOverrides,
    configOverrides,
    announcement
  };
}

function readMeta() {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : { lastCheckedAt: 0, source: 'bundled', updateRequired: false, pendingMinAppVersion: '' };
  } catch {
    return { lastCheckedAt: 0, source: 'bundled', updateRequired: false, pendingMinAppVersion: '' };
  }
}

function writeMeta(m) {
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch {}
}

function cleanupOldStructureKeys(keepStagingKey = '') {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if ((k.startsWith(STAGING_PREFIX) || k.startsWith(PREV_PREFIX)) && k !== keepStagingKey) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
    return toRemove.length;
  } catch {
    return 0;
  }
}

export function getActiveAppStructure() {
  if (_activeStructure) return _activeStructure;
  try {
    const raw = JSON.parse(localStorage.getItem(ACTIVE_KEY) || 'null');
    const valid = validateStructure(raw);
    if (valid) {
      _activeStructure = valid;
      return _activeStructure;
    }
  } catch {}
  _activeStructure = validateStructure(DEFAULT_APP_STRUCTURE);
  return _activeStructure;
}

export function isAppFeatureEnabled(flagName, fallback = true) {
  const st = getActiveAppStructure();
  if (st?.features && Object.prototype.hasOwnProperty.call(st.features, flagName)) {
    return Boolean(st.features[flagName]);
  }
  return fallback;
}

export function getAppCopy(key, fallback = '') {
  const st = getActiveAppStructure();
  const val = st?.copyOverrides?.[key];
  return typeof val === 'string' && val ? val : fallback;
}

export function getLiveConfigOverride(key, fallback = undefined) {
  const st = getActiveAppStructure();
  if (st?.configOverrides && Object.prototype.hasOwnProperty.call(st.configOverrides, key)) {
    return st.configOverrides[key];
  }
  return fallback;
}

export function applyAppStructureThemeTokens(structure = null) {
  if (typeof document === 'undefined') return;
  const st = structure || getActiveAppStructure();
  const root = document.documentElement;
  Object.entries(st?.themeTokens || {}).forEach(([k, v]) => {
    const clean = safeCssVal(v);
    if (clean) root.style.setProperty(k, clean);
  });
}

export function getAppStructureStatus() {
  const st = getActiveAppStructure();
  const meta = readMeta();
  return {
    structureVersion: st.structureVersion,
    updatedAt: st.updatedAt,
    lastCheckedAt: Number(meta.lastCheckedAt) || 0,
    source: meta.source || 'bundled',
    updateRequired: Boolean(meta.updateRequired),
    pendingMinAppVersion: meta.pendingMinAppVersion || ''
  };
}

/**
 * Fetches latest pure-JSON App Structure:
 *  1. Live `polygot-api` (`/api/app-structure`) — instant updates straight from Studio
 *  2. GitHub raw (`courses/app-structure.json`)
 *  3. Local bundled `./courses/app-structure.json`
 * Stages safely, validates schema + app compatibility, atomically swaps in as active,
 * and deletes old staging/previous keys.
 */
export async function syncAppStructure({
  apiBaseUrl = '',
  githubRepo = 'mahesh-labs/polygot',
  branch = 'main',
  currentAppVersion = '0.2.0',
  force = false
} = {}) {
  const meta = readMeta();
  const now = Date.now();
  if (!force && meta.lastCheckedAt && now - meta.lastCheckedAt < MIN_CHECK_INTERVAL_MS) {
    return { ok: true, skipped: true, updated: false, structure: getActiveAppStructure() };
  }
  if (_syncInFlight) return _syncInFlight;

  _syncInFlight = (async () => {
    const sources = [];
    const base = String(apiBaseUrl || '').replace(/\/+$/, '');
    if (base) {
      sources.push({
        url: `${base}/api/app-structure?t=${now}`,
        source: 'api',
        unwrap: (j) => (j?.ok && j.structure ? j.structure : null)
      });
    }
    if (githubRepo) {
      sources.push({
        url: `https://raw.githubusercontent.com/${githubRepo}/${encodeURIComponent(branch)}/courses/app-structure.json?t=${now}`,
        source: 'cloud',
        unwrap: (j) => j
      });
    }
    sources.push({ url: `./courses/app-structure.json?t=${now}`, source: 'local', unwrap: (j) => j });

    let fetched = null;
    let usedSource = 'bundled';
    for (const s of sources) {
      try {
        const res = await fetch(s.url, { cache: 'no-store' });
        if (!res.ok) continue;
        const json = await res.json();
        const candidate = s.unwrap(json);
        const valid = validateStructure(candidate);
        if (valid) {
          fetched = valid;
          usedSource = s.source;
          break;
        }
      } catch {}
    }

    if (!fetched) {
      writeMeta({ ...meta, lastCheckedAt: now });
      return { ok: false, skipped: false, updated: false, error: 'Offline or unavailable', structure: getActiveAppStructure() };
    }

    if (compareSemver(currentAppVersion, fetched.minAppVersion) < 0) {
      writeMeta({
        lastCheckedAt: now,
        source: meta.source || 'bundled',
        updateRequired: true,
        pendingMinAppVersion: fetched.minAppVersion
      });
      return {
        ok: true,
        skipped: false,
        updated: false,
        updateRequired: true,
        pendingMinAppVersion: fetched.minAppVersion,
        structure: getActiveAppStructure()
      };
    }

    const current = getActiveAppStructure();
    const changed = JSON.stringify(current) !== JSON.stringify(fetched);

    if (changed) {
      const stagingKey = STAGING_PREFIX + fetched.structureVersion;
      const serialized = JSON.stringify(fetched);
      try {
        localStorage.setItem(stagingKey, serialized);
        const verify = validateStructure(JSON.parse(localStorage.getItem(stagingKey) || 'null'));
        if (!verify) throw new Error('Staged verification failed');
        localStorage.setItem(ACTIVE_KEY, serialized);
        _activeStructure = verify;
        applyAppStructureThemeTokens(verify);
        cleanupOldStructureKeys('');
      } catch {
        cleanupOldStructureKeys('');
        return { ok: false, skipped: false, updated: false, error: 'Storage write failed', structure: current };
      }
    } else {
      cleanupOldStructureKeys('');
    }

    writeMeta({
      lastCheckedAt: now,
      source: usedSource,
      updateRequired: false,
      pendingMinAppVersion: ''
    });

    return {
      ok: true,
      skipped: false,
      updated: changed,
      source: usedSource,
      cleanedOld: true,
      structure: getActiveAppStructure()
    };
  })().finally(() => {
    _syncInFlight = null;
  });

  return _syncInFlight;
}
