// The throat over the burn: its diameter against time, and the temperature of its surface. Marks say what happens: the layer of frozen particles at its thickest, the moment at which the wall starts to go, and the rate
// once it is steady, drawn as a slope. The shaded band is where a wall of carbon goes from the chemistry, which waits for heat, to the supply of gas, which does not (erosion.ts).
import { insertOf, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { BAND, throatOf, type ThroatStory } from '../lib/game/liner.ts';
import { nozzlesOf } from '../lib/game/size.ts';
import { h, svg } from './dom.ts';
import { pathOf } from './trace.ts';

const L = 46, R = 12, TOP = 18, FOOT = 20, GAP = 26;
/** A round step that gives `n` lines or fewer, and its digits. */
const even = (span: number, n: number): [number, number] => { const e = 10 ** Math.floor(Math.log10(span / n)), s = ([1, 2, 2.5, 5].find((k) => span / (k * e) <= n) ?? 10) * e; let k = 0; while (k < 4 && Math.abs(s * 10 ** k - Math.round(s * 10 ** k)) > 1e-6) k++; return [s, k]; };
const text = (x: number, y: number, s: string, cls = '', anchor = 'start') => svg('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': anchor, class: cls }, s);
/** The value of a line at a time. */
const at = (t: number[], v: number[], x: number) => { let i = 0; while (i < t.length - 2 && t[i + 1] < x) i++; return v[i] + (v[i + 1] - v[i]) * Math.min(1, Math.max(0, (x - t[i]) / (t[i + 1] - t[i] || 1))); };

export interface ThroatChart { el: HTMLElement; story: ThroatStory; /** The moment that the picture shows, s. */ tick(t: number): void }
/** Null where the throat was held as it was made. `W`: width of the picture in its own units: text is 12 of them high. `H`: height of one plot. `side`: the two plots side by side, and not one under the other. `brief`: the marks in one line, for the strip of a phone. */
export function throatChart(d: MotorDesign, f: Firing, W: number, H = 104, side = false, brief = false): ThroatChart | null {
  const q = throatOf(d, f); if (!q || f.frames.length < 3) return null; const g = Math.sqrt(nozzlesOf(d)), t = f.frames.map((v) => v.t), D = f.frames.map((v) => v.throat / g), T = q.log.T.map((v) => v - 273.15), end = t[t.length - 1], w = side ? (W - GAP) / 2 : W, kids: Node[] = [];
  /** A plot: its left edge, top and bottom. */
  const box = (i: number) => ({ x: side ? i * (w + GAP) : 0, a: TOP + (side ? 0 : i * (H + GAP)), b: TOP + H + (side ? 0 : i * (H + GAP)) }), A = box(0), B = box(1), X = (o: { x: number }) => (v: number) => o.x + L + ((w - L - R) * v) / end, XA = X(A), XB = X(B), full = B.b + FOOT;
  const [ts, tk] = even(end, w < 330 ? 4 : 6); for (const o of [A, B]) for (let v = 0; v <= end + 1e-9; v += ts) { kids.push(svg('path', { d: `M${X(o)(v).toFixed(1)} ${o.a}V${o.b}`, class: 'grid' })); if (side || o === B) kids.push(text(X(o)(v), o.b + 15, `${v.toFixed(tk)}${v + ts > end + 1e-9 ? ' s' : ''}`, '', 'middle')); }
  const level = (o: { x: number }, y: number, s: string) => kids.push(svg('path', { d: `M${o.x + L} ${y.toFixed(1)}H${o.x + w - R}`, class: 'grid' }), text(o.x + L - 6, y + 4, s, '', 'end'));
  // the diameter
  const lo0 = Math.min(...D), hi0 = Math.max(...D), room = Math.max(0.1, hi0 - lo0), lo = lo0 - 0.2 * room, hi = hi0 + 0.2 * room, Y = (v: number) => A.b - ((A.b - A.a) * (v - lo)) / (hi - lo), [s1, k1] = even(hi - lo, 4); for (let v = Math.ceil(lo / s1) * s1; v <= hi; v += s1) level(A, Y(v), v.toFixed(k1));
  kids.push(svg('path', { d: `M${A.x + L} ${Y(D[0]).toFixed(1)}H${A.x + w - R}`, class: 'as-made' }), text(A.x + L, A.a - 6, 'Throat, mm', 'name'), svg('path', { d: pathOf(t, D, XA, Y, 0, end), class: 'th-d' }));
  // the marks, in the order in which they come
  const marks: { t: number; v: number; name: string; says: string; few: string; low?: boolean }[] = [], [a, b] = q.span, slope = q.starts >= 0 && q.rate > 0.005 && b > a;
  if (q.before - q.least > 0.01) { const i = D.indexOf(lo0); marks.push({ t: t[i], v: D[i], name: 'Narrowest', says: `${D[i].toFixed(2)} mm: particles froze on the cool wall`, few: `narrowest, ${D[i].toFixed(2)} mm`, low: true }); }
  if (q.starts >= 0) marks.push({ t: q.starts, v: at(t, D, q.starts), name: 'Wear starts', says: `after ${q.starts.toFixed(q.starts < 0.095 ? 2 : 1)} s`, few: `starts, ${q.starts.toFixed(q.starts < 0.095 ? 2 : 1)} s` });
  if (slope) { const v = at(t, D, b), u = v - 2 * q.rate * (b - a), up = 9; kids.push(svg('path', { d: `M${XA(a).toFixed(1)} ${(Y(u) - up).toFixed(1)}L${XA(b).toFixed(1)} ${(Y(v) - up).toFixed(1)}`, class: 'mk tan' })); marks.push({ t: b + 1e-6, v: NaN, name: 'Rate', says: `${q.rate.toFixed(3)} mm/s of radius, the mean from ${a.toFixed(1)} to ${b.toFixed(1)} s`, few: `${q.rate.toFixed(3)} mm/s` }); kids.push(text(XA((a + b) / 2) - 4, Y((u + v) / 2) - up - 5, '#', 'mk-n', 'end')); }
  marks.sort((p, r) => p.t - r.t).forEach((m, i) => { if (Number.isNaN(m.v)) { const e = kids.find((n) => n.textContent === '#'); if (e) e.textContent = String(i + 1); return; } kids.push(svg('circle', { cx: XA(m.t).toFixed(1), cy: Y(m.v).toFixed(1), r: 3.5, class: 'mk pt' }), text(XA(m.t) + (m.low && H < 80 ? 9 : 0), Y(m.v) + (m.low ? (H < 80 ? -7 : 17) : -8), String(i + 1), 'mk-n', 'middle')); });
  // the surface
  const kind = insertOf(d).loss.kind, melt = insertOf(d).loss.fail - 273.15, carbon = kind === 'carbon' || kind === 'char', most = Math.max(...T), top = Math.max(most * 1.12, Math.min((carbon ? BAND[1] : melt) * 1.06, most * 1.6)), Z = (v: number) => B.b - ((B.b - B.a) * Math.max(0, v)) / top, [s2] = even(top, 3);
  for (let v = 0; v <= top; v += s2) level(B, Z(v), v.toLocaleString('en-GB'));
  if (carbon) { const y1 = Math.max(B.a, Z(BAND[1])), y0 = Z(BAND[0]); if (y0 > y1) kids.push(svg('rect', { x: B.x + L, y: y1.toFixed(1), width: (w - L - R).toFixed(1), height: (y0 - y1).toFixed(1), class: 'band' }), text(B.x + w - R - 3, B.b - 5, w < 200 ? 'carbon reacts' : 'shaded: carbon starts to react', 'band-t', 'end')); }
  else if (melt < top) kids.push(svg('path', { d: `M${B.x + L} ${Z(melt).toFixed(1)}H${B.x + w - R}`, class: 'limit' }), text(B.x + w - R - 4, Z(melt) + (kind === 'melt' ? 15 : -5), 'it melts here', 'limit-t', 'end'));
  kids.push(text(B.x + L, B.a - 6, 'Its surface, °C', 'name'), svg('path', { d: pathOf(q.log.t, T, XB, Z, 0, end), class: 'th-t' })); for (const o of [A, B]) kids.push(svg('path', { d: `M${o.x + L} ${o.a}V${o.b}H${o.x + w - R}`, class: 'axis' }));
  const line = svg('path', { class: 'cursor' }), dots = [0, 1].map(() => svg('circle', { r: 4, cx: -9, class: 'dot' })) /* out of sight until a moment is given */; kids.push(line, ...dots);
  const pic = svg('svg', { viewBox: `0 0 ${W} ${full}`, role: 'img', 'aria-label': `Diameter of the throat and temperature of its surface against time. ${marks.map((m) => `${m.name}: ${m.says}`).join('. ')}` }, ...kids);
  const el = h('div', { className: brief ? 'th brief' : 'th' }, pic, h('ol', { className: 'marks' }, ...marks.map((m, i) => h('li', {}, h('b', { className: 'n' }, String(i + 1)), brief ? h('span', {}, m.few) : h('span', {}, h('b', {}, m.name), ` ${m.says}`)))));
  return { el, story: q, tick(now) { const v = Math.min(end, Math.max(0, now)), xa = XA(v).toFixed(1), xb = XB(v).toFixed(1); line.setAttribute('d', `M${xa} ${A.a}V${A.b}M${xb} ${B.a}V${B.b}`); dots[0].setAttribute('cx', xa); dots[0].setAttribute('cy', Y(at(t, D, v)).toFixed(1)); dots[1].setAttribute('cx', xb); dots[1].setAttribute('cy', Z(at(q.log.t, T, v)).toFixed(1)); } };
}
