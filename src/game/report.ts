// The window with the full results: every number with its meaning and its working, where the specific impulse goes, what a
// small change of each size would do, and saved designs side by side.
import { CONTRACT, burnBackOf, caseLimit, review, type Order } from '../lib/game/contract.ts';
import { fire, metalOf, propOf, segmentsOf, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { action, heldOf, losses, resultsOf, whatIfSteps, type Change, type Effect, type Of, type Row } from '../lib/game/results.ts';
import { MOST_SAVED as MOST, freeName, readSaved, sameDesign, type Saved } from '../lib/game/link.ts';
import { madeBy, planOf, termsOf, type Terms } from '../lib/game/making.ts';
import { minus } from '../lib/game/words.ts';
import type { BurnBack } from '../lib/grain.ts';
import { h, morph } from './dom.ts';
import { rich, term } from './words.ts';
import { RIG, reportRows } from '../lib/game/record.ts';
import type { HotWall } from '../lib/game/hotwall.ts';
import { explained, marksOf, pathOf, spanOf, whyApart, windowOf, type Look, type Stand } from './trace.ts';
import { svg } from './board.ts';
import { phone } from './size.ts';

export type Tab = 'test' | 'results' | 'losses' | 'what' | 'compare';
/** `plan` and `taken`: the record of the drawn motor, and that of the firing on the stand if there is one. `outside`: MPa. `motor`: which one it was. `burn`: what the heat did to its case. */
export interface Now extends Of { when: string; sandbox: boolean; checked: boolean; mass: Record<string, number>; plan: Stand; taken: Stand | null; outside: number; motor: string; save(): void; burn: HotWall | null }
export interface ReportHooks { site: string; now(): Now; load(d: MotorDesign): void; pinned(p: { name: string; f: Firing } | null): void }

const KEY = 'refdb-motor-saved', TABS: [Tab, string][] = [['test', 'Test report'], ['results', 'Results'], ['losses', 'Losses'], ['what', 'What if'], ['compare', 'Compare']];
const sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);

/** A window over the page: a title, a close button and a body. Escape and a click outside close it. */
export function makeWindow(id: string, title: string) {
  const box = document.getElementById(id) as HTMLDialogElement, body = h('div', { className: 'win-b' }), top = h('div', { className: 'win-x' });
  box.setAttribute('aria-labelledby', `${id}-t`); box.append(h('div', { className: 'win-t' }, h('h2', { id: `${id}-t` }, title), h('button', { type: 'button', className: 'quiet', textContent: 'Close', onclick: () => box.close() })), top, body);
  let from: EventTarget | null = null; box.addEventListener('pointerdown', (e) => { from = e.target; }); box.addEventListener('click', (e) => { if (e.target === box && from === box) box.close(); }); // not when a text was selected and the pointer left the window
  return { box, body, top, open: () => { if (!box.open) box.showModal(); body.scrollTop = 0; }, close: () => box.close() };
}

export function makeReport(hooks: ReportHooks) {
  const win = makeWindow('report', 'Full results'); let tab: Tab = 'results', job = 0, pin: Saved | null = null, page: Tab | null = null, known: { d: MotorDesign; sandbox: boolean; by: number; o: Order; rows: Change[] } | null = null, by = 0.05, terms: Order = CONTRACT; // terms: whose temperatures and limits count
  const link = (p: string) => h('a', { href: `${hooks.site}${p}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page');
  // the list is read again before each change, because another tab may have changed it too
  let kept = true; const read = () => { try { return kept ? readSaved(localStorage.getItem(KEY)) : null; } catch { return null; } }; let saved = read() ?? [];
  const change = (to: (all: Saved[]) => Saved[]) => { saved = to(read() ?? saved).slice(0, MOST); try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { kept = false; /* private window: the list lives as long as the page */ } };
  addEventListener('storage', (e) => { if (e.key !== KEY) return; saved = readSaved(e.newValue); if (pin && !saved.some((s) => idOf(s) === idOf(pin!))) { pin = null; hooks.pinned(null); } if (win.box.open && tab === 'compare') paint(); });
  const flip = (rows: Row[], hide: boolean) => rows.map((r) => (r.margin && hide ? { ...r, value: '–', mark: undefined, hidden: true } : { ...r, hidden: false }));

  const results = (n: Now) => {
    const rows = flip(resultsOf({ ...n, report: n.plan.report, read: undefined } as Of).filter((r) => !['Test report', 'The stand and the chamber'].includes(r.group)), !n.sandbox && !n.checked), /* the readings of the stand have a sheet of their own */ groups = [...new Set(rows.map((r) => r.group))], bad = rows.filter((r) => r.mark === 'bad' || r.mark === 'warn');
    const text = () => [`${n.d.name ?? 'Motor'}: ${n.when}`, ...rows.map((r) => `${r.label}: ${r.value}`)].join('\n'), copy = h('button', { type: 'button', textContent: 'Copy as text', onclick: async () => { try { await navigator.clipboard.writeText(text()); copy.textContent = 'Copied'; } catch { prompt('Copy these results', text()); } setTimeout(() => (copy.textContent = 'Copy as text'), 2500); } });
    const all = h('button', { type: 'button', textContent: 'Open all', onclick: () => { const v = all.textContent === 'Open all'; for (const d of win.body.querySelectorAll('details')) d.open = v; all.textContent = v ? 'Close all' : 'Open all'; } });
    win.body.append(h('div', { className: 'lead' }, h('p', {}, `${n.when}${n.taken ? ', as the model has it. What the gauges read is in the test report' : ''}. Open a line to see what it means and how it is worked out.${rows.some((r) => r.hidden) ? ' In a contract the margins show once you have checked the design.' : bad.length ? ` ${bad.length === 1 ? 'One line needs' : `${bad.length} lines need`} attention.` : ''}`), h('div', { className: 'row end' }, all, copy)),
      h('div', { className: 'groups' }, ...groups.map((g) => h('section', {}, h('h3', {}, g), h('div', { className: 'checks' }, ...rows.filter((r) => r.group === g).map((r) => h('details', { className: r.mark === 'note' ? '' : (r.mark ?? ''), open: r.mark === 'bad' || r.mark === 'warn' || r === rows[0] },
        h('summary', {}, h('span', { className: 'ck', textContent: r.mark === 'ok' ? '✓' : r.mark === 'bad' ? '✕' : r.mark === 'warn' ? '!' : '', ...(r.mark === 'ok' || r.mark === 'bad' || r.mark === 'warn' ? { role: 'img', 'aria-label': r.mark === 'ok' ? 'good' : 'needs attention' } : {}) }), h('span', {}, r.label), h('span', { className: 'n' }, minus(r.value))), ...(r.hidden ? [h('p', {}, 'Check the design first.')] : [h('p', { className: 'say' }, ...rich(r.say)), ...r.how.map((w) => h('p', {}, ...rich(minus(w))))]), link(r.page))))))));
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
  const deg = (v: number) => minus(`${v} °C`), air = (p: number) => (p < 0.01 ? `${(1000 * p).toFixed(p < 0.001 ? 2 : 1)} kPa` : `${p.toFixed(3)} MPa`);
  const test = (n: Now) => {
    const m = n.taken, r = m?.record ?? n.plan.record, q = m?.report ?? n.plan.report, rows = reportRows(n.plan.report, m?.report), groups = [...new Set(rows.map((v) => v.group))], fact = (a: string, b: string, ...more: Node[]) => h('div', {}, h('dt', {}, a), h('dd', {}, b, ...more)), off = rows.filter((v) => v.mark === 'note');
    const text = () => [`Test report, ${n.d.name ?? 'motor'}: ${n.when}`, ...rows.map((v) => `${v.label}: ${m ? `measured ${v.measured}, ` : ''}predicted ${v.predicted}`)].join('\n'), copy = h('button', { type: 'button', textContent: 'Copy as text', onclick: async () => { try { await navigator.clipboard.writeText(text()); copy.textContent = 'Copied'; } catch { prompt('Copy this report', text()); } setTimeout(() => (copy.textContent = 'Copy as text'), 2500); } });
    const near = (['rise', 'main', 'tail'] as Look[]).map((k) => [k, trace(n, k, 300, 150)] as const).filter((v): v is [Look, SVGSVGElement] => !!v[1]), pc = (v: number) => `${(100 * v).toFixed(1)}%`;
    win.body.append(h('article', { className: 'sheet test' }, h('div', { className: 'num' }, h('span', {}, m ? 'Test report: static firing' : 'Test report: predicted, not yet fired'), h('span', {}, n.sandbox ? 'Sandbox' : `Order ${n.order?.code ?? ''}`)),
      h('dl', { className: 'facts' }, fact('Motor', n.d.name ?? 'No name', h('small', {}, n.motor)), fact('Conditioned to', deg(m ? n.f.tempC : 20)), fact('Outside pressure', air(n.outside)), fact('Propellant', `${q.mp.v.toFixed(q.mp.v < 10 ? 3 : 2)} kg`), fact('Throat', `${q.dPre.v.toFixed(2)} mm`)),
      ...(q.burst ? [h('p', { className: 'lost' }, `The case burst at ${q.burst.t.toFixed(2)} s, at ${q.burst.p.toFixed(1)} MPa. The record ends there, so most lines have no answer.`)] : n.burn?.lost?.how === 'through' ? [h('p', { className: 'lost' }, `The case burned through at ${n.burn.lost.t.toFixed(1)} s. From there on the numbers are those of a case that had held.`)] : []),
      h('figure', {}, h('figcaption', {}, h('b', {}, 'Pressure at the front of the charge, MPa'), ...(m ? [h('span', { className: 'k live' }, 'Measured')] : []), h('span', { className: 'k cond' }, 'Predicted')), trace(n, 'whole', phone() ? 340 : 900, phone() ? 220 : 260)!, h('ol', { className: 'marks' }, ...explained(q).map(([c, name, says]) => h('li', {}, h('b', { className: 'n' }, c), h('span', {}, h('b', {}, name), ` ${says}`))))),
      ...(m ? [h('div', { className: 'near' }, ...near.map(([k, pic]) => h('figure', {}, pic, h('p', {}, whyApart(k, m, n.plan)))))] : [h('p', { className: 'hint' }, 'Fire the motor on the range, and the measured trace and its column appear here.')]),
      ...groups.map((g) => h('section', {}, h('h3', {}, g === 'Test report' ? 'Results' : g), h('table', { className: 'twin' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Quantity'), h('th', { scope: 'col' }, 'Predicted'), h('th', { scope: 'col' }, 'Measured'))), h('tbody', {}, ...rows.filter((v) => v.group === g).map((v) => h('tr', { className: v.mark === 'note' ? 'off' : '' }, h('th', { scope: 'row' }, ...term(v.label, v.say)), h('td', { className: 'n' }, v.predicted), h('td', { className: 'n' }, v.measured))))))),
      ...(m ? [h('p', { className: 'hint' }, `The ± are two standard deviations of the measurement, and for the burn time how far the knee may lie off. ${off.length ? `${off.length === 1 ? 'One line is' : `${off.length} lines are`} shaded: there the measurement lies further from the prediction than its ±. Good gauges do that in about 1 report in 5, and then every line that comes from that gauge is off.${m.drawn ? '' : ' Or the motor is not quite as drawn.'}` : 'No line lies further from the prediction than its ±.'}`)] : []),
      h('section', {}, h('h3', {}, 'The instruments'), h('dl', { className: 'facts' }, fact('Pressure gauge', `up to ${r.range.p} MPa`, h('small', {}, `calibration ±${pc(2 * RIG.uP)}`)), fact('Load cell', `up to ${r.range.F} kN`, h('small', {}, `calibration ±${pc(2 * RIG.uF)}`)), fact('Readings', `${r.hz.toLocaleString('en-GB')} a second`, h('small', {}, `noise ${(100 * RIG.noise).toFixed(2)}% of the range, a game value`)), fact('Scale', `±${(1000 * q.weigh).toFixed(0)} g`, h('small', {}, 'the motor before and after')), fact('Throat gauge', `±${(2 * RIG.uThroat).toFixed(2)} mm`, h('small', {}, 'before and after')))),
      h('section', {}, h('h3', {}, 'What these numbers do not prove'), h('p', {}, 'One firing shows that one motor worked once, at one temperature. It does not show how much motors differ, what happens on the coldest and the hottest day, or how close the case was to its limit. It says nothing about age, transport or a rough ride. The ± is the error of the measurement and not the scatter between motors. The stand and the prediction here come from the same model, so their agreement does not show that the model is right.')),
      h('details', { className: 'about' }, h('summary', {}, 'How each number is worked out'), h('dl', { className: 'how' }, ...rows.flatMap((v) => [h('dt', {}, v.label), ...v.how.map((w) => h('dd', {}, ...rich(minus(w))))]))),
      h('div', { className: 'row acts' }, ...(m ? [h('button', { type: 'button', className: 'main', textContent: 'Save the trace', title: 'A CSV file that the firing calculator of the site can read', onclick: () => n.save() })] : []), copy), h('p', { className: 'hint' }, 'The file can be read by the ', h('a', { href: `${hooks.site}verify/static-firing/`, target: '_blank', rel: 'noopener' }, 'firing calculator'), ' of the site, which works out the same numbers once you type in the sizes of the motor.')));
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

  // ---- saved designs ----
  interface Facts { f: Firing; rows: (number | string)[] }
  const idOf = (s: Saved) => JSON.stringify([s.d, s.mass]), facts = new Map<string, Facts>(), BURST = 'Burst ÷ maximum expected';
  const LINES: [string, string, number][] = [['Total mass', 'kg', 1], ['Propellant', 'kg', 1], ['Cost of one', '£', 0], ['Impulse', 'kN·s', 1], ['Impulse ÷ mass', 'kN·s/kg', 2], ['Specific impulse', 's', 0], ['Mean thrust', 'kN', 1], ['Peak pressure', 'MPa', 1], ['Action time', 's', 1], [BURST, '', 2], ['Case', '', 0], ['Port', '', 0], ['Propellant type', '', 0], ['Made by', '', 0]];
  const PORT: Record<string, string> = { star: 'Star', circular: 'Round bore', slots: 'Slotted' };
  const bare = ({ name: _n, paint: _p, ...d }: MotorDesign) => d; // the look changes no number
  let batch: Terms = termsOf(12); // what the costs are for: the order, or the batch of the sandbox
  const factsOf = (s: Saved, bb?: BurnBack): Facts => {
    const id = idOf(s); let k = facts.get(id); if (k) return k; bb ??= burnBackOf(s.d); const f = fire(s.d, { tempC: 20, holds: true }, bb), all = sum(s.mass) + f.propMass, g = segmentsOf(s.d), burst = review(s.d, bb, terms).checks.find((c) => c.key === 'burst');
    k = { f, rows: [all, f.propMass, Math.round(planOf(s.d, bb, batch).cost / 10) * 10, f.impulse / 1e3, f.impulse / 1e3 / all, f.impulse / f.propMass / 9.80665, action(f).F / 1e3, f.peak, f.action, burst ? parseFloat(burst.value) : NaN, metalOf(s.d).name.split(/,|\/epoxy/)[0], `${PORT[s.d.port.kind] ?? s.d.port.kind}${g.n > 1 ? ` × ${g.n}` : ''}`, propOf(s.d).name.split(' ').pop()!, madeBy(s.d)] }; if (facts.size > 60) facts.clear(); facts.set(id, k); return k;
  };
  /** The saved designs beside the one on the bench. Each takes a while to work out, so the columns fill one after the other. */
  const compare = (n: Now) => {
    if (n.made && JSON.stringify(n.made.t) !== JSON.stringify(batch)) { batch = n.made.t; facts.clear(); }
    const now: Saved = { name: 'Now', d: n.d, mass: n.mass }, mine = job, full = saved.length >= MOST, name = freeName(n.d.name ?? 'Design 1', saved), hide = !n.sandbox && !n.checked, box = () => win.body.querySelector<HTMLInputElement>('#save-name');
    const num = (v: number, i: number) => +v.toFixed(LINES[i][2]); // a difference is that of the two numbers as they stand in the table
    const keep = () => { if (full) return; const as = box()!.value.trim() || name; change((all) => [...all, { name: as, d: n.d, mass: { ...n.mass } }]); box()!.defaultValue = ''; paint(); };
    const draw = () => {
      const show = (v: number | string | undefined, i: number) => { const [, unit, k] = LINES[i]; return v === undefined ? '…' : typeof v === 'string' ? v : !Number.isFinite(v) ? '–' : unit === '£' ? `£${v.toLocaleString('en-GB')}` : `${v.toFixed(k)}${unit ? ` ${unit}` : ''}`; };
      const own = facts.get(idOf(now))?.rows, cols = saved.map((s) => ({ s, rows: facts.get(idOf(s))?.rows, same: sameDesign(bare(s.d), bare(n.d)) })), was = win.body.contains(document.activeElement);
      morph(win.body, [h('p', {}, 'Save this design, change it, and see what you gained. Saved designs stay in this browser.'), h('div', { className: 'save' }, h('label', { htmlFor: 'save-name' }, 'Name'), h('input', { type: 'text', className: 'words', id: 'save-name', maxLength: 24, defaultValue: name, autocomplete: 'off', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') keep(); } }), h('button', { type: 'button', textContent: 'Save this design', disabled: full, onclick: keep })), ...(full ? [h('p', { className: 'hint', 'data-k': 'full' }, `${MOST} designs is the most. Delete one to save another.`)] : []),
        ...(!saved.length ? [] : [h('div', { className: 'wide-t' }, h('table', { className: 'cmp' }, h('tr', {}, h('td', {}), h('th', { scope: 'col' }, 'Now'), ...cols.map(({ s }) => h('th', { scope: 'col' }, s.name))),
          h('tr', {}, h('td', {}), h('td', {}), ...cols.map(({ s }) => h('td', {}, h('div', { className: 'acts' }, h('button', { type: 'button', textContent: 'Open', title: `Open ${s.name} in the sandbox`, onclick: () => { hooks.load(s.d); win.close(); } }), h('button', { type: 'button', textContent: 'On the chart', title: `Draw the firing of ${s.name} behind the one on the bench`, 'aria-pressed': String(!!pin && idOf(pin) === idOf(s) && pin.name === s.name), onclick: (e: Event) => { const on = (e.currentTarget as HTMLElement).getAttribute('aria-pressed') !== 'true'; pin = on ? s : null; hooks.pinned(pin && { name: pin.name, f: factsOf(pin).f }); draw(); } }), h('button', { type: 'button', textContent: 'Delete', title: `Delete ${s.name}`, onclick: () => { const id = idOf(s); if (pin && idOf(pin) === id) { pin = null; hooks.pinned(null); } change((all) => { const i = all.findIndex((q) => q.name === s.name && idOf(q) === id); return all.filter((_, j) => j !== i); }); paint(); } }))))),
          ...LINES.map(([label], i) => { const veil = hide && label === BURST; return h('tr', {}, h('td', { className: 'word' }, ...term(label)), h('td', { className: typeof own?.[i] === 'string' ? 'n text' : 'n' }, veil ? '–' : show(own?.[i], i)), ...cols.map(({ rows, same }) => { const v = rows?.[i], a = own?.[i], by = typeof v === 'number' && typeof a === 'number' && !veil ? num(v, i) - num(a, i) : 0, t = show(Math.abs(by), i).replace(/ .*/, ''); return h('td', { className: typeof v === 'string' ? 'n text' : 'n' }, veil && same ? '–' : show(v, i), h('small', {}, /[1-9]/.test(t) && by ? `${by > 0 ? '+' : '−'}${t}` : '')); })); }))), h('p', { className: 'hint', 'data-k': 'small' }, `Small numbers show the difference from the design you have now.${hide ? ' In a contract, its burst factor shows once you have checked the design.' : ''}`)])]);
      if (was && !win.body.contains(document.activeElement)) box()?.focus({ preventScroll: true });
    };
    const next = () => { if (mine !== job || !win.box.open) return; const s = [now, ...saved].find((q) => !facts.has(idOf(q))); if (!s) return; factsOf(s, s === now ? n.bb : undefined); draw(); setTimeout(next); };
    draw(); if (saved.length) setTimeout(next);
  };

  const paint = () => {
    job++; const n = hooks.now(); if ((n.order ?? CONTRACT) !== terms) { terms = n.order ?? CONTRACT; facts.clear(); } const at = (document.activeElement as HTMLElement | null)?.dataset?.tab; if (tab !== 'compare' || page !== tab) win.body.replaceChildren(); page = tab; win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Pages' }, ...TABS.map(([k, t]) => { const b = h('button', { type: 'button', textContent: t, 'aria-pressed': String(k === tab), onclick: () => { tab = k; paint(); win.body.scrollTop = 0; } }); b.dataset.tab = k; return b; })));
    ({ test, results, losses: lost, what, compare })[tab](n); if (at) win.top.querySelector<HTMLElement>(`[data-tab=${at}]`)?.focus();
  };
  return { open(t: Tab) { tab = t; win.open(); paint(); }, get isOpen() { return win.box.open; } };
}
