/**
 * Role-Based Course Governance & Review Queue for Polygot.
 * Roles:
 *  - admin: Full edit access to all courses, sees tester reports, performs final Approve & Publish, manages roles.json.
 *  - professor: Course designer. Can create courses and edit/submit ONLY courses they own (unless admin).
 *  - tester: Can preview & test unapproved courses in the Review Queue before admin approval, rate them (1-5★), and submit pass/changes status.
 *  - user: Learner. Accesses all approved courses and can request Professor or Tester roles.
 */

const ROLES_CACHE_KEY = 'polygot_roles_cache_v1';
const QUEUE_CACHE_KEY = 'polygot_review_queue_cache_v1';
const HANDLE_STORAGE_KEY = 'polygot_creator_handle_v1';

let rolesRegistry = {
  version: 1,
  roles: {
    admins: ['mahesh-labs', 'maheshmv666@gmail.com', 'mahesh.makes.it@gmail.com', 'maheshlabs.dev@gmail.com'],
    contributors: ['mahesh-labs', 'maheshmv666@gmail.com', 'mahesh.makes.it@gmail.com', 'maheshlabs.dev@gmail.com'],
    professors: [],
    testers: []
  }
};
let reviewQueue = [];
let localTestReports = {};

try {
  const cachedRoles = JSON.parse(localStorage.getItem(ROLES_CACHE_KEY) || 'null');
  if (cachedRoles?.roles) rolesRegistry = cachedRoles;
  const cachedQueue = JSON.parse(localStorage.getItem(QUEUE_CACHE_KEY) || 'null');
  if (Array.isArray(cachedQueue)) reviewQueue = cachedQueue;
  const cachedReports = JSON.parse(localStorage.getItem('polygot_local_test_reports_v1') || 'null');
  if (cachedReports && typeof cachedReports === 'object') localTestReports = cachedReports;
} catch {}

function normId(val) {
  return String(val || '').trim().toLowerCase().replace(/^@+/, '');
}

export function getSavedCreatorHandle() {
  try {
    return localStorage.getItem(HANDLE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedCreatorHandle(handle) {
  const clean = String(handle || '').trim();
  try {
    if (clean) localStorage.setItem(HANDLE_STORAGE_KEY, clean);
    else localStorage.removeItem(HANDLE_STORAGE_KEY);
  } catch {}
  return clean;
}

export async function loadRolesAndQueue(githubRepo = 'mahesh-labs/polygot', branch = 'main') {
  // 1. Load bundled local files first (works offline)
  await Promise.all([
    fetch('./courses/roles.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.roles) rolesRegistry = d;
      })
      .catch(() => {}),
    fetch('./courses/review-queue.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.queue)) reviewQueue = d.queue;
      })
      .catch(() => {})
  ]);

  // 2. Refresh live from GitHub raw in background (so role changes & newly submitted courses appear immediately!)
  if (githubRepo) {
    const baseRaw = `https://raw.githubusercontent.com/${githubRepo}/${branch}`;
    await Promise.all([
      fetch(`${baseRaw}/courses/roles.json`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.roles) {
            rolesRegistry = d;
            try { localStorage.setItem(ROLES_CACHE_KEY, JSON.stringify(d)); } catch {}
          }
        })
        .catch(() => {}),
      fetch(`${baseRaw}/courses/review-queue.json`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.queue)) {
            reviewQueue = d.queue;
            try { localStorage.setItem(QUEUE_CACHE_KEY, JSON.stringify(d.queue)); } catch {}
          }
        })
        .catch(() => {})
    ]);
  }
  return { rolesRegistry, reviewQueue };
}

export function getUserIdentities(googleUser = null, creatorHandle = '') {
  const ids = new Set();
  const email = normId(googleUser?.email);
  const handle = normId(creatorHandle || getSavedCreatorHandle());
  if (email) ids.add(email);
  if (handle) ids.add(handle);
  return { ids: [...ids], email, handle };
}

const BUILTIN_OWNER_ADMINS = ['mahesh-labs', 'maheshmv666@gmail.com', 'mahesh.makes.it@gmail.com', 'maheshlabs.dev@gmail.com'];

export function resolveUserRoles(googleUser = null, creatorHandle = '') {
  const { ids, email, handle } = getUserIdentities(googleUser, creatorHandle);
  const r = rolesRegistry?.roles || {};
  const admins = new Set([...BUILTIN_OWNER_ADMINS, ...(r.admins || []).map(normId)]);
  const contributors = new Set([...(r.contributors || []).map(normId), ...(r.professors || []).map(normId)]);
  const professors = new Set((r.professors || []).map(normId));
  const testers = new Set((r.testers || []).map(normId));

  const isAdmin = ids.some((id) => admins.has(id));
  const isContributor = isAdmin || ids.some((id) => contributors.has(id));
  const isProfessor = isAdmin || ids.some((id) => professors.has(id));
  const isTester = isAdmin || ids.some((id) => testers.has(id));

  const badges = [];
  if (isAdmin) badges.push('admin');
  if (isContributor && !isAdmin) badges.push('contributor');
  if (isTester && !isAdmin) badges.push('tester');
  if (!badges.length) badges.push('user');

  const primaryRole = isAdmin ? 'admin' : isContributor ? 'contributor' : isTester ? 'tester' : 'user';
  const roleLabelMap = {
    admin: 'Admin',
    contributor: 'Contributor',
    professor: 'Contributor',
    tester: 'Tester',
    user: 'Learner'
  };

  return {
    primaryRole,
    primaryLabel: roleLabelMap[primaryRole],
    badges,
    isAdmin,
    isContributor,
    isProfessor,
    isTester,
    email,
    handle,
    identityLabel: email || (handle ? `@${handle}` : 'Guest')
  };
}

export function isOfficialCourse(courseObj) {
  if (!courseObj || typeof courseObj !== 'object') return false;
  if (courseObj.isOfficial === true || courseObj.isOfficialBuiltin === true || courseObj.official === true) return true;
  if (/^official-/i.test(String(courseObj.id || '').trim())) return true;
  if (/polygot official|mahesh labs \(official\)/i.test(String(courseObj.author || '').trim())) return true;
  return false;
}

/**
 * Role & ownership check:
 *  - Admin: full edit access to ALL courses (official + added/community + new drafts).
 *  - Official built-in courses: Admin ONLY (Contributors & Learners can Fork as a new course).
 *  - Added / Community courses: editable by Admins AND verified Contributors (or the course owner / per-course contributors).
 *  - Brand-new unassigned drafts: allowed so signed-in creators can build and submit new courses.
 */
export function canEditCourseDraft(courseObj, googleUser = null, creatorHandle = '') {
  const roleInfo = resolveUserRoles(googleUser, creatorHandle);
  if (roleInfo.isAdmin) {
    return { allowed: true, reason: 'Admin has full edit access to all official and added courses.', roleInfo };
  }

  if (isOfficialCourse(courseObj)) {
    return {
      allowed: false,
      reason: 'Locked: Official Polygot courses can only be edited by Admins. Click "Fork as New Course" to create your own editable added course.',
      roleInfo
    };
  }

  const ownerTokens = [
    normId(courseObj?.ownerId),
    normId(courseObj?.authorEmail),
    normId(courseObj?.author),
    ...(Array.isArray(courseObj?.contributors) ? courseObj.contributors.map(normId) : [])
  ].filter(Boolean);

  // Added / Community courses are editable by Contributors
  if (roleInfo.isContributor) {
    return {
      allowed: true,
      reason: 'Verified Contributor — you can edit added & community courses.',
      roleInfo
    };
  }

  // Brand-new unassigned draft: allowed for signed-in designers building a new course
  if (!ownerTokens.length) {
    return {
      allowed: true,
      reason: 'Drafting a new course — submit for review to become a Contributor.',
      roleInfo
    };
  }

  const { ids } = getUserIdentities(googleUser, creatorHandle);
  const isOwner = ids.some((id) => ownerTokens.includes(id));
  if (isOwner) {
    return { allowed: true, reason: 'Verified course owner.', roleInfo };
  }
  return {
    allowed: false,
    reason: `Locked: this added course belongs to "${courseObj.ownerId || courseObj.authorEmail || courseObj.author}". Only Admins and Contributors can edit it (or Fork as New Course).`,
    roleInfo
  };
}

export function getReviewQueue() {
  return reviewQueue.map((entry) => {
    const localRep = localTestReports[entry.id];
    const combinedReports = [...(entry.testerReports || [])];
    if (localRep && !combinedReports.some((r) => r.id === localRep.id)) {
      combinedReports.unshift(localRep);
    }
    return {
      ...entry,
      testerReports: combinedReports,
      effectiveStatus: localRep?.status || entry.status || 'submitted'
    };
  });
}

export function saveLocalTestReport(courseId, report) {
  if (!courseId) return;
  localTestReports[courseId] = {
    id: `local-${Date.now().toString(36)}`,
    ...report,
    at: new Date().toISOString()
  };
  try {
    localStorage.setItem('polygot_local_test_reports_v1', JSON.stringify(localTestReports));
  } catch {}
}

export function buildTesterReportIssueUrl(githubRepo, entry, { status, rating, notes, tester }) {
  const statusLabel = status === 'tested_pass' ? 'PASS — Ready for Admin Approval' : 'CHANGES REQUESTED';
  const title = encodeURIComponent(`[Test Report] ${entry.title || entry.id} — ${statusLabel} (${rating}★)`);
  const body = encodeURIComponent(
    `### Polygot Course Test Report\n` +
      `- **Course ID:** \`${entry.id}\`\n` +
      `- **Course Title:** ${entry.title || entry.id}\n` +
      `- **Tester:** ${tester || 'Tester'}\n` +
      `- **Status:** \`${status}\` (${statusLabel})\n` +
      `- **Rating:** ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)} (${rating}/5)\n\n` +
      `### Testing Notes\n${notes || 'All lessons, scripts, and activities tested cleanly.'}\n`
  );
  return `https://github.com/${githubRepo}/issues/new?labels=course-test-report&title=${title}&body=${body}`;
}

export function buildAdminApprovalIssueUrl(githubRepo, entry, { admin }) {
  const title = encodeURIComponent(`[Admin Approve & Publish] ${entry.title || entry.id}`);
  const body = encodeURIComponent(
    `### Final Admin Approval\n` +
      `- **Course ID:** \`${entry.id}\`\n` +
      `- **Course Title:** ${entry.title || entry.id}\n` +
      `- **Author / Professor:** ${entry.author || entry.ownerId || 'Community'}\n` +
      `- **Approved By:** ${admin || 'Admin'}\n` +
      `- **Action:** Promote from \`courses/review-queue.json\` to live \`courses/registry.json\`.\n`
  );
  return `https://github.com/${githubRepo}/issues/new?labels=course-approved&title=${title}&body=${body}`;
}

export function buildRoleRequestIssueUrl(githubRepo, { desiredRole, email, handle, notes }) {
  const title = encodeURIComponent(`[Role Request] ${desiredRole} — ${handle || email || 'Contributor'}`);
  const body = encodeURIComponent(
    `### Polygot Role Request\n` +
      `- **Requested Role:** \`${desiredRole}\` (professor / tester)\n` +
      `- **GitHub Handle:** ${handle || '(not provided)'}\n` +
      `- **Google Email:** ${email || '(not provided)'}\n\n` +
      `### Notes / Languages\n${notes || 'I would like to design or test Polygot courses.'}\n`
  );
  return `https://github.com/${githubRepo}/issues/new?labels=role-request&title=${title}&body=${body}`;
}

export function buildBugOrSuggestionIssueUrl(githubRepo, { kind, title, description, diagnostics }) {
  const isBug = kind === 'bug';
  const label = isBug ? 'bug' : 'enhancement';
  const prefix = isBug ? '[Bug]' : '[Suggestion]';
  const issueTitle = encodeURIComponent(`${prefix} ${String(title || '').trim() || (isBug ? 'App issue report' : 'Feature idea')}`);
  const diagLines = Object.entries(diagnostics || {})
    .map(([k, v]) => `- **${k}:** \`${v}\``)
    .join('\n');
  const body = encodeURIComponent(
    `### ${isBug ? 'Bug Report' : 'Feature Suggestion'}\n` +
      `${String(description || '').trim() || '_Please describe what happened or what you would like to see._'}\n\n` +
      `### App Context (Auto-Collected)\n${diagLines}\n`
  );
  return `https://github.com/${githubRepo}/issues/new?labels=${label}&title=${issueTitle}&body=${body}`;
}
