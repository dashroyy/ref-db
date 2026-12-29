// The throat over the burn as the stand deduces it, in the test report: a grey ribbon as wide as the calibration of the two gauges, the line in its middle, and what the throat gauge read before and after the firing.
// What the throat really did is not known on a stand. Only the sandbox draws it.
import type { Firing, MotorDesign } from '../lib/game/motor.ts';
import { nozzlesOf } from '../lib/game/size.ts';
import type { Num } from '../lib/game/record.ts';
import { throatByTrace } from '../lib/game/throatread.ts';
import { h, svg } from './dom.ts';
import { pathOf, type Stand } from './trace.ts';

const say = (n: Num, k = 2) => `${n.v.toFixed(k)} ± ${n.u.toFixed(k)} mm`;
/** `truth`: draw the true throat too. Null if the record does not say. */
export function ribbon(d: MotorDesign, f: Firing, m: Stand, outside: number, W: number, H: number, truth: boolean): HTMLElement | null {
  const q = throatByTrace(d, f, m.record, outside); if (!q) return null; const { dPre, dPost } = m.report, end = f.frames[f.frames.length - 1].t, L = 46, R = 14, top = 14, y1 = H - 22, T = f.frames.map((v) => v.t), D = f.frames.map((v) => v.throat);
  const lo0 = Math.min(dPre.v, dPost.v, ...q.v.map((v) => v - q.u)), hi0 = Math.max(dPre.v, dPost.v, ...q.v.map((v) => v + q.u)), room = hi0 - lo0 || 1, lo = lo0 - 0.1 * room, hi = hi0 + 0.1 * room, X = (t: number) => L + 10 + ((W - L - R - 20) * t) / end, Y = (v: number) => y1 - ((y1 - top) * (v - lo)) / (hi - lo), kids: Node[] = [];
  const e = 10 ** Math.floor(Math.log10((hi - lo) / 5)), step = ([1, 2, 5].find((k) => (hi - lo) / (k * e) <= 5) ?? 10) * e, k = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) kids.push(svg('path', { d: `M${L} ${Y(v).toFixed(1)}H${W - R}`, class: 'grid' }), svg('text', { x: L - 5, y: (Y(v) + 4).toFixed(1), 'text-anchor': 'end' }, v.toFixed(k)));
  const te = 10 ** Math.floor(Math.log10(end / (W < 500 ? 4 : 8))), ts = ([1, 2, 5].find((n) => end / (n * te) <= (W < 500 ? 4 : 8)) ?? 10) * te, tk = Math.max(0, -Math.floor(Math.log10(ts) + 1e-9)); for (let v = 0; v <= end + 1e-9; v += ts) kids.push(svg('path', { d: `M${X(v).toFixed(1)} ${y1}v4`, class: 'axis' }), svg('text', { x: X(v).toFixed(1), y: H - 5, 'text-anchor': 'middle' }, `${v.toFixed(tk)}${v + ts > end + 1e-9 ? ' s' : ''}`));
  const up = q.v.map((v) => v + q.u), down = q.v.map((v) => v - q.u), n = q.t.length, edge = q.t.map((t, i) => `${X(t).toFixed(1)} ${Y(up[i]).toFixed(1)}`).join('L'), back = Array.from({ length: n }, (_, i) => `${X(q.t[n - 1 - i]).toFixed(1)} ${Y(down[n - 1 - i]).toFixed(1)}`).join('L');
  kids.push(svg('path', { d: `M${edge}L${back}Z`, class: 'rib' }), svg('path', { d: pathOf(q.t, q.v, X, Y, 0, end), class: 'rib-l' })); if (truth) kids.push(svg('path', { d: pathOf(T, D, X, Y, 0, end), class: 'rib-t' }));
  for (const [t, v] of [[0, dPre], [end, dPost]] as const) kids.push(svg('path', { d: `M${X(t).toFixed(1)} ${Y(v.v - v.u).toFixed(1)}V${Y(v.v + v.u).toFixed(1)}`, class: 'mk' }), svg('circle', { cx: X(t).toFixed(1), cy: Y(v.v).toFixed(1), r: 4, class: 'mk pt' }));
  kids.push(svg('path', { d: `M${L} ${top}V${y1}H${W - R}`, class: 'axis' })); const many = nozzlesOf(d) > 1, by: Num = { v: dPost.v - dPre.v, u: Math.hypot(dPre.u, dPost.u) };
  return h('figure', { className: 'rib-f' }, h('figcaption', {}, h('b', {}, `Throat from thrust ÷ pressure, mm${many ? ', of one nozzle as large as all' : ''}`), h('span', { className: 'k rib-k' }, 'From the traces'), h('span', { className: 'k pt-k' }, 'Throat gauge'), ...(truth ? [h('span', { className: 'k rib-tk' }, 'What it really was (sandbox)')] : [])),
    svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `The throat over the burn, worked out from thrust and pressure: ${say(q.start)} at the start and ${say(q.end)} at the end. The throat gauge read ${say(dPre)} and ${say(dPost)}.` }, ...kids),
    h('p', { className: 'hint' }, `The traces say that it grew by ${say(q.grown)} from the first tenth of the line to the last. The throat gauge says ${say(by)} for the whole firing. Each gauge has one error for the whole firing, so the ribbon can lie too high or too low. Its shape is right all the same: it shows when the throat opened.`));
}
