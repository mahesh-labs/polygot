/**
 * Polygot Cross-Platform Notification Manager
 * - Android: Native NotificationChannels + AlarmManager (Doze-safe) + BootReceiver + JobScheduler via window.AndroidNotifications
 * - Web PWA / Desktop: Web Notification API + Service Worker showNotification + foreground reminder loop
 */

const STORAGE_KEY_PREFS = 'polygot_notifications_v1';
const STORAGE_KEY_META = 'polygot_notifications_meta_v1';
const STORAGE_KEY_HISTORY = 'polygot_notifications_history_v1';
const HISTORY_RETENTION_MS = 7 * 24 * 60 * 60 * 1000; // Keep last 7 days
const HISTORY_MAX_ITEMS = 40;

export function cleanNotificationText(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function summarizeNotificationText(raw, maxLen = 105) {
  const flat = cleanNotificationText(raw).replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  if (flat.length <= maxLen) return flat;
  const slice = flat.slice(0, maxLen).replace(/\s+\S*$/, '').trim();
  return `${slice || flat.slice(0, maxLen - 1).trim()}…`;
}

export function loadNotificationHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY_HISTORY) || '[]');
    if (!Array.isArray(list)) return [];
    const cutoff = Date.now() - HISTORY_RETENTION_MS;
    const fresh = list
      .filter((item) => item && item.id && Number(item.createdAt) >= cutoff)
      .sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
      .slice(0, HISTORY_MAX_ITEMS);
    if (fresh.length !== list.length) {
      try {
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(fresh));
      } catch {}
    }
    return fresh;
  } catch {
    return [];
  }
}

export function addNotificationHistory({ id, type = 'info', title = '', summary = '', details = '', url = '', createdAt } = {}) {
  const cleanTitle = cleanNotificationText(title).slice(0, 120);
  if (!cleanTitle) return [];
  const ts = Number(createdAt) || Date.now();
  const entryId = String(id || `${type}-${ts}-${cleanTitle.slice(0, 24)}`);
  const cleanDetails = cleanNotificationText(details).slice(0, 1400);
  const cleanSummary = summarizeNotificationText(summary || cleanDetails, 110);
  const entry = {
    id: entryId,
    type: String(type || 'info'),
    title: cleanTitle,
    summary: cleanSummary,
    details: cleanDetails,
    url: String(url || '').trim(),
    createdAt: ts
  };
  const existing = loadNotificationHistory().filter((item) => item.id !== entryId);
  const next = [entry, ...existing]
    .sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
    .slice(0, HISTORY_MAX_ITEMS);
  try {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearNotificationHistory() {
  try {
    localStorage.removeItem(STORAGE_KEY_HISTORY);
  } catch {}
  return [];
}

export const DEFAULT_NOTIFICATION_PREFS = {
  enabled: false,
  dailyReminder: true,
  dailyTime: '19:00',
  streakSaver: true,
  streakTime: '21:00',
  flashcardsDue: true,
  appUpdates: true,
  newCourses: true
};

let webCheckTimer = null;
let lastKnownSnapshot = null;

function hasAndroidBridge() {
  return (
    typeof window !== 'undefined' &&
    window.AndroidNotifications &&
    typeof window.AndroidNotifications.syncConfig === 'function'
  );
}

function hasWebNotifications() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isNotificationsSupported() {
  return hasAndroidBridge() || hasWebNotifications();
}

export function isNativeAndroidNotifications() {
  return hasAndroidBridge();
}

export function loadNotificationPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_PREFS) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...raw,
        dailyTime: /^\d{2}:\d{2}$/.test(raw.dailyTime || '') ? raw.dailyTime : DEFAULT_NOTIFICATION_PREFS.dailyTime,
        streakTime: /^\d{2}:\d{2}$/.test(raw.streakTime || '') ? raw.streakTime : DEFAULT_NOTIFICATION_PREFS.streakTime
      };
    }
  } catch {}
  return { ...DEFAULT_NOTIFICATION_PREFS };
}

export function saveNotificationPrefs(prefs) {
  const clean = {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...(prefs || {}),
    dailyTime: /^\d{2}:\d{2}$/.test(prefs?.dailyTime || '') ? prefs.dailyTime : DEFAULT_NOTIFICATION_PREFS.dailyTime,
    streakTime: /^\d{2}:\d{2}$/.test(prefs?.streakTime || '') ? prefs.streakTime : DEFAULT_NOTIFICATION_PREFS.streakTime
  };
  try {
    localStorage.setItem(STORAGE_KEY_PREFS, JSON.stringify(clean));
  } catch {}
  return clean;
}

function loadNotificationMeta() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY_META) || '{}') || {};
  } catch {
    return {};
  }
}

function saveNotificationMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEY_META, JSON.stringify(meta || {}));
  } catch {}
}

export function getNotificationPermissionStatus() {
  if (hasAndroidBridge()) {
    try {
      const s = String(window.AndroidNotifications.getPermissionStatus() || 'prompt');
      if (s === 'granted' || s === 'denied' || s === 'prompt') return s;
    } catch {}
    return 'prompt';
  }
  if (hasWebNotifications()) {
    const p = window.Notification.permission;
    if (p === 'granted') return 'granted';
    if (p === 'denied') return 'denied';
    return 'prompt';
  }
  return 'unsupported';
}

export function requestNotificationPermission() {
  if (hasAndroidBridge()) {
    return new Promise((resolve) => {
      const current = getNotificationPermissionStatus();
      if (current === 'granted') {
        resolve('granted');
        return;
      }
      let settled = false;
      const done = (status) => {
        if (settled) return;
        settled = true;
        resolve(status);
      };
      const timer = setTimeout(() => done(getNotificationPermissionStatus()), 25000);
      window.onAndroidNotificationPermission = (granted) => {
        clearTimeout(timer);
        done(granted ? 'granted' : getNotificationPermissionStatus());
      };
      try {
        window.AndroidNotifications.requestPermission();
      } catch {
        clearTimeout(timer);
        done(getNotificationPermissionStatus());
      }
    });
  }
  if (hasWebNotifications()) {
    try {
      return window.Notification.requestPermission().then((res) => (res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt'));
    } catch {
      return Promise.resolve(getNotificationPermissionStatus());
    }
  }
  return Promise.resolve('unsupported');
}

export function openNotificationSystemSettings() {
  if (hasAndroidBridge() && typeof window.AndroidNotifications.openSystemSettings === 'function') {
    try {
      window.AndroidNotifications.openSystemSettings();
      return true;
    } catch {}
  }
  return false;
}

function parseTimeHHMM(str, fallbackHour, fallbackMin) {
  const m = String(str || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return { hour: fallbackHour, minute: fallbackMin };
  const hour = Math.max(0, Math.min(23, Number(m[1]) || 0));
  const minute = Math.max(0, Math.min(59, Number(m[2]) || 0));
  return { hour, minute };
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function showWebNotification(title, body, { tag = 'polygot-general', targetView = 'syllabus' } = {}) {
  if (!hasWebNotifications() || window.Notification.permission !== 'granted') return false;
  const options = {
    body,
    icon: './assets/icons/polygot-192.png',
    badge: './assets/icons/polygot-192.png',
    tag,
    renotify: true,
    data: { targetView }
  };
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((res) => setTimeout(() => res(null), 900))
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {}
  try {
    const n = new window.Notification(title, options);
    n.onclick = () => {
      try {
        window.focus();
      } catch {}
      if (typeof window.onPolygotNotificationOpen === 'function') {
        window.onPolygotNotificationOpen(targetView);
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function syncNotificationsSchedule(prefs, snapshot = {}) {
  const cleanPrefs = saveNotificationPrefs(prefs);
  lastKnownSnapshot = {
    activeCourseName: snapshot.activeCourseName || 'your language course',
    streak: Number(snapshot.streak) || 0,
    lastActiveDay: snapshot.lastActiveDay || '',
    dueCardsCount: Number(snapshot.dueCardsCount) || 0,
    appVersion: snapshot.appVersion || '0.2.4-beta',
    githubRepo: snapshot.githubRepo || 'mahesh-labs/polygot'
  };

  const daily = parseTimeHHMM(cleanPrefs.dailyTime, 19, 0);
  const streak = parseTimeHHMM(cleanPrefs.streakTime, 21, 0);

  if (hasAndroidBridge()) {
    try {
      const payload = {
        enabled: Boolean(cleanPrefs.enabled),
        dailyReminder: Boolean(cleanPrefs.dailyReminder),
        dailyHour: daily.hour,
        dailyMinute: daily.minute,
        streakSaver: Boolean(cleanPrefs.streakSaver),
        streakHour: streak.hour,
        streakMinute: streak.minute,
        flashcardsDue: Boolean(cleanPrefs.flashcardsDue),
        appUpdates: Boolean(cleanPrefs.appUpdates),
        newCourses: Boolean(cleanPrefs.newCourses),
        activeCourseName: lastKnownSnapshot.activeCourseName,
        streak: lastKnownSnapshot.streak,
        lastActiveDay: lastKnownSnapshot.lastActiveDay,
        dueCardsCount: lastKnownSnapshot.dueCardsCount,
        appVersion: lastKnownSnapshot.appVersion,
        githubRepo: lastKnownSnapshot.githubRepo,
        pendingReports: JSON.stringify(Array.isArray(snapshot.pendingReports) ? snapshot.pendingReports : [])
      };
      window.AndroidNotifications.syncConfig(JSON.stringify(payload));
    } catch {}
  } else {
    restartWebReminderLoop(cleanPrefs);
  }

  return cleanPrefs;
}

function restartWebReminderLoop(prefs) {
  if (webCheckTimer) {
    clearInterval(webCheckTimer);
    webCheckTimer = null;
  }
  if (!prefs?.enabled || !hasWebNotifications()) return;
  checkWebRemindersNow(prefs);
  webCheckTimer = setInterval(() => {
    checkWebRemindersNow(loadNotificationPrefs());
  }, 60 * 1000);
}

async function checkWebRemindersNow(prefs) {
  if (!prefs?.enabled || getNotificationPermissionStatus() !== 'granted' || !lastKnownSnapshot) return;
  const now = new Date();
  const today = todayKey();
  const meta = loadNotificationMeta();
  const studiedToday = lastKnownSnapshot.lastActiveDay === today;
  const nowMins = now.getHours() * 60 + now.getMinutes();

  if (prefs.dailyReminder && !studiedToday && meta.lastDailyDate !== today) {
    const t = parseTimeHHMM(prefs.dailyTime, 19, 0);
    const targetMins = t.hour * 60 + t.minute;
    if (nowMins >= targetMins && nowMins < targetMins + 180) {
      const ok = await showWebNotification(
        `Time to practice ${lastKnownSnapshot.activeCourseName}!`,
        lastKnownSnapshot.streak > 0
          ? `Keep your ${lastKnownSnapshot.streak}-day streak going — 5 minutes is all it takes.`
          : 'Start a quick 5-minute lesson or script writing session today.',
        { tag: 'polygot-daily', targetView: 'syllabus' }
      );
      if (ok) {
        meta.lastDailyDate = today;
        saveNotificationMeta(meta);
      }
    }
  }

  if (prefs.streakSaver && !studiedToday && lastKnownSnapshot.streak > 0 && meta.lastStreakDate !== today) {
    const t = parseTimeHHMM(prefs.streakTime, 21, 0);
    const targetMins = t.hour * 60 + t.minute;
    if (nowMins >= targetMins) {
      const ok = await showWebNotification(
        `Don't lose your ${lastKnownSnapshot.streak}-day streak!`,
        `Complete one quick lesson or flashcard session in ${lastKnownSnapshot.activeCourseName} before midnight.`,
        { tag: 'polygot-streak', targetView: 'syllabus' }
      );
      if (ok) {
        meta.lastStreakDate = today;
        saveNotificationMeta(meta);
      }
    }
  }

  if (prefs.flashcardsDue && lastKnownSnapshot.dueCardsCount > 0 && meta.lastCardsDate !== today && now.getHours() >= 10) {
    const ok = await showWebNotification(
      `${lastKnownSnapshot.dueCardsCount} flashcards ready for review`,
      `Swipe through your due ${lastKnownSnapshot.activeCourseName} cards to lock them into memory.`,
      { tag: 'polygot-flashcards', targetView: 'flashcards' }
    );
    if (ok) {
      meta.lastCardsDate = today;
      saveNotificationMeta(meta);
    }
  }
}

export async function notifyAppUpdateAvailable(latestVersion, summary = '') {
  const prefs = loadNotificationPrefs();
  if (!latestVersion) return false;
  const title = `Polygot v${latestVersion} is available!`;
  const cleanSummary = summarizeNotificationText(summary, 100);
  const body = cleanSummary || 'Open Settings to install the latest features and course updates.';
  addNotificationHistory({
    id: `update-${latestVersion}`,
    type: 'update',
    title,
    summary: body,
    details: cleanNotificationText(summary) || body
  });
  if (!prefs.enabled || !prefs.appUpdates) return false;
  const meta = loadNotificationMeta();
  if (meta.lastUpdateVersion === latestVersion) return false;

  let sent = false;
  if (hasAndroidBridge() && typeof window.AndroidNotifications.notifyNow === 'function') {
    try {
      sent = Boolean(window.AndroidNotifications.notifyNow('updates', title, body, 'settings_updates'));
    } catch {}
  } else {
    sent = await showWebNotification(title, body, { tag: `polygot-update-${latestVersion}`, targetView: 'settings_updates' });
  }
  if (sent) {
    meta.lastUpdateVersion = latestVersion;
    saveNotificationMeta(meta);
  }
  return sent;
}

export async function notifyNewCoursesAvailable(newCount) {
  const prefs = loadNotificationPrefs();
  if (!newCount || newCount <= 0) return false;
  const title = newCount === 1 ? 'New course added to Polygot!' : `${newCount} new courses added to Polygot!`;
  const body = 'Your course catalog updated live — no app update required. Tap to explore.';
  const today = todayKey();
  addNotificationHistory({
    id: `courses-${today}`,
    type: 'course',
    title,
    summary: body,
    details: body
  });
  if (!prefs.enabled || !prefs.newCourses) return false;
  const meta = loadNotificationMeta();
  if (meta.lastNewCoursesDate === today) return false;

  let sent = false;
  if (hasAndroidBridge() && typeof window.AndroidNotifications.notifyNow === 'function') {
    try {
      sent = Boolean(window.AndroidNotifications.notifyNow('updates', title, body, 'add_course'));
    } catch {}
  } else {
    sent = await showWebNotification(title, body, { tag: 'polygot-new-courses', targetView: 'add_course' });
  }
  if (sent) {
    meta.lastNewCoursesDate = today;
    saveNotificationMeta(meta);
  }
  return sent;
}

export async function notifyReportResolved(issueNumber, issueTitle = '', closingNote = '', issueUrl = '') {
  const num = Number(issueNumber) || 0;
  if (!num) return false;
  const cleanTitle = cleanNotificationText(String(issueTitle || '').replace(/^\[(Bug|Suggestion)\]\s*/i, '').trim());
  const title = cleanTitle ? `Report #${num} Fixed: ${cleanTitle}` : `Report #${num} Fixed!`;
  const cleanDetails = cleanNotificationText(closingNote);
  const shortSummary = cleanTitle
    ? `"${cleanTitle}" has been fixed. View full details in Settings → Reminders.`
    : 'Your report has been resolved. View full details in Settings → Reminders.';

  addNotificationHistory({
    id: `report-${num}`,
    type: 'report',
    title,
    summary: summarizeNotificationText(cleanDetails || shortSummary, 100),
    details: cleanDetails || 'Your report has been addressed and included in Polygot. Thank you for helping improve the app!',
    url: issueUrl
  });

  let sent = false;
  if (hasAndroidBridge() && typeof window.AndroidNotifications.notifyNow === 'function') {
    try {
      sent = Boolean(window.AndroidNotifications.notifyNow('updates', title, shortSummary, 'settings_notifications'));
    } catch {}
  } else {
    sent = await showWebNotification(title, shortSummary, { tag: `polygot-issue-${num}`, targetView: 'settings_notifications' });
  }
  return sent;
}

export async function notifyAchievementUnlocked(badgeTitle = '', badgeDesc = '', badgeId = '') {
  const cleanTitle = cleanNotificationText(badgeTitle);
  if (!cleanTitle) return false;
  const title = `Achievement Unlocked: ${cleanTitle}`;
  const body = summarizeNotificationText(badgeDesc || 'Poly The Goat is proud of you — view it in Achievements!', 110);

  addNotificationHistory({
    id: `ach-${badgeId || cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    type: 'achievement',
    title,
    summary: body,
    details: cleanNotificationText(badgeDesc) || body
  });

  let sent = false;
  if (hasAndroidBridge() && typeof window.AndroidNotifications.notifyNow === 'function') {
    try {
      sent = Boolean(window.AndroidNotifications.notifyNow('updates', `🏆 ${title}!`, body, 'profile_achievements'));
    } catch {}
  } else {
    sent = await showWebNotification(`🏆 ${title}!`, body, {
      tag: `polygot-ach-${badgeId || cleanTitle}`,
      targetView: 'profile_achievements'
    });
  }
  return sent;
}

const PREMIUM_SPOTLIGHT_MESSAGES = [
  {
    title: '★ Unlock ✦ AI Explain with Polygot Premium',
    body: 'Get instant word-by-word breakdowns, grammar tips & pronunciation help on every lesson.'
  },
  {
    title: '★ Try the Royal Gold Polygot Premium Edition',
    body: 'Exclusive crowned achievements, AI Explain on every screen & seamless cloud sync.'
  },
  {
    title: '✦ Learn faster with Polygot Premium',
    body: 'Stuck on a script or phrase? Tap ✦ AI Explain anytime in Polygot Premium.'
  }
];

export async function notifyPremiumSpotlight({ isPremium = false, cooldownHours = 24 } = {}) {
  if (isPremium) return false;
  const prefs = loadNotificationPrefs();
  if (!prefs.enabled) return false;

  const meta = loadNotificationMeta();
  const lastAt = Number(meta.lastPremiumSpotlightAt) || 0;
  const cooldownMs = Math.max(1, cooldownHours) * 60 * 60 * 1000;
  if (lastAt && Date.now() - lastAt < cooldownMs) return false;

  const idx = (Number(meta.premiumSpotlightCount) || 0) % PREMIUM_SPOTLIGHT_MESSAGES.length;
  const msg = PREMIUM_SPOTLIGHT_MESSAGES[idx];

  let sent = false;
  if (hasAndroidBridge() && typeof window.AndroidNotifications.notifyNow === 'function') {
    try {
      sent = Boolean(window.AndroidNotifications.notifyNow('updates', msg.title, msg.body, 'premium_promo'));
    } catch {}
  } else {
    sent = await showWebNotification(msg.title, msg.body, {
      tag: 'polygot-premium-spotlight',
      targetView: 'premium_promo'
    });
  }

  if (sent) {
    meta.lastPremiumSpotlightAt = Date.now();
    meta.premiumSpotlightCount = idx + 1;
    saveNotificationMeta(meta);
  }
  return sent;
}

export async function sendTestNotification(courseName = 'your language course') {
  const status = getNotificationPermissionStatus();
  if (status !== 'granted') {
    const req = await requestNotificationPermission();
    if (req !== 'granted') {
      return {
        ok: false,
        message:
          req === 'denied'
            ? 'Notification permission is blocked. Enable notifications for Polygot in your browser or device settings.'
            : 'Please allow notifications when prompted to receive reminders.'
      };
    }
  }
  const title = 'Polygot Reminders Active!';
  const body = `You're all set — we'll remind you to practice ${courseName}, protect your streak, and catch updates.`;
  if (hasAndroidBridge() && typeof window.AndroidNotifications.sendTestNotification === 'function') {
    try {
      const ok = Boolean(window.AndroidNotifications.sendTestNotification(title, body));
      return ok
        ? { ok: true, message: 'Test notification sent! Check your Android notification shade.' }
        : { ok: false, message: 'Android blocked the notification. Check App Notification Settings.' };
    } catch (err) {
      return { ok: false, message: err?.message || 'Could not send test notification.' };
    }
  }
  const ok = await showWebNotification(title, body, { tag: 'polygot-test', targetView: 'syllabus' });
  return ok
    ? { ok: true, message: 'Test notification sent!' }
    : { ok: false, message: 'Could not display notification in this browser context.' };
}
