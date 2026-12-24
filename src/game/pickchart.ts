// The chart of the picker: the options of a list as points on two axes that the player chooses. Where everything stands comes from
// src/lib/game/ashby.ts; here it is drawn. picker.ts tries, uses and leaves an option, for its rows and for these points alike: this file only says which one is meant.
import { DOT, FIRST, LINE, axesOf, briefOf, chartOf, nextOf, sayValue, withUnit, type Axis, type Chart, type Point } from '../lib/game/ashby.ts';
import type { Choice, Option } from '../lib/game/options.ts';
import { h, morph, svg } from './dom.ts';
import { phone, px } from './size.ts';

const KEY = 'refdb-motor-axes', REACH = 24; // px round a point that still mean it: a point is small, and a finger is not
/** What a point is drawn for. `no`: why the option cannot be had. */
export interface Dot { o: Option; no: string | null }

/** `changed`: the player has chosen another axis. */
export function makePlot(changed: () => void) {
  const kept: { on: boolean; axes: Record<string, unknown> } = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { on: v?.on === true, axes: v?.axes && typeof v.axes === 'object' ? v.axes : {} }; } catch { return { on: false, axes: {} }; } })(), keep = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private window */ } };
  let had: [x: string, y: string] = ['', ''];
  const side = (id: string, label: string) => { const s = h('select', { id, onchange: () => { if (low.value === up.value) (s === low ? up : low).value = had[s === low ? 0 : 1]; /* the two change places */ kept.axes[c!.key] = had = [low.value, up.value]; keep(); draw(); changed(); } }); return [s, h('div', { className: 'field pick' }, h('label', { htmlFor: id }, label), s)] as const; };
  const [up, upRow] = side('pick-y', 'Vertical axis'), [low, lowRow] = side('pick-x', 'Horizontal axis'), plot = h('div', { id: 'pick-p', role: 'listbox', tabIndex: -1, 'aria-describedby': 'pick-k' }), note = h('div', { id: 'pick-n' });
  const el = h('div', { id: 'pick-c', hidden: true }, upRow, plot, lowRow, note, h('p', { id: 'pick-k', className: 'sr' }, 'The arrows left and right follow the horizontal axis, up and down the vertical one.'));
  let c: Choice | null = null, dots: Dot[] = [], now = '', at = '', motor: Axis[] = [], chart: Chart | null = null;

  const all = () => [...axesOf(c!), ...motor], axis = (key: string) => all().find((a) => a.key === key)!;
  /** The two axes of this list: those of last time, or the first ones. */
  const chosen = (): [string, string] => { const v = kept.axes[c!.key]; return Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every((k) => all().some((a) => a.key === k)) ? [v[0], v[1]] : FIRST[c!.key]; };
  const own = (a: Axis) => motor.includes(a), value = (a: Axis, o: Option) => `${sayValue(a.of(o)!)}${a.star?.(o) ? '*' : ''}`;
  const pen = document.createElement('canvas').getContext('2d')!, wide = (text: string) => pen.measureText(text).width;

  let size = ''; const sized = () => `${plot.clientWidth} ${plot.clientHeight} ${px(1)}`;
  const draw = () => {
    if (!c || el.hidden) return; const u = px(1), W = plot.clientWidth / u, H = plot.clientHeight / u; size = sized(); if (W < 120 || H < 120) return;
    const x = axis(low.value), y = axis(up.value), k = phone() ? 13 / 12 : 1; pen.font = `500 ${12 * k}px ${getComputedStyle(plot).fontFamily}`;
    const can = dots.filter((q) => !q.no), done = can.filter((q) => [x, y].every((a) => !own(a) || a.of(q.o) !== undefined)).length;
    chart = done < can.length ? null : chartOf({ ...c, options: dots.map((q) => q.o) }, x, y, { W, H, k }, wide, now);
    morph(plot, [chart ? picture(chart, W, H, k) : h('p', { className: 'wait' }, done < can.length ? `Working out this motor with each option: ${done} of ${can.length}.` : 'Fewer than two options have both numbers.')]);
    const missing = chart?.without.map((o) => briefOf(c!, o)) ?? [], more = h('a', { href: `${document.body.dataset.site ?? '/'}materials/selection/`, target: '_blank', rel: 'noopener' }, 'How this works');
    morph(note, [...(chart?.guide ? [h('p', { 'data-k': 'guide' }, `${chart.guide.say} `, more)] : []), ...(missing.length ? [h('p', { 'data-k': 'without' }, `No such number for ${missing.join(', ')}.`)] : []), ...(c.key === 'propellant' ? [h('p', { 'data-k': 'game' }, 'Every number of a propellant is invented for this game.')] : [])]); mark(at);
    const old = document.activeElement, one = stop((plot.contains(old) && old!.getAttribute('data-v')) || at); if (old === plot) one?.focus({ preventScroll: true }); // it waited for the points
  };
  const f1 = (v: number) => v.toFixed(1), path = (cls: string, d: string) => svg('path', { class: cls, d });
  const picture = (q: Chart, W: number, H: number, k: number) => {
    const [x0, y0, x1, y1] = q.box, base = H - 5 * k, ux = `${q.x.axis.unit}${q.x.log ? `${q.x.axis.unit ? ', ' : ''}log` : ''}`, uy = `${q.y.axis.unit}${q.y.log ? `${q.y.axis.unit ? ', ' : ''}log` : ''}`, free = x1 - (ux ? wide(ux) + 6 : 0);
    const grid = svg('g', { 'data-k': 'grid', class: 'grid', 'aria-hidden': 'true' }, ...q.y.ticks.flatMap((t) => [path('', `M${f1(x0)} ${f1(t.at)}H${f1(x1)}`), svg('text', { class: 'ty', x: f1(x0 - 4 * k), y: f1(t.at + 4 * k), 'text-anchor': 'end' }, sayValue(t.v))]), ...q.x.ticks.flatMap((t) => { const s = sayValue(t.v); return [path('', `M${f1(t.at)} ${f1(y0)}V${f1(y1)}`), ...(t.at + wide(s) / 2 < free ? [svg('text', { class: 'tx', x: f1(t.at), y: f1(base), 'text-anchor': 'middle' }, s)] : [])]; }),
      path('axis', `M${f1(x0)} ${f1(y0)}V${f1(y1)}H${f1(x1)}`), svg('text', { x: 4, y: 11 * k }, uy), svg('text', { class: 'tx', x: f1(x1), y: f1(base), 'text-anchor': 'end' }, ux));
    const point = (p: Point) => {
      const no = dots.find((d) => d.o === p.o)!.no, is = p.o.v === now, says = (a: Axis) => `${a.label} ${withUnit(a, a.of(p.o)!)}${a.star?.(p.o) ? ', a game value' : ''}`;
      return svg('g', { id: `o-${p.o.v}`, 'data-v': p.o.v, class: `pt${is ? ' now' : ''}${no ? ' no' : ''}`, role: 'option', tabindex: -1, 'aria-selected': String(is), 'aria-label': `${p.o.name}: ${says(q.x.axis)}, ${says(q.y.axis)}${is ? ', in use now' : ''}${no ? `. ${no}` : ''}`, ...(no ? { 'aria-disabled': 'true' } : {}) },
        ...(p.line ? [path('to', `M${p.line.map(f1).join(' ')}`)] : []), svg('rect', { x: f1(p.tx - p.w / 2 - 3), y: f1(p.ty - (LINE * k) / 2), width: f1(p.w + 6), height: f1(LINE * k) }), svg('circle', { cx: f1(p.x), cy: f1(p.y), r: f1(DOT * k) }), svg('text', { x: f1(p.tx - p.w / 2), y: f1(p.ty + 4.2 * k) }, p.name, ...(is ? [svg('tspan', {}, ' now')] : [])));
    };
    return svg('svg', { 'data-k': 'chart', viewBox: `0 0 ${f1(W)} ${f1(H)}`, role: 'presentation', style: `font-size: ${12 * k}px` }, grid, svg('g', { 'data-k': 'guide', class: 'guide', 'aria-hidden': 'true' }, ...(q.guide ? [path('', q.guide.line.map((p, i) => `${i ? 'L' : 'M'}${f1(p[0])} ${f1(p[1])}`).join(''))] : [])), svg('g', { 'data-k': 'cross', class: 'cross', 'aria-hidden': 'true' }), ...q.points.map(point));
  };
  /** The option at hand: two lines to the axes, with its numbers there. */
  const mark = (v: string) => {
    at = v; const g = plot.querySelector('.cross'); if (!g || !chart) return; for (const e of plot.querySelectorAll('.pt')) e.classList.toggle('at', e.getAttribute('data-v') === v);
    for (const e of plot.querySelectorAll('.under')) e.classList.remove('under'); const p = chart.points.find((q) => q.o.v === v), [x0, , x1, y1] = chart.box, k = phone() ? 13 / 12 : 1, tag = (s: string, a: number, y: number) => [svg('rect', { x: f1(a), y: f1(y - 7.5 * k), width: f1(wide(s) + 6 * k), height: f1(15 * k) }), svg('text', { x: f1(a + 3 * k), y: f1(y + 4.2 * k) }, s)];
    if (!p) return g.replaceChildren(); const { x, y } = chart, sy = value(y.axis, p.o), sx = withUnit(x.axis, x.axis.of(p.o)!, x.axis.star?.(p.o)), w = wide(sx) + 6 * k, a = Math.max(x0, Math.min(x1 - w, p.x - w / 2));
    for (const e of plot.querySelectorAll('.tx')) { const m = Number(e.getAttribute('x')), l = wide(e.textContent!), b = e.getAttribute('text-anchor') === 'end' ? m - l : m - l / 2; e.classList.toggle('under', b < a + w + 3 && b + l > a - 3); } for (const e of plot.querySelectorAll('.ty')) e.classList.toggle('under', Math.abs(Number(e.getAttribute('y')) - 4 * k - p.y) < 13 * k); // the marks that its numbers would half cover
    g.replaceChildren(path('', `M${f1(x0)} ${f1(p.y)}H${f1(p.x)}V${f1(y1)}`), ...tag(sy, x0 - 1 - wide(sy) - 6 * k, p.y), ...tag(sx, a, y1 + 9 * k));
  };
  /** The one point that the Tab key stops at. */
  const stop = (v: string) => { const q = [...plot.querySelectorAll('.pt')], one = q.find((e) => e.getAttribute('data-v') === v) ?? q[0]; for (const e of q) e.setAttribute('tabindex', e === one ? '0' : '-1'); return one as SVGElement | undefined; };
  new ResizeObserver(() => { if (sized() !== size) draw(); }).observe(plot);

  return {
    el, plot, stop, mark,
    /** Does the player want the chart, and has this list one? */
    on: (q: Choice) => kept.on && axesOf(q).length > 1, turn(v: boolean) { kept.on = v; keep(); },
    /** The points of a list. `is`: the option that the motor has. `here`: the axes that depend on this motor, undefined until they are worked out. */
    fill(q: Choice, list: Dot[], is: string, here: Axis[]) {
      const first = c?.key !== q.key; c = q; dots = list; now = at = is; motor = here; const [x, y] = first ? chosen() : [low.value, up.value], group = (label: string, some: Axis[]) => h('optgroup', { label }, ...some.map((a) => h('option', { value: a.key }, a.label)));
      for (const [s, v] of [[low, x], [up, y]] as const) { s.replaceChildren(group('Properties', axesOf(q)), group('This motor with each', here)); s.value = v; } had = [x, y]; draw();
    },
    /** One more number of this motor is worked out. The chart is drawn when it has them all. */
    fresh() { if (c && !chart && [low, up].some((s) => own(axis(s.value)))) draw(); },
    focus: (v: string) => (stop(v) ?? plot).focus({ preventScroll: true }),
    /** The option whose point is the nearest to a place on the screen. None: all are too far away to be meant. */
    hit(ev: MouseEvent): string | null {
      if (!chart) return null; const r = plot.getBoundingClientRect(), u = px(1), x = (ev.clientX - r.left) / u, y = (ev.clientY - r.top) / u; let is: string | null = null, least = REACH; for (const p of chart.points) { const d = Math.hypot(x - p.x, y - p.y); if (d < least) { least = d; is = p.o.v; } } return is;
    },
    next: (v: string, key: string) => (chart ? nextOf(chart, v, key) : null),
    /** Does one of the two axes have a game value? Then the page says what the star means. */
    get starred() { return !!c && [low, up].some((s) => { const a = axis(s.value); return dots.some((q) => a.of(q.o) !== undefined && a.star?.(q.o)); }); },
    shut() { c = null; dots = []; chart = null; motor = []; plot.replaceChildren(); note.replaceChildren(); },
  };
}
