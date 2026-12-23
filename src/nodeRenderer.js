/**
 * Generic Reusable Course Node Renderer for Polygot.
 * 100% pure-JSON declarative definitions (Google Play & F-Droid compliant —
 * zero eval, zero remote arbitrary JS, strict URL & HTML sanitization).
 *
 * Built-in node types:
 *   - 'picture_book'  : Illustrated cards with caption + audio
 *   - 'timeline'      : Ordered historical/cultural events with date badges
 *   - 'guide'         : Formatted travel/grammar/culture tips + checklists
 *   - 'combo_intro'   : Side-by-side multi-language comparison cards
 *   - 'embed_module'  : Reference badge pointing to a reusable base-course unit
 *   - 'writing_pad'   : Handwriting practice card launching Roughbook / stroke board
 *   - 'quiz_card'     : Self-check multiple-choice card with instant feedback
 *   - 'dialogue'      : Multi-speaker conversation bubbles with per-line audio
 *   - 'audio_card'    : Focused listening card with optional hidden transcript
 *
 * Community / custom nodes:
 *   Any pure-JSON node definition registered in `courses/nodes/registry.json`
 *   (or inline via `node.template`) renders automatically using the safe
 *   declarative block engine without any app update!
 */

const LOCAL_REGISTRY_KEY = 'polygot_live_node_registry_v1';

export const DECLARATIVE_BLOCK_TYPES = [
  'heading',
  'text',
  'badge',
  'image',
  'emoji',
  'audio_button',
  'callout',
  'list',
  'checklist',
  'grid',
  'row',
  'divider',
  'button'
];

const BUILTIN_NODE_DEFS = [
  {
    id: 'picture_book',
    name: 'Picture Book',
    icon: '📘',
    category: 'visual',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Grid of illustrated vocabulary or story cards with image or emoji, transliteration, caption, and audio button.',
    schema: { type: 'picture_book', pages: [{ title: 'string', term: 'string?', romaji: 'string?', caption: 'string?', emoji: 'string?', imageUrl: 'https URL?' }] },
    example: {
      type: 'picture_book',
      pages: [
        { emoji: '🐘', title: 'ആന', term: 'ആന', romaji: 'aana', caption: 'Elephant — gentle giant of Kerala.' },
        { emoji: '🍃', title: 'ഇല', term: 'ഇല', romaji: 'ila', caption: 'Leaf — used in traditional feasts.' }
      ]
    }
  },
  {
    id: 'timeline',
    name: 'Timeline',
    icon: '🗓️',
    category: 'culture',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Vertical ordered timeline of cultural, historical, or language evolution milestones with date badges.',
    schema: { type: 'timeline', events: [{ date: 'string', title: 'string', detail: 'string?' }] },
    example: {
      type: 'timeline',
      events: [
        { date: '9th c.', title: 'Old script origins', detail: 'Early inscriptions shaped modern letterforms.' },
        { date: 'Today', title: 'Modern digital script', detail: 'Standardized Unicode across phones and books.' }
      ]
    }
  },
  {
    id: 'guide',
    name: 'Grammar & Culture Guide',
    icon: '📖',
    category: 'reference',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Formatted study guide with summary callout, explanation sections, and interactive learner checklist.',
    schema: { type: 'guide', summary: 'string?', sections: [{ heading: 'string', body: 'string' }], checklist: ['string'] },
    example: {
      type: 'guide',
      summary: 'Pay attention to short vs. long vowel duration — it changes word meaning!',
      sections: [{ heading: 'Polite Greetings', body: 'Use respectful endings with elders or strangers.' }],
      checklist: ['Listen to each vowel pair twice', 'Trace the letter outline in the drawing board']
    }
  },
  {
    id: 'combo_intro',
    name: 'Side-by-Side Comparison',
    icon: '🔀',
    category: 'reference',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Two-column comparison cards contrasting two languages, dialects, registers, or script forms.',
    schema: { type: 'combo_intro', pairs: [{ langA: 'string', textA: 'string', romajiA: 'string?', langB: 'string', textB: 'string', romajiB: 'string?', meaning: 'string?' }] },
    example: {
      type: 'combo_intro',
      pairs: [{ langA: 'Formal', textA: 'Guten Tag', langB: 'Casual', textB: 'Hallo', meaning: 'Hello' }]
    }
  },
  {
    id: 'embed_module',
    name: 'Embedded Unit Link',
    icon: '🔗',
    category: 'navigation',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Reference card linking learners directly to a reusable base-course unit.',
    schema: { type: 'embed_module', label: 'string', courseId: 'string', unitId: 'string?' },
    example: { type: 'embed_module', label: 'Review Greetings Basics', courseId: 'en-ml', unitId: 'unit-1' }
  },
  {
    id: 'writing_pad',
    name: 'Writing Practice Pad',
    icon: '✍️',
    category: 'interactive',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Interactive handwriting callout displaying target glyph + audio and launching the Roughbook / stroke board.',
    schema: { type: 'writing_pad', glyph: 'string', romaji: 'string?', meaning: 'string?', prompt: 'string?', guideMode: 'arrows|full|faint|off?' },
    example: { type: 'writing_pad', glyph: 'അ', romaji: 'a', meaning: "Short vowel 'a'", prompt: 'Trace the curl smoothly in one steady stroke.', guideMode: 'arrows' }
  },
  {
    id: 'quiz_card',
    name: 'Quick Quiz Card',
    icon: '❓',
    category: 'interactive',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Self-check multiple-choice card with instant visual feedback, optional hint, and explanation.',
    schema: { type: 'quiz_card', prompt: 'string', answer: 'string', options: ['string'], hint: 'string?', explanation: 'string?', speak: 'string?' },
    example: {
      type: 'quiz_card',
      prompt: "What does 'നന്ദി' mean?",
      answer: 'Thank you',
      options: ['Hello', 'Thank you', 'Goodbye', 'Water'],
      hint: 'You say this after receiving help.',
      explanation: 'നന്ദി (nandi) is the everyday way to say thank you in Malayalam.',
      speak: 'നന്ദി'
    }
  },
  {
    id: 'dialogue',
    name: 'Dialogue Conversation',
    icon: '💬',
    category: 'speaking',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Multi-speaker conversation bubbles with transliteration, translation, and per-line audio playback.',
    schema: { type: 'dialogue', title: 'string?', context: 'string?', lines: [{ speaker: 'string', text: 'string', romaji: 'string?', translation: 'string?', side: 'left|right?' }] },
    example: {
      type: 'dialogue',
      title: 'At the Tea Shop',
      context: 'A quick morning chat',
      lines: [
        { speaker: 'Asha', text: 'നമസ്കാരം!', romaji: 'Namaskaaram!', translation: 'Hello!', side: 'left' },
        { speaker: 'Ravi', text: 'ഒരു ചായ തരൂ.', romaji: 'Oru chaaya tharoo.', translation: 'Please give me a tea.', side: 'right' }
      ]
    }
  },
  {
    id: 'audio_card',
    name: 'Audio Listening Card',
    icon: '🔊',
    category: 'listening',
    version: '1.0.0',
    author: 'Polygot Core',
    status: 'approved',
    builtin: true,
    description: 'Focused pronunciation card with prominent Play Audio button and collapsible transcript/meaning.',
    schema: { type: 'audio_card', title: 'string?', term: 'string', romaji: 'string?', translation: 'string?', note: 'string?', hideTranscript: 'boolean?' },
    example: { type: 'audio_card', title: 'Listen Carefully', term: 'ആന', romaji: 'aana', translation: 'Elephant', note: "Hold the first vowel 'aa' longer than the ending 'a'.", hideTranscript: false }
  }
];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^(\.\/|\/(?!\/))/.test(s)) return s;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
  return '';
}

function safeCssToken(raw, fallback = '') {
  const s = String(raw ?? '').trim();
  if (/^[a-zA-Z0-9#(),.%\s/-]{1,48}$/.test(s)) return s;
  return fallback;
}

function cloneJson(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch { return obj; }
}

const registryMap = new Map();
for (const def of BUILTIN_NODE_DEFS) {
  registryMap.set(def.id, cloneJson(def));
}

function normalizeNodeDef(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().toLowerCase();
  if (!/^[a-z][a-z0-9_-]{1,47}$/.test(id)) return null;
  const isBuiltin = BUILTIN_NODE_DEFS.some((b) => b.id === id);
  const template = Array.isArray(raw.template) ? raw.template : (raw.template && typeof raw.template === 'object' ? [raw.template] : null);
  if (!isBuiltin && !template) return null;
  return {
    id,
    name: String(raw.name || id).slice(0, 80),
    icon: String(raw.icon || '🧩').slice(0, 8),
    category: String(raw.category || 'community').toLowerCase().slice(0, 24),
    version: String(raw.version || '1.0.0').slice(0, 20),
    author: String(raw.author || 'Community').slice(0, 80),
    status: String(raw.status || 'approved').toLowerCase(),
    builtin: isBuiltin,
    description: String(raw.description || '').slice(0, 320),
    schema: raw.schema && typeof raw.schema === 'object' ? cloneJson(raw.schema) : { type: id },
    example: raw.example && typeof raw.example === 'object' ? cloneJson(raw.example) : { type: id },
    ...(template ? { template: cloneJson(template) } : {})
  };
}

function readCachedRegistry() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LOCAL_REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.nodes) ? parsed.nodes : [];
  } catch {
    return [];
  }
}

function writeCachedRegistry(nodes) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LOCAL_REGISTRY_KEY, JSON.stringify({ updatedAt: Date.now(), nodes }));
  } catch {}
}

// Hydrate any previously synced community nodes immediately on module import
for (const raw of readCachedRegistry()) {
  const norm = normalizeNodeDef(raw);
  if (norm && !norm.builtin && norm.status === 'approved') {
    registryMap.set(norm.id, norm);
  }
}

export const SUPPORTED_NODE_TYPES = [
  'picture_book',
  'timeline',
  'guide',
  'combo_intro',
  'embed_module',
  'writing_pad',
  'quiz_card',
  'dialogue',
  'audio_card'
];

export function getNodeRegistry() {
  return Array.from(registryMap.values()).map((d) => cloneJson(d));
}

export function getNodeTypeMeta(id) {
  const key = String(id || '').trim().toLowerCase();
  const hit = registryMap.get(key);
  return hit ? cloneJson(hit) : null;
}

export function registerCommunityNode(def, { persist = false } = {}) {
  const norm = normalizeNodeDef({ ...def, builtin: false, status: def?.status || 'approved' });
  if (!norm) return { ok: false, error: 'Invalid node definition (requires slug id, name, and declarative template array).' };
  if (norm.builtin) return { ok: false, error: `Cannot override built-in node type "${norm.id}".` };
  if (!Array.isArray(norm.template) || !norm.template.length) {
    return { ok: false, error: 'Custom nodes must provide a non-empty pure-JSON "template" array.' };
  }
  registryMap.set(norm.id, norm);
  if (persist) {
    writeCachedRegistry(Array.from(registryMap.values()).filter((n) => !n.builtin));
  }
  return { ok: true, node: cloneJson(norm) };
}

let _lastRegistryFetchAt = 0;

export async function loadLiveNodeRegistry({ apiBaseUrl = '', githubRepo = '', branch = 'main', force = false } = {}) {
  if (!force && Date.now() - _lastRegistryFetchAt < 60_000) {
    return { ok: true, count: registryMap.size, cached: true };
  }
  _lastRegistryFetchAt = Date.now();
  const sources = ['./courses/nodes/registry.json'];
  const cleanApi = String(apiBaseUrl || '').replace(/\/+$/, '');
  if (cleanApi) sources.push(`${cleanApi}/api/nodes`);
  if (githubRepo) {
    sources.push(`https://raw.githubusercontent.com/${githubRepo}/${encodeURIComponent(branch)}/courses/nodes/registry.json`);
  }

  let loadedAny = false;
  for (const url of sources) {
    try {
      const res = await fetch(url, { cache: force ? 'no-store' : 'default' });
      if (!res.ok) continue;
      const data = await res.json();
      const list = Array.isArray(data?.nodes) ? data.nodes : Array.isArray(data) ? data : [];
      for (const item of list) {
        const norm = normalizeNodeDef(item);
        if (!norm) continue;
        if (!norm.builtin && norm.status !== 'approved') continue;
        // Never allow remote registry to strip or replace core built-in renderers; allow metadata updates only
        if (norm.builtin) {
          const base = registryMap.get(norm.id);
          if (base) registryMap.set(norm.id, { ...base, description: norm.description || base.description, example: norm.example || base.example, schema: norm.schema || base.schema });
        } else {
          registryMap.set(norm.id, norm);
        }
      }
      loadedAny = true;
    } catch {}
  }

  if (loadedAny) {
    writeCachedRegistry(Array.from(registryMap.values()).filter((n) => !n.builtin));
  }
  return { ok: loadedAny, count: registryMap.size, nodes: getNodeRegistry() };
}

function resolvePath(ctx, pathExpr) {
  const parts = String(pathExpr || '').trim().split('.').filter(Boolean);
  let cur = ctx;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    if (p === '__proto__' || p === 'constructor' || p === 'prototype') return undefined;
    cur = cur[p];
  }
  return cur;
}

function interpolate(str, ctx) {
  return String(str ?? '').replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, expr) => {
    const val = resolvePath(ctx, expr);
    return val == null ? '' : String(val);
  });
}

function interpolateEsc(str, ctx) {
  return esc(interpolate(str, ctx));
}

function renderDeclarativeBlock(block, ctx, opts, depth = 0) {
  if (!block || typeof block !== 'object' || depth > 8) return '';
  const type = String(block.type || '').toLowerCase();
  const speechLocale = opts?.speechLocale || 'en-US';

  if (block.each && (type === 'grid' || type === 'row' || type === 'list')) {
    const arr = resolvePath(ctx, block.each);
    if (!Array.isArray(arr) || !arr.length) return '';
    const itemTpl = block.itemTemplate;
    if (type === 'list') {
      const tag = block.ordered ? 'ol' : 'ul';
      const inner = arr.map((item, idx) => {
        const subCtx = { ...ctx, item, index: idx, num: idx + 1 };
        if (itemTpl) return `<li style="font-size:13px;line-height:1.45;">${renderDeclarativeBlock(itemTpl, subCtx, opts, depth + 1)}</li>`;
        return `<li style="font-size:13px;line-height:1.45;">${esc(typeof item === 'object' ? (item?.text || item?.title || JSON.stringify(item)) : item)}</li>`;
      }).join('');
      return `<${tag} style="margin:0;padding-left:18px;display:grid;gap:4px;">${inner}</${tag}>`;
    }
    const gap = safeCssToken(block.gap, '10px');
    const style = type === 'grid'
      ? `display:grid;gap:${gap};grid-template-columns:repeat(${safeCssToken(block.columns, 'auto-fill')},minmax(180px,1fr));`
      : `display:flex;gap:${gap};flex-wrap:${block.wrap === false ? 'nowrap' : 'wrap'};align-items:${safeCssToken(block.align, 'center')};`;
    const inner = arr.map((item, idx) => {
      const subCtx = { ...ctx, item, index: idx, num: idx + 1 };
      return itemTpl ? `<div class="card" style="padding:12px;display:grid;gap:6px;">${renderDeclarativeBlock(itemTpl, subCtx, opts, depth + 1)}</div>` : '';
    }).join('');
    return `<div style="${style}">${inner}</div>`;
  }

  switch (type) {
    case 'heading': {
      const lvl = Math.max(1, Math.min(4, Number(block.level) || 3));
      const size = lvl === 1 ? 22 : lvl === 2 ? 19 : lvl === 3 ? 16 : 14;
      const align = safeCssToken(block.align, 'left');
      return `<div style="font-size:${size}px;font-weight:800;line-height:1.25;text-align:${align};">${interpolateEsc(block.text, ctx)}</div>`;
    }
    case 'text': {
      const color = block.muted ? 'var(--text-muted)' : 'var(--text)';
      const fw = block.bold ? 700 : 400;
      const fs = safeCssToken(block.size, '13.5px');
      const align = safeCssToken(block.align, 'left');
      return `<div style="font-size:${fs};font-weight:${fw};color:${color};line-height:1.5;text-align:${align};">${interpolateEsc(block.text, ctx)}</div>`;
    }
    case 'badge': {
      const variant = block.variant === 'success' ? 'background:rgba(16,185,129,0.16);color:#10b981;border:1px solid rgba(16,185,129,0.35);'
        : block.variant === 'warn' ? 'background:rgba(245,158,11,0.16);color:#f59e0b;border:1px solid rgba(245,158,11,0.35);'
        : '';
      return `<span class="pill accent" style="display:inline-flex;align-items:center;font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;width:fit-content;${variant}">${interpolateEsc(block.text, ctx)}</span>`;
    }
    case 'image': {
      const src = safeUrl(interpolate(block.src, ctx));
      if (!src) return '';
      const alt = interpolateEsc(block.alt || '', ctx);
      const ratio = safeCssToken(block.aspectRatio, '4/3');
      const rad = safeCssToken(block.radius, '12px');
      return `<img src="${esc(src)}" alt="${alt}" loading="lazy" style="width:100%;max-width:${safeCssToken(block.maxWidth, '100%')};aspect-ratio:${ratio};object-fit:cover;border-radius:${rad};background:var(--surface-elevated);" />`;
    }
    case 'emoji': {
      const fs = safeCssToken(block.size, '44px');
      return `<div style="font-size:${fs};line-height:1.25;text-align:${safeCssToken(block.align, 'center')};">${interpolateEsc(block.value, ctx)}</div>`;
    }
    case 'audio_button': {
      const speak = interpolate(block.speak || block.value || '', ctx);
      const label = interpolate(block.label || '🔊 Listen', ctx);
      const locale = interpolate(block.locale || speechLocale, ctx);
      if (!speak) return '';
      return `<button type="button" class="btn btn-sm" data-speak="${esc(speak)}" data-speak-locale="${esc(locale)}" style="width:fit-content;">${esc(label)}</button>`;
    }
    case 'callout': {
      const title = block.title ? `<div style="font-weight:800;font-size:13px;margin-bottom:4px;">${interpolateEsc(block.title, ctx)}</div>` : '';
      const borderCol = block.variant === 'warn' ? '#f59e0b' : block.variant === 'success' ? '#10b981' : 'var(--accent)';
      return `<div class="grammar-box" style="border-left:3px solid ${borderCol};padding:10px 12px;border-radius:10px;font-size:13px;line-height:1.45;">${title}<div>${interpolateEsc(block.text, ctx)}</div></div>`;
    }
    case 'list': {
      const arr = Array.isArray(block.items) ? block.items : (typeof block.items === 'string' ? resolvePath(ctx, block.items) : []);
      if (!Array.isArray(arr) || !arr.length) return '';
      const tag = block.ordered ? 'ol' : 'ul';
      return `<${tag} style="margin:0;padding-left:18px;display:grid;gap:4px;">${arr.map((it) => `<li style="font-size:13px;line-height:1.45;">${interpolateEsc(typeof it === 'object' ? (it?.text || it?.title || '') : it, ctx)}</li>`).join('')}</${tag}>`;
    }
    case 'checklist': {
      const arr = Array.isArray(block.items) ? block.items : (typeof block.each === 'string' ? resolvePath(ctx, block.each) : []);
      if (!Array.isArray(arr) || !arr.length) return '';
      const title = block.title ? `<div style="font-size:12.5px;font-weight:800;color:var(--accent-text);margin-bottom:4px;">${interpolateEsc(block.title, ctx)}</div>` : '';
      return `<div style="display:grid;gap:6px;">${title}${arr.map((it) => `<label style="display:flex;gap:8px;align-items:center;font-size:13px;"><input type="checkbox" style="accent-color:var(--accent);" /><span>${interpolateEsc(it, ctx)}</span></label>`).join('')}</div>`;
    }
    case 'grid': {
      const children = Array.isArray(block.children) ? block.children : [];
      const cols = safeCssToken(block.columns, '1fr 1fr');
      const gap = safeCssToken(block.gap, '10px');
      return `<div style="display:grid;grid-template-columns:${cols};gap:${gap};">${children.map((c) => renderDeclarativeBlock(c, ctx, opts, depth + 1)).join('')}</div>`;
    }
    case 'row': {
      const children = Array.isArray(block.children) ? block.children : [];
      const gap = safeCssToken(block.gap, '8px');
      return `<div style="display:flex;gap:${gap};align-items:${safeCssToken(block.align, 'center')};justify-content:${safeCssToken(block.justify, 'flex-start')};flex-wrap:${block.wrap === false ? 'nowrap' : 'wrap'};">${children.map((c) => renderDeclarativeBlock(c, ctx, opts, depth + 1)).join('')}</div>`;
    }
    case 'divider':
      return `<hr style="border:none;border-top:1px solid var(--border);margin:4px 0;" />`;
    case 'button': {
      const label = interpolate(block.label || 'Action', ctx);
      const val = interpolate(block.value || '', ctx);
      const action = String(block.action || '').toLowerCase();
      const cls = block.variant === 'primary' ? 'btn btn-primary btn-sm' : 'btn btn-sm';
      if (action === 'speak' && val) {
        return `<button type="button" class="${cls}" data-speak="${esc(val)}" data-speak-locale="${esc(interpolate(block.locale || speechLocale, ctx))}">${esc(label)}</button>`;
      }
      if (action === 'open_writing' && val) {
        return `<button type="button" class="${cls}" data-node-open-writing="${esc(val)}" data-node-locale="${esc(interpolate(block.locale || speechLocale, ctx))}">${esc(label)}</button>`;
      }
      if (action === 'toggle_reveal') {
        const revealText = interpolateEsc(block.revealText || val, ctx);
        return `<div><button type="button" class="${cls}" data-node-toggle-reveal="1">${esc(label)}</button><div class="node-reveal-body" style="display:none;margin-top:8px;padding:10px 12px;border-radius:10px;background:var(--surface-elevated);font-size:13px;">${revealText}</div></div>`;
      }
      return '';
    }
    default:
      return '';
  }
}

export function renderDeclarativeTemplate(template, data = {}, opts = {}) {
  const blocks = Array.isArray(template) ? template : (template && typeof template === 'object' ? [template] : []);
  if (!blocks.length) return '';
  const body = blocks.map((b) => renderDeclarativeBlock(b, data, opts, 0)).join('');
  return `<div class="node-declarative card" style="padding:14px;display:grid;gap:10px;">${body}</div>`;
}

export function renderReusableNode(node, opts = {}) {
  if (!node || typeof node !== 'object') return '';
  const speechLocale = opts.speechLocale || 'en-US';
  const type = String(node.type || '').toLowerCase();

  if (type === 'picture_book') {
    const pages = Array.isArray(node.pages) ? node.pages : [];
    return `
      <div class="node-picture-book" style="display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));">
        ${pages.map((p) => {
          const imgSrc = safeUrl(p.imageUrl);
          return `
            <article class="card" style="padding:12px;display:grid;gap:8px;text-align:center;">
              ${imgSrc
                ? `<img src="${esc(imgSrc)}" alt="${esc(p.title || '')}" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;background:var(--surface-elevated);" loading="lazy" />`
                : `<div style="font-size:48px;line-height:1.4;padding:12px;border-radius:12px;background:var(--surface-elevated);">${esc(p.emoji || '📘')}</div>`
              }
              <div style="font-size:18px;font-weight:800;">${esc(p.title || p.term || '')}</div>
              ${p.romaji ? `<div style="font-size:12px;color:var(--accent-text);font-weight:700;">${esc(p.romaji)}</div>` : ''}
              ${p.caption ? `<div style="font-size:12.5px;color:var(--text-muted);line-height:1.4;">${esc(p.caption)}</div>` : ''}
              ${p.term || p.title ? `<button type="button" class="btn btn-sm" data-speak="${esc(p.term || p.title)}" data-speak-locale="${esc(p.locale || speechLocale)}" style="justify-self:center;">🔊 Hear</button>` : ''}
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  if (type === 'timeline') {
    const events = Array.isArray(node.events) ? node.events : [];
    return `
      <div class="node-timeline" style="display:grid;gap:10px;border-left:3px solid var(--accent);padding-left:14px;margin-left:6px;">
        ${events.map((ev) => `
          <article class="card" style="padding:12px 14px;display:grid;gap:4px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="pill accent" style="font-size:11px;font-weight:800;">${esc(ev.date || ev.year || '')}</span>
              <strong style="font-size:15px;">${esc(ev.title || '')}</strong>
            </div>
            ${ev.detail ? `<div style="font-size:13px;color:var(--text-muted);line-height:1.45;">${esc(ev.detail)}</div>` : ''}
          </article>
        `).join('')}
      </div>
    `;
  }

  if (type === 'guide') {
    const sections = Array.isArray(node.sections) ? node.sections : [];
    const checklist = Array.isArray(node.checklist) ? node.checklist : [];
    return `
      <div class="node-guide" style="display:grid;gap:12px;">
        ${node.summary ? `<div class="grammar-box" style="font-size:13.5px;line-height:1.5;">${esc(node.summary)}</div>` : ''}
        ${sections.map((sec) => `
          <article class="card" style="padding:12px 14px;display:grid;gap:6px;">
            <div style="font-size:15px;font-weight:800;">${esc(sec.heading || '')}</div>
            <div style="font-size:13px;color:var(--text-muted);line-height:1.5;">${esc(sec.body || '')}</div>
          </article>
        `).join('')}
        ${checklist.length ? `
          <div class="card" style="padding:12px 14px;display:grid;gap:6px;">
            <div style="font-size:13px;font-weight:800;color:var(--accent-text);">Checklist</div>
            ${checklist.map((item) => `<label style="display:flex;gap:8px;align-items:center;font-size:13px;"><input type="checkbox" style="accent-color:var(--accent);" /> <span>${esc(item)}</span></label>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  if (type === 'combo_intro') {
    const pairs = Array.isArray(node.pairs) ? node.pairs : [];
    return `
      <div class="node-combo" style="display:grid;gap:10px;">
        ${pairs.map((row) => `
          <div class="card" style="padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;">
            <div>
              <div style="font-size:11px;font-weight:800;color:var(--accent-text);">${esc(row.langA || '')}</div>
              <div style="font-size:18px;font-weight:800;">${esc(row.textA || '')}</div>
              ${row.romajiA ? `<div style="font-size:11.5px;color:var(--text-muted);">${esc(row.romajiA)}</div>` : ''}
            </div>
            <div style="border-left:1.5px solid var(--border);padding-left:10px;">
              <div style="font-size:11px;font-weight:800;color:#10b981;">${esc(row.langB || '')}</div>
              <div style="font-size:18px;font-weight:800;">${esc(row.textB || '')}</div>
              ${row.romajiB ? `<div style="font-size:11.5px;color:var(--text-muted);">${esc(row.romajiB)}</div>` : ''}
            </div>
            ${row.meaning ? `<div style="grid-column:1/-1;font-size:12px;color:var(--text-muted);border-top:1px solid var(--border);padding-top:6px;">Meaning: <strong>${esc(row.meaning)}</strong></div>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  if (type === 'embed_module') {
    return `
      <div class="card" style="padding:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-color:var(--accent-border);">
        <div>
          <div style="font-size:11px;font-weight:800;color:var(--accent-text);text-transform:uppercase;">Embedded Base Module</div>
          <div style="font-size:15px;font-weight:800;">${esc(node.label || node.courseId || 'Base Language Unit')}</div>
          <div style="font-size:12px;color:var(--text-muted);">Course: <code>${esc(node.courseId || '')}</code>${node.unitId ? ` · Unit: <code>${esc(node.unitId)}</code>` : ''}</div>
        </div>
        ${node.courseId ? `<button type="button" class="btn btn-primary btn-sm" data-open-embedded-course="${esc(node.courseId)}" data-open-embedded-unit="${esc(node.unitId || '')}">Open Module →</button>` : ''}
      </div>
    `;
  }

  if (type === 'writing_pad') {
    const glyph = String(node.glyph || '').trim();
    const loc = node.locale || speechLocale;
    return `
      <div class="node-writing-pad card" style="padding:14px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:14px;">
          <div style="min-width:68px;height:68px;padding:0 12px;border-radius:14px;background:var(--surface-elevated);border:1.5px dashed var(--accent-border);display:grid;place-items:center;font-size:34px;font-weight:800;">${esc(glyph || '✍')}</div>
          <div style="display:grid;gap:3px;">
            <div style="font-size:11px;font-weight:800;color:var(--accent-text);text-transform:uppercase;">Writing Practice</div>
            ${node.meaning ? `<div style="font-size:15px;font-weight:800;">${esc(node.meaning)}</div>` : ''}
            ${node.romaji ? `<div style="font-size:12px;color:var(--accent-text);font-weight:700;">/${esc(node.romaji)}/</div>` : ''}
            ${node.prompt ? `<div style="font-size:12.5px;color:var(--text-muted);line-height:1.4;">${esc(node.prompt)}</div>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${glyph ? `<button type="button" class="btn btn-sm" data-speak="${esc(glyph)}" data-speak-locale="${esc(loc)}">🔊 Hear</button>` : ''}
          ${glyph ? `<button type="button" class="btn btn-primary btn-sm" data-node-open-writing="${esc(glyph)}" data-node-locale="${esc(loc)}" data-node-guide="${esc(node.guideMode || 'arrows')}">✍️ Practice Writing</button>` : ''}
        </div>
      </div>
    `;
  }

  if (type === 'quiz_card') {
    const options = Array.isArray(node.options) ? node.options : [];
    const answer = String(node.answer || '');
    const loc = node.locale || speechLocale;
    return `
      <div class="node-quiz-card card" data-node-quiz-root="1" data-node-quiz-answer="${esc(answer)}" style="padding:14px;display:grid;gap:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span class="pill accent" style="font-size:11px;font-weight:800;">❓ Quick Check</span>
          ${node.speak ? `<button type="button" class="btn btn-sm" data-speak="${esc(node.speak)}" data-speak-locale="${esc(loc)}">🔊 Audio</button>` : ''}
        </div>
        <div style="font-size:16px;font-weight:800;line-height:1.35;">${esc(node.prompt || '')}</div>
        ${node.hint ? `<div style="font-size:12px;color:var(--text-muted);">Hint: ${esc(node.hint)}</div>` : ''}
        <div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));">
          ${options.map((opt) => `<button type="button" class="btn btn-sm" data-node-quiz-option="${esc(opt)}" style="justify-content:center;min-height:38px;">${esc(opt)}</button>`).join('')}
        </div>
        <div class="node-quiz-feedback" style="display:none;font-size:12.5px;padding:9px 11px;border-radius:10px;background:var(--surface-elevated);line-height:1.45;" data-node-explanation="${esc(node.explanation || '')}"></div>
      </div>
    `;
  }

  if (type === 'dialogue') {
    const lines = Array.isArray(node.lines) ? node.lines : [];
    return `
      <div class="node-dialogue card" style="padding:14px;display:grid;gap:10px;">
        ${node.title || node.context ? `
          <div style="border-bottom:1px solid var(--border);padding-bottom:8px;">
            ${node.title ? `<div style="font-size:15px;font-weight:800;">${esc(node.title)}</div>` : ''}
            ${node.context ? `<div style="font-size:12px;color:var(--text-muted);">${esc(node.context)}</div>` : ''}
          </div>
        ` : ''}
        <div style="display:grid;gap:8px;">
          ${lines.map((ln, idx) => {
            const isRight = ln.side === 'right' || (!ln.side && idx % 2 === 1);
            const loc = ln.locale || speechLocale;
            return `
              <div style="display:flex;justify-content:${isRight ? 'flex-end' : 'flex-start'};">
                <div style="max-width:86%;padding:10px 12px;border-radius:14px;background:${isRight ? 'var(--accent-soft, rgba(99,102,241,0.16))' : 'var(--surface-elevated)'};border:1px solid ${isRight ? 'var(--accent-border)' : 'var(--border)'};display:grid;gap:3px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                    <span style="font-size:10.5px;font-weight:800;color:${isRight ? 'var(--accent-text)' : '#10b981'};text-transform:uppercase;">${esc(ln.speaker || '')}</span>
                    ${ln.text ? `<button type="button" class="btn btn-sm" data-speak="${esc(ln.text)}" data-speak-locale="${esc(loc)}" style="padding:2px 6px;font-size:11px;min-height:22px;">🔊</button>` : ''}
                  </div>
                  <div style="font-size:16px;font-weight:700;">${esc(ln.text || '')}</div>
                  ${ln.romaji ? `<div style="font-size:11.5px;color:var(--accent-text);">${esc(ln.romaji)}</div>` : ''}
                  ${ln.translation ? `<div style="font-size:12px;color:var(--text-muted);">${esc(ln.translation)}</div>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (type === 'audio_card') {
    const term = String(node.term || '');
    const loc = node.locale || speechLocale;
    const hidden = Boolean(node.hideTranscript);
    return `
      <div class="node-audio-card card" style="padding:14px;display:grid;gap:10px;text-align:center;">
        ${node.title ? `<div style="font-size:11px;font-weight:800;color:var(--accent-text);text-transform:uppercase;">${esc(node.title)}</div>` : ''}
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
          ${term ? `<button type="button" class="btn btn-primary" data-speak="${esc(term)}" data-speak-locale="${esc(loc)}">🔊 Play Audio</button>` : ''}
          ${hidden ? `<button type="button" class="btn btn-sm" data-node-toggle-reveal="1">Show Transcript</button>` : ''}
        </div>
        <div class="${hidden ? 'node-reveal-body' : ''}" data-node-reveal-display="grid" style="${hidden ? 'display:none;' : 'display:grid;'}gap:3px;">
          <div style="font-size:20px;font-weight:800;">${esc(term)}</div>
          ${node.romaji ? `<div style="font-size:12.5px;color:var(--accent-text);font-weight:700;">${esc(node.romaji)}</div>` : ''}
          ${node.translation ? `<div style="font-size:13.5px;font-weight:600;">${esc(node.translation)}</div>` : ''}
          ${node.note ? `<div style="font-size:12px;color:var(--text-muted);margin-top:4px;line-height:1.45;">${esc(node.note)}</div>` : ''}
        </div>
      </div>
    `;
  }

  // Inline declarative template fallback
  if (Array.isArray(node.template) || (node.template && typeof node.template === 'object')) {
    return renderDeclarativeTemplate(node.template, node, opts);
  }

  // Registered community pure-JSON declarative node
  const regDef = registryMap.get(type);
  if (regDef && Array.isArray(regDef.template)) {
    return renderDeclarativeTemplate(regDef.template, node, opts);
  }

  return '';
}

export function buildAiNodeDocs() {
  const defs = getNodeRegistry();
  const lines = [
    'REUSABLE LESSON NODES ("nodes" array inside any lesson):',
    'All nodes are pure-JSON declarative objects — zero HTML/JS execution needed.',
    'Supported custom template block types: ' + DECLARATIVE_BLOCK_TYPES.join(', '),
    ''
  ];
  for (const d of defs) {
    lines.push(`- "${d.id}" (${d.name}${d.builtin ? '' : ', community'}): ${d.description}`);
    lines.push(`  Example: ${JSON.stringify(d.example)}`);
  }
  lines.push('');
  lines.push('To propose a brand-new reusable node type in Polygot Course Studio (Nodes tab → + Submit Custom Node), define:');
  lines.push('{ "id": "my_node", "name": "My Node", "icon": "✨", "category": "custom", "description": "...", "template": [ { "type": "heading", "text": "{{title}}" }, { "type": "text", "text": "{{body}}", "muted": true } ], "example": { "type": "my_node", "title": "Hello", "body": "Pure-JSON declarative node!" } }');
  return lines.join('\n');
}
