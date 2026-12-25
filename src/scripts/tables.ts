// Tables that a reader can use: a click on a heading sorts by that column (up, down, then as written), and a table can be copied
// into a spreadsheet. For the tables in the text, and for the reference tables (RefTables.astro calls sortable after it draws one).
import { sortedOrder } from '../lib/tablesort';
import type { Report } from '../lib/report';

const text = (el: Element) => { const c = el.cloneNode(true) as Element; c.querySelectorAll('.katex-html, .th-dir').forEach((x) => x.remove()); return (c.textContent ?? '').replace(/\s+/g, ' ').trim(); };

/** Makes the headings of a table into buttons. A table with joined cells, or with fewer than four rows, stays as it is. */
export function sortable(table: HTMLTableElement) {
  const head = table.tHead?.rows[0], body = table.tBodies[0]; if (!head || table.tHead!.rows.length > 1 || !body || body.rows.length < 4 || table.querySelector('[rowspan], [colspan], thead button')) return;
  const first = [...body.rows], ths = [...head.cells];
  ths.forEach((th, i) => {
    if (!text(th)) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'th-sort'; b.title = 'Sort by this column'; b.append(...th.childNodes);
    const dir = document.createElement('span'); dir.className = 'th-dir'; dir.setAttribute('aria-hidden', 'true');
    const unit = b.querySelector(':scope > small'); if (unit) unit.before(dir); else b.append(dir); // the unit is on a line of its own
    th.append(b);
    b.addEventListener('click', () => {
      const was = th.getAttribute('aria-sort'); ths.forEach((x) => x.removeAttribute('aria-sort'));
      if (was === 'descending') { body.append(...first); return; }
      th.setAttribute('aria-sort', was ? 'descending' : 'ascending');
      body.append(...sortedOrder(first.map((r) => (r.cells[i] ? text(r.cells[i]) : '')), !!was, i === 0).map((k) => first[k]));
    });
  });
}

const copyButton = (table: HTMLTableElement) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'tbl-copy'; b.textContent = 'Copy table'; b.title = 'Copy the table for a spreadsheet';
  b.addEventListener('click', async () => {
    const rows = [...table.rows].map((r) => [...r.cells].map(text).join('\t')).join('\n');
    try { await navigator.clipboard.writeText(rows); b.textContent = 'Copied'; } catch { b.textContent = 'The browser did not permit the copy'; }
    setTimeout(() => (b.textContent = 'Copy table'), 1800);
  });
  // what the table is: the heading above it and its columns
  const wrong = document.createElement('button'); wrong.type = 'button'; wrong.className = 'tbl-copy'; wrong.textContent = 'Report an error'; wrong.setAttribute('aria-haspopup', 'dialog');
  wrong.addEventListener('click', async () => {
    const above = [...document.querySelectorAll('.sl-markdown-content :is(h2, h3, h4)')].filter((h) => h.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1);
    const page = `${location.origin}${location.pathname}`, name = text(above ?? document.querySelector('h1')!), cols = [...(table.tHead?.rows[0]?.cells ?? [])].map(text).filter(Boolean).join(', ');
    const r: Report = { kind: 'Table', name, detail: cols, page: `${page}${above?.id ? `#${above.id}` : ''}` };
    (await import('./report')).openReport(r);
  });
  const acts = document.createElement('div'); acts.className = 'tbl-acts'; acts.append(wrong, b); table.after(acts);
};
export const textTables = () => document.querySelectorAll<HTMLTableElement>('.sl-markdown-content table').forEach((t) => { if (t.closest('.calc, .not-content, .viz') || (t.tBodies[0]?.rows.length ?? 0) < 4) return; sortable(t); copyButton(t); });
