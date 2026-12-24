/**
 * Unified Pure-JSON Content OTA Sync Engine for Polygot.
 * 100% Google Play & F-Droid compliant: downloads ONLY versioned JSON data
 * (courses, languages, i18n, scripts, strokes, reusable node packs) — zero executable code.
 * Uses IndexedDB (`polygot_live_cache_v1`) with an in-memory mirror so large packs
 * never hit the 5 MB localStorage quota limit.
 */

const MANIFEST_STATE_KEY = 'polygot_content_manifest_state_v1';
const BUNDLE_CACHE_PREFIX = 'polygot_content_bundle_v1:';
const IDB_NAME = 'polygot_live_cache_v1';
const IDB_STORE = 'kv';
const IDB_BUNDLE_PREFIX = 'bundle:';
const MIN_CHECK_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes unless forced

const _bundleMemCache = new Map();

function openContentIdb() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key, value) {
  const db = await openContentIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(key) {
  const db = await openContentIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbGetAllBundles() {
  const db = await openContentIdb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const out = [];
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).openCursor();
      req.onsuccess = (e) => {
        const cur = e.target.result;
        if (cur) {
          if (typeof cur.key === 'string' && cur.key.startsWith(IDB_BUNDLE_PREFIX)) {
            out.push([cur.key.slice(IDB_BUNDLE_PREFIX.length), cur.value]);
          }
          cur.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function hydrateContentBundles() {
  try {
    const entries = await idbGetAllBundles();
    for (const [bk, val] of entries) {
      if (val && typeof val === 'object') _bundleMemCache.set(bk, val);
    }
  } catch {}
  return _bundleMemCache.size;
}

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
  if (_bundleMemCache.has(bundleKey)) return _bundleMemCache.get(bundleKey);
  try {
    const raw = localStorage.getItem(BUNDLE_CACHE_PREFIX + bundleKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        _bundleMemCache.set(bundleKey, parsed);
        return parsed;
      }
    }
  } catch {}
  return null;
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
 * downloads ONLY changed JSON bundles into IndexedDB (unlimited quota!),
 * validates JSON before saving, and cleans up obsolete bundles.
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
    const res = await fetch(`${baseRaw}/courses/content-manifest.json?t=${now}`, { cache: 'no-store' });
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
      const r = await fetch(`${baseRaw}/${entry.path}?t=${now}`, { cache: 'no-store' });
      if (!r.ok) continue;
      const json = await r.json();
      if (json && typeof json === 'object') {
        const storedIdb = await idbPut(IDB_BUNDLE_PREFIX + entry.key, json);
        _bundleMemCache.set(entry.key, json);
        // Remove legacy localStorage copy so we reclaim quota cleanly
        try { localStorage.removeItem(BUNDLE_CACHE_PREFIX + entry.key); } catch {}
        if (!storedIdb) {
          try { localStorage.setItem(BUNDLE_CACHE_PREFIX + entry.key, JSON.stringify(json)); } catch {}
        }
        nextHashes[entry.key] = entry.hash;
        updatedKeys.push(entry.key);
      }
    } catch {
      // Skip single failed bundle; keep previous cached/bundled version
    }
  }

  // Remove obsolete cached content bundles no longer referenced in latest manifest
  const validBundleKeys = new Set(entries.map((e) => e.key));
  let removedOldKeys = 0;
  for (const bk of [..._bundleMemCache.keys()]) {
    if (!validBundleKeys.has(bk)) {
      _bundleMemCache.delete(bk);
      await idbDelete(IDB_BUNDLE_PREFIX + bk);
      delete nextHashes[bk];
      removedOldKeys++;
    }
  }
  try {
    const staleLs = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(BUNDLE_CACHE_PREFIX)) {
        const bk = k.slice(BUNDLE_CACHE_PREFIX.length);
        if (!validBundleKeys.has(bk)) staleLs.push(k);
      }
    }
    staleLs.forEach((k) => {
      localStorage.removeItem(k);
      delete nextHashes[k.slice(BUNDLE_CACHE_PREFIX.length)];
    });
    removedOldKeys += staleLs.length;
  } catch {}

  saveManifestState({
    lastCheckedAt: now,
    updatedAt: manifest.updatedAt || new Date(now).toISOString(),
    hashes: nextHashes
  });

  return {
    ok: true,
    skipped: false,
    updatedKeys,
    removedOldKeys,
    totalBundles: entries.length,
    updatedAt: manifest.updatedAt || ''
  };
}
