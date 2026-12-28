// The page "Temperature" of the results: peak pressure, mean thrust, action time and impulse against the temperature of the motor, one chart under the other. src/lib/game/sweep.ts works it out.
// Each chart has one scale. All four span the same shares of the value at +20 °C, so their slopes can be compared by eye. The charts together are one slider: the pointer or the arrow
// keys pick a temperature, and all four values and the line of the table follow.
import { degrees, tempOf, type Order } from '../lib/game/contract.ts';
import { T_REF, type MotorDesign } from '../lib/game/motor.ts';
import { QUANTITIES, WHY, beforeCall, burstLine, digitsFor, keeps, limitsOf, spreadOf, stepAt, tempsOf, viewOf, type Limit, type Quantity, type Step } from '../lib/game/sweep.ts';
import { minus } from '../lib/game/words.ts';
import type { BurnBack } from '../lib/grain.ts';
import { h, svg } from './dom.ts';
import { phone } from './size.ts';
import { rich } from './words.ts';

/** `called`: the first firing of the order has locked the call of the player. Until then the page shows the coldest and the hottest day alone, or it would answer the call. */
export interface Subject { d: MotorDesign; bb: BurnBack; order: Order; sandbox: boolean; checked: boolean; called: boolean }
type Known = Subject & { steps: Step[]; limits: Limit[] };

const L = 46, R = 12, say = (v: number, k: number) => (Number.isFinite(v) ? v.toFixed(k) : '–'), change = (v: number) => (!Number.isFinite(v) ? '' : Math.abs(v) < 0.0005 ? '0.0%' : `${v > 0 ? '+' : '−'}${(100 * Math.abs(v)).toFixed(1)}%`);
/** A round step that gives `n` lines or fewer. */
const even = (span: number, n: number) => { const e = 10 ** Math.floor(Math.log10(span / n)); return ([1, 2, 2.5, 5].find((k) => span / (k * e) <= n) ?? 10) * e; };

/** `alive`: is the page still open? `save`: puts the values into a file. */
export function makeOverTemp(alive: () => boolean, save: (steps: Step[]) => void) {
  let known: Known | null = null, job = 0, at = T_REF;

  const show = (box: HTMLElement, n: Known) => {
    const { steps, limits } = n, view = viewOf(steps, limits), spread = spreadOf(n.d, steps), small = phone(), W = small ? 360 : 680, T0 = steps[0].tempC, T1 = steps[steps.length - 1].tempC, X = (t: number) => L + ((W - L - R) * (t - T0)) / (T1 - T0), live: ((s: Step) => void)[] = [], places = (key: Quantity) => digitsFor(view.base[key]);
    const panel = (key: Quantity, name: string, unit: string, last: boolean) => {
      const k = places(key);
      const H = small ? 104 : 118, foot = last ? 22 : 6, base = view.base[key], lo = base * (1 + view.lo), hi = base * (1 + view.hi), Y = (v: number) => H - ((H - 12) * (v - lo)) / (hi - lo), kids: Node[] = [], mine = limits.filter((l) => l.key === key), text = (x: number, y: number, s: string, cls = '', anchor = 'end') => svg('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': anchor, class: cls }, s);
      if (Number.isFinite(base)) {
        const step = even(hi - lo, small ? 4 : 5), digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9), step * 10 ** Math.max(0, -Math.floor(Math.log10(step) + 1e-9)) % 1 ? 1 - Math.floor(Math.log10(step) + 1e-9) : 0);
        for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9 * step; v += step) if (Y(v) < H - 5) kids.push(svg('path', { d: `M${L} ${Y(v).toFixed(1)}H${W - R}`, class: 'grid' }), text(L - 6, Y(v) + 4, v.toFixed(digits)));
      }
      for (let t = Math.ceil(T0 / 20) * 20; t <= T1; t += 20) { kids.push(svg('path', { d: `M${X(t).toFixed(1)} 6V${H}`, class: 'grid' })); if (last) kids.push(text(X(t), H + 15, minus(`${t > 0 ? '+' : ''}${t}${t + 20 > T1 ? ' °C' : ''}`), '', t + 20 > T1 ? (X(t) > W - R - 16 ? 'end' : 'middle') : 'middle')); }
      if (!Number.isFinite(base)) kids.push(text((L + W - R) / 2, H / 2 + 4, 'No firing burns to its end', '', 'middle'));
      for (const l of mine) {
        const y = Y(l.v), words = l.name.replace('#', say(l.v, k)); if (!Number.isFinite(y)) continue;
        if (y < 6 || y > H - 2) { kids.push(text(W - R - 4, y < 6 ? 16 : H - 6, `${words}, ${y < 6 ? 'above' : 'below'} this chart`)); continue; }
        const [x0, x1] = l.at === null ? [L, W - R] : [X(Math.max(T0, l.at - 7)), X(Math.min(T1, l.at + 7))], top = l.side === 'most'; kids.push(svg('rect', { x: x0, y: top ? 6 : y, width: x1 - x0, height: Math.max(0, top ? y - 6 : H - y), class: 'beyond' }), svg('path', { d: `M${x0} ${y.toFixed(1)}H${x1}`, class: 'limit' }));
        // the values of a hotter motor are over sooner, so beside a limit for one temperature there is room at the cold side below it, and at the hot side above it
        kids.push(text(l.at === null ? (top ? L + 6 : W - R - 4) : top ? x1 + 6 : x0 - 6, top ? (y > 22 ? y - 5 : y + 14) : y < H - 18 ? y + 14 : y - 5, words, 'limit-t', top ? 'start' : 'end'));
      }
      let d = '', on = false; for (const s of steps) { const v = s[key]; if (!Number.isFinite(v) || s.burst) { on = false; continue; } d += `${on ? 'L' : 'M'}${X(s.tempC).toFixed(1)} ${Y(v).toFixed(1)}`; on = true; } kids.push(svg('path', { d: d || 'M0 0', class: `tp-l ${key}` }));
      if (key === 'peak') for (const s of steps) if (s.burst) kids.push(svg('path', { d: `M${(X(s.tempC) - 3.5).toFixed(1)} ${(Y(s.peak) - 3.5).toFixed(1)}l7 7m0 -7l-7 7`, class: 'tp-x' }));
      const line = svg('path', { class: 'cursor' }), dot = svg('circle', { r: 4, class: 'dot' }), value = h('b', { className: 'n' }), by = h('small', {}); kids.push(svg('path', { d: `M${L} 6V${H}H${W - R}`, class: 'axis' }), line, dot);
      live.push((s) => { const v = s[key], x = X(s.tempC).toFixed(1); line.setAttribute('d', `M${x} 6V${H}`); dot.setAttribute('cx', x); dot.setAttribute('cy', Number.isFinite(v) ? Y(v).toFixed(1) : '-99'); value.textContent = s.burst ? (key === 'peak' ? `bursts at ${say(v, k)} ${unit}` : '–') : `${say(v, k)} ${unit}`; by.textContent = s.burst || s.tempC === T_REF || !Number.isFinite(base) ? '' : `${change(v / base - 1)} against ${degrees(T_REF)}`; });
      return h('section', {}, h('div', {}, h('h3', {}, name), h('small', { className: 'why' }, ...rich(WHY[key])), by, value), svg('svg', { viewBox: `0 0 ${W} ${H + foot}`, 'aria-hidden': 'true' }, ...kids));
    };
    const charts = h('div', { className: 'tp-c', tabIndex: 0, role: 'slider', 'aria-label': 'Temperature of the motor', 'aria-orientation': 'horizontal', 'aria-valuemin': T0, 'aria-valuemax': T1 }, h('p', { className: 'tp-at' }), ...QUANTITIES.map((q, i) => panel(q.key, q.name, q.unit, i === QUANTITIES.length - 1)));
    const past = (s: Step, key: Quantity) => limits.some((l) => l.key === key && !keeps(s, l)), rows = steps.map((s) => h('tr', {}, h('th', { scope: 'row' }, degrees(s.tempC)), ...QUANTITIES.map(({ key }) => { const bad = past(s, key); return h('td', { className: bad ? 'n bad' : 'n' }, ...(bad ? [h('span', { role: 'img', 'aria-label': 'past the limit: ' }, '✕ ')] : []), s.burst && key !== 'peak' ? 'burst' : say(s[key], places(key))); })));
    const move = (i: number) => {
      const j = Math.max(0, Math.min(steps.length - 1, i)), s = steps[j]; at = s.tempC; for (const f of live) f(s); rows.forEach((r, q) => r.classList.toggle('at', q === j)); charts.querySelector('.tp-at')!.replaceChildren('At ', h('b', {}, degrees(s.tempC)));
      charts.setAttribute('aria-valuenow', String(s.tempC)); charts.setAttribute('aria-valuetext', `${degrees(s.tempC)}: ${s.burst ? `bursts at ${say(s.peak, 2)} MPa` : QUANTITIES.map((q) => `${q.name.toLowerCase()} ${say(s[q.key], places(q.key))} ${q.unit}`).join(', ')}`);
    }, now = () => steps.findIndex((s) => s.tempC === at), nearest = (t: number) => steps.reduce((a, s, i) => (Math.abs(s.tempC - t) < Math.abs(steps[a].tempC - t) ? i : a), 0);
    const point = (e: PointerEvent) => { const r = charts.querySelector('svg')!.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width; move(nearest(T0 + ((x - L) / (W - L - R)) * (T1 - T0))); }; charts.addEventListener('pointermove', point); charts.addEventListener('pointerdown', point); rows.forEach((r, i) => r.addEventListener('pointerenter', () => move(i)));
    charts.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4, Home: -999, End: 999 }[e.key]; if (by === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); move(now() + by); });
    const pc = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${(100 * Math.abs(v)).toFixed(2)} %/K`, fact = (a: string, b: string) => h('tr', {}, h('th', { scope: 'row' }, ...rich(a)), h('td', { className: 'n' }, b)), head = (name: string, unit = '') => h('th', { scope: 'col' }, name, ...(unit ? [h('small', {}, unit)] : []));
    box.replaceChildren(h('p', { className: 'tp-say' }, spread.bursts ? h('b', {}, `${spread.bursts} `) : '', spread.words),
      h('div', { className: 'tp' }, charts, h('div', { className: 'tp-t' }, h('table', {}, h('thead', {}, h('tr', {}, head('Motor at'), ...QUANTITIES.map((q) => head(q.name, q.unit)))), h('tbody', {}, ...rows)),
        h('table', { className: 'tp-f' }, h('tbody', {}, fact('Change of the burn rate, σ_p', pc(spread.sigma)), fact('Change of the pressure, σ_p ÷ (1 − n)', pc(spread.pi)), ...(Number.isFinite(spread.seen) ? [fact('Change of the peak in these firings', pc(spread.seen))] : []))),
        h('p', { className: 'hint' }, ...rich('A propellant with a lower σ_p or a lower exponent narrows the spread. The shape of the charge and the throat move the whole line up or down, and leave its slope as it is, in percent.')),
        ...limits.map((l) => h('p', { className: 'hint' }, l.say)), h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Save these values', title: 'A CSV file with the design at its top and a line for each temperature', onclick: () => save(steps) })))));
    move(nearest(at));
  };

  /** Before the call: the two days that size the design, and what the rest is worked out with. */
  const two = (box: HTMLElement, n: Subject) => {
    const T = tempOf(n.order, 0), ends = beforeCall(n.order, T), steps = ends.map((e) => stepAt(n.d, n.bb, e.tempC)), spread = spreadOf(n.d, steps), pc = (v: number) => `+${(100 * v).toFixed(2)} %/K`, near = ends.some((e) => e.shut.length);
    const row = (s: Step, i: number) => h('tr', {}, h('th', { scope: 'row' }, degrees(s.tempC)), ...QUANTITIES.map(({ key }) => h('td', { className: 'n' }, ends[i].shut.includes(key) ? 'your call' : s.burst && key !== 'peak' ? 'burst' : say(s[key], digitsFor(s[key])))));
    box.replaceChildren(h('p', { className: 'tp-say' }, spread.bursts ? h('b', {}, `${spread.bursts} `) : '', spread.words), h('div', { className: 'tp-t tp-ends' },
      h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Motor at'), ...QUANTITIES.map((q) => h('th', { scope: 'col' }, q.name, h('small', {}, q.unit))))), h('tbody', {}, ...steps.map(row))),
      h('p', {}, h('b', {}, `The days between open with the first firing of this contract. `), ...rich(`It is at ${degrees(T)}, and what the gauges read there is your call to make: work it out from the figures at ${degrees(T_REF)}, from ${near ? 'this table' : 'these two days'} and from the change of the pressure for each degree, σ_p ÷ (1 − n). The action time goes the other way.`)),
      h('table', { className: 'tp-f' }, h('tbody', {}, ...[['Change of the burn rate, σ_p', pc(spread.sigma)], ['Change of the pressure, σ_p ÷ (1 − n)', pc(spread.pi)]].map(([a, b]) => h('tr', {}, h('th', { scope: 'row' }, ...rich(a)), h('td', { className: 'n' }, b))))),
      ...limitsOf(n.d, n.bb, n.order).map((l) => h('p', { className: 'hint' }, l.say)), h('p', { className: 'hint' }, 'In the sandbox this page is always open.')));
  };
  const paint = (body: HTMLElement, n: Subject) => {
    const mine = ++job;
    if (!n.sandbox && !n.checked) return void body.append(h('p', {}, `Check the design first. This page shows how near to its limits the motor comes.${n.called ? '' : ' Before the first firing of the contract it has the coldest and the hottest day, and after it all the days between.'}`));
    const box = h('div', {}); body.append(box); if (!n.sandbox && !n.called) return two(box, n); if (known && known.d === n.d && known.order === n.order && known.sandbox === n.sandbox && known.steps.length === tempsOf(n.order).length) return show(box, known);
    // one firing at a time, with a breath between them, so that the page never stops
    const temps = tempsOf(n.order), steps: Step[] = [], note = h('p', { className: 'hint', role: 'status' }, `Firing the motor from ${degrees(temps[0])} to ${degrees(temps[temps.length - 1])}…`), bar = h('progress', { max: temps.length, value: 0, 'aria-label': 'Firings done' }); box.append(note, bar);
    const next = () => {
      if (mine !== job || !alive()) return; steps.push(stepAt(n.d, n.bb, temps[steps.length])); bar.value = steps.length; if (steps.length < temps.length) return void setTimeout(next);
      known = { ...n, steps, limits: n.sandbox ? [burstLine(n.d, n.bb, n.order)] : limitsOf(n.d, n.bb, n.order) }; show(box, known);
    }; setTimeout(next);
  };
  return { paint, stop() { job++; }, get known() { return known; } };
}
