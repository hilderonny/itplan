/**
 * Reusable building blocks for print documents (pure functions that
 * return HTML strings; no Vue, no database — testable in Node).
 *
 * SECURITY: every value that comes from user data MUST pass through
 * `esc()` before it is put into HTML. Blocks escape cell texts and
 * titles themselves; use `raw()` only for HTML produced by other blocks.
 */

/** Escapes text for use in HTML content and attributes. */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Marks a string as already-safe HTML (output of another block). */
export function raw(html) {
  return { html };
}

/** Text or raw HTML → HTML. */
function content(value) {
  return value && typeof value === 'object' && 'html' in value ? value.html : esc(value);
}

/** Local date and time: Date → "14.12.2026 10:32". */
export function formatDateTime(date) {
  if (!date) return '';
  const d = new Date(date);
  const two = (n) => String(n).padStart(2, '0');
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** '2026-12-10' → '10.12.2026'. */
export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

/**
 * Table with a header row that repeats on every printed page.
 * @param {string[]} headers column titles
 * @param {Array<Array<string|number|{html: string}>>} rows cell values
 * @param {{className?: string, empty?: string}} [options]
 */
export function table(headers, rows, options = {}) {
  if (rows.length === 0) return `<p class="doc-empty">${esc(options.empty ?? 'Keine Einträge.')}</p>`;
  return `<table class="doc-table ${esc(options.className ?? '')}">
<thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${content(c)}</td>`).join('')}</tr>`).join('\n')}</tbody>
</table>`;
}

/** Key/value list, e.g. for project data. pairs: [[label, value], …] (empty values are skipped). */
export function facts(pairs) {
  const rows = pairs.filter(([, v]) => v !== null && v !== undefined && v !== '');
  return `<dl class="doc-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${content(v)}</dd>`).join('')}</dl>`;
}

/** Sub-heading inside a chapter. */
export function section(title, body, { pageBreak = false } = {}) {
  return `<section class="doc-section${pageBreak ? ' page-break' : ''}"><h3>${esc(title)}</h3>${body}</section>`;
}

/**
 * A chapter. Chapters start on a new page; `number` is shown before the title.
 * @returns {{id: string, title: string, html: string}}
 */
export function chapter(id, number, title, body) {
  return {
    id,
    title: `${number} ${title}`,
    html: `<section class="doc-chapter" id="${esc(id)}"><h2>${esc(number)} ${esc(title)}</h2>${body}</section>`,
  };
}

/** Table of contents for the given chapters (links work on screen). */
export function toc(chapters) {
  return `<section class="doc-toc"><h2>Inhalt</h2><ol>${chapters
    .map((c) => `<li><a href="#${esc(c.id)}">${esc(c.title)}</a></li>`).join('')}</ol></section>`;
}

/**
 * Cover page.
 * @param {{title: string, project: object, scope: string, version: string, date: string}} p
 */
export function cover({ title, project, scope, version, date, createdBy, createdAt }) {
  const logo = /^data:image\//.test(project.logo ?? '') ? `<img class="doc-logo" src="${esc(project.logo)}" alt="">` : '';
  return `<section class="doc-cover">
${logo}
<p class="doc-cover-org">${esc(project.headerText)}</p>
<h1>${esc(title)}</h1>
<p class="doc-cover-project">${esc(project.name)}</p>
${facts([['Geltungsbereich', scope], ['Version', version], ['Stand', formatDate(date)],
    ...(createdBy ? [['Erstellt von', `${createdBy}, ${formatDateTime(createdAt)}`]] : [])])}
</section>`;
}

/** Note box (e.g. open findings at the end of a document). */
export function note(title, items) {
  if (!items.length) return `<div class="doc-note ok"><strong>${esc(title)}:</strong> keine.</div>`;
  return `<div class="doc-note"><strong>${esc(title)}</strong><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`;
}
