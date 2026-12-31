import { RATINGS, createCardState, scheduleReview, formatIntervalLabel, isDue } from './src/srs.js';
import { generateLessonExercises, normalizeAnswer, buildWordGlossary, lookupWordMeaning } from './src/exercises.js';
import { getScriptSetForCourse } from './src/scripts.js';
import { mountDrawBoard, preloadStrokeGuides, matchRoughbookCharacter, hasCustomOrStackedGhost, paintGhostThumbCanvases } from './src/drawboard.js';
import { syncLiveStrokeGuides, hydrateLiveGhostShapes, tryPlayLiveCloudAudio } from './src/strokeGuides.js';
import { syncContentManifest, getContentSyncStatus, hydrateContentBundles } from './src/contentSync.js';
import {
  getActiveAppStructure,
  syncAppStructure,
  applyAppStructureThemeTokens,
  getAppStructureStatus,
  isAppFeatureEnabled,
  getAppCopy,
  getLiveConfigOverride
} from './src/appStructure.js';
import { loadV3ToV4MigrationMap, migrateCourseProgressV3ToV4, hasLegacyCompletedLessons } from './src/progressMigration.js';
import {
  renderReusableNode,
  renderDeclarativeTemplate,
  SUPPORTED_NODE_TYPES,
  loadLiveNodeRegistry,
  getNodeRegistry,
  getNodeTypeMeta,
  registerCommunityNode,
  buildAiNodeDocs,
  DECLARATIVE_BLOCK_TYPES
} from './src/nodeRenderer.js';
import { APP_CONFIG } from './src/config.js';
import { uiIcon } from './src/icons.js';
import { renderMascot, initMascotInteractions } from './src/mascot.js';
import { playSfx, configureSoundEffects } from './src/soundEffects.js';
import {
  APP_ICON_PRESETS,
  DEFAULT_APP_ICON_ID,
  getAppIconPreset,
  findPresetByGlyph,
  getAppIconDataUrl,
  applyDocumentAppIcon,
  syncLanguageAppIcons
} from './src/appIcons.js';
import {
  loadMatrixSyllabus,
  syncMatrixFromGitHub,
  getMatrixLanguages,
  parseMatrixCourseId,
  buildMatrixCourse,
  loadLanguageI18n
} from './src/courseMatrix.js';
import { normalizeRegistryEntries, fetchGitHubCatalog, fetchCourseFromGitHub } from './src/catalog.js';
import {
  setGoogleAuthConfig,
  getGoogleSession,
  getRememberedGoogleUser,
  isGoogleSessionExpired,
  refreshGoogleTokenSilent,
  signInWithGoogle,
  signOutGoogle,
  backupToGoogleDrive,
  restoreFromGoogleDrive
} from './src/googleSync.js';
import {
  isFossDistribution,
  isPlayStoreDistribution,
  isStoreManagedDistribution,
  isWebAutoUpdatedPlatform,
  checkForAppUpdate,
  performAppUpdate,
  getDismissedUpdateVersion,
  dismissUpdateVersion,
  openExternalLink
} from './src/updater.js';
import {
  fetchPublicCourseReviews,
  getCourseReviews,
  getCourseRatingSummary,
  saveLocalCourseReview,
  getCourseMeta,
  buildCourseShareUrl,
  buildPublicReviewIssueUrl,
  shareOrCopyCourseLink,
  getLocalCourseReviews,
  mergeReviewsFromCloud
} from './src/courseSocial.js';
import {
  DEFAULT_NOTIFICATION_PREFS,
  loadNotificationPrefs,
  saveNotificationPrefs,
  loadNotificationHistory,
  addNotificationHistory,
  clearNotificationHistory,
  cleanNotificationText,
  summarizeNotificationText,
  isNotificationsSupported,
  isNativeAndroidNotifications,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  openNotificationSystemSettings,
  syncNotificationsSchedule,
  notifyAppUpdateAvailable,
  notifyNewCoursesAvailable,
  notifyReportResolved,
  notifyAchievementUnlocked,
  notifyPremiumSpotlight,
  sendTestNotification
} from './src/notifications.js';
import {
  loadRolesAndQueue,
  resolveUserRoles,
  getReviewQueue,
  saveLocalTestReport,
  getSavedCreatorHandle,
  setSavedCreatorHandle,
  buildTesterReportIssueUrl,
  buildAdminApprovalIssueUrl,
  buildRoleRequestIssueUrl,
  buildBugOrSuggestionIssueUrl
} from './src/roles.js';
import {
  getLocalIsoDate,
  formatStudyDuration,
  buildXpCalendarData,
  buildMonthCalendarData,
  computeAchievements
} from './src/achievements.js';

const STORAGE_KEYS = {
  COURSES: 'polygot_custom_courses_v2',
  GITHUB_COURSES: 'polygot_github_courses_v1',
  PROGRESS: 'polygot_progress_v2',
  SRS: 'polygot_srs_v2',
  THEME: 'polygot_theme_v1',
  SETTINGS: 'polygot_sync_settings_v1',
  GUEST: 'polygot_guest_mode_v1',
  SYNC_META: 'polygot_sync_meta_v1',
  PROFILE: 'polygot_profile_v1',
  PREFS: 'polygot_prefs_v1',
  ENROLLED: 'polygot_enrolled_courses_v1',
  ACTIVE_COURSE: 'polygot_active_course_v1',
  LIVE_CATALOG: 'polygot_live_catalog_v1',
  PREMIUM_PROMO: 'polygot_premium_promo_v1',
  SUBMITTED_REPORTS: 'polygot_submitted_reports_v1',
  APP_GUIDE_SEEN: 'polygot_guide_seen_v1',
  SEEN_ACHIEVEMENTS: 'polygot_seen_achievements_v1',
  PERM_PROMPTED: 'polygot_perm_prompted_v1'
};

const state = {
  view: 'syllabus', // 'syllabus' | 'characters' | 'lesson' | 'placement' | 'guidebook' | 'flashcards' | 'studio' | 'profile' | 'settings' | 'backup'
  courses: [],
  enrolledCourseIds: [],
  activeCourseId: '',
  pickerSourceLang: 'en',
  loadingCourse: false,
  showAddCoursePicker: false,
  showAddCourseModal: false,
  showAppGuide: false,
  appGuideStep: 0,
  addCourseSearch: '',
  addCourseSort: 'default', // 'default' | 'rating' | 'popular'
  courseInfoModalId: null,
  courseReviewDraft: { rating: 5, comment: '' },
  courseReviewNotice: '',
  selectedSectionId: 'all',
  profileTab: 'courses', // 'courses' | 'achievements' | 'customize' | 'edit'
  achievementFilter: 'all',
  settingsOpenSection: 'preferences', // 'preferences' | 'course' | 'studio' | 'data' | 'about'
  liveCatalogSyncing: false,
  liveCatalogLastSyncedAt: 0,
  liveCatalogNewCount: 0,
  activeScriptTab: null,
  scriptDrill: null,
  drawSession: null, // { tabId, chars, index, guideMode, strokes, result }
  drawController: null,
  flashcardFilter: 'ALL',
  theme: 'dark', // 'dark' | 'light' | 'system'
  progress: {
    completedLessons: {},
    unlockedUnits: {},
    charMastery: {},
    earnedBadges: [],
    xpHistory: {},
    studySeconds: 0,
    joinedDiscord: false,
    reportedFeedback: false,
    widgetAdded: false,
    xp: 0,
    streak: 1,
    bestStreak: 1,
    lastActiveDay: null,
    hearts: 5,
    chillMode: false
  },
  profile: {
    displayName: '',
    bio: '',
    avatarDataUrl: '',
    avatarEmoji: '',
    appIcon: DEFAULT_APP_ICON_ID,
    dailyGoalXp: 50,
    strokeAnimSpeed: 0.5
  },
  srs: {},
  appLanguage: 'system',
  appI18n: null,
  showRomaji: true,
  audioRate: 0.9,
  soundEffects: true,
  soundVolume: 0.6,
  haptics: true,
  autoSync: true,
  guidebookUnit: null,
  lessonSheet: null,
  lessonSession: null,
  placementSession: null,
  flashcardSession: { queue: [], index: 0, flipped: false },
  studioMessage: '',
  backupMessage: '',
  profileMessage: '',
  backupCodePreview: '',
  syncSettings: {
    githubRepo: APP_CONFIG.githubRepo,
    githubBranch: APP_CONFIG.githubBranch,
    googleClientId: APP_CONFIG.googleClientId
  },
  catalogEntries: [],
  catalogLoading: false,
  catalogStatus: '',
  googleBusy: false,
  syncingCloud: false,
  authError: '',
  guestMode: false,
  syncMeta: { lastSyncedAt: null, source: '' },
  audioToast: '',
  toastTone: 'info',
  shouldScrollToActiveLesson: true,
  updateInfo: null,
  updateChecking: false,
  updateError: '',
  updateBannerDismissed: false,
  updateInstall: null,
  notifications: loadNotificationPrefs(),
  notificationNotice: '',
  expandedNotifId: null,
  showFeedbackModal: false,
  feedbackDraft: { kind: 'bug', title: '', description: '', contact: '' },
  feedbackBusy: false,
  feedbackResult: null, // { ok, issueNumber, issueUrl, error, fallbackUrl }
  roleNotice: '',
  xpCalMode: 'month', // 'month' | 'heatmap'
  xpCalYear: null,
  xpCalMonth: null,
  xpCalSelectedIso: null,
  showPremiumPromoModal: false,
  premiumPromoVariant: 0,
  onboardingCourseSearch: '',
  widgetPinned: false,
  resolvedReportModal: null, // { number, title, url, closingNote }
  achievementPopupQueue: [],
  showPermissionPromptModal: false
};

function isPremiumEdition() {
  return APP_CONFIG.appEdition === 'premium' || Boolean(window.POLYGOT_PREMIUM);
}

function isGuestModeAllowed() {
  return APP_CONFIG.allowGuestMode !== false && !isPremiumEdition();
}

const SUPPORTED_APP_LANGS = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
  { code: 'zh', label: 'Chinese (Mandarin)', native: '中文' },
  { code: 'ko', label: 'Korean', native: '한국어' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'ru', label: 'Russian', native: 'Русский' }
];

function detectSystemLanguageCode() {
  try {
    const candidates = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'en'];
    for (const raw of candidates) {
      const base = String(raw || '').trim().toLowerCase().split(/[-_]/)[0];
      if (SUPPORTED_APP_LANGS.some((l) => l.code === base)) return base;
    }
  } catch {}
  return 'en';
}

function resolveAppLanguageCode() {
  if (state.appLanguage && state.appLanguage !== 'system') {
    if (SUPPORTED_APP_LANGS.some((l) => l.code === state.appLanguage)) return state.appLanguage;
  }
  return detectSystemLanguageCode();
}

function getAppLanguageMeta(code) {
  return SUPPORTED_APP_LANGS.find((l) => l.code === code) || SUPPORTED_APP_LANGS[0];
}

async function loadActiveAppI18n() {
  const code = resolveAppLanguageCode();
  try {
    state.appI18n = await loadLanguageI18n(code);
  } catch {
    state.appI18n = null;
  }
  return state.appI18n;
}

async function setAppLanguage(nextLang) {
  const clean = nextLang === 'system' || SUPPORTED_APP_LANGS.some((l) => l.code === nextLang) ? nextLang : 'system';
  state.appLanguage = clean;
  saveLocalState();
  autoBackupToGoogleDrive(false);
  await loadActiveAppI18n();

  // Rebuild already-loaded matrix courses so titles, units, lessons, and grammar explanations switch to the new App Language
  const resolved = resolveAppLanguageCode();
  const matrixIds = state.courses.filter((c) => c._matrix).map((c) => c.id);
  for (const cid of matrixIds) {
    await ensureCourseLoaded(cid, true).catch(() => null);
  }
  const meta = getAppLanguageMeta(resolved);
  showToast(
    clean === 'system'
      ? `App language: System Default (${meta.label})`
      : `App language: ${meta.label}`,
    'success'
  );
  render();
}

function tCourse(course, key, vars = {}) {
  let str = state.appI18n?.ui?.[key] || course?.i18n?.ui?.[key];
  if (!str) {
    const fallback = {
      start: 'START',
      guidebook: 'Guidebook',
      jumpHere: 'Jump Here',
      unit: 'Unit',
      complete: 'complete',
      completedTap: 'Completed · Tap to practice',
      locked: 'Locked',
      itemsReady: '{n} items · Ready',
      unitTrophy: 'Unit Trophy',
      unitMastered: 'Unit Mastered!',
      allLevels: 'All Levels',
      backToPath: '← Back to Path',
      keyVocab: 'Key Vocabulary & Expressions',
      grammarNote: 'Grammar Note',
      listen: 'Listen',
      audio: 'Audio',
      beginDrills: 'Begin Interactive Drills ({n})',
      exerciseOf: 'Exercise {i} of {n}',
      chooseMeaning: 'Choose the {lang} meaning',
      selectMatching: 'Select the matching expression',
      typeExpression: 'Type the expression for',
      typePlaceholder: 'Type your answer in {lang}...',
      checkAnswer: 'Check Answer',
      nicelyDone: 'Nicely done!',
      keepPracticing: 'Keep practicing!',
      continueBtn: 'Continue',
      lessonComplete: 'Lesson Complete!',
      accuracyXp: '{acc}% accuracy · +25 XP',
      continuePath: 'Continue Learning Path',
      reviewFlashcards: 'Review Flashcards',
      tapToFlip: 'Tap card to flip',
      tapToFlipBack: 'Tap to flip back',
      meaning: '{lang} Meaning',
      again: 'Again',
      hard: 'Hard',
      good: 'Good',
      easy: 'Easy',
      backToLesson: 'Back to Lesson',
      jumpToLesson: 'Jump to Lesson',
      pronounce: 'Pronounce'
    };
    str = fallback[key] || key;
  }
  Object.entries(vars).forEach(([k, v]) => {
    str = str.replaceAll(`{${k}}`, String(v ?? ''));
  });
  return str;
}

const customSelectRegistry = new Map();

function closeCustomSelectOverlay() {
  const existing = document.getElementById('ol-select-overlay');
  if (existing) existing.remove();
  if (window._olSelectEscHandler) {
    window.removeEventListener('keydown', window._olSelectEscHandler);
    window._olSelectEscHandler = null;
  }
}

function renderCustomSelect({ id = '', name = '', className = '', style = '', ariaLabel = 'Select option', value = '', options = [] }) {
  const key = id || name || `sel_${customSelectRegistry.size}`;
  const selected = options.find((o) => String(o.value) === String(value)) || options[0] || { value: '', label: '' };
  customSelectRegistry.set(key, { id, name, ariaLabel, value: selected.value, options });
  return `
    <span class="ol-select-wrap" ${style ? `style="${escapeHtml(style)}"` : ''}>
      ${name ? `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(selected.value)}" data-ol-select-input="${escapeHtml(key)}" />` : ''}
      <button
        type="button"
        ${id ? `id="${escapeHtml(id)}"` : ''}
        class="ol-select-trigger ${escapeHtml(className)}"
        data-ol-select="${escapeHtml(key)}"
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-label="${escapeHtml(ariaLabel)}"
      >
        <span class="ol-select-label">${escapeHtml(selected.label)}</span>
        <span class="ol-select-chevron" aria-hidden="true">${uiIcon('chevronDown', 16)}</span>
      </button>
    </span>
  `;
}

function openCustomSelectOverlay(key, onSelect) {
  const cfg = customSelectRegistry.get(key);
  if (!cfg) return;
  closeCustomSelectOverlay();

  const overlay = document.createElement('div');
  overlay.id = 'ol-select-overlay';
  overlay.className = 'ol-select-overlay';
  overlay.innerHTML = `
    <div class="ol-select-modal" role="listbox" aria-label="${escapeHtml(cfg.ariaLabel)}">
      <div class="ol-select-modal-header">
        <span class="ol-select-modal-title">${escapeHtml(cfg.ariaLabel)}</span>
        <button type="button" class="ol-select-close" aria-label="Close">${uiIcon('x', 18)}</button>
      </div>
      <div class="ol-select-list">
        ${cfg.options
          .filter((opt) => !opt.hidden)
          .map((opt) => {
            const isSel = String(opt.value) === String(cfg.value);
            return `
              <button
                type="button"
                role="option"
                aria-selected="${isSel ? 'true' : 'false'}"
                class="ol-select-option ${isSel ? 'selected' : ''}"
                data-ol-opt-value="${escapeHtml(opt.value)}"
              >
                <span class="ol-select-opt-label">${escapeHtml(opt.label)}</span>
                <span class="ol-select-opt-check" aria-hidden="true">${isSel ? uiIcon('check', 15) : ''}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('.ol-select-close')) {
      closeCustomSelectOverlay();
      return;
    }
    const optBtn = e.target.closest('[data-ol-opt-value]');
    if (!optBtn) return;
    const nextVal = optBtn.dataset.olOptValue;
    cfg.value = nextVal;
    const chosen = cfg.options.find((o) => String(o.value) === String(nextVal));
    const hiddenInput = document.querySelector(`[data-ol-select-input="${CSS.escape(key)}"]`);
    if (hiddenInput) hiddenInput.value = nextVal;
    const trigger = document.querySelector(`[data-ol-select="${CSS.escape(key)}"] .ol-select-label`);
    if (trigger && chosen) trigger.textContent = chosen.label;
    closeCustomSelectOverlay();
    if (typeof onSelect === 'function') onSelect(nextVal);
  });

  window._olSelectEscHandler = (e) => {
    if (e.key === 'Escape') closeCustomSelectOverlay();
  };
  window.addEventListener('keydown', window._olSelectEscHandler);

  document.body.appendChild(overlay);
  const selectedEl = overlay.querySelector('.ol-select-option.selected');
  if (selectedEl) {
    requestAnimationFrame(() => selectedEl.scrollIntoView({ block: 'nearest' }));
  }
}

function bindCustomSelect(key, onSelect) {
  const trigger = document.querySelector(`[data-ol-select="${CSS.escape(key)}"]`);
  if (!trigger) return;
  trigger.addEventListener('click', () => openCustomSelectOverlay(key, onSelect));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getCourseFlag(course) {
  const explicit = String(course?.code || course?.shortCode || '').trim();
  if (explicit) return explicit.toUpperCase();
  const id = String(course?.id || '').trim();
  const isMatrixPair = Boolean(course?._matrix) || /^[a-z]{2,3}-[a-z]{2,3}$/i.test(id);
  const src = (course?.sourceLang?.code || 'EN').toUpperCase();
  const tgt = (course?.targetLang?.code || 'LN').toUpperCase();
  if (!isMatrixPair && id) {
    if (id === 'kerala-tourist-and-history') return 'KL-HIST';
    if (id === 'spanish-cognate-quickstart') return 'ES-COG';
    const parts = id.replace(/[^a-z0-9]+/gi, '-').split('-').filter(Boolean);
    if (parts.length >= 2) {
      return `${tgt}-${parts[0].slice(0, 4).toUpperCase()}`;
    }
    return `${tgt}-${id.slice(0, 4).toUpperCase()}`;
  }
  return `${src}→${tgt}`;
}

async function ensureCourseLoaded(courseId, forceRebuild = false) {
  const appLang = resolveAppLanguageCode();
  const existingIdx = state.courses.findIndex((c) => c.id === courseId);
  const existing = existingIdx >= 0 ? state.courses[existingIdx] : null;
  if (existing && !forceRebuild && (!existing._matrix || existing.appLangCode === appLang)) {
    return existing;
  }
  const pair = parseMatrixCourseId(courseId);
  if (pair) {
    const built = await buildMatrixCourse(pair.sourceCode, pair.targetCode, appLang);
    const idx = state.courses.findIndex((c) => c.id === built.id);
    if (idx >= 0) state.courses[idx] = built;
    else state.courses.push(built);
    if (hasLegacyCompletedLessons(state.progress?.completedLessons)) {
      const migMap = await loadV3ToV4MigrationMap();
      if (migMap) {
        const migRes = migrateCourseProgressV3ToV4(state.progress, built, migMap);
        if (migRes.changed) saveState();
      }
    }
    return built;
  }
  if (existing) return existing;
  // Auto-download standalone community courses listed in live registry without app updates
  const remoteEntry = (state.catalogEntries || []).find((e) => e.id === courseId);
  if (remoteEntry) {
    const downloaded = await fetchCourseFromGitHub(
      remoteEntry,
      state.syncSettings.githubRepo,
      state.syncSettings.githubBranch
    );
    if (downloaded && downloaded.id) {
      const idx = state.courses.findIndex((c) => c.id === downloaded.id);
      if (idx >= 0) state.courses[idx] = downloaded;
      else state.courses.push(downloaded);
      saveLocalState();
      return downloaded;
    }
  }
  return null;
}

const LIVE_CATALOG_TTL_MS = 5 * 60 * 1000;

async function autoRefreshLiveCatalog({ force = false, silent = true } = {}) {
  if (state.liveCatalogSyncing) return;
  if (!force && state.liveCatalogLastSyncedAt && Date.now() - state.liveCatalogLastSyncedAt < LIVE_CATALOG_TTL_MS) {
    return;
  }
  state.liveCatalogSyncing = true;
  if (!silent) render();

  const repo = state.syncSettings.githubRepo || APP_CONFIG.githubRepo;
  const branch = state.syncSettings.githubBranch || APP_CONFIG.githubBranch;
  let foundNew = 0;

  try {
    const [matrixRes, catRes] = await Promise.allSettled([
      syncMatrixFromGitHub(repo, branch),
      fetchGitHubCatalog(repo, branch)
    ]);

    if (matrixRes.status === 'fulfilled' && matrixRes.value) {
      syncLanguageAppIcons(getMatrixLanguages());
      foundNew += (matrixRes.value.newLanguages || []).length;
    }

    if (catRes.status === 'fulfilled' && catRes.value) {
      const prevIds = new Set((state.catalogEntries || []).map((e) => e.id));
      const nextEntries = catRes.value.entries || [];
      nextEntries.forEach((e) => {
        if (!prevIds.has(e.id)) foundNew += 1;
      });
      state.catalogEntries = nextEntries;
      try {
        localStorage.setItem(
          STORAGE_KEYS.LIVE_CATALOG,
          JSON.stringify({
            syncedAt: Date.now(),
            entries: nextEntries
          })
        );
      } catch {
        // Ignore storage errors
      }
    }

    state.liveCatalogLastSyncedAt = Date.now();
    if (foundNew > 0) {
      state.liveCatalogNewCount = foundNew;
      notifyNewCoursesAvailable(foundNew).catch(() => {});
    }
    if (!silent) {
      const langCount = getMatrixLanguages().length;
      const standaloneCount = (state.catalogEntries || []).length;
      state.catalogStatus = `Live catalog synced: ${langCount} languages (${langCount * Math.max(langCount - 1, 0)} pairs)${standaloneCount ? ` + ${standaloneCount} community courses` : ''}.`;
      showAudioToast(foundNew > 0 ? `Synced! ${foundNew} new course(s) available.` : 'Course catalog is up to date.');
    }
  } catch (err) {
    if (!silent) {
      state.catalogStatus = `Live catalog sync failed: ${err.message}`;
      showAudioToast('Could not reach GitHub — using offline course catalog.');
    }
  } finally {
    state.liveCatalogSyncing = false;
    if (
      !silent ||
      foundNew > 0 ||
      state.showAddCourseModal ||
      state.view === 'settings' ||
      state.view === 'studio' ||
      !state.enrolledCourseIds.length
    ) {
      render();
    }
  }
}

function getAvailableMatrixTargets(sourceCode, excludeEnrolled = false) {
  const langs = getMatrixLanguages();
  return langs.filter((l) => {
    // #19: Allow same-language mastery courses (e.g. English → English Mastery)
    if (excludeEnrolled && state.enrolledCourseIds.includes(`${sourceCode}-${l.code}`)) return false;
    return true;
  });
}

function getUnitSolidColor(unitColor) {
  // Follow the active edition's theme accent (Royal Indigo in Base, Royal Gold in Premium)
  const c = (unitColor || '').toLowerCase();
  if (
    !c ||
    c === '#eab308' ||
    c === '#f5b800' ||
    c === '#f59e0b' ||
    c === '#10b981' ||
    c === '#059669' ||
    c === '#7c3aed' ||
    c === '#6d28d9'
  ) {
    return 'var(--accent)';
  }
  return unitColor;
}

function getEnrolledCourses() {
  return state.enrolledCourseIds
    .map((id) => state.courses.find((c) => c.id === id))
    .filter(Boolean);
}

function getAvailableCoursesToAdd() {
  return state.courses.filter((c) => !state.enrolledCourseIds.includes(c.id));
}

function getActiveCourse() {
  const enrolled = getEnrolledCourses();
  if (!enrolled.length) return null;
  return enrolled.find((c) => c.id === state.activeCourseId) || enrolled[0];
}

async function enrollCourse(courseId, openPath = false) {
  state.loadingCourse = true;
  render();
  let target = null;
  try {
    target = await ensureCourseLoaded(courseId);
  } catch (err) {
    state.profileMessage = `Could not load course ${courseId}: ${err.message}`;
    state.loadingCourse = false;
    render();
    return;
  }
  state.loadingCourse = false;
  if (!target) {
    render();
    return;
  }
  if (!state.enrolledCourseIds.includes(courseId)) {
    state.enrolledCourseIds = [...state.enrolledCourseIds, courseId];
  }
  if (openPath || !state.activeCourseId || !state.enrolledCourseIds.includes(state.activeCourseId)) {
    state.activeCourseId = courseId;
    state.selectedSectionId = 'all';
    state.flashcardFilter = 'ALL';
    state.activeScriptTab = null;
  }
  state.showAddCoursePicker = false;
  saveLocalState();
  autoBackupToGoogleDrive(false);
  if (openPath) state.view = 'syllabus';
  if (!localStorage.getItem(STORAGE_KEYS.APP_GUIDE_SEEN)) {
    state.showAppGuide = true;
    state.appGuideStep = 0;
  }
  render();
}

function unenrollCourse(courseId) {
  state.enrolledCourseIds = state.enrolledCourseIds.filter((id) => id !== courseId);
  if (state.activeCourseId === courseId) {
    const remaining = getEnrolledCourses();
    state.activeCourseId = remaining[0]?.id || '';
    state.selectedSectionId = 'all';
  }
  saveLocalState();
  autoBackupToGoogleDrive(false);
  render();
}

function getStandardLabel(course) {
  return course.standardName || (course.targetLang?.code === 'ja' ? 'JLPT' : 'Level');
}

function getSections(course) {
  if (Array.isArray(course.sections) && course.sections.length) return course.sections;
  return [
    {
      id: 'sec-default',
      jlptLevel: 'Core',
      tier: 'Course',
      title: course.title,
      description: course.description || '',
      color: '#10b981',
      units: course.units || []
    }
  ];
}

function getAllUnits(course) {
  return getSections(course).flatMap((sec) =>
    sec.units.map((u) => ({ ...u, _section: sec }))
  );
}

function getOrderedLessons(course) {
  const list = [];
  getAllUnits(course).forEach((unit) => {
    unit.lessons.forEach((lesson) => {
      list.push({ unit, lesson, key: `${course.id}:${lesson.id}` });
    });
  });
  return list;
}

function getAllItems(course) {
  return getAllUnits(course).flatMap((u) =>
    u.lessons.flatMap((l) => l.items.map((it) => ({ ...it, _level: u._section.jlptLevel || u.cefrLevel || 'Core' })))
  );
}

const systemLightQuery =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: light)')
    : null;

function getEffectiveTheme() {
  if (state.theme === 'system') {
    return systemLightQuery && systemLightQuery.matches ? 'light' : 'dark';
  }
  return state.theme === 'light' ? 'light' : 'dark';
}

function applyTheme() {
  const effective = getEffectiveTheme();
  const isLight = effective === 'light';
  document.documentElement.classList.toggle('theme-light', isLight);
  document.body.classList.toggle('theme-light', isLight);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isLight ? '#f5f3ff' : '#121024');
  syncAndroidWidget();
}

function setTheme(mode) {
  if (!['dark', 'light', 'system'].includes(mode)) return;
  state.theme = mode;
  localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
  applyTheme();
  autoBackupToGoogleDrive(false);
  render();
}

function toggleTheme() {
  const order = ['dark', 'light', 'system'];
  const next = order[(order.indexOf(state.theme) + 1) % order.length];
  setTheme(next);
}

if (systemLightQuery && typeof systemLightQuery.addEventListener === 'function') {
  systemLightQuery.addEventListener('change', () => {
    if (state.theme === 'system') applyTheme();
  });
}

function getAppIconSrc(idOrGlyph = state.profile?.appIcon || DEFAULT_APP_ICON_ID) {
  return getAppIconDataUrl(idOrGlyph);
}

function applyAppIcon({ syncNative = false } = {}) {
  const preset = applyDocumentAppIcon(state.profile?.appIcon || DEFAULT_APP_ICON_ID, { syncNative });
  state.profile.appIcon = preset.id;
  return preset;
}

function getThemeIcon(mode = state.theme) {
  if (mode === 'light') return uiIcon('sun', 20);
  if (mode === 'system') return uiIcon('monitor', 20);
  return uiIcon('moon', 20);
}

function getDisplayName() {
  const custom = (state.profile?.displayName || '').trim();
  if (custom) return custom;
  const gUser = getGoogleSession()?.user;
  if (gUser?.name) return gUser.name;
  if (gUser?.email) return gUser.email.split('@')[0];
  return 'Polygot Learner';
}

function renderAvatarMarkup(sizeClass = 'sm') {
  const customPic = state.profile?.avatarDataUrl;
  const customEmoji = state.profile?.avatarEmoji;
  const googlePic = getGoogleSession()?.user?.picture;
  const name = getDisplayName();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'PG';

  if (customPic) {
    return `<div class="avatar-circle ${sizeClass}"><img src="${escapeHtml(customPic)}" alt="${escapeHtml(name)}" /></div>`;
  }
  if (customEmoji) {
    const emojiPreset = findPresetByGlyph(customEmoji);
    if (emojiPreset?.customImage) {
      return `<div class="avatar-circle ${sizeClass}"><img src="${escapeHtml(emojiPreset.customImage)}" alt="${escapeHtml(emojiPreset.label)}" /></div>`;
    }
    return `<div class="avatar-circle ${sizeClass}">${escapeHtml(customEmoji)}</div>`;
  }
  if (googlePic) {
    return `<div class="avatar-circle ${sizeClass}"><img src="${escapeHtml(googlePic)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" /></div>`;
  }
  return `<div class="avatar-circle ${sizeClass}">${escapeHtml(initials)}</div>`;
}

function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function getPlatformLabel() {
  if (window.AndroidBackup || window.AndroidGoogleAuth) return 'Android App';
  const ua = navigator.userAgent || '';
  const isTauri =
    Boolean(window.__TAURI__) ||
    window.location.protocol === 'tauri:' ||
    window.location.hostname === 'tauri.localhost';
  const isLocal = isTauri || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (isLocal && /Windows/i.test(ua)) return 'Windows Desktop';
  if (isLocal && /Linux/i.test(ua) && !/Android/i.test(ua)) return 'Linux Desktop';
  if (isTauri && /Mac/i.test(ua)) return 'macOS Desktop';
  return 'Web PWA';
}

function loadLocalState() {
  try {
    const savedProgress = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROGRESS) || 'null');
    if (savedProgress) {
      state.progress = {
        ...state.progress,
        ...savedProgress,
        charMastery: savedProgress.charMastery || {},
        earnedBadges: Array.isArray(savedProgress.earnedBadges) ? savedProgress.earnedBadges : [],
        xpHistory: savedProgress.xpHistory && typeof savedProgress.xpHistory === 'object' ? savedProgress.xpHistory : {},
        studySeconds: Math.max(0, Number(savedProgress.studySeconds) || 0),
        joinedDiscord: Boolean(savedProgress.joinedDiscord),
        reportedFeedback: Boolean(savedProgress.reportedFeedback),
        widgetAdded: Boolean(savedProgress.widgetAdded),
        bestStreak: Math.max(Number(savedProgress.bestStreak) || 1, Number(savedProgress.streak) || 1)
      };
    }
    const savedSrs = JSON.parse(localStorage.getItem(STORAGE_KEYS.SRS) || 'null');
    if (savedSrs) state.srs = savedSrs;
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') state.theme = savedTheme;
    const savedProfile = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROFILE) || 'null');
    if (savedProfile && typeof savedProfile === 'object') {
      state.profile = { ...state.profile, ...savedProfile };
    }
    if (
      typeof window !== 'undefined' &&
      window.AndroidAppIcon &&
      typeof window.AndroidAppIcon.getAppIcon === 'function'
    ) {
      const nativeIcon = String(window.AndroidAppIcon.getAppIcon() || '').trim();
      if (nativeIcon) {
        const nativePreset = getAppIconPreset(nativeIcon);
        if (state.profile.appIcon !== nativePreset.id) {
          state.profile.appIcon = nativePreset.id;
          localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(state.profile));
        }
      }
    }
    const savedPrefs = JSON.parse(localStorage.getItem(STORAGE_KEYS.PREFS) || 'null');
    if (savedPrefs && typeof savedPrefs === 'object') {
      if (typeof savedPrefs.appLanguage === 'string' && savedPrefs.appLanguage.trim()) {
        state.appLanguage = savedPrefs.appLanguage.trim();
      }
      if (typeof savedPrefs.showRomaji === 'boolean') state.showRomaji = savedPrefs.showRomaji;
      if (typeof savedPrefs.audioRate === 'number') state.audioRate = savedPrefs.audioRate;
      if (typeof savedPrefs.soundEffects === 'boolean') state.soundEffects = savedPrefs.soundEffects;
      if (typeof savedPrefs.soundVolume === 'number' && Number.isFinite(savedPrefs.soundVolume)) {
        state.soundVolume = Math.max(0.15, Math.min(1, savedPrefs.soundVolume));
      }
      if (typeof savedPrefs.haptics === 'boolean') state.haptics = savedPrefs.haptics;
      if (typeof savedPrefs.autoSync === 'boolean') state.autoSync = savedPrefs.autoSync;
    }
    const savedSettings = JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS) || 'null');
    if (savedSettings) {
      state.syncSettings = {
        githubRepo: savedSettings.githubRepo || APP_CONFIG.githubRepo,
        githubBranch: savedSettings.githubBranch || APP_CONFIG.githubBranch,
        googleClientId: APP_CONFIG.googleClientId || savedSettings.googleClientId || ''
      };
    }
    if (isGuestModeAllowed()) {
      state.guestMode = localStorage.getItem(STORAGE_KEYS.GUEST) === 'true';
    } else {
      state.guestMode = false;
      localStorage.removeItem(STORAGE_KEYS.GUEST);
    }
    const savedSyncMeta = JSON.parse(localStorage.getItem(STORAGE_KEYS.SYNC_META) || 'null');
    if (savedSyncMeta) state.syncMeta = savedSyncMeta;

    const rawEnrolled = localStorage.getItem(STORAGE_KEYS.ENROLLED);
    if (rawEnrolled !== null) {
      const parsed = JSON.parse(rawEnrolled);
      if (Array.isArray(parsed)) {
        state.enrolledCourseIds = [...new Set(parsed.map((id) => String(id || '').trim()).filter(Boolean))];
      }
    }
    if (state.enrolledCourseIds.length === 0) {
      // Recover enrolled courses from completed lessons, activeCourseId, or SRS records if list was missing or wiped to []
      const inferred = new Set();
      Object.keys(state.progress.completedLessons || {}).forEach((k) => {
        const cid = String(k.split(':')[0] || '').trim();
        if (cid) inferred.add(cid);
      });
      if (state.activeCourseId && String(state.activeCourseId).trim()) {
        inferred.add(String(state.activeCourseId).trim());
      }
      if (inferred.size > 0) state.enrolledCourseIds = [...inferred];
    }
    const savedActiveCourse = String(localStorage.getItem(STORAGE_KEYS.ACTIVE_COURSE) || '').trim();
    if (savedActiveCourse) {
      state.activeCourseId = savedActiveCourse;
    }
    if (state.enrolledCourseIds.length && (!state.activeCourseId || !state.enrolledCourseIds.includes(state.activeCourseId))) {
      state.activeCourseId = state.enrolledCourseIds[0];
    }
  } catch {
    // Ignore storage errors
  }
  applyTheme();
  applyAppIcon({ syncNative: false });
  configureSoundEffects({
    enabled: state.soundEffects,
    volume: state.soundVolume,
    haptics: state.haptics
  });
}

function saveLocalState() {
  localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(state.progress));
  localStorage.setItem(STORAGE_KEYS.SRS, JSON.stringify(state.srs));
  localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(state.profile));
  localStorage.setItem(STORAGE_KEYS.ENROLLED, JSON.stringify(state.enrolledCourseIds));
  if (state.activeCourseId) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_COURSE, state.activeCourseId);
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_COURSE);
  }
  localStorage.setItem(
    STORAGE_KEYS.PREFS,
    JSON.stringify({
      appLanguage: state.appLanguage,
      showRomaji: state.showRomaji,
      audioRate: state.audioRate,
      soundEffects: state.soundEffects,
      soundVolume: state.soundVolume,
      haptics: state.haptics,
      autoSync: state.autoSync
    })
  );
  const custom = state.courses.filter((c) => c._custom);
  localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(custom));
  const ghSynced = state.courses.filter((c) => c._source === 'github');
  localStorage.setItem(STORAGE_KEYS.GITHUB_COURSES, JSON.stringify(ghSynced));
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.syncSettings));
  syncDeviceNotifications();
  syncAndroidWidget();
  scheduleAchievementUnlockCheck();
}

function getLocalDateIso(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildWidgetWordsList(course, maxCount = 60) {
  const seen = new Set();
  const out = [];
  const pushWord = (word, detail, courseLabel = '') => {
    const w = String(word || '').trim();
    if (!w || w.length > 28 || seen.has(w)) return;
    seen.add(w);
    out.push({
      word: w,
      detail: String(detail || '').trim().slice(0, 80),
      course: String(courseLabel || '').trim().slice(0, 28)
    });
  };
  // Collect from ALL opted/loaded courses (active course first), falling back to passed course
  const pool = [];
  if (course) pool.push(course);
  try {
    const enrolled = Array.isArray(state.profile?.enrolledCourses) ? state.profile.enrolledCourses : [];
    for (const cid of enrolled) {
      const c = typeof getCourseById === 'function' ? getCourseById(cid) : (state.courses || []).find((x) => x.id === cid);
      if (c && !pool.some((p) => p.id === c.id)) pool.push(c);
    }
  } catch {}
  if (!pool.length) return out;
  for (const c of pool) {
    const label = c?.targetLang?.name || getCourseFlag(c) || 'Polygot';
    for (const unit of (c.units || [])) {
      for (const lesson of (unit.lessons || [])) {
        for (const it of (lesson.items || [])) {
          const w = it.term || it.word || it.glyph || it.target || it.text || '';
          const rom = it.romaji || it.translit || it.pronunciation || '';
          const mean = it.meaning || it.translation || it.english || '';
          pushWord(w, [rom, mean].filter(Boolean).join(' · '), label);
          if (out.length >= maxCount) return out;
        }
      }
    }
    // Also include script characters from the target language so learners see glyphs too
    try {
      const tgt = c?.targetLang?.code;
      const scriptRows = tgt && typeof getScriptGlyphsForLang === 'function' ? getScriptGlyphsForLang(tgt, 'all') : [];
      for (const row of (scriptRows || []).slice(0, 24)) {
        const g = row.glyph || row.char || '';
        const d = [row.romaji || row.translit || '', row.name || row.sound || ''].filter(Boolean).join(' · ');
        pushWord(g, d, label);
        if (out.length >= maxCount) return out;
      }
    } catch {}
  }
  return out;
}

function getWidgetStatsSnapshot() {
  const course = getActiveCourse();
  const todayIso = getLocalDateIso();
  const todayXp = Math.max(0, Number((state.progress.xpHistory || {})[todayIso]) || 0);
  const dailyGoalXp = Math.max(10, Number(state.profile.dailyGoalXp) || 50);
  const ordered = course ? getOrderedLessons(course) : [];
  const lessonsDone = ordered.filter((e) => state.progress.completedLessons[e.key]).length;
  return {
    courseCode: course ? getCourseFlag(course) : 'Polygot',
    targetLangName: course?.targetLang?.name || 'Polygot',
    courseName: course ? `${course.sourceLang?.name || ''} → ${course.targetLang?.name || ''}` : 'Choose a course',
    statsDate: todayIso,
    streak: Math.max(0, Number(state.progress.streak) || 0),
    todayXp,
    dailyGoalXp,
    totalXp: Math.max(0, Number(state.progress.xp) || 0),
    dueCards: course ? getDueCount(course) : getTotalDueFlashcardsCount(),
    lessonsDone,
    totalLessons: ordered.length,
    theme: state.theme || 'system',
    widgetWords: buildWidgetWordsList(course, 60)
  };
}

function isHomeWidgetAdded() {
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.isWidgetAdded === 'function') {
      const pinned = Boolean(window.AndroidWidget.isWidgetAdded());
      state.widgetPinned = pinned;
      return pinned;
    }
  } catch {}
  return Boolean(state.widgetPinned);
}

if (typeof window !== 'undefined') {
  window.__onWidgetStateChanged = (added) => {
    const next = Boolean(added);
    const changed = state.widgetPinned !== next;
    state.widgetPinned = next;
    if (next && !state.progress.widgetAdded) {
      state.progress.widgetAdded = true;
      saveLocalState();
      autoBackupToGoogleDrive(false);
    }
    if (changed && (state.view === 'settings' || state.showAppGuide || state.view === 'profile')) {
      render();
    }
  };
}

function syncAndroidWidget() {
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.syncWidgetStats === 'function') {
      window.AndroidWidget.syncWidgetStats(JSON.stringify(getWidgetStatsSnapshot()));
    }
  } catch {}
}

function requestAddHomeWidget() {
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.requestPinWidget === 'function') {
      syncAndroidWidget();
      const result = String(window.AndroidWidget.requestPinWidget() || '');
      if (result === 'requested') {
        showToast('Confirm "Add" in the Android Home Screen popup!', 'success', 4500);
        return;
      }
      if (result === 'unsupported') {
        showToast('Long-press your Home Screen → Widgets → Polygot to add it!', 'info', 5500);
        return;
      }
    }
  } catch {}
  showToast('On Android: long-press your Home Screen → Widgets → Polygot.', 'info', 5500);
}

function getTotalDueFlashcardsCount() {
  const srs = state.srs || {};
  let count = 0;
  for (const key of Object.keys(srs)) {
    if (isDue(srs[key])) count += 1;
  }
  return count;
}

function syncDeviceNotifications() {
  const course = getActiveCourse();
  const activeCourseName = course?.targetLang?.name || course?.title || 'your language course';
  const pendingReports = loadSubmittedReports()
    .filter((r) => r && r.number && !r.notified && r.status !== 'closed')
    .map((r) => ({ number: Number(r.number), title: String(r.title || '').slice(0, 120) }));
  state.notifications = syncNotificationsSchedule(state.notifications, {
    activeCourseName,
    streak: state.progress?.streak || 0,
    lastActiveDay: state.progress?.lastActiveDay || '',
    dueCardsCount: getTotalDueFlashcardsCount(),
    appVersion: APP_CONFIG.appVersion,
    githubRepo: state.syncSettings?.githubRepo || APP_CONFIG.githubRepo,
    pendingReports
  });
}

function recordStudyActivity() {
  const today = getLocalIsoDate();
  if (state.progress.lastActiveDay !== today) {
    if (state.progress.lastActiveDay) {
      const prev = new Date(state.progress.lastActiveDay + 'T00:00:00');
      const curr = new Date(today + 'T00:00:00');
      const diffDays = Math.round((curr - prev) / 86400000);
      state.progress.streak = diffDays === 1 ? state.progress.streak + 1 : 1;
    } else {
      state.progress.streak = 1;
    }
    state.progress.lastActiveDay = today;
  }
  state.progress.bestStreak = Math.max(Number(state.progress.bestStreak) || 1, Number(state.progress.streak) || 1);
}

function awardXp(amount) {
  const amt = Math.max(0, Number(amount) || 0);
  if (!amt) return;
  state.progress.xp = (Number(state.progress.xp) || 0) + amt;
  if (!state.progress.xpHistory || typeof state.progress.xpHistory !== 'object') {
    state.progress.xpHistory = {};
  }
  const today = getLocalIsoDate();
  state.progress.xpHistory[today] = (Number(state.progress.xpHistory[today]) || 0) + amt;
}

let studyTimerStarted = false;
let lastInteractionAt = Date.now();
function initStudyTimer() {
  if (studyTimerStarted || typeof window === 'undefined') return;
  studyTimerStarted = true;
  const bump = () => {
    lastInteractionAt = Date.now();
  };
  window.addEventListener('pointerdown', bump, { passive: true });
  window.addEventListener('keydown', bump, { passive: true });
  window.addEventListener('touchstart', bump, { passive: true });
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastInteractionAt > 120000) return; // pause when idle > 2 min
    if (!state.guestMode && !getGoogleSession()) return;
    state.progress.studySeconds = (Number(state.progress.studySeconds) || 0) + 15;
    saveLocalState();
  }, 15000);
}

let currentAudioEl = null;
let cachedVoices = [];
let toastTimer = null;

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const refreshVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices() || [];
  };
  refreshVoices();
  window.speechSynthesis.onvoiceschanged = refreshVoices;
}

function showAudioToast(msg, tone = 'info', durationMs = 0) {
  const cleanMsg = String(msg || '').trim();
  if (!cleanMsg) return;
  const resolvedTone = tone === 'error' || tone === 'success' ? tone : 'info';
  const ttl = durationMs > 0 ? durationMs : resolvedTone === 'error' ? 5500 : resolvedTone === 'success' ? 3500 : 2600;
  state.audioToast = cleanMsg;
  state.toastTone = resolvedTone;
  clearTimeout(toastTimer);
  const existing = document.getElementById('audio-toast');
  if (existing) {
    const txt = existing.querySelector('.toast-text');
    if (txt) txt.textContent = cleanMsg;
    else existing.textContent = cleanMsg;
    existing.classList.remove('app-toast--info', 'app-toast--error', 'app-toast--success');
    existing.classList.add(`app-toast--${resolvedTone}`);
    existing.style.display = 'inline-flex';
  } else {
    render();
  }
  toastTimer = setTimeout(() => {
    state.audioToast = '';
    state.toastTone = 'info';
    const el = document.getElementById('audio-toast');
    if (el) el.style.display = 'none';
  }, ttl);
}
const showToast = showAudioToast;

function renderToastMarkup() {
  const tone = state.toastTone || 'info';
  return `
    <div id="audio-toast" class="app-toast app-toast--${escapeHtml(tone)}" role="${tone === 'error' ? 'alert' : 'status'}" aria-live="${tone === 'error' ? 'assertive' : 'polite'}" style="display:${state.audioToast ? 'inline-flex' : 'none'};" title="Tap to dismiss">
      <span class="toast-text">${escapeHtml(state.audioToast)}</span>
      <span class="toast-dismiss" aria-hidden="true">${uiIcon('x', 14)}</span>
    </div>
  `;
}

function bindToastDismiss() {
  const audioToastEl = document.getElementById('audio-toast');
  if (audioToastEl) {
    audioToastEl.addEventListener('click', () => {
      state.audioToast = '';
      state.toastTone = 'info';
      clearTimeout(toastTimer);
      audioToastEl.style.display = 'none';
    });
  }
}

function cleanSpeechText(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(/\u0D4D\u200C/g, '\u0D4D')
    .replace(/[〜~]/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const CHAR_AUDIO_STORAGE_KEY = 'polygot_studio_char_audio_v1';
function getCustomCharAudio(text) {
  const key = String(text || '').trim().normalize('NFC');
  if (!key) return '';
  try {
    const gMap = globalThis.__polygotCharAudio;
    if (gMap && typeof gMap[key] === 'string' && gMap[key].startsWith('data:audio/')) return gMap[key];
  } catch {}
  try {
    const stored = JSON.parse(localStorage.getItem(CHAR_AUDIO_STORAGE_KEY) || '{}');
    if (stored && typeof stored[key] === 'string' && stored[key].startsWith('data:audio/')) return stored[key];
  } catch {}
  return '';
}

const INDIC_CARRIER_MAP = { ml: 'അ', ta: 'அ', kn: 'ಅ', te: 'అ', hi: 'अ' };
const INDIC_VIRAMA_RE_MAP = {
  ml: /[\u0D15-\u0D3A]\u0D4D[\u0D15-\u0D3A]/,
  ta: /[\u0B95-\u0BB9]\u0BCD[\u0B95-\u0BB9]?/,
  kn: /[\u0C95-\u0CB9]\u0CCD[\u0C95-\u0CB9]/,
  te: /[\u0C15-\u0C39]\u0C4D[\u0C15-\u0C39]/,
  hi: /[\u0915-\u0939]\u094D[\u0915-\u0939]/
};
function isBareIndicConjunct(text, langCode) {
  const s = String(text || '').trim().normalize('NFC');
  if (!s || /\s/.test(s) || s.length > 14) return false;
  const re = INDIC_VIRAMA_RE_MAP[langCode];
  return Boolean(re && re.test(s));
}

const trimmedConjunctCache = new Map();
let _sharedTtsAudioCtx = null;
function getTtsAudioCtx() {
  if (!_sharedTtsAudioCtx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) _sharedTtsAudioCtx = new AC();
  }
  if (_sharedTtsAudioCtx && _sharedTtsAudioCtx.state === 'suspended') {
    _sharedTtsAudioCtx.resume().catch(() => {});
  }
  return _sharedTtsAudioCtx;
}

async function playTrimmedIndicConjunct(conjunct, langCode, reqId) {
  const apiBase = String(APP_CONFIG.apiBaseUrl || '').replace(/\/+$/, '');
  const carrierChar = INDIC_CARRIER_MAP[langCode];
  if (!apiBase || !carrierChar) return false;
  const ctx = getTtsAudioCtx();
  if (!ctx) return false;
  const key = `${langCode}::${conjunct}`;
  try {
    let buffer = trimmedConjunctCache.get(key) || null;
    if (!buffer) {
      const carrier = carrierChar + conjunct;
      const url = `${apiBase}/api/tts?tl=${encodeURIComponent(langCode)}&q=${encodeURIComponent(carrier)}`;
      const resp = await fetch(url);
      if (!resp.ok) return false;
      const arr = await resp.arrayBuffer();
      if (reqId !== ttsRequestSeq) return true;
      buffer = await ctx.decodeAudioData(arr.slice(0));
      if (trimmedConjunctCache.size >= 80) {
        const old = trimmedConjunctCache.keys().next().value;
        trimmedConjunctCache.delete(old);
      }
      trimmedConjunctCache.set(key, buffer);
    }
    if (reqId !== ttsRequestSeq) return true;
    // Locate active speech start, carrier vowel peak, then energy valley strictly AFTER the carrier peak
    const ch = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const win = Math.max(128, Math.floor(sr * 0.010));
    const nFrames = Math.floor(ch.length / win);
    const rms = new Float32Array(nFrames);
    let maxRms = 0;
    for (let f = 0; f < nFrames; f++) {
      let sum = 0;
      const base = f * win;
      for (let j = 0; j < win; j++) sum += ch[base + j] * ch[base + j];
      const v = Math.sqrt(sum / win);
      rms[f] = v;
      if (v > maxRms) maxRms = v;
    }
    const thr = maxRms * 0.07;
    let firstF = 0;
    while (firstF < nFrames && rms[firstF] <= thr) firstF++;
    let lastF = nFrames - 1;
    while (lastF > firstF && rms[lastF] <= thr) lastF--;
    const act = Math.max(10, lastF - firstF);
    // Carrier vowel peak sits in first ~32% of active speech
    let carrierPeakF = firstF + Math.floor(act * 0.14);
    let carrierPeakV = -1;
    const pHi = Math.min(lastF, firstF + Math.floor(act * 0.34));
    for (let f = firstF; f <= pHi; f++) {
      if (rms[f] > carrierPeakV) { carrierPeakV = rms[f]; carrierPeakF = f; }
    }
    // Find deepest energy valley strictly AFTER carrier peak (up to 62% of active speech)
    const vLo = Math.min(lastF - 2, carrierPeakF + 2);
    const vHi = Math.min(lastF - 2, firstF + Math.floor(act * 0.62));
    let bestF = Math.min(vHi, firstF + Math.floor(act * 0.36));
    let minE = Infinity;
    for (let f = vLo; f <= vHi; f++) {
      if (rms[f] < minE) { minE = rms[f]; bestF = f; }
    }
    const offsetSec = Math.max(0.05, Math.min(buffer.duration * 0.58, (bestF * win) / sr));
    const playDur = Math.max(0.16, buffer.duration - offsetSec);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(1.0, now + 0.016);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.playbackRate.value = Math.max(0.7, Math.min(1.2, Number(state.audioRate) || 0.9));
    src.start(now, offsetSec, playDur);
    return true;
  } catch {
    return false;
  }
}

const onlineTtsBlobCache = new Map();
let ttsRequestSeq = 0;

async function playOnlineTtsFallback(text, langCode) {
  const reqId = ++ttsRequestSeq;
  if (currentAudioEl) {
    currentAudioEl.pause();
    currentAudioEl = null;
  }

  const playSrc = async (srcUrl) => {
    if (reqId !== ttsRequestSeq) return true;
    const audio = new Audio();
    audio.referrerPolicy = 'no-referrer';
    audio.playbackRate = state.audioRate || 0.9;
    audio.src = srcUrl;
    currentAudioEl = audio;
    try {
      await audio.play();
      return true;
    } catch (err) {
      // Browser blocked autoplay before user gesture — don't show a false missing-voice error
      if (err && err.name === 'NotAllowedError') return true;
      return false;
    }
  };

  const cacheKey = `${langCode}:${text}`;
  if (onlineTtsBlobCache.has(cacheKey)) {
    const ok = await playSrc(onlineTtsBlobCache.get(cacheKey));
    if (ok) return;
  }

  // 1. Primary: CORS-safe, edge-cached Polygot Worker TTS proxy (works reliably across all Web browsers)
  const apiBase = String(APP_CONFIG.apiBaseUrl || '').replace(/\/+$/, '');
  if (apiBase && navigator.onLine !== false) {
    const proxyUrl = `${apiBase}/api/tts?tl=${encodeURIComponent(langCode)}&q=${encodeURIComponent(text)}`;
    try {
      const resp = await fetch(proxyUrl, { mode: 'cors' });
      if (reqId !== ttsRequestSeq) return;
      if (resp.ok) {
        const blob = await resp.blob();
        if (reqId !== ttsRequestSeq) return;
        if (blob && blob.size > 100) {
          const objUrl = URL.createObjectURL(blob);
          if (onlineTtsBlobCache.size >= 80) {
            const oldestKey = onlineTtsBlobCache.keys().next().value;
            const oldestUrl = onlineTtsBlobCache.get(oldestKey);
            onlineTtsBlobCache.delete(oldestKey);
            try { URL.revokeObjectURL(oldestUrl); } catch {}
          }
          onlineTtsBlobCache.set(cacheKey, objUrl);
          const ok = await playSrc(objUrl);
          if (ok) return;
        }
      }
    } catch {
      // Fall through to secondary fallback
    }
  }

  // 2. Secondary fallback: direct translate_tts (works in some WebViews if proxy is unreachable)
  if (navigator.onLine !== false) {
    const directUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(langCode)}&q=${encodeURIComponent(text)}`;
    const ok = await playSrc(directUrl);
    if (ok) return;
  }

  if (reqId !== ttsRequestSeq) return;
  if (navigator.onLine === false) {
    const msg = isWebAutoUpdatedPlatform()
      ? `You're offline and your browser has no built-in "${langCode.toUpperCase()}" voice. Connect online to hear pronunciation.`
      : `No offline "${langCode.toUpperCase()}" voice installed. Connect online or install a ${langCode.toUpperCase()} TTS voice in system settings.`;
    showAudioToast(msg);
  } else {
    showAudioToast(`Pronunciation audio couldn't load right now. Please try again in a moment.`);
  }
}

const CHAR_AUDIO_PACK_VERSION = 'v2';
const _charAudioIndexCache = new Map();
const _charAudioBlobCache = new Map();
function isRemotePagesHost() {
  try {
    const h = String(window.location?.hostname || '').toLowerCase();
    return h.endsWith('.pages.dev') || h.endsWith('.workers.dev');
  } catch {
    return false;
  }
}
async function tryPlayPackAudioClip(text, langCode) {
  const key = String(text || '').trim().normalize('NFC');
  if (!key || /\s/.test(key) || key.length > 16) return false;
  try {
    const ghBase = `https://raw.githubusercontent.com/${APP_CONFIG.githubRepo}/${APP_CONFIG.githubBranch || 'main'}/courses/audio/${langCode}`;
    const preferGh = isRemotePagesHost();
    let idxMap = _charAudioIndexCache.get(langCode);
    if (idxMap === undefined) {
      idxMap = null;
      const urls = preferGh
        ? [`${ghBase}/index.json?v=${CHAR_AUDIO_PACK_VERSION}`]
        : [`./courses/audio/${langCode}/index.json?v=${CHAR_AUDIO_PACK_VERSION}`, `${ghBase}/index.json?v=${CHAR_AUDIO_PACK_VERSION}`];
      for (const u of urls) {
        try {
          const r = await fetch(u);
          const ct = String(r.headers.get('content-type') || '').toLowerCase();
          if (r.ok && !ct.includes('text/html')) {
            const parsed = await r.json();
            if (parsed && typeof parsed === 'object') { idxMap = parsed; break; }
          }
        } catch {}
      }
      _charAudioIndexCache.set(langCode, idxMap);
    }
    const entry = idxMap && idxMap[key];
    if (!entry || !entry.file) return false;
    const cacheKey = `${langCode}::${entry.file}`;
    let srcUrl = _charAudioBlobCache.get(cacheKey);
    if (!srcUrl) {
      const mp3Urls = preferGh
        ? [`${ghBase}/${entry.file}?v=${CHAR_AUDIO_PACK_VERSION}`]
        : [`./courses/audio/${langCode}/${entry.file}`, `${ghBase}/${entry.file}?v=${CHAR_AUDIO_PACK_VERSION}`];
      for (const u of mp3Urls) {
        try {
          const r = await fetch(u);
          const ct = String(r.headers.get('content-type') || '').toLowerCase();
          if (r.ok && !ct.includes('text/html')) {
            const blob = await r.blob();
            if (blob && blob.size > 300) {
              srcUrl = URL.createObjectURL(blob);
              break;
            }
          }
        } catch {}
      }
      if (srcUrl) _charAudioBlobCache.set(cacheKey, srcUrl);
    }
    if (!srcUrl) return false;
    if (currentAudioEl) { currentAudioEl.pause(); currentAudioEl = null; }
    const el = new Audio(srcUrl);
    el.playbackRate = Math.max(0.7, Math.min(1.2, Number(state.audioRate) || 1));
    currentAudioEl = el;
    await el.play();
    return true;
  } catch {
    return false;
  }
}

function speakText(text, locale) {
  const clean = cleanSpeechText(text);
  if (!clean) return;
  const fullLocale = locale || 'ja-JP';
  const langCode = fullLocale.split('-')[0].toLowerCase();

  // 0. Custom Studio-recorded/uploaded pronunciation clip for this character (local or live cloud)
  const customClip = getCustomCharAudio(clean);
  if (customClip) {
    try {
      if (currentAudioEl) { currentAudioEl.pause(); currentAudioEl = null; }
      const el = new Audio(customClip);
      el.playbackRate = Math.max(0.7, Math.min(1.2, Number(state.audioRate) || 1));
      currentAudioEl = el;
      el.play().catch(() => {});
      return;
    } catch {}
  }

  // 0.5. Live cloud Studio audio clip synced from polygot-api (cached offline in IndexedDB)
  if (globalThis.__polygotStrokeState?.LIVE_AUDIO_INDEX?.[clean]) {
    tryPlayLiveCloudAudio(clean, APP_CONFIG.apiBaseUrl, state.audioRate).then((played) => {
      if (!played) speakTextFallbackAfterCloudAudio(clean, fullLocale, langCode);
    }).catch(() => speakTextFallbackAfterCloudAudio(clean, fullLocale, langCode));
    return;
  }

  speakTextFallbackAfterCloudAudio(clean, fullLocale, langCode);
}

function speakTextFallbackAfterCloudAudio(clean, fullLocale, langCode) {
  // 1. Native Android TextToSpeech bridge (returns false if language pack isn't installed locally)
  if (window.AndroidTTS && typeof window.AndroidTTS.speak === 'function') {
    try {
      const handled = window.AndroidTTS.speak(clean, fullLocale);
      if (handled !== false) return;
    } catch {
      // Fall through to online fallback
    }
  }

  // 2. Browser Web Speech API (only if a matching language voice is actually available!)
  if ('speechSynthesis' in window) {
    const voices = window.speechSynthesis.getVoices();
    if (voices && voices.length) cachedVoices = voices;
    const match =
      cachedVoices.find((v) => v.lang && v.lang.toLowerCase() === fullLocale.toLowerCase()) ||
      cachedVoices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langCode));

    if (match) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.voice = match;
      utter.lang = match.lang;
      utter.rate = state.audioRate || 0.9;
      window.speechSynthesis.speak(utter);
      return;
    }
  }

  // 3. Lightweight online TTS fallback (works on Linux Chromium & devices without local voice packs)
  playOnlineTtsFallback(clean, langCode);
}

function computeUnlockMap(course) {
  const ordered = getOrderedLessons(course);
  const completed = state.progress.completedLessons;
  const unlockedUnits = state.progress.unlockedUnits;

  const statusByKey = {};
  let firstCurrentKey = null;

  ordered.forEach((entry, idx) => {
    const isDone = Boolean(completed[entry.key]);
    const prevDone = idx === 0 || Boolean(completed[ordered[idx - 1].key]);
    const unitJumpUnlocked = Boolean(unlockedUnits[`${course.id}:${entry.unit.id}`]);
    const prevInUnitDone =
      entry.unit.lessons[0].id === entry.lesson.id ||
      Boolean(completed[ordered[idx - 1].key]);

    if (isDone) {
      statusByKey[entry.key] = 'completed';
    } else if (prevDone || (unitJumpUnlocked && prevInUnitDone)) {
      if (!firstCurrentKey) {
        statusByKey[entry.key] = 'current';
        firstCurrentKey = entry.key;
      } else {
        statusByKey[entry.key] = 'unlocked';
      }
    } else {
      statusByKey[entry.key] = 'locked';
    }
  });

  return statusByKey;
}

function isUnitUnlocked(course, unit, statusByKey) {
  return unit.lessons.some((l) => statusByKey[`${course.id}:${l.id}`] !== 'locked');
}

function isUnitCompleted(course, unit) {
  return unit.lessons.every((l) => Boolean(state.progress.completedLessons[`${course.id}:${l.id}`]));
}

function getDueCount(course) {
  return getAllItems(course).filter((item) => isDue(state.srs[item.id])).length;
}

/* ---------- Jump-Ahead Placement Quiz ---------- */
function openPlacementQuiz(course, unitId) {
  const allUnits = getAllUnits(course);
  const targetIdx = allUnits.findIndex((u) => u.id === unitId);
  if (targetIdx < 0) return;
  const targetUnit = allUnits[targetIdx];

  // Sample 5 questions from the previous unit(s) + target unit to verify readiness
  const priorUnits = allUnits.slice(Math.max(0, targetIdx - 2), targetIdx);
  const candidateItems = [
    ...priorUnits.flatMap((u) => u.lessons.flatMap((l) => l.items)),
    ...targetUnit.lessons.flatMap((l) => l.items)
  ];
  const allCourseItems = getAllItems(course);
  const selected = shuffle(candidateItems).slice(0, Math.min(5, candidateItems.length));

  const questions = selected.map((item, idx) => {
    const distractors = shuffle(allCourseItems.filter((x) => x.id !== item.id)).slice(0, 3);
    const reverse = idx % 2 === 1;
    return {
      item,
      reverse,
      promptLabel: reverse ? 'Select the matching expression' : 'Choose the English meaning',
      promptMain: reverse ? item.translation : item.term,
      promptSub: !reverse && item.reading && item.reading !== item.term ? item.reading : '',
      correctId: item.id,
      options: shuffle([item, ...distractors]).map((o) => ({
        id: o.id,
        label: reverse ? o.term : o.translation,
        sub: reverse ? o.transliteration || '' : ''
      }))
    };
  });

  state.placementSession = {
    unit: targetUnit,
    questions,
    index: 0,
    correctCount: 0,
    showIntro: true,
    answered: false,
    wasCorrect: false,
    selectedId: null,
    passed: false
  };
  state.view = 'placement';
  render();
}

function unlockUnitDirectly(course, unitId) {
  state.progress.unlockedUnits[`${course.id}:${unitId}`] = true;
  saveLocalState();
  state.placementSession = null;
  state.view = 'syllabus';
  render();
}

function resolveScriptTab(scriptSet, tabId) {
  if (!tabId || tabId === '__all__') {
    const rows = scriptSet.tabs.flatMap((t) => t.rows);
    return {
      id: '__all__',
      label: 'All Characters',
      note: scriptSet.subtitle || '',
      rows
    };
  }
  return scriptSet.tabs.find((t) => t.id === tabId) || scriptSet.tabs[0];
}

function getUniqueTabChars(tab) {
  const seen = new Set();
  const out = [];
  for (const row of tab.rows || []) {
    for (const ch of row.chars || []) {
      if (!seen.has(ch.glyph)) {
        seen.add(ch.glyph);
        out.push(ch);
      }
    }
  }
  return out;
}

/* ---------- Script / Character Drill ---------- */
function startScriptDrill(scriptSet, tabId) {
  const tab = resolveScriptTab(scriptSet, tabId);
  const allChars = getUniqueTabChars(tab);
  const picked = shuffle(allChars).slice(0, Math.min(8, allChars.length));

  const questions = picked.map((ch, idx) => {
    const distractors = shuffle(allChars.filter((c) => c.glyph !== ch.glyph)).slice(0, 3);
    const askGlyph = idx % 2 === 1;
    return {
      ch,
      askGlyph,
      promptLabel: askGlyph ? 'Pick the matching character' : 'Pick the matching sound',
      promptMain: askGlyph ? ch.romaji : ch.glyph,
      correctGlyph: ch.glyph,
      options: shuffle([ch, ...distractors]).map((o) => ({
        glyph: o.glyph,
        label: askGlyph ? o.glyph : o.romaji
      }))
    };
  });

  state.scriptDrill = {
    tabId: tab.id,
    tabLabel: tab.label,
    speechLocale: scriptSet.speechLocale,
    questions,
    index: 0,
    correctCount: 0,
    answered: false,
    wasCorrect: false,
    selectedGlyph: null
  };
  render();
}

/* ---------- Lesson & Flashcards ---------- */
function startLesson(unitId, lessonId) {
  const course = getActiveCourse();
  const unit = getAllUnits(course).find((u) => u.id === unitId);
  const lesson = unit?.lessons.find((l) => l.id === lessonId);
  if (!lesson) return;

  const sameTierItems = unit._section
    ? unit._section.units.flatMap((u) => u.lessons.flatMap((l) => l.items))
    : getAllItems(course);

  const sections = getSections(course);
  const sectionIdx = unit._section
    ? sections.findIndex((s) => s.id === unit._section.id)
    : -1;
  const uiStrings = state.appI18n?.ui || course.i18n?.ui || {};
  const exercises = generateLessonExercises(
    lesson,
    sameTierItems,
    course.sourceLang?.localizedName || course.sourceLang?.name || 'English',
    uiStrings,
    {
      tierIndex: sectionIdx,
      sectionId: unit._section?.id || '',
      cefrLevel: unit.cefrLevel || unit._section?.jlptLevel || ''
    }
  );
  const lessonGlossary = buildWordGlossary(lesson.items || [], sameTierItems);
  state.lessonSession = {
    unit,
    lesson,
    exercises,
    lessonGlossary,
    index: 0,
    correctCount: 0,
    answered: false,
    wasCorrect: false,
    selectedId: null,
    typedValue: '',
    showTypeSuggestions: false,
    wordBankSelected: [],
    wordPeek: null,
    wbPeekMode: false,
    lessonDrawStrokes: [],
    lessonDrawResult: null,
    lessonDrawGuideMode: null,
    lessonDrawController: null,
    showIntro: true
  };
  if (state.progress.hearts <= 0) state.progress.hearts = 5;
  state.view = 'lesson';
  render();
}

function openGuidebook(unitId) {
  const course = getActiveCourse();
  const unit = getAllUnits(course).find((u) => u.id === unitId);
  if (!unit) return;
  state.guidebookUnit = unit;
  state.view = 'guidebook';
  render();
}

function openFlashcards(filter = 'ALL') {
  const course = getActiveCourse();
  state.flashcardFilter = 'ALL';
  const items = getAllItems(course);
  const due = items.filter((item) => isDue(state.srs[item.id]));
  const queue = due.length > 0 ? due : items;

  state.flashcardSession = { queue: [...queue], index: 0, flipped: false, reviewedIds: {} };
  state.view = 'flashcards';
  render();
}

function goNextFlashcard() {
  const { queue, index } = state.flashcardSession;
  const item = queue[index];
  if (!item) return;

  if (!state.flashcardSession.reviewedIds) state.flashcardSession.reviewedIds = {};
  if (!state.flashcardSession.reviewedIds[item.id]) {
    const current = state.srs[item.id] || createCardState(item.id);
    state.srs[item.id] = scheduleReview(current, RATINGS.GOOD);
    awardXp(5);
    state.flashcardSession.reviewedIds[item.id] = true;
    recordStudyActivity();
    saveLocalState();
    autoBackupToGoogleDrive(false);
  }

  state.flashcardSession.flipped = false;
  state.flashcardSession.index = Math.min(queue.length, index + 1);
  render();
}

function goPrevFlashcard() {
  const { index } = state.flashcardSession;
  if (index <= 0) return;
  state.flashcardSession.flipped = false;
  state.flashcardSession.index = index - 1;
  render();
}

function rateCurrentFlashcard(rating) {
  const { queue, index } = state.flashcardSession;
  const item = queue[index];
  if (!item) return;

  const current = state.srs[item.id] || createCardState(item.id);
  state.srs[item.id] = scheduleReview(current, rating);
  awardXp(rating >= RATINGS.GOOD ? 5 : 2);
  recordStudyActivity();
  saveLocalState();
  autoBackupToGoogleDrive(false);

  state.flashcardSession.flipped = false;
  if (rating === RATINGS.AGAIN) queue.push(item);
  state.flashcardSession.index += 1;
  playSfx(state.flashcardSession.index >= queue.length ? 'complete' : 'rate');
  render();
}

/* ---------- Progress Backup & Restore (Offline File + Copy/Paste Code) ---------- */
function buildBackupPayload() {
  return {
    app: 'Polygot',
    schemaVersion: 2,
    appVersion: APP_CONFIG.appVersion,
    exportedAt: new Date().toISOString(),
    enrolledCourseIds: state.enrolledCourseIds,
    activeCourseId: state.activeCourseId,
    theme: state.theme,
    showRomaji: state.showRomaji,
    audioRate: state.audioRate,
    soundEffects: state.soundEffects,
    soundVolume: state.soundVolume,
    haptics: state.haptics,
    autoSync: state.autoSync,
    notifications: state.notifications,
    profile: state.profile,
    progress: state.progress,
    srs: state.srs,
    courseReviews: getLocalCourseReviews(),
    customCourses: state.courses.filter((c) => c._custom),
    submittedReports: loadSubmittedReports()
  };
}

function encodeBackupCode(payload) {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return 'PG1:' + btoa(binary);
}

function decodeBackupInput(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) throw new Error('Backup text is empty.');
  if (trimmed.startsWith('PG1:') || trimmed.startsWith('OL1:')) {
    const binary = atob(trimmed.slice(4).replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  return JSON.parse(trimmed);
}

function restoreBackupPayload(rawText, sourceLabel = 'Local Backup', remoteTime = null) {
  const data = decodeBackupInput(rawText);
  if (!data || typeof data !== 'object' || (!data.progress && !data.srs)) {
    throw new Error('Not a valid Polygot backup file or code.');
  }

  if (data.courseReviews && typeof data.courseReviews === 'object') {
    mergeReviewsFromCloud(data.courseReviews);
  }
  if (Array.isArray(data.submittedReports) && data.submittedReports.length) {
    const local = loadSubmittedReports();
    const byNum = new Map(local.map((r) => [Number(r.number), r]));
    for (const remote of data.submittedReports) {
      const n = Number(remote?.number);
      if (!n) continue;
      const cur = byNum.get(n);
      if (!cur) {
        byNum.set(n, remote);
      } else {
        byNum.set(n, {
          ...cur,
          ...remote,
          notified: Boolean(cur.notified || remote.notified),
          status: cur.status === 'closed' || remote.status === 'closed' ? 'closed' : 'open'
        });
      }
    }
    saveSubmittedReports([...byNum.values()]);
  }
  if (data.notifications && typeof data.notifications === 'object') {
    state.notifications = saveNotificationPrefs({ ...DEFAULT_NOTIFICATION_PREFS, ...data.notifications });
  }

  state.progress = {
    completedLessons: {},
    unlockedUnits: {},
    charMastery: {},
    earnedBadges: [],
    xpHistory: {},
    studySeconds: 0,
    joinedDiscord: false,
    reportedFeedback: false,
    widgetAdded: false,
    xp: 0,
    streak: 1,
    bestStreak: 1,
    lastActiveDay: null,
    hearts: 5,
    chillMode: false,
    ...(data.progress || {}),
    earnedBadges: Array.isArray(data.progress?.earnedBadges) ? data.progress.earnedBadges : [],
    xpHistory: data.progress?.xpHistory && typeof data.progress.xpHistory === 'object' ? data.progress.xpHistory : {},
    studySeconds: Math.max(0, Number(data.progress?.studySeconds) || 0),
    joinedDiscord: Boolean(data.progress?.joinedDiscord),
    reportedFeedback: Boolean(data.progress?.reportedFeedback),
    widgetAdded: Boolean(data.progress?.widgetAdded),
    bestStreak: Math.max(Number(data.progress?.bestStreak) || 1, Number(data.progress?.streak) || 1)
  };
  state.srs = data.srs && typeof data.srs === 'object' ? data.srs : {};

  if (Array.isArray(data.customCourses)) {
    data.customCourses.forEach((c) => {
      c._custom = true;
      const idx = state.courses.findIndex((x) => x.id === c.id);
      if (idx >= 0) state.courses[idx] = c;
      else state.courses.push(c);
    });
  }

  if (data.theme === 'light' || data.theme === 'dark' || data.theme === 'system') {
    state.theme = data.theme;
    localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
    applyTheme();
  }
  if (data.profile && typeof data.profile === 'object') {
    const prevAppIcon = state.profile.appIcon || DEFAULT_APP_ICON_ID;
    state.profile = { ...state.profile, ...data.profile };
    const nextAppIcon = getAppIconPreset(state.profile.appIcon).id;
    state.profile.appIcon = nextAppIcon;
    applyAppIcon({ syncNative: nextAppIcon !== prevAppIcon });
  }
  if (typeof data.showRomaji === 'boolean') state.showRomaji = data.showRomaji;
  if (typeof data.audioRate === 'number') state.audioRate = data.audioRate;
  if (typeof data.soundEffects === 'boolean') state.soundEffects = data.soundEffects;
  if (typeof data.soundVolume === 'number' && Number.isFinite(data.soundVolume)) {
    state.soundVolume = Math.max(0.15, Math.min(1, data.soundVolume));
  }
  if (typeof data.haptics === 'boolean') state.haptics = data.haptics;
  configureSoundEffects({
    enabled: state.soundEffects,
    volume: state.soundVolume,
    haptics: state.haptics
  });
  if (typeof data.autoSync === 'boolean') state.autoSync = data.autoSync;
  const recoveredIds = new Set();
  if (Array.isArray(data.enrolledCourseIds)) {
    data.enrolledCourseIds.forEach((id) => {
      const clean = String(id || '').trim();
      if (clean) recoveredIds.add(clean);
    });
  }
  if (data.activeCourseId && String(data.activeCourseId).trim()) {
    recoveredIds.add(String(data.activeCourseId).trim());
  }
  // Always infer from completedLessons / SRS if enrolledCourseIds was missing or emptied to []
  if (recoveredIds.size === 0) {
    Object.keys(state.progress.completedLessons || {}).forEach((k) => {
      const cid = String(k.split(':')[0] || '').trim();
      if (cid) recoveredIds.add(cid);
    });
    Object.keys(state.srs || {}).forEach((k) => {
      const cid = String(k.split(':')[0] || '').trim();
      if (cid && (state.courses.some((c) => c.id === cid) || Boolean(parseMatrixCourseId(cid)))) {
        recoveredIds.add(cid);
      }
    });
  }
  if (recoveredIds.size > 0) {
    state.enrolledCourseIds = [...recoveredIds];
  } else if (Array.isArray(data.enrolledCourseIds)) {
    state.enrolledCourseIds = [];
  }
  if (data.activeCourseId && state.enrolledCourseIds.includes(data.activeCourseId)) {
    state.activeCourseId = data.activeCourseId;
  } else {
    state.activeCourseId = state.enrolledCourseIds[0] || '';
  }
  state._enrolledHydrateFailed = false;
  state._enrolledHydrating = false;

  // Ensure any matrix courses from the backup are synthesized into memory
  Promise.all(state.enrolledCourseIds.map((id) => ensureCourseLoaded(id).catch(() => null))).then(() => {
    const act = getActiveCourse();
    if (act) state.selectedSectionId = 'all';
    render();
  });

  saveLocalState();
  recordSyncTimestamp(sourceLabel, remoteTime || data.exportedAt || new Date().toISOString());
  const doneCount = Object.keys(state.progress.completedLessons || {}).length;
  const srsCount = Object.keys(state.srs || {}).length;
  const courseCount = state.enrolledCourseIds.length;
  state.backupMessage = `Restored backup (${sourceLabel}): ${courseCount} courses, ${doneCount} completed lessons, ${state.progress.xp} XP, ${srsCount} flashcard records.`;
  showToast(`Restored ${sourceLabel} backup (${courseCount} courses · ${doneCount} lessons · ${state.progress.xp} XP)`, 'success');
  render();
}

function exportJsonFile(filename, jsonString) {
  if (window.AndroidBackup && typeof window.AndroidBackup.saveBackup === 'function') {
    window.AndroidBackup.saveBackup(filename, jsonString);
    return;
  }
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  state.backupMessage = `Downloaded ${filename}.`;
  render();
}

async function copyTextSafe(text) {
  if (window.AndroidBackup && typeof window.AndroidBackup.copyToClipboard === 'function') {
    window.AndroidBackup.copyToClipboard(text);
    return true;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    document.body.removeChild(ta);
    return false;
  }
}

window.onAndroidBackupSaved = (ok, msg) => {
  state.backupMessage = msg || (ok ? 'Backup saved.' : 'Backup action cancelled.');
  render();
};

window.onAndroidBackupLoaded = (base64Payload) => {
  try {
    const binary = atob(base64Payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const text = new TextDecoder().decode(bytes);
    restoreBackupPayload(text);
  } catch (err) {
    state.backupMessage = `Restore failed: ${err.message}`;
    render();
  }
};

function recordSyncTimestamp(source = 'Google Drive', isoTime = null) {
  state.syncMeta = {
    lastSyncedAt: isoTime || new Date().toISOString(),
    source
  };
  try {
    localStorage.setItem(STORAGE_KEYS.SYNC_META, JSON.stringify(state.syncMeta));
  } catch {
    // Ignore storage errors
  }
}

function formatLastSynced(shortMode = false) {
  const iso = state.syncMeta?.lastSyncedAt;
  if (!iso) return 'Not synced yet';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Not synced yet';
  const diffSec = Math.max(0, Math.round((Date.now() - dt.getTime()) / 1000));
  let when = '';
  if (diffSec < 60) when = 'Just now';
  else if (diffSec < 3600) when = `${Math.floor(diffSec / 60)}m ago`;
  else if (diffSec < 86400) when = `${Math.floor(diffSec / 3600)}h ago`;
  else when = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  const clock = dt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const src = state.syncMeta?.source ? ` · ${state.syncMeta.source}` : '';
  return shortMode ? `${when} (${clock})` : `${when} · ${clock}${src}`;
}

let autoBackupTimer = null;

function autoBackupToGoogleDrive(immediate = false) {
  if (!state.autoSync || !getGoogleSession()) return;
  clearTimeout(autoBackupTimer);
  const run = () => {
    backupToGoogleDrive(buildBackupPayload())
      .then((res) => {
        recordSyncTimestamp('Google Drive', res?.savedAt);
        const syncEl = document.getElementById('sync-status-label');
        if (syncEl) syncEl.innerHTML = `${uiIcon('cloud', 14)} Last synced: ${escapeHtml(formatLastSynced(true))}`;
        const mobSyncEl = document.getElementById('mobile-sync-strip');
        if (mobSyncEl) mobSyncEl.innerHTML = `${uiIcon('cloud', 14)} Last synced: ${escapeHtml(formatLastSynced(false))}`;
      })
      .catch(() => {
        if (isGoogleSessionExpired()) {
          const syncEl = document.getElementById('sync-status-label');
          if (syncEl) syncEl.innerHTML = `${uiIcon('cloud', 14)} Sync paused · Reconnect Google`;
          const mobSyncEl = document.getElementById('mobile-sync-strip');
          if (mobSyncEl) mobSyncEl.innerHTML = `${uiIcon('cloud', 14)} Google session expired · Tap to reconnect`;
        }
      });
  };
  if (immediate) run();
  else autoBackupTimer = setTimeout(run, 1500);
}

async function restoreWithTimeout(ms = 8000) {
  return Promise.race([
    restoreFromGoogleDrive(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Cloud sync timed out.')), ms))
  ]);
}

function hasLocalLearningState() {
  return Boolean(
    (Array.isArray(state.enrolledCourseIds) && state.enrolledCourseIds.length > 0) ||
    (state.progress && Number(state.progress.xp) > 0) ||
    (state.progress?.completedLessons && Object.keys(state.progress.completedLessons).length > 0)
  );
}

function shouldApplyRemoteBackup(rawText, remoteTime) {
  try {
    const remote = JSON.parse(rawText);
    if (!remote || typeof remote !== 'object') return false;
    const remoteXp = Number(remote.progress?.xp) || 0;
    const localXp = Number(state.progress?.xp) || 0;
    const remoteLessons = Object.keys(remote.progress?.completedLessons || {}).length;
    const localLessons = Object.keys(state.progress?.completedLessons || {}).length;
    const remoteEnrolled = Array.isArray(remote.enrolledCourseIds) ? remote.enrolledCourseIds.length : 0;
    const localEnrolled = Array.isArray(state.enrolledCourseIds) ? state.enrolledCourseIds.length : 0;
    // Always restore if device is empty or remote has strictly more progress/courses
    if (localEnrolled === 0 && localXp === 0 && localLessons === 0) return true;
    if (remoteXp > localXp || remoteLessons > localLessons || remoteEnrolled > localEnrolled) return true;
    // Otherwise only apply if remote timestamp is strictly newer than our last local sync
    const remoteTs = Date.parse(remoteTime || remote.exportedAt || '') || 0;
    const localTs = Date.parse(state.syncMeta?.lastSyncedAt || '') || 0;
    return remoteTs > localTs + 2000;
  } catch {
    return false;
  }
}

async function syncFromCloudInBackground() {
  if (!getGoogleSession()) return;
  const setSyncStrip = (html) => {
    const syncEl = document.getElementById('sync-status-label');
    if (syncEl) syncEl.innerHTML = html;
    const mobSyncEl = document.getElementById('mobile-sync-strip');
    if (mobSyncEl) mobSyncEl.innerHTML = html;
  };
  setSyncStrip(`${uiIcon('cloud', 14)} Syncing with Google Drive...`);
  try {
    const { text, modifiedTime, fromLegacyFile } = await restoreWithTimeout(8000);
    if (!state.lessonSession && !state.drawSession && shouldApplyRemoteBackup(text, modifiedTime)) {
      restoreBackupPayload(text, 'Google Drive', modifiedTime);
      const actId = state.activeCourseId || state.enrolledCourseIds[0];
      if (actId) await ensureCourseLoaded(actId).catch(() => null);
      render();
    } else {
      recordSyncTimestamp('Google Drive', modifiedTime || state.syncMeta?.lastSyncedAt || new Date().toISOString());
      setSyncStrip(`${uiIcon('cloud', 14)} Last synced: ${escapeHtml(formatLastSynced(false))}`);
    }
    if (fromLegacyFile) {
      autoBackupToGoogleDrive(true);
    }
  } catch {
    setSyncStrip(`${uiIcon('cloud', 14)} Last synced: ${escapeHtml(formatLastSynced(false))}`);
  }
}

async function syncFromCloudBeforeUi() {
  if (!getGoogleSession()) return;
  // Fast path: if this device already has local courses/progress, show the UI IMMEDIATELY
  // and sync Google Drive silently in the background (eliminates 5-12s cold-start waits!).
  if (hasLocalLearningState()) {
    state.syncingCloud = false;
    render();
    syncFromCloudInBackground();
    return;
  }

  // Fresh/empty device: wait briefly (capped at 10s) so existing cloud courses restore before onboarding
  state.syncingCloud = true;
  state.authError = '';
  render();
  try {
    const { text, modifiedTime, fromLegacyFile } = await restoreWithTimeout(10000);
    restoreBackupPayload(text, 'Google Drive', modifiedTime);
    const firstId = state.activeCourseId || state.enrolledCourseIds[0];
    if (firstId) {
      await Promise.race([
        ensureCourseLoaded(firstId).catch(() => null),
        new Promise((r) => setTimeout(r, 4000))
      ]);
    }
    // Load any remaining enrolled courses silently in the background
    state.enrolledCourseIds
      .filter((id) => id !== firstId)
      .forEach((id) => ensureCourseLoaded(id).catch(() => null));
    if (fromLegacyFile) {
      autoBackupToGoogleDrive(true);
    }
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg && !msg.includes('no backup') && !msg.includes('not found')) {
      state.authError = `Could not restore your courses from Google Drive automatically (${err?.message || 'sync timeout'}). Click "Restore from Drive" below to retry.`;
    }
  } finally {
    state.syncingCloud = false;
    render();
  }
}

async function handleGoogleSignInAndSync() {
  state.googleBusy = true;
  state.authError = '';
  state.backupMessage = 'Opening Google Sign-In...';
  render();
  try {
    const session = await signInWithGoogle(
      state.syncSettings.googleClientId,
      APP_CONFIG.googleAndroidClientId
    );
    state.guestMode = false;
    localStorage.removeItem(STORAGE_KEYS.GUEST);

    // Sync FIRST from Google Drive before showing the main UI (capped at 8s so it never hangs)
    state.syncingCloud = true;
    render();
    try {
      const { text, modifiedTime, fromLegacyFile } = await restoreWithTimeout(8000);
      restoreBackupPayload(text, 'Google Drive', modifiedTime);
      await Promise.race([
        Promise.all(state.enrolledCourseIds.map((id) => ensureCourseLoaded(id).catch(() => null))),
        new Promise((r) => setTimeout(r, 4000))
      ]);
      if (fromLegacyFile) {
        autoBackupToGoogleDrive(true);
      }
    } catch {
      if (state.progress.xp > 0 || Object.keys(state.progress.completedLessons || {}).length > 0) {
        backupToGoogleDrive(buildBackupPayload())
          .then((res) => {
            if (res) recordSyncTimestamp('Google Drive', res.savedAt);
          })
          .catch(() => null);
      }
      state.backupMessage = `Signed in as ${session.user?.email || session.user?.name || 'Google user'}. Auto-sync to Google Drive is active!`;
    }
    showToast(`Signed in as ${session.user?.email || session.user?.name || 'Google user'}`, 'success');
  } catch (err) {
    const rawMsg = String(err?.message || 'Google Sign-In failed.').trim();
    const displayMsg = /google sign-in/i.test(rawMsg) ? rawMsg : `Google Sign-In failed: ${rawMsg}`;
    state.authError = displayMsg;
    state.backupMessage = displayMsg;
    showToast(displayMsg, 'error', 5500);
  } finally {
    state.googleBusy = false;
    state.syncingCloud = false;
    render();
  }
}

function renderAuthGate() {
  const googleLogoSvg = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;
  const premium = isPremiumEdition();
  const guestAllowed = isGuestModeAllowed();

  return `
    <div class="auth-screen">
      <div class="auth-card">
        <button type="button" class="icon-btn auth-bug-btn" data-open-feedback="true" title="Report bug or suggestion" aria-label="Report bug or suggestion">${uiIcon('bug', 17)}</button>
        <div style="margin:0 auto 4px;display:flex;justify-content:center;">
          ${renderMascot('happy', { size: 112, premium })}
        </div>
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
          <h1 style="margin:0;font-size:30px;font-weight:700;">${premium ? 'Polygot Premium' : 'Polygot'}</h1>
          ${premium ? `<span class="premium-crown-badge">★ PREMIUM</span>` : ''}
        </div>
        <p style="margin:8px 0 0;font-size:15px;color:var(--text-muted);">
          ${
            premium
              ? 'Sign in with Google to unlock Polygot Premium, ✦ AI Explain on every lesson, exclusive achievements, and private cloud sync across web, desktop, and Android.'
              : 'Free &amp; open-source language learning. Sign in with Google to sync your progress privately across desktop, web, and Android via your own Google Drive.'
          }
        </p>

        <div class="auth-pills">
          <span class="pill accent">13 Languages</span>
          <span class="pill accent">156 Language Pairs</span>
          <span class="pill accent">${premium ? '✦ AI Explain Included' : 'Beginner → Mastery'}</span>
        </div>

        ${state.authError ? `<div class="draw-feedback retry" style="max-width:none;margin-bottom:14px;">${escapeHtml(state.authError)}</div>` : ''}

        <button class="google-btn" id="gate-google-signin-btn" ${state.googleBusy ? 'disabled' : ''}>
          ${googleLogoSvg}
          <span>${state.googleBusy ? 'Signing in & syncing...' : 'Continue with Google'}</span>
        </button>

        ${
          guestAllowed
            ? `
              <button class="auth-skip-btn" id="gate-continue-offline-btn">
                Continue offline without signing in →
              </button>
            `
            : `
              <div style="margin-top:12px;font-size:12px;color:var(--text-muted);font-weight:600;">
                Google account sign-in is required for Polygot Premium.
              </div>
            `
        }

        <div style="margin-top:18px;font-size:11px;color:var(--text-muted);line-height:1.6;">
          Zero servers · Your progress stays privately in your own Google Drive AppData &amp; device.<br />
          <a href="./privacy.html" target="_blank" rel="noopener noreferrer" style="color:var(--accent-text);text-decoration:underline;">Privacy Policy</a>
          &nbsp;·&nbsp;
          <a href="https://github.com/${escapeHtml(APP_CONFIG.githubRepo)}" target="_blank" rel="noopener noreferrer" style="color:var(--text-muted);text-decoration:underline;">GitHub</a>
          &nbsp;·&nbsp;
          <a href="${escapeHtml(APP_CONFIG.discordUrl)}" data-discord-link="true" target="_blank" rel="noopener noreferrer" style="color:var(--text-muted);text-decoration:underline;">Discord</a>
          &nbsp;·&nbsp;
          <button type="button" data-open-feedback="true" style="background:none;border:none;padding:0;color:var(--text-muted);text-decoration:underline;font:inherit;cursor:pointer;">Report Bug</button>
        </div>
      </div>
    </div>
  `;
}

function renderCourseOnboarding() {
  const googleSession = getGoogleSession();
  const greetingName = getDisplayName();
  const langs = getMatrixLanguages();
  const srcMeta = langs.find((l) => l.code === state.pickerSourceLang) || langs[0];
  const targets = getAvailableMatrixTargets(srcMeta?.code || 'en', false);
  const query = String(state.onboardingCourseSearch || '').trim().toLowerCase();
  const matchedCount = targets.filter((t) => {
    if (!query) return true;
    const hay = `${t.name} ${t.nativeName} ${t.code} ${srcMeta.name} ${srcMeta.nativeName}`.toLowerCase();
    return hay.includes(query);
  }).length;

  return `
    <div class="auth-screen">
      <div class="onboarding-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:12px;min-width:0;">
            <img src="${escapeHtml(getAppIconSrc())}" alt="Polygot" style="width:50px;height:50px;border-radius:50%;display:block;flex-shrink:0;" />
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:700;color:var(--accent-text);text-transform:uppercase;letter-spacing:0.05em;">Welcome, ${escapeHtml(greetingName)}</div>
              <h1 style="margin:0;font-size:24px;font-weight:700;">Pick a course to start</h1>
            </div>
          </div>
          <button type="button" class="icon-btn" data-open-feedback="true" title="Report bug or suggestion" aria-label="Report bug or suggestion" style="flex-shrink:0;">${uiIcon('bug', 18)}</button>
        </div>
        <p style="margin:6px 0 14px;font-size:14px;color:var(--text-muted);">
          Choose the language you speak and any language you want to learn (156 pairs · Beginner to Mastery). You can add more anytime from your <strong>Profile</strong>.
        </p>

        <div style="margin-bottom:14px;">
          <label class="field-label" for="onboarding-source-lang">I speak</label>
          ${renderCustomSelect({
            id: 'onboarding-source-lang',
            className: 'course-picker',
            ariaLabel: 'Language you speak',
            value: srcMeta?.code || 'en',
            options: langs.map((l) => ({ value: l.code, label: `${l.name} (${l.nativeName})` }))
          })}
        </div>

        <div class="course-search-head">
          <label class="field-label" for="onboarding-course-search" style="margin:0;">I want to learn</label>
          <span class="course-search-count" id="onboarding-course-count">${matchedCount} ${matchedCount === 1 ? 'language' : 'languages'}</span>
        </div>
        <div class="course-search-wrap">
          <span class="course-search-icon">${uiIcon('search', 16)}</span>
          <input
            type="search"
            id="onboarding-course-search"
            class="input course-search-input"
            placeholder="Search language (e.g. Tamil, Japanese, தமிழ், 日本語)..."
            value="${escapeHtml(state.onboardingCourseSearch || '')}"
            autocomplete="off"
          />
          <button
            type="button"
            id="onboarding-course-search-clear"
            class="course-search-clear"
            aria-label="Clear search"
            style="${query ? '' : 'display:none;'}"
          >${uiIcon('x', 15)}</button>
        </div>

        <div class="onboarding-course-grid" style="max-height:340px;overflow-y:auto;padding-right:4px;margin-top:4px;">
          ${targets
            .map((t) => {
              const pairId = `${srcMeta.code}-${t.code}`;
              const lvlRange = `${t.levelLabels[0]} → ${t.levelLabels[t.levelLabels.length - 1]}`;
              const hay = `${t.name} ${t.nativeName} ${t.code} ${srcMeta.name} ${srcMeta.nativeName}`;
              const hidden = query && !hay.toLowerCase().includes(query);
              return `
                <button type="button" class="onboarding-course-btn" data-onboarding-pick="${escapeHtml(pairId)}" data-onboarding-course-item="${escapeHtml(hay)}" style="${hidden ? 'display:none;' : ''}" ${state.loadingCourse ? 'disabled' : ''}>
                  <div style="display:flex;align-items:center;gap:14px;min-width:0;">
                    <span class="lang-badge">${escapeHtml(t.code.toUpperCase())}</span>
                    <div style="min-width:0;">
                      <div style="font-size:17px;font-weight:700;font-family:var(--font-display);">
                        ${escapeHtml(srcMeta.name)} → ${escapeHtml(t.name)}
                        <span style="color:var(--accent-text);margin-left:4px;">(${escapeHtml(t.nativeName)})</span>
                      </div>
                      <div style="font-size:13px;color:var(--text-muted);margin-top:3px;">
                        ${escapeHtml(lvlRange)} · 25 units · 375 items
                      </div>
                    </div>
                  </div>
                  <span class="pill accent">${state.loadingCourse ? 'Loading...' : `Start ${uiIcon('arrowRight', 15)}`}</span>
                </button>
              `;
            })
            .join('')}
          <div id="onboarding-course-empty" class="course-search-empty" style="${matchedCount === 0 ? '' : 'display:none;'}">
            ${renderMascot('thinking', { size: 118, interactive: true, premium: isPremiumEdition() })}
            <strong>No courses matching “<span id="onboarding-empty-query">${escapeHtml(state.onboardingCourseSearch || '')}</span>” yet</strong>
            <p>Let us know and we'll prioritize adding it!</p>
            <button type="button" class="btn btn-primary btn-sm" id="onboarding-request-lang-btn" data-request-language="${escapeHtml(state.onboardingCourseSearch || '')}">
              ${uiIcon('bug', 14)} Request “<span id="onboarding-empty-btn-query">${escapeHtml(state.onboardingCourseSearch || '')}</span>”
            </button>
          </div>
        </div>

        ${state.authError ? `<div class="draw-feedback retry" style="max-width:none;margin-top:14px;">${escapeHtml(state.authError)}</div>` : ''}

        <div style="margin-top:18px;padding-top:14px;border-top:2px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;font-size:13px;color:var(--text-muted);">
          <span style="display:inline-flex;align-items:center;gap:6px;">${googleSession ? `${uiIcon('cloud', 16)} Signed in as ${escapeHtml(googleSession.user?.email || googleSession.user?.name || 'Google')}` : 'Offline Guest Mode'}</span>
          ${
            googleSession
              ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                   <button type="button" class="btn btn-sm btn-primary" id="onboarding-restore-btn" ${state.googleBusy ? 'disabled' : ''}>${uiIcon('cloud', 15)} ${state.googleBusy ? 'Restoring...' : 'Restore from Drive'}</button>
                   <button type="button" class="btn btn-sm" id="onboarding-logout-btn">${uiIcon('logout', 16)} Log Out</button>
                 </div>`
              : `<button type="button" class="btn btn-sm" id="onboarding-signin-btn" ${state.googleBusy ? 'disabled' : ''}>${uiIcon('shield', 16)} ${state.googleBusy ? 'Signing in...' : 'Sign in with Google'}</button>`
          }
        </div>
      </div>
    </div>
  `;
}

/* ---------- Render Chrome ---------- */
function getLiveNavItems(isMobile = false) {
  const st = getActiveAppStructure();
  const list = Array.isArray(st?.navigation) ? st.navigation : [];
  return list
    .filter((item) => item && item.enabled !== false && (!isMobile || !item.sidebarOnly))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

function isNavItemActive(id) {
  if (id === 'syllabus') return ['syllabus', 'lesson', 'placement', 'guidebook'].includes(state.view);
  if (id === 'settings') return state.view === 'settings' || state.view === 'studio' || state.view === 'backup';
  return state.view === id;
}

function applyLiveConfigOverridesToRuntime() {
  const dUrl = getLiveConfigOverride('discordUrl');
  if (typeof dUrl === 'string' && dUrl) APP_CONFIG.discordUrl = dUrl;
  const dons = getLiveConfigOverride('donations');
  if (dons && typeof dons === 'object') {
    APP_CONFIG.donations = { ...(APP_CONFIG.donations || {}), ...dons };
  }
}

function renderLiveAnnouncementBanner() {
  const ann = getActiveAppStructure()?.announcement;
  if (!ann || !ann.id || !ann.title) return '';
  let dismissed = '';
  try { dismissed = localStorage.getItem('polygot_dismissed_announcement_v1') || ''; } catch {}
  if (ann.dismissible !== false && dismissed === ann.id) return '';
  const toneBorder = ann.tone === 'warning' ? 'rgba(245,158,11,.55)' : ann.tone === 'success' ? 'rgba(16,185,129,.55)' : ann.tone === 'info' ? 'rgba(56,189,248,.55)' : 'var(--accent)';
  const cta = ann.ctaLabel
    ? (ann.ctaUrl
        ? `<a class="btn btn-sm btn-primary" href="${escapeHtml(ann.ctaUrl)}" target="_blank" rel="noopener" style="text-decoration:none;white-space:nowrap;">${escapeHtml(ann.ctaLabel)}</a>`
        : ann.ctaView
          ? `<button type="button" class="btn btn-sm btn-primary" data-nav="${escapeHtml(ann.ctaView)}" style="white-space:nowrap;">${escapeHtml(ann.ctaLabel)}</button>`
          : '')
    : '';
  return `
    <div class="card live-announcement-banner" style="padding:12px 14px;margin-bottom:12px;border:1.5px solid ${toneBorder};display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap;">
      <div style="min-width:0;flex:1;">
        <div style="font-size:14px;font-weight:800;">${escapeHtml(ann.title)}</div>
        ${ann.body ? `<div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${escapeHtml(ann.body)}</div>` : ''}
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        ${cta}
        ${ann.dismissible !== false ? `<button type="button" class="icon-btn" data-dismiss-announcement="${escapeHtml(ann.id)}" aria-label="Dismiss announcement" style="width:28px;height:28px;">✕</button>` : ''}
      </div>
    </div>
  `;
}

function renderSidebar(course) {
  const ordered = getOrderedLessons(course);
  const doneCount = ordered.filter((e) => state.progress.completedLessons[e.key]).length;
  const dueCount = getDueCount(course);
  const googleSession = getGoogleSession();
  const navItems = getLiveNavItems(false);
  const showStudioLink = isAppFeatureEnabled('studioLink', true) && !isNativeAndroidNotifications() && !window.PolygotAndroid;
  const showFeedback = isAppFeatureEnabled('feedbackButton', true);

  return `
    <aside class="sidebar">
      <div class="brand-row">
        <div class="brand">
          <img src="${escapeHtml(getAppIconSrc())}" alt="Polygot" style="width:44px;height:44px;border-radius:50%;display:block;" />
          <div class="brand-meta">
            <div class="brand-name">Polygot</div>
            <div class="brand-subrow">
              <span class="brand-tag">v${escapeHtml(APP_CONFIG.appVersion)}</span>
            </div>
          </div>
        </div>
        <button class="icon-btn" data-toggle-theme title="Cycle theme (${escapeHtml(state.theme)})">${getThemeIcon()}</button>
      </div>

      ${renderCustomSelect({
        id: 'course-select',
        className: 'course-picker',
        ariaLabel: 'Select active course',
        value: course.id,
        options: [
          ...getEnrolledCourses().map((c) => ({
            value: c.id,
            label: `${c.sourceLang.name} → ${c.targetLang.name}`
          })),
          { value: '__add__', label: '+ Add course (Profile)...' }
        ]
      })}

      <nav class="nav-list">
        ${navItems
          .map((item) => {
            const label = item.id === 'flashcards'
              ? `${escapeHtml(item.sidebarLabel || item.label)} (${dueCount})`
              : escapeHtml(item.sidebarLabel || item.label);
            return `<button class="nav-btn ${isNavItemActive(item.id) ? 'active' : ''}" data-nav="${escapeHtml(item.id)}">
              ${uiIcon(item.icon || 'map', 22)} <span>${label}</span>
            </button>`;
          })
          .join('')}
        ${
          showStudioLink
            ? `<a class="nav-btn" href="./studio.html" style="text-decoration:none;">
                 ${uiIcon('edit', 21)} <span>${escapeHtml(getAppCopy('studioLinkLabel', 'Course Studio'))}</span>
               </a>`
            : ''
        }
        ${
          showFeedback
            ? `<button class="nav-btn" data-open-feedback="true">
                 ${uiIcon('bug', 21)} <span>${escapeHtml(getAppCopy('feedbackBtnLabel', 'Report Bug / Idea'))}</span>
               </button>`
            : ''
        }
      </nav>

      <div class="sidebar-stats">
        <button class="sidebar-profile-btn" data-nav="profile" title="Open Profile">
          ${renderAvatarMarkup('sm')}
          <div style="min-width:0;flex:1;">
            <div style="font-size:14px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(getDisplayName())}</div>
            <div style="font-size:11px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${googleSession ? escapeHtml(googleSession.user?.email || 'Google Sync') : 'Offline Guest Mode'}
            </div>
          </div>
        </button>
        ${
          !googleSession
            ? `<button class="btn btn-primary btn-sm" id="sidebar-signin-btn" style="width:100%;" ${state.googleBusy ? 'disabled' : ''}>${uiIcon('shield', 16)} ${state.googleBusy ? 'Signing in...' : 'Sign in with Google'}</button>`
            : ''
        }
        <div id="sync-status-label" style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;justify-content:center;gap:5px;">${uiIcon('cloud', 14)} Last synced: ${escapeHtml(formatLastSynced(true))}</div>
        <div class="stat-row"><span>Streak</span><strong style="color:#f97316;">${uiIcon('flame', 16)} ${state.progress.streak}d</strong></div>
        <div class="stat-row"><span>Total XP</span><strong style="color:#eab308;">${uiIcon('zap', 16)} ${state.progress.xp} XP</strong></div>
        <div class="stat-row"><span>Lessons Done</span><strong>${doneCount}/${ordered.length}</strong></div>
        <div class="stat-row"><span>Cards Due</span><strong>${dueCount}</strong></div>
      </div>
    </aside>
  `;
}

function renderMobileTopbar(course) {
  return `
    <header class="mobile-topbar">
      <div class="mobile-topbar-left">
        <img src="${escapeHtml(getAppIconSrc())}" alt="Polygot" />
        ${renderCustomSelect({
          id: 'mobile-course-select',
          className: 'course-picker mobile-course-picker',
          ariaLabel: 'Select active course',
          value: course.id,
          options: [
            ...getEnrolledCourses().map((c) => ({
              value: c.id,
              label: getCourseFlag(c)
            })),
            { value: '__add__', label: '+ Add Course...' }
          ]
        })}
      </div>
      <div class="mobile-topbar-right">
        <button type="button" class="mobile-hud-pill" data-nav="profile" aria-label="Streak and XP">
          <span style="color:#f97316;">${uiIcon('flame', 15)} ${state.progress.streak}</span>
          <span style="color:#10b981;">${uiIcon('zap', 15)} ${state.progress.xp}</span>
        </button>
        ${isAppFeatureEnabled('feedbackButton', true) ? `<button type="button" class="icon-btn" data-open-feedback="true" title="Report bug or suggestion" aria-label="Report bug or suggestion">${uiIcon('bug', 17)}</button>` : ''}
        <button class="icon-btn ${state.view === 'settings' ? 'active' : ''}" data-nav="settings" title="Settings" aria-label="Settings">${uiIcon('settings', 19)}</button>
      </div>
    </header>
  `;
}

function renderMobileNav(course) {
  const dueCount = getDueCount(course);
  const navItems = getLiveNavItems(true);
  return `
    <nav class="mobile-nav" aria-label="Primary navigation">
      ${navItems
        .map(
          (item) => `
        <button class="nav-btn ${isNavItemActive(item.id) ? 'active' : ''}" data-nav="${escapeHtml(item.id)}">
          ${uiIcon(item.icon || 'map', 21)}<span>${escapeHtml(item.label || item.id)}</span>
          ${item.id === 'flashcards' && dueCount > 0 ? `<span class="nav-badge-count">${dueCount > 99 ? '99+' : dueCount}</span>` : ''}
        </button>`
        )
        .join('')}
    </nav>
  `;
}

function renderHudBar(course) {
  const ordered = getOrderedLessons(course);
  const doneCount = ordered.filter((e) => state.progress.completedLessons[e.key]).length;
  const pct = ordered.length ? Math.round((doneCount / ordered.length) * 100) : 0;

  return `
    <div class="hud-bar">
      <div class="hud-metrics">
        <span class="hud-chip" style="color:#f97316;">${uiIcon('flame', 18)} ${state.progress.streak}d</span>
        <span class="hud-chip" style="color:#eab308;">${uiIcon('zap', 18)} ${state.progress.xp} XP</span>
        <span class="hud-chip" style="color:#f43f5e;">${uiIcon('heart', 18)} ${state.progress.chillMode ? '∞' : `${state.progress.hearts}/5`}</span>
      </div>
      <div class="hud-progress-wrap">
        <div class="hud-progress-track"><div class="hud-progress-fill" style="width:${pct}%"></div></div>
        <span style="font-size:13px;font-weight:700;color:var(--text-muted);white-space:nowrap;">${doneCount}/${ordered.length} (${pct}%)</span>
      </div>
    </div>
  `;
}

/* ---------- Render Views ---------- */
function renderSyllabusView(course) {
  const sections = getSections(course);
  const statusByKey = computeUnlockMap(course);

  if (state.selectedSectionId !== 'all' && !sections.some((s) => s.id === state.selectedSectionId)) {
    state.selectedSectionId = 'all';
  }

  const visibleSections =
    state.selectedSectionId === 'all'
      ? sections
      : sections.filter((s) => s.id === state.selectedSectionId);

  const offsets = ['center', 'offset-left', 'center', 'offset-right'];

  const homeLayout = getActiveAppStructure()?.homeLayout || {};
  return `
    ${renderLiveAnnouncementBanner()}
    <div class="syllabus-top-bar">
      ${
        sections.length > 1 && homeLayout.showSectionFilter !== false
          ? renderCustomSelect({
              id: 'section-select',
              className: 'level-select',
              ariaLabel: 'Select level',
              value: state.selectedSectionId,
              options: [
                {
                  value: 'all',
                  label: `${tCourse(course, 'allLevels')} (${sections[0].jlptLevel} → ${sections[sections.length - 1].jlptLevel})`
                },
                ...sections.map((sec) => {
                  const secLessons = sec.units.flatMap((u) => u.lessons);
                  const secDone = secLessons.filter((l) => state.progress.completedLessons[`${course.id}:${l.id}`]).length;
                  return {
                    value: sec.id,
                    label: `${sec.jlptLevel} · ${sec.tier} (${secDone}/${secLessons.length})`
                  };
                })
              ]
            })
          : ''
      }
    </div>

    ${visibleSections
      .map((sec) => {
        return sec.units
          .map((unit, uIdx) => {
            const unlocked = isUnitUnlocked(course, unit, statusByKey);
            const completed = isUnitCompleted(course, unit);
            const unitColor = getUnitSolidColor(unit.color || sec.color);
            const doneInUnit = unit.lessons.filter((l) => state.progress.completedLessons[`${course.id}:${l.id}`]).length;

            const sDir = course.sourceLang?.dir === 'rtl' ? 'rtl' : 'ltr';
            return `
            <section class="unit-section" dir="${sDir}">
              <div class="unit-banner ${unlocked ? '' : 'locked-banner'}" style="background:${escapeHtml(unitColor)};">
                <div>
                  <div class="unit-kicker">${escapeHtml(sec.jlptLevel)} · ${escapeHtml(tCourse(course, 'unit'))} ${uIdx + 1} · ${doneInUnit}/${unit.lessons.length} ${escapeHtml(tCourse(course, 'complete'))}</div>
                  <h3 class="unit-banner-title">${escapeHtml(unit.title)}</h3>
                  <p class="unit-banner-sub">${escapeHtml(unit.subtitle || '')}</p>
                </div>
                <div class="unit-banner-actions">
                  <button class="banner-btn" data-guidebook="${escapeHtml(unit.id)}">${uiIcon('book', 18)} ${escapeHtml(tCourse(course, 'guidebook'))}</button>
                  ${
                    !unlocked
                      ? `<button class="banner-btn" data-jump-quiz="${escapeHtml(unit.id)}">${uiIcon('target', 18)} ${escapeHtml(tCourse(course, 'jumpHere'))}</button>`
                      : ''
                  }
                </div>
              </div>

              <div class="path-track">
                ${(() => {
                  const side = uIdx % 2 === 0 ? 'side-right' : 'side-left';
                  const mood = completed ? 'cheer' : unlocked ? (doneInUnit > 0 ? 'writing' : 'happy') : 'sleepy';
                  const bubble = completed ? 'Mastered! 🎉' : unlocked ? (doneInUnit > 0 ? 'Keep going!' : 'Let’s learn!') : 'Up next';
                  return `<div class="path-mascot-companion ${side}" aria-hidden="true">${renderMascot(mood, { size: 122, interactive: true, premium: isPremiumEdition() })}<span class="path-mascot-bubble">${bubble}</span></div>`;
                })()}
                ${unit.lessons
                  .map((lesson, lIdx) => {
                    const key = `${course.id}:${lesson.id}`;
                    const status = statusByKey[key] || 'locked';
                    const offsetClass = offsets[(uIdx * 2 + lIdx) % offsets.length];
                    const icon =
                      status === 'completed'
                        ? uiIcon('check', 34)
                        : status === 'locked'
                          ? uiIcon('lock', 30)
                          : uiIcon('play', 34);
                    return `
                    <div class="path-node-wrap ${offsetClass}" ${status === 'current' ? 'id="active-lesson-node" data-active-lesson="true"' : ''}>
                      ${status === 'current' ? `<div class="path-start-bubble">${escapeHtml(tCourse(course, 'start'))}</div>` : ''}
                      <button
                        class="lesson-node status-${status}"
                        style="--node-color:${escapeHtml(unitColor)}"
                        ${status === 'locked' ? `disabled title="${escapeHtml(tCourse(course, 'locked'))}"` : `data-open-sheet="${escapeHtml(unit.id)}|${escapeHtml(lesson.id)}"`}
                      >${icon}</button>
                      <div class="node-label">
                        <div class="node-title">${escapeHtml(lesson.title)}</div>
                        <div class="node-meta">${status === 'completed' ? escapeHtml(tCourse(course, 'completedTap')) : status === 'locked' ? escapeHtml(tCourse(course, 'locked')) : escapeHtml(tCourse(course, 'itemsReady', { n: lesson.items.length }))}</div>
                      </div>
                    </div>
                  `;
                  })
                  .join('')}

                <div class="path-node-wrap">
                  <div class="trophy-node ${completed ? 'earned' : ''}" title="${escapeHtml(tCourse(course, 'unitTrophy'))}">${uiIcon('trophy', 36)}</div>
                  <div class="node-label">
                    <div class="node-meta">${completed ? escapeHtml(tCourse(course, 'unitMastered')) : escapeHtml(tCourse(course, 'unitTrophy'))}</div>
                  </div>
                </div>
              </div>
            </section>
          `;
          })
          .join('');
      })
      .join('')}
    <button type="button" id="jump-active-lesson-btn" class="jump-lesson-btn" aria-label="Jump to active lesson"></button>
  `;
}

const WRITE_STEPS = [
  { id: 'arrows', label: '1. Arrows', mode: 'arrows', desc: 'Follow the numbered arrows & outline' },
  { id: 'guide', label: '2. Guide', mode: 'full', desc: 'Trace the outline without arrows' },
  { id: 'repeat', label: '3. Repeat', mode: 'faint', desc: 'Repeat with faint trace for muscle memory' },
  { id: 'blank', label: '4. Blank', mode: 'off', desc: 'Write freely on the blank canvas from memory' }
];

function pushNavHistoryEntry(tag = '') {
  try {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({ polygotView: tag || state.view || 'syllabus' }, '');
    }
  } catch {}
}

function saveCharactersScrollState(glyph = null) {
  if (state.view === 'characters' && !state.drawSession && !state.scriptDrill) {
    state.charactersScrollY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
  }
  if (glyph) state.lastSelectedScriptGlyph = glyph;
  if (state.activeScriptTab) state.lastSelectedScriptTab = state.activeScriptTab;
}

function closeCharacterSubView() {
  state.drawSession = null;
  state.drawController = null;
  state.scriptDrill = null;
  if (state.lastSelectedScriptTab) state.activeScriptTab = state.lastSelectedScriptTab;
  state._restoreCharactersScroll = true;
  render();
}

function openDrawSession(scriptSet, tabId, startGlyph = null) {
  const tab = resolveScriptTab(scriptSet, tabId);
  const chars = getUniqueTabChars(tab);
  const idx = startGlyph ? Math.max(0, chars.findIndex((c) => c.glyph === startGlyph)) : 0;
  const target = chars[idx];
  saveCharactersScrollState(target?.glyph || startGlyph || null);
  pushNavHistoryEntry('characters-draw');

  state.scriptDrill = null;
  state.drawSession = {
    mode: 'trace', // 'trace' | 'write-test' | 'word-write'
    tabId: tab.id,
    tabLabel: tab.label,
    speechLocale: scriptSet.speechLocale,
    items: chars.map((c) => ({ glyph: c.glyph, romaji: c.romaji, translation: '' })),
    index: idx,
    stepIndex: 0,
    stepCounts: [0, 0, 0, 0],
    guideMode: WRITE_STEPS[0].mode,
    strokes: [],
    result: null,
    passedCount: 0,
    completed: false
  };
  speakText(target.glyph, scriptSet.speechLocale);
  render();
}

function openRandomWriteTest(scriptSet, tabId) {
  const tab = resolveScriptTab(scriptSet, tabId);
  const chars = getUniqueTabChars(tab);
  const sample = shuffle(chars).slice(0, Math.min(5, chars.length));
  saveCharactersScrollState();
  pushNavHistoryEntry('characters-write-test');

  state.scriptDrill = null;
  state.drawSession = {
    mode: 'write-test',
    tabId: tab.id,
    tabLabel: `${tab.label} — Random Write Test`,
    speechLocale: scriptSet.speechLocale,
    items: sample.map((c) => ({ glyph: c.glyph, romaji: c.romaji, translation: '' })),
    index: 0,
    guideMode: 'off', // Memory test! User can tap Peek if needed
    strokes: [],
    result: null,
    passedCount: 0,
    completed: false
  };
  speakText(sample[0].glyph, scriptSet.speechLocale);
  render();
}

function openWordWriteSession(course) {
  saveCharactersScrollState();
  pushNavHistoryEntry('characters-word-write');
  const allItems = getAllItems(course);
  // Pick a balanced mix of short words and full example sentences from the active course
  const words = shuffle(allItems.filter((it) => it.term.length <= 14)).slice(0, 4);
  const sentences = shuffle(allItems.filter((it) => it.example && it.example.term && it.example.term.length <= 24)).slice(0, 2);

  const combined = [
    ...words.map((it) => ({
      glyph: it.term,
      romaji: it.transliteration || '',
      translation: it.translation,
      kind: 'Word'
    })),
    ...sentences.map((it) => ({
      glyph: it.example.term,
      romaji: it.example.transliteration || '',
      translation: it.example.translation,
      kind: 'Sentence'
    }))
  ];

  if (!combined.length) return;
  state.scriptDrill = null;
  state.drawSession = {
    mode: 'word-write',
    tabId: 'words',
    tabLabel: `${course.targetLang.name} Word & Sentence Pad`,
    speechLocale: course.targetLang.speechLocale,
    items: combined,
    index: 0,
    guideMode: 'full',
    strokes: [],
    result: null,
    passedCount: 0,
    completed: false
  };
  speakText(combined[0].glyph, course.targetLang.speechLocale);
  render();
}

function renderCharactersView(course) {
  const scriptSet = getScriptSetForCourse(course);
  if (
    !state.activeScriptTab ||
    (state.activeScriptTab !== '__all__' && !scriptSet.tabs.some((t) => t.id === state.activeScriptTab))
  ) {
    state.activeScriptTab = '__all__';
  }
  const activeTab = resolveScriptTab(scriptSet, state.activeScriptTab);

  /* Duolingo-Style Character, Random Test & Word/Sentence Drawing Board */
  if (state.drawSession) {
    const ds = state.drawSession;
    const isWordMode = ds.mode === 'word-write';
    const isTestMode = ds.mode === 'write-test';

    if (ds.completed) {
      const pct = Math.round((ds.passedCount / ds.items.length) * 100);
      return `
        ${renderHudBar(course)}
        <section class="card" style="text-align:center;padding:34px 24px;">
          <div style="margin-bottom:4px;">${renderMascot('cheer', { size: 116, premium: isPremiumEdition() })}</div>
          <h1 class="page-title">${isTestMode ? 'Writing Test Complete!' : 'Word & Sentence Practice Done!'}</h1>
          <p class="page-sub">${escapeHtml(ds.tabLabel)} · ${ds.passedCount}/${ds.items.length} passed (${pct}%) · +30 XP</p>
          <div style="display:flex;justify-content:center;gap:10px;margin-top:20px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="close-draw-btn">Back to Characters</button>
            <button class="btn" id="restart-draw-mode-btn">Practice New Set</button>
          </div>
        </section>
      `;
    }

    const ch = ds.items[ds.index];
    const mastery = Math.min(4, state.progress.charMastery[ch.glyph] || 0);
    const guideLabels = {
      step: 'Step',
      arrows: 'Arrows',
      full: 'Guide',
      faint: 'Faint',
      off: 'Blank'
    };
    const activeStepIdx = Number(ds.stepIndex) || 0;
    const activeStep = WRITE_STEPS[activeStepIdx] || WRITE_STEPS[0];
    const stepCounts = Array.isArray(ds.stepCounts) ? ds.stepCounts : [0, 0, 0, 0];
    const completedSteps = stepCounts.filter((n) => n > 0).length;

    const drawPct = Math.round(((ds.index + 1) / Math.max(1, ds.items.length)) * 100);
    return `
      <div class="drill-topbar">
        <button type="button" class="icon-btn drill-exit-btn" id="close-draw-btn" title="Back to Chart" aria-label="Back to Chart">${uiIcon('x', 18)}</button>
        <div class="progress-track drill-progress"><div class="progress-fill" style="width:${drawPct}%"></div></div>
        ${isAppFeatureEnabled('feedbackButton', true) ? `<button type="button" class="icon-btn" data-open-feedback="true" title="Report bug or suggestion" aria-label="Report bug or suggestion">${uiIcon('bug', 17)}</button>` : ''}
        <span class="hud-chip" style="color:var(--accent-text);font-size:12px;">${ds.index + 1}/${ds.items.length}</span>
      </div>

      <section class="card draw-studio draw-studio-compact">
        ${
          !isTestMode && !isWordMode
            ? `
              <div class="write-step-bar" role="tablist" aria-label="4-step writing progression">
                ${WRITE_STEPS.map((st, sIdx) => {
                  const cnt = stepCounts[sIdx] || 0;
                  const isActive = sIdx === activeStepIdx;
                  return `
                    <button type="button" class="write-step-pill ${isActive ? 'active' : ''} ${cnt > 0 ? 'done' : ''}" data-write-step="${sIdx}">
                      <span>${escapeHtml(st.label)}</span>
                      <span class="write-step-count">${cnt > 0 ? `✓ ×${cnt}` : (isActive ? 'Active' : 'Tap')}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            `
            : ''
        }

        <div class="draw-char-head" style="display:flex;align-items:center;justify-content:space-between;width:100%;max-width:${isWordMode ? '540px' : '420px'};gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            ${
              (isTestMode || (!isWordMode && activeStepIdx === 3)) && !(ds.result && ds.result.passed) && ds.guideMode === 'off'
                ? `<div style="font-size:22px;font-weight:800;color:var(--accent-text);">"${escapeHtml(ch.romaji)}"</div>`
                : `<div style="font-size:${isWordMode ? '20px' : '34px'};font-weight:800;line-height:1.1;">${!isWordMode && hasCustomOrStackedGhost(ch.glyph) ? `<canvas data-ghost-thumb="${escapeHtml(ch.glyph)}" style="width:48px;height:44px;display:block;"></canvas>` : escapeHtml(ch.glyph)}</div>`
            }
            <div style="min-width:0;">
              ${!isTestMode ? `<div style="font-size:13.5px;font-weight:800;color:var(--accent-text);">${escapeHtml(isWordMode ? ch.translation : ch.romaji)}</div>` : ''}
              ${
                !isWordMode && !isTestMode
                  ? `<div style="display:flex;align-items:center;gap:6px;margin-top:2px;flex-wrap:wrap;">
                      <div class="mastery-dots">
                        <span class="mastery-dot ${completedSteps >= 1 || mastery >= 1 ? 'filled' : ''}"></span>
                        <span class="mastery-dot ${completedSteps >= 2 || mastery >= 2 ? 'filled' : ''}"></span>
                        <span class="mastery-dot ${completedSteps >= 3 || mastery >= 3 ? 'filled' : ''}"></span>
                        <span class="mastery-dot ${completedSteps >= 4 || mastery >= 4 ? 'filled' : ''}"></span>
                      </div>
                      <span style="font-size:11.5px;color:var(--text-muted);white-space:nowrap;">${completedSteps >= 4 || mastery >= 4 ? 'Mastered!' : `${Math.max(completedSteps, Math.min(3, mastery))}/4`}</span>
                      <span class="pill" id="draw-stroke-count-pill" style="font-size:10.5px;padding:1px 7px;display:none;white-space:nowrap;"></span>
                    </div>`
                  : ''
              }
            </div>
          </div>
          <button class="btn btn-sm" style="white-space:nowrap;flex-shrink:0;" data-speak="${escapeHtml(ch.glyph)}" data-speak-locale="${escapeHtml(ds.speechLocale)}">${uiIcon('volume', 15)} Hear</button>
        </div>

        <div class="draw-canvas-wrap ${isWordMode ? 'wide' : ''}">
          <canvas id="char-draw-canvas"></canvas>
        </div>

        ${
          ds.result
            ? `<div class="draw-feedback ${ds.result.passed ? 'pass' : (ds.result.score >= 45 ? 'warn' : 'retry')}">${escapeHtml(ds.result.feedback)}</div>`
            : `<div class="draw-hint-line" style="font-size:12px;color:var(--text-muted);text-align:center;">${isWordMode ? 'Write across the ruled lines with your finger or mouse' : escapeHtml(activeStep.desc)}</div>`
        }

        <div class="draw-toolbar">
          <button class="btn btn-sm" id="draw-undo-btn">↩ Undo</button>
          <button class="btn btn-sm" id="draw-clear-btn">🧹 Clear</button>
          <button class="btn btn-sm" id="draw-guide-btn" title="Cycle guide mode (Step → Arrows → Guide → Faint → Blank)">👁 ${escapeHtml(guideLabels[ds.guideMode] || 'Guide')}</button>
          <button class="btn btn-sm" id="draw-animate-btn" title="Animate stroke order with length-based speed">▶ Animate</button>
          <button class="btn btn-sm" id="draw-roughbook-btn" title="Open freehand Roughbook scratchpad with stroke-to-text">✎ Roughbook</button>
        </div>

        <div class="draw-nav-row" style="display:flex;gap:8px;width:100%;max-width:${isWordMode ? '540px' : '420px'};justify-content:center;align-items:center;">
          <button class="btn btn-sm" id="draw-prev-btn" style="white-space:nowrap;" ${ds.index <= 0 ? 'disabled' : ''}>← Prev</button>
          ${
            ds.result && ds.result.passed && !isTestMode && !isWordMode
              ? `
                <button class="btn btn-sm" id="draw-repeat-btn" style="white-space:nowrap;">↻ Repeat</button>
                ${
                  activeStepIdx < 3
                    ? `<button class="btn btn-primary btn-sm" id="draw-next-step-btn" style="flex:1;white-space:nowrap;">Next: ${escapeHtml(WRITE_STEPS[activeStepIdx + 1].label)} →</button>`
                    : `<button class="btn btn-primary btn-sm" id="draw-next-btn" style="flex:1;white-space:nowrap;">${ds.index >= ds.items.length - 1 ? 'Finish ✓' : 'Next Letter →'}</button>`
                }
              `
              : ds.result && ds.result.passed
                ? `<button class="btn btn-primary btn-sm" id="draw-next-btn" style="flex:1;white-space:nowrap;">${ds.index >= ds.items.length - 1 ? 'Finish ✓' : 'Next →'}</button>`
                : `<button class="btn btn-primary btn-sm" id="draw-check-btn" style="flex:1;white-space:nowrap;">✓ Check Writing</button>`
          }
          <button class="btn btn-sm" id="draw-next-btn-side" style="white-space:nowrap;" ${!isTestMode && !isWordMode && ds.index >= ds.items.length - 1 ? 'disabled' : ''}>${ds.index >= ds.items.length - 1 ? 'Done' : 'Skip →'}</button>
        </div>
      </section>
    `;
  }

  if (state.scriptDrill) {
    const d = state.scriptDrill;
    if (d.index >= d.questions.length) {
      const pct = Math.round((d.correctCount / d.questions.length) * 100);
      return `
        ${renderHudBar(course)}
        <section class="card" style="text-align:center;padding:38px 24px;">
          <div style="color:var(--gold);margin-bottom:10px;">${uiIcon('trophy', 52)}</div>
          <h1 class="page-title">Script Drill Complete!</h1>
          <p class="page-sub">${escapeHtml(d.tabLabel)} · ${d.correctCount}/${d.questions.length} (${pct}%) · +20 XP</p>
          <div style="display:flex;justify-content:center;gap:10px;margin-top:20px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="close-script-drill">Back to Character Chart</button>
            <button class="btn" id="retry-script-drill">Practice Another 8</button>
          </div>
        </section>
      `;
    }

    const q = d.questions[d.index];
    const pct = Math.round((d.index / d.questions.length) * 100);
    return `
      <div class="drill-topbar">
        <button class="icon-btn drill-exit-btn" id="close-script-drill" title="Exit drill" aria-label="Exit drill">${uiIcon('x', 18)}</button>
        <div class="progress-track drill-progress"><div class="progress-fill" style="width:${pct}%"></div></div>
        ${isAppFeatureEnabled('feedbackButton', true) ? `<button type="button" class="icon-btn" data-open-feedback="true" title="Report bug or suggestion" aria-label="Report bug or suggestion">${uiIcon('bug', 17)}</button>` : ''}
        <span class="hud-chip" style="color:var(--accent-text);">${d.index + 1}/${d.questions.length}</span>
      </div>
      <div class="drill-meta-line">
        <span>${escapeHtml(d.tabLabel)}</span>
        <span>${d.index + 1} / ${d.questions.length}</span>
      </div>
      <section class="card drill-card">
        <div class="drill-prompt-head">
          <span class="pill">${escapeHtml(q.promptLabel)}</span>
          <button class="btn btn-sm" data-speak-locale="${escapeHtml(d.speechLocale)}" data-speak="${escapeHtml(q.ch.glyph)}">${uiIcon('volume', 16)} ${escapeHtml(tCourse(course, 'listen'))}</button>
        </div>
        <div class="prompt-main" style="font-size:46px;margin:16px 0;">${escapeHtml(q.promptMain)}</div>
        <div class="options-grid">
          ${q.options
            .map((opt) => {
              let cls = 'option-btn';
              if (d.answered) {
                if (opt.glyph === q.correctGlyph) cls += ' correct';
                else if (opt.glyph === d.selectedGlyph) cls += ' wrong';
              }
              return `
              <button class="${cls}" style="align-items:center;text-align:center;font-size:${q.askGlyph ? '26px' : '17px'};" data-script-opt="${escapeHtml(opt.glyph)}" ${d.answered ? 'disabled' : ''}>
                ${escapeHtml(opt.label)}
              </button>
            `;
            })
            .join('')}
        </div>
        ${
          d.answered
            ? `
          <div id="drill-feedback-box" class="drill-feedback ${d.wasCorrect ? 'is-correct' : 'is-wrong'}">
            <div class="drill-feedback-row">
              <span class="drill-feedback-mascot">${renderMascot(d.wasCorrect ? 'cheer' : 'thinking', { size: 46, premium: isPremiumEdition() })}</span>
              <div class="drill-feedback-text">
                <div class="drill-feedback-main">${escapeHtml(q.ch.glyph)} = ${escapeHtml(q.ch.romaji)}</div>
              </div>
            </div>
            <button class="btn ${d.wasCorrect ? 'btn-success' : 'btn-danger'} btn-sm" id="next-script-q">${escapeHtml(tCourse(course, 'continueBtn'))} ${uiIcon('arrowRight', 16)}</button>
          </div>
        `
            : ''
        }
      </section>
    `;
  }

  const allTabChars = getUniqueTabChars(activeTab);
  const allScriptChars = getUniqueTabChars(resolveScriptTab(scriptSet, '__all__'));
  const masteredCount = allTabChars.filter((c) => (state.progress.charMastery[c.glyph] || 0) >= 3).length;

  return `
    <div class="char-top-bar">
      ${renderCustomSelect({
        id: 'script-tab-select',
        className: 'level-select char-tab-select',
        ariaLabel: 'Select character set',
        value: activeTab.id,
        options: [
          { value: '__all__', label: `All Characters (${allScriptChars.length})` },
          ...scriptSet.tabs.map((t) => ({
            value: t.id,
            label: t.label
          }))
        ]
      })}
      <div class="char-top-actions">
        <span class="pill accent char-mastery-pill">${masteredCount}/${allTabChars.length}</span>
        ${renderCustomSelect({
          id: 'script-practice-select',
          className: 'level-select char-practice-select',
          ariaLabel: 'Practice options',
          value: '__prompt__',
          options: [
            { value: '__prompt__', label: 'Practice', hidden: true },
            { value: 'trace', label: 'Trace & Draw Characters' },
            { value: 'write-test', label: 'Random Write Test (5)' },
            { value: 'word-write', label: 'Words & Sentences Pad' },
            { value: 'quiz', label: 'Quick Recognition Quiz' }
          ]
        })}
      </div>
    </div>

    <section class="card char-chart-card">
      ${activeTab.rows
        .map(
          (row) => `
        <div class="char-group-title">${escapeHtml(row.group)}</div>
        <div class="char-grid">
          ${row.chars
            .map((ch) => {
              const lvl = Math.min(3, state.progress.charMastery[ch.glyph] || 0);
              const pct = Math.round((lvl / 3) * 100);
              const isLast = state.lastSelectedScriptGlyph && state.lastSelectedScriptGlyph === ch.glyph;
              return `
              <button class="char-tile ${lvl >= 3 ? 'mastered' : ''} ${isLast ? 'is-last-selected' : ''}" data-char-tap="${escapeHtml(ch.glyph)}" data-speak-locale="${escapeHtml(scriptSet.speechLocale)}">
                <span class="char-glyph">${hasCustomOrStackedGhost(ch.glyph) ? `<canvas data-ghost-thumb="${escapeHtml(ch.glyph)}" style="width:46px;height:42px;display:block;margin:0 auto;"></canvas>` : escapeHtml(ch.glyph)}</span>
                <span class="char-romaji">${escapeHtml(ch.romaji)}</span>
                <div class="char-bar"><div class="char-bar-fill" style="width:${pct}%"></div></div>
              </button>
            `;
            })
            .join('')}
        </div>
      `
        )
        .join('')}
    </section>
  `;
}

function renderPlacementView(course) {
  const p = state.placementSession;
  if (!p) return renderSyllabusView(course);

  if (p.showIntro) {
    return `
      ${renderHudBar(course)}
      <section class="card" style="text-align:center;padding:34px 24px;">
        <span class="pill accent">Jump-Ahead Placement Test</span>
        <h1 class="page-title" style="margin-top:12px;">Jump to ${escapeHtml(p.unit.title)}?</h1>
        <p class="page-sub" style="max-width:520px;margin:8px auto 20px;">
          Pass this short ${p.questions.length}-question test with at least <strong>80% accuracy</strong> to prove you're ready and unlock <strong>${escapeHtml(p.unit._section?.jlptLevel || '')} · ${escapeHtml(p.unit.title)}</strong> immediately (+40 XP).
        </p>
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-primary" id="start-placement-btn">Start Placement Quiz →</button>
          <button class="btn" data-nav="syllabus">Cancel</button>
        </div>
        <div style="margin-top:18px;">
          <button class="btn btn-sm" id="skip-placement-btn" style="opacity:0.8;">Skip Quiz &amp; Unlock Now (Free Explore)</button>
        </div>
      </section>
    `;
  }

  if (p.index >= p.questions.length) {
    const pct = Math.round((p.correctCount / p.questions.length) * 100);
    const passed = pct >= 80;
    return `
      ${renderHudBar(course)}
      <section class="card" style="text-align:center;padding:38px 24px;">
        <div style="font-size:52px;margin-bottom:8px;">${passed ? '🎉' : '📚'}</div>
        <h1 class="page-title">${passed ? 'Placement Passed — Unit Unlocked!' : 'Almost There!'}</h1>
        <p class="page-sub">You scored ${p.correctCount}/${p.questions.length} (${pct}%)${passed ? ' · +40 XP earned' : ' · 80% required to jump ahead'}</p>
        <div style="display:flex;justify-content:center;gap:10px;margin-top:22px;flex-wrap:wrap;">
          ${
            passed
              ? `<button class="btn btn-primary" data-nav="syllabus">Go to Unlocked Unit →</button>`
              : `<button class="btn btn-primary" id="retry-placement-btn">Try Again</button>
                 <button class="btn" data-nav="syllabus">Back to Path</button>`
          }
        </div>
      </section>
    `;
  }

  const q = p.questions[p.index];
  const pct = Math.round((p.index / p.questions.length) * 100);
  const tDir = course.targetLang?.dir === 'rtl' ? 'rtl' : 'ltr';
  const sDir = course.sourceLang?.dir === 'rtl' ? 'rtl' : 'ltr';

  return `
    <div class="drill-topbar">
      <button class="icon-btn drill-exit-btn" data-nav="syllabus" title="Cancel" aria-label="Cancel">${uiIcon('x', 18)}</button>
      <div class="progress-track drill-progress"><div class="progress-fill" style="width:${pct}%"></div></div>
      <button type="button" class="icon-btn" data-open-feedback="true" title="Report bug or suggestion" aria-label="Report bug or suggestion">${uiIcon('bug', 17)}</button>
      <span class="hud-chip" style="color:var(--accent-text);">${p.index + 1}/${p.questions.length}</span>
    </div>
    <div class="drill-meta-line">
      <span>Placement: ${escapeHtml(p.unit.title)}</span>
      <span>Score 80%+ to unlock</span>
    </div>

    <section class="card drill-card">
      <div class="drill-prompt-head">
        <span class="pill">${escapeHtml(q.promptLabel)}</span>
        ${!q.reverse ? `<button class="btn btn-sm" data-speak="${escapeHtml(q.item.term)}">${uiIcon('volume', 16)} Audio</button>` : ''}
      </div>
      <div class="prompt-main" dir="${q.reverse ? sDir : tDir}">${escapeHtml(q.promptMain)}</div>
      ${q.promptSub ? `<div class="prompt-sub" dir="${q.reverse ? sDir : tDir}">${escapeHtml(q.promptSub)}</div>` : ''}

      <div class="options-grid">
        ${q.options
          .map((opt) => {
            let cls = 'option-btn';
            if (p.answered) {
              if (opt.id === q.correctId) cls += ' correct';
              else if (opt.id === p.selectedId) cls += ' wrong';
            }
            return `
            <button class="${cls}" dir="${q.reverse ? tDir : sDir}" data-place-opt="${escapeHtml(opt.id)}" ${p.answered ? 'disabled' : ''}>
              <span>${escapeHtml(opt.label)}</span>
              ${state.showRomaji && opt.sub ? `<span class="option-sub">${escapeHtml(opt.sub)}</span>` : ''}
            </button>
          `;
          })
          .join('')}
      </div>

      ${
        p.answered
          ? `
        <div id="drill-feedback-box" class="drill-feedback ${p.wasCorrect ? 'is-correct' : 'is-wrong'}">
          <div class="drill-feedback-row">
            <span class="drill-feedback-mascot">${renderMascot(p.wasCorrect ? 'cheer' : 'thinking', { size: 46, premium: isPremiumEdition() })}</span>
            <div class="drill-feedback-text">
              <div class="drill-feedback-main"><span dir="${tDir}">${escapeHtml(q.item.term)}</span> — <span dir="${sDir}">${escapeHtml(q.item.translation)}</span></div>
            </div>
          </div>
          <button class="btn ${p.wasCorrect ? 'btn-success' : 'btn-danger'} btn-sm" id="next-place-btn">${escapeHtml(tCourse(course, 'continueBtn'))} ${uiIcon('arrowRight', 16)}</button>
        </div>
      `
          : ''
      }
    </section>
  `;
}

function renderGuidebookView(course) {
  const unit = state.guidebookUnit;
  if (!unit) return renderSyllabusView(course);
  const tDir = course.targetLang?.dir === 'rtl' ? 'rtl' : 'ltr';

  return `
    ${renderHudBar(course)}
    <div class="header-bar">
      <div>
        <span class="pill accent">${escapeHtml(unit.cefrLevel || unit._section?.jlptLevel || 'Guidebook')}</span>
        <h1 class="page-title" style="margin-top:6px;">${escapeHtml(unit.title)} — Guidebook</h1>
        <p class="page-sub">${escapeHtml(unit.subtitle || '')}</p>
      </div>
      <button class="btn btn-sm" data-nav="syllabus">← Back to Path</button>
    </div>

    ${unit.lessons
      .map(
        (lesson) => `
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 style="margin:0;">${escapeHtml(lesson.title)}</h3>
          <button class="btn btn-primary btn-sm" data-start-lesson="${escapeHtml(unit.id)}|${escapeHtml(lesson.id)}">${uiIcon('play', 15)} Practice Lesson</button>
        </div>
        ${lesson.grammarNote ? `<div class="grammar-box"><strong>Grammar Tip:</strong> ${escapeHtml(lesson.grammarNote)}</div>` : ''}
        <div style="display:grid;gap:10px;">
          ${lesson.items
            .map(
              (item) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;background:var(--surface-elevated);border:2px solid var(--border);border-radius:14px;">
              <div style="min-width:0;flex:1;">
                <div dir="${tDir}" style="font-size:19px;font-weight:700;">${escapeHtml(item.term)} ${item.reading && item.reading !== item.term ? `<span style="font-size:13px;color:var(--accent-text);font-weight:600;">(${escapeHtml(item.reading)})</span>` : ''}</div>
                ${state.showRomaji && item.transliteration ? `<div style="font-size:13px;color:var(--text-muted);">${escapeHtml(item.transliteration)}</div>` : ''}
                <div style="font-size:14px;font-weight:700;margin-top:2px;">${escapeHtml(item.translation)}</div>
                ${item.example?.term ? `<div dir="${tDir}" style="font-size:13px;color:var(--text-muted);margin-top:4px;">${escapeHtml(item.example.term)} — ${escapeHtml(item.example.translation)}</div>` : ''}
              </div>
              <button class="btn btn-sm" data-speak="${escapeHtml(item.term)}" aria-label="Listen">${uiIcon('volume', 17)}</button>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `
      )
      .join('')}
  `;
}

function renderLessonView(course) {
  const session = state.lessonSession;
  if (!session) return renderSyllabusView(course);
  const tDir = course.targetLang?.dir === 'rtl' ? 'rtl' : 'ltr';
  const sDir = course.sourceLang?.dir === 'rtl' ? 'rtl' : 'ltr';

  if (session.showIntro) {
    return `
      ${renderHudBar(course)}
      <div class="header-bar" dir="${sDir}">
        <div>
          <span class="pill accent">${escapeHtml(session.unit.cefrLevel || 'Lesson')}</span>
          <h1 class="page-title" style="margin-top:6px;">${escapeHtml(session.lesson.title)}</h1>
          <p class="page-sub">${escapeHtml(session.unit.title)} · ${escapeHtml(tCourse(course, 'itemsReady', { n: session.lesson.items.length }))}</p>
        </div>
        <button class="btn btn-sm" data-nav="syllabus">${escapeHtml(tCourse(course, 'backToPath'))}</button>
      </div>

      ${session.lesson.grammarNote ? `<div class="grammar-box" dir="${sDir}"><strong>${escapeHtml(tCourse(course, 'grammarNote'))}:</strong> ${escapeHtml(session.lesson.grammarNote)}</div>` : ''}

      <section class="card">
        <h3 style="margin-top:0;" dir="${sDir}">${escapeHtml(tCourse(course, 'keyVocab'))}</h3>
        <div style="display:grid;gap:10px;margin-bottom:18px;">
          ${session.lesson.items
            .map(
              (item) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;background:var(--surface-elevated);border:2px solid var(--border);border-radius:14px;">
              <div style="min-width:0;flex:1;">
                <div dir="${tDir}" style="font-size:20px;font-weight:700;">${escapeHtml(item.term)} ${item.reading && item.reading !== item.term ? `<span style="font-size:13px;color:var(--accent-text);font-weight:600;">(${escapeHtml(item.reading)})</span>` : ''}</div>
                ${state.showRomaji && item.transliteration ? `<div style="font-size:13px;color:var(--accent-text);">${escapeHtml(item.transliteration)}</div>` : ''}
                <div dir="${sDir}" style="font-size:14px;color:var(--text-muted);">${escapeHtml(item.translation)}</div>
              </div>
              <button class="btn btn-sm" data-speak="${escapeHtml(item.term)}">${uiIcon('volume', 16)} ${escapeHtml(tCourse(course, 'listen'))}</button>
            </div>
          `
            )
            .join('')}
        </div>
        <button class="btn btn-primary" id="begin-drills-btn">${escapeHtml(tCourse(course, 'beginDrills', { n: session.exercises.length }))} ${uiIcon('arrowRight', 18)}</button>
      </section>
    `;
  }

  if (session.index >= session.exercises.length) {
    const accuracy = Math.round((session.correctCount / Math.max(1, session.exercises.length)) * 100);
    const rewards = session.lesson.rewards || {};
    const xpEarned = Number(rewards.xpBonus) > 0 ? Number(rewards.xpBonus) : 25;
    return `
      ${renderHudBar(course)}
      <section class="card" style="text-align:center;padding:34px 24px;" dir="${sDir}">
        <div style="margin-bottom:4px;">${renderMascot('cheer', { size: 122, premium: isPremiumEdition() })}</div>
        <h1 class="page-title">${escapeHtml(tCourse(course, 'lessonComplete'))}</h1>
        <p class="page-sub">${escapeHtml(session.lesson.title)} · ${accuracy}% accuracy · +${xpEarned} XP</p>
        ${
          rewards.badgeTitle || rewards.completionMessage
            ? `
              <div class="reward-badge-card">
                ${rewards.badgeTitle ? `<div style="font-family:var(--font-display);font-size:17px;font-weight:800;color:var(--accent-text);">${escapeHtml(rewards.badgeIcon || '🏅')} ${escapeHtml(rewards.badgeTitle)}</div>` : ''}
                ${rewards.completionMessage ? `<div style="font-size:13px;color:var(--text);">${escapeHtml(rewards.completionMessage)}</div>` : ''}
                ${rewards.bonusHearts ? `<div style="font-size:12px;color:#34d399;font-weight:800;">♥ Hearts Refilled!</div>` : ''}
              </div>
            `
            : ''
        }
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:20px;">
          <button class="btn btn-primary" data-nav="syllabus">${escapeHtml(tCourse(course, 'continuePath'))} ${uiIcon('arrowRight', 18)}</button>
          <button class="btn" data-nav="flashcards">${escapeHtml(tCourse(course, 'reviewFlashcards'))}</button>
        </div>
      </section>
    `;
  }

  const ex = session.exercises[session.index];
  const pct = Math.round((session.index / session.exercises.length) * 100);
  const uiDir = course.uiDir || 'ltr';
  const promptDir = ex.type === 'mc-to-source' || (ex.type === 'word-bank' && ex.direction === 'to-source') || ex.type === 'writing' ? tDir : sDir;
  const optionDir = ex.type === 'mc-to-source' || ex.type === 'audio-pick' || (ex.type === 'word-bank' && ex.direction === 'to-source') ? sDir : tDir;
  const promptLangRole = ex.type === 'mc-to-source' || (ex.type === 'word-bank' && ex.direction === 'to-source') || ex.type === 'writing' ? 'target' : 'source';
  const optionLangRole = ex.type === 'word-bank' && ex.direction === 'to-source' ? 'source' : 'target';

  const renderTappableSentence = (text, role) => {
    const raw = String(text || '').trim();
    if (!raw) return '';
    const parts = raw.split(/\s+/);
    if (parts.length < 2 && ex.type !== 'word-bank') {
      return escapeHtml(raw);
    }
    return parts
      .map((tok) => `<button type="button" class="peek-word-btn" data-peek-word="${escapeHtml(tok)}" data-peek-role="${escapeHtml(role)}">${escapeHtml(tok)}</button>`)
      .join(' ');
  };

  const peek = session.wordPeek;
  const wordPeekHtml = peek
    ? `
      <div class="word-peek-popover" role="dialog" aria-label="Word meaning" dir="${uiDir}">
        <div class="word-peek-head">
          <div class="word-peek-word-row">
            <strong class="word-peek-word" dir="${peek.wordDir || tDir}">${escapeHtml(peek.word)}</strong>
            ${peek.transliteration ? `<span class="word-peek-translit">(${escapeHtml(peek.transliteration)})</span>` : ''}
            ${
              peek.speakText
                ? `<button type="button" class="icon-btn word-peek-audio" data-speak="${escapeHtml(peek.speakText)}" data-speak-locale="${escapeHtml(peek.speakLocale || '')}" title="Pronounce" aria-label="Pronounce">${uiIcon('volume', 15)}</button>`
                : ''
            }
          </div>
          <button type="button" class="icon-btn word-peek-close" id="word-peek-close-btn" aria-label="Close meaning">${uiIcon('x', 15)}</button>
        </div>
        ${
          peek.matched === 'context'
            ? `
              <div class="word-peek-meaning" dir="${peek.meaningDir || sDir}">
                <span class="word-peek-label">Sentence meaning:</span> ${escapeHtml(peek.meaning || '')}
              </div>
              ${
                peek.focusTerm
                  ? `<div class="word-peek-sub">Lesson word: <strong dir="${tDir}">${escapeHtml(peek.focusTerm)}</strong>${peek.focusTransliteration ? ` (${escapeHtml(peek.focusTransliteration)})` : ''} = <strong dir="${sDir}">${escapeHtml(peek.focusMeaning || '')}</strong></div>`
                  : ''
              }
            `
            : `
              <div class="word-peek-meaning" dir="${peek.meaningDir || sDir}">${escapeHtml(peek.meaning || '')}</div>
              ${
                peek.phrase && peek.phrase !== peek.word
                  ? `<div class="word-peek-sub">From phrase: <strong dir="${peek.wordDir || tDir}">${escapeHtml(peek.phrase)}</strong>${peek.phraseTransliteration ? ` (${escapeHtml(peek.phraseTransliteration)})` : ''}</div>`
                  : ''
              }
            `
        }
      </div>
    `
    : '';

  let bodyHtml = '';
  if (ex.type === 'tip') {
    bodyHtml = `
      <div class="grammar-box" style="margin-top:16px;text-align:left;" dir="${uiDir}">
        <div style="font-size:15px;line-height:1.55;">${escapeHtml(ex.tipBody || '')}</div>
        ${ex.tipExample ? `<div style="margin-top:10px;padding-top:10px;border-top:2px solid var(--border);font-weight:800;color:var(--accent-text);">${escapeHtml(ex.tipExample)}</div>` : ''}
      </div>
      <div style="margin-top:18px;display:flex;justify-content:flex-end;">
        <button type="button" class="btn btn-primary" id="tip-continue-btn">Got it, Continue ${uiIcon('arrowRight', 16)}</button>
      </div>
    `;
  } else if (ex.type === 'word-bank') {
    const selectedUids = session.wordBankSelected || [];
    const selectedSet = new Set(selectedUids);
    const tileByUid = new Map((ex.bankTiles || []).map((t) => [t.uid, t]));
    const peekOn = Boolean(session.wbPeekMode);
    bodyHtml = `
      ${
        ex.isExampleSentence && ex.item?.term
          ? `
            <div class="wb-context-pill" dir="${uiDir}">
              <span>Key word:</span>
              <strong dir="${tDir}">${escapeHtml(ex.item.term)}</strong>
              ${ex.item.transliteration ? `<span style="opacity:0.8;">(${escapeHtml(ex.item.transliteration)})</span>` : ''}
              <span>=</span>
              <strong dir="${sDir}">${escapeHtml(ex.item.translation)}</strong>
            </div>
          `
          : ''
      }
      <div class="wb-peek-hint-bar" dir="${uiDir}">
        <span>${peekOn ? 'Tap any word below to view its meaning popup' : 'Tap any underlined word or ? to view its meaning'}</span>
        <button type="button" class="btn btn-sm ${peekOn ? 'btn-primary' : ''}" id="wb-peek-toggle-btn">
          ${peekOn ? '✓ Meanings: ON' : '💡 Word Meanings'}
        </button>
      </div>

      ${wordPeekHtml}

      <div class="word-bank-tray ${selectedUids.length ? 'has-words' : ''}" dir="${optionDir}">
        ${
          selectedUids.length
            ? selectedUids
                .map((uid) => {
                  const tile = tileByUid.get(uid);
                  if (!tile) return '';
                  return `<button type="button" class="word-chip placed" data-wb-remove="${escapeHtml(uid)}" ${session.answered ? 'disabled' : ''}>${escapeHtml(tile.text)}</button>`;
                })
                .join('')
            : `<span class="word-bank-placeholder">Tap words below to build the sentence...</span>`
        }
      </div>

      <div class="word-bank-pool ${peekOn ? 'is-peek-mode' : ''}" dir="${optionDir}">
        ${(ex.bankTiles || [])
          .map(
            (tile) => `
              <span class="word-chip-wrap ${selectedSet.has(tile.uid) ? 'used' : ''}">
                <button type="button" class="word-chip ${selectedSet.has(tile.uid) ? 'used' : ''} ${peekOn ? 'peek-active' : ''}" data-wb-pick="${escapeHtml(tile.uid)}" ${!peekOn && (session.answered || selectedSet.has(tile.uid)) ? 'disabled' : ''}>
                  ${escapeHtml(tile.text)}
                </button>
                ${
                  !peekOn
                    ? `<button type="button" class="word-chip-info" data-wb-peek-tile="${escapeHtml(tile.uid)}" title="View meaning of ${escapeHtml(tile.text)}" aria-label="View meaning of ${escapeHtml(tile.text)}">?</button>`
                    : ''
                }
              </span>
            `
          )
          .join('')}
      </div>

      ${
        !session.answered
          ? `
            <div class="word-bank-actions">
              <button type="button" class="btn btn-sm" id="wb-clear-btn" ${selectedUids.length ? '' : 'disabled'}>Clear</button>
              <button type="button" class="btn btn-primary" id="wb-check-btn" ${selectedUids.length ? '' : 'disabled'}>${escapeHtml(tCourse(course, 'checkAnswer'))}</button>
            </div>
          `
          : ''
      }
    `;
  } else if (ex.type === 'writing') {
    const wGuide = session.lessonDrawGuideMode || ex.guideMode || 'arrows';
    const wGuideLabels = { arrows: 'Arrows', full: 'Guide', faint: 'Faint', off: 'Blank' };
    bodyHtml = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:10px;margin-top:14px;">
        <div class="draw-canvas-wrap ${ex.ruled ? 'wide' : ''}" id="lesson-draw-wrap">
          <canvas id="lesson-draw-canvas"></canvas>
        </div>
        ${
          session.lessonDrawResult && !session.answered
            ? `<div class="draw-feedback ${session.lessonDrawResult.passed ? 'pass' : 'retry'}">${escapeHtml(session.lessonDrawResult.feedback)}</div>`
            : ''
        }
        ${
          !session.answered
            ? `
              <div class="draw-toolbar">
                <button type="button" class="btn btn-sm" id="lesson-draw-undo">↩ Undo</button>
                <button type="button" class="btn btn-sm" id="lesson-draw-clear">🧹 Clear</button>
                <button type="button" class="btn btn-sm" id="lesson-draw-guide">👁 ${escapeHtml(wGuideLabels[wGuide] || 'Guide')}</button>
                <button type="button" class="btn btn-primary btn-sm" id="lesson-draw-check">✓ Check Writing</button>
              </div>
            `
            : ''
        }
      </div>
    `;
  } else if (ex.type === 'type-recall') {
    const sug = ex.suggestions || { chips: [], mode: 'replace', joiner: '' };
    const chips = Array.isArray(sug.chips) ? sug.chips : [];
    const hasRomanization = Boolean(ex.supportsRomanization);
    const targetName = course.targetLang.localizedName || course.targetLang.name;
    const showSug = Boolean(session.showTypeSuggestions);
    bodyHtml = `
      <form id="type-answer-form" class="type-answer-form">
        <div class="type-answer-row">
          <input class="input" id="type-answer-input" dir="${tDir}" placeholder="${escapeHtml(tCourse(course, 'typePlaceholder', { lang: targetName }))}" value="${escapeHtml(session.typedValue)}" ${session.answered ? 'disabled' : ''} autocomplete="off" />
          ${!session.answered ? `<button class="btn btn-primary" type="submit">${escapeHtml(tCourse(course, 'checkAnswer'))}</button>` : ''}
        </div>
        ${
          hasRomanization && !session.answered
            ? `<div class="type-helper-note" dir="${uiDir}">You can type in ${escapeHtml(targetName)} script or romanization (Latin letters).</div>`
            : ''
        }
        ${
          !session.answered && chips.length
            ? `
              <div class="type-suggestions-bar">
                <button type="button" class="btn btn-sm type-sug-toggle" id="type-sug-toggle-btn" aria-expanded="${showSug ? 'true' : 'false'}">
                  ${showSug ? 'Hide suggestions' : '💡 Show suggestions'}
                </button>
                ${
                  showSug
                    ? `<button type="button" class="btn btn-sm" id="type-sug-clear-btn">Clear</button>`
                    : ''
                }
              </div>
              ${
                showSug
                  ? `
                    <div class="type-suggestions-panel">
                      <div class="word-bank-pool type-sug-pool" dir="${tDir}">
                        ${chips.map((chip) => `<button type="button" class="word-chip type-sug-chip" data-type-chip="${escapeHtml(chip)}">${escapeHtml(chip)}</button>`).join('')}
                      </div>
                      ${hasRomanization && ex.promptHint && ex.promptHint !== ex.item?.term ? `<div class="type-romaji-hint" dir="ltr">Romanization: <strong>${escapeHtml(ex.promptHint)}</strong></div>` : ''}
                    </div>
                  `
                  : ''
              }
            `
            : ''
        }
      </form>
    `;
  } else {
    bodyHtml = `
      <div class="options-grid">
        ${ex.options
          .map((opt) => {
            let cls = 'option-btn';
            if (session.answered) {
              if (opt.id === ex.correctId) cls += ' correct';
              else if (opt.id === session.selectedId) cls += ' wrong';
            }
            return `
            <button class="${cls}" dir="${optionDir}" data-option-id="${escapeHtml(opt.id)}" ${session.answered ? 'disabled' : ''}>
              <span>${escapeHtml(opt.label)}</span>
              ${state.showRomaji && opt.sub ? `<span class="option-sub">${escapeHtml(opt.sub)}</span>` : ''}
            </button>
          `;
          })
          .join('')}
      </div>
    `;
  }

  return `
    <div class="drill-topbar">
      <button class="icon-btn drill-exit-btn" data-exit-lesson-confirm="true" title="Exit" aria-label="Exit">${uiIcon('x', 18)}</button>
      <div class="progress-track drill-progress"><div class="progress-fill" style="width:${pct}%"></div></div>
      <button type="button" class="icon-btn" data-open-feedback="true" title="Report bug or suggestion" aria-label="Report bug or suggestion">${uiIcon('bug', 17)}</button>
      <span class="hud-chip" style="color:#f43f5e;">${uiIcon('heart', 16)} ${state.progress.chillMode ? '∞' : `${state.progress.hearts}/5`}</span>
    </div>
    <div class="drill-meta-line" dir="${uiDir}">
      <span>${escapeHtml(session.lesson.title)}</span>
      <span>${escapeHtml(tCourse(course, 'exerciseOf', { i: session.index + 1, n: session.exercises.length }))}</span>
    </div>

    <section class="card drill-card">
      <div class="drill-prompt-head">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span class="pill" dir="${uiDir}">${escapeHtml(ex.promptLabel)}</span>
          ${ex.repTotal > 1 ? `<span class="pill accent">Rep ${ex.repIndex}/${ex.repTotal}</span>` : ''}
        </div>
        ${
          ex.type === 'mc-to-source' || ex.type === 'word-bank' || ex.type === 'writing'
            ? `<button class="btn btn-sm" data-speak="${escapeHtml(ex.speakValue || ex.item.term)}">${uiIcon('volume', 16)} ${escapeHtml(tCourse(course, 'audio'))}</button>`
            : ''
        }
      </div>

      ${
        ex.type === 'audio-pick'
          ? `
            <div class="lesson-audio-hero">
              <button type="button" class="lesson-audio-hero-btn" data-speak="${escapeHtml(ex.promptMain)}" aria-label="Play audio">${uiIcon('volume', 30)}</button>
              <span style="font-size:12px;color:var(--text-muted);">Tap to listen carefully</span>
            </div>
          `
          : `
            <div class="prompt-main" dir="${promptDir}">${ex.type === 'word-bank' ? renderTappableSentence(ex.promptMain, promptLangRole) : escapeHtml(ex.promptMain)}</div>
            ${ex.promptSub ? `<div class="prompt-sub" dir="${promptDir}">${escapeHtml(ex.promptSub)}</div>` : ''}
            ${state.showRomaji && (ex.type === 'mc-to-source' || ex.type === 'word-bank' || ex.type === 'writing') && ex.promptHint ? `<div class="prompt-hint">${escapeHtml(ex.promptHint)}</div>` : ''}
          `
      }

      ${ex.type !== 'word-bank' ? wordPeekHtml : ''}
      ${bodyHtml}

      ${
        session.answered
          ? `
        <div id="drill-feedback-box" class="drill-feedback ${session.wasCorrect ? 'is-correct' : 'is-wrong'}" dir="${uiDir}">
          <div class="drill-feedback-row">
            <span class="drill-feedback-mascot">${renderMascot(session.wasCorrect ? 'cheer' : 'thinking', { size: 46, premium: isPremiumEdition() })}</span>
            <div class="drill-feedback-text">
              <div class="drill-feedback-main">
                ${
                  ex.type === 'word-bank'
                    ? `<span dir="${optionDir}">${escapeHtml(ex.expectedDisplay)}</span>`
                    : `<span dir="${tDir}">${escapeHtml(ex.item.term)}</span> ${ex.item.transliteration ? `<span style="opacity:0.8;">(${escapeHtml(ex.item.transliteration)})</span>` : ''} — <span dir="${sDir}">${escapeHtml(ex.item.translation)}</span>`
                }
              </div>
            </div>
          </div>
          <button class="btn ${session.wasCorrect ? 'btn-success' : 'btn-danger'} btn-sm" id="next-exercise-btn">${escapeHtml(tCourse(course, 'continueBtn'))} ${uiIcon('arrowRight', 16)}</button>
        </div>
      `
          : ''
      }
    </section>
  `;
}

function renderFlashcardsView(course) {
  const { queue, index, flipped } = state.flashcardSession;
  const item = queue[index];

  if (!item) {
    return `
      ${renderHudBar(course)}
      <div class="header-bar">
        <div>
          <h1 class="page-title">${escapeHtml(tCourse(course, 'reviewFlashcards'))}</h1>
          <p class="page-sub">${escapeHtml(course.title)}</p>
        </div>
      </div>
      <section class="card" style="text-align:center;padding:32px 24px;">
        <div style="margin-bottom:6px;">${renderMascot('sleepy', { size: 112, premium: isPremiumEdition() })}</div>
        <h2>Review Session Complete</h2>
        <p class="page-sub">All queued flashcards reviewed and scheduled by permanent item ID.</p>
        <div style="margin-top:18px;">
          <button class="btn btn-primary" id="restart-flashcards-btn">Review Full Deck</button>
        </div>
      </section>
    `;
  }

  const tDir = course.targetLang?.dir === 'rtl' ? 'rtl' : 'ltr';
  const sDir = course.sourceLang?.dir === 'rtl' ? 'rtl' : 'ltr';

  return `
    ${renderHudBar(course)}
    <div class="header-bar">
      <div>
        <h1 class="page-title">${escapeHtml(tCourse(course, 'reviewFlashcards'))}</h1>
        <p class="page-sub">${index + 1} / ${queue.length} · Tap card to flip · Swipe left or right</p>
      </div>
    </div>

    <div class="flashcard-deck-wrap">
      <div class="flashcard-swipe-wrap" id="flashcard-swipe-wrap">
        <div class="flashcard-swipe-badge right" id="swipe-badge-right">← Prev</div>
        <div class="flashcard-swipe-badge left" id="swipe-badge-left">Next →</div>

        <div class="flashcard-stage">
          <div class="flashcard-3d ${flipped ? 'is-flipped' : ''}" id="flashcard-box" role="button" tabindex="0" aria-label="Flip flashcard">
            <div class="flashcard-face flashcard-front">
              <button type="button" class="flashcard-audio-btn" data-speak="${escapeHtml(item.term)}" aria-label="${escapeHtml(tCourse(course, 'pronounce'))}">
                ${uiIcon('volume', 16)} <span>${escapeHtml(tCourse(course, 'pronounce'))}</span>
              </button>
              <div class="prompt-main" dir="${tDir}">${escapeHtml(item.term)}</div>
              ${item.reading && item.reading !== item.term ? `<div class="prompt-sub" dir="${tDir}">${escapeHtml(item.reading)}</div>` : ''}
              ${state.showRomaji && item.transliteration ? `<div class="prompt-hint">${escapeHtml(item.transliteration)}</div>` : ''}
              <div class="flashcard-tap-hint">${uiIcon('rotate', 15)} ${escapeHtml(tCourse(course, 'tapToFlip'))}</div>
            </div>

            <div class="flashcard-face flashcard-back">
              <button type="button" class="flashcard-audio-btn" data-speak="${escapeHtml(item.term)}" aria-label="${escapeHtml(tCourse(course, 'pronounce'))}">
                ${uiIcon('volume', 16)} <span>${escapeHtml(tCourse(course, 'pronounce'))}</span>
              </button>
              <div class="flashcard-answer" dir="${sDir}">${escapeHtml(item.translation)}</div>
              <div class="flashcard-term-recap" dir="${tDir}">
                ${escapeHtml(item.term)}${state.showRomaji && item.transliteration ? ` · <span>${escapeHtml(item.transliteration)}</span>` : ''}
              </div>
              ${
                item.example && (item.example.term || item.example.translation)
                  ? `<div class="flashcard-example">
                      ${item.example.term ? `<div dir="${tDir}" style="font-weight:700;color:var(--text);">${escapeHtml(item.example.term)}</div>` : ''}
                      ${state.showRomaji && item.example.transliteration ? `<div style="color:var(--accent-text);font-size:12px;">${escapeHtml(item.example.transliteration)}</div>` : ''}
                      ${item.example.translation ? `<div dir="${sDir}">${escapeHtml(item.example.translation)}</div>` : ''}
                    </div>`
                  : ''
              }
              <div class="flashcard-tap-hint">${uiIcon('rotate', 15)} ${escapeHtml(tCourse(course, 'tapToFlipBack'))}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="flashcard-swipe-actions">
        <button type="button" class="swipe-act-btn left" id="flashcard-swipe-left-btn" ${index <= 0 ? 'disabled' : ''}>${uiIcon('arrowLeft', 16)} Prev</button>
        <button type="button" class="swipe-act-btn" id="flashcard-flip-btn" aria-label="Flip card">${uiIcon('rotate', 16)}</button>
        <button type="button" class="swipe-act-btn right" id="flashcard-swipe-right-btn">Next ${uiIcon('arrowRight', 16)}</button>
      </div>
      <div class="flashcard-swipe-hint-row">
        <span>← Swipe left for next</span>
        <span>Swipe right for previous →</span>
      </div>
    </div>
  `;
}

function renderStudioView(course) {
  const allUnits = getAllUnits(course);
  const matrixLangs = getMatrixLanguages();
  const pairCount = matrixLangs.length * Math.max(matrixLangs.length - 1, 0);
  const repoUrl = `https://github.com/${state.syncSettings.githubRepo}/tree/${state.syncSettings.githubBranch}/courses`;
  const guideUrl = `https://github.com/${state.syncSettings.githubRepo}/blob/${state.syncSettings.githubBranch}/CONTRIBUTING_COURSES.md`;
  const standaloneCatalog = state.catalogEntries || [];

  return `
    ${renderHudBar(course)}
    <div class="header-bar">
      <div>
        <h1 class="page-title">Course Studio</h1>
        <p class="page-sub">Sync community languages &amp; courses live from GitHub, draft custom courses, or export open JSON for PRs.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-sm" data-nav="settings">← Back to Settings</button>
        <button class="btn btn-sm" data-open-course-info="${escapeHtml(course.id)}">${uiIcon('star', 15)} Rate &amp; Reviews</button>
        <button class="btn btn-sm" data-share-course="${escapeHtml(course.id)}">${uiIcon('share', 15)} Share Course</button>
        <button class="btn btn-sm" id="export-course-btn">${uiIcon('download', 15)} Export Current JSON</button>
      </div>
    </div>

    ${state.studioMessage ? `<div class="grammar-box">${escapeHtml(state.studioMessage)}</div>` : ''}

    ${(() => {
      const meta = getCourseMeta(course);
      const rSum = getCourseRatingSummary(course.id);
      return `
        <section class="card" style="padding:14px 16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12px;font-weight:800;color:var(--accent-text);text-transform:uppercase;letter-spacing:0.04em;">Active Course · Share &amp; Community</div>
              <div style="font-weight:800;font-size:16px;margin-top:2px;">${escapeHtml(course.title)}</div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">
                Author: <strong>${escapeHtml(meta.author)}</strong>
                · Rating: <strong>${rSum.count ? `★ ${rSum.average.toFixed(1)} (${rSum.count})` : 'No ratings yet'}</strong>
              </div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:6px;word-break:break-all;">
                Share link: <code style="color:var(--accent-text);">${escapeHtml(meta.shareUrl)}</code>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-share-course="${escapeHtml(course.id)}">${uiIcon('copy', 14)} Copy Share Link</button>
              <button type="button" class="btn btn-sm" data-open-external="${escapeHtml(meta.discordChannelUrl)}">${uiIcon('discord', 15)} ${meta.hasDedicatedDiscord ? 'Course Channel' : 'Discord'}</button>
            </div>
          </div>
        </section>
      `;
    })()}

    <section class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;">${uiIcon('globe', 20)} GitHub Community Languages &amp; Courses</h3>
          <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">
            Syncs <code>courses/matrix/syllabus.json</code> (${matrixLangs.length} languages · ${pairCount} pairs) and standalone courses in <code>courses/registry.json</code> directly from GitHub.
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" id="sync-github-catalog-btn" ${state.catalogLoading ? 'disabled' : ''}>
            ${uiIcon('refresh', 15)} ${state.catalogLoading ? 'Syncing...' : 'Sync from GitHub'}
          </button>
          <a class="btn btn-sm" href="${escapeHtml(guideUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${uiIcon('book', 15)} Contribution Guide ↗</a>
          <a class="btn btn-sm" href="${escapeHtml(repoUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${uiIcon('github', 15)} GitHub ↗</a>
          <a class="btn btn-sm" href="${escapeHtml(APP_CONFIG.discordUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${uiIcon('discord', 15)} Discord ↗</a>
        </div>
      </div>

      <form id="github-repo-form" class="form-grid" style="margin-bottom:12px;">
        <div>
          <label class="field-label">GitHub Repository (owner/repo)</label>
          <input class="input" name="githubRepo" value="${escapeHtml(state.syncSettings.githubRepo)}" placeholder="mahesh-labs/polygot" required />
        </div>
        <div>
          <label class="field-label">Branch</label>
          <input class="input" name="githubBranch" value="${escapeHtml(state.syncSettings.githubBranch)}" placeholder="main" required />
        </div>
        <div style="display:flex;align-items:flex-end;">
          <button class="btn btn-sm" type="submit">Save Repo Source</button>
        </div>
      </form>

      ${state.catalogStatus ? `<div style="font-size:13px;color:var(--accent-text);margin-bottom:12px;font-weight:700;">${escapeHtml(state.catalogStatus)}</div>` : ''}

      <div style="margin-bottom:14px;">
        <div class="field-label" style="margin-bottom:8px;">Universal Matrix Languages (${matrixLangs.length} languages · ${pairCount} any-to-any pairs)</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          ${matrixLangs
            .map(
              (l) => `
              <span class="pill" style="display:inline-flex;align-items:center;gap:6px;">
                <strong style="color:var(--accent-text);">${escapeHtml(l.icon?.glyph || l.code.toUpperCase())}</strong>
                ${escapeHtml(l.name)} <span style="opacity:0.75;">(${escapeHtml(l.nativeName)})</span>
              </span>
            `
            )
            .join('')}
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:8px;">
          Enroll in any of the ${pairCount} pairs anytime: <button type="button" class="btn btn-sm" data-open-add-course="true" style="padding:3px 9px;font-size:12px;margin-left:4px;">${uiIcon('plus', 13)} Add Course</button>
        </div>
      </div>

      ${
        standaloneCatalog.length
          ? `
        <div class="field-label" style="margin-bottom:8px;">Community Standalone Courses (${standaloneCatalog.length})</div>
        <div style="display:grid;gap:10px;">
          ${standaloneCatalog
            .map((entry) => {
              const installed = state.courses.find((c) => c.id === entry.id);
              const hasUpdate = installed && entry.version && installed.version && installed.version !== entry.version;
              const badge = !installed
                ? 'Available on GitHub'
                : hasUpdate
                  ? `Update: v${entry.version}`
                  : installed._source === 'github'
                    ? `Synced v${installed.version || entry.version}`
                    : `Installed v${installed.version || entry.version}`;
              return `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px;border-radius:12px;background:var(--surface-elevated);border:2px solid var(--border);">
                <div>
                  <div style="font-weight:700;font-size:14px;">${escapeHtml(entry.title || entry.id)} ${entry.nativeName ? `<span style="color:var(--accent-text);font-weight:600;">(${escapeHtml(entry.nativeName)})</span>` : ''}</div>
                  <div style="font-size:12px;color:var(--text-muted);">
                    ${entry.author ? `by <strong>${escapeHtml(entry.author)}</strong> · ` : ''}<code>${escapeHtml(entry.path)}</code>${entry.items ? ` · ${entry.items} items` : ''} · ${escapeHtml(badge)}
                  </div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button class="btn btn-sm" data-open-course-info="${escapeHtml(entry.id)}" title="Ratings, reviews &amp; Discord">${uiIcon('star', 14)}</button>
                  <button class="btn btn-sm" data-share-course="${escapeHtml(entry.id)}" title="Copy share link">${uiIcon('share', 14)}</button>
                  ${installed ? `<button class="btn btn-sm" data-switch-course="${escapeHtml(entry.id)}">Open</button>` : ''}
                  <button class="btn btn-primary btn-sm" data-install-github="${escapeHtml(entry.id)}" ${state.catalogLoading ? 'disabled' : ''}>
                    ${uiIcon('download', 14)} ${installed ? (hasUpdate ? 'Update' : 'Pull Latest') : 'Install'}
                  </button>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      `
          : `<div style="font-size:13px;color:var(--text-muted);padding:10px 12px;border-radius:12px;background:var(--surface-elevated);border:2px solid var(--border);">
              No extra standalone courses in <code>courses/registry.json</code> yet — all ${matrixLangs.length} core languages live in the unified Universal Matrix. Want to add a new language or specialized course? See <strong>CONTRIBUTING_COURSES.md</strong>!
            </div>`
      }
    </section>

    <section class="card">
      <h3 style="margin-top:0;">Add a New Language Course (Local Draft)</h3>
      <form id="create-course-form">
        <div class="form-grid">
          <div>
            <label class="field-label">Course ID (e.g. en-ko, en-fr)</label>
            <input class="input" name="id" placeholder="en-ko" required />
          </div>
          <div>
            <label class="field-label">Target Language Name</label>
            <input class="input" name="targetName" placeholder="Korean" required />
          </div>
          <div>
            <label class="field-label">Native Script Name</label>
            <input class="input" name="nativeName" placeholder="한국어" />
          </div>
          <div>
            <label class="field-label">Speech Locale (BCP-47)</label>
            <input class="input" name="speechLocale" placeholder="ko-KR" required />
          </div>
          <div>
            <label class="field-label">Author Name</label>
            <input class="input" name="author" value="${escapeHtml(getDisplayName() !== 'Learner' ? getDisplayName() : '')}" placeholder="Your name or @github" />
          </div>
          <div>
            <label class="field-label">Author Profile URL (optional)</label>
            <input class="input" name="authorUrl" placeholder="https://github.com/yourname" />
          </div>
          <div style="grid-column:1 / -1;">
            <label class="field-label">Linked Discord Channel URL (optional)</label>
            <input class="input" name="discordChannelUrl" placeholder="https://discord.com/channels/... (defaults to Polygot Discord)" />
          </div>
        </div>
        <button class="btn btn-primary btn-sm" type="submit">+ Create Course</button>
      </form>
    </section>

    <section class="card">
      <h3 style="margin-top:0;">Add Item to "${escapeHtml(course.title)}"</h3>
      <form id="add-item-form">
        <div class="form-grid">
          <div>
            <label class="field-label">Target Lesson</label>
            ${renderCustomSelect({
              id: 'studio-lesson-ref',
              name: 'lessonRef',
              className: 'level-select studio-lesson-select',
              ariaLabel: 'Target Lesson',
              value: `${allUnits[0]?.id || ''}|${allUnits[0]?.lessons?.[0]?.id || ''}`,
              options: allUnits.flatMap((u) =>
                u.lessons.map((l) => ({
                  value: `${u.id}|${l.id}`,
                  label: `[${u._section.jlptLevel}] ${u.title} — ${l.title}`
                }))
              )
            })}
          </div>
          <div>
            <label class="field-label">Term (Target Script)</label>
            <input class="input" name="term" placeholder="ありがとう" required />
          </div>
          <div>
            <label class="field-label">Transliteration / Guide</label>
            <input class="input" name="transliteration" placeholder="arigatou" />
          </div>
          <div>
            <label class="field-label">English Translation</label>
            <input class="input" name="translation" placeholder="Thank you" required />
          </div>
        </div>
        <button class="btn btn-primary btn-sm" type="submit">+ Add Item to Syllabus</button>
      </form>
    </section>

    <section class="card">
      <h3 style="margin-top:0;">Import Course JSON</h3>
      <textarea id="import-json-text" rows="5" placeholder='Paste a valid Polygot course JSON object here...'></textarea>
      <div style="margin-top:10px;">
        <button class="btn btn-sm" id="import-course-btn">Import JSON Course</button>
      </div>
    </section>
  `;
}

function renderProfileView(course) {
  const googleSession = getGoogleSession();
  const displayName = getDisplayName();
  const completedLessonsCount = Object.keys(state.progress.completedLessons || {}).length;
  const enrolledCourses = getEnrolledCourses();
  const totalLessonsAll = enrolledCourses.reduce((sum, c) => sum + getOrderedLessons(c).length, 0);
  const srsCount = Object.keys(state.srs || {}).length;
  const masteredChars = Object.values(state.progress.charMastery || {}).filter((v) => v >= 3).length;
  const goalXp = Number(state.profile.dailyGoalXp) || 50;
  const activeAppIcon = getAppIconPreset(state.profile.appIcon);
  const selectedPreset = !state.profile.avatarDataUrl ? findPresetByGlyph(state.profile.avatarEmoji) : null;
  const tab = state.profileTab || 'courses';

  const roleInfo = resolveUserRoles(googleSession?.user || getRememberedGoogleUser() || null, getSavedCreatorHandle());
  const rolePillClass =
    roleInfo.primaryRole === 'admin'
      ? 'role-pill-admin'
      : roleInfo.primaryRole === 'professor'
        ? 'role-pill-professor'
        : roleInfo.primaryRole === 'tester'
          ? 'role-pill-tester'
          : '';

  const cal = buildXpCalendarData(state.progress.xpHistory || {}, goalXp, 20);
  const monthCal = buildMonthCalendarData(
    state.progress.xpHistory || {},
    goalXp,
    state.xpCalYear,
    state.xpCalMonth
  );
  const selectedIso = state.xpCalSelectedIso || cal.todayIso;
  const selectedDayInfo = (() => {
    const fromMonth = monthCal.days.find((d) => d.iso === selectedIso);
    if (fromMonth) return { label: fromMonth.fullLabel, xp: fromMonth.xp, goalMet: fromMonth.goalMet, isToday: fromMonth.isToday };
    for (const col of cal.columns) {
      const hit = col.days.find((d) => d.iso === selectedIso);
      if (hit) return { label: hit.label, xp: hit.xp, goalMet: hit.goalMet, isToday: hit.isToday };
    }
    const rawXp = Math.max(0, Number((state.progress.xpHistory || {})[selectedIso]) || 0);
    return { label: selectedIso, xp: rawXp, goalMet: rawXp >= goalXp, isToday: selectedIso === cal.todayIso };
  })();
  const calMode = state.xpCalMode === 'heatmap' ? 'heatmap' : 'month';
  const todayGoalPct = Math.min(100, Math.round((cal.todayXp / Math.max(1, goalXp)) * 100));
  const bestStreak = Math.max(Number(state.progress.bestStreak) || 1, Number(state.progress.streak) || 1);
  const studySeconds = Math.max(0, Number(state.progress.studySeconds) || 0);
  const ach = computeAchievements({
    xp: state.progress.xp || 0,
    streak: state.progress.streak || 0,
    bestStreak,
    studySeconds,
    completedLessons: completedLessonsCount,
    masteredChars,
    srsCount,
    enrolledCount: enrolledCourses.length,
    activeDays: cal.activeDays,
    joinedDiscord: Boolean(state.progress.joinedDiscord),
    reportedFeedback: Boolean(state.progress.reportedFeedback),
    widgetAdded: Boolean(state.progress.widgetAdded || isHomeWidgetAdded())
  });
  const customBadges = Array.isArray(state.progress.earnedBadges) ? state.progress.earnedBadges : [];
  const activeAchCat = state.achievementFilter || 'all';
  const visibleAchCategories =
    activeAchCat === 'all'
      ? ach.categories
      : ach.categories.filter((cat) => cat.id === activeAchCat);

  return `
    ${renderHudBar(course)}
    <div class="header-bar">
      <div>
        <h1 class="page-title">Profile</h1>
      </div>
      <button class="btn btn-sm" data-nav="settings">${uiIcon('settings', 17)} Settings</button>
    </div>

    ${state.profileMessage ? `<div class="grammar-box">${escapeHtml(state.profileMessage)}</div>` : ''}

    <section class="card" style="padding:18px;">
      <div class="profile-hero-compact">
        <div style="display:flex;align-items:center;gap:14px;min-width:0;flex:1;">
          <div class="avatar-upload-wrap">
            ${renderAvatarMarkup('lg')}
            <button type="button" class="avatar-cam-btn" id="profile-avatar-upload-btn" title="Upload custom profile picture" aria-label="Upload custom profile picture">${uiIcon('camera', 16)}</button>
            <input type="file" id="profile-avatar-input" accept="image/*" style="display:none;" />
          </div>
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <h2 style="margin:0;font-size:21px;font-weight:700;">${escapeHtml(displayName)}</h2>
              <span class="pill ${rolePillClass}" style="font-size:11px;padding:2px 8px;">${escapeHtml(roleInfo.primaryLabel)}</span>
              <span class="pill accent" style="font-size:11px;padding:2px 8px;">${googleSession ? `${uiIcon('cloud', 13)} Synced` : 'Offline'}</span>
            </div>
            ${state.profile.bio ? `<div style="font-size:13px;color:var(--text-muted);margin-top:4px;">${escapeHtml(state.profile.bio)}</div>` : ''}
            <div style="margin-top:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-bottom:4px;">
                <span style="color:var(--text-muted);">Today's XP Goal</span>
                <strong style="color:${cal.todayXp >= goalXp ? '#34d399' : 'var(--accent-text)'};">${cal.todayXp} / ${goalXp} XP ${cal.todayXp >= goalXp ? '✓' : ''}</strong>
              </div>
              <div class="mini-progress-track" style="height:8px;">
                <div class="mini-progress-fill" style="width:${todayGoalPct}%;${cal.todayXp >= goalXp ? 'background:#34d399;' : ''}"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="section-tabs" role="tablist" aria-label="Profile sections">
      <button type="button" role="tab" aria-selected="${tab === 'courses'}" class="section-tab-btn ${tab === 'courses' ? 'active' : ''}" data-profile-tab="courses">${uiIcon('zap', 15)} Dashboard</button>
      <button type="button" role="tab" aria-selected="${tab === 'achievements'}" class="section-tab-btn ${tab === 'achievements' ? 'active' : ''}" data-profile-tab="achievements">${uiIcon('trophy', 15)} Achievements (${ach.unlockedCount + customBadges.length})</button>
      <button type="button" role="tab" aria-selected="${tab === 'customize'}" class="section-tab-btn ${tab === 'customize' ? 'active' : ''}" data-profile-tab="customize">${uiIcon('palette', 15)} Icon &amp; Avatar</button>
      <button type="button" role="tab" aria-selected="${tab === 'edit'}" class="section-tab-btn ${tab === 'edit' ? 'active' : ''}" data-profile-tab="edit">${uiIcon('user', 15)} Edit Details</button>
    </div>

    ${
      tab === 'courses'
        ? `
          <div class="profile-stats-compact">
            <div class="stat-card">
              <div class="stat-card-label">Streak (Best ${bestStreak}d)</div>
              <div class="stat-card-value" style="color:#f97316;">${uiIcon('flame', 19)} ${state.progress.streak}d</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">Total XP (7d: +${cal.last7Xp})</div>
              <div class="stat-card-value" style="color:#eab308;">${uiIcon('zap', 19)} ${state.progress.xp}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">Lessons Done</div>
              <div class="stat-card-value">${completedLessonsCount}/${totalLessonsAll}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">Study Time</div>
              <div class="stat-card-value" style="color:#38bdf8;">${formatStudyDuration(studySeconds)}</div>
            </div>
          </div>

          <section class="card xp-cal-card" id="profile-xp-calendar">
            <div class="xp-cal-header">
              <div>
                <h3 style="margin:0;display:flex;align-items:center;gap:7px;">${uiIcon('flame', 19)} XP Activity Calendar</h3>
                <div class="xp-cal-subtitle">
                  Track your daily study rhythm, monthly XP milestones &amp; consistency
                </div>
              </div>
              <div class="xp-cal-mode-switch" role="tablist" aria-label="Calendar view mode">
                <button type="button" role="tab" aria-selected="${calMode === 'month'}" class="xp-cal-mode-btn ${calMode === 'month' ? 'active' : ''}" data-cal-mode="month">Calendar</button>
                <button type="button" role="tab" aria-selected="${calMode === 'heatmap'}" class="xp-cal-mode-btn ${calMode === 'heatmap' ? 'active' : ''}" data-cal-mode="heatmap">Heatmap</button>
              </div>
            </div>

            <div class="xp-cal-kpis">
              <div class="xp-cal-kpi">
                <div class="xp-cal-kpi-top">
                  <span class="xp-cal-kpi-label">Today</span>
                  <span class="xp-cal-kpi-badge ${cal.todayXp >= goalXp ? 'is-done' : ''}">${todayGoalPct}%</span>
                </div>
                <div class="xp-cal-kpi-val">${cal.todayXp} <small>/ ${goalXp} XP</small></div>
                <div class="xp-cal-kpi-bar"><span style="width:${todayGoalPct}%;"></span></div>
              </div>

              <div class="xp-cal-kpi">
                <div class="xp-cal-kpi-top">
                  <span class="xp-cal-kpi-label">${escapeHtml(monthCal.shortMonthLabel)} XP</span>
                  <span class="xp-cal-kpi-badge">${monthCal.monthActiveDays}d active</span>
                </div>
                <div class="xp-cal-kpi-val">${monthCal.monthXp} <small>XP</small></div>
                <div class="xp-cal-kpi-sub">${monthCal.monthGoalDays} goal day${monthCal.monthGoalDays === 1 ? '' : 's'} reached</div>
              </div>

              <div class="xp-cal-kpi">
                <div class="xp-cal-kpi-top">
                  <span class="xp-cal-kpi-label">Best Day</span>
                  <span class="xp-cal-kpi-badge">Record</span>
                </div>
                <div class="xp-cal-kpi-val">${cal.maxDayXp} <small>XP</small></div>
                <div class="xp-cal-kpi-sub">${cal.activeDays} active day${cal.activeDays === 1 ? '' : 's'} (20w)</div>
              </div>

              <div class="xp-cal-kpi xp-cal-kpi-rhythm">
                <div class="xp-cal-kpi-top">
                  <span class="xp-cal-kpi-label">7-Day Rhythm</span>
                  <span class="xp-cal-kpi-badge">+${cal.last7Xp} XP</span>
                </div>
                <div class="xp-cal-rhythm-bars" aria-label="Last 7 days XP rhythm">
                  ${cal.last7Days
                    .map(
                      (d) => `
                        <button
                          type="button"
                          class="xp-cal-rhythm-col ${d.isToday ? 'is-today' : ''} ${d.iso === selectedIso ? 'is-selected' : ''}"
                          data-cal-select="${escapeHtml(d.iso)}"
                          title="${escapeHtml(d.dowLabel)}: ${d.xp} XP"
                        >
                          <span class="xp-cal-rhythm-track">
                            <span class="xp-cal-rhythm-fill lvl-${d.level}" style="height:${d.xp > 0 ? Math.max(18, d.pct) : 8}%;"></span>
                          </span>
                          <span class="xp-cal-rhythm-dow">${escapeHtml(d.shortDow)}</span>
                        </button>
                      `
                    )
                    .join('')}
                </div>
              </div>
            </div>

            ${
              calMode === 'month'
                ? `
                  <div class="xp-cal-month-shell">
                    <div class="xp-cal-month-toolbar">
                      <button type="button" class="xp-cal-nav-btn" data-cal-nav="prev" aria-label="Previous month">‹</button>
                      <div class="xp-cal-month-heading">
                        <span class="xp-cal-month-title">${escapeHtml(monthCal.monthLabel)}</span>
                        ${!monthCal.isCurrentMonth ? `<button type="button" class="xp-cal-today-btn" data-cal-nav="today">Today</button>` : `<span class="xp-cal-current-pill">Current Month</span>`}
                      </div>
                      <button type="button" class="xp-cal-nav-btn" data-cal-nav="next" aria-label="Next month" ${monthCal.canGoNext ? '' : 'disabled'}>›</button>
                    </div>

                    <div class="xp-cal-weekdays" aria-hidden="true">
                      <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
                    </div>

                    <div class="xp-cal-month-grid">
                      ${monthCal.days
                        .map(
                          (day) => `
                            <button
                              type="button"
                              class="xp-cal-day-tile lvl-${day.inMonth ? day.level : 0} ${day.inMonth ? '' : 'is-outside'} ${day.isToday ? 'is-today' : ''} ${day.isFuture ? 'is-future' : ''} ${day.iso === selectedIso ? 'is-selected' : ''}"
                              data-cal-select="${escapeHtml(day.iso)}"
                              title="${escapeHtml(day.fullLabel)}: ${day.xp} XP"
                              aria-label="${escapeHtml(day.fullLabel)}: ${day.xp} XP"
                              ${day.isFuture || !day.inMonth ? 'disabled' : ''}
                            >
                              <span class="xp-cal-day-num">${day.dayNum}</span>
                              ${
                                day.inMonth && day.xp > 0
                                  ? `<span class="xp-cal-day-xp">${day.goalMet ? '★ ' : ''}+${day.xp}</span>`
                                  : day.isToday
                                    ? `<span class="xp-cal-day-dot" aria-label="Today">Today</span>`
                                    : `<span class="xp-cal-day-empty" aria-hidden="true"></span>`
                              }
                            </button>
                          `
                        )
                        .join('')}
                    </div>
                  </div>
                `
                : `
                  <div class="xp-cal-heatmap-tray">
                    <div class="xp-cal-scroll">
                      <div class="xp-cal-grid">
                        <div class="xp-cal-dow-col" aria-hidden="true">
                          <span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span>
                        </div>
                        ${cal.columns
                          .map(
                            (col) => `
                              <div class="xp-cal-week">
                                <div class="xp-cal-month">${escapeHtml(col.monthLabel)}</div>
                                ${col.days
                                  .map(
                                    (day) => `
                                      <button
                                        type="button"
                                        class="xp-cal-cell lvl-${day.level} ${day.isToday ? 'is-today' : ''} ${day.isFuture ? 'is-future' : ''} ${day.iso === selectedIso ? 'is-selected' : ''}"
                                        data-cal-select="${escapeHtml(day.iso)}"
                                        title="${escapeHtml(day.label)}: ${day.xp} XP"
                                        aria-label="${escapeHtml(day.label)}: ${day.xp} XP"
                                        ${day.isFuture ? 'disabled' : ''}
                                      ></button>
                                    `
                                  )
                                  .join('')}
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    </div>
                  </div>
                `
            }

            <div class="xp-cal-footer">
              <div class="xp-cal-inspector" id="xp-cal-selected-label">
                <span class="xp-cal-inspector-dot ${selectedDayInfo.xp > 0 ? 'is-active' : ''}"></span>
                <span>
                  <strong>${escapeHtml(selectedDayInfo.label)}</strong> ·
                  ${
                    selectedDayInfo.xp > 0
                      ? `<strong>${selectedDayInfo.xp} XP</strong> earned${selectedDayInfo.goalMet ? ' · ★ Daily Goal Reached' : ''}`
                      : selectedDayInfo.isToday
                        ? `0 / ${goalXp} XP today — complete a quick lesson to light up your day!`
                        : `0 XP recorded`
                  }
                </span>
              </div>
              <div class="xp-cal-legend">
                <span>Less</span>
                <span class="xp-cal-swatch lvl-0"></span>
                <span class="xp-cal-swatch lvl-1"></span>
                <span class="xp-cal-swatch lvl-2"></span>
                <span class="xp-cal-swatch lvl-3"></span>
                <span class="xp-cal-swatch lvl-4"></span>
                <span>More</span>
              </div>
            </div>
          </section>

          <section class="card" id="profile-achievements-preview">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <div>
                <h3 style="margin:0;">${uiIcon('trophy', 18)} Achievements (${ach.unlockedCount}/${ach.totalCount})</h3>
                <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Tiered custom emblems across streaks, XP, study time &amp; mastery.</div>
              </div>
              <button type="button" class="btn btn-sm" data-profile-tab="achievements">View All ${uiIcon('arrowRight', 14)}</button>
            </div>
            <div class="ach-grid">
              ${ach.highlights
                .map(
                  (a) => `
                    <div class="ach-card ${a.unlocked ? 'unlocked' : ''} ${a.isNext ? 'is-next' : ''}">
                      <div class="ach-logo-wrap">${a.logoSvgSm}</div>
                      <div style="min-width:0;flex:1;">
                        <div class="ach-card-top">
                          <span class="ach-title">${escapeHtml(a.title)}</span>
                          <span class="ach-tier-tag tier-${a.tier} ${a.unlocked ? 'unlocked' : ''}">${escapeHtml(a.tierName)}</span>
                        </div>
                        <div class="ach-desc">${escapeHtml(a.desc)}</div>
                        <div class="mini-progress-track" style="margin-top:6px;height:6px;">
                          <div class="mini-progress-fill" style="width:${a.pct}%;"></div>
                        </div>
                        <div class="ach-meta">${escapeHtml(a.progressText)}</div>
                      </div>
                    </div>
                  `
                )
                .join('')}
            </div>
          </section>

          <section class="card" id="profile-courses-section">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
              <div style="display:flex;align-items:center;gap:12px;min-width:0;">
                <span style="flex-shrink:0;">${renderMascot('happy', { size: 88, interactive: true, premium: isPremiumEdition() })}</span>
                <div>
                  <h3 style="margin:0;">${uiIcon('book', 19)} Active Courses (${enrolledCourses.length})</h3>
                  <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Switch courses or browse all live languages &amp; community packs.</div>
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="open-add-course-modal-btn">${uiIcon('plus', 15)} Add Course</button>
            </div>
            <div style="display:grid;gap:10px;">
              ${enrolledCourses
                .map((c) => {
                  const ordered = getOrderedLessons(c);
                  const done = ordered.filter((e) => state.progress.completedLessons[e.key]).length;
                  const pct = ordered.length ? Math.round((done / ordered.length) * 100) : 0;
                  return `
                    <div class="course-progress-item">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                          <span class="lang-badge">${escapeHtml(getCourseFlag(c))}</span>
                          <strong style="font-family:var(--font-display);font-size:15px;">${escapeHtml(c.sourceLang.name)} → ${escapeHtml(c.targetLang.name)}</strong>
                          <span style="font-size:12px;color:var(--text-muted);">${done}/${ordered.length} (${pct}%)</span>
                        </div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                          <button class="btn btn-sm ${c.id === course.id ? 'btn-primary' : ''}" data-switch-course="${escapeHtml(c.id)}">${c.id === course.id ? 'Active' : `Continue ${uiIcon('arrowRight', 14)}`}</button>
                          <button type="button" class="btn btn-sm" data-unenroll-course="${escapeHtml(c.id)}" title="Remove from active courses">Remove</button>
                        </div>
                      </div>
                      <div class="mini-progress-track">
                        <div class="mini-progress-fill" style="width:${pct}%;"></div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>
        `
        : ''
    }

    ${
      tab === 'achievements'
        ? `
          ${
            customBadges.length
              ? `
                <section class="card">
                  <h3 style="margin-top:0;">${uiIcon('sparkles', 18)} Course Reward Badges (${customBadges.length})</h3>
                  <div class="ach-grid">
                    ${customBadges
                      .map(
                        (b) => `
                          <div class="ach-card unlocked">
                            <div class="ach-icon">${escapeHtml(b.icon || '🏅')}</div>
                            <div style="min-width:0;flex:1;">
                              <div class="ach-title">${escapeHtml(b.title || 'Course Badge')}</div>
                              <div class="ach-desc">${escapeHtml(b.courseTitle || b.courseId || 'Special lesson reward')}</div>
                              <div class="ach-meta">✓ Earned</div>
                            </div>
                          </div>
                        `
                      )
                      .join('')}
                  </div>
                </section>
              `
              : ''
          }
          <section class="card" id="profile-achievements-all">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <div>
                <h3 style="margin:0;">${uiIcon('trophy', 19)} Milestone Achievements</h3>
                <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${ach.unlockedCount} of ${ach.totalCount} custom emblems unlocked across ${ach.categories.length} tracks</div>
              </div>
              <span class="pill accent">${ach.overallPct}% Complete</span>
            </div>

            <div class="ach-filter-bar" role="tablist" aria-label="Achievement categories">
              <button type="button" class="ach-filter-chip ${activeAchCat === 'all' ? 'active' : ''}" data-ach-cat="all">All (${ach.unlockedCount}/${ach.totalCount})</button>
              ${ach.categories
                .map(
                  (cat) => `
                    <button type="button" class="ach-filter-chip ${activeAchCat === cat.id ? 'active' : ''} ${cat.isPremium ? 'is-premium-chip' : ''}" data-ach-cat="${escapeHtml(cat.id)}">
                      ${escapeHtml(cat.label)} <span>${cat.unlockedCount}/${cat.totalCount}</span>
                    </button>
                  `
                )
                .join('')}
            </div>

            <div class="ach-category-stack">
              ${visibleAchCategories
                .map((cat) => {
                  const catPct = Math.round((cat.unlockedCount / Math.max(1, cat.totalCount)) * 100);
                  return `
                    <div class="ach-category-block ${cat.isPremium ? 'is-premium-block' : ''}" data-ach-block="${escapeHtml(cat.id)}">
                      <div class="ach-category-head">
                        <div>
                          <div class="ach-category-title">${escapeHtml(cat.label)}</div>
                          <div class="ach-category-sub">${escapeHtml(cat.subtitle)}</div>
                        </div>
                        <div class="ach-category-right">
                          <span class="pill" style="font-size:11px;padding:3px 9px;">${escapeHtml(cat.metricSummary)}</span>
                          <span class="pill accent" style="font-size:11px;padding:3px 9px;">${cat.unlockedCount}/${cat.totalCount}</span>
                        </div>
                      </div>
                      <div class="mini-progress-track" style="height:6px;margin-bottom:12px;">
                        <div class="mini-progress-fill" style="width:${catPct}%;"></div>
                      </div>
                      <div class="ach-showcase-grid">
                        ${cat.items
                          .map(
                            (a) => `
                              <div class="ach-badge-tile ${a.unlocked ? 'unlocked' : ''} ${a.isNext ? 'is-next' : ''} ${a.paletteKey ? `pal-${escapeHtml(a.paletteKey)}` : ''}" title="${escapeHtml(a.title)} — ${escapeHtml(a.desc)}">
                                <div class="ach-badge-logo">${a.logoSvg}</div>
                                <div class="ach-badge-title">${escapeHtml(a.title)}</div>
                                <div class="ach-badge-tier tier-${a.tier} ${a.unlocked ? 'unlocked' : ''} ${a.paletteKey ? `pal-${escapeHtml(a.paletteKey)}` : ''}">${escapeHtml(a.tierName)}</div>
                                <div class="ach-badge-desc">${escapeHtml(a.desc)}</div>
                                ${
                                  !a.unlocked && a.actionType === 'discord'
                                    ? `<button type="button" class="btn btn-primary btn-sm ach-action-btn" data-ach-action="discord">${uiIcon('discord', 13)} Join Discord ↗</button>`
                                    : !a.unlocked && a.actionType === 'feedback'
                                      ? `<button type="button" class="btn btn-sm ach-action-btn" data-open-feedback="true">${uiIcon('bug', 13)} Open Report</button>`
                                      : !a.unlocked && a.actionType === 'widget'
                                        ? `<button type="button" class="btn btn-primary btn-sm ach-action-btn" data-ach-action="widget">${uiIcon('sparkles', 13)} Enable Widget</button>`
                                        : ''
                                }
                                <div class="mini-progress-track" style="width:100%;height:5px;margin-top:auto;">
                                  <div class="mini-progress-fill" style="width:${a.pct}%;"></div>
                                </div>
                                <div class="ach-badge-progress">${escapeHtml(a.progressText)}</div>
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>
        `
        : ''
    }

    ${
      tab === 'customize'
        ? `
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <h3 style="margin:0;">${uiIcon('palette', 19)} App Icon &amp; Avatar Emblem</h3>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="profile-avatar-pick-btn">${uiIcon('camera', 15)} Upload Photo</button>
                ${
                  state.profile.avatarDataUrl || state.profile.avatarEmoji
                    ? `<button type="button" class="btn btn-sm" id="profile-avatar-reset-btn">${uiIcon('refresh', 14)} ${googleSession?.user?.picture ? 'Use Google Photo' : 'Reset'}</button>`
                    : ''
                }
              </div>
            </div>

            <div class="avatar-presets">
              ${APP_ICON_PRESETS.map((preset) => {
                const isSelected = !state.profile.avatarDataUrl && (state.profile.avatarEmoji === preset.glyph || (preset.customImage && state.profile.avatarEmoji === preset.id));
                const isAppIcon = activeAppIcon.id === preset.id;
                const inner = preset.customImage
                  ? `<img src="${escapeHtml(preset.customImage)}" alt="${escapeHtml(preset.label)}" style="width:26px;height:26px;border-radius:50%;display:block;" />`
                  : escapeHtml(preset.glyph);
                return `<button type="button" class="avatar-preset-btn ${isSelected ? 'active' : ''} ${isAppIcon ? 'is-app-icon' : ''}" data-avatar-emoji="${escapeHtml(preset.glyph)}" data-preset-id="${escapeHtml(preset.id)}" title="${escapeHtml(preset.label)}${isAppIcon ? ' · Active App Icon' : ''}">${inner}${isAppIcon ? '<span class="app-icon-dot" aria-hidden="true"></span>' : ''}</button>`;
              }).join('')}
            </div>

            <div class="app-icon-bar">
              <div class="app-icon-bar-info">
                <img src="${escapeHtml(getAppIconSrc(activeAppIcon.id))}" alt="${escapeHtml(activeAppIcon.label)} App Icon" class="app-icon-preview" />
                <div>
                  <div style="font-size:14px;font-weight:800;">App Icon</div>
                  <div style="font-size:12px;color:var(--text-muted);">
                    Active: <strong>${escapeHtml(activeAppIcon.label)} (${escapeHtml(activeAppIcon.glyph)})</strong>${activeAppIcon.isDefault ? ' · Default' : ''}
                  </div>
                </div>
              </div>
              <div class="app-icon-bar-actions">
                ${
                  selectedPreset && selectedPreset.id !== activeAppIcon.id
                    ? `<button type="button" class="btn btn-primary btn-sm" id="profile-set-app-icon-btn" data-set-app-icon="${escapeHtml(selectedPreset.id)}">${uiIcon('palette', 15)} Set "${escapeHtml(selectedPreset.customImage ? selectedPreset.label : selectedPreset.glyph)}" as App Icon</button>`
                    : selectedPreset && selectedPreset.id === activeAppIcon.id
                      ? `<span class="pill accent">${uiIcon('check', 14)} Active App Icon</span>`
                      : `<span style="font-size:12px;color:var(--text-muted);">Tap an emblem above to apply inside the Polygot icon</span>`
                }
                ${
                  activeAppIcon.id !== DEFAULT_APP_ICON_ID
                    ? `<button type="button" class="btn btn-sm" id="profile-reset-app-icon-btn">${uiIcon('refresh', 15)} Reset Default (Polygot)</button>`
                    : ''
                }
              </div>
            </div>
          </section>
        `
        : ''
    }

    ${
      tab === 'edit'
        ? `
          <section class="card">
            <h3 style="margin-top:0;">${uiIcon('user', 19)} Edit Learner Details</h3>
            <form id="profile-edit-form">
              <div class="form-grid">
                <div>
                  <label class="field-label">Display Name</label>
                  <input class="input" name="displayName" value="${escapeHtml(state.profile.displayName || googleSession?.user?.name || '')}" placeholder="Your name" maxlength="40" />
                </div>
                <div>
                  <label class="field-label">Learning Goal / Bio</label>
                  <input class="input" name="bio" value="${escapeHtml(state.profile.bio || '')}" placeholder="e.g. Preparing for JLPT N5 & Spanish A2" maxlength="90" />
                </div>
              </div>
              <div style="margin-bottom:16px;">
                <div class="field-label">Daily XP Goal</div>
                <div class="segmented-control">
                  ${[20, 50, 100, 150]
                    .map(
                      (xp) =>
                        `<button type="button" class="seg-btn ${goalXp === xp ? 'active' : ''}" data-daily-goal="${xp}">${xp} XP</button>`
                    )
                    .join('')}
                </div>
              </div>
              <div style="margin-bottom:16px;">
                <div class="field-label">Stroke Animation Speed</div>
                <div class="segmented-control">
                  ${[0.25, 0.5, 0.75, 1, 1.5, 2]
                    .map(
                      (sp) =>
                        `<button type="button" class="seg-btn ${(Number(state.profile.strokeAnimSpeed) || 0.5) === sp ? 'active' : ''}" data-stroke-anim-speed="${sp}">${sp}×</button>`
                    )
                    .join('')}
                </div>
              </div>
              <button class="btn btn-primary btn-sm" type="submit">${uiIcon('save', 16)} Save Profile</button>
            </form>
          </section>
        `
        : ''
    }
  `;
}

function renderSettingsView(course) {
  const completedLessonsCount = Object.keys(state.progress.completedLessons || {}).length;
  const srsCount = Object.keys(state.srs || {}).length;
  const masteredChars = Object.values(state.progress.charMastery || {}).filter((v) => v >= 3).length;
  const customCount = state.courses.filter((c) => c._custom).length;
  const googleSession = getGoogleSession();
  const platformLabel = getPlatformLabel();
  const hintLabel = course.targetLang?.usesTransliteration === false ? 'Show Pronunciation Guide' : 'Show Transliteration (Romaji / Phonetics)';
  const openSec = state.settingsOpenSection;
  const ratingInfo = getCourseRatingSummary(course.id);
  const courseMeta = getCourseMeta(course);
  const langCount = getMatrixLanguages().length;
  const standaloneCount = (state.catalogEntries || []).length;

  const accordion = (id, icon, title, subtitle, bodyHtml) => {
    const isOpen = openSec === id;
    return `
      <section class="accordion-card ${isOpen ? 'is-open' : ''}" id="settings-acc-${id}">
        <button type="button" class="accordion-header" data-settings-accordion="${id}" aria-expanded="${isOpen}">
          <div class="accordion-title-wrap">
            <span class="accordion-icon-badge">${uiIcon(icon, 18)}</span>
            <div style="min-width:0;">
              <div class="accordion-title">${title}</div>
              <div class="accordion-subtitle">${subtitle}</div>
            </div>
          </div>
          <span class="accordion-chevron">${uiIcon('chevronDown', 18)}</span>
        </button>
        ${isOpen ? `<div class="accordion-body">${bodyHtml}</div>` : ''}
      </section>
    `;
  };

  const isTauriDesktop =
    Boolean(window.__TAURI__) ||
    window.location.protocol === 'tauri:' ||
    window.location.hostname === 'tauri.localhost';
  const studioUrl =
    !isTauriDesktop && (window.location.protocol === 'http:' || window.location.protocol === 'https:')
      ? `${window.location.origin}${window.location.pathname.replace(/[^/]*$/, '')}studio.html`
      : `${APP_CONFIG.publicWebUrl}studio`;
  const rememberedUser = getRememberedGoogleUser();
  const sessionExpired = isGoogleSessionExpired();
  const notif = state.notifications || DEFAULT_NOTIFICATION_PREFS;
  const notifSupported = isNotificationsSupported();
  const notifPerm = getNotificationPermissionStatus();
  const notifNative = isNativeAndroidNotifications();
  const notifStatusText = !notifSupported
    ? 'Unsupported on this browser'
    : !notif.enabled
      ? 'Off'
      : notifPerm === 'granted'
        ? `Active · Daily ${notif.dailyTime}`
        : notifPerm === 'denied'
          ? 'Permission blocked in device settings'
          : 'Tap Enable to allow notifications';

  return `
    ${renderHudBar(course)}
    <div class="header-bar">
      <div>
        <h1 class="page-title">Settings</h1>
      </div>
      <span class="pill accent">${escapeHtml(platformLabel)}</span>
    </div>

    ${state.backupMessage ? `<div class="grammar-box">${escapeHtml(state.backupMessage)}</div>` : ''}

    <div class="section-tabs" role="tablist" aria-label="Settings categories">
      <button type="button" class="section-tab-btn ${openSec === 'preferences' ? 'active' : ''}" data-settings-tab="preferences">${uiIcon('sliders', 15)} Learning</button>
      <button type="button" class="section-tab-btn ${openSec === 'notifications' ? 'active' : ''}" data-settings-tab="notifications">${uiIcon('bell', 15)} Reminders</button>
      <button type="button" class="section-tab-btn ${openSec === 'course' ? 'active' : ''}" data-settings-tab="course">${uiIcon('star', 15)} Course &amp; Share</button>
      <button type="button" class="section-tab-btn ${openSec === 'studio' ? 'active' : ''}" data-settings-tab="studio">${uiIcon('wrench', 15)} Studio</button>
      <button type="button" class="section-tab-btn ${openSec === 'roles' ? 'active' : ''}" data-settings-tab="roles">${uiIcon('shield', 15)} Roles &amp; Review</button>
      <button type="button" class="section-tab-btn ${openSec === 'data' ? 'active' : ''}" data-settings-tab="data">${uiIcon('save', 15)} Backup &amp; Updates</button>
      <button type="button" class="section-tab-btn ${openSec === 'about' ? 'active' : ''}" data-settings-tab="about">${uiIcon('info', 15)} About</button>
    </div>

    <div class="accordion-stack">
      ${accordion(
        'preferences',
        'sliders',
        'Appearance &amp; Learning',
        'Theme, sound effects, pronunciation hints, hearts &amp; audio speed',
        `
          <div class="settings-list">
            <div class="settings-row">
              <div>
                <div class="settings-row-title">Theme</div>
                <div class="settings-row-desc">Light, Dark, or match your device theme.</div>
              </div>
              <div class="segmented-control" role="group" aria-label="Theme mode">
                <button type="button" class="seg-btn ${state.theme === 'light' ? 'active' : ''}" data-set-theme="light">${uiIcon('sun', 14)} Light</button>
                <button type="button" class="seg-btn ${state.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">${uiIcon('moon', 14)} Dark</button>
                <button type="button" class="seg-btn ${state.theme === 'system' ? 'active' : ''}" data-set-theme="system">${uiIcon('monitor', 14)} System</button>
              </div>
            </div>

            <div class="settings-row">
              <div>
                <div class="settings-row-title">App Language</div>
                <div class="settings-row-desc">Language for menus, steps &amp; grammar explanations. Course vocabulary always stays in your chosen learning pair.</div>
              </div>
              ${renderCustomSelect({
                id: 'settings-app-lang',
                className: 'level-select',
                ariaLabel: 'App Language',
                style: 'min-width:210px;width:100%;max-width:280px;',
                value: state.appLanguage || 'system',
                options: [
                  {
                    value: 'system',
                    label: `System Default (${getAppLanguageMeta(detectSystemLanguageCode()).label})`
                  },
                  ...SUPPORTED_APP_LANGS.map((l) => ({
                    value: l.code,
                    label: l.native !== l.label ? `${l.label} (${l.native})` : l.label
                  }))
                ]
              })}
            </div>

            ${
              !isHomeWidgetAdded()
                ? `
                  <div class="settings-row">
                    <div>
                      <div class="settings-row-title">Home Screen Widget</div>
                      <div class="settings-row-desc">Pin a minimal theme-synced Streak, Daily XP &amp; Cards widget to your Android home screen.</div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" id="settings-add-widget-btn">
                      ${uiIcon('sparkles', 14)} Add to Home Screen
                    </button>
                  </div>
                `
                : ''
            }

            <div class="settings-row">
              <div>
                <div class="settings-row-title">Newcomer App Guide</div>
                <div class="settings-row-desc">Quick 5-step tour of tabs, learning methods, tap-a-word meanings &amp; bug reporting.</div>
              </div>
              <button type="button" class="btn btn-sm" id="settings-open-guide-btn">
                ${uiIcon('book', 14)} Open Guide
              </button>
            </div>

            <div class="settings-row">
              <div>
                <div class="settings-row-title">${escapeHtml(hintLabel)}</div>
                <div class="settings-row-desc">Show reading/romanization hints beneath foreign scripts.</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="settings-toggle-romaji" ${state.showRomaji ? 'checked' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-row">
              <div>
                <div class="settings-row-title">Unlimited Hearts (Chill Mode)</div>
                <div class="settings-row-desc">Practice without losing hearts on mistakes.</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="settings-toggle-chill" ${state.progress.chillMode ? 'checked' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-row">
              <div>
                <div class="settings-row-title">Audio Playback Speed</div>
                <div class="settings-row-desc">Pronunciation speed for lessons, cards &amp; drills.</div>
              </div>
              <div class="segmented-control" role="group" aria-label="Audio playback speed">
                <button type="button" class="seg-btn ${state.audioRate === 0.75 ? 'active' : ''}" data-set-audio-rate="0.75">0.75×</button>
                <button type="button" class="seg-btn ${state.audioRate === 0.9 ? 'active' : ''}" data-set-audio-rate="0.9">0.9×</button>
                <button type="button" class="seg-btn ${state.audioRate === 1.1 ? 'active' : ''}" data-set-audio-rate="1.1">1.1×</button>
              </div>
            </div>

            <div class="settings-row">
              <div>
                <div class="settings-row-title">Sound Effects</div>
                <div class="settings-row-desc">Minimal soft audio cues for selections, answers &amp; completions.</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="settings-toggle-sfx" ${state.soundEffects ? 'checked' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-row ${state.soundEffects ? '' : 'is-dimmed'}">
              <div>
                <div class="settings-row-title">Sound Effects Volume</div>
                <div class="settings-row-desc">Balanced to complement voice pronunciation without overpowering it.</div>
              </div>
              <div class="sfx-volume-control">
                <input
                  type="range"
                  id="settings-sfx-volume"
                  class="sfx-volume-slider"
                  min="15"
                  max="100"
                  step="5"
                  value="${Math.round(state.soundVolume * 100)}"
                  aria-label="Sound effects volume"
                  ${state.soundEffects ? '' : 'disabled'}
                />
                <span id="settings-sfx-volume-pct" class="sfx-volume-pct">${Math.round(state.soundVolume * 100)}%</span>
                <button
                  type="button"
                  id="settings-sfx-preview-btn"
                  class="btn btn-sm"
                  title="Preview sound effect"
                  ${state.soundEffects ? '' : 'disabled'}
                >${uiIcon('volume', 14)} Preview</button>
              </div>
            </div>

            <div class="settings-row">
              <div>
                <div class="settings-row-title">Haptic Feedback (Mobile)</div>
                <div class="settings-row-desc">Subtle tactile vibration paired with taps &amp; answers on supported phones.</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="settings-toggle-haptics" ${state.haptics ? 'checked' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        `
      )}

      ${accordion(
        'notifications',
        'bell',
        'Reminders &amp; Notifications',
        escapeHtml(notifStatusText),
        `
          <div class="settings-list">
            <div class="settings-row">
              <div>
                <div class="settings-row-title">Enable Notifications</div>
                <div class="settings-row-desc">
                  ${
                    notifNative
                      ? 'Native Android background reminders — works offline and survives device restarts.'
                      : 'Receive study reminders, streak alerts &amp; update notifications in your browser/app.'
                  }
                </div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="notif-toggle-master" ${notif.enabled ? 'checked' : ''} ${!notifSupported ? 'disabled' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            ${
              notifPerm === 'denied'
                ? `
                  <div class="notif-alert-row">
                    <span>Notifications are currently blocked by your ${notifNative ? 'Android system' : 'browser'} settings.</span>
                    ${
                      notifNative
                        ? `<button type="button" class="btn btn-primary btn-sm" id="notif-open-os-btn">Open Android Settings</button>`
                        : ''
                    }
                  </div>
                `
                : notif.enabled && notifPerm === 'prompt'
                  ? `
                    <div class="notif-alert-row">
                      <span>Permission is needed so Polygot can send reminders.</span>
                      <button type="button" class="btn btn-primary btn-sm" id="notif-allow-btn">Allow Notifications</button>
                    </div>
                  `
                  : ''
            }

            <div class="settings-row ${!notif.enabled ? 'is-dimmed' : ''}">
              <div>
                <div class="settings-row-title">Daily Study Reminder</div>
                <div class="settings-row-desc">Gentle daily nudge if you haven't practiced yet today.</div>
              </div>
              <div class="notif-control-pair">
                <input type="time" class="time-input" id="notif-daily-time" value="${escapeHtml(notif.dailyTime)}" aria-label="Daily reminder time" ${!notif.enabled || !notif.dailyReminder ? 'disabled' : ''} />
                <label class="toggle-switch">
                  <input type="checkbox" id="notif-toggle-daily" ${notif.dailyReminder ? 'checked' : ''} ${!notif.enabled ? 'disabled' : ''} />
                  <span class="toggle-slider"></span>
                </label>
              </div>
            </div>

            <div class="settings-row ${!notif.enabled ? 'is-dimmed' : ''}">
              <div>
                <div class="settings-row-title">Streak Saver Alert</div>
                <div class="settings-row-desc">Evening warning only when your active streak is at risk before midnight.</div>
              </div>
              <div class="notif-control-pair">
                <input type="time" class="time-input" id="notif-streak-time" value="${escapeHtml(notif.streakTime)}" aria-label="Streak saver time" ${!notif.enabled || !notif.streakSaver ? 'disabled' : ''} />
                <label class="toggle-switch">
                  <input type="checkbox" id="notif-toggle-streak" ${notif.streakSaver ? 'checked' : ''} ${!notif.enabled ? 'disabled' : ''} />
                  <span class="toggle-slider"></span>
                </label>
              </div>
            </div>

            <div class="settings-row ${!notif.enabled ? 'is-dimmed' : ''}">
              <div>
                <div class="settings-row-title">Flashcards Due Reminder</div>
                <div class="settings-row-desc">Mid-day nudge when spaced-repetition flashcards are ready for review.</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="notif-toggle-flashcards" ${notif.flashcardsDue ? 'checked' : ''} ${!notif.enabled ? 'disabled' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-row ${!notif.enabled ? 'is-dimmed' : ''}">
              <div>
                <div class="settings-row-title">${isStoreManagedDistribution() || isWebAutoUpdatedPlatform() ? 'New Courses' : 'App Updates &amp; New Courses'}</div>
                <div class="settings-row-desc">${isStoreManagedDistribution() || isWebAutoUpdatedPlatform() ? 'Alert when a new community language course is added.' : 'Alert when a new Polygot release or new live language course drops.'}</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="notif-toggle-updates" ${notif.appUpdates ? 'checked' : ''} ${!notif.enabled ? 'disabled' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-row" style="border-bottom:none;padding-bottom:2px;">
              <div>
                <div class="settings-row-title">Test Notification</div>
                <div class="settings-row-desc">Verify sound, badge &amp; delivery right now on this device.</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="notif-test-btn" ${!notifSupported ? 'disabled' : ''}>${uiIcon('bell', 14)} Send Test</button>
            </div>

            ${state.notificationNotice ? `<div class="grammar-box" style="margin:6px 0 0;">${escapeHtml(state.notificationNotice)}</div>` : ''}

            ${renderRecentNotificationsPanel()}
          </div>
        `
      )}

      ${accordion(
        'course',
        'star',
        'Active Course, Rate &amp; Live Catalog',
        `${escapeHtml(course.sourceLang.name)} → ${escapeHtml(course.targetLang.name)} · ${langCount} live languages`,
        `
          <div class="settings-list">
            <div class="settings-row">
              <div>
                <div class="settings-row-title">${escapeHtml(course.sourceLang.name)} → ${escapeHtml(course.targetLang.name)}</div>
                <div class="settings-row-desc">
                  By ${escapeHtml(courseMeta.author)} · ${ratingInfo.count ? `${ratingInfo.average.toFixed(1)}★ (${ratingInfo.count} reviews)` : 'Be the first to rate this course'}
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="settings-rate-share-btn" data-open-course-info="${escapeHtml(course.id)}">${uiIcon('star', 14)} Rate &amp; Share</button>
                <button type="button" class="btn btn-sm" data-share-course="${escapeHtml(course.id)}">${uiIcon('share', 14)} Copy Link</button>
                ${
                  courseMeta.discordUrl
                    ? `<button type="button" class="btn btn-sm" data-open-external="${escapeHtml(courseMeta.discordUrl)}">${uiIcon('discord', 14)} Discord</button>`
                    : ''
                }
              </div>
            </div>

            <div class="settings-row">
              <div>
                <div class="settings-row-title">Live Course Catalog (Auto-Updated)</div>
                <div class="settings-row-desc">
                  ${langCount} languages (${langCount * Math.max(langCount - 1, 0)} pairs)${standaloneCount ? ` + ${standaloneCount} community courses` : ''} · New courses appear automatically without updating the app.
                </div>
              </div>
              <button type="button" class="btn btn-sm" id="settings-refresh-catalog-btn" ${state.liveCatalogSyncing ? 'disabled' : ''}>
                ${uiIcon('refresh', 14)} ${state.liveCatalogSyncing ? 'Syncing...' : 'Refresh Catalog'}
              </button>
            </div>
          </div>
        `
      )}

      ${accordion(
        'studio',
        'wrench',
        'Create &amp; Submit a Course',
        'Design custom courses in our standalone Web Course Studio',
        `
          <div style="padding-top:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
            <div style="font-size:13px;color:var(--text-muted);max-width:460px;">
              Build new language courses in the dedicated <strong>Polygot Web Course Studio</strong> (with AI prompt guidelines &amp; custom stroke mapping) and submit them for Tester review &amp; Admin approval.
              ${!googleSession?.user?.email ? '<div style="margin-top:6px;color:var(--accent-text);font-weight:700;">🔒 Sign in with Google to unlock Course Studio.</div>' : ''}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${
                googleSession?.user?.email
                  ? `<button type="button" class="btn btn-primary btn-sm" id="open-course-studio-btn" data-open-external="${escapeHtml(studioUrl)}">${uiIcon('wrench', 15)} Open Web Course Studio ↗</button>`
                  : `<button type="button" class="btn btn-primary btn-sm" id="studio-signin-required-btn" ${state.googleBusy ? 'disabled' : ''}>${uiIcon('shield', 15)} ${state.googleBusy ? 'Signing in...' : 'Sign in to Open Studio'}</button>`
              }
              <a class="btn btn-sm" href="https://github.com/${escapeHtml(state.syncSettings.githubRepo)}/blob/${escapeHtml(state.syncSettings.githubBranch)}/CONTRIBUTING_COURSES.md" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${uiIcon('book', 14)} Guide ↗</a>
            </div>
          </div>
        `
      )}

      ${(() => {
        const gUser = googleSession?.user || rememberedUser || null;
        const savedHandle = getSavedCreatorHandle();
        const roleInfo = resolveUserRoles(gUser, savedHandle);
        const queue = getReviewQueue();
        const rolePillClass =
          roleInfo.primaryRole === 'admin'
            ? 'role-pill-admin'
            : roleInfo.primaryRole === 'professor'
              ? 'role-pill-professor'
              : roleInfo.primaryRole === 'tester'
                ? 'role-pill-tester'
                : '';

        return accordion(
          'roles',
          'shield',
          'Roles &amp; Course Review Queue',
          `${escapeHtml(roleInfo.primaryLabel)} · ${roleInfo.isTester || roleInfo.isAdmin ? `${queue.length} course(s) in testing queue` : 'Professor, Tester & Admin workflow'}`,
          `
            <div class="settings-list" style="padding-top:8px;">
              <div class="settings-row">
                <div>
                  <div class="settings-row-title" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span>Your Role</span>
                    <span class="pill ${rolePillClass}" style="font-size:11px;padding:3px 9px;">${escapeHtml(roleInfo.primaryLabel)}</span>
                  </div>
                  <div class="settings-row-desc">
                    Identity: <strong>${escapeHtml(roleInfo.identityLabel)}</strong> · Professors own &amp; submit courses, Testers preview &amp; rate before launch, Admins give final approval.
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  <input class="input" id="settings-creator-handle-input" value="${escapeHtml(savedHandle)}" placeholder="GitHub @handle" style="width:150px;padding:6px 10px;font-size:12px;" />
                  <button type="button" class="btn btn-sm" id="settings-save-handle-btn">Save</button>
                </div>
              </div>

              ${
                !roleInfo.isAdmin
                  ? `
                    <div class="settings-row">
                      <div>
                        <div class="settings-row-title">Apply for Professor or Tester Role</div>
                        <div class="settings-row-desc">Design official courses as a Professor or early-test &amp; rate new courses as a Tester.</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-sm" data-request-role="professor">Request Professor ↗</button>
                        <button type="button" class="btn btn-sm" data-request-role="tester">Request Tester ↗</button>
                      </div>
                    </div>
                  `
                  : `
                    <div class="settings-row">
                      <div>
                        <div class="settings-row-title">Admin Role Governance</div>
                        <div class="settings-row-desc">Add or remove Professors, Testers, and Admins directly in <code>courses/roles.json</code>.</div>
                      </div>
                      <button type="button" class="btn btn-primary btn-sm" data-open-external="https://github.com/${escapeHtml(state.syncSettings.githubRepo)}/edit/${escapeHtml(state.syncSettings.githubBranch)}/courses/roles.json">Manage Roles ↗</button>
                    </div>
                  `
              }

              ${
                roleInfo.isTester || roleInfo.isAdmin
                  ? `
                    <div style="padding-top:10px;">
                      <div class="settings-row-title" style="margin-bottom:8px;">Pre-Approval Testing Queue (${queue.length})</div>
                      ${
                        queue.length
                          ? `<div style="display:grid;gap:10px;">
                              ${queue
                                .map(
                                  (entry) => `
                                    <div style="padding:12px;border-radius:14px;background:var(--surface-elevated);border:2px solid var(--border);display:grid;gap:8px;">
                                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                                        <div>
                                          <div style="font-weight:800;font-size:14px;">${escapeHtml(entry.title || entry.id)}</div>
                                          <div style="font-size:12px;color:var(--text-muted);">By ${escapeHtml(entry.author || entry.ownerId || 'Professor')} · Status: <strong>${escapeHtml(entry.effectiveStatus)}</strong> · ${(entry.testerReports || []).length} report(s)</div>
                                        </div>
                                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                          ${entry.jsonUrl || entry.path ? `<button type="button" class="btn btn-sm" data-test-preview-course="${escapeHtml(entry.id)}">Preview &amp; Test</button>` : ''}
                                          ${roleInfo.isAdmin ? `<button type="button" class="btn btn-primary btn-sm" data-admin-approve-course="${escapeHtml(entry.id)}">Final Approve ↗</button>` : ''}
                                        </div>
                                      </div>
                                      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                                        <select class="input" data-test-rating="${escapeHtml(entry.id)}" style="width:94px;padding:5px 8px;font-size:12px;">
                                          <option value="5">5★ Great</option>
                                          <option value="4">4★ Good</option>
                                          <option value="3">3★ Fair</option>
                                          <option value="2">2★ Needs work</option>
                                          <option value="1">1★ Broken</option>
                                        </select>
                                        <input class="input" data-test-notes="${escapeHtml(entry.id)}" placeholder="Tester notes (optional)..." style="flex:1;min-width:140px;padding:5px 8px;font-size:12px;" />
                                        <button type="button" class="btn btn-primary btn-sm" data-submit-test-verdict="${escapeHtml(entry.id)}|tested_pass">✓ Pass</button>
                                        <button type="button" class="btn btn-danger btn-sm" data-submit-test-verdict="${escapeHtml(entry.id)}|changes_requested">✕ Changes</button>
                                      </div>
                                    </div>
                                  `
                                )
                                .join('')}
                            </div>`
                          : `<div style="font-size:13px;color:var(--text-muted);padding:10px 12px;border-radius:12px;background:var(--surface-elevated);border:2px dashed var(--border);">
                               No unapproved courses in the testing queue right now. When a Professor submits a course from Course Studio, Testers can preview, rate, and verify it right here before final Admin approval.
                             </div>`
                      }
                    </div>
                  `
                  : ''
              }
              ${state.roleNotice ? `<div class="grammar-box" style="margin:8px 0 0;">${escapeHtml(state.roleNotice)}</div>` : ''}
            </div>
          `
        );
      })()}

      ${accordion(
        'data',
        'save',
        'Backup, Restore &amp; App Updates',
        state.updateInfo?.hasUpdate ? `Update v${escapeHtml(state.updateInfo.latestVersion)} available!` : `${completedLessonsCount} lessons · ${srsCount} flashcards`,
        `
          <div class="settings-list" style="margin-bottom:14px;">
            <div class="settings-row" id="settings-updates-section">
              <div>
                <div class="settings-row-title">App Updates</div>
                <div class="settings-row-desc">
                  ${
                    isWebAutoUpdatedPlatform()
                      ? `Running Web App <strong>v${escapeHtml(APP_CONFIG.appVersion)}</strong> · Always up to date automatically.`
                      : isPlayStoreDistribution()
                        ? `Running Google Play build <strong>v${escapeHtml(APP_CONFIG.appVersion)}</strong> · Updates are managed by Google Play.`
                        : isFossDistribution()
                          ? `Running FOSS build <strong>v${escapeHtml(APP_CONFIG.appVersion)}</strong> · Updates are managed by F-Droid / your app store.`
                          : state.updateChecking
                            ? 'Checking GitHub Releases...'
                            : state.updateError
                              ? escapeHtml(state.updateError)
                              : state.updateInfo?.hasUpdate
                                ? `New version <strong>v${escapeHtml(state.updateInfo.latestVersion)}</strong> ready!`
                                : `Up to date on <strong>v${escapeHtml(APP_CONFIG.appVersion)}</strong>`
                  }
                </div>
              </div>
              ${
                isStoreManagedDistribution() || isWebAutoUpdatedPlatform()
                  ? ''
                  : `<div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${
                  state.updateInfo?.hasUpdate
                    ? `<button type="button" class="btn btn-primary btn-sm" id="settings-apply-update-btn" ${state.updateInstall?.active ? 'disabled' : ''}>${uiIcon('download', 14)} ${state.updateInstall?.active ? 'Installing...' : `Install v${escapeHtml(state.updateInfo.latestVersion)}`}</button>`
                    : ''
                }
                <button type="button" class="btn btn-sm" id="settings-check-update-btn" ${state.updateChecking || state.updateInstall?.active ? 'disabled' : ''}>
                  ${uiIcon('refresh', 14)} ${state.updateChecking ? 'Checking...' : 'Check'}
                </button>
              </div>`
              }
            </div>
            ${isStoreManagedDistribution() || isWebAutoUpdatedPlatform() ? '' : renderUpdateProgressBlock('settings')}

            <div class="settings-row">
              <div>
                <div class="settings-row-title">Offline Backup File (.json)</div>
                <div class="settings-row-desc">Export or restore progress, flashcards, profile &amp; ${customCount} custom course(s). (${masteredChars} mastered chars)</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" id="save-backup-file-btn">${uiIcon('download', 14)} Export</button>
                <button class="btn btn-sm" id="open-backup-file-btn">${uiIcon('upload', 14)} Import</button>
                <input type="file" id="web-backup-file-input" accept=".json,.txt,application/json,text/plain" style="display:none;" />
              </div>
            </div>
          </div>

          <div style="padding-top:12px;border-top:2px solid var(--border);">
            <div class="settings-row-title" style="margin-bottom:6px;">Backup Code (<code>PG1:...</code>)</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
              <button class="btn btn-primary btn-sm" id="copy-backup-code-btn">${uiIcon('copy', 14)} Copy Code</button>
              <button class="btn btn-sm" id="show-backup-code-btn">${uiIcon('eye', 14)} Show Code</button>
            </div>
            ${
              state.backupCodePreview
                ? `<textarea id="backup-code-output" rows="2" readonly style="margin-bottom:10px;font-family:monospace;font-size:12px;">${escapeHtml(state.backupCodePreview)}</textarea>`
                : ''
            }
            <textarea id="restore-code-input" rows="2" placeholder="Paste PG1:... backup code or JSON here to restore..." style="font-family:monospace;font-size:12px;"></textarea>
            <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <button class="btn btn-primary btn-sm" id="restore-code-btn">${uiIcon('refresh', 14)} Restore Code</button>
              <button class="btn btn-danger btn-sm" id="reset-progress-btn">${uiIcon('trash', 14)} Reset Local Progress</button>
            </div>
          </div>
        `
      )}

      ${accordion(
        'about',
        'info',
        'Support &amp; About Polygot',
        'Open-source links, sponsor &amp; privacy policy',
        `
          <div style="padding-top:10px;display:grid;gap:12px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="${escapeHtml(getAppIconSrc())}" alt="Polygot" style="width:42px;height:42px;border-radius:50%;display:block;" />
              <div>
                <div style="font-weight:800;font-family:var(--font-display);font-size:15px;">Polygot · v${escapeHtml(APP_CONFIG.appVersion)}${isFossDistribution() ? ' (FOSS)' : ''}</div>
                <div style="font-size:12px;color:var(--text-muted);">100% free, zero ads, offline-first language learning.</div>
              </div>
            </div>
            ${
              !isPremiumEdition() && !isPlayStoreDistribution() && APP_CONFIG.donations?.kofi
                ? `
                  <div class="kofi-tip-card">
                    <div class="kofi-tip-copy">
                      <div class="kofi-tip-title">Enjoying Polygot? Support Free Development</div>
                      <div class="kofi-tip-desc">Polygot is 100% free, open-source &amp; ad-free. Buy the creator a coffee on Ko-fi to help keep it growing!</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-kofi" id="settings-kofi-btn" data-open-external="${escapeHtml(APP_CONFIG.donations.kofi)}">${uiIcon('coffee', 14)} Buy Me a Coffee</button>
                  </div>
                `
                : ''
            }
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${
                !isPremiumEdition() && !isPlayStoreDistribution() && APP_CONFIG.donations?.githubSponsors
                  ? `<button type="button" class="btn btn-primary btn-sm" data-open-external="${escapeHtml(APP_CONFIG.donations.githubSponsors)}">${uiIcon('heart', 14)} Sponsor</button>`
                  : ''
              }
              <a class="btn btn-sm" href="https://github.com/${escapeHtml(APP_CONFIG.githubRepo)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${uiIcon('github', 14)} GitHub</a>
              <button type="button" class="btn btn-sm" data-open-feedback="true">${uiIcon('bug', 14)} Report Bug / Idea</button>
              <a class="btn btn-sm" href="${escapeHtml(APP_CONFIG.discordUrl)}" data-discord-link="true" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${uiIcon('discord', 14)} Discord</a>
              ${
                isStoreManagedDistribution()
                  ? ''
                  : `<a class="btn btn-sm" href="https://github.com/${escapeHtml(APP_CONFIG.githubRepo)}/releases" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${uiIcon('download', 14)} Releases</a>`
              }
              <a class="btn btn-sm" href="./privacy.html" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Privacy Policy</a>
            </div>
          </div>
        `
      )}
    </div>

    <section class="card" id="settings-content-sync-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;margin-bottom:14px;">
      <div style="min-width:0;flex:1;">
        <div style="font-family:var(--font-display);font-size:14.5px;font-weight:800;">Live App Structure &amp; Content Updates</div>
        <div style="font-size:12px;color:var(--text-muted);" id="settings-content-sync-status">
          ${(() => {
            const st = getContentSyncStatus();
            const ast = getAppStructureStatus();
            const structLabel = `Structure v${escapeHtml(ast.structureVersion)}${ast.updateRequired ? ` · App v${escapeHtml(ast.pendingMinAppVersion)}+ needed` : ''}`;
            const packLabel = st.bundleCount > 0
              ? `${st.bundleCount} packs synced${st.updatedAt ? ` (${st.updatedAt.slice(0, 10)})` : ''}`
              : 'Auto-syncs in background (offline-safe)';
            return `${structLabel} · ${packLabel}`;
          })()}
        </div>
      </div>
      <button type="button" class="btn btn-sm" id="settings-check-content-btn">↻ Check Live Updates</button>
    </section>

    <section class="card" id="settings-poly-mascot-card" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:14px 16px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
        ${renderMascot('happy', { size: 82, interactive: true })}
        <div style="min-width:0;">
          <div style="font-family:var(--font-display);font-size:15px;font-weight:800;">Poly The Goat</div>
          <div style="font-size:12.5px;color:var(--text-muted);line-height:1.4;">Tap Poly anytime to ring the golden bell! Keep tips &amp; reactions visible across lessons, popups, and widgets.</div>
        </div>
      </div>
      <label style="display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;">
        <input type="checkbox" id="settings-show-mascot-chk" ${state.profile.showMascot !== false ? 'checked' : ''} style="accent-color:var(--accent);width:16px;height:16px;" />
        <span>Show Poly tips</span>
      </label>
    </section>

    <section class="card settings-account-card" id="settings-account-section">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;">
          ${renderAvatarMarkup('md')}
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:16px;font-family:var(--font-display);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(getDisplayName())}</div>
            <div style="font-size:13px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${
                googleSession
                  ? escapeHtml(googleSession.user?.email || 'Signed in with Google')
                  : sessionExpired
                    ? `${escapeHtml(rememberedUser?.email || 'Google account')} · Session expired (tap Reconnect)`
                    : 'Local Guest Mode · Not signed in'
              }
            </div>
            <div style="font-size:12px;color:var(--accent-text);margin-top:2px;display:inline-flex;align-items:center;gap:5px;">
              ${uiIcon('cloud', 13)} Last synced: ${escapeHtml(formatLastSynced(false))}
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${
            googleSession
              ? `<button class="btn btn-danger btn-sm" id="google-signout-btn">${uiIcon('logout', 15)} Log Out</button>`
              : `
                <button class="btn btn-primary btn-sm" id="google-signin-btn" ${state.googleBusy ? 'disabled' : ''}>${uiIcon('shield', 15)} ${state.googleBusy ? 'Signing in...' : sessionExpired ? 'Reconnect Google' : 'Sign in with Google'}</button>
                ${sessionExpired ? `<button class="btn btn-danger btn-sm" id="google-signout-btn">${uiIcon('logout', 15)} Log Out</button>` : ''}
              `
          }
        </div>
      </div>

      ${
        state.authError
          ? `<div class="draw-feedback retry" style="max-width:none;margin:0 0 12px;">${escapeHtml(state.authError)}</div>`
          : state.backupMessage
            ? `<div style="margin:0 0 12px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--surface-soft);font-size:12.5px;color:var(--text);">${escapeHtml(state.backupMessage)}</div>`
            : ''
      }

      ${
        googleSession
          ? `
            <div class="settings-list" style="padding-top:10px;border-top:2px solid var(--border);">
              <div class="settings-row">
                <div>
                  <div class="settings-row-title">Auto-Sync to Google Drive</div>
                  <div class="settings-row-desc">Automatically back up after lessons, cards &amp; profile edits.</div>
                </div>
                <label class="toggle-switch">
                  <input type="checkbox" id="settings-toggle-autosync" ${state.autoSync ? 'checked' : ''} />
                  <span class="toggle-slider"></span>
                </label>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:4px;">
                <button class="btn btn-primary btn-sm" id="google-backup-btn" ${state.googleBusy ? 'disabled' : ''}>${uiIcon('cloud', 15)} Backup Now</button>
                <button class="btn btn-sm" id="google-restore-btn" ${state.googleBusy ? 'disabled' : ''}>${uiIcon('download', 15)} Restore from Drive</button>
              </div>
            </div>
          `
          : !APP_CONFIG.googleClientId
            ? `
              <form id="google-client-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px;">
                <div style="flex:1;min-width:220px;">
                  <label class="field-label">Google OAuth 2.0 Web Client ID</label>
                  <input class="input" name="googleClientId" value="${escapeHtml(state.syncSettings.googleClientId)}" placeholder="123456789-xxxx.apps.googleusercontent.com" />
                </div>
                <button class="btn btn-sm" type="submit">Save Client ID</button>
              </form>
            `
            : ''
      }
    </section>
  `;
}

/* ---------- Events ---------- */
async function switchCourse(newId) {
  if (newId === '__add__') {
    state.showAddCourseModal = true;
    state.addCourseSearch = '';
    render();
    autoRefreshLiveCatalog({ force: false, silent: true });
    return;
  }
  await ensureCourseLoaded(newId);
  if (!state.enrolledCourseIds.includes(newId) && state.courses.some((c) => c.id === newId)) {
    state.enrolledCourseIds = [...state.enrolledCourseIds, newId];
    saveLocalState();
    autoBackupToGoogleDrive(false);
  }
  state.activeCourseId = newId;
  const nextCourse = getActiveCourse();
  if (!nextCourse) return;
  state.selectedSectionId = 'all';
  state.flashcardFilter = 'ALL';
  state.activeScriptTab = null;
  state.scriptDrill = null;
  state.drawSession = null;
  state.drawController = null;
  state.placementSession = null;
  state.lessonSession = null;
  state.view = 'syllabus';
  state.shouldScrollToActiveLesson = true;
  render();
}

function attachActiveLessonTracker(course) {
  if (window._polygotLessonScrollCleanup) {
    window._polygotLessonScrollCleanup();
    window._polygotLessonScrollCleanup = null;
  }

  const activeNode = document.getElementById('active-lesson-node');
  const jumpBtn = document.getElementById('jump-active-lesson-btn');
  if (!activeNode || !jumpBtn) return;

  const updateJumpButton = () => {
    const rect = activeNode.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const topThreshold = 68;
    const bottomThreshold = vh - 108;

    if (rect.bottom < topThreshold) {
      jumpBtn.innerHTML = `${uiIcon('arrowUp', 16)} <span>${escapeHtml(tCourse(course, 'backToLesson'))}</span>`;
      jumpBtn.classList.add('visible');
    } else if (rect.top > bottomThreshold) {
      jumpBtn.innerHTML = `${uiIcon('arrowDown', 16)} <span>${escapeHtml(tCourse(course, 'jumpToLesson'))}</span>`;
      jumpBtn.classList.add('visible');
    } else {
      jumpBtn.classList.remove('visible');
    }
  };

  jumpBtn.addEventListener('click', () => {
    activeNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const circle = activeNode.querySelector('.lesson-node');
    if (circle) {
      circle.classList.remove('pulse-highlight');
      void circle.offsetWidth;
      circle.classList.add('pulse-highlight');
    }
  });

  if (state.shouldScrollToActiveLesson) {
    state.shouldScrollToActiveLesson = false;
    requestAnimationFrame(() => {
      const rect = activeNode.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      if (rect.top < 72 || rect.bottom > vh - 96) {
        activeNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      updateJumpButton();
    });
  } else {
    requestAnimationFrame(updateJumpButton);
  }

  let rafId = null;
  const onScrollOrResize = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      updateJumpButton();
    });
  };

  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });
  window._polygotLessonScrollCleanup = () => {
    window.removeEventListener('scroll', onScrollOrResize);
    window.removeEventListener('resize', onScrollOrResize);
    if (rafId) cancelAnimationFrame(rafId);
  };
}

function publishLearningContext(course) {
  if (typeof window === 'undefined') return;
  window.POLYGOT_API_BASE = APP_CONFIG.apiBaseUrl || '';
  window.POLYGOT_SPEAK = (text, locale) => speakText(text, locale || course?.targetLang?.speechLocale || 'en-US');
  window.POLYGOT_GET_AUTH_HEADERS = async () => {
    const sess = getGoogleSession();
    let tok = sess?.accessToken || '';
    if (!tok && sess?.user) {
      try {
        const refreshed = await refreshGoogleTokenSilent(APP_CONFIG.googleAndroidClientId);
        if (refreshed) tok = refreshed;
      } catch {}
    }
    return tok ? { Authorization: `Bearer ${tok}` } : {};
  };

  let ctx = null;
  if (course) {
    const base = {
      courseId: course.id,
      courseTitle: course.title || '',
      sourceLang: course.sourceLang?.name || 'English',
      targetLang: course.targetLang?.name || 'Target Language',
      speechLocale: course.targetLang?.speechLocale || 'en-US'
    };

    if (state.view === 'lesson' && state.lessonSession) {
      const s = state.lessonSession;
      if (s.showIntro) {
        const first = s.lesson?.items?.[0];
        ctx = {
          ...base,
          screenType: 'lesson-intro',
          unitTitle: s.unit?.title || '',
          prompt: `Lesson overview: ${s.lesson?.title || ''}`,
          term: (s.lesson?.items || []).slice(0, 5).map((i) => i.term).join(', '),
          transliteration: first?.transliteration || '',
          translation: (s.lesson?.items || []).slice(0, 5).map((i) => i.translation).join(', '),
          notes: s.lesson?.grammarNote || ''
        };
      } else if (s.index < (s.exercises || []).length) {
        const ex = s.exercises[s.index];
        const it = ex.item || {};
        ctx = {
          ...base,
          screenType: 'lesson',
          unitTitle: s.unit?.title || '',
          prompt: ex.prompt || ex.tipTitle || '',
          term: it.term || ex.glyph || ex.speakValue || ex.tipExample || '',
          transliteration: it.transliteration || ex.romaji || '',
          translation: it.translation || '',
          correctAnswer: ex.answer || it.translation || '',
          userAnswer: s.answered && !s.wasCorrect ? (s.selectedOption || s.typedAnswer || '') : '',
          notes: ex.tipBody || s.lesson?.grammarNote || ''
        };
      }
    } else if (state.view === 'characters') {
      if (state.drawSession && state.drawSession.items?.[state.drawSession.index]) {
        const ch = state.drawSession.items[state.drawSession.index];
        ctx = {
          ...base,
          screenType: 'script-writing',
          prompt: `Writing character "${ch.glyph}" (${ch.romaji || ''})`,
          term: ch.glyph || '',
          transliteration: ch.romaji || '',
          translation: ch.translation || ch.sound || '',
          notes: `Script tab: ${state.drawSession.tabLabel || 'Characters'}`
        };
      } else if (state.scriptDrill && state.scriptDrill.questions?.[state.scriptDrill.index]) {
        const q = state.scriptDrill.questions[state.scriptDrill.index];
        ctx = {
          ...base,
          screenType: 'script-drill',
          prompt: `Script quiz: ${q.ch?.glyph || ''}`,
          term: q.ch?.glyph || '',
          transliteration: q.ch?.romaji || '',
          translation: q.ch?.sound || q.ch?.romaji || ''
        };
      } else {
        ctx = {
          ...base,
          screenType: 'script-chart',
          prompt: `${course.targetLang?.name || ''} script & writing system overview`,
          term: course.targetLang?.nativeName || course.targetLang?.name || '',
          notes: 'Learner is exploring the character chart and alphabet/script sounds.'
        };
      }
    } else if (state.view === 'flashcards' && state.flashcardSession?.queue?.[state.flashcardSession.index]) {
      const card = state.flashcardSession.queue[state.flashcardSession.index];
      ctx = {
        ...base,
        screenType: 'flashcards',
        prompt: `Flashcard review: ${card.term || ''}`,
        term: card.term || '',
        transliteration: card.transliteration || '',
        translation: card.translation || '',
        notes: card.note || card.example || ''
      };
    } else if (state.view === 'guidebook' && state.guidebookUnit) {
      const u = state.guidebookUnit;
      const notesAll = (u.lessons || []).map((l) => l.grammarNote).filter(Boolean).slice(0, 3).join(' | ');
      ctx = {
        ...base,
        screenType: 'guidebook',
        unitTitle: u.title || '',
        prompt: `Unit guidebook: ${u.title || ''}`,
        term: (u.lessons?.[0]?.items || []).slice(0, 4).map((i) => i.term).join(', '),
        notes: notesAll || u.subtitle || ''
      };
    } else if (state.view === 'placement' && state.placementSession && !state.placementSession.showIntro) {
      const q = state.placementSession.questions?.[state.placementSession.index];
      if (q) {
        ctx = {
          ...base,
          screenType: 'placement',
          prompt: q.prompt || '',
          term: q.item?.term || '',
          transliteration: q.item?.transliteration || '',
          translation: q.item?.translation || ''
        };
      }
    }
  }

  window.POLYGOT_LEARNING_CONTEXT = ctx;
  window.dispatchEvent(new CustomEvent('polygot:context-change', { detail: ctx }));

  // Publish course curriculum snapshot & progress bridge (consumed by Polygot Premium Course AI Tutor; zero UI in Base)
  if (course) {
    const ordered = getOrderedLessons(course);
    const doneEntries = ordered.filter((e) => state.progress.completedLessons[e.key]);
    const nextEntry = ordered.find((e) => !state.progress.completedLessons[e.key]) || ordered[ordered.length - 1] || null;
    const lessonItems = (nextEntry?.lesson?.items || []).slice(0, 8).map((it) => ({
      id: it.id,
      term: it.term || '',
      transliteration: it.transliteration || '',
      translation: it.translation || ''
    }));
    const reviewItems = doneEntries
      .slice(-2)
      .flatMap((e) => e.lesson?.items || [])
      .slice(0, 6)
      .map((it) => ({
        id: it.id,
        term: it.term || '',
        transliteration: it.transliteration || '',
        translation: it.translation || ''
      }));

    const snapshot = {
      courseId: course.id,
      courseTitle: course.title || `${course.sourceLang?.name || 'English'} → ${course.targetLang?.name || 'Target'}`,
      sourceLang: course.sourceLang?.name || 'English',
      targetLang: course.targetLang?.name || 'Target Language',
      speechLocale: course.targetLang?.speechLocale || 'en-US',
      completedLessons: doneEntries.length,
      totalLessons: ordered.length,
      xp: Number(state.progress.xp) || 0,
      streak: Number(state.progress.streak) || 1,
      activeUnitTitle: nextEntry?.unit?.title || '',
      activeLessonTitle: nextEntry?.lesson?.title || '',
      activeLessonKey: nextEntry?.key || '',
      activeLessonCompleted: Boolean(nextEntry && state.progress.completedLessons[nextEntry.key]),
      lessonItems,
      reviewItems
    };

    window.POLYGOT_COURSE_SNAPSHOT = snapshot;
    window.POLYGOT_COURSE_TUTOR_BRIDGE = {
      getSnapshot: () => window.POLYGOT_COURSE_SNAPSHOT,
      awardTutorXp: (amount, note = 'AI Tutor Practice') => {
        const amt = Math.min(25, Math.max(1, Math.round(Number(amount) || 0)));
        if (!amt) return 0;
        awardXp(amt);
        recordStudyActivity();
        saveLocalState();
        autoBackupToGoogleDrive(false);
        showToast(`+${amt} XP · ${note}`);
        render();
        return amt;
      },
      completeActiveLesson: (lessonKey) => {
        const key = String(lessonKey || '').trim();
        if (!key) return false;
        const activeCourse = getActiveCourse();
        if (!activeCourse) return false;
        const match = getOrderedLessons(activeCourse).find((e) => e.key === key);
        if (!match) return false;
        const alreadyDone = Boolean(state.progress.completedLessons[key]);
        state.progress.completedLessons[key] = true;
        if (match.unit?.id) {
          state.progress.unlockedUnits[`${activeCourse.id}:${match.unit.id}`] = true;
        }
        (match.lesson?.items || []).forEach((it) => {
          if (it?.id && !state.srs[it.id]) {
            state.srs[it.id] = createCardState(it.id);
          }
        });
        awardXp(alreadyDone ? 10 : 25);
        recordStudyActivity();
        saveLocalState();
        autoBackupToGoogleDrive(false);
        showToast(alreadyDone ? '+10 XP · Lesson Reviewed via AI Tutor!' : '★ +25 XP · Lesson Step Completed via AI Tutor!');
        render();
        return true;
      }
    };
    window.POLYGOT_SOCIAL_BRIDGE = {
      getIdentity: () => {
        const gUser = getGoogleSession()?.user || getRememberedGoogleUser() || null;
        return {
          rawIdentityKey: String(gUser?.email || gUser?.sub || gUser?.id || '').trim().toLowerCase(),
          displayName: getDisplayName(),
          avatarEmoji: state.profile?.avatarEmoji || '',
          courseId: course.id,
          courseTitle: `${course.sourceLang?.name || 'English'} → ${course.targetLang?.name || 'Target'}`,
          sourceLang: course.sourceLang?.name || 'English',
          targetLang: course.targetLang?.name || 'Target',
          speechLocale: course.targetLang?.speechLocale || 'en-US',
          xp: Number(state.progress.xp) || 0,
          streak: Number(state.progress.streak) || 1,
          completedLessons: Object.keys(state.progress.completedLessons || {}).length,
          publicWebUrl: APP_CONFIG.publicWebUrl || 'https://polygot-premium.pages.dev/'
        };
      },
      generateDuelQuestions: (count = 5) => {
        const active = getActiveCourse();
        if (!active) return [];
        const allItems = getAllItems(active).filter((it) => it?.term && it?.translation);
        if (allItems.length < 4) return [];
        const pool = [...allItems].sort(() => Math.random() - 0.5);
        const picked = pool.slice(0, Math.min(count, pool.length));
        return picked.map((it, idx) => {
          const askMeaning = idx % 2 === 0;
          const distractors = allItems
            .filter((o) => o.id !== it.id && (askMeaning ? o.translation !== it.translation : o.term !== it.term))
            .sort(() => Math.random() - 0.5)
            .slice(0, 3);
          if (askMeaning) {
            const opts = [it.translation, ...distractors.map((d) => d.translation)].sort(() => Math.random() - 0.5);
            return {
              prompt: `What does "${it.term}" mean?`,
              term: it.term,
              reading: it.transliteration || '',
              options: opts,
              answer: it.translation
            };
          }
          const fmtTarget = (x) => (x.transliteration ? `${x.term} (${x.transliteration})` : x.term);
          const ansStr = fmtTarget(it);
          const opts = [ansStr, ...distractors.map(fmtTarget)].sort(() => Math.random() - 0.5);
          return {
            prompt: `How do you say "${it.translation}" in ${active.targetLang?.name || 'this language'}?`,
            term: it.term,
            reading: it.transliteration || '',
            options: opts,
            answer: ansStr
          };
        });
      },
      awardSocialXp: (amount, note = 'Friend Quiz Duel') => {
        return window.POLYGOT_COURSE_TUTOR_BRIDGE.awardTutorXp(amount, note);
      }
    };
    window.dispatchEvent(new CustomEvent('polygot:course-change', { detail: snapshot }));
  } else {
    window.POLYGOT_COURSE_SNAPSHOT = null;
    window.dispatchEvent(new CustomEvent('polygot:course-change', { detail: null }));
  }
}

function attachEvents(course) {
  document.querySelectorAll('[data-toggle-theme]').forEach((btn) => {
    btn.addEventListener('click', toggleTheme);
  });

  document.querySelectorAll('[data-dismiss-announcement]').forEach((btn) => {
    btn.addEventListener('click', () => {
      try { localStorage.setItem('polygot_dismissed_announcement_v1', btn.dataset.dismissAnnouncement || ''); } catch {}
      render();
    });
  });

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav;
      const justFinishedLesson = Boolean(
        state.lessonSession && state.lessonSession.index >= (state.lessonSession.exercises?.length || 0)
      );
      if (justFinishedLesson) state.lessonSession = null;
      state.scriptDrill = null;
      state.drawSession = null;
      state.drawController = null;
      if (target === 'flashcards') openFlashcards();
      else {
        if (target === 'syllabus' && state.view !== 'syllabus') {
          state.shouldScrollToActiveLesson = true;
        }
        state.view = target;
        state.studioMessage = '';
        pushNavHistoryEntry(target);
        render();
        if (target === 'characters') {
          syncLiveStrokeGuides(APP_CONFIG.apiBaseUrl, { force: true }).then(() => {
            if (state.view === 'characters' && !state.drawSession && !state.scriptDrill) render();
          }).catch(() => {});
        }
      }
      if (!isPremiumEdition()) {
        if (justFinishedLesson) {
          maybeTriggerPremiumPromo('lesson');
        } else if (target === 'profile' || target === 'syllabus' || target === 'flashcards') {
          maybeTriggerPremiumPromo('nav');
        }
      }
    });
  });

  bindCustomSelect('course-select', (val) => switchCourse(val));
  bindCustomSelect('mobile-course-select', (val) => switchCourse(val));
  bindCustomSelect('studio-lesson-ref');
  bindCustomSelect('settings-app-lang', (val) => {
    playSfx('select');
    setAppLanguage(val);
  });

  bindToastDismiss();

  const drillFeedback = document.getElementById('drill-feedback-box');
  if (drillFeedback) {
    requestAnimationFrame(() => {
      drillFeedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  if (state.view === 'syllabus') {
    attachActiveLessonTracker(course);
  } else if (window._polygotLessonScrollCleanup) {
    window._polygotLessonScrollCleanup();
    window._polygotLessonScrollCleanup = null;
  }

  /* Update & External Link Handlers */
  const checkUpdateBtn = document.getElementById('settings-check-update-btn');
  if (checkUpdateBtn) {
    checkUpdateBtn.addEventListener('click', () => runUpdateCheck(true));
  }
  const applyUpdateBtns = [
    document.getElementById('settings-apply-update-btn'),
    document.getElementById('banner-apply-update-btn')
  ].filter(Boolean);
  applyUpdateBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.updateInfo && !state.updateInstall?.active) {
        startAppUpdate();
      }
    });
  });
  const dismissUpdateBtns = [
    document.getElementById('banner-dismiss-update-btn'),
    document.getElementById('banner-later-update-btn')
  ].filter(Boolean);
  dismissUpdateBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.updateBannerDismissed = true;
      if (state.updateInfo?.latestVersion) {
        dismissUpdateVersion(state.updateInfo.latestVersion);
      }
      render();
    });
  });
  document.querySelectorAll('[data-open-external]').forEach((btn) => {
    btn.addEventListener('click', () => openExternalLink(btn.dataset.openExternal));
  });
  const copyUpiBtn = document.getElementById('copy-upi-btn');
  if (copyUpiBtn) {
    copyUpiBtn.addEventListener('click', async () => {
      const upi = copyUpiBtn.dataset.upi || '';
      if (!upi) return;
      try {
        if (window.AndroidBackup?.copyToClipboard) window.AndroidBackup.copyToClipboard(upi);
        else await navigator.clipboard.writeText(upi);
        showAudioToast(`Copied UPI ID: ${upi}`);
      } catch {
        showAudioToast(`UPI ID: ${upi}`);
      }
    });
  }

  const settingsAddWidgetBtn = document.getElementById('settings-add-widget-btn');
  if (settingsAddWidgetBtn) {
    settingsAddWidgetBtn.addEventListener('click', () => {
      playSfx('select');
      requestAddHomeWidget();
    });
  }

  const settingsOpenGuideBtn = document.getElementById('settings-open-guide-btn');
  if (settingsOpenGuideBtn) {
    settingsOpenGuideBtn.addEventListener('click', () => {
      playSfx('select');
      state.showAppGuide = true;
      state.appGuideStep = 0;
      render();
    });
  }

  const romajiToggle = document.getElementById('settings-toggle-romaji') || document.getElementById('toggle-romaji');
  if (romajiToggle) {
    romajiToggle.addEventListener('change', (e) => {
      state.showRomaji = e.target.checked;
      playSfx('select');
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  const chillToggle = document.getElementById('settings-toggle-chill') || document.getElementById('toggle-chill');
  if (chillToggle) {
    chillToggle.addEventListener('change', (e) => {
      state.progress.chillMode = e.target.checked;
      playSfx('select');
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  const autoSyncToggle = document.getElementById('settings-toggle-autosync');
  if (autoSyncToggle) {
    autoSyncToggle.addEventListener('change', (e) => {
      state.autoSync = e.target.checked;
      playSfx('select');
      saveLocalState();
      render();
    });
  }

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playSfx('select');
      setTheme(btn.dataset.setTheme);
    });
  });

  document.querySelectorAll('[data-set-audio-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.audioRate = Number(btn.dataset.setAudioRate) || 0.9;
      playSfx('select');
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  });

  const sfxToggle = document.getElementById('settings-toggle-sfx');
  if (sfxToggle) {
    sfxToggle.addEventListener('change', (e) => {
      state.soundEffects = e.target.checked;
      configureSoundEffects({
        enabled: state.soundEffects,
        volume: state.soundVolume,
        haptics: state.haptics
      });
      if (state.soundEffects) playSfx('select');
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  const sfxVolumeSlider = document.getElementById('settings-sfx-volume');
  const sfxVolumePct = document.getElementById('settings-sfx-volume-pct');
  if (sfxVolumeSlider) {
    sfxVolumeSlider.addEventListener('input', (e) => {
      const pct = Math.max(15, Math.min(100, Number(e.target.value) || 60));
      state.soundVolume = Math.round(pct) / 100;
      configureSoundEffects({ volume: state.soundVolume });
      if (sfxVolumePct) sfxVolumePct.textContent = `${pct}%`;
    });
    sfxVolumeSlider.addEventListener('change', () => {
      playSfx('select');
      saveLocalState();
      autoBackupToGoogleDrive(false);
    });
  }

  const sfxPreviewBtn = document.getElementById('settings-sfx-preview-btn');
  if (sfxPreviewBtn) {
    sfxPreviewBtn.addEventListener('click', () => {
      playSfx('correct');
    });
  }

  const hapticsToggle = document.getElementById('settings-toggle-haptics');
  if (hapticsToggle) {
    hapticsToggle.addEventListener('change', (e) => {
      state.haptics = e.target.checked;
      configureSoundEffects({ haptics: state.haptics });
      playSfx('select');
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  /* Profile Events */
  const avatarInput = document.getElementById('profile-avatar-input');
  const avatarUploadBtn = document.getElementById('profile-avatar-upload-btn');
  const avatarPickBtn = document.getElementById('profile-avatar-pick-btn');
  if (avatarUploadBtn && avatarInput) {
    avatarUploadBtn.addEventListener('click', () => avatarInput.click());
  }
  if (avatarPickBtn && avatarInput) {
    avatarPickBtn.addEventListener('click', () => avatarInput.click());
  }
  if (avatarInput) {
    avatarInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressAvatarFile(file);
        state.profile.avatarDataUrl = dataUrl;
        state.profile.avatarEmoji = '';
        state.profileMessage = 'Updated custom profile picture!';
        saveLocalState();
        autoBackupToGoogleDrive(false);
        render();
      } catch (err) {
        state.profileMessage = `Could not update photo: ${err.message}`;
        render();
      }
    });
  }

  const avatarResetBtn = document.getElementById('profile-avatar-reset-btn');
  if (avatarResetBtn) {
    avatarResetBtn.addEventListener('click', () => {
      state.profile.avatarDataUrl = '';
      state.profile.avatarEmoji = '';
      state.profileMessage = 'Avatar reset.';
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  document.querySelectorAll('[data-avatar-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.avatarDataUrl = '';
      state.profile.avatarEmoji = btn.dataset.avatarEmoji;
      state.profileMessage = `Avatar updated to ${btn.dataset.avatarEmoji}`;
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  });

  const setAppIconBtn = document.getElementById('profile-set-app-icon-btn');
  if (setAppIconBtn) {
    setAppIconBtn.addEventListener('click', () => {
      const iconId = setAppIconBtn.dataset.setAppIcon || DEFAULT_APP_ICON_ID;
      state.profile.appIcon = iconId;
      const preset = applyAppIcon({ syncNative: true });
      const isAndroid = Boolean(window.AndroidAppIcon);
      state.profileMessage = isAndroid
        ? `App icon updated to ${preset.label} (${preset.glyph})! Home screen icon will refresh when you minimize the app.`
        : `App icon updated to ${preset.label} (${preset.glyph})!`;
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  const resetAppIconBtn = document.getElementById('profile-reset-app-icon-btn');
  if (resetAppIconBtn) {
    resetAppIconBtn.addEventListener('click', () => {
      state.profile.appIcon = DEFAULT_APP_ICON_ID;
      const preset = applyAppIcon({ syncNative: true });
      const isAndroid = Boolean(window.AndroidAppIcon);
      state.profileMessage = isAndroid
        ? `App icon reset to default ${preset.label} (${preset.glyph}). Home screen icon will refresh when you minimize the app.`
        : `App icon reset to default ${preset.label} (${preset.glyph}).`;
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  document.getElementById('settings-check-content-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const statusEl = document.getElementById('settings-content-sync-status');
    btn.disabled = true;
    btn.textContent = 'Checking...';
    const [structRes, res] = await Promise.all([
      syncAppStructure({
        apiBaseUrl: APP_CONFIG.apiBaseUrl,
        githubRepo: state.syncSettings.githubRepo,
        branch: state.syncSettings.githubBranch,
        currentAppVersion: APP_CONFIG.appVersion,
        force: true
      }).catch(() => ({ ok: false })),
      syncContentManifest({
        githubRepo: state.syncSettings.githubRepo,
        branch: state.syncSettings.githubBranch,
        force: true
      }).catch(() => ({ ok: false, error: 'Network error', updatedKeys: [] }))
    ]);
    await Promise.all([
      syncLiveStrokeGuides(APP_CONFIG.apiBaseUrl, { force: true }).catch(() => {}),
      loadLiveNodeRegistry({
        githubRepo: state.syncSettings.githubRepo,
        branch: state.syncSettings.githubBranch,
        force: true
      }).catch(() => {})
    ]);
    btn.disabled = false;
    btn.textContent = '↻ Check Live Updates';
    const parts = [];
    if (structRes?.ok) {
      parts.push(
        structRes.updateRequired
          ? `New structure needs App v${structRes.pendingMinAppVersion}`
          : structRes.updated
            ? `Structure updated to v${structRes.structure.structureVersion}`
            : `Structure v${structRes.structure.structureVersion} current`
      );
    }
    if (res?.ok) {
      parts.push(
        res.updatedKeys?.length
          ? `${res.updatedKeys.length} pack(s) updated`
          : `All ${res.totalBundles || ''} packs current`
      );
    }
    if (statusEl) {
      statusEl.textContent = parts.length
        ? parts.join(' · ')
        : `Offline or unreachable (${res?.error || 'try again later'}). Using cached data.`;
    }
    const toastMsg = structRes?.updated || res?.updatedKeys?.length
      ? 'Live structure, courses & strokes updated!'
      : (structRes?.ok || res?.ok) ? 'Everything is up to date!' : 'Could not reach update server.';
    showAudioToast(toastMsg, structRes?.ok || res?.ok ? 'success' : 'warn');
    if (structRes?.updated) render();
  });
  document.getElementById('settings-show-mascot-chk')?.addEventListener('change', (e) => {
    state.profile.showMascot = Boolean(e.target.checked);
    saveLocalState();
    playSfx('select');
  });
  document.querySelectorAll('[data-daily-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.dailyGoalXp = Number(btn.dataset.dailyGoal) || 50;
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  });
  document.querySelectorAll('[data-stroke-anim-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sp = Number(btn.dataset.strokeAnimSpeed);
      state.profile.strokeAnimSpeed = Number.isFinite(sp) && sp > 0 ? sp : 0.5;
      playSfx('select');
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  });

  const profileForm = document.getElementById('profile-edit-form');
  if (profileForm) {
    profileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(profileForm);
      state.profile.displayName = String(fd.get('displayName') || '').trim();
      state.profile.bio = String(fd.get('bio') || '').trim();
      state.profileMessage = 'Profile saved!';
      saveLocalState();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  document.querySelectorAll('[data-profile-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profileTab = btn.dataset.profileTab || 'courses';
      render();
    });
  });

  document.querySelectorAll('[data-ach-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.achievementFilter = btn.dataset.achCat || 'all';
      render();
    });
  });

  document.querySelectorAll('[data-cal-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.xpCalMode = btn.dataset.calMode === 'heatmap' ? 'heatmap' : 'month';
      render();
    });
  });

  document.querySelectorAll('[data-cal-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.calNav;
      const now = new Date();
      let y = Number.isInteger(state.xpCalYear) ? state.xpCalYear : now.getFullYear();
      let m = Number.isInteger(state.xpCalMonth) ? state.xpCalMonth : now.getMonth();
      if (action === 'today') {
        state.xpCalYear = null;
        state.xpCalMonth = null;
        state.xpCalSelectedIso = getLocalIsoDate(now);
      } else {
        m += action === 'prev' ? -1 : 1;
        if (m < 0) {
          m = 11;
          y -= 1;
        } else if (m > 11) {
          m = 0;
          y += 1;
        }
        state.xpCalYear = y;
        state.xpCalMonth = m;
      }
      render();
    });
  });

  document.querySelectorAll('[data-cal-select]').forEach((cell) => {
    cell.addEventListener('click', () => {
      const iso = cell.dataset.calSelect;
      if (!iso) return;
      state.xpCalSelectedIso = iso;
      render();
    });
  });

  const focusSettingsSection = (id, isOpening, prevRectTop = null) => {
    requestAnimationFrame(() => {
      const target = document.getElementById(`settings-acc-${id}`);
      const tabBtn = document.querySelector(`[data-settings-tab="${id}"]`);
      if (tabBtn && isOpening) {
        tabBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
      if (!target) return;
      const topPadding = window.innerWidth <= 760 ? 78 : 24;
      if (isOpening) {
        const rect = target.getBoundingClientRect();
        const desiredY = Math.max(0, window.scrollY + rect.top - topPadding);
        window.scrollTo({ top: desiredY, behavior: 'smooth' });
      } else if (typeof prevRectTop === 'number') {
        // Keep the collapsed header right under the user's finger instead of jumping
        const rect = target.getBoundingClientRect();
        const delta = rect.top - prevRectTop;
        if (Math.abs(delta) > 2) {
          window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'auto' });
        }
      }
    });
  };

  document.querySelectorAll('[data-settings-accordion]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.settingsAccordion;
      const card = document.getElementById(`settings-acc-${id}`);
      const prevTop = card ? card.getBoundingClientRect().top : null;
      const isOpening = state.settingsOpenSection !== id;
      state.settingsOpenSection = isOpening ? id : '';
      render();
      focusSettingsSection(id, isOpening, prevTop);
    });
  });

  document.querySelectorAll('[data-settings-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.settingsTab;
      state.settingsOpenSection = id;
      render();
      focusSettingsSection(id, true, null);
    });
  });

  // Notifications & Reminders controls (Phase C)
  const notifMaster = document.getElementById('notif-toggle-master');
  if (notifMaster) {
    notifMaster.addEventListener('change', async () => {
      const wantOn = notifMaster.checked;
      state.notificationNotice = '';
      if (wantOn) {
        const status = getNotificationPermissionStatus();
        if (status !== 'granted') {
          const req = await requestNotificationPermission();
          if (req !== 'granted') {
            state.notifications = { ...state.notifications, enabled: false };
            state.notificationNotice =
              req === 'denied'
                ? 'Permission blocked. Allow notifications for Polygot in your device/browser settings.'
                : 'Allow notification permission when prompted to turn on reminders.';
            syncDeviceNotifications();
            render();
            return;
          }
        }
        state.notifications = { ...state.notifications, enabled: true };
        state.notificationNotice = `Reminders scheduled! Daily nudge at ${state.notifications.dailyTime}, streak saver at ${state.notifications.streakTime}.`;
      } else {
        state.notifications = { ...state.notifications, enabled: false };
        state.notificationNotice = 'All reminders paused.';
      }
      syncDeviceNotifications();
      autoBackupToGoogleDrive(false);
      render();
    });
  }

  const notifAllowBtn = document.getElementById('notif-allow-btn');
  if (notifAllowBtn) {
    notifAllowBtn.addEventListener('click', async () => {
      const req = await requestNotificationPermission();
      state.notificationNotice =
        req === 'granted'
          ? 'Notifications allowed! Your reminders are now active.'
          : 'Notifications are still blocked. Check browser or Android notification settings.';
      syncDeviceNotifications();
      render();
    });
  }

  const notifOpenOsBtn = document.getElementById('notif-open-os-btn');
  if (notifOpenOsBtn) {
    notifOpenOsBtn.addEventListener('click', () => {
      openNotificationSystemSettings();
    });
  }

  const bindNotifToggle = (id, key, extraKey = null) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      const next = { ...state.notifications, [key]: el.checked };
      if (extraKey) next[extraKey] = el.checked;
      state.notifications = next;
      state.notificationNotice = '';
      syncDeviceNotifications();
      autoBackupToGoogleDrive(false);
      render();
    });
  };
  bindNotifToggle('notif-toggle-daily', 'dailyReminder');
  bindNotifToggle('notif-toggle-streak', 'streakSaver');
  bindNotifToggle('notif-toggle-flashcards', 'flashcardsDue');
  bindNotifToggle('notif-toggle-updates', 'appUpdates', 'newCourses');

  const bindNotifTime = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      if (!/^\d{2}:\d{2}$/.test(el.value || '')) return;
      state.notifications = { ...state.notifications, [key]: el.value };
      state.notificationNotice = `Schedule updated to ${el.value}.`;
      syncDeviceNotifications();
      autoBackupToGoogleDrive(false);
      render();
    });
  };
  bindNotifTime('notif-daily-time', 'dailyTime');
  bindNotifTime('notif-streak-time', 'streakTime');

  const notifTestBtn = document.getElementById('notif-test-btn');
  if (notifTestBtn) {
    notifTestBtn.addEventListener('click', async () => {
      const activeCourse = getActiveCourse();
      const courseName = activeCourse?.targetLang?.name || 'your language course';
      const res = await sendTestNotification(courseName);
      if (res.ok && !state.notifications.enabled) {
        state.notifications = { ...state.notifications, enabled: true };
        syncDeviceNotifications();
      }
      state.notificationNotice = res.message;
      render();
    });
  }

  document.querySelectorAll('[data-toggle-notif-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleNotifId || '';
      state.expandedNotifId = state.expandedNotifId === id ? null : id;
      render();
    });
  });

  const clearNotifHistoryBtn = document.getElementById('clear-notif-history-btn');
  if (clearNotifHistoryBtn) {
    clearNotifHistoryBtn.addEventListener('click', () => {
      clearNotificationHistory();
      state.expandedNotifId = null;
      render();
    });
  }

  const settingsRefreshCatalogBtn = document.getElementById('settings-refresh-catalog-btn');
  if (settingsRefreshCatalogBtn) {
    settingsRefreshCatalogBtn.addEventListener('click', () => autoRefreshLiveCatalog({ force: true, silent: false }));
  }

  const modalRefreshCatalogBtn = document.getElementById('modal-refresh-catalog-btn');
  if (modalRefreshCatalogBtn) {
    modalRefreshCatalogBtn.addEventListener('click', () => autoRefreshLiveCatalog({ force: true, silent: false }));
  }

  attachFeedbackModalEvents();
  attachPremiumPromoModalEvents();

  // Roles & Course Review Queue bindings
  const saveHandleBtn = document.getElementById('settings-save-handle-btn');
  if (saveHandleBtn) {
    saveHandleBtn.addEventListener('click', () => {
      const val = document.getElementById('settings-creator-handle-input')?.value || '';
      setSavedCreatorHandle(val);
      state.roleNotice = val ? `Identity saved as "${val}".` : 'Creator handle cleared.';
      render();
    });
  }
  document.querySelectorAll('[data-request-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const desiredRole = btn.dataset.requestRole;
      const gUser = getGoogleSession()?.user || getRememberedGoogleUser() || null;
      const url = buildRoleRequestIssueUrl(state.syncSettings.githubRepo, {
        desiredRole,
        email: gUser?.email || '',
        handle: getSavedCreatorHandle()
      });
      openExternalLink(url);
    });
  });
  document.querySelectorAll('[data-test-preview-course]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.testPreviewCourse;
      const entry = getReviewQueue().find((q) => q.id === cid);
      if (!entry) return;
      try {
        const srcUrl =
          entry.jsonUrl ||
          `https://raw.githubusercontent.com/${state.syncSettings.githubRepo}/${state.syncSettings.githubBranch}/${entry.path}`;
        const res = await fetch(srcUrl, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const courseObj = await res.json();
        courseObj._testing = true;
        const idx = state.courses.findIndex((c) => c.id === courseObj.id);
        if (idx >= 0) state.courses[idx] = courseObj;
        else state.courses.push(courseObj);
        if (!state.enrolledCourseIds.includes(courseObj.id)) {
          state.enrolledCourseIds = [...state.enrolledCourseIds, courseObj.id];
        }
        state.activeCourseId = courseObj.id;
        state.view = 'syllabus';
        saveLocalState();
        showAudioToast(`Loaded "${courseObj.title || courseObj.id}" in Tester Preview Mode!`);
        render();
      } catch (err) {
        state.roleNotice = `Could not load preview course: ${err.message}`;
        render();
      }
    });
  });
  document.querySelectorAll('[data-submit-test-verdict]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [cid, status] = btn.dataset.submitTestVerdict.split('|');
      const entry = getReviewQueue().find((q) => q.id === cid);
      if (!entry) return;
      const rating = Number(document.querySelector(`[data-test-rating="${cid}"]`)?.value || 5);
      const notes = String(document.querySelector(`[data-test-notes="${cid}"]`)?.value || '').trim();
      const gUser = getGoogleSession()?.user || getRememberedGoogleUser() || null;
      const tester = getSavedCreatorHandle() || gUser?.email || getDisplayName();
      saveLocalTestReport(cid, { tester, status, rating, notes });
      const url = buildTesterReportIssueUrl(state.syncSettings.githubRepo, entry, { status, rating, notes, tester });
      openExternalLink(url);
      state.roleNotice = `Saved ${rating}★ test report (${status}) and opened GitHub review submission!`;
      render();
    });
  });
  document.querySelectorAll('[data-admin-approve-course]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.adminApproveCourse;
      const entry = getReviewQueue().find((q) => q.id === cid);
      if (!entry) return;
      const gUser = getGoogleSession()?.user || getRememberedGoogleUser() || null;
      const admin = getSavedCreatorHandle() || gUser?.email || 'Admin';
      openExternalLink(buildAdminApprovalIssueUrl(state.syncSettings.githubRepo, entry, { admin }));
    });
  });

  const openAddCourseBtns = [
    document.getElementById('toggle-add-course-btn'),
    document.getElementById('open-add-course-modal-btn'),
    ...document.querySelectorAll('[data-open-add-course]')
  ].filter(Boolean);
  openAddCourseBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.showAddCourseModal = true;
      state.addCourseSearch = '';
      render();
      autoRefreshLiveCatalog({ force: false, silent: true });
    });
  });

  bindCustomSelect('modal-source-lang', (val) => {
    state.pickerSourceLang = val;
    render();
  });

  bindCustomSelect('modal-course-sort', (val) => {
    state.addCourseSort = val;
    render();
  });

  /* Course Info, Ratings, Comments & Share Handlers */
  document.querySelectorAll('[data-open-course-info]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const cid = btn.dataset.openCourseInfo;
      state.courseInfoModalId = cid;
      state.courseReviewNotice = '';
      const existingMine = getCourseReviews(cid).find((r) => r.isMine);
      state.courseReviewDraft = {
        rating: existingMine?.rating || 5,
        comment: existingMine?.comment || ''
      };
      render();
      fetchPublicCourseReviews(state.syncSettings.githubRepo, false).then(() => {
        if (state.courseInfoModalId === cid) render();
      });
    });
  });

  document.querySelectorAll('[data-share-course]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const cid = btn.dataset.shareCourse;
      const loaded = state.courses.find((c) => c.id === cid);
      const url = buildCourseShareUrl({ id: cid, importUrl: loaded?._importUrl || '' });
      const res = await shareOrCopyCourseLink(url, loaded?.title || cid);
      showToast(res === 'shared' ? 'Shared course link!' : `Course link copied: ${url}`);
    });
  });

  const courseInfoBackdrop = document.getElementById('course-info-modal-backdrop');
  if (courseInfoBackdrop) {
    courseInfoBackdrop.addEventListener('click', (e) => {
      if (e.target === courseInfoBackdrop || e.target.closest('#close-course-info-modal')) {
        state.courseInfoModalId = null;
        state.courseReviewNotice = '';
        render();
      }
    });
  }

  const courseInfoStartBtn = document.getElementById('course-info-start-btn');
  if (courseInfoStartBtn) {
    courseInfoStartBtn.addEventListener('click', async () => {
      const cid = courseInfoStartBtn.dataset.courseId;
      state.courseInfoModalId = null;
      state.showAddCourseModal = false;
      await enrollCourse(cid, true);
    });
  }

  document.querySelectorAll('[data-pick-star]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stars = parseInt(btn.dataset.pickStar, 10) || 5;
      const ta = document.getElementById('course-review-comment');
      state.courseReviewDraft = {
        rating: stars,
        comment: ta ? ta.value : state.courseReviewDraft?.comment || ''
      };
      render();
    });
  });

  const courseReviewForm = document.getElementById('course-review-form');
  if (courseReviewForm) {
    courseReviewForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const cid = state.courseInfoModalId;
      if (!cid) return;
      const ta = document.getElementById('course-review-comment');
      const comment = ta ? ta.value.trim() : '';
      const rating = state.courseReviewDraft?.rating || 5;
      state.courseReviewDraft = { rating, comment };
      saveLocalCourseReview(cid, {
        rating,
        comment,
        authorName: getDisplayName()
      });
      state.courseReviewNotice = 'Saved your rating & feedback! Tap "Publish Publicly" to share it with all Polygot learners.';
      autoBackupToGoogleDrive();
      render();
    });
  }

  const publishPublicReviewBtn = document.getElementById('publish-public-review-btn');
  if (publishPublicReviewBtn) {
    publishPublicReviewBtn.addEventListener('click', () => {
      const cid = state.courseInfoModalId;
      if (!cid) return;
      const ta = document.getElementById('course-review-comment');
      const comment = ta ? ta.value.trim() : '';
      const rating = state.courseReviewDraft?.rating || 5;
      state.courseReviewDraft = { rating, comment };
      saveLocalCourseReview(cid, {
        rating,
        comment,
        authorName: getDisplayName()
      });
      const loaded = state.courses.find((c) => c.id === cid);
      const issueUrl = buildPublicReviewIssueUrl({
        courseId: cid,
        courseTitle: loaded?.title || cid,
        rating,
        comment,
        repo: state.syncSettings.githubRepo
      });
      openExternalLink(issueUrl);
      state.courseReviewNotice = 'Opened GitHub to publish your review publicly — once submitted, everyone on Polygot will see it!';
      render();
    });
  }

  const refreshCourseReviewsBtn = document.getElementById('refresh-course-reviews-btn');
  if (refreshCourseReviewsBtn) {
    refreshCourseReviewsBtn.addEventListener('click', async () => {
      await fetchPublicCourseReviews(state.syncSettings.githubRepo, true);
      showToast('Refreshed community course reviews.');
      render();
    });
  }

  const modalSearchInput = document.getElementById('modal-course-search');
  if (modalSearchInput) {
    modalSearchInput.addEventListener('input', (e) => {
      state.addCourseSearch = e.target.value;
      const raw = state.addCourseSearch.trim();
      const q = raw.toLowerCase();
      let shown = 0;
      document.querySelectorAll('[data-modal-course-item]').forEach((row) => {
        const hay = (row.dataset.modalCourseItem || '').toLowerCase();
        const visible = !q || hay.includes(q);
        row.style.display = visible ? '' : 'none';
        if (visible) shown += 1;
      });
      const clearBtn = document.getElementById('modal-course-search-clear');
      if (clearBtn) clearBtn.style.display = q ? '' : 'none';
      const emptyBox = document.getElementById('modal-course-empty');
      if (emptyBox) {
        emptyBox.style.display = shown === 0 ? '' : 'none';
        const q1 = document.getElementById('modal-empty-query');
        const q2 = document.getElementById('modal-empty-btn-query');
        const reqBtn = document.getElementById('modal-request-lang-btn');
        if (q1) q1.textContent = raw;
        if (q2) q2.textContent = raw;
        if (reqBtn) reqBtn.dataset.requestLanguage = raw;
      }
    });
  }
  const modalCourseSearchClear = document.getElementById('modal-course-search-clear');
  if (modalCourseSearchClear) {
    modalCourseSearchClear.addEventListener('click', () => {
      state.addCourseSearch = '';
      const inp = document.getElementById('modal-course-search');
      if (inp) {
        inp.value = '';
        inp.dispatchEvent(new Event('input'));
        inp.focus();
      }
    });
  }
  document.querySelectorAll('[data-request-language]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = String(btn.dataset.requestLanguage || '').trim();
      state.showAddCourseModal = false;
      state.feedbackDraft = {
        kind: 'idea',
        title: lang ? `Language Request: ${lang}` : 'Language Request',
        description: lang ? `I would love to learn ${lang} on Polygot.` : '',
        contact: state.feedbackDraft?.contact || getGoogleSession()?.user?.email || ''
      };
      state.feedbackResult = null;
      state.showFeedbackModal = true;
      render();
    });
  });

  const addCourseModalBackdrop = document.getElementById('add-course-modal-backdrop');
  if (addCourseModalBackdrop) {
    addCourseModalBackdrop.addEventListener('click', (e) => {
      if (e.target === addCourseModalBackdrop || e.target.closest('#close-add-course-modal')) {
        state.showAddCourseModal = false;
        render();
      }
    });
  }

  document.querySelectorAll('[data-modal-enroll-course]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.modalEnrollCourse;
      state.showAddCourseModal = false;
      await enrollCourse(cid, true);
    });
  });

  bindCustomSelect('script-tab-select', (val) => {
    state.activeScriptTab = val;
    state.scriptDrill = null;
    state.drawSession = null;
    render();
  });

  bindCustomSelect('script-practice-select', (val) => {
    if (val === 'trace') openDrawSession(getScriptSetForCourse(course), state.activeScriptTab, null);
    else if (val === 'write-test') openRandomWriteTest(getScriptSetForCourse(course), state.activeScriptTab);
    else if (val === 'word-write') openWordWriteSession(course);
    else if (val === 'quiz') startScriptDrill(getScriptSetForCourse(course), state.activeScriptTab);
  });

  bindCustomSelect('profile-source-lang', (val) => {
    state.pickerSourceLang = val;
    render();
  });

  document.querySelectorAll('[data-enroll-course]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.enrollCourse;
      await enrollCourse(cid, false);
      const target = state.courses.find((c) => c.id === cid);
      if (target) {
        state.profileMessage = `Added "${target.sourceLang.name} → ${target.targetLang.name}" to your active courses!`;
        render();
      }
    });
  });

  document.querySelectorAll('[data-unenroll-course]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.unenrollCourse;
      const target = state.courses.find((c) => c.id === cid);
      const label = target ? `${target.sourceLang.name} → ${target.targetLang.name}` : cid;
      if (!confirm(`Remove "${label}" from your active courses? (Your saved lesson progress will be kept if you re-add it later.)`)) return;
      state.profileMessage = `Removed "${label}" from active courses.`;
      unenrollCourse(cid);
    });
  });

  bindCustomSelect('section-select', (val) => {
    state.selectedSectionId = val;
    state.shouldScrollToActiveLesson = true;
    render();
  });

  document.querySelectorAll('[data-select-section]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedSectionId = btn.dataset.selectSection;
      render();
    });
  });

  document.querySelectorAll('[data-guidebook]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lessonSheet = null;
      openGuidebook(btn.dataset.guidebook);
    });
  });

  document.querySelectorAll('[data-jump-quiz]').forEach((btn) => {
    btn.addEventListener('click', () => openPlacementQuiz(course, btn.dataset.jumpQuiz));
  });

  document.querySelectorAll('[data-open-sheet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [unitId, lessonId] = btn.dataset.openSheet.split('|');
      const unit = getAllUnits(course).find((u) => u.id === unitId);
      const lesson = unit?.lessons.find((l) => l.id === lessonId);
      if (!lesson) return;
      state.lessonSheet = { unit, lesson };
      render();
    });
  });

  const sheetBackdrop = document.getElementById('sheet-backdrop');
  if (sheetBackdrop) {
    sheetBackdrop.addEventListener('click', (e) => {
      if (e.target === sheetBackdrop) {
        state.lessonSheet = null;
        render();
      }
    });
  }

  document.querySelectorAll('[data-start-lesson]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lessonSheet = null;
      const [unitId, lessonId] = btn.dataset.startLesson.split('|');
      startLesson(unitId, lessonId);
    });
  });

  document.querySelectorAll('[data-speak]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      speakText(btn.dataset.speak, btn.dataset.speakLocale || course.targetLang.speechLocale);
    });
  });

  // Reusable Lesson Node interactions (quiz_card, reveal toggles, writing_pad, embed_module)
  document.querySelectorAll('[data-node-quiz-option]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const rootEl = btn.closest('[data-node-quiz-root]');
      if (!rootEl) return;
      const expected = String(rootEl.dataset.nodeQuizAnswer || '');
      const picked = String(btn.dataset.nodeQuizOption || '');
      const isRight = picked.trim().toLowerCase() === expected.trim().toLowerCase();
      rootEl.querySelectorAll('[data-node-quiz-option]').forEach((optBtn) => {
        optBtn.style.borderColor = '';
        optBtn.style.background = '';
        optBtn.style.color = '';
      });
      btn.style.borderColor = isRight ? '#10b981' : '#fb7185';
      btn.style.background = isRight ? 'rgba(16,185,129,0.16)' : 'rgba(251,113,133,0.16)';
      btn.style.color = isRight ? '#10b981' : '#fb7185';
      const fb = rootEl.querySelector('.node-quiz-feedback');
      if (fb) {
        const exp = String(fb.dataset.nodeExplanation || '');
        fb.style.display = 'block';
        fb.style.borderLeft = `3px solid ${isRight ? '#10b981' : '#fb7185'}`;
        fb.innerHTML = isRight
          ? `<strong>✅ Correct!</strong>${exp ? ` ${escapeHtml(exp)}` : ''}`
          : `<strong>❌ Not quite.</strong> Try again!`;
      }
      playSfx(isRight ? 'correct' : 'wrong');
    });
  });

  document.querySelectorAll('[data-node-toggle-reveal]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wrap = btn.closest('.node-audio-card, .node-declarative, .card') || btn.parentElement?.parentElement || document;
      const target = wrap.querySelector('.node-reveal-body');
      if (!target) return;
      const shown = target.style.display !== 'none';
      target.style.display = shown ? 'none' : (target.dataset.nodeRevealDisplay || 'block');
      if (btn.textContent.includes('Transcript')) {
        btn.textContent = shown ? 'Show Transcript' : 'Hide Transcript';
      }
    });
  });

  document.querySelectorAll('[data-node-open-writing]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const glyph = btn.dataset.nodeOpenWriting || '';
      const loc = btn.dataset.nodeLocale || course.targetLang.speechLocale;
      const isRtl = course.targetLang?.dir === 'rtl';
      if (glyph && typeof openRoughbookModal === 'function') {
        openRoughbookModal([{ glyph }], loc, isRtl, glyph);
      }
    });
  });

  document.querySelectorAll('[data-open-embedded-course]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const targetCourseId = btn.dataset.openEmbeddedCourse || '';
      if (!targetCourseId) return;
      state.lessonSheet = null;
      const loaded = await ensureCourseLoaded(targetCourseId).catch(() => null);
      if (loaded) {
        state.activeCourseId = targetCourseId;
        state.view = 'syllabus';
        render();
      } else {
        showAudioToast(`Could not load module "${targetCourseId}".`, 'warn');
      }
    });
  });

  /* Characters Tab & Drawing Board Events */
  document.querySelectorAll('[data-script-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeScriptTab = btn.dataset.scriptTab;
      state.drawSession = null;
      render();
    });
  });

  paintGhostThumbCanvases(document);
  document.querySelectorAll('[data-char-tap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const glyph = btn.dataset.charTap;
      openDrawSession(getScriptSetForCourse(course), state.activeScriptTab, glyph);
    });
  });

  const startDrawModeBtn = document.getElementById('start-draw-mode-btn');
  if (startDrawModeBtn) {
    startDrawModeBtn.addEventListener('click', () => {
      openDrawSession(getScriptSetForCourse(course), state.activeScriptTab, null);
    });
  }

  const startWriteTestBtn = document.getElementById('start-write-test-btn');
  if (startWriteTestBtn) {
    startWriteTestBtn.addEventListener('click', () => {
      openRandomWriteTest(getScriptSetForCourse(course), state.activeScriptTab);
    });
  }

  const startWordWriteBtn = document.getElementById('start-word-write-btn');
  if (startWordWriteBtn) {
    startWordWriteBtn.addEventListener('click', () => {
      openWordWriteSession(course);
    });
  }

  if (state.view === 'characters' && state.drawSession) {
    const ds = state.drawSession;
    const isWordMode = ds.mode === 'word-write';
    const isTestMode = ds.mode === 'write-test';

    const closeDrawBtn = document.getElementById('close-draw-btn');
    if (closeDrawBtn) {
      closeDrawBtn.addEventListener('click', () => {
        closeCharacterSubView();
      });
    }

    const restartDrawBtn = document.getElementById('restart-draw-mode-btn');
    if (restartDrawBtn) {
      restartDrawBtn.addEventListener('click', () => {
        if (isWordMode) openWordWriteSession(course);
        else openRandomWriteTest(getScriptSetForCourse(course), state.activeScriptTab);
      });
    }

    if (!ds.completed) {
      const ch = ds.items[ds.index];
      const canvasWrap = document.querySelector('.draw-canvas-wrap');
      if (canvasWrap) {
        state.drawController = mountDrawBoard(canvasWrap, {
          glyph: ch.glyph,
          width: isWordMode ? 520 : 340,
          height: isWordMode ? 170 : 340,
          ruled: isWordMode,
          rtl: course.targetLang?.dir === 'rtl',
          guideMode: ds.guideMode,
          customStrokes: ch.strokes || course?.characterStrokes?.[ch.glyph] || null,
          strokes: ds.strokes,
          onStrokesChange: (updated) => {
            ds.strokes = updated;
          }
        });
        if (ds.result && state.drawController) {
          state.drawController.showOverlay();
        }
        const strokePill = document.getElementById('draw-stroke-count-pill');
        if (strokePill && state.drawController && typeof state.drawController.getStrokeCount === 'function') {
          const sc = state.drawController.getStrokeCount();
          if (sc > 0) {
            strokePill.textContent = sc === 1 ? '1 stroke' : `${sc} strokes`;
            strokePill.style.display = 'inline-flex';
          }
        }
      }

      document.querySelectorAll('[data-write-step]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sIdx = Math.max(0, Math.min(WRITE_STEPS.length - 1, Number(btn.dataset.writeStep) || 0));
          ds.stepIndex = sIdx;
          ds.guideMode = WRITE_STEPS[sIdx].mode;
          ds.strokes = [];
          ds.result = null;
          playSfx('select');
          render();
        });
      });

      const undoBtn = document.getElementById('draw-undo-btn');
      if (undoBtn) {
        undoBtn.addEventListener('click', () => {
          ds.result = null;
          state.drawController?.undo();
          playSfx('tileRemove');
          render();
        });
      }

      const clearBtn = document.getElementById('draw-clear-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          ds.strokes = [];
          ds.result = null;
          state.drawController?.clear();
          playSfx('tileRemove');
          render();
        });
      }

      const guideBtn = document.getElementById('draw-guide-btn');
      if (guideBtn) {
        guideBtn.addEventListener('click', () => {
          const order = ['step', 'arrows', 'full', 'faint', 'off'];
          const nextMode = order[(order.indexOf(ds.guideMode) + 1) % order.length];
          ds.guideMode = nextMode;
          playSfx('select');
          if (state.drawController) state.drawController.setGuide(nextMode);
          guideBtn.textContent = `👁 ${guideLabels[nextMode] || 'Guide'}`;
        });
      }
      const animBtn = document.getElementById('draw-animate-btn');
      if (animBtn && state.drawController?.playAnimation) {
        animBtn.addEventListener('click', () => {
          playSfx('select');
          animBtn.disabled = true;
          animBtn.textContent = '⏳ Playing...';
          const animSpeed = Math.max(0.2, Math.min(2.5, Number(state.profile.strokeAnimSpeed) || 0.5));
          state.drawController.playAnimation(animSpeed, () => {
            animBtn.disabled = false;
            animBtn.textContent = '▶ Animate';
          });
        });
      }
      const roughBtn = document.getElementById('draw-roughbook-btn');
      if (roughBtn) {
        roughBtn.addEventListener('click', () => {
          playSfx('select');
          openRoughbookModal(ds.items, ds.speechLocale, Boolean(ds.rtl), ds.items[ds.index]?.glyph || '');
        });
      }

      const checkBtn = document.getElementById('draw-check-btn');
      if (checkBtn) {
        checkBtn.addEventListener('click', () => {
          if (!state.drawController) return;
          const res = state.drawController.evaluate();
          ds.result = res;
          playSfx(res.passed ? 'correct' : 'wrong');
          if (res.passed) {
            ds.passedCount += 1;
            if (!isWordMode && !isTestMode) {
              if (!Array.isArray(ds.stepCounts)) ds.stepCounts = [0, 0, 0, 0];
              const sIdx = Math.max(0, Math.min(3, Number(ds.stepIndex) || 0));
              ds.stepCounts[sIdx] = (ds.stepCounts[sIdx] || 0) + 1;
              const doneSteps = ds.stepCounts.filter((n) => n > 0).length;
              state.progress.charMastery[ch.glyph] = Math.max(state.progress.charMastery[ch.glyph] || 0, doneSteps);
            } else if (!isWordMode) {
              state.progress.charMastery[ch.glyph] = Math.min(4, (state.progress.charMastery[ch.glyph] || 0) + 1);
            }
            awardXp(isWordMode ? 10 : 5);
            recordStudyActivity();
            saveLocalState();
            autoBackupToGoogleDrive(false);
            speakText(ch.glyph, ds.speechLocale);
          }
          render();
        });
      }

      const repeatBtn = document.getElementById('draw-repeat-btn');
      if (repeatBtn) {
        repeatBtn.addEventListener('click', () => {
          // Repeat the exact current step as many times as the user wants
          ds.strokes = [];
          ds.result = null;
          speakText(ch.glyph, ds.speechLocale);
          render();
        });
      }

      const nextStepBtn = document.getElementById('draw-next-step-btn');
      if (nextStepBtn) {
        nextStepBtn.addEventListener('click', () => {
          const nextIdx = Math.min(WRITE_STEPS.length - 1, (Number(ds.stepIndex) || 0) + 1);
          ds.stepIndex = nextIdx;
          ds.guideMode = WRITE_STEPS[nextIdx].mode;
          ds.strokes = [];
          ds.result = null;
          speakText(ch.glyph, ds.speechLocale);
          render();
        });
      }

      const stepItem = (delta) => {
        const nextIdx = ds.index + delta;
        if (nextIdx < 0) return;
        if (nextIdx >= ds.items.length) {
          if (isTestMode || isWordMode) {
            ds.completed = true;
            awardXp(30);
            recordStudyActivity();
            saveLocalState();
            playSfx('complete');
            render();
          }
          return;
        }
        ds.index = nextIdx;
        const nextCh = ds.items[nextIdx];
        if (isTestMode) {
          ds.guideMode = 'off';
        } else if (isWordMode) {
          ds.guideMode = 'full';
        } else {
          ds.stepIndex = 0;
          ds.stepCounts = [0, 0, 0, 0];
          ds.guideMode = WRITE_STEPS[0].mode;
        }
        ds.strokes = [];
        ds.result = null;
        speakText(nextCh.glyph, ds.speechLocale);
        render();
      };

      const prevBtn = document.getElementById('draw-prev-btn');
      if (prevBtn) prevBtn.addEventListener('click', () => stepItem(-1));
      const nextBtn = document.getElementById('draw-next-btn');
      if (nextBtn) nextBtn.addEventListener('click', () => stepItem(1));
      const nextSideBtn = document.getElementById('draw-next-btn-side');
      if (nextSideBtn) nextSideBtn.addEventListener('click', () => stepItem(1));
    }
  }

  const startScriptBtn = document.getElementById('start-script-drill-btn');
  if (startScriptBtn) {
    startScriptBtn.addEventListener('click', () => {
      startScriptDrill(getScriptSetForCourse(course), state.activeScriptTab);
    });
  }

  const closeScriptBtn = document.getElementById('close-script-drill');
  if (closeScriptBtn) {
    closeScriptBtn.addEventListener('click', () => {
      closeCharacterSubView();
    });
  }

  const retryScriptBtn = document.getElementById('retry-script-drill');
  if (retryScriptBtn) {
    retryScriptBtn.addEventListener('click', () => {
      startScriptDrill(getScriptSetForCourse(course), state.activeScriptTab);
    });
  }

  document.querySelectorAll('[data-script-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = state.scriptDrill;
      const q = d.questions[d.index];
      d.answered = true;
      d.selectedGlyph = btn.dataset.scriptOpt;
      d.wasCorrect = d.selectedGlyph === q.correctGlyph;
      playSfx(d.wasCorrect ? 'correct' : 'wrong');
      if (d.wasCorrect) {
        d.correctCount += 1;
        state.progress.charMastery[q.ch.glyph] = Math.min(3, (state.progress.charMastery[q.ch.glyph] || 0) + 1);
      }
      speakText(q.ch.glyph, d.speechLocale);
      saveLocalState();
      render();
    });
  });

  const nextScriptQ = document.getElementById('next-script-q');
  if (nextScriptQ) {
    nextScriptQ.addEventListener('click', () => {
      const d = state.scriptDrill;
      d.index += 1;
      d.answered = false;
      d.selectedGlyph = null;
      if (d.index >= d.questions.length) {
        awardXp(20);
        recordStudyActivity();
        saveLocalState();
        playSfx('complete');
      } else {
        playSfx('select');
      }
      render();
    });
  }

  /* Placement Quiz Events */
  const startPlaceBtn = document.getElementById('start-placement-btn');
  if (startPlaceBtn) {
    startPlaceBtn.addEventListener('click', () => {
      state.placementSession.showIntro = false;
      playSfx('select');
      render();
    });
  }

  const skipPlaceBtn = document.getElementById('skip-placement-btn');
  if (skipPlaceBtn) {
    skipPlaceBtn.addEventListener('click', () => {
      playSfx('select');
      unlockUnitDirectly(course, state.placementSession.unit.id);
    });
  }

  const retryPlaceBtn = document.getElementById('retry-placement-btn');
  if (retryPlaceBtn) {
    retryPlaceBtn.addEventListener('click', () => {
      playSfx('select');
      openPlacementQuiz(course, state.placementSession.unit.id);
    });
  }

  document.querySelectorAll('[data-place-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = state.placementSession;
      const q = p.questions[p.index];
      p.answered = true;
      p.selectedId = btn.dataset.placeOpt;
      p.wasCorrect = p.selectedId === q.correctId;
      playSfx(p.wasCorrect ? 'correct' : 'wrong');
      if (p.wasCorrect) p.correctCount += 1;
      render();
    });
  });

  const nextPlaceBtn = document.getElementById('next-place-btn');
  if (nextPlaceBtn) {
    nextPlaceBtn.addEventListener('click', () => {
      const p = state.placementSession;
      p.index += 1;
      p.answered = false;
      p.selectedId = null;
      if (p.index >= p.questions.length) {
        const pct = Math.round((p.correctCount / p.questions.length) * 100);
        if (pct >= 80) {
          state.progress.unlockedUnits[`${course.id}:${p.unit.id}`] = true;
          awardXp(40);
          recordStudyActivity();
          saveLocalState();
          autoBackupToGoogleDrive(true);
          playSfx('complete');
        } else {
          playSfx('wrong');
        }
      } else {
        playSfx('select');
      }
      render();
    });
  }

  /* Lesson Runner Events */
  const beginDrills = document.getElementById('begin-drills-btn');
  if (beginDrills) {
    beginDrills.addEventListener('click', () => {
      state.lessonSession.showIntro = false;
      playSfx('select');
      render();
    });
  }

  document.querySelectorAll('[data-option-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const session = state.lessonSession;
      const ex = session.exercises[session.index];
      session.answered = true;
      session.selectedId = btn.dataset.optionId;
      session.wasCorrect = session.selectedId === ex.correctId;
      playSfx(session.wasCorrect ? 'correct' : 'wrong');
      if (session.wasCorrect) {
        session.correctCount += 1;
      } else if (!state.progress.chillMode) {
        state.progress.hearts = Math.max(0, state.progress.hearts - 1);
      }
      render();
    });
  });

  const typeForm = document.getElementById('type-answer-form');
  if (typeForm) {
    const typeInput = document.getElementById('type-answer-input');
    if (typeInput) {
      typeInput.addEventListener('input', () => {
        if (state.lessonSession) {
          state.lessonSession.typedValue = typeInput.value;
        }
      });
    }
    const sugToggleBtn = document.getElementById('type-sug-toggle-btn');
    if (sugToggleBtn) {
      sugToggleBtn.addEventListener('click', () => {
        const session = state.lessonSession;
        if (!session || session.answered) return;
        if (typeInput) session.typedValue = typeInput.value;
        session.showTypeSuggestions = !session.showTypeSuggestions;
        playSfx('select');
        render();
      });
    }
    const sugClearBtn = document.getElementById('type-sug-clear-btn');
    if (sugClearBtn) {
      sugClearBtn.addEventListener('click', () => {
        const session = state.lessonSession;
        if (!session || session.answered) return;
        session.typedValue = '';
        playSfx('tileRemove');
        render();
      });
    }
    document.querySelectorAll('[data-type-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const session = state.lessonSession;
        if (!session || session.answered) return;
        const ex = session.exercises[session.index];
        const sug = ex?.suggestions || { mode: 'replace', joiner: '' };
        const chip = btn.dataset.typeChip || '';
        const current = typeInput ? typeInput.value : (session.typedValue || '');
        if (sug.mode === 'replace') {
          session.typedValue = chip;
        } else {
          const joiner = sug.joiner ?? '';
          session.typedValue = current ? `${current.replace(/\s+$/, '')}${joiner}${chip}` : chip;
        }
        if (typeInput) {
          typeInput.value = session.typedValue;
          typeInput.focus();
          const len = typeInput.value.length;
          try { typeInput.setSelectionRange(len, len); } catch {}
        }
        playSfx('tileAdd');
      });
    });
    typeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('type-answer-input');
      const session = state.lessonSession;
      const ex = session.exercises[session.index];
      session.typedValue = input.value;
      session.answered = true;
      session.wasCorrect = ex.acceptedAnswers.includes(normalizeAnswer(input.value));
      playSfx(session.wasCorrect ? 'correct' : 'wrong');
      if (session.wasCorrect) {
        session.correctCount += 1;
      } else if (!state.progress.chillMode) {
        state.progress.hearts = Math.max(0, state.progress.hearts - 1);
      }
      render();
    });
  }

  const advanceLessonExercise = () => {
    const session = state.lessonSession;
    if (!session) return;
    session.index += 1;
    session.answered = false;
    session.selectedId = null;
    session.typedValue = '';
    session.showTypeSuggestions = false;
    session.wordBankSelected = [];
    session.wordPeek = null;
    session.wbPeekMode = false;
    session.lessonDrawStrokes = [];
    session.lessonDrawResult = null;
    session.lessonDrawGuideMode = null;
    session.lessonDrawController = null;

    if (session.index >= session.exercises.length) {
      const key = `${course.id}:${session.lesson.id}`;
      const rewards = session.lesson.rewards || {};
      const xpAward = Number(rewards.xpBonus) > 0 ? Number(rewards.xpBonus) : 25;
      state.progress.completedLessons[key] = true;
      awardXp(xpAward);
      state.progress.hearts = 5;
      if (rewards.badgeTitle) {
        if (!Array.isArray(state.progress.earnedBadges)) state.progress.earnedBadges = [];
        const badgeId = `${course.id}:${session.lesson.id}`;
        if (!state.progress.earnedBadges.some((b) => b.id === badgeId)) {
          state.progress.earnedBadges.push({
            id: badgeId,
            title: rewards.badgeTitle,
            icon: rewards.badgeIcon || '🏅',
            courseId: course.id,
            earnedAt: new Date().toISOString()
          });
        }
      }
      recordStudyActivity();
      (session.lesson.items || []).forEach((item) => {
        if (!state.srs[item.id]) state.srs[item.id] = createCardState(item.id);
      });
      saveLocalState();
      autoBackupToGoogleDrive(true);
      playSfx('complete');
    } else {
      playSfx('select');
    }
    render();
  };

  // Word-Peek (Tap-a-Word Meaning Popup) & Word-Bank events
  const openWordPeekFor = (word, role, precomputedHint = null) => {
    const session = state.lessonSession;
    if (!session) return;
    const ex = session.exercises[session.index];
    const hint = precomputedHint || lookupWordMeaning(word, role, session.lessonGlossary, ex?.item);
    if (!hint) return;
    const isTarget = role !== 'source';
    const speakTextVal = isTarget ? hint.word : (hint.matched === 'context' ? (hint.focusTerm || ex?.item?.term || '') : (hint.meaning || ''));
    const speakLocale = course.targetLang?.speechLocale || '';
    session.wordPeek = {
      ...hint,
      wordDir: isTarget ? (course.targetLang?.dir || 'ltr') : (course.sourceLang?.dir || 'ltr'),
      meaningDir: isTarget ? (course.sourceLang?.dir || 'ltr') : (course.targetLang?.dir || 'ltr'),
      speakText: speakTextVal,
      speakLocale
    };
    playSfx('select');
    if (isTarget && speakTextVal) {
      speakText(speakTextVal, speakLocale);
    }
    render();
  };

  document.querySelectorAll('[data-peek-word]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openWordPeekFor(btn.dataset.peekWord, btn.dataset.peekRole || 'target');
    });
  });

  const wbPeekToggleBtn = document.getElementById('wb-peek-toggle-btn');
  if (wbPeekToggleBtn) {
    wbPeekToggleBtn.addEventListener('click', () => {
      const session = state.lessonSession;
      if (!session) return;
      session.wbPeekMode = !session.wbPeekMode;
      if (!session.wbPeekMode) session.wordPeek = null;
      playSfx('select');
      render();
    });
  }

  document.querySelectorAll('[data-wb-peek-tile]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const session = state.lessonSession;
      if (!session) return;
      const ex = session.exercises[session.index];
      const tile = (ex?.bankTiles || []).find((t) => t.uid === btn.dataset.wbPeekTile);
      if (!tile) return;
      const tileRole = ex.direction === 'to-source' ? 'source' : 'target';
      openWordPeekFor(tile.text, tileRole, tile.hint || null);
    });
  });

  const wordPeekCloseBtn = document.getElementById('word-peek-close-btn');
  if (wordPeekCloseBtn) {
    wordPeekCloseBtn.addEventListener('click', () => {
      if (state.lessonSession) {
        state.lessonSession.wordPeek = null;
        render();
      }
    });
  }

  document.querySelectorAll('[data-wb-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const session = state.lessonSession;
      if (!session) return;
      const ex = session.exercises[session.index];
      const uid = btn.dataset.wbPick;
      if (session.wbPeekMode) {
        const tile = (ex?.bankTiles || []).find((t) => t.uid === uid);
        if (tile) {
          const tileRole = ex.direction === 'to-source' ? 'source' : 'target';
          openWordPeekFor(tile.text, tileRole, tile.hint || null);
        }
        return;
      }
      if (session.answered) return;
      if (!session.wordBankSelected.includes(uid)) {
        session.wordBankSelected = [...session.wordBankSelected, uid];
        const tile = (ex?.bankTiles || []).find((t) => t.uid === uid);
        if (tile && ex?.direction === 'to-target') {
          speakText(tile.text, course.targetLang?.speechLocale);
        }
        playSfx('tileAdd');
        render();
      }
    });
  });

  document.querySelectorAll('[data-wb-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const session = state.lessonSession;
      if (!session || session.answered) return;
      const uid = btn.dataset.wbRemove;
      session.wordBankSelected = session.wordBankSelected.filter((id) => id !== uid);
      playSfx('tileRemove');
      render();
    });
  });

  const wbClearBtn = document.getElementById('wb-clear-btn');
  if (wbClearBtn) {
    wbClearBtn.addEventListener('click', () => {
      if (!state.lessonSession || state.lessonSession.answered) return;
      state.lessonSession.wordBankSelected = [];
      playSfx('tileRemove');
      render();
    });
  }

  const wbCheckBtn = document.getElementById('wb-check-btn');
  if (wbCheckBtn) {
    wbCheckBtn.addEventListener('click', () => {
      const session = state.lessonSession;
      if (!session || session.answered) return;
      const ex = session.exercises[session.index];
      const tileByUid = new Map((ex.bankTiles || []).map((t) => [t.uid, t.text]));
      const builtSentence = (session.wordBankSelected || []).map((uid) => tileByUid.get(uid) || '').join(' ');
      session.answered = true;
      session.wasCorrect = normalizeAnswer(builtSentence) === ex.expectedNorm;
      playSfx(session.wasCorrect ? 'correct' : 'wrong');
      if (session.wasCorrect) {
        session.correctCount += 1;
        awardXp(10);
      } else if (!state.progress.chillMode) {
        state.progress.hearts = Math.max(0, state.progress.hearts - 1);
      }
      if (ex.speakValue) speakText(ex.speakValue, course.targetLang?.speechLocale);
      saveLocalState();
      render();
    });
  }

  // Tip activity continue button
  const tipContinueBtn = document.getElementById('tip-continue-btn');
  if (tipContinueBtn) {
    tipContinueBtn.addEventListener('click', () => {
      if (state.lessonSession) {
        state.lessonSession.correctCount += 1;
      }
      advanceLessonExercise();
    });
  }

  // In-lesson Writing activity drawboard
  const lessonDrawWrap = document.getElementById('lesson-draw-wrap');
  if (lessonDrawWrap && state.lessonSession && !state.lessonSession.showIntro) {
    const session = state.lessonSession;
    const ex = session.exercises[session.index];
    if (ex && ex.type === 'writing') {
      const wGuide = session.lessonDrawGuideMode || ex.guideMode || 'arrows';
      session.lessonDrawController = mountDrawBoard(lessonDrawWrap, {
        glyph: ex.glyph,
        width: ex.ruled ? 500 : 320,
        height: ex.ruled ? 170 : 320,
        ruled: ex.ruled,
        rtl: course.targetLang?.dir === 'rtl',
        guideMode: wGuide,
        customStrokes: ex.strokes || course?.characterStrokes?.[ex.glyph] || null,
        strokes: session.lessonDrawStrokes || [],
        onStrokesChange: (updated) => {
          session.lessonDrawStrokes = updated;
        }
      });
      if (session.lessonDrawResult && session.lessonDrawController) {
        session.lessonDrawController.showOverlay();
      }
      document.getElementById('lesson-draw-undo')?.addEventListener('click', () => {
        session.lessonDrawResult = null;
        session.lessonDrawController?.undo();
        playSfx('tileRemove');
        render();
      });
      document.getElementById('lesson-draw-clear')?.addEventListener('click', () => {
        session.lessonDrawStrokes = [];
        session.lessonDrawResult = null;
        session.lessonDrawController?.clear();
        playSfx('tileRemove');
        render();
      });
      document.getElementById('lesson-draw-guide')?.addEventListener('click', () => {
        const order = ['arrows', 'full', 'faint', 'off'];
        const cur = session.lessonDrawGuideMode || ex.guideMode || 'arrows';
        session.lessonDrawGuideMode = order[(order.indexOf(cur) + 1) % order.length];
        playSfx('select');
        render();
      });
      document.getElementById('lesson-draw-check')?.addEventListener('click', () => {
        if (!session.lessonDrawController) return;
        const res = session.lessonDrawController.evaluate();
        session.lessonDrawResult = res;
        playSfx(res.passed ? 'correct' : 'wrong');
        if (res.passed) {
          session.answered = true;
          session.wasCorrect = true;
          session.correctCount += 1;
          awardXp(10);
          speakText(ex.glyph, course.targetLang?.speechLocale);
          saveLocalState();
        }
        render();
      });
    }
  }

  const nextEx = document.getElementById('next-exercise-btn');
  if (nextEx) {
    nextEx.addEventListener('click', advanceLessonExercise);
  }

  /* Flashcard Events */
  document.querySelectorAll('[data-fc-filter]').forEach((btn) => {
    btn.addEventListener('click', () => openFlashcards(btn.dataset.fcFilter));
  });

  const flashcardBox = document.getElementById('flashcard-box');
  const swipeWrap = document.getElementById('flashcard-swipe-wrap');
  if (window.__polygotCardKeyHandler) {
    window.removeEventListener('keydown', window.__polygotCardKeyHandler);
    window.__polygotCardKeyHandler = null;
  }

  if (flashcardBox && swipeWrap) {
    const badgeRight = document.getElementById('swipe-badge-right');
    const badgeLeft = document.getElementById('swipe-badge-left');
    let swipingOut = false;

    const toggleCardFlip = () => {
      if (swipingOut) return;
      state.flashcardSession.flipped = !state.flashcardSession.flipped;
      flashcardBox.classList.toggle('is-flipped', state.flashcardSession.flipped);
      playSfx('flip');
    };

    // Natural carousel direction: Swipe LEFT -> Next card, Swipe RIGHT -> Previous card
    const triggerSwipe = (dir) => {
      if (swipingOut) return;
      if (dir === 'right' && state.flashcardSession.index <= 0) {
        swipeWrap.style.transform = '';
        if (badgeRight) badgeRight.style.opacity = '0';
        return;
      }
      swipingOut = true;
      playSfx('flip');
      swipeWrap.classList.remove('is-dragging');
      if (badgeLeft) badgeLeft.style.opacity = dir === 'left' ? '1' : '0';
      if (badgeRight) badgeRight.style.opacity = dir === 'right' ? '1' : '0';
      swipeWrap.classList.add(dir === 'left' ? 'swipe-out-left' : 'swipe-out-right');
      setTimeout(() => {
        if (dir === 'left') goNextFlashcard();
        else goPrevFlashcard();
      }, 200);
    };

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let deltaX = 0;
    let tracking = false;
    let moved = false;
    let usedTouch = false;

    const resetTransform = () => {
      swipeWrap.style.transform = '';
      if (badgeRight) badgeRight.style.opacity = '0';
      if (badgeLeft) badgeLeft.style.opacity = '0';
    };

    const onStart = (clientX, clientY) => {
      if (swipingOut) return;
      startX = clientX;
      startY = clientY;
      startTime = Date.now();
      deltaX = 0;
      tracking = true;
      moved = false;
      swipeWrap.classList.add('is-dragging');
    };

    const onMove = (clientX, clientY, e) => {
      if (!tracking || swipingOut) return;
      const dx = clientX - startX;
      const dy = clientY - startY;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        moved = true;
      }
      if (Math.abs(dx) > 6) {
        if (e && e.cancelable) e.preventDefault();
        // Swipe right = Prev (rubber-band resistance on card 1); Swipe left = Next
        const canGoPrev = state.flashcardSession.index > 0;
        const effectiveDx = dx > 0 && !canGoPrev ? dx * 0.25 : dx;
        deltaX = effectiveDx;
        const rot = Math.max(-14, Math.min(14, effectiveDx * 0.05));
        swipeWrap.style.transform = `translate3d(${effectiveDx}px, ${Math.min(14, Math.abs(effectiveDx) * 0.04)}px, 0) rotate(${rot}deg)`;
        const ratio = Math.min(1, Math.abs(effectiveDx) / 64);
        if (badgeLeft) {
          badgeLeft.style.opacity = effectiveDx < -14 ? String(ratio) : '0';
          badgeLeft.style.transform = `scale(${0.92 + ratio * 0.1})`;
        }
        if (badgeRight) {
          badgeRight.style.opacity = effectiveDx > 14 && canGoPrev ? String(ratio) : '0';
          badgeRight.style.transform = `scale(${0.92 + ratio * 0.1})`;
        }
      }
    };

    const onEnd = (wasCancel = false) => {
      if (!tracking) return;
      tracking = false;
      swipeWrap.classList.remove('is-dragging');
      const elapsed = Math.max(1, Date.now() - startTime);
      const isQuickFlick = elapsed < 260 && Math.abs(deltaX) > 26;
      if (!wasCancel && (deltaX < -48 || (isQuickFlick && deltaX < 0))) {
        triggerSwipe('left'); // Swipe left = Next card
        return;
      }
      if (!wasCancel && (deltaX > 48 || (isQuickFlick && deltaX > 0)) && state.flashcardSession.index > 0) {
        triggerSwipe('right'); // Swipe right = Previous card
        return;
      }
      resetTransform();
      if (!wasCancel && !moved) {
        toggleCardFlip();
      }
    };

    // Dedicated Touch Events (100% reliable on Android WebView & mobile browsers)
    swipeWrap.addEventListener(
      'touchstart',
      (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        if (e.target.closest('button')) return;
        usedTouch = true;
        onStart(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true }
    );
    swipeWrap.addEventListener(
      'touchmove',
      (e) => {
        if (!tracking || !e.touches || e.touches.length !== 1) return;
        onMove(e.touches[0].clientX, e.touches[0].clientY, e);
      },
      { passive: false }
    );
    swipeWrap.addEventListener('touchend', () => onEnd(false));
    swipeWrap.addEventListener('touchcancel', () => onEnd(true));

    // Dedicated Mouse Events for desktop/laptop trackpad dragging
    const onMouseMove = (e) => onMove(e.clientX, e.clientY, e);
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      onEnd(false);
    };
    swipeWrap.addEventListener('mousedown', (e) => {
      if (usedTouch) {
        usedTouch = false;
        return;
      }
      if (e.button !== 0 || e.target.closest('button')) return;
      onStart(e.clientX, e.clientY);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });

    const flipBtn = document.getElementById('flashcard-flip-btn');
    const prevBtn = document.getElementById('flashcard-swipe-left-btn');
    const nextBtn = document.getElementById('flashcard-swipe-right-btn');
    if (flipBtn) flipBtn.addEventListener('click', toggleCardFlip);
    if (prevBtn) prevBtn.addEventListener('click', () => triggerSwipe('right'));
    if (nextBtn) nextBtn.addEventListener('click', () => triggerSwipe('left'));

    window.__polygotCardKeyHandler = (e) => {
      if (state.view !== 'flashcards' || state.showAddCourseModal || state.courseInfoModalId) return;
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        triggerSwipe('left');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        triggerSwipe('right');
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        toggleCardFlip();
      }
    };
    window.addEventListener('keydown', window.__polygotCardKeyHandler);
  }

  document.querySelectorAll('[data-rate]').forEach((btn) => {
    btn.addEventListener('click', () => rateCurrentFlashcard(Number(btn.dataset.rate)));
  });

  const restartCards = document.getElementById('restart-flashcards-btn');
  if (restartCards) {
    restartCards.addEventListener('click', () => {
      const items = getAllItems(course);
      state.flashcardSession = { queue: [...items], index: 0, flipped: false };
      render();
    });
  }

  /* GitHub Community Course Catalog Events */
  const ghRepoForm = document.getElementById('github-repo-form');
  if (ghRepoForm) {
    ghRepoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(ghRepoForm);
      state.syncSettings.githubRepo = String(fd.get('githubRepo')).trim();
      state.syncSettings.githubBranch = String(fd.get('githubBranch')).trim() || 'main';
      saveLocalState();
      state.catalogStatus = `Saved GitHub source: ${state.syncSettings.githubRepo} (${state.syncSettings.githubBranch})`;
      render();
    });
  }

  const syncCatalogBtn = document.getElementById('sync-github-catalog-btn');
  if (syncCatalogBtn) {
    syncCatalogBtn.addEventListener('click', async () => {
      state.catalogLoading = true;
      state.catalogStatus = `Syncing matrix & community catalog from ${state.syncSettings.githubRepo}...`;
      render();
      try {
        const [remoteSyl, result] = await Promise.all([
          syncMatrixFromGitHub(state.syncSettings.githubRepo, state.syncSettings.githubBranch).catch(() => null),
          fetchGitHubCatalog(state.syncSettings.githubRepo, state.syncSettings.githubBranch)
        ]);
        if (remoteSyl?.languages) {
          syncLanguageAppIcons(remoteSyl.languages);
        }
        state.catalogEntries = result.entries;
        const langCount = getMatrixLanguages().length;
        state.catalogStatus = `Synced ${langCount} matrix languages (${langCount * Math.max(langCount - 1, 0)} pairs) & ${result.entries.length} standalone course(s) from github.com/${result.repo} (${result.branch}).`;
      } catch (err) {
        state.catalogStatus = `Sync error: ${err.message}`;
      } finally {
        state.catalogLoading = false;
        render();
      }
    });
  }

  document.querySelectorAll('[data-switch-course]').forEach((btn) => {
    btn.addEventListener('click', () => switchCourse(btn.dataset.switchCourse));
  });

  document.querySelectorAll('[data-install-github]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.installGithub;
      const entry =
        state.catalogEntries.find((e) => e.id === id) ||
        { id, path: `courses/${id}/course.json` };
      state.catalogLoading = true;
      state.catalogStatus = `Downloading ${id} from GitHub...`;
      render();
      try {
        const downloaded = await fetchCourseFromGitHub(
          entry,
          state.syncSettings.githubRepo,
          state.syncSettings.githubBranch
        );
        const idx = state.courses.findIndex((c) => c.id === downloaded.id);
        if (idx >= 0) state.courses[idx] = downloaded;
        else state.courses.push(downloaded);
        if (!state.enrolledCourseIds.includes(downloaded.id)) {
          state.enrolledCourseIds = [...state.enrolledCourseIds, downloaded.id];
        }
        saveLocalState();
        state.studioMessage = `Installed "${downloaded.title}" (v${downloaded.version || '1.0.0'}) from GitHub — saved offline on this device!`;
        state.catalogStatus = `Successfully pulled ${downloaded.id} (${getAllItems(downloaded).length} items).`;
      } catch (err) {
        state.catalogStatus = `Download failed: ${err.message}`;
      } finally {
        state.catalogLoading = false;
        render();
      }
    });
  });

  /* Google Sign-In & Drive AppData Sync Events */
  const googleClientForm = document.getElementById('google-client-form');
  if (googleClientForm) {
    googleClientForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(googleClientForm);
      state.syncSettings.googleClientId = String(fd.get('googleClientId')).trim();
      saveLocalState();
      state.backupMessage = state.syncSettings.googleClientId
        ? 'Saved Google OAuth Client ID. Click "Sign in with Google" to connect your Drive!'
        : 'Cleared Google OAuth Client ID.';
      render();
    });
  }

  const googleSignInBtn = document.getElementById('google-signin-btn');
  if (googleSignInBtn) {
    googleSignInBtn.addEventListener('click', handleGoogleSignInAndSync);
  }

  const studioSignInBtn = document.getElementById('studio-signin-required-btn');
  if (studioSignInBtn) {
    studioSignInBtn.addEventListener('click', handleGoogleSignInAndSync);
  }

  const sidebarSignInBtn = document.getElementById('sidebar-signin-btn');
  if (sidebarSignInBtn) {
    sidebarSignInBtn.addEventListener('click', handleGoogleSignInAndSync);
  }

  const doSignOut = () => {
    signOutGoogle();
    state.guestMode = false;
    state.authError = '';
    localStorage.removeItem(STORAGE_KEYS.GUEST);
    state.backupMessage = 'Signed out of Google. Your local device progress remains intact.';
    showToast('Signed out of Google.', 'info');
    render();
  };

  const googleSignOutBtn = document.getElementById('google-signout-btn');
  if (googleSignOutBtn) googleSignOutBtn.addEventListener('click', doSignOut);

  const profileLogoutBtn = document.getElementById('profile-logout-btn');
  if (profileLogoutBtn) profileLogoutBtn.addEventListener('click', doSignOut);

  const sidebarSignOutBtn = document.getElementById('sidebar-signout-btn');
  if (sidebarSignOutBtn) sidebarSignOutBtn.addEventListener('click', doSignOut);

  const googleBackupBtn = document.getElementById('google-backup-btn');
  if (googleBackupBtn) {
    googleBackupBtn.addEventListener('click', async () => {
      state.googleBusy = true;
      state.authError = '';
      state.backupMessage = 'Uploading progress to your private Google Drive AppData...';
      render();
      try {
        const res = await backupToGoogleDrive(buildBackupPayload());
        recordSyncTimestamp('Google Drive', res.savedAt);
        state.backupMessage = `Backed up to your Google Drive (${formatLastSynced(false)}).`;
        showToast('Backed up to Google Drive!', 'success');
      } catch (err) {
        state.backupMessage = `Google Drive backup failed: ${err.message}`;
        showToast(`Backup failed: ${err.message}`, 'error', 5500);
      } finally {
        state.googleBusy = false;
        render();
      }
    });
  }

  const googleRestoreBtn = document.getElementById('google-restore-btn');
  if (googleRestoreBtn) {
    googleRestoreBtn.addEventListener('click', async () => {
      state.googleBusy = true;
      state.authError = '';
      state.backupMessage = 'Downloading backup from your Google Drive...';
      render();
      try {
        const { text, modifiedTime } = await restoreFromGoogleDrive();
        state.googleBusy = false;
        restoreBackupPayload(text, 'Google Drive', modifiedTime);
      } catch (err) {
        state.googleBusy = false;
        state.backupMessage = `Google Drive restore failed: ${err.message}`;
        showToast(`Restore failed: ${err.message}`, 'error', 5500);
        render();
      }
    });
  }

  /* Course Studio Events */
  const createCourseForm = document.getElementById('create-course-form');
  if (createCourseForm) {
    createCourseForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(createCourseForm);
      const id = String(fd.get('id')).trim().toLowerCase();
      const targetName = String(fd.get('targetName')).trim();
      const nativeName = String(fd.get('nativeName')).trim() || targetName;
      const speechLocale = String(fd.get('speechLocale')).trim();
      const author = String(fd.get('author') || '').trim() || getDisplayName() || 'Community Author';
      const authorUrl = String(fd.get('authorUrl') || '').trim();
      const discordChannelUrl = String(fd.get('discordChannelUrl') || '').trim();

      const newCourse = {
        id,
        version: '0.1.0',
        title: `${targetName} for English Speakers`,
        description: `Community-created open-source syllabus for learning ${targetName}.`,
        author,
        authorUrl,
        discordChannelUrl,
        license: 'CC-BY-SA-4.0',
        _custom: true,
        sourceLang: { code: 'en', name: 'English', dir: 'ltr' },
        targetLang: { code: id.split('-')[1] || id, name: targetName, nativeName, speechLocale, dir: 'ltr', usesTransliteration: true },
        sections: [
          {
            id: 'sec-starter',
            jlptLevel: 'A0',
            tier: 'Beginner',
            title: 'Starter Basics',
            description: `First phrases in ${targetName}`,
            color: '#10b981',
            units: [
              {
                id: 'unit-1',
                title: 'Starter Basics',
                subtitle: 'First words & greetings',
                cefrLevel: 'A0',
                color: '#10b981',
                lessons: [
                  {
                    id: 'u1-l1',
                    title: 'Lesson 1',
                    objective: `Learn your first ${targetName} phrases.`,
                    grammarNote: 'Add a short grammar note for learners here.',
                    items: [{ id: `${id}_hello`, term: 'Hello (edit me)', transliteration: 'hello', translation: 'Hello', tags: ['greeting'] }]
                  }
                ]
              }
            ]
          }
        ]
      };

      state.courses.push(newCourse);
      if (!state.enrolledCourseIds.includes(newCourse.id)) {
        state.enrolledCourseIds = [...state.enrolledCourseIds, newCourse.id];
      }
      state.activeCourseId = newCourse.id;
      state.selectedSectionId = 'sec-starter';
      state.studioMessage = `Created new course "${newCourse.title}". Add items below or export its JSON!`;
      saveLocalState();
      render();
    });
  }

  const addItemForm = document.getElementById('add-item-form');
  if (addItemForm) {
    addItemForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(addItemForm);
      const [unitId, lessonId] = String(fd.get('lessonRef')).split('|');
      const unit = getAllUnits(course).find((u) => u.id === unitId);
      const lesson = unit?.lessons.find((l) => l.id === lessonId);
      if (!lesson) return;

      const term = String(fd.get('term')).trim();
      const transliteration = String(fd.get('transliteration')).trim();
      const translation = String(fd.get('translation')).trim();
      lesson.items.push({
        id: `${course.id}_${Date.now()}`,
        term,
        reading: term,
        transliteration,
        translation,
        tags: ['community']
      });
      course._custom = true;
      state.studioMessage = `Added "${term}" (${translation}) to ${lesson.title}.`;
      saveLocalState();
      render();
    });
  }

  const exportBtn = document.getElementById('export-course-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const clean = { ...course };
      delete clean._custom;
      exportJsonFile(`${course.id}-course.json`, JSON.stringify(clean, null, 2));
    });
  }

  /* Backup & Restore Events */
  const saveBackupFileBtn = document.getElementById('save-backup-file-btn');
  if (saveBackupFileBtn) {
    saveBackupFileBtn.addEventListener('click', () => {
      const dateStr = new Date().toISOString().slice(0, 10);
      const payload = JSON.stringify(buildBackupPayload(), null, 2);
      exportJsonFile(`polygot-backup-${dateStr}.json`, payload);
    });
  }

  const openBackupFileBtn = document.getElementById('open-backup-file-btn');
  const webFileInput = document.getElementById('web-backup-file-input');
  if (openBackupFileBtn) {
    openBackupFileBtn.addEventListener('click', () => {
      if (window.AndroidBackup && typeof window.AndroidBackup.openBackup === 'function') {
        window.AndroidBackup.openBackup();
      } else if (webFileInput) {
        webFileInput.click();
      }
    });
  }
  if (webFileInput) {
    webFileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          restoreBackupPayload(String(reader.result || ''));
        } catch (err) {
          state.backupMessage = `Restore failed: ${err.message}`;
          render();
        }
      };
      reader.readAsText(file);
    });
  }

  const copyBackupCodeBtn = document.getElementById('copy-backup-code-btn');
  if (copyBackupCodeBtn) {
    copyBackupCodeBtn.addEventListener('click', async () => {
      const code = encodeBackupCode(buildBackupPayload());
      state.backupCodePreview = code;
      const copied = await copyTextSafe(code);
      state.backupMessage = copied
        ? 'Backup code copied to clipboard! Paste it on another device or save it in your notes.'
        : 'Backup code generated below — select and copy it manually.';
      render();
    });
  }

  const showBackupCodeBtn = document.getElementById('show-backup-code-btn');
  if (showBackupCodeBtn) {
    showBackupCodeBtn.addEventListener('click', () => {
      state.backupCodePreview = encodeBackupCode(buildBackupPayload());
      state.backupMessage = 'Backup code ready below.';
      render();
    });
  }

  const restoreCodeBtn = document.getElementById('restore-code-btn');
  if (restoreCodeBtn) {
    restoreCodeBtn.addEventListener('click', () => {
      const raw = document.getElementById('restore-code-input')?.value || '';
      try {
        restoreBackupPayload(raw);
      } catch (err) {
        state.backupMessage = `Restore failed: ${err.message}`;
        render();
      }
    });
  }

  const resetProgressBtn = document.getElementById('reset-progress-btn');
  if (resetProgressBtn) {
    resetProgressBtn.addEventListener('click', () => {
      if (!confirm('Reset all local progress and flashcard history on this device?')) return;
      state.progress = {
        completedLessons: {},
        unlockedUnits: {},
        charMastery: {},
        earnedBadges: [],
        xpHistory: {},
        studySeconds: 0,
        joinedDiscord: false,
        reportedFeedback: false,
        xp: 0,
        streak: 1,
        bestStreak: 1,
        lastActiveDay: null,
        hearts: 5,
        chillMode: false
      };
      state.srs = {};
      state.enrolledCourseIds = [];
      state.activeCourseId = '';
      state.backupCodePreview = '';
      saveLocalState();
      state.backupMessage = 'Local progress cleared. You can restore anytime from a backup file or code.';
      render();
    });
  }

  const importBtn = document.getElementById('import-course-btn');
  if (importBtn) {
    importBtn.addEventListener('click', () => {
      const raw = document.getElementById('import-json-text').value;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed.id || (!Array.isArray(parsed.units) && !Array.isArray(parsed.sections))) {
          throw new Error('Missing id or units/sections');
        }
        parsed._custom = true;
        const existingIdx = state.courses.findIndex((c) => c.id === parsed.id);
        if (existingIdx >= 0) state.courses[existingIdx] = parsed;
        else state.courses.push(parsed);
        if (!state.enrolledCourseIds.includes(parsed.id)) {
          state.enrolledCourseIds = [...state.enrolledCourseIds, parsed.id];
        }
        state.activeCourseId = parsed.id;
        state.selectedSectionId = 'all';
        state.studioMessage = `Imported course "${parsed.title || parsed.id}" successfully.`;
        saveLocalState();
        render();
      } catch (err) {
        state.studioMessage = `Invalid JSON: ${err.message}`;
        render();
      }
    });
  }
}

function renderLessonSheet(course) {
  const sheet = state.lessonSheet;
  if (!sheet) return '';
  const done = Boolean(state.progress.completedLessons[`${course.id}:${sheet.lesson.id}`]);
  const sDir = course.sourceLang?.dir === 'rtl' ? 'rtl' : 'ltr';
  return `
    <div id="sheet-backdrop" class="sheet-backdrop">
      <div class="lesson-sheet" dir="${sDir}">
        <div class="sheet-handle"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
          <span class="pill accent">${escapeHtml(sheet.unit.cefrLevel || tCourse(course, 'unit'))} · ${escapeHtml(sheet.unit.title)}</span>
          <span class="pill">${escapeHtml(tCourse(course, 'itemsReady', { n: sheet.lesson.items.length }))}</span>
        </div>
        <h2 style="margin:6px 0 4px;font-size:22px;">${escapeHtml(sheet.lesson.title)}</h2>
        <p style="margin:0 0 16px;font-size:14px;color:var(--text-muted);">${escapeHtml(sheet.lesson.objective || '')}</p>
        ${Array.isArray(sheet.lesson.nodes) && sheet.lesson.nodes.length ? `
          <div class="lesson-sheet-nodes" style="display:grid;gap:10px;max-height:42vh;overflow-y:auto;margin-bottom:14px;padding-right:2px;">
            ${sheet.lesson.nodes.map((n) => renderReusableNode(n, { speechLocale: course.targetLang?.speechLocale || 'en-US' })).join('')}
          </div>
        ` : ''}
        <div style="display:grid;gap:10px;">
          <button class="btn btn-primary" style="width:100%;padding:14px;" data-start-lesson="${escapeHtml(sheet.unit.id)}|${escapeHtml(sheet.lesson.id)}">
            ${uiIcon('play', 18)} ${escapeHtml(tCourse(course, 'start'))} (+25 XP)
          </button>
          <button class="btn" style="width:100%;" data-guidebook="${escapeHtml(sheet.unit.id)}">${uiIcon('book', 18)} ${escapeHtml(tCourse(course, 'guidebook'))}</button>
        </div>
      </div>
    </div>
  `;
}

function loadSubmittedReports() {
  try {
    const arr = JSON.parse(localStorage.getItem(STORAGE_KEYS.SUBMITTED_REPORTS) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveSubmittedReports(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.SUBMITTED_REPORTS, JSON.stringify((list || []).slice(-20)));
  } catch {}
}

function computeAllCurrentAchievements() {
  const enrolledCourses = getEnrolledCourses();
  const completedLessons = Object.keys(state.progress.completedLessons || {}).length;
  const masteredChars = Object.values(state.progress.charMastery || {}).filter((n) => Number(n) >= 3).length;
  const srsCount = Object.keys(state.srs || {}).length;
  const activeDays = Object.values(state.progress.xpHistory || {}).filter((v) => Number(v) > 0).length;
  return computeAchievements({
    xp: state.progress.xp,
    streak: state.progress.streak,
    bestStreak: state.progress.bestStreak || state.progress.streak,
    studySeconds: state.progress.studySeconds || 0,
    completedLessons,
    masteredChars,
    srsCount,
    enrolledCount: enrolledCourses.length,
    activeDays,
    joinedDiscord: Boolean(state.progress.joinedDiscord),
    reportedFeedback: Boolean(state.progress.reportedFeedback),
    widgetAdded: Boolean(state.progress.widgetAdded || isHomeWidgetAdded())
  });
}

let achUnlockCheckQueued = false;
function scheduleAchievementUnlockCheck() {
  if (achUnlockCheckQueued) return;
  achUnlockCheckQueued = true;
  Promise.resolve().then(() => {
    achUnlockCheckQueued = false;
    evaluateAchievementUnlocks({ silent: false });
  });
}

function evaluateAchievementUnlocks({ silent = false } = {}) {
  try {
    const ach = computeAllCurrentAchievements();
    const unlockedItems = ach.list.filter((b) => b.unlocked);
    const unlockedIds = unlockedItems.map((b) => b.id);
    const rawSeen = localStorage.getItem(STORAGE_KEYS.SEEN_ACHIEVEMENTS);
    if (rawSeen === null) {
      localStorage.setItem(STORAGE_KEYS.SEEN_ACHIEVEMENTS, JSON.stringify(unlockedIds));
      return;
    }
    let seenArr = [];
    try {
      seenArr = JSON.parse(rawSeen) || [];
    } catch {
      seenArr = [];
    }
    const seenSet = new Set(Array.isArray(seenArr) ? seenArr : []);
    const newlyUnlocked = unlockedItems.filter((b) => !seenSet.has(b.id));
    if (!newlyUnlocked.length) return;

    newlyUnlocked.forEach((b) => seenSet.add(b.id));
    localStorage.setItem(STORAGE_KEYS.SEEN_ACHIEVEMENTS, JSON.stringify([...seenSet]));
    if (silent) return;

    for (const badge of newlyUnlocked) {
      if (!state.achievementPopupQueue.some((q) => q.id === badge.id)) {
        state.achievementPopupQueue.push({
          id: badge.id,
          title: badge.title,
          desc: badge.desc,
          tierName: badge.tierName,
          categoryLabel: badge.categoryLabel,
          logoSvg: badge.logoSvg
        });
      }
      notifyAchievementUnlocked(badge.title, badge.desc, badge.id).catch(() => {});
    }
    playSfx('complete');
    render();
  } catch {
    // Ignore achievement check error
  }
}

function renderAchievementUnlockModal() {
  const badge = state.achievementPopupQueue?.[0];
  if (!badge) return '';
  const remaining = Math.max(0, (state.achievementPopupQueue?.length || 1) - 1);
  return `
    <div id="ach-unlock-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="Achievement Unlocked">
      <div class="ol-select-modal" style="max-width:410px;">
        <div class="ol-select-modal-header">
          <div class="ol-select-modal-title" style="display:flex;align-items:center;gap:8px;">
            <span style="color:#10b981;">${uiIcon('trophy', 18)}</span>
            Achievement Unlocked!
          </div>
          <button type="button" id="ach-unlock-close-btn" class="ol-select-close" aria-label="Close">${uiIcon('x', 18)}</button>
        </div>
        <div style="padding:20px 18px;text-align:center;display:grid;gap:10px;justify-items:center;">
          <div style="display:flex;align-items:center;justify-content:center;gap:14px;">
            ${renderMascot('cheer', { size: 96, premium: isPremiumEdition() })}
            <div style="transform:scale(1.22);">${badge.logoSvg}</div>
          </div>
          <span class="pill accent" style="font-size:11px;">${escapeHtml(badge.categoryLabel || 'Achievement')} · ${escapeHtml(badge.tierName || 'Unlocked')}</span>
          <div style="font-family:var(--font-display);font-size:21px;font-weight:800;line-height:1.2;">${escapeHtml(badge.title)}</div>
          <div style="font-size:13.5px;color:var(--text-muted);line-height:1.45;">${escapeHtml(badge.desc)}</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="btn btn-sm" id="ach-unlock-view-btn">${uiIcon('trophy', 14)} View All</button>
            <button type="button" class="btn btn-primary btn-sm" id="ach-unlock-ok-btn">${remaining > 0 ? `Next (${remaining} more)` : 'Awesome!'}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function attachAchievementUnlockModalEvents() {
  const backdrop = document.getElementById('ach-unlock-backdrop');
  if (!backdrop) return;
  const dismiss = () => {
    state.achievementPopupQueue = (state.achievementPopupQueue || []).slice(1);
    render();
  };
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('#ach-unlock-close-btn') || e.target.closest('#ach-unlock-ok-btn')) {
      playSfx('select');
      dismiss();
    } else if (e.target.closest('#ach-unlock-view-btn')) {
      playSfx('select');
      state.achievementPopupQueue = [];
      state.view = 'profile';
      state.profileTab = 'achievements';
      render();
    }
  });
}

function renderPermissionPromptModal() {
  if (!state.showPermissionPromptModal) return '';
  return `
    <div id="perm-prompt-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="Enable Notifications">
      <div class="ol-select-modal" style="max-width:410px;">
        <div class="ol-select-modal-header">
          <div class="ol-select-modal-title" style="display:flex;align-items:center;gap:8px;">
            <span style="color:var(--accent-text);">${uiIcon('bell', 18)}</span>
            Enable Notifications
          </div>
          <button type="button" id="perm-prompt-close-btn" class="ol-select-close" aria-label="Close">${uiIcon('x', 18)}</button>
        </div>
        <div style="padding:20px 18px;text-align:center;display:grid;gap:10px;justify-items:center;">
          ${renderMascot('happy', { size: 100, premium: isPremiumEdition() })}
          <div style="font-family:var(--font-display);font-size:19px;font-weight:800;">Stay in the loop with Poly The Goat!</div>
          <div style="font-size:13px;color:var(--text-muted);line-height:1.5;">
            Allow notifications for achievement celebrations, daily streak reminders, due flashcards, and instant alerts when bugs you report are fixed.
          </div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="btn btn-sm" id="perm-prompt-later-btn">Not Now</button>
            <button type="button" class="btn btn-primary btn-sm" id="perm-prompt-allow-btn">${uiIcon('bell', 14)} Allow Notifications</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function attachPermissionPromptModalEvents() {
  const backdrop = document.getElementById('perm-prompt-backdrop');
  if (!backdrop) return;
  const close = () => {
    state.showPermissionPromptModal = false;
    try {
      localStorage.setItem(STORAGE_KEYS.PERM_PROMPTED, '1');
    } catch {}
    render();
  };
  backdrop.addEventListener('click', async (e) => {
    if (e.target === backdrop || e.target.closest('#perm-prompt-close-btn') || e.target.closest('#perm-prompt-later-btn')) {
      playSfx('select');
      close();
    } else if (e.target.closest('#perm-prompt-allow-btn')) {
      playSfx('select');
      state.showPermissionPromptModal = false;
      try {
        localStorage.setItem(STORAGE_KEYS.PERM_PROMPTED, '1');
      } catch {}
      const status = await requestNotificationPermission();
      if (status === 'granted') {
        state.notifications = saveNotificationPrefs({ ...state.notifications, enabled: true });
        syncDeviceNotifications();
        showToast('Notifications enabled! Poly The Goat will keep you updated.', 'success');
      }
      render();
    }
  });
}

async function promptStartupPermissions() {
  if (!isNotificationsSupported()) return;
  try {
    if (localStorage.getItem(STORAGE_KEYS.PERM_PROMPTED)) return;
  } catch {}
  const status = getNotificationPermissionStatus();
  if (status === 'granted') {
    if (!state.notifications?.enabled) {
      state.notifications = saveNotificationPrefs({ ...state.notifications, enabled: true });
      syncDeviceNotifications();
    }
    try {
      localStorage.setItem(STORAGE_KEYS.PERM_PROMPTED, '1');
    } catch {}
    return;
  }
  if (status !== 'prompt') return;

  if (isNativeAndroidNotifications()) {
    try {
      localStorage.setItem(STORAGE_KEYS.PERM_PROMPTED, '1');
    } catch {}
    const res = await requestNotificationPermission();
    if (res === 'granted') {
      state.notifications = saveNotificationPrefs({ ...state.notifications, enabled: true });
      syncDeviceNotifications();
    }
  } else {
    state.showPermissionPromptModal = true;
    render();
  }
}

function recordSubmittedReport({ number, title, url }) {
  const num = Number(number);
  if (!num) return;
  const list = loadSubmittedReports().filter((r) => Number(r.number) !== num);
  list.push({
    number: num,
    title: String(title || '').slice(0, 120),
    url: String(url || ''),
    status: 'open',
    notified: false,
    osNotified: false,
    submittedAt: Date.now(),
    lastCheckedAt: 0
  });
  saveSubmittedReports(list);
  syncDeviceNotifications();
  autoBackupToGoogleDrive(false);
}

function acknowledgeResolvedReport(issueNumber) {
  const num = Number(issueNumber);
  if (num) {
    const list = loadSubmittedReports();
    let changed = false;
    for (const rep of list) {
      if (Number(rep.number) === num) {
        rep.status = 'closed';
        rep.notified = true;
        changed = true;
      }
    }
    if (changed) {
      saveSubmittedReports(list);
      syncDeviceNotifications();
      autoBackupToGoogleDrive(false);
    }
  }
  state.resolvedReportModal = null;
  render();
}

function formatRelativeNotifTime(ts) {
  const diffMs = Math.max(0, Date.now() - (Number(ts) || Date.now()));
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

function seedRecentReportsIntoNotifHistory() {
  const list = loadSubmittedReports();
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const existingIds = new Set(loadNotificationHistory().map((x) => x.id));
  const repo = (state.syncSettings?.githubRepo || APP_CONFIG.githubRepo || 'mahesh-labs/polygot').trim();
  list.forEach((rep) => {
    if (!rep || !rep.number || rep.status !== 'closed') return;
    const id = `report-${rep.number}`;
    if (existingIds.has(id)) return;
    const closedTs = Date.parse(rep.closedAt || '') || Number(rep.lastCheckedAt) || Date.now();
    if (closedTs < cutoff) return;
    const cleanTitle = cleanNotificationText(String(rep.title || '').replace(/^\[(Bug|Suggestion)\]\s*/i, '').trim());
    addNotificationHistory({
      id,
      type: 'report',
      title: cleanTitle ? `Report #${rep.number} Fixed: ${cleanTitle}` : `Report #${rep.number} Fixed`,
      summary: rep.closingNote || 'Your report has been resolved and included in Polygot.',
      details: rep.closingNote || 'Your report has been resolved and included in Polygot. Thank you for helping improve the app!',
      url: rep.url || `https://github.com/${repo}/issues/${rep.number}`,
      createdAt: closedTs
    });
  });
}

function renderRecentNotificationsPanel() {
  seedRecentReportsIntoNotifHistory();
  const items = loadNotificationHistory();
  return `
    <div class="notif-history-block" id="settings-recent-notifications">
      <div class="notif-history-head">
        <div>
          <div class="settings-row-title">Recent Notifications (Last 7 Days)</div>
          <div class="settings-row-desc">Tap any notification to read full details.</div>
        </div>
        ${
          items.length
            ? `<button type="button" class="btn btn-sm" id="clear-notif-history-btn">Clear</button>`
            : ''
        }
      </div>
      ${
        items.length
          ? `
        <div class="notif-history-list">
          ${items
            .map((item) => {
              const expanded = state.expandedNotifId === item.id;
              const icoName =
                item.type === 'report'
                  ? 'check'
                  : item.type === 'achievement'
                    ? 'award'
                    : item.type === 'update'
                      ? 'sparkles'
                      : 'bell';
              return `
                <div class="notif-history-item ${expanded ? 'is-expanded' : ''}">
                  <button type="button" class="notif-history-trigger" data-toggle-notif-id="${escapeHtml(item.id)}" aria-expanded="${expanded ? 'true' : 'false'}">
                    <span class="notif-history-ico type-${escapeHtml(item.type || 'info')}">${uiIcon(icoName, 15)}</span>
                    <span class="notif-history-body">
                      <span class="notif-history-top">
                        <span class="notif-history-title">${escapeHtml(item.title)}</span>
                        <span class="notif-history-time">${escapeHtml(formatRelativeNotifTime(item.createdAt))}</span>
                      </span>
                      ${!expanded && item.summary ? `<span class="notif-history-summary">${escapeHtml(item.summary)}</span>` : ''}
                    </span>
                  </button>
                  ${
                    expanded
                      ? `
                    <div class="notif-history-detail">
                      <div>${escapeHtml(item.details || item.summary || '')}</div>
                      ${
                        item.url
                          ? `<div class="notif-history-detail-actions"><button type="button" class="btn btn-sm" data-open-external="${escapeHtml(item.url)}">${uiIcon('github', 14)} View on GitHub ↗</button></div>`
                          : ''
                      }
                    </div>
                  `
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      `
          : `<div class="settings-row-desc" style="padding:8px 0 2px;">No notifications in the last 7 days.</div>`
      }
    </div>
  `;
}

function renderResolvedReportModal() {
  const rep = state.resolvedReportModal;
  if (!rep) return '';
  const cleanTitle = cleanNotificationText(rep.title || 'Resolved');
  const shortSummary =
    summarizeNotificationText(rep.closingNote, 96) ||
    'Your report has been addressed and included in the latest Polygot update.';
  return `
    <div id="resolved-report-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="Report Resolved">
      <div class="ol-select-modal" style="max-width:390px;">
        <div class="ol-select-modal-header">
          <div class="ol-select-modal-title" style="display:flex;align-items:center;gap:8px;">
            <span style="color:#10b981;">${uiIcon('check', 18)}</span>
            Report Fixed
          </div>
          <button type="button" id="resolved-report-close-btn" class="ol-select-close" aria-label="Close">${uiIcon('x', 18)}</button>
        </div>
        <div style="padding:18px 18px 20px;text-align:center;display:grid;gap:8px;justify-items:center;">
          ${renderMascot('cheer', { size: 86, premium: isPremiumEdition() })}
          <span class="pill accent" style="font-size:11px;">Report #${escapeHtml(String(rep.number))} · Resolved</span>
          <div style="font-family:var(--font-display);font-size:18px;font-weight:800;line-height:1.25;">
            ${escapeHtml(cleanTitle)}
          </div>
          <div style="font-size:13px;color:var(--text-muted);line-height:1.45;max-width:320px;">
            ${escapeHtml(shortSummary)}
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);opacity:0.85;">
            Full details saved in Settings → Reminders.
          </div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="btn btn-sm" id="resolved-report-details-btn">${uiIcon('bell', 14)} View Details</button>
            <button type="button" class="btn btn-primary btn-sm" id="resolved-report-ack-btn">Got it!</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function attachResolvedReportModalEvents() {
  const backdrop = document.getElementById('resolved-report-backdrop');
  if (!backdrop) return;
  const dismiss = () => acknowledgeResolvedReport(state.resolvedReportModal?.number);
  backdrop.addEventListener('click', (e) => {
    if (e.target.closest('#resolved-report-details-btn')) {
      const num = state.resolvedReportModal?.number;
      acknowledgeResolvedReport(num);
      state.view = 'settings';
      state.settingsOpenSection = 'notifications';
      state.expandedNotifId = num ? `report-${num}` : null;
      render();
      return;
    }
    if (e.target === backdrop || e.target.closest('#resolved-report-close-btn') || e.target.closest('#resolved-report-ack-btn')) {
      dismiss();
    }
  });
}

async function checkSubmittedReportsStatus(force = false) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const list = loadSubmittedReports();
  const pending = list.filter((r) => r && r.number && !r.notified);
  if (!pending.length) return;
  const repo = (state.syncSettings?.githubRepo || APP_CONFIG.githubRepo || 'mahesh-labs/polygot').trim();
  const now = Date.now();
  let changed = false;

  // If a previously closed report was not yet acknowledged in-app, show it cleanly
  const readyClosed = pending.find((r) => r.status === 'closed');
  if (readyClosed && !state.resolvedReportModal) {
    const cleanTitle = String(readyClosed.title || '').replace(/^\[(Bug|Suggestion)\]\s*/i, '').trim();
    state.resolvedReportModal = {
      number: readyClosed.number,
      title: cleanTitle,
      url: readyClosed.url || `https://github.com/${repo}/issues/${readyClosed.number}`,
      closingNote: readyClosed.closingNote || ''
    };
    render();
    return;
  }

  const toCheck = pending.filter((rep) => rep.status !== 'closed' && (force || !rep.lastCheckedAt || now - rep.lastCheckedAt >= 90 * 1000));
  if (!toCheck.length) return;

  // Prefer authenticated polygot-api batch endpoint (avoids GitHub 60 req/hr mobile carrier IP limits)
  let apiMap = null;
  const apiBase = String(APP_CONFIG.apiBaseUrl || '').replace(/\/+$/, '');
  if (apiBase) {
    try {
      const numsParam = toCheck.map((r) => Number(r.number)).join(',');
      const apiRes = await fetch(`${apiBase}/api/report-status?numbers=${encodeURIComponent(numsParam)}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (apiRes.ok) {
        const apiData = await apiRes.json().catch(() => null);
        if (apiData?.ok && Array.isArray(apiData.reports)) {
          apiMap = new Map(apiData.reports.map((item) => [Number(item.number), item]));
        }
      }
    } catch {
      apiMap = null;
    }
  }

  for (const rep of toCheck) {
    rep.lastCheckedAt = now;
    changed = true;
    try {
      let closed = false;
      let closingNote = '';
      let issueTitle = rep.title || '';
      let issueUrl = rep.url || '';
      let closedAt = '';

      if (apiMap && apiMap.has(Number(rep.number))) {
        const info = apiMap.get(Number(rep.number));
        closed = String(info?.state || '').toLowerCase() === 'closed';
        closingNote = String(info?.closingNote || '').trim();
        if (info?.title) issueTitle = info.title;
        if (info?.url) issueUrl = info.url;
        if (info?.closedAt) closedAt = info.closedAt;
      } else {
        const res = await fetch(`https://api.github.com/repos/${repo}/issues/${encodeURIComponent(rep.number)}`, {
          headers: { Accept: 'application/vnd.github+json' },
          cache: 'no-store'
        });
        if (!res.ok) continue;
        const issue = await res.json();
        closed = Boolean(issue && issue.state === 'closed');
        if (issue?.title) issueTitle = issue.title;
        if (issue?.html_url) issueUrl = issue.html_url;
        if (issue?.closed_at) closedAt = issue.closed_at;
        if (closed && Number(issue.comments || 0) > 0 && issue.comments_url) {
          try {
            const cRes = await fetch(`${issue.comments_url}?per_page=10`, {
              headers: { Accept: 'application/vnd.github+json' },
              cache: 'no-store'
            });
            if (cRes.ok) {
              const cmts = await cRes.json();
              if (Array.isArray(cmts) && cmts.length) {
                closingNote = String(cmts[cmts.length - 1]?.body || '').trim();
              }
            }
          } catch {}
        }
      }

      if (closed) {
        rep.status = 'closed';
        rep.closedAt = closedAt || new Date().toISOString();
        rep.closingNote = cleanNotificationText(closingNote).slice(0, 1200);
        const cleanTitle = cleanNotificationText(String(rep.title || issueTitle || '').replace(/^\[(Bug|Suggestion)\]\s*/i, '').trim());
        const resolvedUrl = issueUrl || `https://github.com/${repo}/issues/${rep.number}`;
        addNotificationHistory({
          id: `report-${rep.number}`,
          type: 'report',
          title: cleanTitle ? `Report #${rep.number} Fixed: ${cleanTitle}` : `Report #${rep.number} Fixed`,
          summary: rep.closingNote || 'Your report has been resolved and included in Polygot.',
          details: rep.closingNote || 'Your report has been addressed and included in Polygot. Thank you for helping improve the app!',
          url: resolvedUrl,
          createdAt: Date.parse(rep.closedAt) || Date.now()
        });
        if (!rep.osNotified) {
          rep.osNotified = true;
          notifyReportResolved(rep.number, cleanTitle, rep.closingNote, resolvedUrl).catch(() => {});
        }
        if (!state.resolvedReportModal) {
          state.resolvedReportModal = {
            number: rep.number,
            title: cleanTitle,
            url: resolvedUrl,
            closingNote: rep.closingNote
          };
        }
      }
    } catch {
      // Offline or rate limited — retry later
    }
  }
  if (changed) {
    saveSubmittedReports(list);
    syncDeviceNotifications();
    if (state.resolvedReportModal) render();
  }
}

async function runUpdateCheck(manual = false) {
  if (isStoreManagedDistribution() || isWebAutoUpdatedPlatform() || state.updateChecking) return;
  state.updateChecking = true;
  state.updateError = '';
  if (manual) render();
  try {
    const info = await checkForAppUpdate(APP_CONFIG.githubRepo, APP_CONFIG.appVersion);
    state.updateInfo = info;
    if (info.hasUpdate) {
      const dismissed = getDismissedUpdateVersion();
      state.updateBannerDismissed = !manual && dismissed === info.latestVersion;
      notifyAppUpdateAvailable(info.latestVersion, info.name || '').catch(() => {});
    }
  } catch (err) {
    if (manual) state.updateError = err.message || 'Could not check for updates.';
  } finally {
    state.updateChecking = false;
    if (manual || state.updateInfo?.hasUpdate) render();
  }
}

const PREMIUM_PROMO_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours between occasional popups
const PREMIUM_PROMO_VARIANTS = [
  {
    eyebrow: '✦ AI-Powered Learning',
    title: 'Stuck on a tricky phrase? Try Polygot Premium',
    desc: 'Tap ✦ AI Explain on any lesson, flashcard, or script drill for instant word-by-word breakdowns, grammar rules, and spoken examples.'
  },
  {
    eyebrow: '★ Royal Gold Edition',
    title: 'Upgrade to Polygot Premium',
    desc: 'Enjoy the signature Royal Gold theme, exclusive crowned achievements, ✦ AI Explain on every learning screen, and seamless cloud sync.'
  },
  {
    eyebrow: '✦ Learn Faster, Remember More',
    title: 'Meet Your Instant Language Assistant',
    desc: 'Get tailored pronunciation tips, catchy memory tricks, and follow-up Q&A right inside your exercises — available on Web, Android & Desktop.'
  },
  {
    eyebrow: '★ Early Access Perks',
    title: 'Support Polygot & Unlock Premium',
    desc: 'Unlock ✦ AI Explain today plus upcoming Course AI Tutor chats & Friend Quiz battles — while keeping all your courses synced.'
  }
];

let premiumPromoNavCount = 0;
let premiumPromoTimerStarted = false;

function loadPremiumPromoMeta() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.PREMIUM_PROMO) || '{}') || {};
  } catch {
    return {};
  }
}

function savePremiumPromoMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEYS.PREMIUM_PROMO, JSON.stringify(meta || {}));
  } catch {}
}

function canShowPremiumPromoNow() {
  if (isPremiumEdition() || isStoreManagedDistribution()) return false;
  if (!getGoogleSession() && !state.guestMode) return false;
  if (getEnrolledCourses().length === 0) return false;
  if (
    state.showPremiumPromoModal ||
    state.showFeedbackModal ||
    state.showAddCourseModal ||
    state.courseInfoModalId ||
    state.lessonSheet ||
    state.lessonSession ||
    state.placementSession ||
    state.drawSession ||
    state.scriptDrill
  ) {
    return false;
  }
  return true;
}

function openPremiumPromoModal(force = false) {
  if (isPremiumEdition() || isStoreManagedDistribution()) return false;
  if (!force && !canShowPremiumPromoNow()) return false;
  const meta = loadPremiumPromoMeta();
  const count = Number(meta.showCount) || 0;
  state.premiumPromoVariant = count % PREMIUM_PROMO_VARIANTS.length;
  state.showPremiumPromoModal = true;
  meta.lastShownAt = Date.now();
  meta.showCount = count + 1;
  savePremiumPromoMeta(meta);
  render();
  return true;
}

function maybeTriggerPremiumPromo(reason = 'timer') {
  if (isPremiumEdition() || isStoreManagedDistribution()) return false;
  if (!canShowPremiumPromoNow()) return false;
  const meta = loadPremiumPromoMeta();
  const lastShownAt = Number(meta.lastShownAt) || 0;
  if (lastShownAt && Date.now() - lastShownAt < PREMIUM_PROMO_COOLDOWN_MS) {
    return false;
  }
  if (reason === 'nav') {
    premiumPromoNavCount += 1;
    if (premiumPromoNavCount < 3) return false;
    premiumPromoNavCount = 0;
  }
  return openPremiumPromoModal(false);
}

function initPremiumPromoScheduler() {
  if (isPremiumEdition() || isStoreManagedDistribution() || premiumPromoTimerStarted) return;
  premiumPromoTimerStarted = true;

  // Expose safe dev/preview trigger only on Base edition
  if (typeof window !== 'undefined') {
    window.__polygotShowPremiumPromo = () => openPremiumPromoModal(true);
  }

  // Gentle delayed spotlight once per cooldown when user is browsing (never interrupts active drills)
  setTimeout(() => {
    if (document.visibilityState === 'visible') {
      maybeTriggerPremiumPromo('timer');
    }
    notifyPremiumSpotlight({ isPremium: isPremiumEdition(), cooldownHours: 24 }).catch(() => {});
  }, 75 * 1000);
}

function renderPremiumPromoModal() {
  if (isPremiumEdition() || isStoreManagedDistribution() || !state.showPremiumPromoModal) return '';
  const variant = PREMIUM_PROMO_VARIANTS[state.premiumPromoVariant % PREMIUM_PROMO_VARIANTS.length] || PREMIUM_PROMO_VARIANTS[0];
  const premiumUrl = APP_CONFIG.premiumWebUrl || 'https://polygot-premium.pages.dev/';

  return `
    <div id="premium-promo-backdrop" class="ol-select-overlay premium-promo-overlay" role="dialog" aria-modal="true" aria-label="Discover Polygot Premium">
      <div class="ol-select-modal premium-promo-modal">
        <div class="premium-promo-hero">
          <div class="premium-promo-toprow">
            <span class="premium-promo-badge">★ POLYGOT PREMIUM</span>
            <button type="button" class="ol-select-close premium-promo-close" id="close-premium-promo-btn" aria-label="Close">✕</button>
          </div>
          <div class="premium-promo-eyebrow">${escapeHtml(variant.eyebrow)}</div>
          <h3 class="premium-promo-title">${escapeHtml(variant.title)}</h3>
          <p class="premium-promo-desc">${escapeHtml(variant.desc)}</p>
        </div>

        <div class="premium-promo-body">
          <div class="premium-promo-perks">
            <div class="premium-promo-perk">
              <span class="premium-promo-perk-icon">✦</span>
              <div>
                <strong>AI Explain on Every Screen</strong>
                <span>Instant grammar, script breakdowns &amp; spoken examples</span>
              </div>
            </div>
            <div class="premium-promo-perk">
              <span class="premium-promo-perk-icon">★</span>
              <div>
                <strong>Royal Gold Theme &amp; Exclusive Badges</strong>
                <span>Signature gold edition with crowned achievements</span>
              </div>
            </div>
            <div class="premium-promo-perk">
              <span class="premium-promo-perk-icon">☁</span>
              <div>
                <strong>Web, Android &amp; Desktop Sync</strong>
                <span>Private Google Drive sync across all your devices</span>
              </div>
            </div>
          </div>

          <div class="premium-promo-actions">
            <button type="button" class="premium-promo-cta" id="premium-promo-open-btn" data-premium-url="${escapeHtml(premiumUrl)}">
              <span>Try Polygot Premium ✦</span>
            </button>
            <button type="button" class="btn btn-sm premium-promo-later" id="premium-promo-later-btn">
              Maybe Later
            </button>
          </div>
          <div class="premium-promo-foot">Completely optional · Base Polygot stays free &amp; open-source forever</div>
        </div>
      </div>
    </div>
  `;
}

function attachPremiumPromoModalEvents() {
  if (isPremiumEdition()) return;
  const backdrop = document.getElementById('premium-promo-backdrop');
  if (!backdrop) return;
  const closePromo = () => {
    state.showPremiumPromoModal = false;
    render();
  };
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closePromo();
  });
  document.getElementById('close-premium-promo-btn')?.addEventListener('click', closePromo);
  document.getElementById('premium-promo-later-btn')?.addEventListener('click', closePromo);
  document.getElementById('premium-promo-open-btn')?.addEventListener('click', (e) => {
    const url = e.currentTarget.dataset.premiumUrl || APP_CONFIG.premiumWebUrl;
    state.showPremiumPromoModal = false;
    render();
    if (url) openExternalLink(url);
  });
  const onKey = (e) => {
    if (e.key === 'Escape' && state.showPremiumPromoModal) {
      window.removeEventListener('keydown', onKey);
      closePromo();
    }
  };
  window.addEventListener('keydown', onKey, { once: true });
}

function attachFeedbackModalEvents() {
  document.querySelectorAll('[data-open-feedback]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.showFeedbackModal = true;
      state.feedbackBusy = false;
      state.feedbackResult = null;
      render();
      requestAnimationFrame(() => {
        document.getElementById('feedback-title-input')?.focus();
      });
    });
  });

  document.querySelectorAll('[data-discord-link]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!state.progress.joinedDiscord) {
        state.progress.joinedDiscord = true;
        saveLocalState();
        autoBackupToGoogleDrive(false);
      }
    });
  });

  document.querySelectorAll('[data-ach-action="widget"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playSfx('select');
      requestAddHomeWidget();
    });
  });

  document.querySelectorAll('[data-ach-action="discord"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openExternalLink(APP_CONFIG.discordUrl);
      if (!state.progress.joinedDiscord) {
        state.progress.joinedDiscord = true;
        saveLocalState();
        autoBackupToGoogleDrive(false);
        showAudioToast('Discord Member badge unlocked!');
        render();
      }
    });
  });

  const feedbackBackdrop = document.getElementById('feedback-modal-backdrop');
  if (feedbackBackdrop) {
    document.getElementById('feedback-screenshot-file-inp')?.addEventListener('change', (e) => {
      const file = e.currentTarget.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 860;
          const scale = Math.min(1, maxW / Math.max(1, img.width));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          let url = c.toDataURL('image/jpeg', 0.72);
          if (url.length > 620000) url = c.toDataURL('image/jpeg', 0.45);
          state.feedbackScreenshotDataUrl = url;
          render();
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
    document.getElementById('feedback-screenshot-clear-btn')?.addEventListener('click', () => {
      state.feedbackScreenshotDataUrl = '';
      render();
    });
    feedbackBackdrop.addEventListener('click', (e) => {
      if (e.target === feedbackBackdrop || e.target.closest('[data-close-feedback]')) {
        state.showFeedbackModal = false;
        state.feedbackBusy = false;
        state.feedbackResult = null;
        render();
      }
    });
  }
  document.querySelectorAll('[data-feedback-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.feedbackDraft = { ...state.feedbackDraft, kind: btn.dataset.feedbackKind };
      render();
    });
  });
  const fbTitle = document.getElementById('feedback-title-input');
  if (fbTitle) fbTitle.addEventListener('input', () => { state.feedbackDraft.title = fbTitle.value; });
  const fbDesc = document.getElementById('feedback-desc-input');
  if (fbDesc) fbDesc.addEventListener('input', () => { state.feedbackDraft.description = fbDesc.value; });
  const fbContact = document.getElementById('feedback-contact-input');
  if (fbContact) {
    fbContact.addEventListener('input', () => {
      state.feedbackDraft.contact = fbContact.value;
      state.feedbackDraft.contactEdited = true;
    });
  }

  const buildFeedbackPayload = () => {
    const activeCourse = getActiveCourse();
    const gUser = getGoogleSession()?.user || getRememberedGoogleUser() || null;
    const diagnostics = {
      AppEdition: APP_CONFIG.appEdition || 'base',
      AppVersion: `v${APP_CONFIG.appVersion}`,
      Platform: getPlatformLabel(),
      Screen: state.view,
      Course: activeCourse ? `${activeCourse.id} (${activeCourse.title})` : 'none',
      Theme: state.theme
    };
    if (state.drawSession?.items?.[state.drawSession.index]) {
      diagnostics.ActiveCharacter = state.drawSession.items[state.drawSession.index].glyph;
    }
    const kind = state.feedbackDraft.kind || 'bug';
    const title = String(state.feedbackDraft.title || '').trim();
    const description = String(state.feedbackDraft.description || '').trim();
    const contactInput = document.getElementById('feedback-contact-input');
    const contact = contactInput
      ? String(contactInput.value || '').trim()
      : String(state.feedbackDraft.contact || '').trim();
    const rawName = String(getDisplayName() || '').trim();
    const isGenericName = !rawName || /^(learner|polygot learner|guest|user)$/i.test(rawName);
    const hasProvidedDetails = Boolean(contact) || (!isGenericName && Boolean(gUser));
    const reporterName = hasProvidedDetails && !isGenericName ? rawName : 'Anonymous';
    const fallbackUrl = buildBugOrSuggestionIssueUrl(APP_CONFIG.githubRepo, {
      kind,
      title,
      description,
      diagnostics
    });
    return {
      kind,
      title,
      description,
      reporterName,
      reporterEmail: contact,
      website: document.getElementById('feedback-honeypot-input')?.value || '',
      diagnostics,
      fallbackUrl
    };
  };

  const fbGithubBtn = document.getElementById('feedback-open-github-btn');
  if (fbGithubBtn) {
    fbGithubBtn.addEventListener('click', () => {
      const payload = buildFeedbackPayload();
      openExternalLink(payload.fallbackUrl);
      if (!state.progress.reportedFeedback) {
        state.progress.reportedFeedback = true;
        saveLocalState();
        autoBackupToGoogleDrive(false);
      }
      state.showFeedbackModal = false;
      state.feedbackDraft = { kind: 'bug', title: '', description: '', contact: '' };
      state.feedbackResult = null;
      showAudioToast('Opened pre-filled GitHub Issue form!');
      render();
    });
  }

  const fbForm = document.getElementById('feedback-modal-form');
  if (fbForm) {
    fbForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.feedbackBusy) return;
      const payload = buildFeedbackPayload();
      const endpoint = APP_CONFIG.apiBaseUrl ? `${APP_CONFIG.apiBaseUrl.replace(/\/+$/, '')}/api/report` : '';
      if (!endpoint) {
        openExternalLink(payload.fallbackUrl);
        state.showFeedbackModal = false;
        render();
        return;
      }

      state.feedbackBusy = true;
      state.feedbackResult = null;
      render();

      const captureFeedbackScreenshot = async () => {
        const modal = document.querySelector('.feedback-modal-backdrop, .modal-backdrop');
        const prevVis = modal ? modal.style.visibility : '';
        try {
          if (typeof window.html2canvas !== 'function') {
            await new Promise((resolve, reject) => {
              const s = document.createElement('script');
              s.src = './vendor/html2canvas.min.js';
              const t = setTimeout(() => reject(new Error('timeout')), 5000);
              s.onload = () => { clearTimeout(t); resolve(); };
              s.onerror = () => { clearTimeout(t); reject(new Error('load failed')); };
              document.head.appendChild(s);
            });
          }
          if (modal) modal.style.visibility = 'hidden';
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const scale = Math.min(1, 720 / Math.max(1, window.innerWidth || 720));
          const canvas = await window.html2canvas(document.body, {
            logging: false,
            useCORS: true,
            scale,
            windowWidth: window.innerWidth,
            windowHeight: window.innerHeight,
            y: window.scrollY || 0,
            height: window.innerHeight
          });
          let url = canvas.toDataURL('image/jpeg', 0.65);
          if (url.length > 620000) url = canvas.toDataURL('image/jpeg', 0.42);
          return url.length <= 660000 ? url : '';
        } catch {
          return '';
        } finally {
          if (modal) modal.style.visibility = prevVis;
        }
      };

      try {
        const attachCtx = Boolean(document.getElementById('feedback-attach-context-chk')?.checked);
        let screenshotDataUrl = '';
        if (attachCtx) {
          screenshotDataUrl = state.feedbackScreenshotDataUrl || (await captureFeedbackScreenshot());
        }
        const extraDiag = attachCtx
          ? {
              ...payload.diagnostics,
              pageId: state.view,
              courseId: getActiveCourse()?.id || '',
              unitId: state.guidebookUnit?.id || state.lessonSession?.unit?.id || '',
              lessonId: state.lessonSession?.lesson?.id || '',
              viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`,
              scrollY: Math.round(window.scrollY || 0),
              snapshotAttached: Boolean(screenshotDataUrl)
            }
          : { version: APP_CONFIG.appVersion, platform: getPlatformLabel(), snapshotAttached: false };
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            kind: payload.kind,
            title: payload.title,
            description: payload.description,
            reporterName: payload.reporterName,
            reporterEmail: payload.reporterEmail,
            website: payload.website,
            diagnostics: extraDiag,
            screenshotDataUrl
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          if (!state.progress.reportedFeedback) {
            state.progress.reportedFeedback = true;
            saveLocalState();
            autoBackupToGoogleDrive(false);
          }
          state.feedbackScreenshotDataUrl = '';
          if (data.issueNumber) {
            recordSubmittedReport({
              number: data.issueNumber,
              title: payload.title,
              url: data.issueUrl || ''
            });
          }
          state.feedbackBusy = false;
          state.feedbackDraft = { kind: 'bug', title: '', description: '', contact: '' };
          state.feedbackResult = {
            ok: true,
            issueNumber: data.issueNumber || null,
            issueUrl: data.issueUrl || ''
          };
          showAudioToast(data.issueNumber ? `Submitted! GitHub Issue #${data.issueNumber} created.` : 'Report submitted — thank you!');
          render();
          return;
        }
        state.feedbackBusy = false;
        state.feedbackResult = {
          ok: false,
          error: data.error || 'Auto-submit is temporarily unavailable.',
          fallbackUrl: payload.fallbackUrl
        };
        render();
      } catch {
        state.feedbackBusy = false;
        state.feedbackResult = {
          ok: false,
          error: 'Could not reach Polygot API (check your internet connection). You can still submit via GitHub.',
          fallbackUrl: payload.fallbackUrl
        };
        render();
      }
    });
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.showFeedbackModal) {
      state.showFeedbackModal = false;
      render();
    }
  });
}

function renderFeedbackModal() {
  if (!state.showFeedbackModal) return '';
  const fd = state.feedbackDraft || { kind: 'bug', title: '', description: '', contact: '' };
  const activeCourse = getActiveCourse();
  const isBug = (fd.kind || 'bug') === 'bug';
  const gUser = getGoogleSession()?.user || getRememberedGoogleUser() || null;
  const contactVal = fd.contactEdited ? (fd.contact || '') : (fd.contact || gUser?.email || '');
  const res = state.feedbackResult;
  return `
    <div id="feedback-modal-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="Report bug or suggestion">
      <div class="ol-select-modal feedback-modal">
        <div class="ol-select-modal-header">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            ${renderMascot(res && res.ok ? 'cheer' : 'thinking', { size: 48, interactive: true })}
            <div style="min-width:0;">
              <div class="ol-select-modal-title">Report Bug or Suggestion</div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Poly will send this straight to Mahesh — no GitHub account required.</div>
            </div>
          </div>
          <button type="button" class="ol-select-close" data-close-feedback="true" aria-label="Close">${uiIcon('x', 18)}</button>
        </div>

        ${
          res && res.ok
            ? `
              <div class="feedback-modal-body" style="text-align:center;padding:22px 18px;">
                <div style="font-size:34px;line-height:1;">✅</div>
                <div style="font-family:var(--font-display);font-size:18px;font-weight:800;margin-top:4px;">
                  ${res.issueNumber ? `Submitted as Issue #${res.issueNumber}` : 'Report Submitted!'}
                </div>
                <div style="font-size:13px;color:var(--text-muted);">
                  Thank you for helping improve Polygot! Diagnostics were attached automatically.
                </div>
                <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:6px;">
                  ${
                    res.issueUrl
                      ? `<button type="button" class="btn btn-sm" data-open-external="${escapeHtml(res.issueUrl)}">${uiIcon('github', 15)} View Issue ↗</button>`
                      : ''
                  }
                  <button type="button" class="btn btn-primary btn-sm" data-close-feedback="true">Done</button>
                </div>
              </div>
            `
            : `
              <form id="feedback-modal-form" class="feedback-modal-body">
                <div class="segmented-control" role="group" aria-label="Feedback type" style="width:100%;">
                  <button type="button" class="seg-btn ${isBug ? 'active' : ''}" data-feedback-kind="bug" style="flex:1;">Bug Report</button>
                  <button type="button" class="seg-btn ${!isBug ? 'active' : ''}" data-feedback-kind="suggestion" style="flex:1;">Feature Suggestion</button>
                </div>

                <div>
                  <label class="field-label">Short Title</label>
                  <input class="input" id="feedback-title-input" value="${escapeHtml(fd.title || '')}" placeholder="${isBug ? 'e.g. Character stroke misaligned on Tamil அ' : 'e.g. Add Malayalam audio drills'}" minlength="3" maxlength="140" required />
                </div>

                <div>
                  <label class="field-label">Details</label>
                  <textarea class="input" id="feedback-desc-input" rows="4" placeholder="${isBug ? 'What happened and what did you expect?' : 'Describe your idea and how it helps learners...'}" minlength="5" maxlength="4000" required>${escapeHtml(fd.description || '')}</textarea>
                </div>

                <div>
                  <label class="field-label">Contact Email (optional)</label>
                  <input class="input" type="email" id="feedback-contact-input" value="${escapeHtml(contactVal)}" placeholder="Optional — leave blank to submit as Anonymous" maxlength="120" />
                </div>

                <input type="text" id="feedback-honeypot-input" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0;" />

                ${
                  res && !res.ok
                    ? `
                      <div class="draw-feedback retry" style="max-width:none;margin:0;font-size:12px;">
                        ${escapeHtml(res.error || 'Could not auto-submit right now.')}
                      </div>
                    `
                    : ''
                }

                <div style="display:grid;gap:7px;padding:9px 10px;border-radius:10px;background:var(--surface-elevated);border:1.5px solid var(--border);">
                  <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:var(--text-muted);cursor:pointer;">
                    <input type="checkbox" id="feedback-attach-context-chk" ${fd.attachPageContext !== false ? 'checked' : ''} style="margin-top:2px;accent-color:var(--accent);" />
                    <span>
                      <strong style="color:var(--text);">Attach screenshot &amp; page diagnostics</strong><br/>
                      Automatically captures the current screen (<code>${escapeHtml(state.view)}</code>, ${escapeHtml(activeCourse?.id || 'none')}, v${escapeHtml(APP_CONFIG.appVersion)}) and embeds it directly in the GitHub issue.
                    </span>
                  </label>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-left:22px;">
                    <label class="btn btn-sm" style="cursor:pointer;padding:4px 9px;font-size:11px;">
                      📎 Choose Image
                      <input type="file" id="feedback-screenshot-file-inp" accept="image/*" style="display:none;" />
                    </label>
                    ${state.feedbackScreenshotDataUrl ? `<button type="button" class="btn btn-sm btn-danger" id="feedback-screenshot-clear-btn" style="padding:4px 8px;font-size:11px;">✕ Remove</button>` : `<span style="font-size:11px;color:var(--text-muted);">Optional — auto-captured if left empty</span>`}
                  </div>
                  ${state.feedbackScreenshotDataUrl ? `<img src="${state.feedbackScreenshotDataUrl}" alt="Screenshot preview" style="max-height:130px;max-width:100%;border-radius:8px;border:1px solid var(--border);margin-left:22px;object-fit:contain;" />` : ''}
                </div>

                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm" id="feedback-open-github-btn" title="Open manually on GitHub">${uiIcon('github', 14)} GitHub ↗</button>
                  <div style="display:flex;gap:8px;">
                    <button type="button" class="btn btn-sm" data-close-feedback="true" ${state.feedbackBusy ? 'disabled' : ''}>Cancel</button>
                    <button type="submit" class="btn btn-primary btn-sm" ${state.feedbackBusy ? 'disabled' : ''}>${state.feedbackBusy ? 'Submitting...' : 'Submit Report'}</button>
                  </div>
                </div>
              </form>
            `
        }
      </div>
    </div>
  `;
}

function renderAddCourseModal() {
  if (!state.showAddCourseModal) return '';
  const langs = getMatrixLanguages();
  const srcMeta = langs.find((l) => l.code === state.pickerSourceLang) || langs[0];
  const targets = srcMeta ? getAvailableMatrixTargets(srcMeta.code, false) : [];
  const enrolledSet = new Set(state.enrolledCourseIds);
  const query = (state.addCourseSearch || '').trim().toLowerCase();

  // Combine matrix targets with their rating summaries
  const rows = targets.map((t) => {
    const pairId = `${srcMeta.code}-${t.code}`;
    const existingCourse = state.courses.find((c) => c.id === pairId);
    const meta = getCourseMeta(existingCourse, {
      id: pairId,
      targetCode: t.code,
      title: `${srcMeta.name} → ${t.name}`,
      author: t.author || 'Polygot Core Team'
    });
    const rating = getCourseRatingSummary(pairId);
    return {
      kind: 'matrix',
      glyph: t.icon?.glyph || t.code.toUpperCase(),
      pairId,
      title: `${srcMeta.name} → ${t.name}`,
      nativeLabel: t.nativeName,
      subtitle: `${t.levelLabels[0]} → ${t.levelLabels[t.levelLabels.length - 1]}`,
      hay: `${srcMeta.name} ${srcMeta.nativeName} ${t.name} ${t.nativeName} ${t.code} ${pairId} ${meta.author}`,
      isEnrolled: enrolledSet.has(pairId),
      isLiveNew: Boolean(t._isLiveNew),
      meta,
      rating
    };
  });

  // Also include standalone live community courses from registry.json (auto-updated without app updates!)
  const matrixIds = new Set(rows.map((r) => r.pairId));
  const standaloneEntries = [
    ...(state.catalogEntries || []),
    ...state.courses
      .filter((c) => !c._matrix && !(state.catalogEntries || []).some((e) => e.id === c.id))
      .map((c) => ({
        id: c.id,
        title: c.title || `${c.sourceLang?.name || ''} → ${c.targetLang?.name || ''}`,
        author: c.author || 'Community Author',
        subtitle: c.subtitle || `${getAllUnits(c).length} units · Custom`
      }))
  ];
  standaloneEntries.forEach((entry) => {
    if (!entry?.id || matrixIds.has(entry.id)) return;
    const loaded = state.courses.find((c) => c.id === entry.id);
    const meta = getCourseMeta(loaded, {
      id: entry.id,
      title: entry.title || entry.id,
      author: entry.author || 'Community Contributor'
    });
    const rating = getCourseRatingSummary(entry.id);
    rows.push({
      kind: 'standalone',
      glyph: entry.iconGlyph || (entry.title || entry.id).slice(0, 2).toUpperCase(),
      pairId: entry.id,
      title: entry.title || entry.id,
      nativeLabel: entry.nativeName || '',
      subtitle: entry.subtitle || (entry.version ? `Community Course · v${entry.version}` : 'Community Course'),
      hay: `${entry.title || ''} ${entry.id} ${meta.author} community`,
      isEnrolled: enrolledSet.has(entry.id),
      isLiveNew: !enrolledSet.has(entry.id) && (Boolean(entry._liveApproved) || !loaded),
      meta,
      rating
    });
  });

  if (state.addCourseSort === 'rating') {
    rows.sort((a, b) => (b.rating.average - a.rating.average) || (b.rating.count - a.rating.count));
  } else if (state.addCourseSort === 'popular') {
    rows.sort((a, b) => (b.rating.popularityScore - a.rating.popularityScore) || (b.rating.count - a.rating.count));
  }

  const standaloneTotal = standaloneEntries.length;

  return `
    <div id="add-course-modal-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="Add a Course">
      <div class="ol-select-modal add-course-modal">
        <div class="ol-select-modal-header">
          <div>
            <div class="ol-select-modal-title">${uiIcon('plus', 17)} Add a Course</div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
              ${langs.length} languages · ${langs.length * Math.max(langs.length - 1, 0)} pairs${standaloneTotal ? ` + ${standaloneTotal} community` : ''} · ${state.liveCatalogSyncing ? 'Checking for new courses...' : 'Auto-synced live'}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" id="modal-refresh-catalog-btn" class="ol-select-close" title="Check GitHub for newly added courses" aria-label="Refresh live course catalog" ${state.liveCatalogSyncing ? 'disabled' : ''}>${uiIcon('refresh', 16)}</button>
            <button type="button" id="close-add-course-modal" class="ol-select-close" aria-label="Close">${uiIcon('x', 18)}</button>
          </div>
        </div>

        <div class="add-course-modal-controls">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:13px;font-weight:800;color:var(--text-muted);white-space:nowrap;">I speak:</span>
              ${renderCustomSelect({
                id: 'modal-source-lang',
                className: 'level-select profile-lang-select',
                ariaLabel: 'Language you speak',
                value: srcMeta?.code || 'en',
                options: langs.map((l) => ({ value: l.code, label: `${l.name} (${l.nativeName})` }))
              })}
            </div>
            ${renderCustomSelect({
              id: 'modal-course-sort',
              className: 'level-select',
              ariaLabel: 'Sort courses',
              value: state.addCourseSort || 'default',
              options: [
                { value: 'default', label: 'Sort: Default' },
                { value: 'popular', label: 'Most Popular' },
                { value: 'rating', label: 'Highest Rated' }
              ]
            })}
          </div>
          <div class="course-search-wrap" style="margin-bottom:0;">
            <span class="course-search-icon">${uiIcon('search', 16)}</span>
            <input
              type="search"
              id="modal-course-search"
              class="input course-search-input"
              placeholder="Search languages, scripts, or authors (e.g. Tamil, Japanese)..."
              value="${escapeHtml(state.addCourseSearch)}"
              autocomplete="off"
            />
            <button
              type="button"
              id="modal-course-search-clear"
              class="course-search-clear"
              aria-label="Clear search"
              style="${query ? '' : 'display:none;'}"
            >${uiIcon('x', 15)}</button>
          </div>
        </div>

        <div class="ol-select-list" style="max-height:54vh;">
          ${rows
            .map(({ glyph, pairId, title, nativeLabel, subtitle, hay, isEnrolled, isLiveNew, meta, rating }) => {
              const hidden = query && !hay.toLowerCase().includes(query);
              return `
                <div class="add-course-modal-row" data-modal-course-item="${escapeHtml(hay)}" style="${hidden ? 'display:none;' : ''}">
                  <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                    <span class="modal-lang-glyph">${escapeHtml(glyph)}</span>
                    <div style="min-width:0;">
                      <div style="font-weight:800;font-size:15px;font-family:var(--font-display);line-height:1.25;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span>${escapeHtml(title)}${nativeLabel ? ` <span style="color:var(--accent-text);">(${escapeHtml(nativeLabel)})</span>` : ''}</span>
                        ${isLiveNew ? `<span class="live-new-pill">New</span>` : ''}
                      </div>
                      <div style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px;">
                        <span>${escapeHtml(subtitle)}</span>
                        <span>·</span>
                        <span>by ${escapeHtml(meta.author)}</span>
                        ${
                          rating.count
                            ? `<span class="course-rating-badge">${uiIcon('star', 11)} ${rating.average.toFixed(1)} (${rating.count})</span>`
                            : ''
                        }
                      </div>
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                    <button type="button" class="icon-btn course-row-mini-btn" data-open-course-info="${escapeHtml(pairId)}" title="Author, ratings, comments &amp; Discord" aria-label="Course info and reviews">${uiIcon('star', 15)}</button>
                    <button type="button" class="icon-btn course-row-mini-btn" data-share-course="${escapeHtml(pairId)}" title="Copy shareable course link" aria-label="Share course link">${uiIcon('share', 15)}</button>
                    ${
                      isEnrolled
                        ? `<button type="button" class="btn btn-sm" data-modal-enroll-course="${escapeHtml(pairId)}">${uiIcon('check', 14)} Open</button>`
                        : `<button type="button" class="btn btn-primary btn-sm" data-modal-enroll-course="${escapeHtml(pairId)}" ${state.loadingCourse ? 'disabled' : ''}>${uiIcon('plus', 14)} Add</button>`
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
          ${(() => {
            const matched = rows.filter((r) => !query || r.hay.toLowerCase().includes(query)).length;
            const rawQ = String(state.addCourseSearch || '').trim();
            return `
              <div id="modal-course-empty" class="course-search-empty" style="${matched === 0 ? '' : 'display:none;'}">
                ${renderMascot('thinking', { size: 116, interactive: true, premium: isPremiumEdition() })}
                <strong>No courses matching “<span id="modal-empty-query">${escapeHtml(rawQ)}</span>” yet</strong>
                <p>Let us know and we'll prioritize adding it!</p>
                <button type="button" class="btn btn-primary btn-sm" id="modal-request-lang-btn" data-request-language="${escapeHtml(rawQ)}">
                  ${uiIcon('bug', 14)} Request “<span id="modal-empty-btn-query">${escapeHtml(rawQ)}</span>”
                </button>
              </div>
            `;
          })()}
        </div>
      </div>
    </div>
  `;
}

function renderCourseInfoModal() {
  if (!state.courseInfoModalId) return '';
  const cid = state.courseInfoModalId;
  const loadedCourse = state.courses.find((c) => c.id === cid);
  const catalogEntry = (state.catalogEntries || []).find((e) => e.id === cid);
  const pair = parseMatrixCourseId(cid);
  const langs = getMatrixLanguages();
  const srcMeta = pair ? langs.find((l) => l.code === pair.sourceCode) : null;
  const tgtMeta = pair ? langs.find((l) => l.code === pair.targetCode) : null;

  const title =
    loadedCourse?.title ||
    catalogEntry?.title ||
    (srcMeta && tgtMeta ? `${srcMeta.name} → ${tgtMeta.name} (${tgtMeta.nativeName})` : cid);
  const glyph =
    tgtMeta?.icon?.glyph ||
    loadedCourse?.targetLang?.nativeName?.slice(0, 1) ||
    (cid.split('-')[1] || cid).slice(0, 2).toUpperCase();
  const meta = getCourseMeta(loadedCourse, {
    id: cid,
    targetCode: tgtMeta?.code || cid.split('-')[1] || '',
    title,
    author: catalogEntry?.author || tgtMeta?.author || 'Polygot Core Team',
    authorUrl: catalogEntry?.authorUrl || ''
  });
  const ratingSum = getCourseRatingSummary(cid);
  const reviews = getCourseReviews(cid);
  const isEnrolled = state.enrolledCourseIds.includes(cid);
  const draftStars = Math.max(1, Math.min(5, Number(state.courseReviewDraft?.rating) || 5));

  return `
    <div id="course-info-modal-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="Course Info, Ratings &amp; Share">
      <div class="ol-select-modal course-info-modal">
        <div class="ol-select-modal-header">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span class="modal-lang-glyph" style="width:40px;height:40px;font-size:19px;">${escapeHtml(glyph)}</span>
            <div style="min-width:0;">
              <div class="ol-select-modal-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)}</div>
              <div style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px;">
                <span>Author: ${
                  meta.authorUrl
                    ? `<a href="${escapeHtml(meta.authorUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-text);font-weight:700;text-decoration:underline;">${escapeHtml(meta.author)}</a>`
                    : `<strong>${escapeHtml(meta.author)}</strong>`
                }</span>
                <span>·</span>
                <span style="color:var(--gold);font-weight:800;">★ ${ratingSum.count ? `${ratingSum.average.toFixed(1)} (${ratingSum.count})` : 'New'}</span>
              </div>
            </div>
          </div>
          <button type="button" id="close-course-info-modal" class="ol-select-close" aria-label="Close">${uiIcon('x', 18)}</button>
        </div>

        <div class="course-info-body">
          <div class="course-info-actions">
            <button type="button" class="btn btn-primary btn-sm" id="course-info-start-btn" data-course-id="${escapeHtml(cid)}">
              ${uiIcon(isEnrolled ? 'play' : 'plus', 15)} ${isEnrolled ? 'Open Course' : 'Add & Start Course'}
            </button>
            <button type="button" class="btn btn-sm" data-share-course="${escapeHtml(cid)}">
              ${uiIcon('share', 15)} Share Link
            </button>
            <button type="button" class="btn btn-sm" data-open-external="${escapeHtml(meta.discordChannelUrl)}">
              ${uiIcon('discord', 15)} ${meta.hasDedicatedDiscord ? 'Course Discord' : 'Polygot Discord'}
            </button>
          </div>

          <div class="course-share-link-box">
            <span style="font-size:11px;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;">Shareable Course Link</span>
            <div style="display:flex;align-items:center;gap:8px;margin-top:4px;">
              <input type="text" class="input" readonly value="${escapeHtml(meta.shareUrl)}" style="padding:7px 10px;font-size:12px;font-family:monospace;" onclick="this.select()" />
              <button type="button" class="btn btn-sm" data-share-course="${escapeHtml(cid)}" style="white-space:nowrap;">${uiIcon('copy', 14)} Copy</button>
            </div>
          </div>

          <form id="course-review-form" class="course-review-form">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:13px;font-weight:800;">Rate &amp; Leave Feedback</span>
              <div class="star-picker" role="radiogroup" aria-label="Course star rating">
                ${[1, 2, 3, 4, 5]
                  .map(
                    (n) => `
                  <button type="button" class="star-pick-btn ${n <= draftStars ? 'active' : ''}" data-pick-star="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">
                    ${uiIcon(n <= draftStars ? 'star' : 'starOutline', 20)}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
            <textarea
              id="course-review-comment"
              class="input"
              rows="2"
              placeholder="Share what you liked, tips for learners, or suggestions for the author..."
              style="resize:vertical;font-size:13px;padding:9px 11px;"
            >${escapeHtml(state.courseReviewDraft?.comment || '')}</textarea>
            ${state.courseReviewNotice ? `<div style="font-size:12px;font-weight:700;color:var(--success);">${escapeHtml(state.courseReviewNotice)}</div>` : ''}
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary btn-sm">${uiIcon('check', 14)} Save Review</button>
              <button type="button" class="btn btn-sm" id="publish-public-review-btn">${uiIcon('github', 14)} Publish Publicly</button>
            </div>
          </form>

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span style="font-size:13px;font-weight:800;">Community Reviews &amp; Comments (${reviews.length})</span>
              <button type="button" class="btn btn-sm" id="refresh-course-reviews-btn" style="padding:4px 9px;font-size:11px;">${uiIcon('refresh', 12)} Refresh</button>
            </div>
            ${
              reviews.length
                ? `<div class="course-reviews-list">
                    ${reviews
                      .map((r) => {
                        const dateStr = r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '';
                        return `
                        <div class="course-review-item">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:800;">
                              <span>${escapeHtml(r.author)}</span>
                              <span class="pill" style="font-size:10px;padding:2px 6px;">${r.source === 'github' ? 'Public' : 'Yours'}</span>
                            </div>
                            <div style="display:flex;align-items:center;gap:6px;font-size:12px;">
                              <span style="color:var(--gold);letter-spacing:1px;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                              ${dateStr ? `<span style="color:var(--text-muted);">${escapeHtml(dateStr)}</span>` : ''}
                            </div>
                          </div>
                          ${r.comment ? `<div style="font-size:13px;color:var(--text-muted);margin-top:5px;line-height:1.45;white-space:pre-wrap;">${escapeHtml(r.comment)}</div>` : ''}
                        </div>
                      `;
                      })
                      .join('')}
                  </div>`
                : `<div style="font-size:13px;color:var(--text-muted);padding:12px;border-radius:12px;background:var(--surface-elevated);border:2px solid var(--border);text-align:center;">
                    No reviews yet — be the first to rate and comment on this course!
                  </div>`
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderUpdateProgressBlock(scope = 'modal') {
  const upd = state.updateInstall;
  if (!upd || (!upd.active && !upd.message)) return '';
  const pct = Math.max(0, Math.min(100, Number(upd.percent) || 0));
  const isError = upd.stage === 'error';
  const isDone = upd.stage === 'done';
  return `
    <div class="update-progress-box" data-update-progress-box="${scope}" style="margin-top:${scope === 'settings' ? '12px' : '0'};padding:10px 12px;border-radius:12px;background:var(--surface-elevated);border:2px solid ${isError ? 'var(--danger)' : isDone ? 'var(--success)' : 'var(--border)'};display:grid;gap:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:700;color:${isError ? 'var(--danger)' : isDone ? 'var(--success)' : 'var(--text)'};">
        <span data-update-progress-msg="${scope}">${escapeHtml(upd.message || 'Updating...')}</span>
        ${upd.active && pct > 0 ? `<span data-update-progress-pct="${scope}">${pct}%</span>` : ''}
      </div>
      ${
        upd.active
          ? `<div class="progress-track" style="height:8px;"><div class="progress-fill" data-update-progress-bar="${scope}" style="width:${Math.max(4, pct)}%;"></div></div>`
          : ''
      }
    </div>
  `;
}

function startAppUpdate() {
  if (!state.updateInfo || state.updateInstall?.active) return;
  let lastStage = '';
  performAppUpdate(state.updateInfo, (prog) => {
    const prevActive = Boolean(state.updateInstall?.active);
    state.updateInstall = prog;
    const stageChanged = prog.stage !== lastStage || Boolean(prog.active) !== prevActive;
    lastStage = prog.stage;

    if (!stageChanged && prog.stage === 'downloading') {
      document.querySelectorAll('[data-update-progress-msg]').forEach((el) => {
        el.textContent = prog.message || 'Downloading update...';
      });
      document.querySelectorAll('[data-update-progress-pct]').forEach((el) => {
        el.textContent = `${Math.max(0, Math.min(100, Number(prog.percent) || 0))}%`;
      });
      document.querySelectorAll('[data-update-progress-bar]').forEach((el) => {
        el.style.width = `${Math.max(4, Math.min(100, Number(prog.percent) || 0))}%`;
      });
      return;
    }
    render();
  });
}

function renderAppGuideModal(course) {
  if (!state.showAppGuide) return '';
  const snap = getWidgetStatsSnapshot();
  const step = Math.max(0, Math.min(4, Number(state.appGuideStep) || 0));
  const steps = [
    {
      badge: 'Step 1 of 5 · Meet Poly The Goat',
      icon: renderMascot('happy', { size: 58, premium: isPremiumEdition() }),
      title: 'Welcome to Polygot!',
      desc: 'Everything is organized into 4 clean tabs at the bottom so you can learn distraction-free on mobile or desktop:',
      items: [
        { ico: uiIcon('map', 16), title: 'Path', text: 'Your main guided curriculum — units, lessons, interactive drills, and unit guidebooks.' },
        { ico: uiIcon('type', 16), title: 'Script', text: 'Master native alphabets & characters with guided directional stroke-order drawing.' },
        { ico: uiIcon('layers', 16), title: 'Cards', text: 'Smart SM-2 spaced-repetition flashcards that automatically schedule reviews right before you forget.' },
        { ico: uiIcon('user', 16), title: 'Profile & Top Bar', text: 'Track streaks, XP calendar & badges in Profile. Switch courses or open Settings anytime from the top bar.' }
      ]
    },
    {
      badge: 'Step 2 of 5 · How to Learn',
      icon: renderMascot('writing', { size: 58, premium: isPremiumEdition() }),
      title: 'How to Learn Effectively',
      desc: 'Follow this quick 10-minute daily loop for fastest retention:',
      items: [
        { ico: uiIcon('book', 16), title: '1. Start a Lesson on Path', text: 'Read the 5-word intro with audio first, then practice multiple-choice, word-pick sentences, and typing.' },
        { ico: uiIcon('eye', 16), title: '2. Tap Any Word for Its Meaning', text: 'Stuck on a sentence drill? Tap any dotted-underline word, the ? tile icon, or 💡 Word Meanings for an instant meaning & audio popup.' },
        { ico: uiIcon('type', 16), title: '3. Practice Writing & Daily Cards', text: 'Trace new characters in Script, then clear your due Cards each day to lock vocabulary into long-term memory.' }
      ]
    },
    {
      badge: 'Step 3 of 5 · Personalize',
      icon: uiIcon('settings', 26),
      title: 'Make Polygot Fit Your Style',
      desc: 'Open Settings (⚙️ top-right) anytime to tune how Polygot looks and teaches:',
      items: [
        { ico: uiIcon('globe', 16), title: 'App Language vs. Course Pair', text: 'Menus, steps & grammar notes follow your device System Language (or any language you choose), while vocabulary stays strictly in your course pair.' },
        { ico: uiIcon('heart', 16), title: 'Chill Mode & Audio Speed', text: 'Turn on Unlimited Hearts for stress-free practice, switch Light/Dark themes, or slow audio down to 0.75×.' },
        { ico: uiIcon('cloud', 16), title: '100% Offline + Optional Drive Sync', text: 'Works completely offline. Sign in with Google anytime to privately back up your progress to your own Google Drive.' }
      ]
    },
    {
      badge: 'Step 4 of 5 · Feedback',
      icon: renderMascot('thinking', { size: 58, premium: isPremiumEdition() }),
      title: 'Spot a Bug or Have an Idea?',
      desc: 'Your feedback directly shapes Polygot! Here is how to report any typo, translation issue, or feature suggestion:',
      items: [
        { ico: uiIcon('bug', 16), title: 'Inside Every Lesson (🐛 Icon)', text: 'See a bug during a drill? Tap the bug icon in the top bar of the lesson — your current course & screen diagnostics attach automatically.' },
        { ico: uiIcon('settings', 16), title: 'In Settings → Support & About', text: 'Tap "Report Bug / Idea" anytime to send suggestions or issues without leaving the app.' },
        { ico: uiIcon('bell', 16), title: 'Automatic Fix Notifications', text: 'Every report creates a tracked GitHub issue, and Polygot notifies you automatically once your fix is ready for the next update!' }
      ],
      showBugBtn: true
    },
    {
      badge: 'Step 5 of 5 · Home Screen Widget',
      icon: renderMascot('cheer', { size: 58, premium: isPremiumEdition() }),
      title: 'Keep Your Streak on Your Home Screen',
      desc: 'Add the compact Polygot widget to your Android home screen to see your streak, today\'s XP, and due cards at a glance:',
      showWidgetPreview: true
    }
  ];

  const cur = steps[step];
  const isLast = step === steps.length - 1;
  return `
    <div id="app-guide-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="Polygot App Guide">
      <div class="guide-modal">
        <div class="guide-modal-head">
          <span class="guide-step-badge">${escapeHtml(cur.badge)}</span>
          <button type="button" class="ol-select-close" id="guide-close-btn" aria-label="Close guide">${uiIcon('x', 18)}</button>
        </div>

        <div class="guide-modal-body">
          <div style="display:flex;align-items:center;gap:14px;">
            <div class="guide-hero-icon">${cur.icon}</div>
            <div>
              <h2 class="guide-title">${escapeHtml(cur.title)}</h2>
            </div>
          </div>
          <p class="guide-desc">${escapeHtml(cur.desc)}</p>

          ${
            cur.items
              ? `
                <div class="guide-feature-list">
                  ${cur.items
                    .map(
                      (it) => `
                        <div class="guide-feature-item">
                          <span class="guide-feature-ico">${it.ico}</span>
                          <div>
                            <strong>${escapeHtml(it.title)}</strong>
                            <span>${escapeHtml(it.text)}</span>
                          </div>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
              : ''
          }

          ${
            cur.showBugBtn
              ? `
                <div style="display:flex;justify-content:flex-start;">
                  <button type="button" class="btn btn-sm" id="guide-open-bug-btn">${uiIcon('bug', 15)} Try Report Bug Screen</button>
                </div>
              `
              : ''
          }

          ${
            cur.showWidgetPreview
              ? (() => {
                  const pct = Math.max(0, Math.min(100, Math.round((snap.todayXp * 100) / Math.max(10, snap.dailyGoalXp))));
                  const dueTxt =
                    snap.dueCards <= 0
                      ? 'All cards caught up'
                      : snap.dueCards === 1
                        ? '1 card due'
                        : `${snap.dueCards} cards due`;
                  const pinned = isHomeWidgetAdded();
                  return `
                    <div class="widget-preview-card">
                      <div class="widget-preview-top">
                        <div class="widget-preview-brand">
                          <img src="${escapeHtml(getAppIconSrc())}" alt="Polygot" style="width:24px;height:24px;border-radius:50%;" />
                          <div>
                            <div class="widget-preview-title">${escapeHtml(snap.targetLangName || snap.courseCode)}</div>
                            <div class="widget-preview-sub">Polygot · Daily Goal</div>
                          </div>
                        </div>
                        <span class="widget-preview-streak">🔥 ${snap.streak}d</span>
                      </div>
                      <div>
                        <div class="widget-preview-prog-head">
                          <span class="widget-preview-xp">${snap.todayXp}<small>/ ${snap.dailyGoalXp} XP</small></span>
                          <span class="widget-preview-pct">${pct}% today</span>
                        </div>
                        <div class="widget-preview-track">
                          <div class="widget-preview-fill" style="width:${Math.max(4, pct)}%;"></div>
                        </div>
                      </div>
                      <div class="widget-preview-foot">
                        <span class="widget-preview-due">${escapeHtml(dueTxt)}</span>
                        <span class="widget-preview-cta">Continue →</span>
                      </div>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                      ${
                        pinned
                          ? `<span class="pill" style="background:rgba(16,185,129,0.16);color:#10b981;border:1px solid rgba(16,185,129,0.35);">${uiIcon('check', 14)} Added to your Home Screen</span>`
                          : `<button type="button" class="btn btn-primary btn-sm" id="guide-add-widget-btn">${uiIcon('sparkles', 15)} Add Widget to Home Screen</button><span style="font-size:12px;color:var(--text-muted);">Matches your Light, Dark, or System theme automatically.</span>`
                      }
                    </div>
                  `;
                })()
              : ''
          }
        </div>

        <div class="guide-modal-foot">
          <div class="guide-dots" aria-hidden="true">
            ${steps.map((_, i) => `<span class="guide-dot ${i === step ? 'active' : ''}"></span>`).join('')}
          </div>
          <div class="guide-foot-actions">
            ${
              step > 0
                ? `<button type="button" class="btn btn-sm" id="guide-prev-btn">Back</button>`
                : `<button type="button" class="btn btn-sm" id="guide-skip-btn">Skip</button>`
            }
            <button type="button" class="btn btn-primary btn-sm" id="guide-next-btn">
              ${isLast ? `Start Learning ${uiIcon('arrowRight', 15)}` : `Next ${uiIcon('arrowRight', 15)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function attachAppGuideEvents() {
  const closeGuide = () => {
    state.showAppGuide = false;
    try {
      localStorage.setItem(STORAGE_KEYS.APP_GUIDE_SEEN, '1');
    } catch {}
    render();
  };

  const backdrop = document.getElementById('app-guide-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeGuide();
    });
  }
  document.getElementById('guide-close-btn')?.addEventListener('click', closeGuide);
  document.getElementById('guide-skip-btn')?.addEventListener('click', closeGuide);
  document.getElementById('guide-prev-btn')?.addEventListener('click', () => {
    playSfx('select');
    state.appGuideStep = Math.max(0, (state.appGuideStep || 0) - 1);
    render();
  });
  document.getElementById('guide-next-btn')?.addEventListener('click', () => {
    playSfx('select');
    if ((state.appGuideStep || 0) >= 4) {
      closeGuide();
    } else {
      state.appGuideStep = (state.appGuideStep || 0) + 1;
      render();
    }
  });
  document.getElementById('guide-add-widget-btn')?.addEventListener('click', () => {
    playSfx('select');
    requestAddHomeWidget();
  });
  document.getElementById('guide-open-bug-btn')?.addEventListener('click', () => {
    playSfx('select');
    state.showAppGuide = false;
    try {
      localStorage.setItem(STORAGE_KEYS.APP_GUIDE_SEEN, '1');
    } catch {}
    state.showFeedbackModal = true;
    state.feedbackResult = null;
    render();
  });
}

function renderUpdateModal() {
  if (isWebAutoUpdatedPlatform() || !state.updateInfo?.hasUpdate || state.updateBannerDismissed) return '';
  const isUpdating = Boolean(state.updateInstall?.active);
  return `
    <div id="update-modal-backdrop" class="ol-select-overlay" role="dialog" aria-modal="true" aria-label="App Update Available">
      <div class="ol-select-modal" style="max-width:440px;">
        <div class="ol-select-modal-header">
          <div class="ol-select-modal-title" style="display:flex;align-items:center;gap:8px;">
            <span style="color:var(--accent-text);">${uiIcon('sparkles', 18)}</span>
            Update Available
          </div>
          <button type="button" id="banner-dismiss-update-btn" class="ol-select-close" aria-label="Close" ${isUpdating ? 'disabled' : ''}>${uiIcon('x', 18)}</button>
        </div>
        <div style="padding:18px;display:grid;gap:12px;">
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="${escapeHtml(getAppIconSrc())}" alt="Polygot" style="width:48px;height:48px;border-radius:50%;flex-shrink:0;" />
            <div>
              <div style="font-family:var(--font-display);font-size:19px;font-weight:700;">Polygot v${escapeHtml(state.updateInfo.latestVersion)}</div>
              <div style="font-size:12px;color:var(--text-muted);">Installed: v${escapeHtml(APP_CONFIG.appVersion)}</div>
            </div>
          </div>
          ${state.updateInfo.summary ? `<div style="font-size:13px;color:var(--text-muted);line-height:1.45;padding:10px 12px;border-radius:12px;background:var(--surface-elevated);border:2px solid var(--border);">${escapeHtml(summarizeNotificationText(state.updateInfo.summary, 115))}</div>` : ''}
          ${renderUpdateProgressBlock('modal')}
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:4px;">
            <button type="button" class="btn btn-sm" id="banner-later-update-btn" ${isUpdating ? 'disabled' : ''}>Later</button>
            <button type="button" class="btn btn-primary btn-sm" id="banner-apply-update-btn" ${isUpdating ? 'disabled' : ''}>${uiIcon('download', 15)} ${isUpdating ? 'Installing...' : 'Install Update'}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderUpdateBanner() {
  return '';
}

let lastRenderedView = '';

function render() {
  if (!getMatrixLanguages().length && !state.courses.length) return;
  const preserveScrollY = lastRenderedView === state.view ? window.scrollY : null;
  lastRenderedView = state.view;
  customSelectRegistry.clear();
  closeCustomSelectOverlay();

  // Cloud pre-sync screen: pull latest Google Drive progress BEFORE loading main UI
  if (state.syncingCloud) {
    document.getElementById('app').innerHTML = `
      <div class="auth-screen">
        <div class="auth-card">
          <div class="auth-logo">${uiIcon('cloud', 38)}</div>
          <h1 style="margin:0;font-size:24px;font-weight:700;">Syncing your progress...</h1>
          <p style="margin:8px 0 0;font-size:15px;color:var(--text-muted);">
            Loading your latest lessons, streak, and flashcards from Google Drive.
          </p>
          <button type="button" class="auth-skip-btn" id="skip-cloud-sync-btn" style="margin-top:16px;">
            Continue without waiting →
          </button>
        </div>
      </div>
    `;
    document.getElementById('skip-cloud-sync-btn')?.addEventListener('click', () => {
      state.syncingCloud = false;
      render();
    });
    return;
  }

  // Startup Sign in with Google gate (across Web, Desktop, and Android Mobile)
  if (!getGoogleSession() && (!state.guestMode || !isGuestModeAllowed())) {
    if (!isGuestModeAllowed() && state.guestMode) {
      state.guestMode = false;
      localStorage.removeItem(STORAGE_KEYS.GUEST);
    }
    document.getElementById('app').innerHTML = `
      ${renderAuthGate()}
      ${renderFeedbackModal()}
      ${renderAchievementUnlockModal()}
      ${renderToastMarkup()}
    `;
    bindToastDismiss();
    attachAchievementUnlockModalEvents();
    const gateSignIn = document.getElementById('gate-google-signin-btn');
    if (gateSignIn) gateSignIn.addEventListener('click', handleGoogleSignInAndSync);
    const gateSkip = document.getElementById('gate-continue-offline-btn');
    if (gateSkip && isGuestModeAllowed()) {
      gateSkip.addEventListener('click', () => {
        state.guestMode = true;
        state.authError = '';
        localStorage.setItem(STORAGE_KEYS.GUEST, 'true');
        render();
      });
    }
    attachFeedbackModalEvents();
    return;
  }

  // Safety net: if enrolledCourseIds is somehow empty while the user already has completed lessons,
  // infer the course IDs immediately so returning learners never get stuck on onboarding.
  if (state.enrolledCourseIds.length === 0) {
    const inferred = new Set();
    Object.keys(state.progress?.completedLessons || {}).forEach((k) => {
      const cid = String(k.split(':')[0] || '').trim();
      if (cid) inferred.add(cid);
    });
    if (state.activeCourseId && String(state.activeCourseId).trim()) {
      inferred.add(String(state.activeCourseId).trim());
    }
    if (inferred.size > 0) {
      state.enrolledCourseIds = [...inferred];
      if (!state.activeCourseId) state.activeCourseId = state.enrolledCourseIds[0];
      try { saveLocalState(); } catch {}
    }
  }

  // If user has enrolled course IDs (local or restored from Drive) but none are loaded into memory yet,
  // hydrate them instead of showing the "Pick a course to start" onboarding screen.
  if (state.enrolledCourseIds.length > 0 && getEnrolledCourses().length === 0 && !state._enrolledHydrateFailed) {
    if (!state._enrolledHydrating) {
      state._enrolledHydrating = true;
      Promise.all(state.enrolledCourseIds.map((id) => ensureCourseLoaded(id).catch(() => null)))
        .then(() => {
          state._enrolledHydrating = false;
          if (getEnrolledCourses().length === 0) state._enrolledHydrateFailed = true;
          render();
        });
    }
    document.getElementById('app').innerHTML = `
      <div class="auth-screen">
        <div class="onboarding-card" style="text-align:center;padding:36px 24px;">
          ${renderMascot('thinking', { size: 96, interactive: false, premium: isPremiumEdition() })}
          <h2 style="margin:12px 0 6px;font-size:20px;">Loading your courses...</h2>
          <p style="margin:0;color:var(--text-muted);font-size:14px;">Preparing your saved progress and lessons.</p>
        </div>
      </div>
      ${renderToastMarkup()}
    `;
    bindToastDismiss();
    return;
  }

  // New user onboarding: start with 0 courses and ask which course to begin
  if (getEnrolledCourses().length === 0) {
    document.getElementById('app').innerHTML = `
      ${renderCourseOnboarding()}
      ${renderCourseInfoModal()}
      ${renderFeedbackModal()}
      ${renderAchievementUnlockModal()}
      ${renderToastMarkup()}
    `;
    bindToastDismiss();
    attachAchievementUnlockModalEvents();
    bindCustomSelect('onboarding-source-lang', (val) => {
      state.pickerSourceLang = val;
      render();
    });
    const onbSearchInput = document.getElementById('onboarding-course-search');
    if (onbSearchInput) {
      onbSearchInput.addEventListener('input', (e) => {
        state.onboardingCourseSearch = e.target.value;
        const raw = state.onboardingCourseSearch.trim();
        const q = raw.toLowerCase();
        let shown = 0;
        document.querySelectorAll('[data-onboarding-course-item]').forEach((btn) => {
          const hay = (btn.dataset.onboardingCourseItem || '').toLowerCase();
          const visible = !q || hay.includes(q);
          btn.style.display = visible ? '' : 'none';
          if (visible) shown += 1;
        });
        const countEl = document.getElementById('onboarding-course-count');
        if (countEl) countEl.textContent = `${shown} ${shown === 1 ? 'language' : 'languages'}`;
        const clearBtn = document.getElementById('onboarding-course-search-clear');
        if (clearBtn) clearBtn.style.display = q ? '' : 'none';
        const emptyBox = document.getElementById('onboarding-course-empty');
        if (emptyBox) {
          emptyBox.style.display = shown === 0 ? '' : 'none';
          const q1 = document.getElementById('onboarding-empty-query');
          const q2 = document.getElementById('onboarding-empty-btn-query');
          const reqBtn = document.getElementById('onboarding-request-lang-btn');
          if (q1) q1.textContent = raw;
          if (q2) q2.textContent = raw;
          if (reqBtn) reqBtn.dataset.requestLanguage = raw;
        }
      });
    }
    const onbSearchClear = document.getElementById('onboarding-course-search-clear');
    if (onbSearchClear) {
      onbSearchClear.addEventListener('click', () => {
        state.onboardingCourseSearch = '';
        const inp = document.getElementById('onboarding-course-search');
        if (inp) {
          inp.value = '';
          inp.dispatchEvent(new Event('input'));
          inp.focus();
        }
      });
    }
    document.querySelectorAll('[data-request-language]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = String(btn.dataset.requestLanguage || '').trim();
        state.feedbackDraft = {
          kind: 'idea',
          title: lang ? `Language Request: ${lang}` : 'Language Request',
          description: lang ? `I would love to learn ${lang} on Polygot.` : '',
          contact: state.feedbackDraft?.contact || getGoogleSession()?.user?.email || ''
        };
        state.feedbackResult = null;
        state.showFeedbackModal = true;
        render();
      });
    });
    document.querySelectorAll('[data-onboarding-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enrollCourse(btn.dataset.onboardingPick, true);
      });
    });
    const onbSignIn = document.getElementById('onboarding-signin-btn');
    if (onbSignIn) onbSignIn.addEventListener('click', handleGoogleSignInAndSync);
    const onbRestore = document.getElementById('onboarding-restore-btn');
    if (onbRestore) {
      onbRestore.addEventListener('click', async () => {
        state.googleBusy = true;
        state.authError = '';
        state._enrolledHydrateFailed = false;
        render();
        try {
          let restored;
          try {
            await refreshGoogleTokenSilent(APP_CONFIG.googleAndroidClientId).catch(() => null);
            restored = await restoreWithTimeout(12000);
          } catch (firstErr) {
            const msg = String(firstErr?.message || '').toLowerCase();
            if (msg.includes('expired') || msg.includes('signed out') || msg.includes('401')) {
              await signInWithGoogle(state.syncSettings.googleClientId, APP_CONFIG.googleAndroidClientId);
              restored = await restoreWithTimeout(12000);
            } else {
              throw firstErr;
            }
          }
          const { text, modifiedTime, fromLegacyFile } = restored;
          restoreBackupPayload(text, 'Google Drive', modifiedTime);
          const firstId = state.activeCourseId || state.enrolledCourseIds[0];
          if (firstId) await ensureCourseLoaded(firstId).catch(() => null);
          if (fromLegacyFile) autoBackupToGoogleDrive(true);
        } catch (err) {
          state.authError = `Google Drive restore failed: ${err?.message || 'please sign out and sign in again to refresh your session'}.`;
        } finally {
          state.googleBusy = false;
          render();
        }
      });
    }
    const onbLogout = document.getElementById('onboarding-logout-btn');
    if (onbLogout) {
      onbLogout.addEventListener('click', () => {
        signOutGoogle();
        state.guestMode = false;
        localStorage.removeItem(STORAGE_KEYS.GUEST);
        render();
      });
    }
    const onbCourseInfoBackdrop = document.getElementById('course-info-modal-backdrop');
    if (onbCourseInfoBackdrop) {
      onbCourseInfoBackdrop.addEventListener('click', (e) => {
        if (e.target === onbCourseInfoBackdrop || e.target.closest('#close-course-info-modal')) {
          state.courseInfoModalId = null;
          render();
        }
      });
    }
    const onbStartBtn = document.getElementById('course-info-start-btn');
    if (onbStartBtn) {
      onbStartBtn.addEventListener('click', async () => {
        const cid = onbStartBtn.dataset.courseId;
        state.courseInfoModalId = null;
        await enrollCourse(cid, true);
      });
    }
    document.querySelectorAll('[data-share-course]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cid = btn.dataset.shareCourse;
        const url = buildCourseShareUrl({ id: cid });
        const res = await shareOrCopyCourseLink(url, cid);
        showToast(res === 'shared' ? 'Shared course link!' : `Course link copied: ${url}`);
      });
    });
    document.querySelectorAll('[data-open-external]').forEach((btn) => {
      btn.addEventListener('click', () => openExternalLink(btn.dataset.openExternal));
    });
    attachFeedbackModalEvents();
  attachPremiumPromoModalEvents();
    return;
  }

  const course = getActiveCourse();
  if (!course) return;
  globalThis.__polygotActiveLang = course?.targetLang?.code || '';

  const isActiveDrill =
    (state.view === 'lesson' &&
      state.lessonSession &&
      !state.lessonSession.showIntro &&
      state.lessonSession.index < state.lessonSession.exercises.length) ||
    (state.view === 'placement' &&
      state.placementSession &&
      !state.placementSession.showIntro &&
      state.placementSession.index < state.placementSession.questions.length) ||
    (state.view === 'characters' &&
      state.drawSession &&
      state.drawSession.index < state.drawSession.items.length) ||
    (state.view === 'characters' &&
      state.scriptDrill &&
      state.scriptDrill.index < state.scriptDrill.questions.length);

  let mainContent = '';
  if (state.view === 'syllabus') mainContent = renderSyllabusView(course);
  else if (state.view === 'characters') mainContent = renderCharactersView(course);
  else if (state.view === 'placement') mainContent = renderPlacementView(course);
  else if (state.view === 'guidebook') mainContent = renderGuidebookView(course);
  else if (state.view === 'lesson') mainContent = renderLessonView(course);
  else if (state.view === 'flashcards') mainContent = renderFlashcardsView(course);
  else if (state.view === 'profile') mainContent = renderProfileView(course);
  else if (state.view === 'settings' || state.view === 'backup' || state.view === 'studio') mainContent = renderSettingsView(course);

  document.getElementById('app').innerHTML = `
    ${renderSidebar(course)}
    ${isActiveDrill ? '' : renderMobileTopbar(course)}
    <main class="main ${isActiveDrill ? 'in-drill' : ''}${state.drawSession ? ' in-draw' : ''}">${isActiveDrill ? '' : renderUpdateBanner()}${mainContent}</main>
    ${isActiveDrill ? '' : renderMobileNav(course)}
    ${renderLessonSheet(course)}
    ${renderAddCourseModal()}
    ${renderCourseInfoModal()}
    ${renderFeedbackModal()}
    ${renderResolvedReportModal()}
    ${renderAchievementUnlockModal()}
    ${renderPermissionPromptModal()}
    ${renderLessonExitModal()}
    ${renderAppGuideModal(course)}
    ${renderPremiumPromoModal()}
    ${isActiveDrill ? '' : renderUpdateModal()}
    ${renderToastMarkup()}
  `;
  attachEvents(course);
  attachAppGuideEvents();
  attachResolvedReportModalEvents();
  attachAchievementUnlockModalEvents();
  attachPermissionPromptModalEvents();
  attachLessonExitModalEvents();
  publishLearningContext(course);
  if (preserveScrollY !== null && (state.view === 'settings' || state.view === 'profile')) {
    window.scrollTo(0, preserveScrollY);
  }
  if (state._restoreCharactersScroll && state.view === 'characters' && !state.drawSession && !state.scriptDrill) {
    state._restoreCharactersScroll = false;
    const savedY = Number(state.charactersScrollY) || 0;
    const lastGlyph = state.lastSelectedScriptGlyph || '';
    requestAnimationFrame(() => {
      if (savedY > 0) window.scrollTo(0, savedY);
      if (lastGlyph) {
        const tiles = document.querySelectorAll('[data-char-tap]');
        for (const t of tiles) {
          if (t.dataset.charTap === lastGlyph) {
            const r = t.getBoundingClientRect();
            const vh = window.innerHeight || 720;
            if (r.top < 72 || r.bottom > vh - 80) {
              t.scrollIntoView({ block: 'center', behavior: 'instant' });
            }
            break;
          }
        }
      }
    });
  }
}

async function loadCourseManifest(manifestUrl) {
  const res = await fetch(manifestUrl);
  const course = await res.json();
  if (Array.isArray(course.sectionFiles) && course.sectionFiles.length) {
    const loadedSections = await Promise.all(
      course.sectionFiles.map((fileUrl) => fetch(fileUrl).then((r) => r.json()))
    );
    course.sections = loadedSections;
  }
  return course;
}

async function init() {
  setGoogleAuthConfig({ androidClientId: APP_CONFIG.googleAndroidClientId });
  loadLocalState();

  // Keep Android users logged in seamlessly & re-sync strokes, content, and resolved reports on foreground resume
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (getGoogleSession()) {
        refreshGoogleTokenSilent(APP_CONFIG.googleAndroidClientId).catch(() => {});
      }
      if (typeof window.__onAppResume === 'function') window.__onAppResume();
    }
  });

  // Load active App Language i18n, syllabus, and optional local catalog in parallel for faster startup
  const [, , regResult] = await Promise.all([
    loadActiveAppI18n(),
    loadMatrixSyllabus()
      .then(() => syncLanguageAppIcons(getMatrixLanguages()))
      .catch((err) => console.error('Matrix syllabus load failed:', err)),
    (async () => {
      try {
        const cachedLiveCat = JSON.parse(localStorage.getItem(STORAGE_KEYS.LIVE_CATALOG) || 'null');
        if (cachedLiveCat && Array.isArray(cachedLiveCat.entries) && cachedLiveCat.entries.length) {
          state.catalogEntries = cachedLiveCat.entries;
          state.liveCatalogLastSyncedAt = Number(cachedLiveCat.syncedAt) || 0;
        }
        const regRes = await fetch('./courses/registry.json');
        if (regRes.ok) {
          const reg = await regRes.json();
          const normalized = normalizeRegistryEntries(reg);
          if (normalized.length && !state.catalogEntries.length) state.catalogEntries = normalized;
        }
      } catch {
        // Ignore optional catalog fetch errors
      }
    })()
  ]);
  void regResult;

  try {
    const ghCourses = JSON.parse(localStorage.getItem(STORAGE_KEYS.GITHUB_COURSES) || '[]');
    ghCourses.forEach((c) => {
      const idx = state.courses.findIndex((x) => x.id === c.id);
      if (idx >= 0) state.courses[idx] = c;
      else state.courses.push(c);
    });
    const customCourses = JSON.parse(localStorage.getItem(STORAGE_KEYS.COURSES) || '[]');
    customCourses.forEach((c) => {
      const idx = state.courses.findIndex((x) => x.id === c.id);
      if (idx >= 0) state.courses[idx] = c;
      else state.courses.push(c);
    });
  } catch {
    // Ignore storage errors
  }

  // Restore cached approved live courses from Admin Review Queue immediately (offline-safe)
  const LIVE_APPROVED_KEY = 'polygot_live_approved_courses_v1';
  const mergeLiveApprovedCourses = (list) => {
    if (!Array.isArray(list) || !list.length) return false;
    let changed = false;
    list.forEach((raw) => {
      if (!raw || !raw.id) return;
      const c = { ...raw, _source: 'live-approved' };
      const idx = state.courses.findIndex((x) => x.id === c.id);
      if (idx >= 0) {
        if (JSON.stringify(state.courses[idx]) !== JSON.stringify(c)) {
          state.courses[idx] = c;
          changed = true;
        }
      } else {
        state.courses.push(c);
        changed = true;
      }
      if (!Array.isArray(state.catalogEntries)) state.catalogEntries = [];
      if (!state.catalogEntries.some((e) => e.id === c.id)) {
        state.catalogEntries.push({
          id: c.id,
          title: c.title || c.id,
          subtitle: c.subtitle || '',
          author: c.author || 'Community Contributor',
          version: c.version || '1.0.0',
          iconGlyph: c.code || (c.targetLang?.code || c.id).slice(0, 2).toUpperCase(),
          _liveApproved: true
        });
        changed = true;
      }
    });
    return changed;
  };
  try {
    const cachedApproved = JSON.parse(localStorage.getItem(LIVE_APPROVED_KEY) || '[]');
    mergeLiveApprovedCourses(cachedApproved);
  } catch {}
  // Fetch latest approved courses from polygot-api in background (no app rebuild needed!)
  (async () => {
    try {
      const apiBase = String(APP_CONFIG.apiBaseUrl || '').replace(/\/+$/, '');
      if (!apiBase) return;
      const res = await fetch(`${apiBase}/api/courses/live?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && Array.isArray(data.courses)) {
        try { localStorage.setItem(LIVE_APPROVED_KEY, JSON.stringify(data.courses)); } catch {}
        if (mergeLiveApprovedCourses(data.courses)) {
          render();
        }
      }
    } catch {}
  })();

  // Synthesize ONLY the active course before first paint; load remaining enrolled courses in background
  const primaryCourseId = state.activeCourseId || state.enrolledCourseIds[0] || '';
  if (primaryCourseId) {
    await ensureCourseLoaded(primaryCourseId).catch(() => null);
  }
  const secondaryCourseIds = state.enrolledCourseIds.filter((id) => id !== primaryCourseId);

  // Handle shareable course deep-link (?course=<id> and optional &import=<https-url>)
  try {
    const params = new URLSearchParams(window.location.search);
    const sharedCourseId = (params.get('course') || '').trim().toLowerCase();
    const sharedImportUrl = (params.get('import') || '').trim();
    if (sharedImportUrl && /^https:\/\//i.test(sharedImportUrl)) {
      const impRes = await fetch(sharedImportUrl);
      if (impRes.ok) {
        const impCourse = await impRes.json();
        if (impCourse && impCourse.id) {
          impCourse._source = 'github';
          impCourse._importUrl = sharedImportUrl;
          const idx = state.courses.findIndex((c) => c.id === impCourse.id);
          if (idx >= 0) state.courses[idx] = impCourse;
          else state.courses.push(impCourse);
          state.courseInfoModalId = impCourse.id;
        }
      }
    } else if (sharedCourseId) {
      await ensureCourseLoaded(sharedCourseId).catch(() => null);
      state.courseInfoModalId = sharedCourseId;
    }
    if (state.courseInfoModalId && isGuestModeAllowed()) {
      state.guestMode = true;
    }
  } catch {
    // Ignore malformed share query params
  }

  state.selectedSectionId = 'all';

  const isEmbeddedNativeApp =
    window.location.hostname === 'appassets.polygot.local' ||
    Boolean(window.__TAURI__) ||
    window.location.protocol === 'tauri:' ||
    window.location.hostname === 'tauri.localhost';
  if ('serviceWorker' in navigator) {
    if (isEmbeddedNativeApp) {
      // Android WebView & Tauri desktop serve all assets locally from the native binary; skip SW overhead
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister().catch(() => {}));
      }).catch(() => {});
    } else {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'OPEN_VIEW' && typeof window.onPolygotNotificationOpen === 'function') {
          window.onPolygotNotificationOpen(event.data.targetView);
        }
      });
    }
  }

  window.onPolygotNotificationOpen = (targetView) => {
    if (!targetView) return;
    state.lessonSession = null;
    state.drawSession = null;
    state.drawController = null;
    if (isGuestModeAllowed()) state.guestMode = true;
    if (targetView === 'premium_promo' && !isPremiumEdition()) {
      openPremiumPromoModal(true);
      return;
    }
    if (targetView === 'flashcards') {
      state.view = 'flashcards';
      startFlashcardSession(getActiveCourse());
    } else if (targetView === 'settings_updates') {
      state.view = 'settings';
      state.settingsOpenSection = 'data';
    } else if (targetView === 'settings_notifications') {
      state.view = 'settings';
      state.settingsOpenSection = 'notifications';
    } else if (targetView === 'profile_achievements') {
      state.view = 'profile';
      state.profileTab = 'achievements';
    } else if (targetView === 'add_course') {
      state.view = 'syllabus';
      state.showAddCourseModal = true;
      state.addCourseSearch = '';
    } else {
      state.view = 'syllabus';
    }
    render();
  };

  if (getGoogleSession()) {
    await syncFromCloudBeforeUi();
  } else {
    render();
  }

  // Sync device notification schedules & Android Home Screen widget
  initMascotInteractions(() => playSfx('bell'));
  if (isHomeWidgetAdded() && !state.progress.widgetAdded) {
    state.progress.widgetAdded = true;
  }
  evaluateAchievementUnlocks({ silent: true });
  syncDeviceNotifications();
  syncAndroidWidget();
  initStudyTimer();
  initPremiumPromoScheduler();
  setTimeout(() => {
    promptStartupPermissions().catch(() => {});
  }, 650);

  applyAppStructureThemeTokens();
  applyLiveConfigOverridesToRuntime();
  // Defer secondary courses, 7 stroke-guide JSON packs, live app structure, and remote catalog/update checks until after first paint
  const runDeferredBootTasks = () => {
    secondaryCourseIds.forEach((id) => ensureCourseLoaded(id).catch(() => null));
    hydrateContentBundles().catch(() => {});
    syncAppStructure({
      apiBaseUrl: APP_CONFIG.apiBaseUrl,
      githubRepo: state.syncSettings.githubRepo,
      branch: state.syncSettings.githubBranch,
      currentAppVersion: APP_CONFIG.appVersion,
      force: false
    }).then((res) => {
      if (res?.updated) {
        applyLiveConfigOverridesToRuntime();
        render();
      }
    }).catch(() => {});
    hydrateLiveGhostShapes().then((gs) => {
      if (gs && Object.keys(gs).length && (state.view === 'characters' || state.drawSession)) render();
    }).catch(() => {});
    preloadStrokeGuides()
      .then(() => syncLiveStrokeGuides(APP_CONFIG.apiBaseUrl, { force: true }))
      .then(() => {
        if (state.view === 'characters' || state.drawSession) render();
      })
      .catch(() => {});
    runUpdateCheck(false);
    syncContentManifest({
      githubRepo: state.syncSettings.githubRepo,
      branch: state.syncSettings.githubBranch,
      force: false
    }).catch(() => {});
    loadLiveNodeRegistry({
      apiBaseUrl: APP_CONFIG.apiBaseUrl,
      githubRepo: state.syncSettings.githubRepo,
      branch: state.syncSettings.githubBranch,
      force: false
    }).catch(() => {});
    checkSubmittedReportsStatus(true).catch(() => {});
    autoRefreshLiveCatalog({ force: false, silent: true });
    loadRolesAndQueue(state.syncSettings.githubRepo, state.syncSettings.githubBranch).then(() => {
      if (state.view === 'settings' || state.view === 'profile') render();
    });
    fetchPublicCourseReviews(state.syncSettings.githubRepo, false).then(() => {
      if (state.showAddCourseModal || state.courseInfoModalId || state.view === 'syllabus' || state.view === 'settings') {
        render();
      }
    });
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => setTimeout(runDeferredBootTasks, 400), { timeout: 1500 });
  } else {
    setTimeout(runDeferredBootTasks, 1000);
  }
}

// #14: Freehand Roughbook Scratchpad + On-Device Stroke-to-Text Recognizer
function openRoughbookModal(candidateItems = [], speechLocale = 'en-US', rtl = false, initialGlyph = '') {
  document.getElementById('roughbook-modal-backdrop')?.remove();
  // Always default to Free Practice mode showing the active character
  const safeInitial = String(initialGlyph || candidateItems[0]?.glyph || candidateItems[0]?.char || '');
  let mode = 'practice'; // 'practice' | 'recognize'
  let showGhost = true;
  let glyphIdx = Math.max(0, candidateItems.findIndex((it) => (it?.glyph || it?.char) === safeInitial));
  let practiceCount = 0;
  const activeItem = () => candidateItems[glyphIdx] || (safeInitial ? { glyph: safeInitial } : null);

  const overlay = document.createElement('div');
  overlay.id = 'roughbook-modal-backdrop';
  overlay.className = 'ol-select-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Roughbook & Stroke-to-Text');
  overlay.innerHTML = `
    <div class="ol-select-modal" style="max-width:520px;width:100%;">
      <div class="ol-select-modal-header">
        <div style="display:flex;align-items:center;gap:10px;">
          ${renderMascot('writing', { size: 44, interactive: true })}
          <div>
            <div class="ol-select-modal-title">✎ Roughbook</div>
            <div style="font-size:12px;color:var(--text-muted);" id="roughbook-sub">Practice the same character freely or detect what you wrote!</div>
          </div>
        </div>
        <button type="button" class="ol-select-close" id="roughbook-close-btn" aria-label="Close">${uiIcon('x', 18)}</button>
      </div>
      <div style="padding:14px;display:grid;gap:10px;">
        <div class="segmented-control" style="display:grid;grid-template-columns:1fr 1fr;">
          <button type="button" class="seg-btn ${mode === 'practice' ? 'active' : ''}" id="roughbook-mode-practice">✎ Free Practice</button>
          <button type="button" class="seg-btn ${mode === 'recognize' ? 'active' : ''}" id="roughbook-mode-recognize">🔍 Recognize</button>
        </div>
        <div id="roughbook-practice-bar" style="display:${mode === 'practice' ? 'flex' : 'none'};align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:12px;background:var(--surface-elevated);border:1.5px solid var(--border);">
          <button type="button" class="btn btn-sm" id="roughbook-prev-btn" style="padding:4px 9px;">←</button>
          <div style="display:flex;align-items:center;gap:8px;min-width:0;overflow:hidden;flex:1;justify-content:center;">
            <strong id="roughbook-target-glyph" style="font-size:22px;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;">${escapeHtml(activeItem()?.glyph || activeItem()?.char || '')}</strong>
            <span id="roughbook-target-meta" style="font-size:12px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(activeItem()?.romaji || activeItem()?.sound || '')}</span>
            <span class="pill accent" id="roughbook-rep-pill" style="font-size:11px;padding:2px 8px;flex-shrink:0;">0 reps</span>
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn btn-sm ${showGhost ? 'btn-primary' : ''}" id="roughbook-ghost-btn" style="padding:4px 8px;font-size:11px;" title="Toggle faint guide shape">👁</button>
            <button type="button" class="btn btn-sm" id="roughbook-next-btn" style="padding:4px 9px;">→</button>
          </div>
        </div>
        <div style="border-radius:18px;border:2.5px solid var(--border);background:var(--surface-elevated);padding:4px;">
          <canvas id="roughbook-canvas" style="width:100%;aspect-ratio:1/1;display:block;touch-action:none;cursor:crosshair;"></canvas>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-sm" id="roughbook-undo-btn">↩ Undo</button>
          <button type="button" class="btn btn-sm" id="roughbook-clear-btn">🧹 Clear</button>
          <button type="button" class="btn btn-primary btn-sm" id="roughbook-done-rep-btn" style="display:${mode === 'practice' ? 'inline-flex' : 'none'};">✓ Done · Write Again</button>
          <button type="button" class="btn btn-primary btn-sm" id="roughbook-identify-btn" style="display:${mode === 'recognize' ? 'inline-flex' : 'none'};">🔍 Identify Character</button>
        </div>
        <div id="roughbook-results" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;min-height:36px;align-items:center;">
          <span style="font-size:12px;color:var(--text-muted);">${mode === 'practice' ? 'Write the character as many times as you want — tap Done to clear & count.' : 'Draw any character above, then click Identify.'}</span>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const canvas = document.getElementById('roughbook-canvas');
  const size = 340;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  let strokes = [];
  let active = null;

  const syncModeUi = () => {
    const isP = mode === 'practice';
    document.getElementById('roughbook-mode-practice')?.classList.toggle('active', isP);
    document.getElementById('roughbook-mode-recognize')?.classList.toggle('active', !isP);
    const pbar = document.getElementById('roughbook-practice-bar');
    if (pbar) pbar.style.display = isP ? 'flex' : 'none';
    const doneBtn = document.getElementById('roughbook-done-rep-btn');
    if (doneBtn) doneBtn.style.display = isP ? 'inline-flex' : 'none';
    const idBtn = document.getElementById('roughbook-identify-btn');
    if (idBtn) idBtn.style.display = !isP ? 'inline-flex' : 'none';
    const item = activeItem();
    const gEl = document.getElementById('roughbook-target-glyph');
    if (gEl) gEl.textContent = item?.glyph || item?.char || '';
    const mEl = document.getElementById('roughbook-target-meta');
    if (mEl) mEl.textContent = item?.romaji || item?.sound || '';
    const rEl = document.getElementById('roughbook-rep-pill');
    if (rEl) rEl.textContent = `${practiceCount} rep${practiceCount === 1 ? '' : 's'}`;
    const gBtn = document.getElementById('roughbook-ghost-btn');
    if (gBtn) gBtn.classList.toggle('btn-primary', showGhost);
  };

  document.getElementById('roughbook-mode-practice')?.addEventListener('click', () => {
    mode = 'practice'; syncModeUi(); redraw();
  });
  document.getElementById('roughbook-mode-recognize')?.addEventListener('click', () => {
    mode = 'recognize'; syncModeUi(); redraw();
  });
  document.getElementById('roughbook-ghost-btn')?.addEventListener('click', () => {
    showGhost = !showGhost; syncModeUi(); redraw();
  });
  document.getElementById('roughbook-prev-btn')?.addEventListener('click', () => {
    if (!candidateItems.length) return;
    glyphIdx = (glyphIdx - 1 + candidateItems.length) % candidateItems.length;
    practiceCount = 0; strokes = []; syncModeUi(); redraw();
  });
  document.getElementById('roughbook-next-btn')?.addEventListener('click', () => {
    if (!candidateItems.length) return;
    glyphIdx = (glyphIdx + 1) % candidateItems.length;
    practiceCount = 0; strokes = []; syncModeUi(); redraw();
  });
  document.getElementById('roughbook-done-rep-btn')?.addEventListener('click', () => {
    if (!strokes.length) return;
    practiceCount += 1;
    strokes = [];
    syncModeUi();
    redraw();
    const res = document.getElementById('roughbook-results');
    if (res) res.innerHTML = `<span style="font-size:12.5px;font-weight:700;color:#34d399;">✓ Nice! ${practiceCount} repetition${practiceCount === 1 ? '' : 's'} — write it again!</span>`;
  });

  const redraw = () => {
    ctx.clearRect(0, 0, size, size);
    const light = document.body.classList.contains('theme-light');
    ctx.save();
    ctx.strokeStyle = light ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.18)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(size / 2, 10); ctx.lineTo(size / 2, size - 10);
    ctx.moveTo(10, size / 2); ctx.lineTo(size - 10, size / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Draw optional faint guide character in Free Practice mode — auto-fitted to true glyph bounds so wide ligatures never clip!
    if (mode === 'practice' && showGhost) {
      const g = activeItem()?.glyph || activeItem()?.char || '';
      if (g) {
        ctx.save();
        ctx.fillStyle = light ? 'rgba(15,23,42,0.12)' : 'rgba(248,250,252,0.14)';
        const fontStack = 'system-ui, "Noto Sans Malayalam", "Noto Sans Tamil", "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans Telugu", "Noto Sans Arabic", "Noto Sans SC", "Noto Sans JP", "Noto Sans KR", sans-serif';
        let fontSize = Math.round(size * 0.54);
        const maxW = size * 0.78;
        const maxH = size * 0.68;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${fontSize}px ${fontStack}`;
        let m = ctx.measureText(g);
        let tw = (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? 0);
        if (!tw || tw < m.width) tw = m.width;
        let th = (m.actualBoundingBoxAscent ?? 0) + (m.actualBoundingBoxDescent ?? 0);
        if (!th) th = fontSize;
        const scale = Math.min(1, tw > 0 ? maxW / tw : 1, th > 0 ? maxH / th : 1);
        if (scale < 1) {
          fontSize = Math.max(28, Math.floor(fontSize * scale));
          ctx.font = `700 ${fontSize}px ${fontStack}`;
          m = ctx.measureText(g);
        }
        // Center using true ink bounding box so asymmetric/tall Indic glyphs sit centered inside the pad
        const dx = ((m.actualBoundingBoxLeft ?? 0) - (m.actualBoundingBoxRight ?? 0)) / 2;
        const dy = ((m.actualBoundingBoxAscent ?? 0) - (m.actualBoundingBoxDescent ?? 0)) / 2;
        const drawX = Number.isFinite(dx) ? size / 2 + dx : size / 2;
        const drawY = Number.isFinite(dy) ? size / 2 + dy : size / 2;
        ctx.fillText(g, drawX, drawY);
        ctx.restore();
      }
    }
    ctx.strokeStyle = light ? '#ca8a04' : '#f5b800';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const all = active ? [...strokes, active] : strokes;
    all.forEach((pts) => {
      if (!pts.length) return;
      ctx.beginPath();
      if (pts.length === 1) {
        ctx.arc(pts[0].x, pts[0].y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
        return;
      }
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    });
    ctx.restore();
  };
  redraw();

  const getPt = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * size, y: ((e.clientY - r.top) / r.height) * size };
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    active = [getPt(e)];
    redraw();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!active) return;
    e.preventDefault();
    const p = getPt(e);
    const prev = active[active.length - 1];
    if (Math.hypot(p.x - prev.x, p.y - prev.y) >= 2.2) {
      active.push(p);
      redraw();
    }
  });
  const endDraw = () => {
    if (!active) return;
    strokes.push(active);
    active = null;
    redraw();
  };
  canvas.addEventListener('pointerup', endDraw);
  canvas.addEventListener('pointercancel', endDraw);

  const close = () => overlay.remove();
  document.getElementById('roughbook-close-btn')?.addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.getElementById('roughbook-undo-btn')?.addEventListener('click', () => { strokes.pop(); redraw(); });
  document.getElementById('roughbook-clear-btn')?.addEventListener('click', () => {
    strokes = [];
    active = null;
    redraw();
    const out = document.getElementById('roughbook-results');
    if (out) out.innerHTML = '<span style="font-size:12px;color:var(--text-muted);">Draw any character above, then click Identify.</span>';
  });
  document.getElementById('roughbook-identify-btn')?.addEventListener('click', () => {
    const out = document.getElementById('roughbook-results');
    if (!out) return;
    if (!strokes.length) {
      out.innerHTML = '<span style="font-size:12px;color:var(--danger);">Draw at least one stroke first!</span>';
      return;
    }
    const matches = matchRoughbookCharacter(strokes, candidateItems, size, size, rtl);
    if (!matches.length) {
      out.innerHTML = '<span style="font-size:12px;color:var(--text-muted);">No close match found — try writing larger in the center.</span>';
      return;
    }
    out.innerHTML = matches
      .map((m, idx) => `
        <button type="button" class="btn ${idx === 0 ? 'btn-primary' : ''} btn-sm" data-rb-speak="${escapeHtml(m.glyph)}" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;">
          <span style="font-size:20px;font-weight:800;line-height:1;">${escapeHtml(m.glyph)}</span>
          <span style="font-size:11px;opacity:0.9;">${m.romaji ? escapeHtml(m.romaji) + ' · ' : ''}${m.score}%</span>
        </button>
      `)
      .join('');
    out.querySelectorAll('[data-rb-speak]').forEach((b) => {
      b.addEventListener('click', () => speakText(b.dataset.rbSpeak, speechLocale));
    });
  });
}

function isLessonInProgress() {
  return Boolean(
    state.view === 'lesson' &&
    state.lessonSession &&
    Array.isArray(state.lessonSession.exercises) &&
    state.lessonSession.index < state.lessonSession.exercises.length
  );
}

function renderLessonExitModal() {
  if (!state.showLessonExitModal) return '';
  return `
    <div class="ol-select-overlay" id="lesson-exit-modal-backdrop" role="dialog" aria-modal="true" aria-label="Leave lesson confirmation" style="z-index:1200;">
      <div class="ol-select-modal" style="max-width:380px;text-align:center;padding:24px 20px;display:grid;gap:14px;justify-items:center;">
        <div style="line-height:0;">${renderMascot('sad', { size: 112, premium: isPremiumEdition() })}</div>
        <div style="display:grid;gap:6px;">
          <div style="font-family:var(--font-display);font-size:21px;font-weight:800;color:var(--text);">Wait, don't go!</div>
          <div style="font-size:13.5px;color:var(--text-muted);line-height:1.45;">
            You'll lose your progress in this lesson if you leave now.
          </div>
        </div>
        <div style="display:grid;gap:8px;width:100%;margin-top:4px;">
          <button type="button" class="btn btn-primary" id="lesson-exit-stay-btn" style="width:100%;justify-content:center;">Keep Learning</button>
          <button type="button" class="btn btn-danger" id="lesson-exit-leave-btn" style="width:100%;justify-content:center;">Leave Lesson</button>
        </div>
      </div>
    </div>
  `;
}

function attachLessonExitModalEvents() {
  document.querySelectorAll('[data-exit-lesson-confirm]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isLessonInProgress()) {
        state.showLessonExitModal = true;
        render();
      } else {
        state.lessonSession = null;
        state.view = 'syllabus';
        render();
      }
    });
  });
  const backdrop = document.getElementById('lesson-exit-modal-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        state.showLessonExitModal = false;
        render();
      }
    });
  }
  document.getElementById('lesson-exit-stay-btn')?.addEventListener('click', () => {
    state.showLessonExitModal = false;
    render();
  });
  document.getElementById('lesson-exit-leave-btn')?.addEventListener('click', () => {
    state.showLessonExitModal = false;
    state.lessonSession = null;
    state.view = 'syllabus';
    render();
  });
}

// #20: Proper Back / Swipe-Back Navigation Handler for Android, Desktop & Mobile Web
window.__handleAppBackButton = () => {
  const rb = document.getElementById('roughbook-modal-backdrop');
  if (rb) { rb.remove(); return true; }
  if (state.showLessonExitModal) { state.showLessonExitModal = false; render(); return true; }
  if (state.showFeedbackModal) { state.showFeedbackModal = false; render(); return true; }
  if (state.showAddCourseModal) { state.showAddCourseModal = false; render(); return true; }
  if (state.showAppGuide) { state.showAppGuide = false; render(); return true; }
  if (state.showAddCoursePicker) { state.showAddCoursePicker = false; render(); return true; }
  if (state.courseInfoModalId) { state.courseInfoModalId = null; render(); return true; }
  if (state.wordPopup) { state.wordPopup = null; render(); return true; }
  if (state.view === 'characters' && (state.drawSession || state.scriptDrill)) {
    closeCharacterSubView();
    return true;
  }
  if (isLessonInProgress()) {
    state.showLessonExitModal = true;
    render();
    return true;
  }
  if (state.view === 'lesson' || state.view === 'guidebook' || state.view === 'placement') {
    state.lessonSession = null;
    state.placementSession = null;
    state.view = 'syllabus';
    render();
    return true;
  }
  if (state.view === 'backup' || state.view === 'studio') {
    state.view = 'settings';
    render();
    return true;
  }
  if (state.view && state.view !== 'syllabus') {
    state.view = 'syllabus';
    render();
    return true;
  }
  return false;
};

// Auto-refresh live published strokes, content manifest, resolved reports & widget on app resume (OTA sync)
window.__onAppResume = () => {
  syncAndroidWidget();
  checkSubmittedReportsStatus(false).catch(() => {});
  syncAppStructure({
    apiBaseUrl: APP_CONFIG.apiBaseUrl,
    githubRepo: state.syncSettings.githubRepo,
    branch: state.syncSettings.githubBranch,
    currentAppVersion: APP_CONFIG.appVersion,
    force: false
  }).then((res) => {
    if (res?.updated) {
      applyLiveConfigOverridesToRuntime();
      render();
    }
  }).catch(() => {});
  syncContentManifest({
    githubRepo: state.syncSettings.githubRepo,
    branch: state.syncSettings.githubBranch,
    force: false
  }).catch(() => {});
  loadLiveNodeRegistry({
    apiBaseUrl: APP_CONFIG.apiBaseUrl,
    githubRepo: state.syncSettings.githubRepo,
    branch: state.syncSettings.githubBranch,
    force: false
  }).catch(() => {});
  syncLiveStrokeGuides(APP_CONFIG.apiBaseUrl, { force: true }).then(() => {
    if (state.view === 'characters' || state.drawSession) render();
  }).catch(() => {});
};
// Expose live App Structure & Node Renderer helpers cleanly for modular updates & tests
window.__polygotAppStructure = {
  getActiveAppStructure,
  syncAppStructure,
  applyAppStructureThemeTokens,
  getAppStructureStatus,
  isAppFeatureEnabled,
  getAppCopy,
  getLiveConfigOverride
};
window.__polygotNodeRenderer = {
  renderReusableNode,
  renderDeclarativeTemplate,
  SUPPORTED_NODE_TYPES,
  DECLARATIVE_BLOCK_TYPES,
  loadLiveNodeRegistry,
  getNodeRegistry,
  getNodeTypeMeta,
  registerCommunityNode,
  buildAiNodeDocs
};

// Browser / Gesture popstate sync for Web & PWA
if (typeof window !== 'undefined' && window.history?.pushState) {
  try {
    window.history.replaceState({ polygotView: state.view || 'syllabus' }, '');
  } catch {}
  window.addEventListener('popstate', () => {
    if (window.__handleAppBackButton()) {
      try { window.history.pushState({ polygotView: state.view || 'syllabus' }, ''); } catch {}
    }
  });
}

init();
