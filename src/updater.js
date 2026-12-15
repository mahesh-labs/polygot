/**
 * Cross-Platform In-App Update Checker for Polygot (Web PWA, Linux Desktop, Android APK).
 * Checks GitHub Releases API (including prereleases) and triggers the best platform update flow.
 */

import { APP_CONFIG } from './config.js';

const DISMISSED_KEY = 'polygot_dismissed_update_v1';

function parseSemver(raw) {
  const clean = String(raw || '').trim().replace(/^v/i, '');
  const [core, pre = ''] = clean.split('-', 2);
  const nums = core.split('.').map((n) => parseInt(n, 10) || 0);
  while (nums.length < 3) nums.push(0);
  return { major: nums[0], minor: nums[1], patch: nums[2], pre };
}

export function compareVersions(a, b) {
  const va = parseSemver(a);
  const vb = parseSemver(b);
  if (va.major !== vb.major) return va.major > vb.major ? 1 : -1;
  if (va.minor !== vb.minor) return va.minor > vb.minor ? 1 : -1;
  if (va.patch !== vb.patch) return va.patch > vb.patch ? 1 : -1;
  if (!va.pre && vb.pre) return 1;
  if (va.pre && !vb.pre) return -1;
  if (va.pre === vb.pre) return 0;
  return va.pre > vb.pre ? 1 : -1;
}

export function isNewerVersion(candidate, current = APP_CONFIG.appVersion) {
  return compareVersions(candidate, current) > 0;
}

export function getDismissedUpdateVersion() {
  try {
    return localStorage.getItem(DISMISSED_KEY) || '';
  } catch {
    return '';
  }
}

export function dismissUpdateVersion(version) {
  try {
    localStorage.setItem(DISMISSED_KEY, String(version || ''));
  } catch {
    // Ignore storage errors
  }
}

export function isFossDistribution() {
  if (typeof window === 'undefined') return false;
  if (window.__POLYGOT_DISTRIBUTION__ === 'fdroid') return true;
  try {
    if (window.AndroidUpdater && typeof window.AndroidUpdater.getDistribution === 'function') {
      return String(window.AndroidUpdater.getDistribution() || '').toLowerCase() === 'fdroid';
    }
  } catch {
    // Ignore bridge errors
  }
  return false;
}

export function isPlayStoreDistribution() {
  if (typeof window === 'undefined') return false;
  if (window.__POLYGOT_DISTRIBUTION__ === 'playstore') return true;
  try {
    if (window.AndroidUpdater && typeof window.AndroidUpdater.getDistribution === 'function') {
      return String(window.AndroidUpdater.getDistribution() || '').toLowerCase() === 'playstore';
    }
  } catch {
    // Ignore bridge errors
  }
  return false;
}

export function isStoreManagedDistribution() {
  return isFossDistribution() || isPlayStoreDistribution();
}

export function isWebAutoUpdatedPlatform() {
  return detectRuntimePlatform() === 'web';
}

export function detectRuntimePlatform() {
  if (typeof window !== 'undefined' && (window.AndroidBackup || window.AndroidGoogleAuth || window.AndroidUpdater)) {
    return 'android';
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isTauri =
    typeof window !== 'undefined' &&
    (Boolean(window.__TAURI__) || window.location.protocol === 'tauri:' || host === 'tauri.localhost');
  const isLocalhost = isTauri || host === 'localhost' || host === '127.0.0.1';
  if (isLocalhost && /Windows/i.test(ua)) {
    return 'windows';
  }
  if (isLocalhost && /Linux/i.test(ua) && !/Android/i.test(ua)) {
    return 'linux';
  }
  if (isTauri && /Mac/i.test(ua)) {
    return 'macos';
  }
  return 'web';
}

export function openExternalLink(url) {
  if (!url) return;
  if (typeof window !== 'undefined' && window.AndroidUpdater && typeof window.AndroidUpdater.openExternalUrl === 'function') {
    window.AndroidUpdater.openExternalUrl(url);
    return;
  }
  if (typeof window !== 'undefined' && window.__TAURI__?.core?.invoke) {
    window.__TAURI__.core.invoke('open_external_url', { url }).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    return;
  }
  const platform = detectRuntimePlatform();
  if (platform === 'linux' || platform === 'windows') {
    fetch('/__desktop/open-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    }).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function checkForAppUpdate(repo = APP_CONFIG.githubRepo, currentVersion = APP_CONFIG.appVersion) {
  if (isStoreManagedDistribution() || isWebAutoUpdatedPlatform()) {
    return {
      hasUpdate: false,
      managedExternally: true,
      webAutoManaged: isWebAutoUpdatedPlatform(),
      currentVersion,
      latestVersion: currentVersion,
      checkedAt: new Date().toISOString()
    };
  }
  const url = `https://api.github.com/repos/${repo}/releases?per_page=1`;
  const res = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (!res.ok) {
    throw new Error(`Update check failed (HTTP ${res.status}).`);
  }
  const list = await res.json();
  const latest = Array.isArray(list) ? list[0] : list;
  if (!latest || !latest.tag_name) {
    return {
      hasUpdate: false,
      currentVersion,
      latestVersion: currentVersion,
      checkedAt: new Date().toISOString()
    };
  }

  const latestVersion = String(latest.tag_name).replace(/^v/i, '');
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  const apkAsset = assets.find((a) => /\.apk$/i.test(a.name || ''));
  const appImageAsset = assets.find((a) => /\.AppImage$/i.test(a.name || ''));
  const debAsset = assets.find((a) => /\.deb$/i.test(a.name || ''));
  const rpmAsset = assets.find((a) => /\.rpm$/i.test(a.name || ''));
  const archPkgAsset = assets.find((a) => /\.pkg\.tar\.zst$/i.test(a.name || ''));
  const flatpakAsset = assets.find((a) => /\.flatpak$/i.test(a.name || ''));
  const tarGzAsset = assets.find((a) => /\.tar\.gz$/i.test(a.name || ''));
  const winExeAsset = assets.find((a) => /windows-setup\.exe$/i.test(a.name || ''));
  const winPortableExeAsset = assets.find((a) => /windows-portable\.exe$/i.test(a.name || ''));
  const winMsiAsset = assets.find((a) => /\.msi$/i.test(a.name || ''));
  const winPortableAsset = assets.find((a) => /windows-portable\.zip$/i.test(a.name || ''));
  const platform = detectRuntimePlatform();

  let downloadUrl = latest.html_url || `https://github.com/${repo}/releases/tag/${latest.tag_name}`;
  if (platform === 'android' && apkAsset?.browser_download_url) {
    downloadUrl = apkAsset.browser_download_url;
  } else if (platform === 'windows' && winExeAsset?.browser_download_url) {
    downloadUrl = latest.html_url || winExeAsset.browser_download_url;
  } else if (platform === 'linux' && appImageAsset?.browser_download_url) {
    downloadUrl = latest.html_url || appImageAsset.browser_download_url;
  }

  const summaryLine = String(latest.body || '')
    .split('\n')
    .map((l) => l.replace(/^[-*#\s]+/, '').trim())
    .find((l) => l && !/^Polygot v/i.test(l) && !/^Highlights$/i.test(l) && !/^What's New/i.test(l)) || '';

  return {
    hasUpdate: isNewerVersion(latestVersion, currentVersion),
    currentVersion,
    latestVersion,
    tagName: latest.tag_name,
    releaseUrl: latest.html_url || `https://github.com/${repo}/releases/tag/${latest.tag_name}`,
    downloadUrl,
    apkUrl: apkAsset?.browser_download_url || '',
    debUrl: debAsset?.browser_download_url || '',
    rpmUrl: rpmAsset?.browser_download_url || '',
    archPkgUrl: archPkgAsset?.browser_download_url || '',
    flatpakUrl: flatpakAsset?.browser_download_url || '',
    tarGzUrl: tarGzAsset?.browser_download_url || '',
    appImageUrl: appImageAsset?.browser_download_url || '',
    winExeUrl: winExeAsset?.browser_download_url || '',
    winPortableExeUrl: winPortableExeAsset?.browser_download_url || '',
    winMsiUrl: winMsiAsset?.browser_download_url || '',
    winPortableUrl: winPortableAsset?.browser_download_url || '',
    publishedAt: latest.published_at || '',
    summary: summaryLine.slice(0, 160),
    platform,
    checkedAt: new Date().toISOString()
  };
}

export async function performAppUpdate(updateInfo, onProgress = null) {
  const emit = (payload) => {
    if (typeof onProgress === 'function') {
      try {
        onProgress(payload);
      } catch {
        // Ignore UI callback error
      }
    }
  };

  const platform = detectRuntimePlatform();
  if (platform === 'web') {
    emit({ active: true, stage: 'installing', percent: 60, message: 'Refreshing Polygot web app...' });
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cache error and still reload
    }
    window.location.reload();
    return;
  }

  if (platform === 'android') {
    const apkUrl = updateInfo?.apkUrl || '';
    if (apkUrl && window.AndroidUpdater && typeof window.AndroidUpdater.installApkUpdate === 'function') {
      window.onAppUpdateProgress = (stage, percent, message) => {
        const st = String(stage || '');
        const active = st === 'downloading' || st === 'installing' || st === 'permission' || st === 'confirm';
        emit({
          active,
          stage: st,
          percent: Number(percent) || 0,
          message: String(message || '')
        });
      };
      emit({ active: true, stage: 'downloading', percent: 0, message: 'Starting direct update...' });
      window.AndroidUpdater.installApkUpdate(apkUrl);
      return;
    }
    const targetUrl = apkUrl || updateInfo?.downloadUrl || updateInfo?.releaseUrl;
    if (window.AndroidUpdater && typeof window.AndroidUpdater.openExternalUrl === 'function') {
      window.AndroidUpdater.openExternalUrl(targetUrl);
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  // Linux / Windows Desktop: trigger direct in-app download + package install
  if (platform === 'linux' || platform === 'windows') {
    const desktopPayload = {
      appImageUrl: updateInfo?.appImageUrl || '',
      debUrl: updateInfo?.debUrl || '',
      rpmUrl: updateInfo?.rpmUrl || '',
      archPkgUrl: updateInfo?.archPkgUrl || '',
      flatpakUrl: updateInfo?.flatpakUrl || '',
      tarGzUrl: updateInfo?.tarGzUrl || '',
      winExeUrl: updateInfo?.winExeUrl || '',
      winPortableExeUrl: updateInfo?.winPortableExeUrl || '',
      winMsiUrl: updateInfo?.winMsiUrl || '',
      winPortableUrl: updateInfo?.winPortableUrl || ''
    };

    // 1. Native Tauri v2 Desktop Updater (Windows NSIS/MSI/Portable EXE & Linux AppImage/DEB/RPM/Tar)
    if (typeof window !== 'undefined' && window.__TAURI__?.core?.invoke) {
      try {
        emit({ active: true, stage: 'downloading', percent: 0, message: 'Preparing direct update...' });
        const startRes = await window.__TAURI__.core.invoke('start_desktop_update', {
          payload: desktopPayload
        });
        if (startRes && startRes.ok) {
          const pollTauri = async () => {
            try {
              const st = await window.__TAURI__.core.invoke('get_desktop_update_status');
              if (!st) return;
              emit({
                active: Boolean(st.active),
                stage: String(st.stage || ''),
                percent: Number(st.percent) || 0,
                message: String(st.message || '')
              });
              if (st.active) {
                setTimeout(pollTauri, 250);
              }
            } catch {
              emit({ active: false, stage: 'done', percent: 100, message: 'Restarting Polygot...' });
            }
          };
          setTimeout(pollTauri, 200);
          return;
        }
      } catch {
        // Fall through to legacy/browser fallback below
      }
      emit({ active: false, stage: 'idle', percent: 0, message: '' });
    } else {
      // 2. Legacy local-server desktop helper (if running outside Tauri)
      try {
        emit({ active: true, stage: 'downloading', percent: 0, message: 'Preparing direct update...' });
        const res = await fetch('/__desktop/update/install', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(desktopPayload)
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok) {
            const poll = async () => {
              try {
                const sRes = await fetch('/__desktop/update/status', { cache: 'no-store' });
                if (!sRes.ok) return;
                const st = await sRes.json();
                emit({
                  active: Boolean(st.active),
                  stage: String(st.stage || ''),
                  percent: Number(st.percent) || 0,
                  message: String(st.message || '')
                });
                if (st.active) {
                  setTimeout(poll, 350);
                }
              } catch {
                // Desktop launcher likely restarting into the updated version
                emit({ active: false, stage: 'done', percent: 100, message: 'Restarting Polygot...' });
              }
            };
            setTimeout(poll, 250);
            return;
          }
        }
      } catch {
        // Fallback to release page below if desktop helper is not active
      }
      emit({ active: false, stage: 'idle', percent: 0, message: '' });
    }
  }

  const targetUrl = updateInfo?.releaseUrl || updateInfo?.downloadUrl;
  openExternalLink(targetUrl);
}
