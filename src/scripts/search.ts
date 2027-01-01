// The search box while it is in use: the direct answers (src/lib/lookup.ts) at each key, then the text of the pages (Pagefind).
// src/components/overrides/Search.astro loads this file when the box opens for the first time.
import { pagefindUserConfig } from 'virtual:starlight/pagefind-config';
import { answers, type Answer, type Entry, type Lookup } from '../lib/lookup';
import { visits } from './recent';

const ICON: Record<Answer['k'], string> = { game: 'flame', tool: 'calculator', topic: 'file-text', formula: 'math-function', symbol: 'math-function', standard: 'list-details', alloy: 'atom', material: 'atom', row: 'table', table: 'table', fit: 'ruler-measure', unit: 'ruler-measure' };
const KIND: Record<Answer['k'], string> = { game: 'Game', tool: 'Calculator', topic: 'Topic', formula: 'Formula', symbol: 'Symbol', standard: 'Standard', alloy: 'Other names', material: 'Material', row: 'Table', table: 'Table', fit: 'Fit', unit: 'Copy' };
interface Hit { url: string; excerpt: string; meta: { title?: string }; sub_results: { title: string; url: string; excerpt: string; weighted_locations?: { balanced_score: number }[] }[] }
interface Pagefind { options(o: object): Promise<void>; init(): Promise<void>; search(q: string): Promise<{ results: { data(): Promise<Hit> }[] }> }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export async function startSearch(el: HTMLElement) {
  const base = el.dataset.base!, dialog = el.querySelector('dialog')!, input = el.querySelector('input')!, list = el.querySelector<HTMLElement>('#find-list')!, start = el.querySelector<HTMLElement>('[data-start]')!, say = el.querySelector('[data-say]')!, scroll = el.querySelector('.f-scroll')!;
  const json = async <T>(path: string): Promise<T> => { const r = await fetch(base + path); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json() as Promise<T>; };

  const again = visits().filter((v) => v.u !== location.pathname).slice(0, 5), recent = el.querySelector<HTMLElement>('[data-recent]')!;
  if (again.length) { recent.querySelector('ul')!.innerHTML = again.map((v) => `<li><a href="${esc(v.u)}"><b>${esc(v.t)}</b></a></li>`).join(''); recent.hidden = false; }

  let data: Lookup = { entries: [], materials: [], tables: [] };
  let pagefind: Promise<Pagefind | null> | undefined, rows: Promise<void> | undefined;
  const loadText = () => (pagefind ??= (import(/* @vite-ignore */ `${base}pagefind/pagefind.js`) as Promise<Pagefind>).then(async (p) => { await p.options({ ...pagefindUserConfig, baseUrl: base, excerptLength: 22 }); await p.init(); return p; }).catch(() => null));
  // the rows of the reference tables: only a query with a number needs them. Before the list of the tables is there, there is nothing to load
  const loadRows = () => data.tables.length && (rows ??= Promise.all(data.tables.map(async (t) => { t.list = await json<typeof t.list>(t.file); })).then(() => { if (/\d/.test(input.value)) direct(); }).catch(() => { rows = undefined; }));

  let at = 0, turn = 0, wait = 0, found: Answer[] = [], text = '', more = 8, busy = true; // until the first words are found
  const options = () => [...list.querySelectorAll<HTMLElement>('[role=option]')];
  const mark = (i: number, move = true) => {
    const all = options(); at = Math.max(0, Math.min(all.length - 1, i));
    all.forEach((o, j) => o.setAttribute('aria-selected', String(j === at)));
    if (all[at]) { input.setAttribute('aria-activedescendant', all[at].id); if (move) { all[at].scrollIntoView({ block: 'nearest' }); if (!at) scroll.scrollTop = 0; } } else input.removeAttribute('aria-activedescendant');
  };
  const option = (n: string, a: { ico: string; href?: string; t: string; v?: string; k?: string; s?: string; copy?: string }) =>
    `<${a.href ? `a href="${esc(a.href)}"` : `div data-copy="${esc(a.copy ?? '')}"`} class="f-r" role="option" id="find-${n}" aria-selected="false" tabindex="-1"><svg class="ico" aria-hidden="true"><use href="${base}topic-icons.svg#${a.ico}"></use></svg><span class="t">${a.t}</span>${a.v ? `<span class="v">${esc(a.v)}</span>` : a.k ? `<span class="k">${a.k}</span>` : ''}${a.s ? `<span class="s">${a.s}</span>` : ''}</${a.href ? 'a' : 'div'}>`;
  const draw = (keep: boolean) => {
    const q = input.value.trim();
    list.innerHTML = (found.length ? `<div role="group" aria-label="Answers">${found.map((a, i) => option(`a${i}`, { ico: ICON[a.k], href: a.u ? base + a.u : undefined, copy: a.v, t: esc(a.t).replace(/_(\w+)/, '<sub>$1</sub>') + (a.n ? `<span class="n">${esc(a.n)}</span>` : ''), v: a.v, k: KIND[a.k], s: a.k === 'unit' ? `${esc(a.s)}${a.s ? '. ' : ''}Enter copies the value.` : esc(a.s) })).join('')}</div>` : '') + (text || (busy && !found.length ? '<p class="f-none">Loading the search …</p>' : ''));
    list.hidden = !q; start.hidden = !!q; input.setAttribute('aria-expanded', String(!!q && options().length > 0));
    mark(keep ? at : 0, !keep);
  };
  const direct = () => { found = answers(input.value, data); draw(false); };

  async function words() {
    const mine = ++turn, q = input.value.trim(); if (!q) { text = ''; return; }
    const p = await loadText(), res = p && (await p.search(q)); if (mine !== turn) return; busy = false;
    const hits = res ? await Promise.all(res.results.slice(0, more).map((r) => r.data())) : []; if (mine !== turn) return;
    const best = (h: Hit) => h.sub_results.map((s) => ({ s, n: (s.weighted_locations ?? []).reduce((a, l) => a + l.balanced_score, 0) })).sort((a, b) => b.n - a.n)[0]?.s;
    text = hits.length ? `<div role="group" aria-label="In the text"><p class="f-h" aria-hidden="true">In the text <span class="n">${res!.results.length} ${res!.results.length === 1 ? 'page' : 'pages'}</span></p>${hits.map((h, i) => { const s = best(h), title = h.meta.title ?? ''; return option(`t${i}`, { ico: 'file-text', href: s?.url ?? h.url, t: esc(title) + (s && s.title !== title && s.url.includes('#') ? ` <span class="k">${esc(s.title)}</span>` : ''), s: s?.excerpt ?? h.excerpt }); }).join('')}${res!.results.length > more ? `<div class="f-r" role="option" id="find-more" data-more aria-selected="false" tabindex="-1"><span></span><span class="t">Show more pages</span></div>` : ''}</div>`
      : found.length ? '' : `<p class="f-none">Nothing for “${esc(q)}”. Try one word, a symbol, or a size such as M10. The <a href="${base}start/calculators/">list of calculators</a> and the <a href="${base}start/site-map/">site map</a> show everything there is.</p>`;
    draw(true);
    const n = found.length + hits.length; say.textContent = n ? `${found.length} ${found.length === 1 ? 'answer' : 'answers'}, ${res?.results.length ?? 0} ${res?.results.length === 1 ? 'page' : 'pages'}` : 'No results';
  }

  input.addEventListener('input', () => {
    more = 8; clearTimeout(wait);
    if (!input.value.trim()) { turn++; found = []; text = ''; draw(false); say.textContent = ''; return; }
    if (/\d/.test(input.value)) loadRows();
    direct(); wait = window.setTimeout(words, 140);
  });
  const pick = (o: HTMLElement | undefined, blank = false) => {
    if (!o) return;
    if ('more' in o.dataset) { more += 12; const i = at; words().then(() => mark(i)); return; }
    if (o.dataset.copy) { navigator.clipboard?.writeText(o.dataset.copy).then(() => { const s = o.querySelector('.s')!; s.textContent = `Copied: ${o.dataset.copy}`; say.textContent = s.textContent; }).catch(() => { /* no clipboard: the value is on the screen */ }); return; }
    const a = o as HTMLAnchorElement; if (blank) { open(a.href, '_blank', 'noopener'); return; }
    a.click();
  };
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); dialog.close(); return; } // the browser would only empty the field, and the box would take the next click
    const n = options().length;
    if (e.key === 'ArrowDown') { e.preventDefault(); mark(at + 1 >= n ? 0 : at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(at ? at - 1 : n - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(options()[at], e.ctrlKey || e.metaKey); }
  });
  list.addEventListener('click', (e) => {
    const o = (e.target as Element).closest<HTMLElement>('[role=option]'); if (!o) return;
    if (!(o instanceof HTMLAnchorElement)) { pick(o); return; }
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    // a link into the page that is open already: close the box, and the star map if it is over the page
    if (new URL(o.href).pathname === location.pathname && !new URL(o.href).search) { dialog.close(); if (document.documentElement.classList.contains('sm-open')) document.querySelector<HTMLElement>('.sm [data-close]')?.click(); }
  });
  start.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-q]'); if (b) { input.value = b.dataset.q!; input.focus(); input.dispatchEvent(new Event('input')); } });

  loadText();
  data = await json<Lookup>('lookup.json'); // then Search.astro asks again, for what was typed meanwhile
  json<Entry[]>('lookup-formulas.json').then((l) => { data.entries.push(...l); if (input.value.trim()) { found = answers(input.value, data); draw(true); } }).catch(() => { /* the other answers work without the formulas */ });
}
