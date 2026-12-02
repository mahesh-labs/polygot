/**
 * Polygot API — Shared Cloudflare Worker Backend
 * Powers Base Polygot, Polygot Premium, and Web Course Studio:
 *  - GET  /api/health      -> Health & capability status
 *  - POST /api/report      -> Auto-create GitHub Bug/Feature Issue (no user GitHub account required)
 *  - POST /api/ai/explain  -> Polygot Premium AI "Explain This" Tutor (Gemini Flash-Lite + KV cache)
 */

const MAX_BODY_BYTES = 24 * 1024;
const REPORT_LIMIT_PER_HOUR = 5;
const REPORT_WINDOW_SECONDS = 3600;
const AI_EXPLAIN_LIMIT_PER_DAY = 60;
const AI_TUTOR_LIMIT_PER_DAY = 80;
const AI_WINDOW_SECONDS = 86400;
const AI_CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const ALLOWED_GITHUB_REPO = 'mahesh-labs/polygot';

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash-lite'
];

const WORKERS_AI_MODELS = [
  { id: '@cf/google/gemma-4-26b-a4b-it', label: 'gemma-4-cf', maxTokens: 1800 },
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: 'llama-3.3-cf', maxTokens: 900 }
];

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

async function checkRateLimit(env, bucket, ip, maxCount, ttlSeconds) {
  if (!env.POLYGOT_RATE_LIMIT) return { allowed: true, remaining: maxCount };
  const key = `rl:${bucket}:${ip || 'unknown'}`;
  try {
    const raw = await env.POLYGOT_RATE_LIMIT.get(key);
    const count = Math.max(0, parseInt(raw || '0', 10) || 0);
    if (count >= maxCount) {
      return { allowed: false, remaining: 0 };
    }
    await env.POLYGOT_RATE_LIMIT.put(key, String(count + 1), {
      expirationTtl: ttlSeconds
    });
    return { allowed: true, remaining: maxCount - (count + 1) };
  } catch (err) {
    console.log(JSON.stringify({ event: 'rate_limit_kv_error', bucket, message: String(err?.message || err) }));
    return { allowed: true, remaining: maxCount };
  }
}

async function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

async function handleReport(request, env) {
  const parsed = await readBoundedJson(request);
  if (parsed.error) {
    return jsonResponse(request, { ok: false, error: parsed.error }, parsed.status);
  }
  const body = parsed.data && typeof parsed.data === 'object' ? parsed.data : {};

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
  const rl = await checkRateLimit(env, 'report', clientIp, REPORT_LIMIT_PER_HOUR, REPORT_WINDOW_SECONDS);
  if (!rl.allowed) {
    return jsonResponse(
      request,
      { ok: false, code: 'RATE_LIMITED', error: 'Too many reports sent recently. Please try again in an hour.' },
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
    body: JSON.stringify({ title: issueTitle, body: issueBody, labels })
  });

  if (!ghRes.ok) {
    const errText = (await ghRes.text()).slice(0, 300);
    console.log(JSON.stringify({ event: 'github_issue_error', status: ghRes.status, detail: errText }));
    return jsonResponse(request, { ok: false, code: 'UPSTREAM_ERROR', error: 'Could not create GitHub issue right now.' }, 502);
  }

  const created = await ghRes.json();
  console.log(JSON.stringify({ event: 'github_issue_created', number: created.number, kind, edition: edition || 'base' }));

  return jsonResponse(request, { ok: true, issueNumber: created.number, issueUrl: created.html_url }, 201);
}

async function callGeminiJson(apiKey, preferredModel, systemInstruction, userPrompt) {
  const models = [preferredModel, ...GEMINI_FALLBACK_MODELS].filter((m, idx, arr) => m && arr.indexOf(m) === idx);
  let lastError = 'Gemini request failed.';

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 700,
          responseMimeType: 'application/json'
        }
      })
    });

    if (res.status === 404 || res.status === 410) {
      lastError = `Model ${model} unavailable (${res.status})`;
      continue;
    }

    if (!res.ok) {
      const errText = (await res.text()).slice(0, 260);
      console.log(JSON.stringify({ event: 'gemini_http_error', model, status: res.status, detail: errText }));
      return { error: `AI service error (${res.status}).`, status: res.status === 429 ? 429 : 502 };
    }

    const payload = await res.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!rawText.trim()) {
      return { error: 'AI returned an empty explanation.', status: 502 };
    }

    try {
      const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      return { data: parsed, model };
    } catch {
      return {
        data: {
          summary: rawText.trim().slice(0, 800),
          breakdown: [],
          grammarTip: '',
          pronunciationTip: '',
          memoryTrick: '',
          examples: []
        },
        model
      };
    }
  }

  return { error: lastError, status: 502 };
}

async function callWorkersAiJson(aiBinding, systemInstruction, userPrompt) {
  if (!aiBinding) return { error: 'Workers AI binding unavailable.', status: 503 };
  let lastError = 'Workers AI request failed.';

  for (const cfg of WORKERS_AI_MODELS) {
    try {
      const out = await aiBinding.run(cfg.id, {
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: cfg.maxTokens,
        temperature: 0.3
      });

      if (out && typeof out.response === 'object' && out.response !== null && (out.response.summary || out.response.reply)) {
        return { data: out.response, model: cfg.label };
      }

      const candidate =
        typeof out === 'string'
          ? out
          : typeof out?.choices?.[0]?.message?.content === 'string' && out.choices[0].message.content.trim()
            ? out.choices[0].message.content
            : typeof out?.response === 'string'
              ? out.response
              : '';

      if (!candidate.trim()) {
        lastError = `Workers AI (${cfg.label}) returned an empty response.`;
        continue;
      }

      const startIdx = candidate.indexOf('{');
      const endIdx = candidate.lastIndexOf('}');
      const jsonSlice = startIdx !== -1 && endIdx > startIdx ? candidate.slice(startIdx, endIdx + 1) : candidate;
      try {
        const parsed = JSON.parse(jsonSlice);
        if (parsed && typeof parsed === 'object') {
          return { data: parsed, model: cfg.label };
        }
      } catch {
        return {
          data: {
            summary: candidate.trim().slice(0, 800),
            breakdown: [],
            grammarTip: '',
            pronunciationTip: '',
            memoryTrick: '',
            examples: []
          },
          model: cfg.label
        };
      }
    } catch (err) {
      lastError = String(err?.message || err);
      console.log(JSON.stringify({ event: 'workers_ai_error', model: cfg.id, message: lastError }));
    }
  }

  return { error: lastError, status: 502 };
}

async function handleAiExplain(request, env, ctx) {
  const parsed = await readBoundedJson(request);
  if (parsed.error) {
    return jsonResponse(request, { ok: false, error: parsed.error }, parsed.status);
  }
  const body = parsed.data && typeof parsed.data === 'object' ? parsed.data : {};

  const courseId = sanitizeLine(body.courseId || 'general', 60);
  const sourceLang = sanitizeLine(body.sourceLang || 'English', 50);
  const targetLang = sanitizeLine(body.targetLang || 'the target language', 50);
  const screenType = sanitizeLine(body.screenType || 'lesson', 30);
  const prompt = sanitizeLine(body.prompt, 240);
  const term = sanitizeLine(body.term, 200);
  const transliteration = sanitizeLine(body.transliteration, 200);
  const translation = sanitizeLine(body.translation, 240);
  const userAnswer = sanitizeLine(body.userAnswer, 200);
  const correctAnswer = sanitizeLine(body.correctAnswer, 200);
  const unitTitle = sanitizeLine(body.unitTitle, 120);
  const notes = sanitizeMultiline(body.notes, 600);
  const followUp = sanitizeLine(body.followUpQuestion, 300);

  if (!term && !prompt && !notes && !followUp) {
    return jsonResponse(request, { ok: false, error: 'Nothing to explain on this screen.' }, 400);
  }

  // Deterministic KV cache for standard item explanations (95%+ free instant reads!)
  const isCacheable = !followUp && !userAnswer;
  let cacheKey = '';
  if (isCacheable && env.POLYGOT_AI_CACHE) {
    const hash = await sha256Hex(`${courseId}|${screenType}|${term}|${prompt}|${translation}|${notes.slice(0, 120)}`);
    cacheKey = `explain:v1:${hash}`;
    try {
      const cached = await env.POLYGOT_AI_CACHE.get(cacheKey, 'json');
      if (cached && cached.summary) {
        return jsonResponse(request, { ok: true, cached: true, model: cached.model || 'cache', explanation: cached }, 200);
      }
    } catch {
      // Cache miss / proceed to Gemini
    }
  }

  const apiKey = String(env.GEMINI_API_KEY || '').trim();
  if (!apiKey && !env.AI) {
    return jsonResponse(
      request,
      {
        ok: false,
        code: 'AI_NOT_CONFIGURED',
        error: 'Polygot AI Assistant is not configured yet.'
      },
      503
    );
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
  const rl = await checkRateLimit(env, 'ai-explain', clientIp, AI_EXPLAIN_LIMIT_PER_DAY, AI_WINDOW_SECONDS);
  if (!rl.allowed) {
    return jsonResponse(
      request,
      { ok: false, code: 'RATE_LIMITED', error: 'Daily AI explanation limit reached (60/day). Cached explanations remain unlimited!' },
      429
    );
  }

  const systemInstruction = [
    `You are Polygot AI, a warm, crystal-clear language tutor teaching ${targetLang} to a ${sourceLang} speaker.`,
    `Explain everything concisely in ${sourceLang}, keeping native ${targetLang} script + accurate romanization/transliteration.`,
    `Stay strictly focused on the current learning item and language.`,
    `Return ONLY valid JSON matching this exact shape:`,
    `{"summary":"1-2 clear sentences explaining the meaning or why the answer works","breakdown":[{"part":"word/character","reading":"romanization","meaning":"literal meaning"}],"grammarTip":"1-2 sentence grammar, script, or stroke rule","pronunciationTip":"short practical pronunciation tip","memoryTrick":"short catchy mnemonic","examples":[{"target":"native sentence","reading":"romanization","translation":"translation in ${sourceLang}"}]}`
  ].join('\n');

  const contextLines = [
    `Screen: ${screenType}`,
    unitTitle ? `Unit: ${unitTitle}` : '',
    prompt ? `Exercise prompt: ${prompt}` : '',
    term ? `Target item: ${term}` : '',
    transliteration ? `Reading / Transliteration: ${transliteration}` : '',
    translation ? `Meaning: ${translation}` : '',
    correctAnswer ? `Correct answer: ${correctAnswer}` : '',
    userAnswer ? `Learner answered: ${userAnswer} (explain kindly why it differs from the correct answer if wrong)` : '',
    notes ? `Course notes: ${notes}` : '',
    followUp ? `Learner's specific follow-up question: ${followUp}` : 'Give a helpful, beginner-friendly explanation with breakdown, tips, and 2 short examples.'
  ]
    .filter(Boolean)
    .join('\n');

  const preferredModel = String(env.GEMINI_MODEL || 'gemini-2.5-flash-lite').trim();
  let aiRes = apiKey ? await callGeminiJson(apiKey, preferredModel, systemInstruction, contextLines) : { error: 'no_key' };
  if (aiRes.error && env.AI) {
    aiRes = await callWorkersAiJson(env.AI, systemInstruction, contextLines);
  }
  if (aiRes.error) {
    return jsonResponse(request, { ok: false, error: aiRes.error }, aiRes.status || 502);
  }

  const d = aiRes.data || {};
  const normalized = {
    summary: String(d.summary || '').trim(),
    breakdown: Array.isArray(d.breakdown) ? d.breakdown.slice(0, 6) : [],
    grammarTip: String(d.grammarTip || '').trim(),
    pronunciationTip: String(d.pronunciationTip || '').trim(),
    memoryTrick: String(d.memoryTrick || '').trim(),
    examples: Array.isArray(d.examples) ? d.examples.slice(0, 2) : [],
    model: aiRes.model
  };

  if (isCacheable && cacheKey && env.POLYGOT_AI_CACHE && normalized.summary) {
    ctx.waitUntil(
      env.POLYGOT_AI_CACHE.put(cacheKey, JSON.stringify(normalized), {
        expirationTtl: AI_CACHE_TTL_SECONDS
      }).catch(() => {})
    );
  }

  console.log(JSON.stringify({ event: 'ai_explain_served', courseId, screenType, model: aiRes.model, hasFollowUp: Boolean(followUp) }));

  return jsonResponse(
    request,
    {
      ok: true,
      cached: false,
      model: aiRes.model,
      remainingToday: rl.remaining,
      explanation: normalized
    },
    200
  );
}

async function handleAiTutor(request, env) {
  const parsed = await readBoundedJson(request, MAX_BODY_BYTES);
  if (parsed.error) {
    return jsonResponse(request, { ok: false, error: parsed.error }, parsed.status);
  }
  const body = parsed.data && typeof parsed.data === 'object' ? parsed.data : {};

  const courseId = sanitizeLine(body.courseId || 'general', 60);
  const sourceLang = sanitizeLine(body.sourceLang || 'English', 50);
  const targetLang = sanitizeLine(body.targetLang || 'the target language', 50);
  const modeRaw = sanitizeLine(body.mode || 'chat', 20).toLowerCase();
  const mode = ['chat', 'quiz', 'puzzle', 'talk'].includes(modeRaw) ? modeRaw : 'chat';
  const action = sanitizeLine(body.action || '', 30).toLowerCase();
  const unitTitle = sanitizeLine(body.unitTitle, 120);
  const lessonTitle = sanitizeLine(body.lessonTitle, 120);
  const progressSummary = sanitizeLine(body.progressSummary, 80);
  const userMessage = sanitizeMultiline(body.userMessage, 500);

  if (!userMessage && !action) {
    return jsonResponse(request, { ok: false, error: 'Please write a message or pick a practice mode.' }, 400);
  }

  const apiKey = String(env.GEMINI_API_KEY || '').trim();
  if (!apiKey && !env.AI) {
    return jsonResponse(
      request,
      { ok: false, code: 'AI_NOT_CONFIGURED', error: 'Polygot AI Tutor is not configured yet.' },
      503
    );
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
  const rl = await checkRateLimit(env, 'ai-tutor', clientIp, AI_TUTOR_LIMIT_PER_DAY, AI_WINDOW_SECONDS);
  if (!rl.allowed) {
    return jsonResponse(
      request,
      { ok: false, code: 'RATE_LIMITED', error: 'Daily AI Tutor limit reached (80 turns/day). Come back tomorrow to continue practicing!' },
      429
    );
  }

  const lessonItems = (Array.isArray(body.lessonItems) ? body.lessonItems : [])
    .slice(0, 8)
    .map((it) => {
      const term = sanitizeLine(it?.term, 100);
      const reading = sanitizeLine(it?.transliteration || it?.reading, 100);
      const meaning = sanitizeLine(it?.translation || it?.meaning, 120);
      return term ? `${term}${reading ? ` (${reading})` : ''} = ${meaning}` : '';
    })
    .filter(Boolean);

  const reviewItems = (Array.isArray(body.reviewItems) ? body.reviewItems : [])
    .slice(0, 6)
    .map((it) => {
      const term = sanitizeLine(it?.term, 100);
      const reading = sanitizeLine(it?.transliteration || it?.reading, 100);
      const meaning = sanitizeLine(it?.translation || it?.meaning, 120);
      return term ? `${term}${reading ? ` (${reading})` : ''} = ${meaning}` : '';
    })
    .filter(Boolean);

  const history = (Array.isArray(body.history) ? body.history : [])
    .slice(-8)
    .map((h) => {
      const role = h?.role === 'assistant' ? 'Tutor' : 'Learner';
      const text = sanitizeLine(h?.text, 220);
      return text ? `${role}: ${text}` : '';
    })
    .filter(Boolean);

  const modeRules = {
    chat: 'Have a friendly, encouraging interactive practice chat using the current course vocabulary. Gently correct mistakes and ask a natural next question.',
    quiz: 'Act as a course quiz coach. Ask ONE clear question directly from the current lesson items (translation, meaning, or phrase usage). If the learner just answered a previous quiz question, grade it warmly (status: "correct", "almost", or "incorrect", awarding 10 XP for correct or 5 XP for almost) AND immediately ask the next course question.',
    puzzle: 'Give ONE fun mini-puzzle (multiple-choice, word scramble, or fill-in-the-blank) built strictly from the current lesson items. Include 3-4 short clickable options in puzzle.options and a short puzzle.hint. If the learner just solved a puzzle, grade it warmly and give a fresh mini-puzzle!',
    talk: 'Act as a friendly speaking partner. Speak a short, natural sentence in the target language using the course vocabulary, provide its romanization and translation, and invite the learner to say or type a short reply.'
  };

  const systemInstruction = [
    `You are Polygot AI Tutor, a warm, motivating personal language coach strictly scoped to the learner's ${sourceLang} -> ${targetLang} course.`,
    `Stay 100% focused on teaching ${targetLang}. Politely steer off-topic chats back to practicing ${targetLang}.`,
    `Always write explanations in ${sourceLang}, and ALWAYS include native ${targetLang} script + accurate romanization whenever showing ${targetLang} words.`,
    `Active practice mode: ${mode.toUpperCase()} — ${modeRules[mode]}`,
    `Return ONLY valid JSON matching this exact shape (no markdown fences):`,
    `{"reply":"1-3 concise, warm sentences in ${sourceLang}","targetPhrase":"optional native ${targetLang} phrase to practice/listen to (empty string if none)","reading":"romanization of targetPhrase","translation":"meaning in ${sourceLang}","feedback":{"status":"correct|almost|incorrect|none","note":"short praise or gentle correction when evaluating the learner's message, else empty"},"puzzle":null,"quickReplies":["short reply 1","short reply 2","short reply 3"],"xpAward":0}`,
    `When mode is "quiz" or "puzzle", populate "puzzle" as {"kind":"choice|translate|fill|scramble","prompt":"clear question","options":["opt1","opt2","opt3"],"hint":"short hint"} (use options for clickable choices!).`,
    `Set xpAward to 10 when feedback.status is "correct", 5 when "almost", and 0 otherwise.`
  ].join('\n');

  const promptParts = [
    `Course: ${sourceLang} -> ${targetLang} (${courseId})`,
    unitTitle ? `Current Unit: ${unitTitle}` : '',
    lessonTitle ? `Current Lesson: ${lessonTitle}` : '',
    progressSummary ? `Learner Progress: ${progressSummary}` : '',
    lessonItems.length ? `Current Lesson Vocabulary:\n- ${lessonItems.join('\n- ')}` : '',
    reviewItems.length ? `Previously Learned Items:\n- ${reviewItems.join('\n- ')}` : '',
    history.length ? `Recent Conversation:\n${history.join('\n')}` : '',
    action
      ? `Learner tapped quick action: "${action}" in ${mode} mode. Start or continue an engaging ${mode} turn using the current lesson items.`
      : `Learner says: ${userMessage}`
  ]
    .filter(Boolean)
    .join('\n\n');

  const preferredModel = String(env.GEMINI_MODEL || 'gemini-2.5-flash-lite').trim();
  let aiRes = apiKey ? await callGeminiJson(apiKey, preferredModel, systemInstruction, promptParts) : { error: 'no_key' };
  if (aiRes.error && env.AI) {
    aiRes = await callWorkersAiJson(env.AI, systemInstruction, promptParts);
  }
  if (aiRes.error) {
    return jsonResponse(request, { ok: false, error: aiRes.error }, aiRes.status || 502);
  }

  const d = aiRes.data || {};
  const fbRaw = d.feedback && typeof d.feedback === 'object' ? d.feedback : {};
  const fbStatus = ['correct', 'almost', 'incorrect'].includes(String(fbRaw.status || '').toLowerCase())
    ? String(fbRaw.status).toLowerCase()
    : 'none';
  const rawXp = Number(d.xpAward);
  let xpAward = 0;
  if (fbStatus === 'correct') xpAward = Math.min(15, Math.max(5, Number.isFinite(rawXp) && rawXp > 0 ? Math.round(rawXp) : 10));
  else if (fbStatus === 'almost') xpAward = Math.min(10, Math.max(2, Number.isFinite(rawXp) && rawXp > 0 ? Math.round(rawXp) : 5));

  let puzzle = null;
  if (d.puzzle && typeof d.puzzle === 'object' && d.puzzle.prompt) {
    puzzle = {
      kind: sanitizeLine(d.puzzle.kind || 'choice', 20),
      prompt: sanitizeLine(d.puzzle.prompt, 240),
      options: Array.isArray(d.puzzle.options)
        ? d.puzzle.options.map((o) => sanitizeLine(o, 100)).filter(Boolean).slice(0, 4)
        : [],
      hint: sanitizeLine(d.puzzle.hint || '', 160)
    };
  }

  const tutorReply = {
    reply: String(d.reply || d.summary || '').trim().slice(0, 900) || `Let's practice ${targetLang} together!`,
    targetPhrase: sanitizeLine(d.targetPhrase || '', 220),
    reading: sanitizeLine(d.reading || '', 220),
    translation: sanitizeLine(d.translation || '', 240),
    feedback: {
      status: fbStatus,
      note: sanitizeLine(fbRaw.note || '', 240)
    },
    puzzle,
    quickReplies: Array.isArray(d.quickReplies)
      ? d.quickReplies.map((q) => sanitizeLine(q, 80)).filter(Boolean).slice(0, 3)
      : [],
    xpAward,
    model: aiRes.model
  };

  console.log(JSON.stringify({ event: 'ai_tutor_served', courseId, mode, model: aiRes.model, fbStatus, xpAward }));

  return jsonResponse(
    request,
    {
      ok: true,
      model: aiRes.model,
      remainingToday: rl.remaining,
      turn: tutorReply
    },
    200
  );
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'GET' && (path === '/' || path === '/api/health')) {
      return jsonResponse(request, {
        ok: true,
        service: 'polygot-api',
        version: '1.3.0',
        reportReady: Boolean(String(env.GITHUB_ISSUES_TOKEN || '').trim()),
        aiReady: Boolean(String(env.GEMINI_API_KEY || '').trim() || env.AI),
        endpoints: ['/api/health', '/api/report', '/api/ai/explain', '/api/ai/tutor']
      });
    }

    if (request.method === 'POST' && path === '/api/report') {
      return handleReport(request, env);
    }

    if (request.method === 'POST' && path === '/api/ai/explain') {
      return handleAiExplain(request, env, ctx);
    }

    if (request.method === 'POST' && path === '/api/ai/tutor') {
      return handleAiTutor(request, env);
    }

    return jsonResponse(request, { ok: false, error: 'Not found.' }, 404);
  }
};
