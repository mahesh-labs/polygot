/**
 * Zero-Server Sign in with Google + Personal Google Drive AppData Backup.
 * Uses Google Identity Services (GIS) OAuth2 Token Client + Drive v3 `appDataFolder` scope.
 * Each learner's progress is stored privately in their own Google Drive — no backend server required.
 */

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata openid email profile';
const BACKUP_FILENAME = 'polygot-backup.json';
const LEGACY_BACKUP_FILENAME = 'openlingo-backup.json';
const STUDIO_SESSION_FILENAME = 'polygot-studio-session.json';
const SESSION_STORAGE_KEY = 'polygot_google_session_v1';
const LEGACY_SESSION_STORAGE_KEY = 'openlingo_google_session_v1';

let gisLoadPromise = null;
let accessToken = null;
let tokenExpiresAt = 0;
let userProfile = null;
let backupInFlight = null;
let studioSessionInFlight = null;
let refreshInFlight = null;
let configuredAndroidClientId = '';
let sessionNeedsReauth = false;

export function setGoogleAuthConfig({ androidClientId = '' } = {}) {
  if (androidClientId) {
    configuredAndroidClientId = String(androidClientId).trim();
  }
}

function hasAndroidSilentRefresh() {
  return Boolean(
    typeof window !== 'undefined' &&
    window.AndroidGoogleAuth &&
    typeof window.AndroidGoogleAuth.refreshTokenSilent === 'function'
  );
}

function restorePersistedSession() {
  try {
    let raw = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || 'null');
    if (!raw) {
      raw = JSON.parse(localStorage.getItem(LEGACY_SESSION_STORAGE_KEY) || 'null');
    }
    if (raw && raw.userProfile) {
      userProfile = raw.userProfile;
    }
    if (raw && raw.accessToken && raw.tokenExpiresAt && Date.now() < raw.tokenExpiresAt) {
      accessToken = raw.accessToken;
      tokenExpiresAt = raw.tokenExpiresAt;
    }
  } catch {
    // Ignore storage errors
  }
}

function persistSession() {
  try {
    if (accessToken || userProfile) {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ accessToken, tokenExpiresAt, userProfile })
      );
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

restorePersistedSession();

function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  if (typeof AbortController === 'undefined') return fetch(url, options);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

function loadGisScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    let settled = false;
    const done = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        gisLoadPromise = null;
        reject(err);
      } else {
        resolve();
      }
    };
    const timer = setTimeout(() => done(new Error('Google Sign-In script timed out. Check your connection.')), 10000);
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => done(null);
    script.onerror = () => done(new Error('Could not load Google Sign-In script. Check your internet connection.'));
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export function getGoogleSession() {
  // Keep signed-in users logged in persistently across restarts, offline launches & token expiries!
  // Only an explicit signOutGoogle() clears userProfile.
  if (!userProfile && (!accessToken || Date.now() >= tokenExpiresAt)) {
    return null;
  }
  if (!userProfile && accessToken && Date.now() < tokenExpiresAt) {
    return { accessToken, user: { name: 'Google User', email: '' }, isTokenFresh: true, needsReauth: false };
  }
  if (userProfile) {
    const isFresh = Boolean(accessToken && Date.now() < tokenExpiresAt);
    return {
      accessToken: isFresh ? accessToken : null,
      user: userProfile,
      isTokenFresh: isFresh,
      needsReauth: !isFresh && sessionNeedsReauth
    };
  }
  return null;
}

export function getRememberedGoogleUser() {
  return userProfile || null;
}

export function isGoogleSessionExpired() {
  if (!userProfile) return false;
  const isFresh = Boolean(accessToken && Date.now() < tokenExpiresAt);
  if (isFresh) return false;
  if (hasAndroidSilentRefresh()) return sessionNeedsReauth;
  return true;
}

function invalidateExpiredToken() {
  accessToken = null;
  tokenExpiresAt = 0;
  persistSession();
}

export async function refreshGoogleTokenSilent(androidClientId = '') {
  if (!userProfile) return null;
  if (accessToken && Date.now() < tokenExpiresAt - 60000) {
    sessionNeedsReauth = false;
    return accessToken;
  }
  if (!hasAndroidSilentRefresh()) {
    return null;
  }
  if (refreshInFlight) return refreshInFlight;

  const clientId = String(androidClientId || configuredAndroidClientId || '').trim();
  const email = String(userProfile?.email || '').trim();

  refreshInFlight = new Promise((resolve) => {
    let settled = false;
    const finish = (tok, err) => {
      if (settled) return;
      settled = true;
      delete window.onAndroidGoogleRefresh;
      if (tok) {
        sessionNeedsReauth = false;
        resolve(tok);
      } else {
        const errLower = String(err || '').toLowerCase();
        const isExplicitAuthErr =
          errLower.includes('invalid_grant') ||
          errLower.includes('login_required') ||
          errLower.includes('consent_required') ||
          errLower.includes('interaction_required') ||
          errLower.includes('needs_reauth') ||
          errLower.includes('revoked') ||
          errLower.includes('user_recoverable');
        if (isExplicitAuthErr) {
          sessionNeedsReauth = true;
        }
        resolve(null);
      }
    };
    const timer = setTimeout(() => finish(null, 'network_error'), 15000);
    window.onAndroidGoogleRefresh = (token, expiresIn, errMsg) => {
      clearTimeout(timer);
      if (token) {
        accessToken = token;
        tokenExpiresAt = Date.now() + Number(expiresIn || 3500) * 1000 - 30000;
        persistSession();
        finish(accessToken, null);
      } else {
        finish(null, errMsg || 'needs_reauth');
      }
    };
    try {
      window.AndroidGoogleAuth.refreshTokenSilent(clientId, email);
    } catch {
      clearTimeout(timer);
      finish(null, 'needs_reauth');
    }
  }).finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

async function ensureFreshAccessToken(forceRefresh = false) {
  if (!forceRefresh && accessToken && Date.now() < tokenExpiresAt - 60000) {
    return accessToken;
  }
  if (forceRefresh) {
    invalidateExpiredToken();
  }
  const refreshed = await refreshGoogleTokenSilent();
  if (refreshed) return refreshed;
  if (!forceRefresh && accessToken && Date.now() < tokenExpiresAt) {
    return accessToken;
  }
  // Do NOT mark sessionNeedsReauth merely because the device is offline!
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    if (!hasAndroidSilentRefresh()) sessionNeedsReauth = true;
  }
  return null;
}

async function detectDesktopBridge() {
  try {
    const res = await fetchWithTimeout('/__desktop/info', { cache: 'no-store' }, 1500);
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data && data.desktop);
  } catch {
    return false;
  }
}

async function signInViaDesktopDefaultBrowser(webClientId) {
  const startRes = await fetch('/__desktop/auth/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: webClientId })
  });
  if (!startRes.ok) {
    throw new Error('Could not launch default browser for Google Sign-In.');
  }
  const { state: authState } = await startRes.json();
  const deadline = Date.now() + 180000; // 3 minute timeout

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 600));
    const pollRes = await fetch(`/__desktop/auth/poll?state=${encodeURIComponent(authState)}`, {
      cache: 'no-store'
    });
    if (!pollRes.ok) {
      throw new Error('Sign-in session expired. Please try again.');
    }
    const poll = await pollRes.json();
    if (poll.status === 'done' && poll.access_token) {
      return { access_token: poll.access_token, expires_in: Number(poll.expires_in || 3500) };
    }
    if (poll.status === 'error' || poll.status === 'cancelled') {
      throw new Error(poll.error || 'Google Sign-In was cancelled.');
    }
  }
  throw new Error('Timed out waiting for sign-in in your default browser.');
}

export async function signInWithGoogle(webClientId, androidClientId = '') {
  // Native Android APK path: RFC 8252 system-browser OAuth 2.0 + PKCE (avoids WebView disallowed_useragent)
  if (window.AndroidGoogleAuth && typeof window.AndroidGoogleAuth.signIn === 'function') {
    const aId = String(androidClientId || '').trim();
    if (!aId) throw new Error('Android Google Client ID is not configured.');

    const tokenResp = await new Promise((resolve, reject) => {
      window.onAndroidGoogleAuth = (token, expiresIn, errMsg) => {
        delete window.onAndroidGoogleAuth;
        if (errMsg) reject(new Error(errMsg));
        else if (!token) reject(new Error('Google Sign-In was cancelled.'));
        else resolve({ access_token: token, expires_in: Number(expiresIn || 3500) });
      };
      if (typeof window.AndroidGoogleAuth.signInWithWebClient === 'function') {
        window.AndroidGoogleAuth.signInWithWebClient(aId, String(webClientId || '').trim());
      } else {
        window.AndroidGoogleAuth.signIn(aId);
      }
    });

    accessToken = tokenResp.access_token;
    tokenExpiresAt = Date.now() + (tokenResp.expires_in * 1000) - 30000;
    sessionNeedsReauth = false;
    configuredAndroidClientId = aId;
    try {
      const profRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (profRes.ok) userProfile = await profRes.json();
    } catch {
      userProfile = { name: 'Google User', email: '' };
    }
    if (userProfile?.email && typeof window.AndroidGoogleAuth.saveAccountEmail === 'function') {
      try {
        window.AndroidGoogleAuth.saveAccountEmail(userProfile.email);
      } catch {}
    }
    persistSession();
    return getGoogleSession();
  }

  const cleanId = String(webClientId || '').trim();
  if (!cleanId) {
    throw new Error('Google Web Client ID is not configured.');
  }

  // Standalone Tauri desktop app path: invoke native Rust on-demand OAuth handoff
  let tokenResp;
  if (typeof window !== 'undefined' && window.__TAURI__?.core?.invoke) {
    tokenResp = await window.__TAURI__.core.invoke('google_oauth_sign_in', {
      clientId: cleanId,
      appName: /premium/i.test(document.title || '') ? 'Polygot Premium' : 'Polygot'
    });
  } else if (await detectDesktopBridge()) {
    tokenResp = await signInViaDesktopDefaultBrowser(cleanId);
  } else {
    // Web PWA path: Google Identity Services OAuth2 Token Client directly in current browser
    await loadGisScript();

    tokenResp = await new Promise((resolve, reject) => {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: cleanId,
        scope: DRIVE_SCOPE,
        callback: (resp) => {
          if (resp.error) reject(new Error(resp.error_description || resp.error));
          else resolve(resp);
        },
        error_callback: (err) => {
          reject(new Error(err?.message || 'Google Sign-In popup closed or blocked.'));
        }
      });
      tokenClient.requestAccessToken({ prompt: 'select_account' });
    });
  }

  accessToken = tokenResp.access_token;
  tokenExpiresAt = Date.now() + (Number(tokenResp.expires_in || 3500) * 1000) - 30000;
  sessionNeedsReauth = false;

  // Fetch basic user profile (name, email, picture)
  try {
    const profRes = await fetchWithTimeout('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` }
    }, 6000);
    if (profRes.ok) {
      userProfile = await profRes.json();
    }
  } catch {
    userProfile = { name: 'Google User', email: '' };
  }

  persistSession();
  return getGoogleSession();
}

export async function silentRefreshGoogleWebToken(webClientId) {
  const cleanId = String(webClientId || '').trim();
  if (!cleanId || !userProfile?.email) return null;
  if (accessToken && Date.now() < tokenExpiresAt - 60000) {
    return getGoogleSession();
  }
  if (typeof window === 'undefined' || window.AndroidGoogleAuth || window.__TAURI__?.core?.invoke) {
    return null;
  }
  try {
    await loadGisScript();
    const tokenResp = await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Silent refresh timed out'));
        }
      }, 6000);
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: cleanId,
        scope: DRIVE_SCOPE,
        hint: userProfile.email,
        callback: (resp) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (resp?.access_token) resolve(resp);
          else reject(new Error(resp?.error || 'silent_refresh_failed'));
        },
        error_callback: () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(new Error('silent_refresh_blocked'));
        }
      });
      tokenClient.requestAccessToken({ prompt: '' });
    });
    accessToken = tokenResp.access_token;
    tokenExpiresAt = Date.now() + (Number(tokenResp.expires_in || 3500) * 1000) - 30000;
    sessionNeedsReauth = false;
    persistSession();
    return getGoogleSession();
  } catch {
    return null;
  }
}

export function signOutGoogle() {
  if (accessToken && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(accessToken, () => {});
    } catch {
      // Ignore revoke errors
    }
  }
  accessToken = null;
  tokenExpiresAt = 0;
  userProfile = null;
  sessionNeedsReauth = false;
  if (typeof window !== 'undefined' && window.AndroidGoogleAuth && typeof window.AndroidGoogleAuth.signOut === 'function') {
    try {
      window.AndroidGoogleAuth.signOut();
    } catch {}
  }
  persistSession();
}

async function findExistingBackupFile(token, { includeLegacy = false } = {}) {
  const queryStr = includeLegacy
    ? `(name='${BACKUP_FILENAME}' or name='${LEGACY_BACKUP_FILENAME}') and trashed=false`
    : `name='${BACKUP_FILENAME}' and trashed=false`;
  const q = encodeURIComponent(queryStr);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` }
  }, 8000);
  if (res.status === 401) {
    invalidateExpiredToken();
    throw new Error('Google session expired. Tap "Reconnect Google" in Settings to resume Drive sync.');
  }
  if (!res.ok) throw new Error(`Google Drive list failed (HTTP ${res.status}). Ensure Google Drive API is enabled.`);
  const data = await res.json();
  const files = Array.isArray(data.files) ? data.files : [];
  // Prefer the newest polygot-backup.json; fall back to legacy openlingo-backup.json if restoring
  const primary = files.find((f) => f.name === BACKUP_FILENAME);
  if (primary) return primary;
  return includeLegacy ? files[0] || null : null;
}

async function performBackupToGoogleDrive(backupPayload, allowRetry = true) {
  const token = await ensureFreshAccessToken(false);
  if (!token) throw new Error('Google session expired or signed out. Tap Reconnect Google in Settings to sync.');

  let existing;
  try {
    existing = await findExistingBackupFile(token, { includeLegacy: false });
  } catch (err) {
    if (allowRetry && /expired/i.test(err.message || '') && hasAndroidSilentRefresh()) {
      const fresh = await ensureFreshAccessToken(true);
      if (fresh) return performBackupToGoogleDrive(backupPayload, false);
    }
    throw err;
  }
  const jsonBody = JSON.stringify(backupPayload, null, 2);

  if (existing) {
    const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`;
    const res = await fetch(updateUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: jsonBody
    });
    if (res.status === 401) {
      if (allowRetry && hasAndroidSilentRefresh()) {
        const fresh = await ensureFreshAccessToken(true);
        if (fresh) return performBackupToGoogleDrive(backupPayload, false);
      }
      invalidateExpiredToken();
      throw new Error('Google session expired. Please reconnect Google Drive in Settings.');
    }
    if (!res.ok) throw new Error(`Google Drive update failed (HTTP ${res.status}).`);
    return { updated: true, fileId: existing.id, savedAt: new Date().toISOString() };
  }

  // Create new file inside private appDataFolder using multipart upload
  const boundary = 'polygot_boundary_' + Date.now();
  const metadata = JSON.stringify({
    name: BACKUP_FILENAME,
    parents: ['appDataFolder']
  });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const createRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body: multipartBody
  });
  if (createRes.status === 401) {
    if (allowRetry && hasAndroidSilentRefresh()) {
      const fresh = await ensureFreshAccessToken(true);
      if (fresh) return performBackupToGoogleDrive(backupPayload, false);
    }
    invalidateExpiredToken();
    throw new Error('Google session expired. Please reconnect Google Drive in Settings.');
  }
  if (!createRes.ok) throw new Error(`Google Drive upload failed (HTTP ${createRes.status}).`);
  const created = await createRes.json();
  return { updated: false, fileId: created.id, savedAt: new Date().toISOString() };
}

export async function backupToGoogleDrive(backupPayload) {
  // Serialize overlapping auto-backups so we never race and create duplicate files in appDataFolder
  const run = async () => performBackupToGoogleDrive(backupPayload, true);
  const next = backupInFlight ? backupInFlight.catch(() => null).then(run) : run();
  backupInFlight = next;
  try {
    return await next;
  } finally {
    if (backupInFlight === next) backupInFlight = null;
  }
}

export async function restoreFromGoogleDrive(allowRetry = true) {
  const token = await ensureFreshAccessToken(false);
  if (!token) throw new Error('Google session expired or signed out. Tap Sign in with Google first.');

  let existing;
  try {
    existing = await findExistingBackupFile(token, { includeLegacy: true });
  } catch (err) {
    if (allowRetry && /expired/i.test(err.message || '') && hasAndroidSilentRefresh()) {
      const fresh = await ensureFreshAccessToken(true);
      if (fresh) return restoreFromGoogleDrive(false);
    }
    throw err;
  }
  if (!existing) {
    throw new Error('No Polygot backup found in your Google Drive yet. Save a backup first!');
  }

  const downloadUrl = `https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`;
  const res = await fetchWithTimeout(downloadUrl, {
    headers: { Authorization: `Bearer ${token}` }
  }, 8000);
  if (res.status === 401) {
    if (allowRetry && hasAndroidSilentRefresh()) {
      const fresh = await ensureFreshAccessToken(true);
      if (fresh) return restoreFromGoogleDrive(false);
    }
    invalidateExpiredToken();
    throw new Error('Google session expired. Please reconnect Google Drive in Settings.');
  }
  if (!res.ok) throw new Error(`Google Drive download failed (HTTP ${res.status}).`);
  const text = await res.text();
  return {
    text,
    modifiedTime: existing.modifiedTime,
    fromLegacyFile: existing.name === LEGACY_BACKUP_FILENAME
  };
}

async function findAppDataFileByName(token, filename) {
  const q = encodeURIComponent(`name = '${filename}' and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)&pageSize=10`;
  const res = await fetchWithTimeout(url, { headers: { Authorization: `Bearer ${token}` } }, 10000);
  if (res.status === 401) {
    invalidateExpiredToken();
    throw new Error('Google session expired.');
  }
  if (!res.ok) throw new Error(`Google Drive list failed (HTTP ${res.status}).`);
  const data = await res.json();
  const files = Array.isArray(data?.files) ? data.files : [];
  files.sort((a, b) => new Date(b.modifiedTime || 0) - new Date(a.modifiedTime || 0));
  return files[0] || null;
}

export function hasValidGoogleAccessToken() {
  return Boolean(accessToken && Date.now() < tokenExpiresAt - 60000);
}

function makeAuthError(msg) {
  const err = new Error(msg || 'Google session expired or signed out.');
  err.code = 'needs_reauth';
  return err;
}

async function performSaveStudioSession(sessionPayload, { silentOnly = false, webClientId = '' } = {}, allowRetry = true) {
  let token = await ensureFreshAccessToken(false);
  if (!token && !silentOnly && webClientId && !hasAndroidSilentRefresh()) {
    try {
      const refreshed = await silentRefreshGoogleWebToken(webClientId);
      token = refreshed?.accessToken || null;
    } catch {}
  }
  if (!token) throw makeAuthError('Google session expired. Click Save to reconnect Google Drive.');

  let existing;
  try {
    existing = await findAppDataFileByName(token, STUDIO_SESSION_FILENAME);
  } catch (err) {
    if (allowRetry && /expired/i.test(err.message || '') && !silentOnly && webClientId && !hasAndroidSilentRefresh()) {
      try {
        const refreshed = await silentRefreshGoogleWebToken(webClientId);
        if (refreshed?.accessToken) return performSaveStudioSession(sessionPayload, { silentOnly, webClientId }, false);
      } catch {}
    }
    if (/expired/i.test(err.message || '')) throw makeAuthError(err.message);
    throw err;
  }
  const jsonBody = JSON.stringify(sessionPayload);

  if (existing) {
    const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`;
    const res = await fetchWithTimeout(updateUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: jsonBody
    }, 30000);
    if (res.status === 401) {
      invalidateExpiredToken();
      if (allowRetry && !silentOnly && webClientId && !hasAndroidSilentRefresh()) {
        try {
          const refreshed = await silentRefreshGoogleWebToken(webClientId);
          if (refreshed?.accessToken) return performSaveStudioSession(sessionPayload, { silentOnly, webClientId }, false);
        } catch {}
      }
      throw makeAuthError('Google session expired. Click Save to reconnect Google Drive.');
    }
    if (!res.ok) throw new Error(`Studio session update failed (HTTP ${res.status}).`);
    return { updated: true, fileId: existing.id, savedAt: new Date().toISOString(), bytes: jsonBody.length };
  }

  const boundary = 'polygot_studio_' + Date.now();
  const metadata = JSON.stringify({
    name: STUDIO_SESSION_FILENAME,
    parents: ['appDataFolder']
  });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const createRes = await fetchWithTimeout('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body: multipartBody
  }, 30000);
  if (createRes.status === 401) {
    invalidateExpiredToken();
    if (allowRetry && !silentOnly && webClientId && !hasAndroidSilentRefresh()) {
      try {
        const refreshed = await silentRefreshGoogleWebToken(webClientId);
        if (refreshed?.accessToken) return performSaveStudioSession(sessionPayload, { silentOnly, webClientId }, false);
      } catch {}
    }
    throw makeAuthError('Google session expired. Click Save to reconnect Google Drive.');
  }
  if (!createRes.ok) throw new Error(`Studio session upload failed (HTTP ${createRes.status}).`);
  const created = await createRes.json();
  return { updated: false, fileId: created.id, savedAt: new Date().toISOString(), bytes: jsonBody.length };
}

export async function saveStudioSessionToGoogleDrive(sessionPayload, opts = {}) {
  const run = async () => performSaveStudioSession(sessionPayload, opts);
  const next = studioSessionInFlight ? studioSessionInFlight.catch(() => null).then(run) : run();
  studioSessionInFlight = next;
  try {
    return await next;
  } finally {
    if (studioSessionInFlight === next) studioSessionInFlight = null;
  }
}

export async function loadStudioSessionFromGoogleDrive({ webClientId = '', silentOnly = false } = {}) {
  let token = await ensureFreshAccessToken(false);
  if (!token && !silentOnly && webClientId && !hasAndroidSilentRefresh()) {
    try {
      const refreshed = await silentRefreshGoogleWebToken(webClientId);
      token = refreshed?.accessToken || null;
    } catch {}
  }
  if (!token) throw makeAuthError('Google session expired or signed out.');

  let existing;
  try {
    existing = await findAppDataFileByName(token, STUDIO_SESSION_FILENAME);
  } catch (err) {
    if (/expired/i.test(err.message || '')) throw makeAuthError(err.message);
    throw err;
  }
  if (!existing) return null;

  const downloadUrl = `https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`;
  const res = await fetchWithTimeout(downloadUrl, {
    headers: { Authorization: `Bearer ${token}` }
  }, 20000);
  if (res.status === 401) {
    invalidateExpiredToken();
    throw makeAuthError('Google session expired.');
  }
  if (!res.ok) throw new Error(`Studio session download failed (HTTP ${res.status}).`);
  const text = await res.text();
  return {
    data: JSON.parse(text),
    modifiedTime: existing.modifiedTime,
    fileId: existing.id
  };
}
