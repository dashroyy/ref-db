// The data sheet of a motor: two A4 pages to look at, to print, or to keep as a PDF from the print window of the browser. What stands on them comes from src/lib/game/sheet.ts, and the
// drawings from src/lib/game/drawing.ts. Black on white, with a title block as on a drawing. Everything that a person typed goes in as text, never as HTML.
//
//   makeSheet(hooks)      open(): the sheet of the motor on the bench, with its batch if that has been fired
//   pagesOf(d, data, head) the two pages
//
// Every length in the pages is a number of `--u`, a millimetre. There are two copies. The one in the window is laid out at 5 px for a millimetre and then scaled as a picture, so its lines break in the same
// places at every size. The other one, #paper, is for the printer only: a window in the top layer cannot be broken into pages, and Ctrl+P has to give the sheet as well while it is open.
// The rules for both are in the style of the page (.ds).
import { degrees } from '../lib/game/contract.ts';
import { UNNAMED, type Company, type Growth } from '../lib/game/company.ts';
import { SCALES, acrossOf, drawingOf, type Drawing } from '../lib/game/drawing.ts';
import { degOf, drawnWords, type Hand } from '../lib/game/handport.ts';
import { pointsOf as wallPoints, wallWords } from '../lib/game/handnozzle.ts';
import { T_REF, type MotorDesign } from '../lib/game/motor.ts';
import { kg, sheetOf, type Asked, type Fact, type Run, type Sheet } from '../lib/game/sheet.ts';
import { minus } from '../lib/game/words.ts';
import { firm } from './company.ts';
import { h, svg } from './dom.ts';
import { logo, named } from './logo.ts';
import { makeWindow } from './report.ts';
import { phone } from './size.ts';
import { axisOf, lineOf, pathOf } from './trace.ts';

export interface SheetHooks { /** The motor on the bench with its order and its batch, and what the player may see of it. */ now(): Asked; growth(): Growth }
type Zoom = 'page' | 'width' | 'true';
const ZOOMS: [Zoom, string][] = [['page', 'Whole page'], ['width', 'Page width'], ['true', 'Actual size']], TRUE = 96 / 25.4, W = 210, H = 297, LAID = 5; // px for a millimetre: on paper at 100%, and in the layout of the preview

// ---- the two diagrams: black lines, told apart by their dashes, with the temperature written on each ----
/** The coldest in short dashes, +20 °C in one line, the hottest in long dashes. */
const dash = (r: Run): Record<string, string> => (r.tempC < T_REF ? { 'stroke-dasharray': '16 9' } : r.tempC > T_REF ? { 'stroke-dasharray': '60 14' } : {});
/** When a diagram has seen enough of a firing, s: when the pressure is down to a fiftieth of its peak, or when the motor bursts. */
const over = (r: Run) => { const l = lineOf(r.f), low = 0.02 * most(l.p); let i = l.t.length - 1; if (!r.f.burst) while (i > 0 && l.p[i] < low) i--; return l.t[i]; };
const most = (v: ArrayLike<number>) => { let top = 0; for (let i = 0; i < v.length; i++) if (v[i] > top) top = v[i]; return top; };
/** The value of a line at a time. */
const valueAt = (t: ArrayLike<number>, v: ArrayLike<number>, x: number) => { let a = 0, b = t.length - 1; if (x <= t[0]) return v[0]; if (x >= t[b]) return v[b]; while (b - a > 1) { const m = (a + b) >> 1; if (t[m] > x) b = m; else a = m; } return v[a] + ((v[b] - v[a]) * (x - t[a])) / (t[b] - t[a] || 1); };
/** One diagram, in tenths of a millimetre, so that the paths keep their hundredths. `tall`: its height in them. */
function plot(runs: Run[], key: 'p' | 'F', name: string, unit: string, tall: number, w = 870): SVGElement {
  const L = 80, R = w - 24, T = 44, B = tall - 66, [, t1] = axisOf(0, 1.02 * Math.max(...runs.map(over))), [, v1] = axisOf(0, 1.04 * Math.max(...runs.map((r) => most(lineOf(r.f)[key])))), X = (t: number) => L + ((R - L) * t) / t1, Y = (v: number) => B - ((B - T) * v) / v1;
  const text = (x: number, y: number, s: string, cls = '', anchor = 'middle') => svg('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': anchor, class: cls }, s), tick = (v: number) => String(+v.toFixed(3)), at = (r: Run, t: number) => { const l = lineOf(r.f); return Y(valueAt(l.t, l[key], t)); };
  const lines = runs.map((r) => { const l = lineOf(r.f); return svg('path', { d: `M${L} ${B}L${pathOf(l.t, l[key], X, Y, 0, over(r), 1, 2.5).slice(1)}`, class: 'ds-l', ...dash(r) }); }), names: SVGElement[] = [], took: [number, number, number][] = [];
  // a cross where a case bursts. If that comes before there is a line to write on, the cross carries the temperature as well, and those that burst at one place share a name. It stands where no other line runs, with a leader to its cross
  const lost = runs.filter((r) => r.f.burst).map((r) => ({ r, x: X(r.f.burst!.t), y: at(r, r.f.burst!.t) })), early = lost.filter((q) => q.x < L + 160), near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < 60 && Math.abs(a.y - b.y) < 30, patch = (x: number, y: number, half: number) => svg('rect', { x: (x - half).toFixed(1), y: (y - 13).toFixed(1), width: (2 * half).toFixed(1), height: 26, fill: '#fff' });
  for (const q of lost) { names.push(svg('path', { d: `M${(q.x - 9).toFixed(1)} ${(q.y - 9).toFixed(1)}l18 18m0 -18l-18 18`, class: 'ds-l' })); if (!early.includes(q) && !took.some(([x, y]) => near(q, { x, y }))) names.push(text(q.x - 14, q.y - 14, 'burst', '', 'end')); took.push([q.x, q.y, 30]); }
  const free = (x: number, y: number, half: number) => !took.some(([a, b, c]) => Math.abs(a - x) < half + c - 20 && Math.abs(b - y) < 30) && runs.every((o) => [-1, -0.6, -0.2, 0.2, 0.6, 1].every((k) => { const t = ((x + k * half - L) * t1) / (R - L); return t > (o.f.burst?.t ?? over(o)) || Math.abs(at(o, t) - y) > 28; }));
  for (let left = [...early]; left.length; ) {
    const q = left[0], here = left.filter((o) => near(o, q)), s = `burst at ${here.map((o) => degrees(o.r.tempC)).join(', ').replace(/, (?=[^,]*$)/, ' and ')}`, half = 5.4 * s.length, x0 = Math.max(...here.map((o) => o.x)) + 22, x = x0 + half; left = left.filter((o) => !here.includes(o)); let y = q.y; while (!free(x, y, half) && y < B - 40) y += 6;
    if (y > q.y) { names.push(svg('path', { d: `M${q.x.toFixed(1)} ${q.y.toFixed(1)}L${x0.toFixed(1)} ${(y - 6).toFixed(1)}`, class: 'ds-a' })); for (const k of [0.3, 0.5, 0.7]) took.push([q.x + k * (x0 - q.x), q.y + k * (y - q.y), 0]); } names.push(patch(x, y, half), text(x, y + 8, s)); took.push([x, y, half]);
  }
  // each line carries its name where it is flat and far from the others, and no name stands on another one
  if (runs.length > 1) for (const r of runs) {
    if (early.some((q) => q.r === r)) continue; const s = degrees(r.tempC), half = 5.4 * s.length + 4, until = r.f.burst?.t ?? r.act.to, wide = (half * t1) / (R - L); let best = 0, top = -Infinity;
    for (let q = 0.08; q < 0.93; q += 0.02) {
      const t = until * q, x = X(t), y = at(r, t); if (x - half < L + 4) continue; let room = 40;
      for (const k of [-1, -0.5, 0, 0.5, 1]) { room = Math.min(room, 50 - Math.abs(at(r, t + k * wide) - y)); for (const o of runs) if (o !== r) room = Math.min(room, Math.abs(at(o, t + k * wide) - y)); }
      const score = room - 12 * Math.abs(q - 0.4) - (took.some(([a, b, c]) => Math.abs(a - x) < half + c + 40 && Math.abs(b - y) < 34) ? 200 : 0); if (score > top) { top = score; best = t; }
    }
    const x = X(best), y = at(r, best); took.push([x, y, half]); names.push(patch(x, y, half), text(x, y + 8, s));
  }
  const grid = Array.from({ length: 6 }, (_, i) => i).flatMap((i) => [...(i ? [svg('path', { d: `M${L} ${Y((v1 * i) / 5).toFixed(1)}H${R}`, class: 'ds-g' })] : []), text(L - 10, Y((v1 * i) / 5) + 8, tick((v1 * i) / 5), '', 'end'), text(X((t1 * i) / 5), B + 28, tick((t1 * i) / 5))]);
  const say = runs.map((r) => `at ${degrees(r.tempC)} up to ${+most(lineOf(r.f)[key]).toPrecision(3)} ${unit}`).join(', ');
  return svg('svg', { viewBox: `0 0 ${w} ${tall}`, role: 'img', class: 'ds-plot', 'aria-label': `${name} against time: ${say}. The table has the values.` }, ...grid, svg('path', { d: `M${L} ${T}V${B}H${R}`, class: 'ds-a' }), ...lines, ...names, text(0, 20, `${name}, ${unit}`, 'ds-n', 'start'), text(R, tall - 6, 'Time, s', '', 'end'));
}

// ---- the drawings ----
const inside = (e: SVGElement, s: string) => { e.innerHTML = s; return e; }; // `s` is only what drawing.ts made out of numbers
const section = (q: Drawing, say: string) => inside(svg('svg', { viewBox: `0 0 ${q.w} ${q.h.toFixed(2)}`, role: 'img', 'aria-label': say, class: 'ds-section', style: `aspect-ratio: ${q.w} / ${q.h.toFixed(2)}` }), q.svg);
const cutScale = (d: MotorDesign, q: Drawing) => SCALES.find((s) => s >= q.scale && d.caseOd / s <= (q.cuts.length > 1 ? 21 : 43)) ?? 50; // mm of paper for the case, and never larger than the section
function cuts(d: MotorDesign, q: Drawing): HTMLElement {
  const scale = cutScale(d, q);
  return h('figure', { className: 'ds-cuts' }, h('div', {}, ...q.cuts.map((c) => { const a = acrossOf(d, c.x, scale); return h('div', {}, inside(svg('svg', { viewBox: `0 0 ${a.size.toFixed(2)} ${a.size.toFixed(2)}`, style: `width: calc(${a.size.toFixed(2)} * var(--u)); height: calc(${a.size.toFixed(2)} * var(--u))`, role: 'img', 'aria-label': `Cut ${c.name}–${c.name} across the charge` }), a.svg), h('b', {}, `${c.name}–${c.name}, 1:${scale}`)); })), h('figcaption', {}, d.port.kind === 'end' ? 'The charge has no port. It burns from the end at the nozzle.' : 'Dashed: the burning surface after a third and two thirds of the web.'), ...(d.port.kind === 'drawn' ? pointsOf(d.port) : []), ...(d.profile ? wallOf(d) : []));
}

/** The points of a drawn port as a drawing gives them: a table, in two halves where it is long. */
function pointsOf(p: Hand): HTMLElement[] {
  const row = ([u, r]: Hand['pts'][number], i: number) => h('tr', {}, h('th', { scope: 'row', className: 'n' }, String(i + 1)), h('td', { className: 'n' }, r.toFixed(1)), h('td', { className: 'n' }, degOf(p, u).toFixed(1))), n = p.pts.length > 5 ? Math.ceil(p.pts.length / 2) : p.pts.length, rows = p.pts.map(row);
  return [h('p', {}, drawnWords(p)), h('div', { className: 'ds-pts' }, ...[rows.slice(0, n), rows.slice(n)].filter((q) => q.length).map((q) => h('table', { className: 'ds-t' }, h('thead', {}, h('tr', {}, ...['Point', 'Radius', 'Angle, °'].map((t) => h('th', { scope: 'col', className: 'n' }, t)))), h('tbody', {}, ...q))))];
}
/** The points of a drawn nozzle wall in the same way. With several nozzles they are those of one. */
function wallOf(d: MotorDesign): HTMLElement[] {
  const all = wallPoints(d), rows = all.map(([x, r], i) => h('tr', {}, h('th', { scope: 'row', className: 'n' }, i === all.length - 1 ? 'Lip' : String(i + 1)), h('td', { className: 'n' }, x.toFixed(1)), h('td', { className: 'n' }, r.toFixed(1))));
  return [h('p', {}, wallWords(d)), h('div', { className: 'ds-pts' }, h('table', { className: 'ds-t' }, h('thead', {}, h('tr', {}, ...['Point', 'Distance', 'Radius'].map((t) => h('th', { scope: 'col', className: 'n' }, t)))), h('tbody', {}, ...rows)))];
}
// ---- the pages ----
const table = (rows: Fact[], cls = '') => h('table', { className: `ds-t ${cls}` }, h('tbody', {}, ...rows.map((r) => h('tr', {}, h('th', { scope: 'row' }, r.label), h('td', { className: 'n' }, r.v), h('td', {}, r.unit)))));
/** A table in two halves, side by side. */
const pair = (rows: Fact[]) => { const n = Math.ceil(rows.length / 2); return h('div', { className: 'ds-half' }, table(rows.slice(0, n)), table(rows.slice(n))); };
const mass = kg, part = (title: string, ...kids: (Node | string)[]) => h('section', {}, h('h4', {}, title), ...kids);
/** What the head and the title block say. */
export interface Head { company: Company | null; trade: string; name: string; order: string; title: string; day: string }

/** The two pages. Built anew for each copy, because a logo has clip paths with names of their own. `tall`: the height of the diagrams, tenths of a millimetre. */
export function pagesOf(d: MotorDesign, s: Sheet, head: Head, tall = 440): HTMLElement[] {
  const q = drawingOf(d), c = head.company, name = head.name || 'Solid rocket motor', owner = c?.name || UNNAMED, mark = () => (c?.name ? [logo(c.mark, 36, '#ffffff')] : []), own = () => (c?.name ? named(c.name, c.mark) : owner);
  const top = (small: boolean) => h('div', { className: small ? 'ds-head small' : 'ds-head' }, ...mark(), h('div', {}, h('b', {}, own()), ...(small ? [] : [h('span', {}, head.trade)])), h('div', { className: 'ds-name' }, h('h3', {}, h('bdi', {}, name)), h('span', {}, small ? 'Data sheet, continued' : `Data sheet, ${head.day}`)));
  const cell = (label: string, ...v: (Node | string)[]) => h('div', {}, h('small', {}, label), h('span', {}, ...v));
  const block = (n: number) => h('div', { className: 'ds-block' }, cell('Owner', ...mark(), own()), cell('Title', h('bdi', {}, name)), cell('Document', 'Data sheet'), cell('Sheet', `${n} of 2`), cell('Status', s.status), cell('Contract', head.order), cell('Date', head.day), cell('Scale', `1:${n > 1 ? cutScale(d, q) : q.scale}`), h('p', {}, 'Made with the Rocket Engineer Simulator, rocketengdatabase.com/game'), h('p', {}, 'Dimensions in mm. Do not scale the print.'));
  const page = (n: number, ...kids: (Node | string)[]) => h('article', { className: 'ds', 'aria-label': `Data sheet, sheet ${n} of 2` }, h('div', {}, ...kids, block(n)));
  const temps = s.runs.map((r) => degrees(r.tempC)), key = s.runs.length < 2 ? [] : [h('p', { className: 'ds-key' }, ...s.runs.map((r) => h('span', {}, svg('svg', { viewBox: '0 0 110 20', 'aria-hidden': 'true' }, svg('path', { d: 'M0 10H110', class: 'ds-l', ...dash(r) })), degrees(r.tempC))))];
  const cutsAt = q.cuts.map((v) => `${v.name}–${v.name}`).join(' and ');
  return [
    page(1, top(false), h('p', { className: 'ds-about' }, s.about),
      h('figure', { className: 'ds-draw' }, section(q, `Section of the motor along its axis, 1:${q.scale}. ${s.sizes.slice(0, 4).map((v) => `${v.label} ${v.v} ${v.unit}`).join(', ')}.`), h('figcaption', {}, `Section along the axis, 1:${q.scale}. The numbers in circles are those of the list of parts on sheet 2, where ${cutsAt} ${q.cuts.length > 1 ? 'are' : 'is'} drawn as well.${q.gone ? ` The break leaves out ${Math.round(q.gone)} mm of the charge.` : ''}`)),
      h('div', { className: 'ds-two' }, part('Dimensions and mass', table(s.sizes)), part('Performance at sea level', h('table', { className: 'ds-t run' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Motor fired at'), h('th', { scope: 'col' }, h('span', { className: 'sr' }, 'Unit')), ...temps.map((t) => h('th', { scope: 'col', className: 'n' }, t)))), h('tbody', {}, ...s.table.map((r) => h('tr', {}, h('th', { scope: 'row' }, r.label), h('td', {}, r.unit), ...r.v.map((v) => h('td', { className: 'n' }, v)))))),
        h('p', {}, 'Action time: while the pressure is above a tenth of its peak. Burn time: until the knee of the trace. Mean values are over the action time.'), ...s.said.map((t) => h('p', {}, minus(t))))),
      h('div', { className: 'ds-plots' }, h('div', {}, h('h4', {}, `Pressure and thrust against time${s.runs.length < 2 ? ` at ${temps[0]}` : ''}`), ...key), plot(s.runs, 'p', 'Pressure', 'MPa', tall), plot(s.runs, 'F', 'Thrust', 'kN', tall))),
    page(2, top(true),
      h('div', { className: 'ds-parts' }, part('Parts, materials and mass', h('table', { className: 'ds-t items' }, h('thead', {}, h('tr', {}, ...[['No.', 'n'], ['Part', ''], ['Material', ''], ['Size and making', ''], ['kg', 'n'], ['Share', 'n']].map(([t, k]) => h('th', { scope: 'col', className: k }, t)))), h('tbody', {}, ...s.items.map((r) => h('tr', {}, h('td', { className: 'n' }, String(r.no)), h('th', { scope: 'row' }, r.name), h('td', {}, r.stuff), h('td', {}, r.how), h('td', { className: 'n' }, mass(r.kg)), h('td', { className: 'n' }, r.share < 0.0005 ? '< 0.1%' : `${(100 * r.share).toFixed(1)}%`)))), h('tfoot', {}, h('tr', {}, h('td', {}), h('th', { scope: 'row' }, 'Motor, loaded'), h('td', {}), h('td', {}), h('td', { className: 'n' }, mass(s.mass.total)), h('td', { className: 'n' }, '100%'))))), cuts(d, q)),
      part('Making and inspection', h('dl', { className: 'ds-made' }, ...s.made.map((r) => h('div', {}, h('dt', {}, r.label), h('dd', {}, r.v))))),
      ...(s.batch ? [] : [part('Burn and propellant', pair(s.charge))]), // the lines of an order and a batch need the room
      ...(s.lines.length ? [part(`Requirements of the contract: ${s.status.toLowerCase()}`, h('table', { className: 'ds-t lines' }, h('thead', {}, h('tr', {}, ...[['Requirement', ''], ['Condition', ''], ['Limit', 'n'], ['This design', 'n'], ['Result', '']].map(([t, k]) => h('th', { scope: 'col', className: k }, t)))), h('tbody', {}, ...s.lines.map((l) => h('tr', { className: l.pass === false ? 'fail' : '' }, h('th', { scope: 'row' }, l.id ? `${l.id} ${l.label}` : l.label), h('td', {}, l.when), h('td', { className: 'n' }, l.limit), h('td', { className: 'n' }, l.value), h('td', {}, l.pass === null ? 'not checked' : l.pass ? 'pass' : 'FAIL'))))))] : []),
      ...(s.strength.length ? [part('Strength and heat, fired at the hottest temperature', pair(s.strength))] : []),
      ...(s.batch ? [part('The batch', h('p', {}, `${s.batch.said} ${s.batch.shown}`), ...(s.batch.rows.length ? [h('table', { className: 'ds-t batch' }, h('thead', {}, h('tr', {}, ...[['From the firings', ''], ['', ''], [`At ${degrees(s.batch.at)}`, 'n'], ['Change for each K, %', 'n'], ['Scatter of one motor (one sigma), %', 'n']].map(([t, k]) => h('th', { scope: 'col', className: k }, t)))), h('tbody', {}, ...s.batch.rows.map((r) => h('tr', {}, h('th', { scope: 'row' }, r.label), h('td', {}, r.unit), h('td', { className: 'n' }, r.at), h('td', { className: 'n' }, r.perK), h('td', { className: 'n' }, r.scatter)))))] : []))] : []),
      part('Notes', h('ol', { className: 'ds-notes' }, ...[...s.notes, ...s.left].map((t) => h('li', {}, minus(t)))))),
  ];
}

export function makeSheet(hooks: SheetHooks) {
  if (!document.getElementById('datasheet')) document.body.append(h('dialog', { id: 'datasheet', className: 'win' }));
  const win = makeWindow('datasheet', 'Data sheet'), view = win.body; let zoom: Zoom = 'width', told = document.title, was: HTMLElement | null = null;
  const print = h('button', { type: 'button', className: 'main', textContent: 'Print or save as PDF', onclick: () => window.print() }), named_ = h('button', { type: 'button', onclick: () => firm().edit(() => { if (win.box.open) { fill(); scale(); } }) });
  const size = h('div', { className: 'seg', role: 'group', 'aria-label': 'Size of the preview' }, ...ZOOMS.map(([k, name]) => h('button', { type: 'button', textContent: name, 'data-k': k, onclick: () => { zoom = k; scale(); } }))), hint = h('p', { className: 'hint' }, 'In the print window choose A4 and a scale of 100%. “Save as PDF” there keeps it as a file.');
  win.top.append(h('div', { className: 'ds-bar' }, print, named_, size, hint)); view.tabIndex = 0; view.setAttribute('role', 'region'); view.setAttribute('aria-label', 'The two pages'); // the keyboard scrolls a region that can have the focus
  /** The size of a millimetre on the screen. */
  const scale = () => { const w = view.clientWidth - 24, tall = view.clientHeight - 24, u = zoom === 'true' ? TRUE : zoom === 'page' ? Math.min(w / W, tall / H) : Math.min(w / W, 5); view.style.setProperty('--z', String(+Math.max(1, u).toFixed(4))); for (const b of size.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.k === zoom)); };
  const drop = () => { document.getElementById('paper')?.remove(); document.getElementById('ds-page')?.remove(); document.documentElement.classList.remove('has-sheet'); document.title = told; };
  const fill = () => {
    const a = hooks.now(), s = sheetOf(a), c = firm().company, o = a.order, head: Head = { company: c, trade: hooks.growth().trade, name: a.d.name ?? '', order: a.sandbox ? 'Sandbox' : `${o.code}, ${o.title}`, title: o.title, day: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) };
    // the diagrams take the room that the drawing and the tables leave on the first page, less 5 mm for a printer that breaks a line of text elsewhere
    const show = (tall?: number) => view.replaceChildren(h('div', { className: 'ds-view' }, ...pagesOf(a.d, s, head, tall).map((p) => h('div', {}, p)))); let tall = 440; view.style.setProperty('--z', String(LAID)); show(tall);
    const foot = view.querySelector<HTMLElement>('.ds-block')!, last = foot.previousElementSibling as HTMLElement; tall = Math.round(Math.max(330, Math.min(760, tall + 10 * ((foot.offsetTop - last.offsetTop - last.offsetHeight) / LAID - 5)))); show(tall); named_.textContent = c?.name ? 'Name and logo' : 'Name your company'; drop();
    // the copy for the printer. The size of the paper is only set while there is one
    document.body.append(h('div', { id: 'paper', 'aria-hidden': 'true' }, ...pagesOf(a.d, s, head, tall))); document.head.append(h('style', { id: 'ds-page', textContent: '@page { size: A4 portrait; margin: 0; }' })); document.documentElement.classList.add('has-sheet'); document.title = ['Data sheet', c?.name, a.d.name || (a.sandbox ? 'motor' : `contract ${o.code}`)].filter(Boolean).join(' '); // the name of the file that the browser offers
  };
  win.box.addEventListener('close', () => { if (win.box.open) return; drop(); view.replaceChildren(); if (was?.isConnected) was.focus({ preventScroll: true }); }); addEventListener('resize', () => { if (win.box.open) scale(); });
  return {
    open() { was = document.activeElement as HTMLElement; told = document.title; if (phone() && zoom === 'width') zoom = 'true'; win.open(); fill(); scale(); print.focus({ preventScroll: true }); },
    get isOpen() { return win.box.open; },
  };
}
