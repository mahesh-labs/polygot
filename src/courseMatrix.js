/**
 * Universal Any-to-Any Course Matrix Synthesizer (13 Languages -> 156 Complete Courses).
 * Loads `courses/matrix/syllabus.json` and lazy-caches `courses/langs/<code>.json` packs
 * to synthesize any `(sourceLang -> targetLang)` course from Absolute Beginner to Mastery.
 */

import { getGitHubRawBase } from './config.js';
import { getCachedContentBundle } from './contentSync.js';

const LIVE_CACHE_NAME = 'polygot-live-courses-v2';

function parseVerTuple(v) {
  const parts = String(v || '0.0.0').split('.').map((x) => parseInt(x, 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}
function compareVer(a, b) {
  const va = parseVerTuple(a), vb = parseVerTuple(b);
  for (let i = 0; i < 3; i++) {
    if (va[i] !== vb[i]) return va[i] - vb[i];
  }
  return 0;
}
function isNewerSyllabus(candidate, bundled) {
  if (!candidate || !Array.isArray(candidate.languages) || !Array.isArray(candidate.tiers)) return false;
  const cmp = compareVer(candidate.version, bundled?.version);
  if (cmp > 0) return true;
  if (cmp < 0) return false;
  const cLessons = Number(candidate.lessonCount) || 0;
  const bLessons = Number(bundled?.lessonCount) || 0;
  if (cLessons > bLessons) return true;
  if (cLessons < bLessons) return false;
  return candidate.languages.length > (bundled?.languages || []).length;
}
function isNewerLangPack(candidate, bundled) {
  if (!candidate || !candidate.items) return false;
  if (!bundled) return true;
  const cStages = Number(candidate.targetStageCount) || 0;
  const bStages = Number(bundled.targetStageCount) || 0;
  if (cStages > bStages) return true;
  if (cStages < bStages) return false;
  const cExtra = Array.isArray(candidate.extraUnits) ? candidate.extraUnits.length : 0;
  const bExtra = Array.isArray(bundled.extraUnits) ? bundled.extraUnits.length : 0;
  if (cExtra > bExtra) return true;
  if (cExtra < bExtra) return false;
  return compareVer(candidate.version, bundled.version) > 0;
}
let syllabusCache = null;
let bundledLangCodes = new Set();
const langPackCache = new Map();
const i18nPackCache = new Map();
let remoteMatrixSource = null; // { repo, branch } when synced live from GitHub

async function readLiveCacheJson(cacheKey) {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(LIVE_CACHE_NAME);
    const match = await cache.match(cacheKey);
    if (!match) return null;
    return await match.json();
  } catch {
    return null;
  }
}

async function writeLiveCacheJson(cacheKey, data) {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(LIVE_CACHE_NAME);
    const body = JSON.stringify(data);
    await cache.put(
      cacheKey,
      new Response(body, {
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      })
    );
  } catch {
    // Ignore cache quota or private-mode errors
  }
}

function annotateLiveLanguages(syllabus) {
  if (!syllabus || !Array.isArray(syllabus.languages)) return syllabus;
  syllabus.languages = syllabus.languages.map((lang) => ({
    ...lang,
    _isLiveNew: bundledLangCodes.size > 0 && !bundledLangCodes.has(lang.code)
  }));
  return syllabus;
}

export async function loadMatrixSyllabus() {
  if (syllabusCache) return syllabusCache;
  const res = await fetch('./courses/matrix/syllabus.json');
  if (!res.ok) throw new Error(`Could not load course matrix syllabus (HTTP ${res.status}).`);
  const bundled = await res.json();
  bundledLangCodes = new Set((bundled.languages || []).map((l) => l.code));

  // Only prefer OTA content-manifest / Cache API snapshot if it is strictly newer than bundled!
  const otaSyllabus = getCachedContentBundle('syllabus');
  if (isNewerSyllabus(otaSyllabus, bundled)) {
    syllabusCache = annotateLiveLanguages(otaSyllabus);
    return syllabusCache;
  }

  const cachedLive = await readLiveCacheJson('/__live__/matrix/syllabus.json');
  if (isNewerSyllabus(cachedLive, bundled)) {
    syllabusCache = annotateLiveLanguages(cachedLive);
    if (cachedLive._remoteRepo) {
      remoteMatrixSource = {
        repo: cachedLive._remoteRepo,
        branch: cachedLive._remoteBranch || 'main'
      };
    }
    return syllabusCache;
  }

  syllabusCache = annotateLiveLanguages(bundled);
  return syllabusCache;
}

export async function syncMatrixFromGitHub(repo, branch) {
  const base = getGitHubRawBase(repo, branch);
  const res = await fetch(`${base}/courses/matrix/syllabus.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Could not fetch matrix syllabus from GitHub (HTTP ${res.status}).`);
  }
  const remoteSyllabus = await res.json();
  if (!Array.isArray(remoteSyllabus?.languages) || !Array.isArray(remoteSyllabus?.tiers)) {
    throw new Error('Remote syllabus.json is invalid.');
  }

  const prevCodes = new Set((syllabusCache?.languages || []).map((l) => l.code));
  const newLanguages = remoteSyllabus.languages.filter((l) => !prevCodes.has(l.code));

  remoteSyllabus._remoteRepo = repo;
  remoteSyllabus._remoteBranch = branch;
  remoteSyllabus._syncedAt = new Date().toISOString();

  syllabusCache = annotateLiveLanguages(remoteSyllabus);
  langPackCache.clear();
  i18nPackCache.clear();
  remoteMatrixSource = { repo, branch };

  await writeLiveCacheJson('/__live__/matrix/syllabus.json', remoteSyllabus);
  return {
    syllabus: syllabusCache,
    newLanguages,
    totalLanguages: syllabusCache.languages.length
  };
}

export function getMatrixLanguages() {
  return syllabusCache?.languages || [];
}

export function getLanguageMeta(code) {
  return getMatrixLanguages().find((l) => l.code === code) || null;
}

export function parseMatrixCourseId(courseId) {
  const parts = String(courseId || '').split('-');
  if (parts.length !== 2) return null;
  const [src, tgt] = parts;
  if (!src || !tgt) return null;
  const langs = getMatrixLanguages();
  if (!langs.some((l) => l.code === src) || !langs.some((l) => l.code === tgt)) return null;
  return { sourceCode: src, targetCode: tgt };
}

export async function loadLanguagePack(code) {
  if (langPackCache.has(code)) return langPackCache.get(code);
  const liveKey = `/__live__/langs/${encodeURIComponent(code)}.json`;
  const isNewRemoteLang = bundledLangCodes.size > 0 && !bundledLangCodes.has(code);

  // 1. Try remote GitHub first if live sync is active (and persist to Cache API for offline use)
  if (remoteMatrixSource) {
    try {
      const base = getGitHubRawBase(remoteMatrixSource.repo, remoteMatrixSource.branch);
      const rRes = await fetch(`${base}/courses/langs/${encodeURIComponent(code)}.json?t=${Date.now()}`, { cache: 'no-store' });
      if (rRes.ok) {
        const pack = await rRes.json();
        langPackCache.set(code, pack);
        await writeLiveCacheJson(liveKey, pack);
        return pack;
      }
    } catch {
      // Offline — fall through to Cache API / bundled pack
    }
  }

  // 2. Load bundled local pack first so we never let a stale v3 cache shadow a newer v4 bundle
  let bundledPack = null;
  try {
    const res = await fetch(`./courses/langs/${encodeURIComponent(code)}.json`);
    if (res.ok) bundledPack = await res.json();
  } catch {
    // Offline or remote-only language
  }

  // 3. Prefer OTA / Cache API snapshot ONLY when strictly newer than bundledPack
  const otaPack = getCachedContentBundle(`langs/${code}`);
  if (isNewerLangPack(otaPack, bundledPack)) {
    langPackCache.set(code, otaPack);
    return otaPack;
  }
  const cachedPack = await readLiveCacheJson(liveKey);
  if (isNewerLangPack(cachedPack, bundledPack)) {
    langPackCache.set(code, cachedPack);
    return cachedPack;
  }

  if (bundledPack) {
    langPackCache.set(code, bundledPack);
    return bundledPack;
  }
  if (isNewRemoteLang) {
    throw new Error(`Language pack "${code}" needs an internet connection once to download from GitHub.`);
  }
  throw new Error(`Could not load language pack "${code}".`);
}

export async function loadLanguageI18n(code) {
  if (i18nPackCache.has(code)) return i18nPackCache.get(code);
  const liveKey = `/__live__/i18n/${encodeURIComponent(code)}.json`;

  const otaI18n = getCachedContentBundle(`i18n/${code}`);
  if (otaI18n && typeof otaI18n === 'object') {
    i18nPackCache.set(code, otaI18n);
    return otaI18n;
  }

  if (remoteMatrixSource) {
    try {
      const base = getGitHubRawBase(remoteMatrixSource.repo, remoteMatrixSource.branch);
      const rRes = await fetch(`${base}/courses/i18n/${encodeURIComponent(code)}.json?t=${Date.now()}`, { cache: 'no-store' });
      if (rRes.ok) {
        const pack = await rRes.json();
        i18nPackCache.set(code, pack);
        await writeLiveCacheJson(liveKey, pack);
        return pack;
      }
    } catch {
      // Offline — fall through
    }
  }

  const cachedI18n = await readLiveCacheJson(liveKey);
  if (cachedI18n) {
    i18nPackCache.set(code, cachedI18n);
    return cachedI18n;
  }

  try {
    const res = await fetch(`./courses/i18n/${encodeURIComponent(code)}.json`);
    if (res.ok) {
      const pack = await res.json();
      i18nPackCache.set(code, pack);
      return pack;
    }
  } catch {
    // Fall back to null
  }
  return null;
}

export async function buildMatrixCourse(sourceCode, targetCode, appLangCode = 'en') {
  const syllabus = await loadMatrixSyllabus();
  const srcMeta = syllabus.languages.find((l) => l.code === sourceCode);
  const tgtMeta = syllabus.languages.find((l) => l.code === targetCode);
  if (!srcMeta || !tgtMeta || sourceCode === targetCode) {
    throw new Error(`Invalid course pair: ${sourceCode}-${targetCode}`);
  }

  const uiCode = syllabus.languages.some((l) => l.code === appLangCode) ? appLangCode : 'en';
  const uiMeta = syllabus.languages.find((l) => l.code === uiCode) || srcMeta;

  const [srcPack, tgtPack, uiI18n] = await Promise.all([
    loadLanguagePack(sourceCode),
    loadLanguagePack(targetCode),
    loadLanguageI18n(uiCode)
  ]);

  const labels = Array.isArray(tgtMeta.levelLabels) && tgtMeta.levelLabels.length === 5
    ? tgtMeta.levelLabels
    : ['Stage 1', 'Stage 2', 'Stage 3', 'Stage 4', 'Stage 5'];

  const localizedSrcName = uiI18n?.langNames?.[sourceCode] || srcMeta.name;
  const localizedTgtName = uiI18n?.langNames?.[targetCode] || tgtMeta.name;

  const sections = syllabus.tiers.map((tier, tIdx) => {
    const levelTag = labels[tIdx] || `Tier ${tIdx + 1}`;
    const localizedTier = uiI18n?.tiers?.[tier.id] || tier.tier;
    return {
      id: `sec-${tier.id}`,
      jlptLevel: levelTag,
      tier: localizedTier,
      title: `${levelTag} — ${localizedTier}`,
      description: tier.description,
      color: '#eab308',
      units: (() => {
        const builtUnits = [];
        const extrasByAnchor = new Map();
        const extrasByTierStart = [];
        for (const xu of (tgtPack.extraUnits || [])) {
          if (!xu || xu.tierId !== tier.id) continue;
          if (xu.afterCoreUnit) {
            if (!extrasByAnchor.has(xu.afterCoreUnit)) extrasByAnchor.set(xu.afterCoreUnit, []);
            extrasByAnchor.get(xu.afterCoreUnit).push(xu);
          } else {
            extrasByTierStart.push(xu);
          }
        }
        // Per-language excluded concepts (keeps matrix 375-concept integrity while skipping unnatural phrases)
        const LANG_EXCLUDED_CONCEPTS = {
          ml: new Set(['c003', 'c004']) // Good afternoon / Good evening are not used naturally in Malayalam
        };
        const mapConceptLessonItems = (lesson, unitId) => (lesson.concepts || [])
          .map((cid) => {
            if (LANG_EXCLUDED_CONCEPTS[sourceCode]?.has(cid) || LANG_EXCLUDED_CONCEPTS[targetCode]?.has(cid)) return null;
            const s = srcPack.items?.[cid];
            const t = tgtPack.items?.[cid];
            if (!s || !t) return null;
            return {
              id: `${sourceCode}_${targetCode}_${cid}`,
              conceptId: cid,
              term: t.t,
              reading: t.reading || t.t,
              transliteration: t.r || '',
              translation: s.t,
              sourceTransliteration: s.r || '',
              tags: [levelTag, unitId],
              example: {
                term: t.x || '',
                transliteration: t.xr || '',
                translation: s.x || ''
              }
            };
          })
          .filter(Boolean);

        const buildExtraUnit = (xu) => {
          const xuGrammar = xu.grammarNote || tgtPack.grammarNotes?.[xu.id] || `${xu.title}: ${xu.subtitle || ''}`;
          return {
            id: xu.id,
            title: xu.title,
            subtitle: xu.subtitle || '',
            cefrLevel: levelTag,
            color: xu.color || '#6366f1',
            isLanguageDepthUnit: true,
            focus: xu.focus || 'depth',
            lessons: (xu.lessons || []).map((xl) => {
              const directItems = Array.isArray(xl.items)
                ? xl.items.map((it, idx) => ({
                    id: `${sourceCode}_${targetCode}_${xl.id}_${idx + 1}`,
                    term: it.term || it.t || '',
                    reading: it.reading || it.term || it.t || '',
                    transliteration: it.transliteration || it.r || '',
                    translation: it.translation || it.m || it.meaning || '',
                    tags: [levelTag, xu.id, xu.focus || 'depth'],
                    example: it.example || { term: '', transliteration: '', translation: '' }
                  })).filter((it) => it.term && it.translation)
                : mapConceptLessonItems(xl, xu.id);
              return {
                id: xl.id,
                title: xl.title,
                objective: xl.objective || xu.subtitle || '',
                grammarNote: xl.grammarNote || xuGrammar,
                items: directItems
              };
            }).filter((xl) => xl.items.length > 0)
          };
        };

        for (const xu of extrasByTierStart) {
          const built = buildExtraUnit(xu);
          if (built.lessons.length) builtUnits.push(built);
        }

        for (const unit of tier.units) {
          const locUnit = uiI18n?.units?.[unit.id];
          const unitTitle = locUnit?.title || unit.title;
          const unitSubtitle = locUnit?.subtitle || unit.subtitle;
          const gKey = unit.id;
          const legacyGKey = unit.legacyUnitId || unit.id;
          const unitGrammar =
            (uiCode !== 'en' && (uiI18n?.grammarNotes?.[gKey] || uiI18n?.grammarNotes?.[legacyGKey])) ||
            tgtPack.grammarNotes?.[gKey] ||
            tgtPack.grammarNotes?.[legacyGKey] ||
            `${unitTitle}: ${unitSubtitle}`;
          builtUnits.push({
            id: unit.id,
            title: unitTitle,
            subtitle: unitSubtitle,
            cefrLevel: levelTag,
            color: '#eab308',
            lessons: unit.lessons.map((lesson) => ({
              id: lesson.id,
              title: uiI18n?.lessons?.[lesson.id] || lesson.title,
              objective: unitSubtitle,
              grammarNote: unitGrammar,
              items: mapConceptLessonItems(lesson, unit.id)
            }))
          });
          const anchored = extrasByAnchor.get(unit.id) || [];
          for (const xu of anchored) {
            const built = buildExtraUnit(xu);
            if (built.lessons.length) builtUnits.push(built);
          }
        }
        return builtUnits;
      })()
    };
  });

  const firstLvl = labels[0];
  const lastLvl = labels[labels.length - 1];
  const courseTitleTpl = uiI18n?.ui?.courseTitle || '{target} for {source} Speakers ({first} → {last})';
  const courseTitle = courseTitleTpl
    .replace('{target}', localizedTgtName)
    .replace('{source}', localizedSrcName)
    .replace('{first}', firstLvl)
    .replace('{last}', lastLvl);

  return {
    id: `${sourceCode}-${targetCode}`,
    version: syllabus.version || '3.0.0',
    _matrix: true,
    appLangCode: uiCode,
    uiDir: uiMeta?.dir || 'ltr',
    i18n: uiI18n || null,
    standardName: tgtMeta.standardName || 'Level',
    title: courseTitle,
    description: `${localizedSrcName} → ${localizedTgtName} (${firstLvl} → ${lastLvl})`,
    author: tgtPack.author || tgtMeta.author || 'Polygot Core Team',
    authorUrl: tgtPack.authorUrl || tgtMeta.authorUrl || '',
    discordChannelUrl: tgtPack.discordChannelUrl || tgtMeta.discordChannelUrl || '',
    license: 'CC-BY-SA-4.0',
    sourceLang: {
      code: srcMeta.code,
      name: srcMeta.name,
      localizedName: localizedSrcName,
      nativeName: srcMeta.nativeName,
      speechLocale: srcMeta.speechLocale,
      dir: srcMeta.dir || 'ltr'
    },
    targetLang: {
      code: tgtMeta.code,
      name: tgtMeta.name,
      localizedName: localizedTgtName,
      nativeName: tgtMeta.nativeName,
      speechLocale: tgtMeta.speechLocale,
      dir: tgtMeta.dir || 'ltr',
      usesTransliteration: Boolean(tgtMeta.usesTransliteration)
    },
    sections
  };
}
