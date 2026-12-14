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
  roles: { admins: ['mahesh-labs', 'maheshmv666@gmail.com', 'mahesh.makes.it@gmail.com', 'maheshlabs.dev@gmail.com'], professors: [], testers: [] }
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
  const professors = new Set((r.professors || []).map(normId));
  const testers = new Set((r.testers || []).map(normId));

  const isAdmin = ids.some((id) => admins.has(id));
  const isProfessor = isAdmin || ids.some((id) => professors.has(id));
  const isTester = isAdmin || ids.some((id) => testers.has(id));

  const badges = [];
  if (isAdmin) badges.push('admin');
  if (isProfessor && !isAdmin) badges.push('professor');
  if (isTester && !isAdmin) badges.push('tester');
  if (!badges.length) badges.push('user');

  const primaryRole = isAdmin ? 'admin' : isProfessor ? 'professor' : isTester ? 'tester' : 'user';
  const roleLabelMap = {
    admin: 'Admin',
    professor: 'Professor',
    tester: 'Tester',
    user: 'Learner'
  };

  return {
    primaryRole,
    primaryLabel: roleLabelMap[primaryRole],
    badges,
    isAdmin,
    isProfessor,
    isTester,
    email,
    handle,
    identityLabel: email || (handle ? `@${handle}` : 'Guest')
  };
}

/**
 * Ownership check:
 * Only the owning Professor (matched by ownerId/authorEmail/author) OR an Admin
 * may edit and submit an existing course for verification.
 */
export function canEditCourseDraft(courseObj, googleUser = null, creatorHandle = '') {
  const roleInfo = resolveUserRoles(googleUser, creatorHandle);
  if (roleInfo.isAdmin) {
    return { allowed: true, reason: 'Admin can edit and approve any course.', roleInfo };
  }
  const ownerTokens = [
    normId(courseObj?.ownerId),
    normId(courseObj?.authorEmail),
    normId(courseObj?.author)
  ].filter(Boolean);

  // Brand-new unassigned draft: allowed for Professors (or signed-in designers claiming ownership)
  if (!ownerTokens.length) {
    return {
      allowed: true,
      reason: roleInfo.isProfessor
        ? 'You are creating a new course as Professor.'
        : 'Draft locally or sign in as a Professor to submit for verification.',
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
    reason: `Locked: this course is owned by "${courseObj.ownerId || courseObj.authorEmail || courseObj.author}". Only the course Professor or an Admin can edit and submit it (you can fork it under a new Course ID).`,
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
