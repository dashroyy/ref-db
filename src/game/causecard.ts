// The evidence on a lost motor, for a player who wants to name its cause before the report does (src/lib/game/cause.ts): the pressure beside its prediction, the pieces or the hot case, the numbers and the inspection record.
//
//   causeCard(e, o)     the card in place of the story, as long as the cause is open
//   verdictOf(e, said)  the lines that stay above the story after that: right or not, and what in the evidence pointed there
//   tally()             the count of this browser. count(...) adds an answer
import { BLAMES, CAUSES_KEY, REMARKS, addTo, against, heatLines, looksLike, numbersOf, pointed, readFrom, readTally, sayTally, type Blame, type Evidence, type Tally } from '../lib/game/cause.ts';
import { isWound } from '../lib/game/make.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import type { BurnBack } from '../lib/grain.ts';
import { lidOf } from '../lib/game/front.ts';
import { overall } from '../lib/game/outline.ts';
import { h, svg } from './dom.ts';
import { phone } from './size.ts';
import { axisOf, lastOf, pathOf, standOf } from './trace.ts';
import { iron } from './views.ts';
import { minus } from '../lib/game/words.ts';

// ---- the count ----
let mem: Tally = readTally(null), kept = true;
export const tally = (): Tally => { try { if (kept) mem = readTally(localStorage.getItem(CAUSES_KEY)); } catch { kept = false; } return mem; };
export const count = (code: string, motor: number, right: boolean): Tally => { mem = addTo(tally(), code, motor, right); try { localStorage.setItem(CAUSES_KEY, JSON.stringify(mem)); } catch { kept = false; /* private window: it counts as long as the page is open */ } return mem; };

// ---- the plots ----
const f1 = (v: number) => v.toFixed(1), TOP = 14, LOW = 22; let ids = 0;
/** The digits that a step needs, so that no mark on an axis is rounded. */
const placesOf = (v: number) => { let k = 0; while (k < 4 && Math.abs(v * 10 ** k - Math.round(v * 10 ** k)) > 1e-6) k++; return k; };
/** The frame of a plot: grid, both axes with their numbers, and the two scales. `hi`: the top of the upright axis. */
function frame(W: number, H: number, span: [number, number], hi: number, unit: string) {
  const l = 38, r = 10, y1 = H - LOW, [a, b] = axisOf(...span), [, top] = axisOf(0, hi), X = (t: number) => l + ((W - l - r) * (t - a)) / (b - a), Y = (v: number) => y1 - ((y1 - TOP) * v) / top, step = top / 5, k = placesOf(step), dt = (b - a) / 5, kt = placesOf(dt), id = `cause-${++ids}`;
  const kids: Node[] = [svg('clipPath', { id }, svg('rect', { x: l, y: TOP - 2, width: W - l - r, height: y1 - TOP + 2 }))]; for (let i = 0; i <= 5; i++) { const v = i * step, t = a + i * dt; if (i % (H < 190 ? 2 : 1) === 0) kids.push(svg('line', { x1: l, x2: W - r, y1: Y(v), y2: Y(v), class: 'grid' }), svg('text', { x: l - 5, y: Y(v) + 4, 'text-anchor': 'end' }, v.toFixed(k))); kids.push(svg('line', { x1: X(t), x2: X(t), y1, y2: y1 + 4, class: 'axis' }), svg('text', { x: Math.min(X(t), W - r - 6), y: H - 5, 'text-anchor': 'middle' }, `${t.toFixed(kt)}${i === 5 ? ' s' : ''}`)); }
  kids.push(svg('path', { d: `M${l} ${TOP}V${y1}H${W - r}`, class: 'axis' }), svg('text', { x: l + 6, y: TOP + 13, class: 'unit' }, unit)); return { l, r: W - r, y1, a, b, top, X, Y, kids, clip: `url(#${id})` };
}
/** A level across a plot with its name at the right end, above the line or under it. */
const level = (q: ReturnType<typeof frame>, v: number, name: string, under = false) => [svg('line', { x1: q.l, x2: q.r, y1: q.Y(v), y2: q.Y(v), class: 'limit' }), svg('text', { x: q.r - 4, y: q.Y(v) + (under ? 14 : -5), 'text-anchor': 'end', class: 'limit-t' }, name)];
/** Is there more room for the name of a level under its line than over it? `lines`: the curves that could run through it, in the right third of the plot. */
const roomUnder = (q: ReturnType<typeof frame>, v: number, lines: [ArrayLike<number>, ArrayLike<number>][]) => {
  const tall = (17 * q.top) / (q.y1 - TOP); let over = v + tall > q.top * 1.02 ? 1e9 : 0, under = 0; for (const [t, y] of lines) for (let i = 0; i < t.length; i++) if (t[i] > q.b - 0.36 * (q.b - q.a) && t[i] <= q.b) { if (y[i] >= v - 0.1 * tall && y[i] < v + tall) over++; if (y[i] <= v + 0.1 * tall && y[i] > v - tall) under++; } return under < over;
};
/** The pressure as the gauge wrote it, over the prediction for the same day, with the band that scatter and gauge explain. */
function pressure(e: Evidence, bb: BurnBack, seed: number, W: number, H: number): Node {
  const m = standOf(e.d, e.firing, bb, { seed }), p = standOf(e.d, e.planned, bb), b = e.broke, at = m.record.burst, end = at ? Math.min(lastOf(p.record), Math.max(0.12, 1.5 * at.t)) : lastOf(p.record), hi = Math.max(p.report.peak.v * (1 + e.band), m.report.peak.v, b ? b.holds : 0) * 1.04, q = frame(W, H, [0, end], hi, 'MPa');
  const n = p.record.t.length, few = Math.max(1, Math.floor((q.b * p.record.hz) / 300)), up: string[] = [], down: string[] = []; for (let i = 0; i < n && p.record.t[i] <= q.b; i += few) { const x = f1(q.X(p.record.t[i])); up.push(`${x} ${f1(q.Y(p.record.p[i] * (1 + e.band)))}`); down.unshift(`${x} ${f1(q.Y(p.record.p[i] * (1 - e.band)))}`); }
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `The pressure in this motor beside its prediction${b ? `. It ends at ${f1(b.was)} MPa, where the ${b.went === 'front' ? 'front gave way' : 'case broke'}` : ''}` }, ...q.kids, svg('path', { d: `M${[...up, ...down].join('L')}Z`, class: 'band', 'clip-path': q.clip }), ...(b ? level(q, b.holds, `A sound ${{ case: 'tube', dome: 'dome', closure: 'closure', front: 'front' }[b.went]} holds this`, roomUnder(q, b.holds, [[p.record.t, p.record.p]])) : []),
    svg('path', { d: pathOf(p.record.t, p.record.p, q.X, q.Y, 0, q.b), class: 'cond', 'clip-path': q.clip }), svg('path', { d: pathOf(m.record.t, m.record.p, q.X, q.Y, 0, at ? at.t : q.b), class: 'live raw', 'clip-path': q.clip }), ...(at ? [svg('path', { d: `M${f1(q.X(at.t) - 5)} ${f1(q.Y(at.p) - 5)}l10 10m0 -10l-10 10`, class: 'end-x' })] : []));
}
/** The case at its hottest place, from ignition until it cools: as it was, and as predicted. */
function heating(e: Evidence, W: number, H: number): Node {
  const x = e.heated!, l = heatLines(e), top = Math.max(x.was, x.plan, x.limit) * 1.08, when = l.was.t[l.was.T.reduce((a, v, i, T) => (v > T[a] ? i : a), 0)], q = frame(W, H, [0, Math.min(l.was.t[l.was.t.length - 1], Math.max(2.2 * when, 2 * e.firing.burnTime))], top, '°C'), T = (v: Float64Array) => Array.from(v, (c) => Math.max(0, c));
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `The temperature of the case at its hottest place, beside its prediction. It gets to ${Math.round(x.was)} °C; the prediction to ${Math.round(x.plan)} °C` }, ...q.kids, ...level(q, x.limit, 'Limit of the case', roomUnder(q, x.limit, [[l.was.t, l.was.T], [l.plan.t, l.plan.T]])), svg('line', { x1: q.X(e.firing.burnTime), x2: q.X(e.firing.burnTime), y1: TOP, y2: q.y1, class: 'grid' }), svg('text', { x: q.X(e.firing.burnTime) + 4, y: q.y1 - 6 }, 'End of the burn'),
    svg('path', { d: pathOf(l.plan.t, T(l.plan.T), q.X, q.Y, 0, q.b), class: 'cond', 'clip-path': q.clip }), svg('path', { d: pathOf(l.was.t, T(l.was.T), q.X, q.Y, 0, q.b), class: 'live heat', 'clip-path': q.clip }));
}

// ---- the pieces and the hot case ----
/** Even numbers from 0 to 1 that stay the same for a motor. */
const dice = (seed: number) => { let a = (Math.imul(seed + 1, 0x9e3779b1) ^ 0x2545f491) >>> 0; return () => { a = (Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0; return ((a ^ (a >>> 13)) >>> 0) / 4294967296; }; };
/** The body of the motor from the side: where its tube begins and ends, its half height, and the nozzle. Long motors are drawn a little shorter, so that something can be seen on them. */
function body(e: Evidence, W: number, H: number) { const L = overall(e.d).length, R = Math.min(H * 0.27, Math.max(H * 0.17, ((W - 60) * e.d.caseOd) / L / 2)), x0 = 34 + R * 0.6, x1 = W - 40 - R * 1.1; return { R, x0, x1, dome: R * Math.max(0.35, Math.min(1, e.d.dome ?? 0.5)), y: H / 2 }; }
const domeAt = (x: number, y: number, R: number, D: number) => `M${f1(x)} ${f1(y - R)}C${f1(x - D * 0.75)} ${f1(y - R)} ${f1(x - D)} ${f1(y - R * 0.5)} ${f1(x - D)} ${f1(y)}S${f1(x - D * 0.75)} ${f1(y + R)} ${f1(x)} ${f1(y + R)}Z`, nozzleAt = (x: number, y: number, R: number) => `M${f1(x)} ${f1(y - R)}h${f1(R * 0.22)}v${f1(R * 0.62)}l${f1(R * 0.8)} ${f1(-R * 0.3)}v${f1(R * 1.36)}l${f1(-R * 0.8)} ${f1(-R * 0.3)}v${f1(R * 0.62)}h${f1(-R * 0.22)}Z`;
/** The front end beside the tube, which begins at x: a dome, or the flat or dished front of this motor with its plug. */
const headOf = (d: MotorDesign, x: number, y: number, R: number, D: number, tall = 1) => { const f = d.front; if (!f) return domeAt(x, y, R, D); const t = R * 0.24, r = R * tall, plug = `M${f1(x - t)} ${f1(y - R * 0.2)}h${f1(-R * 0.16)}v${f1(R * 0.4)}h${f1(R * 0.16)}Z`; return (f.kind === 'flat' || lidOf(d) === 'flat' ? `M${f1(x)} ${f1(y - r)}H${f1(x - t)}V${f1(y + r)}H${f1(x)}Z` : `M${f1(x)} ${f1(y - r)}H${f1(x - t * 0.6)}C${f1(x - t - R * 0.3)} ${f1(y - r * 0.5)} ${f1(x - t - R * 0.3)} ${f1(y + r * 0.5)} ${f1(x - t * 0.6)} ${f1(y + r)}H${f1(x)}Z`) + (f.kind !== 'flat' && lidOf(d) !== 'flat' ? '' : plug); };
/** The parts laid out on the floor as they were found: the tear with its two edges, or what let go. And the broken edge from near. */
function pieces(e: Evidence, W: number, H: number, seed: number): Node {
  const b = e.broke!, front = b.went === 'front' ? e.d.front!.kind : null, let_ = b.went === 'closure' || (front && front !== 'flat'), held = front ?? e.d.joint, top = H - 74, g = body(e, W, top), r = dice(seed), kids: Node[] = [], put = (d: string, cls: string) => kids.push(svg('path', { d, class: cls })), { R, x0, x1, y } = g, wound = isWound(e.d), spot = b.spot, tube = b.went === 'case', at = x0 + (x1 - x0) * (0.3 + 0.4 * r());
  if (tube) { // the tube in two halves, moved apart: both edges of the tear can be seen
    const open = R * 0.62, N = 26, edge = Array.from({ length: N + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / N, k = Math.min(1, Math.abs(x - at) / (0.5 * (x1 - x0))); return [x, (r() - 0.5) * (wound ? 9 : 4) + (spot ? k * 3 : 0)]; }), line = (s: 1 | -1) => edge.map(([x, v]) => `${f1(x)} ${f1(y + s * open * 0.5 + v)}`), half = (s: 1 | -1) => `M${line(s).join('L')}L${f1(x1)} ${f1(y + s * (R + open * 0.5))}H${f1(x0)}Z`;
    put(headOf(e.d, x0 - 14, y, R, g.dome), 'piece'); put(half(-1), 'piece'); put(half(1), 'piece'); put(nozzleAt(x1 + 12, y, R), 'piece'); for (const s of [-1, 1] as const) put(`M${line(s).join('L')}`, spot ? 'edge' : wound ? 'edge torn' : 'edge lip');
    if (spot) { if (!wound) for (const s of [-1, 1] as const) for (const way of [-1, 1]) for (let k = 1; k < 7; k++) { const x = at + way * k * 15; if (x > x0 + 8 && x < x1 - 8) put(`M${f1(x + way * 4)} ${f1(y + s * (open * 0.5 + 4))}L${f1(x)} ${f1(y + s * (open * 0.5 + 9))}L${f1(x + way * 5)} ${f1(y + s * (open * 0.5 + 12))}`, 'grain'); } kids.push(svg('ellipse', { cx: at, cy: y - open * 0.5 - 1, rx: 6, ry: 3.4, class: 'spot' }), svg('ellipse', { cx: at, cy: y + open * 0.5 + 1, rx: 6, ry: 3.4, class: 'spot' }), svg('circle', { cx: at, cy: y, r: Math.max(14, open * 0.95), class: 'ring' })); }
  } else if (b.went === 'dome') { put(`M${f1(x0)} ${f1(y - R)}H${f1(x1)}V${f1(y + R)}H${f1(x0)}l5 ${f1(-R * 0.5)}l-6 ${f1(-R * 0.4)}l5 ${f1(-R * 0.5)}Z`, 'piece'); put(nozzleAt(x1 + 1, y, R), 'piece'); const D = g.dome; [[-0.62, -8], [0, -20], [0.62, -8]].forEach(([k, dx]) => { const c = y + k * R * 1.25, s = R * 0.36; put(`M${f1(x0 + dx - 6)} ${f1(c - s)}l${f1(-D * 0.7)} ${f1(s * (0.3 - k * 0.5))}l${f1(-3 - r() * 3)} ${f1(s * 0.9)}l${f1(D * 0.75)} ${f1(s * (0.6 - k * 0.5))}l${f1(3 + r() * 2)} ${f1(-s)}Z`, 'piece'); }); if (spot) kids.push(svg('circle', { cx: x0 - g.dome * 0.6 - 10, cy: y, r: 13, class: 'ring' })); }
  else if (front) { // the front lies before the tube, and between them what held it
    const X = x0 + 20, far = X - 30, low = front === 'flat' ? 0.9 : 0.94; put(front === 'flat' ? `M${f1(X)} ${f1(y - R)}H${f1(x1)}V${f1(y + R)}H${f1(X)}l3 ${f1(-R * 0.12)}l-5 ${f1(-R * 0.06)}H${f1(X + 14)}V${f1(y - R * 0.82)}H${f1(X - 2)}l5 ${f1(-R * 0.06)}Z` : `M${f1(X)} ${f1(y - R)}H${f1(x1)}V${f1(y + R)}H${f1(X)}Z`, 'piece'); put(nozzleAt(x1 + 1, y, R), 'piece'); put(headOf(e.d, far, y, R, g.dome, low), 'piece');
    if (front === 'flat') for (const s of [-1, 1]) put(`M${f1(far)} ${f1(y + s * R * low)}l3 ${f1(-s * 3)}l-2 ${f1(-s * 4)}`, 'edge torn');
    if (front === 'bolts') for (const k of [-0.84, -0.5, 0.5, 0.84]) { put(`M${f1(X)} ${f1(y + k * R)}h-8l-3 1.5`, 'bolt'); put(`M${f1(far)} ${f1(y + k * R)}h6l3 -1.5`, 'bolt'); }
    if (front === 'ring') { put(`M${f1(far + 9)} ${f1(y - R * 0.9)}h4.5V${f1(y + R * 0.9)}h-4.5Z`, 'piece'); for (const s of [-1, 1]) put(`M${f1(X)} ${f1(y + s * R * 0.9)}h5l2 ${f1(s * 2)}l5 0`, 'edge torn'); }
    if (front === 'thread') for (const s of [-1, 1]) put(`M${f1(X)} ${f1(y + s * R * 0.92)}${'l3.4 1.5l3.4 -1.5'.repeat(4)}`, 'edge torn');
    if (front === 'pins') for (const s of [-1, 1]) put(`M${f1(X)} ${f1(y + s * R * 0.5 - 5)}h11a5 5 0 0 1 0 10H${f1(X)}`, 'edge torn');
  } else { put(headOf(e.d, x0 + 1, y, R, g.dome), 'piece'); put(`M${f1(x0)} ${f1(y - R)}H${f1(x1 - 26)}V${f1(y + R)}H${f1(x0)}Z`, 'piece'); put(nozzleAt(x1 + 14, y, R), 'piece'); const bolted = e.d.joint !== 'thread' && e.d.joint !== 'pins'; for (const k of [-0.86, -0.45, 0.45, 0.86]) if (bolted) { put(`M${f1(x1 - 26)} ${f1(y + k * R)}h9l3 1.5`, 'bolt'); put(`M${f1(x1 + 14)} ${f1(y + k * R)}h-8l-3 -1.5`, 'bolt'); } if (!bolted) for (const s of [-1, 1]) put(`M${f1(x1 - 26)} ${f1(y + s * R)}${'l4 1.5l-4 1.5'.repeat(3)}`, 'edge torn'); }
  // the edge of the break, looked at from the front: the wall is its height
  const w = Math.min(300, W - 150), X0 = 12, Y0 = top + 16, T = 30; kids.push(svg('text', { x: X0, y: Y0 - (wound ? 11 : 5), class: 'name' }, let_ ? 'What held it' : spot ? 'The edge where the tear starts' : 'The edge of the tear, all along'));
  if (let_) { const all = 7; for (let i = 0; i < all; i++) { const x = X0 + 10 + ((w - 20) * i) / (all - 1), t = held; put(t === 'ring' ? `M${f1(x - 15)} ${Y0 + 4}h12v9l4 2l-2 5h16v8h-30Z` : t === 'thread' ? `M${f1(x - 14)} ${Y0 + 22}l7 -7l7 2l7 -5l7 10Z` : t === 'pins' ? `M${f1(x - 9)} ${Y0 + 4}h18v22h-18ZM${f1(x - 4)} ${Y0 + 12}h8v14h-8Z` : `M${f1(x - 5)} ${Y0 + 3}h10v9l-3 5l3 5v5h-10v-5l3 -5l-3 -5Z`, 'piece'); } }
  else if (wound) { put(`M${X0} ${Y0}h${w}v${T}h${-w}Z`, 'piece'); for (let i = 1; i < 6; i++) put(`M${X0} ${Y0 + i * 5}H${spot && i > 1 ? X0 + w * 0.36 : X0 + w}${spot && i > 1 ? `M${X0 + w * 0.64} ${Y0 + i * 5}H${X0 + w}` : ''}`, 'fibre'); if (spot) for (let i = 2; i < 6; i++) put(`M${X0 + w * 0.36} ${Y0 + i * 5}l${f1(6 + 9 * r())} ${f1(3 - 6 * r())}M${X0 + w * 0.64} ${Y0 + i * 5}l${f1(-6 - 9 * r())} ${f1(3 - 6 * r())}`, 'fibre broken'); else for (let i = 0; i < 24; i++) put(`M${f1(X0 + (w * (i + 0.5)) / 24)} ${Y0}l${f1(4 * r() - 2)} ${f1(-3 - 4 * r())}`, 'fibre broken'); }
  else if (spot) { put(`M${X0} ${Y0}h${w}v${T}h${-w}Z`, 'piece'); const a = Math.max(5, (T * spot.deep) / spot.wall), c = Math.min(w * 0.3, Math.max(16, 9 * Math.sqrt(spot.long))), cx = X0 + w / 2; if (spot.open) put(`M${f1(cx - c)} ${Y0 + T}A${f1(c)} ${f1(a)} 0 0 1 ${f1(cx + c)} ${Y0 + T}Z`, 'spot'); else kids.push(svg('ellipse', { cx, cy: Y0 + T / 2, rx: c, ry: Math.min(T / 2 - 2, a / 2 + 1), class: 'spot' })); for (const way of [-1, 1]) for (let k = 0; k < 9; k++) { const x = cx + way * (c + 8 + k * 11); if (Math.abs(x - cx) < w / 2 - 6) put(`M${f1(x + way * 6)} ${Y0 + 3}L${f1(x)} ${Y0 + T / 2}L${f1(x + way * 6)} ${Y0 + T - 3}`, 'grain'); } }
  else { put(`M${X0} ${Y0 + 5}h${w}v${T - 10}h${-w}Z`, 'piece'); for (let x = 4; x < w - 10; x += 7) put(`M${X0 + x} ${Y0 + T - 6}l9 ${-(T - 12)}`, 'grain'); }
  if (!let_ && !wound) { const x = X0 + w + 12, dy = spot ? 0 : 5; put(`M${x} ${Y0 + dy}v${T - 2 * dy}M${x - 4} ${Y0 + dy}h8M${x - 4} ${Y0 + T - dy}h8`, 'size'); kids.push(svg('text', { x: x + 9, y: Y0 + T / 2 + 4 }, spot ? `wall ${spot.wall.toFixed(2)} mm` : 'drawn thin')); }
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, ...kids);
}
/** The case as an infrared camera sees it when it is at its hottest, with the scale of the colours. */
function hotCase(e: Evidence, W: number, H: number, seed: number): Node {
  const x = e.heated!, g = body(e, W, H - 40), r = dice(seed), { R, x0, x1, y, dome } = g, lo = Math.min(0, Math.floor(Math.min(x.rest, x.other) / 50) * 50), hi = Math.ceil(x.was / 50) * 50, col = (T: number) => { const c = iron(Math.max(0.03, Math.min(1, (T - lo) / (hi - lo)))); return `rgb(${c.map((v) => Math.round(255 * Math.max(0, Math.min(1, v)))).join(',')})`; }, ends = x.where === 'ends', tube = ends ? x.other : x.rest, tip = ends ? x.was : x.other, id = `cause-${++ids}`, kids: Node[] = [], put = (d: string, fill: string, more: Record<string, string> = {}) => kids.push(svg('path', { d, fill, ...more }));
  const fade = (k: string, a: number, b: number) => svg('linearGradient', { id: `${id}${k}`, x1: 0, x2: 1, y1: 0, y2: 0 }, svg('stop', { offset: 0, 'stop-color': col(a) }), svg('stop', { offset: 0.08, 'stop-color': col(tube) }), svg('stop', { offset: 0.92, 'stop-color': col(tube) }), svg('stop', { offset: 1, 'stop-color': col(b) }));
  kids.push(svg('defs', {}, fade('t', tip, tip), svg('filter', { id: `${id}b`, x: '-30%', y: '-60%', width: '160%', height: '220%' }, svg('feGaussianBlur', { stdDeviation: 4 })), svg('clipPath', { id: `${id}c` }, svg('rect', { x: x0, y: y - R, width: x1 - x0, height: 2 * R }))));
  put(nozzleAt(x1, y, R), col(Math.min(tip, x.rest)), { class: 'rim' }); put(headOf(e.d, x0 + 1, y, R, dome), col(tip), { class: 'rim' }); put(`M${f1(x0)} ${f1(y - R)}H${f1(x1)}V${f1(y + R)}H${f1(x0)}Z`, `url(#${id}t)`, { class: 'rim' });
  const p = x.patch, L = x1 - x0; if (p) { const w = Math.max(14, p.share * L), from = x0 + (L - w) * r(), clip = { 'clip-path': `url(#${id}c)` }, spots = p.turn ? [[y + (r() - 0.5) * R * 0.4, Math.max(8, 2 * R * Math.sin(Math.min(1, p.turn) * Math.PI) * 0.92)]] : Array.from({ length: p.count }, (_, i) => [y + (p.count > 1 ? (i / (p.count - 1) - 0.5) * 1.1 * R : 0), 7]);
    for (const [cy, t] of spots) kids.push(svg('g', clip, svg('rect', { x: from - 5, y: cy - t / 2 - 4, width: w + 10, height: t + 8, rx: 6, fill: col((x.was + x.rest) / 2), filter: `url(#${id}b)` }), svg('rect', { x: from + 2, y: cy - t / 2 + 1, width: w - 4, height: Math.max(3, t - 2), rx: 4, fill: col(x.was), filter: `url(#${id}b)` }))); if (x.through) kids.push(svg('ellipse', { cx: from + w / 2, cy: spots[0][0], rx: 5, ry: 3.500, class: 'hole' })); }
  else if (x.through) kids.push(svg('ellipse', { cx: ends ? x1 - 8 : x0 + L * (0.2 + 0.6 * r()), cy: y, rx: 6, ry: 4, class: 'hole' }));
  const N = 24, w = Math.min(260, W - 130), X0 = 40, Y = H - 26; for (let i = 0; i < N; i++) kids.push(svg('rect', { x: f1(X0 + (w * i) / N), y: Y, width: f1(w / N + 0.5), height: 9, fill: col(lo + ((hi - lo) * (i + 0.5)) / N) })); for (const v of [lo, x.limit, hi]) kids.push(svg('line', { x1: f1(X0 + (w * (v - lo)) / (hi - lo)), x2: f1(X0 + (w * (v - lo)) / (hi - lo)), y1: Y - 3, y2: Y + 12, class: 'tick' }), svg('text', { x: f1(X0 + (w * (v - lo)) / (hi - lo)), y: v === x.limit ? Y - 7 : Y + 22, 'text-anchor': 'middle' }, v === x.limit ? `limit ${v}` : `${v}${v === hi ? ' °C' : ''}`));
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, ...kids);
}

// ---- the card ----
export interface CardOf { bb: BurnBack; /** Of the gauges of this motor. */ seed: number; /** The motor, from 1. */ no: number; /** An answer, or null for “Show me”. */ say(b: Blame | null): void }
const table = (cap: string, rows: Node[]) => h('table', {}, h('caption', {}, cap), h('tbody', {}, ...rows)), figure = (pic: Node, ...cap: (Node | string)[]) => h('figure', {}, h('figcaption', {}, ...cap), pic), key = (cls: string, text: string) => h('span', { className: `k ${cls}` }, text);
export function causeCard(e: Evidence, o: CardOf): Node[] {
  const W = phone() ? 340 : 500, H = phone() ? 180 : 210, burst = !!e.broke, seed = o.seed, was = `Motor ${o.no}`, numbers = table('The numbers', numbersOf(e).map(([a, b, c]) => h('tr', {}, h('th', { scope: 'row' }, a, ...(c ? [h('small', {}, c)] : [])), h('td', { className: 'n' }, b)))), record = table('Inspection record', e.record.map(([a, b]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b))));
  return [h('div', { className: 'ask' }, h('p', {}, h('b', {}, 'What was this motor lost to? '), `${burst ? 'Here is what is left of it' : 'Here is what the stand and the camera recorded'}. Name the cause, or let the report tell it.`), h('button', { type: 'button', id: 'b-tell', textContent: 'Show me', onclick: () => o.say(null) })),
    h('div', { className: 'evidence' },
      figure(pressure(e, o.bb, seed, W, H), h('b', {}, 'Pressure'), key('live', was), key('cond', 'predicted for this day'), key('band', 'scatter')), ...(burst ? [] : [figure(heating(e, W, H), h('b', {}, 'Case at its hottest place'), key('live heat', was), key('cond', 'predicted'))]),
      h('figure', { className: 'left' }, h('figcaption', {}, h('b', {}, burst ? 'The pieces' : 'The case, by infrared camera')), burst ? pieces(e, W, H, seed) : hotCase(e, W, H, seed), h('p', {}, minus(looksLike(e))), h('small', {}, burst ? 'Drawn by the game from what broke in the model.' : `Drawn by the game from the temperatures of the model.${e.heated!.patch ? ' Where the hot place lies along the tube is not computed.' : ''}`)),
      ...(burst ? [h('div', { className: 'papers' }, numbers), h('div', { className: 'papers' }, record)] : [h('div', { className: 'papers' }, numbers, record)])),
    h('div', { className: 'causes', role: 'group', 'aria-label': 'The cause' }, ...BLAMES.map((b) => h('button', { type: 'button', 'data-cause': b.key, onclick: () => o.say(b.key) }, h('b', {}, b.name), h('small', {}, b.about))))];
}
/** `said`: what the player named, or null after “Show me”. `n` picks the last word. `now`: the count, if this answer has gone into it. */
export function verdictOf(e: Evidence, said: Blame | null, n: number, now: Tally | null): Node[] {
  const is = readFrom(e)!, name = BLAMES.find((b) => b.key === is)!.name, low = `${name[0].toLowerCase()}${name.slice(1)}`, right = said === is, pick = (v: string[]) => v[n % v.length];
  return [h('div', { className: `named ${said ? (right ? 'yes' : 'no') : ''}`, role: 'status' }, h('h4', { tabIndex: -1 }, !said ? name : right ? `Right: ${low}` : `Not this time. It was ${low}`), ...(said && !right ? [h('p', {}, minus(against(e, said)))] : []), h('p', {}, minus(pointed(e))), ...(said ? [h('p', { className: 'hint' }, `${pick(REMARKS[right ? 'right' : 'wrong'])}${now ? ` ${sayTally(now)} so far.` : ''}`)] : []))];
}
