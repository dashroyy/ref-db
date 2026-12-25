// A design note: the calculation sheets that a reader collects, in one document with a contents page and a table of the margins.
// The rules are here: what a stored note may hold, the order, the margins, what does not agree, and the document. No DOM, so that
// tests/designnote.test.ts can check them. The browser part is src/scripts/notestore.ts, notesheet.ts and designnote.ts.
//
// A note comes from the storage of the browser or from a file, so `clean` reads it as data that nobody has checked. No markup is
// stored: a drawing is a tree of names and values, and `figHtml` writes only the elements and attributes of a list.
import { sheetHtml } from './calcsheet.ts';
import type { Reading, State } from './calccases.ts';

export type Fig = [tag: string, attributes: Record<string, string>, inside: (Fig | string)[]];
export interface Change { k: string; was: string; now: string }
export interface NoteSheet {
  id: string; /** the tool: its class in the page */ calc: string; /** path and query that open it with the same inputs */ link: string; /** inputs that the link does not carry */ left: string;
  state: State; title: string; page: string; /** when it was made */ at: string;
  inputs: Reading[]; results: Reading[]; notes: { text: string; bad?: boolean }[]; method: string; figs: Fig[]; remark: string;
  /** the reader has put other values into the calculator since */
  later?: { state: State; diff: Change[] };
  /** the last time that the results were worked out again from the same inputs, and what was not the same */
  checked?: { at: string; diff: Change[] };
}
export interface Note { v: 1; title: string; ref: string; rev: string; author: string; remarks: string; figures: boolean; formulas: boolean; sheets: NoteSheet[] }
export const emptyNote = (): Note => ({ v: 1, title: '', ref: '', rev: '', author: '', remarks: '', figures: true, formulas: true, sheets: [] });
export const MOST = 60;

// ---------- reading a note that nobody has checked
const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const str = (x: unknown, most = 2000) => (typeof x === 'string' ? x.slice(0, most) : '');
const list = <T>(x: unknown, f: (y: unknown) => T | null, most = 300): T[] => (Array.isArray(x) ? x.slice(0, most).map(f).filter((y): y is T => y !== null) : []);
const reading = (x: unknown): Reading | null => { const r = obj(x), k = str(r.k); return k ? { k, v: str(r.v), ...(str(r.d) ? { d: str(r.d) } : {}) } : null; };
const changed = (x: unknown): Change | null => { const r = obj(x), k = str(r.k); return k ? { k, was: str(r.was), now: str(r.now) } : null; };
const state = (x: unknown): State => Object.fromEntries(Object.entries(obj(x)).filter((e): e is [string, string] => typeof e[1] === 'string' && e[0] !== '__proto__' && e[1].length < 400_000).slice(0, 500));
const date = (x: unknown) => (typeof x === 'string' && Number.isFinite(Date.parse(x)) ? new Date(x).toISOString() : '');
/** Only a path of this site with a query. "//host" and "javascript:" are no paths. */
const path = (x: unknown) => (/^\/(?:[\w.~-]+\/)*\?calc=[^\s"<>\\]*$/.test(str(x, 9000)) ? str(x, 9000) : '');
const word = (x: unknown) => (/^[\w-]{1,40}$/.test(str(x)) ? str(x) : '');

const TAGS = new Set(['svg', 'g', 'path', 'line', 'rect', 'circle', 'ellipse', 'polyline', 'polygon', 'text', 'tspan', 'defs', 'linearGradient', 'radialGradient', 'stop', 'pattern', 'clipPath', 'marker', 'use']);
const ATTRS = new Set(('id viewBox width height x y x1 y1 x2 y2 cx cy r rx ry fx fy dx dy d points transform offset href fill fill-opacity fill-rule clip-path clip-rule stroke stroke-width stroke-opacity stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin opacity stop-color stop-opacity font-size font-weight font-style letter-spacing text-anchor dominant-baseline paint-order visibility display '
  + 'gradientUnits gradientTransform patternUnits patternContentUnits patternTransform clipPathUnits markerWidth markerHeight markerUnits refX refY orient marker-start marker-mid marker-end preserveAspectRatio rotate textLength lengthAdjust').split(' '));
export const mayStand = (attribute: string) => ATTRS.has(attribute);
/** A value of a drawing. A reference goes only to a part of the same drawing. */
const drawn = (k: string, v: string) => (k === 'href' ? /^#[\w-]+$/.test(v) : k === 'id' ? /^[\w-]+$/.test(v) : /url\(/i.test(v) ? /^url\(#[\w-]+\)$/.test(v) : v.length < 60_000 && !/[<>]|javascript:|data:/i.test(v));
function fig(x: unknown, left: { n: number } = { n: 6000 }, deep = 0): Fig | null {
  if (!Array.isArray(x) || !TAGS.has(x[0]) || deep > 24 || --left.n < 0) return null;
  return [x[0], Object.fromEntries(Object.entries(obj(x[1])).filter((e): e is [string, string] => ATTRS.has(e[0]) && typeof e[1] === 'string' && drawn(e[0], e[1]))), list(x[2], (y) => (typeof y === 'string' ? y.slice(0, 400) : fig(y, left, deep + 1)), 3000)];
}
export function cleanSheet(x: unknown): NoteSheet | null {
  const s = obj(x), id = word(s.id), calc = word(s.calc), link = path(s.link), inputs = list(s.inputs, reading), results = list(s.results, reading); if (!id || !calc || !link) return null;
  const later = obj(s.later), checked = obj(s.checked), diff = list(later.diff, changed), at = date(checked.at);
  return {
    id, calc, link, left: str(s.left), state: state(s.state), title: str(s.title, 300) || calc, page: str(s.page, 300), at: date(s.at), inputs, results, method: str(s.method, 6000), remark: str(s.remark, 6000),
    notes: list(s.notes, (y) => { const n = obj(y), text = str(n.text); return text ? { text, ...(n.bad === true ? { bad: true } : {}) } : null; }), figs: list(s.figs, (y) => fig(y), 3).filter((f) => f[0] === 'svg'),
    ...(diff.length ? { later: { state: state(later.state), diff } } : {}), ...(at ? { checked: { at, diff: list(checked.diff, changed) } } : {}),
  };
}
export function clean(x: unknown): Note {
  const n = obj(x), seen = new Set<string>();
  return { v: 1, title: str(n.title, 300), ref: str(n.ref, 100), rev: str(n.rev, 40), author: str(n.author, 200), remarks: str(n.remarks, 20_000), figures: n.figures !== false, formulas: n.formulas !== false,
    sheets: list(n.sheets, cleanSheet, MOST).filter((s) => !seen.has(s.id) && !!seen.add(s.id)) };
}

// ---------- the order
export function move(l: NoteSheet[], id: string, by: number): NoteSheet[] {
  const i = l.findIndex((s) => s.id === id), j = Math.max(0, Math.min(l.length - 1, i + by)); if (i < 0 || i === j) return l;
  const out = [...l]; out.splice(j, 0, ...out.splice(i, 1)); return out;
}

// ---------- what agrees and what does not
/** The values that are not the same in two lists of the same tool. */
export function differ(was: Reading[], now: Reading[]): Change[] {
  const get = (l: Reading[], k: string) => l.find((r) => r.k === k), keys = [...new Set([...was, ...now].map((r) => r.k))];
  return keys.map((k) => ({ k, was: get(was, k), now: get(now, k) })).filter(({ was: a, now: b }) => a?.v !== b?.v || (a?.d ?? '') !== (b?.d ?? '')).map(({ k, was: a, now: b }) => {
    const text = (r?: Reading) => (!r ? 'not shown' : (a?.v === b?.v ? r.d : r.v) || 'blank'); return { k, was: text(a), now: text(b) };
  });
}
export interface Margin { sheet: number; k: string; v: string; x: number }
/** The margins of safety that the results show: "Yield margin +0.30", or "MS +6.39" inside a result. */
export function margins(sheets: NoteSheet[]): Margin[] {
  return sheets.flatMap((s, i) => s.results.flatMap((r): Margin[] => {
    const own = /^MS\b|margin of safety/i.test(r.k) ? /^(?:MS\s*)?([+−-]?\s?\d+(?:\.\d+)?)(?![\d.%])/.exec(r.v) : /margin/i.test(r.k) ? /^(?:MS\s*)?([+−-]\s?\d+(?:\.\d+)?)(?![\d.%])/.exec(r.v) : null, m = own ?? /\bMS\s*=?\s*([+−-]\s?\d+(?:\.\d+)?)/.exec(`${r.v} ${r.d ?? ''}`); if (!m) return [];
    const x = Number(m[1].replace(/\s/g, '').replace('−', '-')); return [{ sheet: i + 1, k: r.k, v: m[1].replace(/\s/g, '').replace('-', '−').replace(/^(?=\d*\.?\d*[1-9])(?=\d)/, '+'), x }];
  }));
}
/** A number input with the same name in two or more sheets, and not the same value. It can be right, so the note only says it. */
export function unequal(sheets: NoteSheet[]): { k: string; at: { sheet: number; v: string }[] }[] {
  const by = new Map<string, { sheet: number; v: string }[]>();
  sheets.forEach((s, i) => s.inputs.forEach((r) => { if (/^[+−-]?[\d.,]+(?:e[+-]?\d+)?$/i.test(r.v) && !/\[\d+\]$/.test(r.k)) by.set(r.k, [...(by.get(r.k) ?? []), { sheet: i + 1, v: r.v }]); }));
  return [...by].filter(([, l]) => new Set(l.map((x) => Number(x.v.replace(/,/g, '')))).size > 1).map(([k, at]) => ({ k, at }));
}

// ---------- the document
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const day = (at: string) => (at ? new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const lines = (t: string) => t.split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('');
const told = (l: Change[]) => l.slice(0, 6).map((c) => `${c.k}: ${c.was} → ${c.now}`).join('; ') + (l.length > 6 ? `; and ${l.length - 6} more` : '');
/** A drawing as markup. The names of its parts get `own` in front, so that two drawings of a document do not share a gradient. */
export function figHtml(f: Fig, own: string): string {
  const [tag, a, inside] = f; if (!TAGS.has(tag)) return '';
  const at = Object.entries(a).filter(([k, v]) => ATTRS.has(k) && drawn(k, v)).map(([k, v]) => ` ${k}="${esc(k === 'id' ? own + v : k === 'href' ? `#${own}${v.slice(1)}` : v.replace(/^url\(#/, `url(#${own}`))}"`).join('');
  return `<${tag}${at}>${inside.map((x) => (typeof x === 'string' ? esc(x) : figHtml(x, own))).join('')}</${tag}>`;
}
/** What a reader of the sheet must know first: that it is not up to date. */
export function standing(s: NoteSheet): { bad: boolean; text: string }[] {
  const out: { bad: boolean; text: string }[] = [];
  if (s.later) out.push({ bad: true, text: `Made with values that have changed since. ${told(s.later.diff)}.` });
  if (s.checked) out.push(s.checked.diff.length ? { bad: true, text: `The calculator gives other results now (${day(s.checked.at)}). ${told(s.checked.diff)}.` } : { bad: false, text: `Worked out again on ${day(s.checked.at)}: the same results.` });
  return out;
}
export function marginTable(n: Note): string {
  const l = margins(n.sheets); if (!l.length) return '';
  const least = Math.min(...l.map((m) => m.x));
  return `<table class="nd-m"><thead><tr><th scope="col">Sheet</th><th scope="col">Calculation</th><th scope="col">Margin</th><th scope="col">Value</th></tr></thead><tbody>${l.map((m) => `<tr${m.x < 0 ? ' class="bad"' : ''}><td>${m.sheet}</td><td>${esc(n.sheets[m.sheet - 1].title)}</td><td>${esc(m.k)}</td><td>${esc(m.v)}${m.x < 0 ? '<small>below zero</small>' : m.x === least && l.length > 1 ? '<small>the smallest</small>' : ''}</td></tr>`).join('')}</tbody></table>`;
}
export function unequalTable(n: Note): string {
  const l = unequal(n.sheets);
  return l.length ? `<table class="nd-u"><thead><tr><th scope="col">Input</th><th scope="col">Values</th></tr></thead><tbody>${l.map((r) => `<tr><th scope="row">${esc(r.k)}</th><td>${r.at.map((x) => `<span>Sheet ${x.sheet}: <b>${esc(x.v)}</b></span>`).join(' ')}</td></tr>`).join('')}</tbody></table>` : '';
}
/** The head of a part stands in the head of a table, because a browser prints that again on each page that the part goes on to. */
const running = (h: string) => { const i = h.indexOf('</header>') + 9; return `<table class="nd-run" role="presentation"><thead><tr><td>${h.slice(0, i)}</td></tr></thead><tbody><tr><td>${h.slice(i)}</td></tr></tbody></table>`; };
/** The parts of the document, each on its own sheet of paper. `math`: the formulas of the pages, which the site itself gives. */
export function documentParts(n: Note, o: { origin: string; date: string; math?: { page: string; formulas: { under: string; html: string }[] }[] }): string[] {
  const name = n.title.trim() || 'Design note', m = marginTable(n), u = unequalTable(n), math = n.formulas ? (o.math ?? []).filter((x) => x.formulas.length) : [];
  const block: [string, string][] = [['Reference', n.ref], ['Revision', n.rev], ['Prepared by', n.author], ['Date', o.date], ['Checked by', ''], ['Approved by', '']];
  const cover = `<header><p><b>REF·DB</b> Design note</p><p>${esc(o.date)}</p></header>
    <h1>${esc(name)}</h1><dl class="cs-by nd-by">${block.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${n.remarks.trim() ? `<section class="nd-text"><h2>Remarks</h2>${lines(n.remarks)}</section>` : ''}
    <section><h2>Contents</h2><table class="nd-c"><thead><tr><th scope="col">Sheet</th><th scope="col">Calculation</th><th scope="col">Made on</th></tr></thead><tbody>${n.sheets.map((s, i) => `<tr><td>${i + 1}</td><td><a href="#nd-${i + 1}">${esc(s.title)}</a>${standing(s).filter((x) => x.bad).map((x) => `<small class="bad">${esc(x.text)}</small>`).join('')}</td><td>${esc(day(s.at))}</td></tr>`).join('')}${math.length ? '<tr><td>–</td><td><a href="#nd-math">Formulas of the pages</a></td><td></td></tr>' : ''}</tbody></table></section>
    ${m ? `<section><h2>Margins</h2>${m}</section>` : ''}
    ${u ? `<section><h2>One name, more than one value</h2><p>These inputs have the same name and not the same value in all sheets. Make sure that this is correct.</p>${u}</section>` : ''}
    <section class="cs-end"><p>Screening values for early design. Verify them against the governing standard and approved data before release.</p></section>`;
  const sheets = n.sheets.map((s, i) => sheetHtml({
    title: s.title, page: s.page, url: o.origin + s.link, date: day(s.at), inputs: s.inputs, results: s.results, notes: s.notes, method: s.method, figures: n.figures ? s.figs.map((f, j) => figHtml(f, `n${i}f${j}-`)) : [],
  }, { note: name + (n.rev.trim() ? `, revision ${n.rev.trim()}` : ''), id: `nd-${i + 1}`, place: `Sheet ${i + 1} of ${n.sheets.length}`, standing: standing(s), remark: lines(s.remark), left: s.left }));
  const end = math.length ? [`<header id="nd-math"><p><b>${esc(name)}</b></p><p>Formulas</p></header><h1>Formulas of the pages</h1>${math.map((p) => `<section><h2>${esc(p.page)}</h2><div class="cs-math">${[...new Set(p.formulas.map((f) => f.under))].map((h) => `<div><h3>${esc(h)}</h3>${p.formulas.filter((f) => f.under === h).map((f) => f.html).join('')}</div>`).join('')}</div></section>`).join('')}`] : [];
  return [cover, ...sheets, ...end].map(running);
}
/** The name of a file for this note. */
export const fileName = (n: Note) => `${[n.ref, n.title || 'design-note', n.rev && `rev-${n.rev}`].filter(Boolean).join('-').normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^[-.]+|-+$/g, '').slice(0, 90) || 'design-note'}`;
