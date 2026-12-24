/**
 * Unified Pure-JSON Content OTA Sync Engine for Polygot.
 * 100% Google Play & F-Droid compliant: downloads ONLY versioned JSON data
 * (courses, languages, i18n, scripts, strokes, reusable node packs) — zero executable code.
 */

const MANIFEST_STATE_KEY = 'polygot_content_manifest_state_v1';
const BUNDLE_CACHE_PREFIX = 'polygot_content_bundle_v1:';
const MIN_CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes unless forced

function readManifestState() {
  try {
    const raw = JSON.parse(localStorage.getItem(MANIFEST_STATE_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : { lastCheckedAt: 0, updatedAt: '', hashes: {} };
  } catch {
    return { lastCheckedAt: 0, updatedAt: '', hashes: {} };
  }
}

function saveManifestState(st) {
  try {
    localStorage.setItem(MANIFEST_STATE_KEY, JSON.stringify(st));
  } catch {}
}

export function getCachedContentBundle(bundleKey) {
  try {
    const raw = localStorage.getItem(BUNDLE_CACHE_PREFIX + bundleKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getContentSyncStatus() {
  const st = readManifestState();
  return {
    lastCheckedAt: Number(st.lastCheckedAt) || 0,
    updatedAt: st.updatedAt || '',
    bundleCount: Object.keys(st.hashes || {}).length
  };
}

function flattenManifestEntries(manifest) {
  const b = manifest?.bundles || {};
  const out = [];
  for (const [k, val] of Object.entries(b)) {
    if (!val || typeof val !== 'object') continue;
    if (typeof val.path === 'string' && typeof val.hash === 'string') {
      out.push({ key: k, path: val.path, hash: val.hash });
    } else {
      for (const [subKey, subVal] of Object.entries(val)) {
        if (subVal && typeof subVal.path === 'string' && typeof subVal.hash === 'string') {
          out.push({ key: `${k}/${subKey}`, path: subVal.path, hash: subVal.hash });
        }
      }
    }
  }
  return out;
}

/**
 * Checks courses/content-manifest.json on GitHub raw (or custom repo/branch),
 * downloads ONLY changed JSON bundles, validates JSON before saving, and keeps
 * offline-safe fallbacks if anything fails.
 */
export async function syncContentManifest({
  githubRepo = 'mahesh-labs/polygot',
  branch = 'main',
  force = false,
  onProgress = null
} = {}) {
  const st = readManifestState();
  const now = Date.now();
  if (!force && st.lastCheckedAt && now - st.lastCheckedAt < MIN_CHECK_INTERVAL_MS) {
    return { ok: true, skipped: true, updatedKeys: [], updatedAt: st.updatedAt };
  }

  const baseRaw = `https://raw.githubusercontent.com/${githubRepo}/${branch}`;
  let manifest = null;
  try {
    const res = await fetch(`${baseRaw}/courses/content-manifest.json`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    manifest = await res.json();
    if (!manifest?.bundles) throw new Error('Invalid content manifest schema');
  } catch (err) {
    return { ok: false, skipped: false, error: err?.message || 'Offline', updatedKeys: [] };
  }

  const entries = flattenManifestEntries(manifest);
  const nextHashes = { ...(st.hashes || {}) };
  const changed = entries.filter((e) => nextHashes[e.key] !== e.hash);
  const updatedKeys = [];

  for (let i = 0; i < changed.length; i++) {
    const entry = changed[i];
    if (typeof onProgress === 'function') {
      try { onProgress({ done: i, total: changed.length, key: entry.key }); } catch {}
    }
    try {
      const r = await fetch(`${baseRaw}/${entry.path}`, { cache: 'no-store' });
      if (!r.ok) continue;
      const json = await r.json();
      if (json && typeof json === 'object') {
        try {
          localStorage.setItem(BUNDLE_CACHE_PREFIX + entry.key, JSON.stringify(json));
          nextHashes[entry.key] = entry.hash;
          updatedKeys.push(entry.key);
        } catch {
          // Quota exceeded — keep hash unset so we retry later without corrupting cache
        }
      }
    } catch {
      // Skip single failed bundle; keep previous cached/bundled version
    }
  }

  saveManifestState({
    lastCheckedAt: now,
    updatedAt: manifest.updatedAt || new Date(now).toISOString(),
    hashes: nextHashes
  });

  // Remove obsolete cached content bundles no longer referenced in the latest manifest
  let removedOldKeys = 0;
  try {
    const validBundleKeys = new Set(entries.map((e) => e.key));
    const stale = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(BUNDLE_CACHE_PREFIX)) {
        const bk = k.slice(BUNDLE_CACHE_PREFIX.length);
        if (!validBundleKeys.has(bk)) stale.push(k);
      }
    }
    stale.forEach((k) => {
      localStorage.removeItem(k);
      delete nextHashes[k.slice(BUNDLE_CACHE_PREFIX.length)];
    });
    removedOldKeys = stale.length;
    if (removedOldKeys > 0) {
      saveManifestState({ lastCheckedAt: now, updatedAt: manifest.updatedAt || new Date(now).toISOString(), hashes: nextHashes });
    }
  } catch {}

  return {
    ok: true,
    skipped: false,
    updatedKeys,
    removedOldKeys,
    totalBundles: entries.length,
    updatedAt: manifest.updatedAt || ''
  };
}
