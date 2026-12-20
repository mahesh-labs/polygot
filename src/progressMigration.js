/**
 * Lossless, idempotent v3 -> v4 Course Progress & Achievement Migrator.
 *
 * - Legacy v3 lesson IDs: `u1-l1` .. `u25-l3` (25 units, 75 stages)
 * - New v4 core lesson IDs: `core-u1-l1` .. `core-u40-l4` (40 core units, 160 core stages)
 * - Language-specific extra depth IDs: `<lang>-x<N>-l<M>` interleaved after core anchors
 *
 * Disjoint namespaces make this 100% idempotent — safe to run on every boot and after every cloud sync pull.
 */

const BACKUP_KEY = 'polygot_progress_backup_v3';
const LEGACY_LESSON_RE = /^u([1-9]|1[0-9]|2[0-5])-l[1-3]$/;

let migrationMapCache = null;

export async function loadV3ToV4MigrationMap() {
  if (migrationMapCache) return migrationMapCache;
  try {
    const res = await fetch('./courses/matrix/migrations/v3-to-v4.json');
    if (!res.ok) return null;
    migrationMapCache = await res.json();
    return migrationMapCache;
  } catch {
    return null;
  }
}

export function setMigrationMapCache(map) {
  migrationMapCache = map || null;
}

export function hasLegacyCompletedLessons(completedLessons) {
  if (!completedLessons || typeof completedLessons !== 'object') return false;
  return Object.keys(completedLessons).some((key) => {
    const idx = key.indexOf(':');
    if (idx === -1) return false;
    const lessonId = key.slice(idx + 1);
    return LEGACY_LESSON_RE.test(lessonId);
  });
}

function saveOneTimeBackup(progress) {
  if (typeof localStorage === 'undefined') return;
  try {
    if (!localStorage.getItem(BACKUP_KEY)) {
      localStorage.setItem(BACKUP_KEY, JSON.stringify({
        savedAt: new Date().toISOString(),
        completedLessons: progress.completedLessons || {},
        xp: progress.xp || 0,
        streak: progress.streak || 0
      }));
    }
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

/**
 * Computes ordered list of `{ unitId, lessonId }` from a built course object.
 */
function flattenCourseLessons(course) {
  const out = [];
  for (const sec of course?.sections || []) {
    for (const unit of sec?.units || []) {
      for (const lesson of unit?.lessons || []) {
        out.push({ unitId: unit.id, lessonId: lesson.id });
      }
    }
  }
  return out;
}

/**
 * Migrates legacy v3 completedLessons for a single loaded matrix course (e.g. `en-ml`, `en-ja`, `en-sv`).
 * Returns `{ changed, addedCount }`.
 */
export function migrateCourseProgressV3ToV4(progress, course, migrationMap = migrationMapCache) {
  if (!progress || !course?._matrix || !migrationMap?.coreLessonMap) {
    return { changed: false, addedCount: 0 };
  }
  if (!progress.completedLessons || typeof progress.completedLessons !== 'object') {
    progress.completedLessons = {};
  }

  const courseId = course.id;
  const prefix = `${courseId}:`;
  const completed = progress.completedLessons;
  const legacyDone = [];

  for (const key of Object.keys(completed)) {
    if (!completed[key] || !key.startsWith(prefix)) continue;
    const lessonId = key.slice(prefix.length);
    if (LEGACY_LESSON_RE.test(lessonId)) {
      legacyDone.push(lessonId);
    }
  }
  if (!legacyDone.length) {
    return { changed: false, addedCount: 0 };
  }

  saveOneTimeBackup(progress);

  const coreSet = new Set();
  for (const oldLessonId of legacyDone) {
    const mapped = migrationMap.coreLessonMap[oldLessonId] || [];
    for (const newId of mapped) coreSet.add(newId);
  }

  const ordered = flattenCourseLessons(course);
  const existingLessonIds = new Set(ordered.map((x) => x.lessonId));

  // Find the highest completed core anchor index in the target language's actual ordered syllabus
  let maxAnchorIdx = -1;
  for (let i = 0; i < ordered.length; i++) {
    if (coreSet.has(ordered[i].lessonId)) {
      if (i > maxAnchorIdx) maxAnchorIdx = i;
    }
  }

  // Also mark interleaved depth/script extra stages up through the learner's highest completed core anchor
  const toMark = new Set();
  for (const id of coreSet) {
    if (existingLessonIds.has(id)) toMark.add(id);
  }

  if (migrationMap.includeInterleavedDepthUpToAnchor !== false && maxAnchorIdx >= 0) {
    // Only fill interleaved extra (non-core) units that precede or sit inside the completed unit anchor,
    // plus core stages strictly between completed legacy anchors when an entire legacy unit is complete.
    const completedLegacyUnits = new Set();
    for (let u = 1; u <= 25; u++) {
      const uid = `u${u}`;
      if (
        completed[`${prefix}${uid}-l1`] &&
        completed[`${prefix}${uid}-l2`] &&
        completed[`${prefix}${uid}-l3`]
      ) {
        completedLegacyUnits.add(uid);
      }
    }
    let highestCompleteAnchorIdx = -1;
    for (const uid of completedLegacyUnits) {
      const mappedUnits = migrationMap.coreUnitMap?.[uid] || [];
      for (let i = 0; i < ordered.length; i++) {
        if (mappedUnits.includes(ordered[i].unitId) && i > highestCompleteAnchorIdx) {
          highestCompleteAnchorIdx = i;
        }
      }
    }

    // If the learner completed the final core unit (old u25), also include any trailing depth units after it
    const finalUnitDone = completedLegacyUnits.has('u25');
    const fillLimit = finalUnitDone ? ordered.length - 1 : highestCompleteAnchorIdx;
    for (let i = 0; i <= fillLimit; i++) {
      toMark.add(ordered[i].lessonId);
    }
  }

  let addedCount = 0;
  for (const newLessonId of toMark) {
    const newKey = `${prefix}${newLessonId}`;
    if (!completed[newKey]) {
      completed[newKey] = true;
      addedCount++;
    }
  }

  if (addedCount > 0 || !progress.migratedFromV3) {
    progress.migratedFromV3 = true;
    progress.syllabusMigrationVersion = Math.max(Number(progress.syllabusMigrationVersion) || 0, 4);
  }
  return { changed: addedCount > 0, addedCount };
}

/**
 * Computes a course's dynamic stage count & completed count (ignoring legacy v3 keys once v4 exists).
 */
export function getCourseStageStats(course, completedLessons = {}) {
  const ordered = flattenCourseLessons(course);
  const total = ordered.length;
  const prefix = `${course?.id || ''}:`;
  let done = 0;
  for (const entry of ordered) {
    if (completedLessons[`${prefix}${entry.lessonId}`]) done++;
  }
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}
