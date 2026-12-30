// The window with the full results: every number with its meaning and its working, where the specific impulse goes, what a
// small change of each size would do, and saved designs side by side.
import { CONTRACT, caseLimit, type Order } from '../lib/game/contract.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';
import { heldOf, losses, resultsOf, shownRows, whatIfSteps, type Change, type Effect, type Of } from '../lib/game/results.ts';
import { withSure } from '../lib/game/sure.ts';
import { termsOf } from '../lib/game/making.ts';
import { minus } from '../lib/game/words.ts';
import { ribbon } from './ribbon.ts';
import { throatChart } from './throatchart.ts';
import { h, svg } from './dom.ts';
import { rich, term } from './words.ts';
import { RIG, reportRows } from '../lib/game/record.ts';
import type { HotWall } from '../lib/game/hotwall.ts';
import { explained, marksOf, pathOf, spanOf, whyApart, windowOf, type Look, type Stand } from './trace.ts';
import { checkKey, chiefKey, makeCompare, type CompareHooks } from './compare.ts';
import { makeOverTemp } from './overtemp.ts';
import { apartOf, type Apart } from '../lib/game/apart.ts';
import { QUANTITIES } from '../lib/game/sweep.ts';
import { calculatorFor, fileName, resultFile, warmFile, type Source } from '../lib/game/files.ts';
import { saveFile } from './savefile.ts';
import type { Shelf } from './saved.ts';
import { phone } from './size.ts';
import { firm } from './company.ts';

export type Tab = 'test' | 'results' | 'temps' | 'losses' | 'what' | 'compare';
/** `plan` and `taken`: the record of the drawn motor, and that of the firing on the stand if there is one. `outside`: MPa. `motor`: which one it was. `src`: the same for a file, and `no` its number in the batch or 0. `burn`: what the heat did to its case. */
export interface Now extends Of { when: string; sandbox: boolean; checked: boolean; called: boolean; /** The batch of the order has not been fired, so what is wrong with a motor is not told yet. */ sealed?: boolean; // called: the first firing has locked the call, or there is none
  mass: Record<string, number>; plan: Stand; taken: Stand | null; outside: number; motor: string; save(): void; src: Source; no: number; burn: HotWall | null }
export interface ReportHooks { site: string; now(): Now; /** The data sheet, in a window of its own. */ sheet(): void; load(d: MotorDesign, head: string): void; delivered: CompareHooks['delivered']; chiefs: CompareHooks['chiefs']; beside: CompareHooks['beside']; checks?: CompareHooks['checks']; /** The shelf of saved designs. */ shelfOpen?(): void; pinned(p: { name: string; f: Firing } | null): void; shelf: Shelf }

const TABS: [Tab, string][] = [['test', 'Test report'], ['results', 'Results'], ['temps', 'Temperature'], ['losses', 'Losses'], ['what', 'What if'], ['compare', 'Compare']];

/** A window over the page: a title, a close button and a body. Escape and a click outside close it. */
export function makeWindow(id: string, title: string) {
  const box = document.getElementById(id) as HTMLDialogElement, body = h('div', { className: 'win-b' }), top = h('div', { className: 'win-x' });
  box.setAttribute('aria-labelledby', `${id}-t`); box.append(h('div', { className: 'win-t' }, h('h2', { id: `${id}-t` }, title), h('button', { type: 'button', className: 'quiet', textContent: 'Close', onclick: () => box.close() })), top, body);
  let from: EventTarget | null = null; box.addEventListener('pointerdown', (e) => { from = e.target; }); box.addEventListener('click', (e) => { if (e.target === box && from === box) box.close(); }); // not when a text was selected and the pointer left the window
  return { box, body, top, open: () => { if (!box.open) box.showModal(); body.scrollTop = 0; }, close: () => box.close() };
}

export function makeReport(hooks: ReportHooks) {
  const win = makeWindow('report', 'Full results'); let tab: Tab = 'results', job = 0, page: Tab | null = null, known: { d: MotorDesign; sandbox: boolean; by: number; o: Order; rows: Change[] } | null = null, by = 0.05, terms: Order = CONTRACT; // terms: whose temperatures and limits count
  const link = (p: string) => h('a', { href: `${hooks.site}${p}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page');

  const rowsOf = (n: Now) => { const hide = !n.sandbox && !n.checked; return withSure(shownRows(resultsOf({ ...n, report: n.plan.report, read: undefined } as Of).filter((r) => !['Test report', 'The stand and the chamber'].includes(r.group)), hide), n, hide); }; // the readings of the stand have a sheet of their own
  /** Everything on these pages in one file for a spreadsheet, as they show it now. The steps from the prediction to the reading take a moment. */
  const table = (n: Now) => { const name = 'Save the table', b = h('button', { type: 'button', textContent: name, title: 'A CSV file for a spreadsheet: the design, the conditions and every result with its meaning', onclick: () => { if (b.textContent !== name) return; b.textContent = 'Working it out…'; partOf(n, () => true, (a) => { saveFile(fileName(n.src, `${n.no ? `No${n.no}_` : ''}results`, n.src.tempC), resultFile(n.src, [...rowsOf(n), ...reportRows(n.plan.report, n.taken?.report)], a, n.when)); b.textContent = 'Saved'; setTimeout(() => (b.textContent = name), 2500); }); } }); return b; };
  const results = (n: Now) => {
    const rows = rowsOf(n), groups = [...new Set(rows.map((r) => r.group))], bad = rows.filter((r) => r.mark === 'bad' || r.mark === 'warn');
    const text = () => [`${n.d.name ?? 'Motor'}: ${n.when}`, ...rows.map((r) => `${r.label}: ${r.value}`)].join('\n'), copy = h('button', { type: 'button', textContent: 'Copy as text', onclick: async () => { try { await navigator.clipboard.writeText(text()); copy.textContent = 'Copied'; } catch { prompt('Copy these results', text()); } setTimeout(() => (copy.textContent = 'Copy as text'), 2500); } });
    const all = h('button', { type: 'button', textContent: 'Open all', onclick: () => { const v = all.textContent === 'Open all'; for (const d of win.body.querySelectorAll('details')) d.open = v; all.textContent = v ? 'Close all' : 'Open all'; } });
    win.body.append(h('div', { className: 'lead' }, h('p', {}, `${n.when}${n.taken ? ', as the model has it. What the gauges read is in the test report' : ''}. Open a line to see what it means and how it is worked out.${rows.some((r) => r.hidden) ? ' In a contract the margins show once you have checked the design.' : bad.length ? ` ${bad.length === 1 ? 'One line needs' : `${bad.length} lines need`} attention.` : ''}`), h('div', { className: 'row end' }, h('button', { type: 'button', id: 'b-data', textContent: 'Data sheet', title: 'Two pages to print, or to keep as a PDF', onclick: hooks.sheet }), table(n), all, copy)),
      h('div', { className: 'groups' }, ...groups.map((g) => h('section', {}, h('h3', {}, g), h('div', { className: 'checks' }, ...rows.filter((r) => r.group === g).map((r) => h('details', { className: r.mark === 'note' ? '' : (r.mark ?? ''), 'data-row': r.key, open: r.mark === 'bad' || r.mark === 'warn' || r === rows[0] },
        h('summary', {}, h('span', { className: 'ck', textContent: r.mark === 'ok' ? '✓' : r.mark === 'bad' ? '✕' : r.mark === 'warn' ? '!' : '', ...(r.mark === 'ok' || r.mark === 'bad' || r.mark === 'warn' ? { role: 'img', 'aria-label': r.mark === 'ok' ? 'good' : 'needs attention' } : {}) }), h('span', {}, r.label), h('span', { className: 'n' }, minus(r.sure?.[0] ?? r.value), ...(r.sure ? [h('small', {}, r.sure[1])] : []))), ...(r.hidden ? [h('p', {}, 'Check the design first.')] : [h('p', { className: 'say' }, ...rich(r.say)), ...r.how.map((w) => h('p', {}, ...rich(minus(w)))), ...(r.key === 'wear' ? [throatChart(n.d, heldOf(n), phone() ? 360 : 520)?.el ?? ''] : [])]), link(r.page))))))));
  };

  // ---- the test report: a sheet of paper ----
  /** One trace of the record: the measured line, the drawn one over it, and the marks. */
  const trace = (n: Now, look: Look, W: number, H: number) => {
    const m = n.taken, at = windowOf(look, m ?? n.plan); if (!at) return null; const [a, b] = at, l = 42, r = 12, top = 14, y1 = H - 22, all = [...(m ? [m.record] : []), n.plan.record], [lo0, hi0] = spanOf(all.map((q) => ({ t: q.t, v: q.p })), a, b), room = hi0 - lo0 || 1, lo = look === 'main' ? lo0 - 0.15 * room : 0, hi = hi0 + (look === 'main' ? 0.15 * room : 0.12 * hi0);
    const X = (t: number) => l + ((W - l - r) * (t - a)) / (b - a || 1), Y = (v: number) => y1 - ((y1 - top) * (v - lo)) / (hi - lo || 1), raw = (hi - lo) / 4, e = 10 ** Math.floor(Math.log10(raw)), step = (raw / e < 1.5 ? 1 : raw / e < 3.5 ? 2 : raw / e < 7.5 ? 5 : 10) * e, kids: Node[] = [], id = `paper-${look}`, k = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    kids.push(svg('clipPath', { id }, svg('rect', { x: l, y: top - 2, width: W - l - r, height: y1 - top + 2 }))); for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi; v += step) kids.push(svg('line', { x1: l, x2: W - r, y1: Y(v), y2: Y(v), class: 'grid' }), svg('text', { x: l - 5, y: Y(v) + 4, 'text-anchor': 'end' }, v.toFixed(k)));
    const tr = (b - a) / (W < 500 ? 3 : 7), te = 10 ** Math.floor(Math.log10(tr)), ts = (tr / te < 1.5 ? 1 : tr / te < 3.5 ? 2 : tr / te < 7.5 ? 5 : 10) * te, tk = Math.max(0, -Math.floor(Math.log10(ts) + 1e-9)), marks: number[] = []; for (let v = Math.ceil(a / ts - 1e-9) * ts; v <= b + 1e-9; v += ts) marks.push(v); marks.forEach((v, i) => kids.push(svg('line', { x1: X(v), x2: X(v), y1, y2: y1 + 4, class: 'axis' }), svg('text', { x: X(v), y: H - 5, 'text-anchor': 'middle' }, `${v.toFixed(tk)}${i === marks.length - 1 ? ' s' : ''}`)));
    if (m) kids.push(svg('path', { d: pathOf(m.record.t, m.record.p, X, Y, a, b), class: 'live raw', 'clip-path': `url(#${id})` })); kids.push(svg('path', { d: pathOf(n.plan.record.t, n.plan.record.p, X, Y, a, b), class: 'cond', 'clip-path': `url(#${id})` }));
    if (look === 'whole') for (const q of marksOf((m ?? n.plan).report, X, Y, [l, W - r, top, y1], a, b)) { if (q.d) kids.push(svg('path', { d: q.d, class: q.cls, 'clip-path': `url(#${id})` })); if (q.at) kids.push(svg('circle', { cx: q.at[0], cy: q.at[1], r: 3, class: q.cls }), svg('text', { x: q.at[0] + (q.end === 'end' ? -7 : 7), y: q.at[1] + (q.end === 'end' ? 13 : -6), 'text-anchor': q.end ?? 'start', class: 'mk-n' }, q.text!)); }
    kids.push(svg('path', { d: `M${l} ${top}V${y1}H${W - r}`, class: 'axis' })); return svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Pressure against time, ${look}` }, ...kids);
  };
  // ---- predicted against measured: a step for each reason ----
  const parted = new WeakMap<Stand, Apart>(), closed = new WeakMap<Stand, Apart>(); // closed: before the batch is fired
  /** Works them out one firing at a time while `alive` says so, or takes them from the last time. Null if there is no whole firing to compare. */
  const partOf = (n: Now, alive: () => boolean, done: (a: Apart | null) => void) => {
    const m = n.taken; if (!m || !n.cond || n.f.burst || m.report.burst) return done(null); const kept = n.sealed ? closed : parted, had = kept.get(m); if (had) return done(had);
    const work = apartOf(n.d, n.bb, n.f, n.cond, m.report, n.sealed), next = () => { if (!alive()) return; const r = work.next(); if (!r.done) return void setTimeout(next); if (r.value) kept.set(m, r.value); done(r.value); }; setTimeout(next);
  };
  const tight = (s: string) => s.replace(/ (°C)/g, '\u00a0$1').replace(/± /g, '±\u00a0'); // no break between a number and its unit, or between ± and its value
  const steps = (n: Now): HTMLElement[] => {
    const m = n.taken; if (!m || !n.cond || n.f.burst || m.report.burst) return []; const box = h('section', { className: 'ap' }, h('h3', {}, 'Predicted against measured'), h('p', { className: 'hint', role: 'status' }, 'Working it out…')), mine = job;
    const show = (a: Apart) => box.replaceChildren(h('h3', {}, 'Predicted against measured'), h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'From the prediction to the reading'), ...QUANTITIES.map((q) => h('th', { scope: 'col' }, q.name, h('small', {}, q.unit))))), h('tbody', {}, ...a.lines.flatMap((l) => [h('tr', { className: l.value ? 'v' : '' }, h('th', { scope: 'row' }, tight(l.label), h('small', {}, l.why)), ...QUANTITIES.map((q) => h('td', { className: 'n' }, tight(l.text[q.key])))), h('tr', { className: 'why' }, h('td', { colSpan: 1 + QUANTITIES.length }, l.why))]))), ...a.notes.map((t) => h('p', { className: 'hint' }, t))); // on a phone the reason has a line of its own, and elsewhere it stands under the name
    partOf(n, () => mine === job && win.box.open, (a) => { if (a) show(a); }); return [box];
  };
  const deg = (v: number) => minus(`${v} °C`), air = (p: number) => (p < 0.01 ? `${(1000 * p).toFixed(p < 0.001 ? 2 : 1)} kPa` : `${p.toFixed(3)} MPa`);
  const test = (n: Now) => {
    const m = n.taken, r = m?.record ?? n.plan.record, q = m?.report ?? n.plan.report, rows = reportRows(n.plan.report, m?.report), groups = [...new Set(rows.map((v) => v.group))], fact = (a: string, b: string, ...more: Node[]) => h('div', {}, h('dt', {}, a), h('dd', {}, b, ...more)), off = rows.filter((v) => v.mark === 'note');
    const text = () => [`${firm().name ? `${firm().name}. ` : ''}Test report, ${n.d.name ?? 'motor'}: ${n.when}`, ...rows.map((v) => `${v.label}: ${m ? `measured ${v.measured}, ` : ''}predicted ${v.predicted}`)].join('\n'), copy = h('button', { type: 'button', textContent: 'Copy as text', onclick: async () => { try { await navigator.clipboard.writeText(text()); copy.textContent = 'Copied'; } catch { prompt('Copy this report', text()); } setTimeout(() => (copy.textContent = 'Copy as text'), 2500); } });
    const near = (['rise', 'main', 'tail'] as Look[]).map((k) => [k, trace(n, k, 300, 150)] as const).filter((v): v is [Look, SVGSVGElement] => !!v[1]), pc = (v: number) => `${(100 * v).toFixed(1)}%`;
    win.body.append(h('article', { className: 'sheet test' }, ...[firm().letterhead()].filter((e) => e !== null), h('div', { className: 'num' }, h('span', {}, m ? 'Test report: static firing' : 'Test report: predicted, not yet fired'), h('span', {}, n.sandbox ? 'Sandbox' : `Contract ${n.order?.code ?? ''}`)),
      h('dl', { className: 'facts' }, fact('Motor', n.d.name ?? 'No name', h('small', {}, n.motor)), fact('Conditioned to', deg(m ? n.f.tempC : 20)), fact('Outside pressure', air(n.outside)), fact('Propellant', `${q.mp.v.toFixed(q.mp.v < 10 ? 3 : 2)} kg`), fact('Throat', `${q.dPre.v.toFixed(2)} mm`)),
      ...(q.burst ? [h('p', { className: 'lost' }, `The case burst at ${q.burst.t.toFixed(2)} s, at ${q.burst.p.toFixed(1)} MPa. The record ends there, so most lines have no answer.`)] : n.burn?.lost?.how === 'through' ? [h('p', { className: 'lost' }, `The case burned through at ${n.burn.lost.t.toFixed(1)} s. From there on the numbers are those of a case that had held.`)] : []),
      h('figure', {}, h('figcaption', {}, h('b', {}, 'Pressure at the front of the charge, MPa'), ...(m ? [h('span', { className: 'k live' }, 'Measured')] : []), h('span', { className: 'k cond' }, 'Predicted')), trace(n, 'whole', phone() ? 340 : 900, phone() ? 220 : 260)!, h('ol', { className: 'marks' }, ...explained(q).map(([c, name, says]) => h('li', {}, h('b', { className: 'n' }, c), h('span', {}, h('b', {}, name), ` ${says}`))))),
      ...(m ? [h('div', { className: 'near' }, ...near.map(([k, pic]) => h('figure', {}, pic, h('p', {}, whyApart(k, m, n.plan))))), ...[ribbon(n.d, n.f, m, n.outside, phone() ? 340 : 900, phone() ? 200 : 230, n.sandbox)].filter((e) => e !== null)] : [h('p', { className: 'hint' }, 'Fire the motor on the range, and the measured trace and its column appear here.')]),
      ...steps(n),
      ...groups.map((g) => h('section', {}, h('h3', {}, g === 'Test report' ? 'Results' : g), h('table', { className: 'twin' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Quantity'), h('th', { scope: 'col' }, 'Predicted'), h('th', { scope: 'col' }, 'Measured'))), h('tbody', {}, ...rows.filter((v) => v.group === g).map((v) => h('tr', { className: v.mark === 'note' ? 'off' : '' }, h('th', { scope: 'row' }, ...term(v.label, v.say)), h('td', { className: 'n' }, v.predicted), h('td', { className: 'n' }, v.measured))))))),
      ...(m ? [h('p', { className: 'hint' }, `The ± are two standard deviations of the measurement, and for the burn time how far the knee may lie off. ${off.length ? `${off.length === 1 ? 'One line is' : `${off.length} lines are`} shaded: there the measurement lies further from the prediction than its ±. Good gauges do that in about 1 report in 5, and then every line that comes from that gauge is off.${m.drawn ? '' : ' Or the motor is not quite as drawn.'}` : 'No line lies further from the prediction than its ±.'}`)] : []),
      h('section', {}, h('h3', {}, 'The instruments'), h('dl', { className: 'facts' }, fact('Pressure gauge', `up to ${r.range.p} MPa`, h('small', {}, `calibration ±${pc(2 * RIG.uP)}`)), fact('Load cell', `up to ${r.range.F} kN`, h('small', {}, `calibration ±${pc(2 * RIG.uF)}`)), fact('Readings', `${r.hz.toLocaleString('en-GB')} a second`, h('small', {}, `noise ${(100 * RIG.noise).toFixed(2)}% of the range, a game value`)), fact('Scale', `±${(1000 * q.weigh).toFixed(0)} g`, h('small', {}, 'the motor before and after')), fact('Throat gauge', `±${(2 * RIG.uThroat).toFixed(2)} mm`, h('small', {}, 'before and after')))),
      h('section', {}, h('h3', {}, 'What these numbers do not prove'), h('p', {}, 'One firing shows that one motor worked once, at one temperature. It does not show how much motors differ, what happens on the coldest and the hottest day, or how close the case was to its limit. It says nothing about age, transport or a rough ride. The ± is the error of the measurement and not the scatter between motors. The stand and the prediction here come from the same model, so their agreement does not show that the model is right.')),
      h('details', { className: 'about' }, h('summary', {}, 'How each number is worked out'), h('dl', { className: 'how' }, ...rows.flatMap((v) => [h('dt', {}, v.label), ...v.how.map((w) => h('dd', {}, ...rich(minus(w))))]))),
      h('div', { className: 'row acts' }, ...(m ? [h('button', { type: 'button', className: 'main', textContent: 'Save the trace', title: 'A CSV file that the firing calculator of the site can read', onclick: () => n.save() })] : []), table(n), copy), h('p', { className: 'hint' }, ...(m ? ['The trace has the design, the conditions and the units at its top. Paste it into the ', h('a', { href: calculatorFor(n.src, m.record, m.report), target: '_blank', rel: 'noopener' }, 'firing calculator'), ' of the site, and it works out the same numbers: this link opens it with the sizes of the motor filled in. '] : []), 'The table has every result with its meaning, for a spreadsheet. The files have a decimal point, and commas between the columns.')));
  };

  const lost = (n: Now) => {
    // Typed here with the outside pressure, because losses() of the library takes it only once the physics of this round is merged; until then it is ignored.
    const lossesOf: (d: MotorDesign, f: Firing, outside?: number) => ReturnType<typeof losses> = losses, l = lossesOf(n.d, heldOf(n), n.outside), all = l.ideal - l.real, top = Math.max(1, ...l.steps.map((s) => s.isp)), b = n.f.burst;
    if (b) win.body.append(h('p', {}, h('b', {}, b.t < 0.05 ? 'It failed before it made any impulse. ' : `The case burst at ${b.t.toFixed(1)} s. `), 'These are the losses of the same firing if the case had held.'));
    if (!(l.real > 0)) return void win.body.append(h('p', {}, `${n.when}. This motor makes no thrust: its pressure stays too low, so there is no specific impulse to lose.`), link('motor/nozzle'));
    win.body.append(h('p', {}, `${n.when}. A perfect nozzle at the peak pressure would give this propellant `, h('b', {}, `${l.ideal.toFixed(0)} s`), ' of specific impulse. This motor makes ', h('b', {}, `${l.real.toFixed(0)} s`), `, so ${((100 * all) / l.ideal).toFixed(1)}% is lost. Here is where it goes.`),
      h('ul', { className: 'bars' }, ...[...l.steps].sort((a, b) => b.isp - a.isp).map((s) => { const bar = h('i'); bar.style.width = `${Math.max(0, (100 * s.isp) / top)}%`; return h('li', { title: `${s.label}: ${s.isp.toFixed(1)} s, ${((100 * s.isp) / l.ideal).toFixed(1)}% of the ideal` }, h('b', {}, s.label), h('span', { className: 'n' }, `${Math.max(0, s.isp).toFixed(1)} s`), h('div', {}, bar), h('p', {}, s.say)); })),
      h('p', { className: 'hint' }, 'Left out here: heat lost to the walls. A real motor loses a little more to that.'),      link('motor/nozzle'));
  };

  const COLS: [Effect, string, string][] = [['peak', 'Peak pressure', '%'], ['impulse', 'Impulse', '%'], ['mass', 'Mass', '%'], ['time', 'Action time', '%'], ['burst', 'Burst factor', '%'], ['bond', 'Case temperature', ' °C'], ['port', 'Port ÷ throat', '%']];
  const what = (n: Now) => {
    const table = h('table', { className: 'what' }), note = h('p', { className: 'hint', role: 'status' }, 'Working it out…'), mine = ++job;
    const pick = h('div', { className: 'seg what-by', role: 'group', 'aria-label': 'Size of the change' }, ...([[0.05, '+5%'], [-0.05, '−5%']] as const).map(([v, t]) => h('button', { type: 'button', textContent: t, 'aria-pressed': String(v === by), onclick: () => { by = v; paint(); (win.body.querySelector('.what-by [aria-pressed=true]') as HTMLElement | null)?.focus(); } }))), hide = !n.sandbox && !n.checked;
    win.body.append(h('p', {}, `Each line makes one size 5% ${by > 0 ? 'larger' : 'smaller'}, keeps the rest, and fires the motor again at 20 °C. The largest changes show what matters most. The burst factor is always that of the hot motor.`), pick, table, note);
    const show = (rows: Change[]) => {
      const size = (r: Change, k: Effect) => (Number.isFinite(r[k]) ? Math.abs(r[k]) : 0), tops = (k: Effect) => Math.max(5, ...rows.flatMap((r) => (k === 'bond' ? [size(r, k)] : COLS.map(([q]) => (q === 'bond' ? 0 : size(r, q)))))), marks = hide ? [] : rows.flatMap((r) => Object.values(r.limit));
      note.replaceChildren(h('span', { className: 'up' }, 'more'), h('span', { className: 'dn' }, 'less'), ` The mass is that of the whole loaded motor, as drawn.${marks.includes('breaks') ? ' “Too far”: the change would break a limit that this motor meets now.' : ''}${marks.includes('meets') ? ' “Meets it”: the change would meet a limit that this motor misses now.' : ''}${hide ? ' Check the design to see here which changes would break a limit.' : ` Limits: burst factor ${terms.burstFactor}, port ÷ throat 2, case ${caseLimit(n.d, terms)} °C${n.sandbox ? '' : `, and ${terms.impulse / 1e3} kN·s, cold and hot`}.`}`);
      table.replaceChildren(h('tr', {}, h('th', {}, 'Change'), ...COLS.map(([, t]) => h('th', {}, t))), ...rows.map((r) => h('tr', {}, h('td', {}, r.label, h('small', {}, minus(`${r.from} → ${r.to}`))), ...COLS.map(([k, t, unit]) => {
        const v = r[k], none = !Number.isFinite(v), dp = k === 'bond' ? 0 : 1, flat = !none && Math.abs(v) < 0.5 / 10 ** dp, said = none ? '–' : flat ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(dp)}${unit}`, bar = h('i', { className: v > 0 ? 'up' : 'dn' }), lim = hide ? undefined : r.limit[k]; bar.style.width = `${(50 * size(r, k)) / tops(k)}%`; bar.style[v > 0 ? 'left' : 'right'] = '50%';
        const cell = h('td', { className: 'n', title: `${r.label}, ${r.from} to ${r.to}: ${t.toLowerCase()} ${none ? 'cannot be compared' : flat ? 'no change' : said}${lim ? (lim === 'breaks' ? ', and that breaks a limit' : ', and that meets the limit') : ''}` }, said, h('div', {}, ...(flat || none ? [] : [bar])), ...(lim ? [h('small', { className: lim === 'breaks' ? 'lim' : 'lim met' }, lim === 'breaks' ? 'Too far' : 'Meets it')] : [])); cell.dataset.t = k === 'bond' ? 'Case temp.' : t; return cell; }))));
    };
    if (known?.d === n.d && known.sandbox === n.sandbox && known.by === by && known.o === terms) return show(known.rows);
    const steps = whatIfSteps(n.d, n.sandbox, 20, by, terms), rows: Change[] = [], next = () => { if (mine !== job || !win.box.open) return; rows.push(steps[rows.length]()); if (rows.length < steps.length) setTimeout(next); else { known = { d: n.d, sandbox: n.sandbox, by, o: terms, rows }; show(rows); } }; setTimeout(next);
  };

  // ---- the motor over temperature ----
  const warm = makeOverTemp(() => win.box.open && tab === 'temps', (steps) => { const { src } = hooks.now(); saveFile(fileName(src, 'temperature'), warmFile(src, steps)); }), temps = (n: Now) => warm.paint(win.body, { d: n.d, bb: n.bb, order: terms, sandbox: n.sandbox, checked: n.checked, called: n.called });

  // ---- saved designs ----
  const sides = makeCompare(win.body, { shelf: hooks.shelf, delivered: hooks.delivered, chiefs: hooks.chiefs, ...(hooks.checks ? { checks: hooks.checks } : {}), ...(hooks.shelfOpen ? { shelf_: () => { win.close(); hooks.shelfOpen!(); } } : {}), beside: (code) => { win.close(); hooks.beside(code); }, load: (d, head) => { win.close(); hooks.load(d, head); }, pinned: hooks.pinned }), compare = (n: Now) => sides.paint({ d: n.d, mass: n.mass, bb: n.bb, order: terms, terms: n.made?.t ?? termsOf(12), hide: !n.sandbox && !n.checked });

  const paint = () => {
    job++; const n = hooks.now(); terms = n.order ?? CONTRACT; sides.stop(); warm.stop(); const at = (document.activeElement as HTMLElement | null)?.dataset?.tab; if (tab !== 'compare' || page !== tab) win.body.replaceChildren(); page = tab; win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Pages' }, ...TABS.map(([k, t]) => { const b = h('button', { type: 'button', textContent: t, 'aria-pressed': String(k === tab), onclick: () => { tab = k; paint(); win.body.scrollTop = 0; } }); b.dataset.tab = k; return b; })));
    ({ test, results, temps, losses: lost, what, compare })[tab](n); if (at) win.top.querySelector<HTMLElement>(`[data-tab=${at}]`)?.focus();
  };
  return { pinned: (code: string) => sides.pinned(code && chiefKey(code)), /** Compare, with the motor of the chief engineer for this contract. */ withChief(code: string) { sides.only(chiefKey(code)); this.open('compare'); }, /** Compare, with the motor of an earlier check of this contract. */ withCheck(n: number) { sides.only(checkKey(n)); this.open('compare'); }, /** `row`: the line of the results to open there. */ open(t: Tab, row?: string) { tab = t; win.open(); paint(); const e = row && win.body.querySelector<HTMLDetailsElement>(`details[data-row=${row}]`); if (e) { e.open = true; e.scrollIntoView({ block: 'center' }); e.querySelector('summary')!.focus({ preventScroll: true }); } }, get isOpen() { return win.box.open; } };
}
