// A calculator and the design note: makes a sheet of the calculation, puts it in the note, and says when the values of the calculator
// are not those of the sheet any more. The bar of the calculators (src/components/CalcCases.astro) loads this file at the first use.
import { differ, mayStand, MOST, type Fig, type NoteSheet } from '../lib/designnote';
import type { Reading, State } from '../lib/calccases';
import { drawingsOf, readTool } from './calcsheet';
import { edit, load, notePage } from './notestore';

/** What the bar knows about its tool, after the tool has finished its calculation. */
export interface Reads { calc: string; link: string; left: string; state: State; title: string; inputs: Reading[]; results: Reading[] }

// ---- a drawing as names and values, with the light colours and the styles that it has on its page
const LOOK = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'paint-order', 'visibility', 'display', 'stop-color', 'stop-opacity', 'marker-start', 'marker-mid', 'marker-end', 'clip-path'];
const ALONE = new Set(['opacity', 'display', 'stop-color', 'stop-opacity', 'clip-path', 'dominant-baseline']); // a part does not take these from the part around it
const FIRST: Record<string, string> = { fill: 'rgb(0, 0, 0)', 'fill-opacity': '1', stroke: 'none', 'stroke-width': '1px', 'stroke-opacity': '1', 'stroke-dasharray': 'none', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', opacity: '1', 'font-weight': '400', 'font-style': 'normal', 'letter-spacing': 'normal', 'text-anchor': 'start', 'dominant-baseline': 'auto', 'paint-order': 'normal', visibility: 'visible', display: 'inline', 'stop-color': 'rgb(0, 0, 0)', 'stop-opacity': '1', 'marker-start': 'none', 'marker-mid': 'none', 'marker-end': 'none', 'clip-path': 'none' };
function tree(el: Element, around: CSSStyleDeclaration | null, ids: Set<string>): Fig {
  const s = getComputedStyle(el), a: Record<string, string> = {};
  for (const x of el.attributes) if (mayStand(x.localName) && !LOOK.includes(x.localName)) a[x.localName] = x.value;
  for (const k of LOOK) { const v = s.getPropertyValue(k).replace(/url\("?(?:[^"#)]*)#([^")]+)"?\)/, 'url(#$1)'); if (v && v !== (!around || ALONE.has(k) ? FIRST[k] : around.getPropertyValue(k).replace(/url\("?(?:[^"#)]*)#([^")]+)"?\)/, 'url(#$1)'))) a[k] = v; }
  for (const v of Object.values(a)) { const m = /^(?:url\()?#([\w-]+)\)?$/.exec(v); if (m) ids.add(m[1]); }
  return [el.localName, a, [...el.childNodes].flatMap((n): (Fig | string)[] => (n.nodeType === 3 ? (/\S/.test(n.nodeValue ?? '') ? [n.nodeValue!.replace(/\s+/g, ' ')] : []) : n instanceof SVGElement && getComputedStyle(n).display !== 'none' ? [tree(n, s, ids)] : n instanceof SVGElement && n.closest('defs') ? [tree(n, s, ids)] : []))];
}
function drawings(calc: HTMLElement): Fig[] {
  const root = document.documentElement, theme = root.dataset.theme, still = document.createElement('style'); still.textContent = '*, ::before, ::after { transition: none !important; }';
  document.head.append(still); root.dataset.theme = 'light'; // for paper; the page is not drawn in between
  try {
    return drawingsOf(calc).map((svg) => {
      const ids = new Set<string>(), f = tree(svg, null, ids); f[1].width = String(Math.round(svg.getBoundingClientRect().width)); delete f[1].height;
      // a gradient or a hatch that stands in another drawing of the page
      for (const id of ids) { const d = document.getElementById(id); if (d instanceof SVGElement && !svg.contains(d)) f[2].unshift(['defs', {}, [tree(d, null, new Set())]]); }
      return f;
    }).filter((f) => JSON.stringify(f).length < 150_000);
  } catch { return []; } finally { if (theme) root.dataset.theme = theme; else delete root.dataset.theme; still.remove(); }
}

/** The whole sheet of a tool as it stands now. */
export async function read(calc: HTMLElement, reads: () => Promise<Reads>): Promise<NoteSheet> {
  const r = await reads(), t = readTool(calc);
  return { ...r, id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, page: t.page, notes: t.notes, method: t.method, at: new Date().toISOString(), figs: drawings(calc), remark: '' };
}
/** The inputs of a sheet, for its calculator. `later`: those that the reader has put in since. */
export const stateOf = (id: string, later = false): State | null => { const s = load().sheets.find((x) => x.id === id); return (later ? s?.later?.state : s?.state) ?? null; };

// ---- the line under the bar
type Watch = { id: string; line: HTMLElement; off: () => void };
const watched = new WeakMap<HTMLElement, Watch>();
/** Follows the calculator after a sheet was made from it or opened in it: what the reader changes from now on makes the sheet old. */
export function follow(calc: HTMLElement, bar: HTMLElement, id: string, reads: () => Promise<Reads>, said = '') {
  watched.get(calc)?.off();
  const line = document.createElement('p'); line.className = 'cc-note'; line.setAttribute('role', 'status'); bar.querySelector('.cc-note')?.remove(); bar.append(line);
  let timer = 0, turn = 0, typed = false;
  const show = async (first = '') => {
    const mine = ++turn, now = await reads(), n = load(), i = n.sheets.findIndex((s) => s.id === id); if (mine !== turn) return;
    if (i < 0) { line.remove(); w.off(); return; }
    const diff = differ(n.sheets[i].inputs, now.inputs);
    if (typed) edit((x) => ({ ...x, sheets: x.sheets.map((s) => (s.id !== id ? s : { ...s, later: diff.length ? { state: now.state, diff } : undefined })) }));
    line.textContent = first || (diff.length ? `Sheet ${i + 1} of the design note has other values. ${diff.slice(0, 3).map((d) => `${d.k}: ${d.was}, here ${d.now}`).join('; ')}${diff.length > 3 ? `; and ${diff.length - 3} more` : ''}. ` : `The values are those of sheet ${i + 1} of the design note. `);
    if (diff.length && !first) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = `Update sheet ${i + 1}`; b.addEventListener('click', async () => { await replace(id, await read(calc, reads)); typed = false; await show(`Sheet ${i + 1} is up to date. `); (line.querySelector('a') ?? line).focus(); }); line.append(b, ' '); }
    const a = document.createElement('a'); a.href = notePage; a.textContent = 'Open the design note'; line.append(a);
  };
  const changed = (e: Event) => { const el = e.target as Element; if (!e.isTrusted || (el.closest('.cc-bar, .cc-panel') && !el.closest('[data-open], [data-use]'))) return; typed = true; clearTimeout(timer); timer = window.setTimeout(() => show(), 500); };
  for (const ev of ['input', 'change', 'click']) calc.addEventListener(ev, changed);
  const w: Watch = { id, line, off: () => { clearTimeout(timer); for (const ev of ['input', 'change', 'click']) calc.removeEventListener(ev, changed); } };
  watched.set(calc, w); show(said);
}
/** Puts a new calculation in the place of a sheet. The remark and the place stay. */
export async function replace(id: string, s: NoteSheet): Promise<boolean> {
  const put = (x: NoteSheet) => edit((n) => ({ ...n, sheets: n.sheets.map((o) => (o.id === id ? { ...x, id, remark: o.remark } : o)) }));
  return put(s) || put({ ...s, figs: [] });
}
/** Adds the calculation to the note as a new sheet. */
export async function add(calc: HTMLElement, bar: HTMLElement, reads: () => Promise<Reads>, say: (t: string, ms?: number) => void) {
  const n = load().sheets.length; if (n >= MOST) { say(`A design note keeps ${MOST} sheets. Remove one first.`); return; }
  const s = await read(calc, reads); if (!s.results.length && !s.figs.length) { say('This tool shows no result yet. Fill in its inputs first.'); return; }
  let plain = false;
  if (!edit((x) => ({ ...x, sheets: [...x.sheets, s] }))) { plain = true; if (!edit((x) => ({ ...x, sheets: [...x.sheets, { ...s, figs: [] }] }))) { say('The sheet was not added. The storage of this browser is full or not permitted. Print the sheet, or remove sheets from the design note.', 0); return; } }
  const before = watched.get(calc)?.id; if (before) edit((x) => ({ ...x, sheets: x.sheets.map((o) => (o.id === before ? { ...o, later: undefined } : o)) })); // the other values belong to the new sheet
  follow(calc, bar, s.id, reads, `Added as sheet ${n + 1} of the design note${plain && s.figs.length ? ', without its drawings: the storage of this browser is almost full' : ''}. `);
}
