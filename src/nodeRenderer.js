/**
 * Generic Reusable Course Node Renderer for Polygot.
 * Built once inside the app so any future pure-JSON course works automatically
 * across Web, Android, Windows & Linux via OTA Content Sync:
 *   - 'picture_book'  : Illustrated cards with caption + audio
 *   - 'timeline'      : Ordered historical/cultural events with year badges
 *   - 'guide'         : Formatted travel/grammar/culture tips + checklists
 *   - 'combo_intro'   : Side-by-side multi-language comparison cards
 *   - 'embed_module'  : Reference badge pointing to a reusable base-course unit
 */

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const SUPPORTED_NODE_TYPES = ['picture_book', 'timeline', 'guide', 'combo_intro', 'embed_module'];

export function renderReusableNode(node, { speechLocale = 'en-US' } = {}) {
  if (!node || typeof node !== 'object') return '';
  const type = String(node.type || '').toLowerCase();

  if (type === 'picture_book') {
    const pages = Array.isArray(node.pages) ? node.pages : [];
    return `
      <div class="node-picture-book" style="display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));">
        ${pages.map((p) => `
          <article class="card" style="padding:12px;display:grid;gap:8px;text-align:center;">
            ${p.imageUrl
              ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.title || '')}" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;background:var(--surface-elevated);" loading="lazy" />`
              : `<div style="font-size:48px;line-height:1.4;padding:12px;border-radius:12px;background:var(--surface-elevated);">${esc(p.emoji || '📘')}</div>`
            }
            <div style="font-size:18px;font-weight:800;">${esc(p.title || p.term || '')}</div>
            ${p.romaji ? `<div style="font-size:12px;color:var(--accent-text);font-weight:700;">${esc(p.romaji)}</div>` : ''}
            ${p.caption ? `<div style="font-size:12.5px;color:var(--text-muted);line-height:1.4;">${esc(p.caption)}</div>` : ''}
            ${p.term || p.title ? `<button type="button" class="btn btn-sm" data-speak="${esc(p.term || p.title)}" data-speak-locale="${esc(p.locale || speechLocale)}" style="justify-self:center;">🔊 Hear</button>` : ''}
          </article>
        `).join('')}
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

  return '';
}
