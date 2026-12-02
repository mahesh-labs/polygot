/**
 * Polygot API — Shared Cloudflare Worker Backend
 * Powers Base Polygot, Polygot Premium, and Web Course Studio:
 *  - GET  /api/health  -> Health & capability check
 *  - POST /api/report  -> Auto-create GitHub Bug/Feature Issue (no user GitHub account required)
 *  - Ready for future Polygot Premium endpoints (/api/ai/explain, /api/ai/chat, /api/friends/*)
 */

const MAX_BODY_BYTES = 16 * 1024; // 16 KB cap to prevent unbounded buffering
const RATE_LIMIT_MAX_PER_HOUR = 5;
const RATE_LIMIT_WINDOW_SECONDS = 3600;
const ALLOWED_GITHUB_REPO = 'mahesh-labs/polygot';

function resolveCorsOrigin(origin) {
  if (!origin || origin === 'null') return '*';
  try {
    const u = new URL(origin);
    if (u.hostname === 'mahesh-labs.github.io') return origin;
    if (u.hostname === 'appassets.polygot.local') return origin;
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return origin;
  } catch {
    // Fall through
  }
  return '*';
}

function buildCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': resolveCorsOrigin(origin),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function jsonResponse(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(request)
    }
  });
}

async function readBoundedJson(request, maxBytes = MAX_BODY_BYTES) {
  const declaredLen = Number(request.headers.get('Content-Length') || 0);
  if (declaredLen > maxBytes) {
    return { error: 'Payload too large.', status: 413 };
  }
  const reader = request.body?.getReader();
  if (!reader) {
    return { error: 'Empty request body.', status: 400 };
  }
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { error: 'Payload exceeds maximum size.', status: 413 };
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const text = new TextDecoder('utf-8').decode(merged);
    return { data: JSON.parse(text) };
  } catch {
    return { error: 'Invalid JSON body.', status: 400 };
  }
}

function sanitizeLine(val, maxLen = 140) {
  return String(val || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultiline(val, maxLen = 4000) {
  return String(val || '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLen);
}

async function checkRateLimit(env, ip) {
  if (!env.POLYGOT_RATE_LIMIT) return { allowed: true, remaining: RATE_LIMIT_MAX_PER_HOUR };
  const key = `rl:report:${ip || 'unknown'}`;
  try {
    const raw = await env.POLYGOT_RATE_LIMIT.get(key);
    const count = Math.max(0, parseInt(raw || '0', 10) || 0);
    if (count >= RATE_LIMIT_MAX_PER_HOUR) {
      return { allowed: false, remaining: 0 };
    }
    await env.POLYGOT_RATE_LIMIT.put(key, String(count + 1), {
      expirationTtl: RATE_LIMIT_WINDOW_SECONDS
    });
    return { allowed: true, remaining: RATE_LIMIT_MAX_PER_HOUR - (count + 1) };
  } catch (err) {
    console.log(JSON.stringify({ event: 'rate_limit_kv_error', message: String(err?.message || err) }));
    return { allowed: true, remaining: RATE_LIMIT_MAX_PER_HOUR };
  }
}

async function handleReport(request, env) {
  const parsed = await readBoundedJson(request);
  if (parsed.error) {
    return jsonResponse(request, { ok: false, error: parsed.error }, parsed.status);
  }

  const body = parsed.data && typeof parsed.data === 'object' ? parsed.data : {};

  // Honeypot field: silently pretend success to bots
  if (String(body.website || '').trim()) {
    return jsonResponse(request, { ok: true, issueNumber: 0, ignored: true }, 200);
  }

  const kind = body.kind === 'suggestion' ? 'suggestion' : 'bug';
  const title = sanitizeLine(body.title, 140);
  const description = sanitizeMultiline(body.description, 4000);
  const reporterName = sanitizeLine(body.reporterName, 80);
  const reporterEmail = sanitizeLine(body.reporterEmail, 120);

  if (title.length < 3) {
    return jsonResponse(request, { ok: false, error: 'Please enter a short title (at least 3 characters).' }, 400);
  }
  if (description.length < 5) {
    return jsonResponse(request, { ok: false, error: 'Please include a bit more detail (at least 5 characters).' }, 400);
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
  const rl = await checkRateLimit(env, clientIp);
  if (!rl.allowed) {
    return jsonResponse(
      request,
      { ok: false, code: 'RATE_LIMITED', error: 'Too many reports sent from this device recently. Please try again in an hour.' },
      429
    );
  }

  const token = String(env.GITHUB_ISSUES_TOKEN || '').trim();
  if (!token) {
    console.log(JSON.stringify({ event: 'report_missing_token' }));
    return jsonResponse(
      request,
      { ok: false, code: 'NOT_CONFIGURED', error: 'Auto-report relay token is not configured yet.' },
      503
    );
  }

  const repo = String(env.GITHUB_REPO || ALLOWED_GITHUB_REPO).trim();
  const diagObj = body.diagnostics && typeof body.diagnostics === 'object' ? body.diagnostics : {};
  const diagLines = Object.entries(diagObj)
    .slice(0, 15)
    .map(([k, v]) => `- **${sanitizeLine(k, 40)}:** ${sanitizeLine(v, 180)}`)
    .join('\n');

  const reporterLines = [
    reporterName ? `- **Name:** ${reporterName}` : '',
    reporterEmail ? `- **Contact:** ${reporterEmail}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  const issueTitle = `${kind === 'bug' ? '[Bug]' : '[Suggestion]'} ${title}`;
  const issueBody = [
    `### ${kind === 'bug' ? 'Bug Description' : 'Feature Suggestion'}`,
    description,
    reporterLines ? `\n### Reporter\n${reporterLines}` : '',
    diagLines ? `\n### Auto-Attached Diagnostics\n${diagLines}` : '',
    '\n---\n*Submitted automatically via Polygot In-App Reporter (Cloudflare Worker)*'
  ]
    .filter(Boolean)
    .join('\n');

  const labels = [kind === 'bug' ? 'bug' : 'enhancement', 'in-app-report'];
  const edition = String(diagObj.AppEdition || '').toLowerCase();
  if (edition === 'premium') labels.push('premium');

  const ghRes = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Polygot-API-Worker/1.0',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: issueTitle,
      body: issueBody,
      labels
    })
  });

  if (!ghRes.ok) {
    const errText = (await ghRes.text()).slice(0, 300);
    console.log(JSON.stringify({ event: 'github_issue_error', status: ghRes.status, detail: errText }));
    return jsonResponse(
      request,
      { ok: false, code: 'UPSTREAM_ERROR', error: 'Could not create GitHub issue right now.' },
      502
    );
  }

  const created = await ghRes.json();
  console.log(JSON.stringify({ event: 'github_issue_created', number: created.number, kind, edition: edition || 'base' }));

  return jsonResponse(
    request,
    {
      ok: true,
      issueNumber: created.number,
      issueUrl: created.html_url
    },
    201
  );
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'GET' && (path === '/' || path === '/api/health')) {
      return jsonResponse(request, {
        ok: true,
        service: 'polygot-api',
        version: '1.0.0',
        reportReady: Boolean(String(env.GITHUB_ISSUES_TOKEN || '').trim()),
        endpoints: ['/api/health', '/api/report']
      });
    }

    if (request.method === 'POST' && path === '/api/report') {
      return handleReport(request, env);
    }

    return jsonResponse(request, { ok: false, error: 'Not found.' }, 404);
  }
};
