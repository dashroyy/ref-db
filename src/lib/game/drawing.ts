// The motor on paper: cut along its axis, to a usual scale of a drawing, with hatching by material, its main dimensions and the item numbers of its parts. And the charge
// cut across. All in millimetres of paper, y downwards. Every line is worked out here, with no pattern and no clip path: a printer gets sharp lines, and two copies of a
// drawing can stand in one page. The shapes are those of outline.ts, so the drawing shows what the game weighs and fires. No DOM.
//
//   drawingOf(d, W, H)      the section: `svg` for the inside of an <svg> of w × h mm, the scale, the break, and the stations of the cuts across
//   acrossOf(d, x, scale)   the charge cut across at x mm from its front, with the flame a third and two thirds of the way
//   scaleFor, hatch, keep   the pieces of it, for the tests
//
// A motor that is too long for the paper is broken inside its charge, as drawings do. The scale holds on both sides of the break, and a dimension across it is the true one.
// Features that stand in a circle (nozzles, holes, bolts, pins) are turned into the plane of the cut, also when their number is odd.
import { frontRadii } from '../grain.ts';
import type { Port } from '../grain.ts';
import { radiiAt } from '../grain3d.ts';
import { caseRi, chargeOf, grainOd, liningOd, nozzlesOf, type MotorDesign } from './motor.ts';
import { bodiesOf, circlesOf, isLoose, lastWebOf } from './free.ts';
import { barsUp, holdersOf } from './grid.ts';
import { oneOf } from './nozzlepath.ts';
import { boltsOf, caseWall, frontPinsAt, oringOf, oringsOf, overall, pinsAt, solidsOf, type PartKey, type Pt } from './outline.ts';
import { sizeOf } from './size.ts';
import { runs } from './sketch.ts';

/** The scales that a drawing may have, 1:s. */
export const SCALES = [1, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];
/** The numbers of the parts, on the section and in the list of parts. */
export const ITEMS: Record<PartKey, number> = { case: 1, insulation: 2, charge: 3, plug: 4, closure: 5, throat: 6, cone: 7, seal: 8, bolts: 9, grid: 10, lid: 11, lock: 12 };

const f2 = (v: number) => String(+v.toFixed(2)), dim = (v: number) => String(+v.toFixed(v < 999.95 ? 1 : 0)), esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const move = (p: Pt[], close = false) => (p.length ? `M${p.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}${close ? 'Z' : ''}` : '');
const thin = '.13', line = '.25', dims = '.13'; // widths of the lines, mm: hatching, outlines, dimensions
const stroke = (d: string, w: string, more = '') => (d ? `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}"${more}/>` : ''), fill = (d: string, c: string) => (d ? `<path d="${d}" fill="${c}" fill-rule="evenodd"/>` : '');
const text = (x: number, y: number, s: string, size = 2.5, more = '') => `<text x="${f2(x)}" y="${f2(y)}" font-size="${size}" text-anchor="middle"${more}>${esc(s)}</text>`;

/** What is left of a closed outline on one side of a straight line: where the coordinate `i` is above `v` (side 1), or below it (−1). */
export function keep(p: Pt[], i: 0 | 1, v: number, side: 1 | -1): Pt[] {
  const out: Pt[] = []; p.forEach((a, k) => { const b = p[(k + 1) % p.length], here = side * (a[i] - v) >= 0, there = side * (b[i] - v) >= 0; if (here) out.push(a); if (here !== there) { const t = (v - a[i]) / (b[i] - a[i]), q: Pt = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; q[i] = v; out.push(q); } }); return out;
}
/** Straight lines at an angle (degrees), `gap` apart, where they lie inside the outlines. A hole in an outline stays empty, and the lines of two outlines in one drawing fall on each other. */
export function hatch(rings: Pt[][], angle: number, gap: number): [Pt, Pt][] {
  const a = (angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), turned = rings.map((r) => r.map(([x, y]): Pt => [x * c + y * s, y * c - x * s])), ys = turned.flat().map((p) => p[1]), out: [Pt, Pt][] = [], back = (x: number, y: number): Pt => [x * c - y * s, x * s + y * c]; if (!ys.length) return out;
  const low = ys.reduce((p, q) => Math.min(p, q)), high = ys.reduce((p, q) => Math.max(p, q)); for (let j = Math.ceil(low / gap); j * gap < high; j++) {
    const y = j * gap, xs: number[] = []; for (const r of turned) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (p[1] > y !== q[1] > y) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); });
    xs.sort((p, q) => p - q); for (let i = 1; i < xs.length; i += 2) if (xs[i] - xs[i - 1] > 0.05) out.push([back(xs[i - 1], y), back(xs[i], y)]); } return out;
}
/** Dots in rows, for the propellant. */
function dotted(rings: Pt[][], gap: number): string { let s = ''; for (const [[x0, y], [x1]] of hatch(rings, 0, gap / 2)) { const odd = Math.abs(Math.round((2 * y) / gap)) % 2, a = Math.min(x0, x1), b = Math.max(x0, x1); for (let i = Math.ceil((a + 0.3) / gap - odd / 2); (i + odd / 2) * gap < b - 0.3; i++) s += `M${f2((i + odd / 2) * gap)} ${f2(y)}h0`; } return s && `<path d="${s}" fill="none" stroke="#000" stroke-width=".28" stroke-linecap="round"/>`; }

type Look = { lines?: number[]; gap?: number; grey?: string; dots?: number };
/** How each stuff is hatched. Two that touch never have the same lines. */
const LOOKS: Record<string, Look> = { case: { lines: [45], gap: 1 }, closure: { lines: [-45], gap: 1.3 }, lock: { grey: '#000' }, insulation: { grey: '#8a8a8a' }, wrap: { lines: [0], gap: 0.75 }, insert: { lines: [45, -45], gap: 0.95 }, backing: { lines: [-45], gap: 0.6 }, cone: { lines: [75], gap: 0.8 }, sleeve: { lines: [0], gap: 0.5 }, filler: { dots: 1.1 }, 'k-prop': { dots: 2.4 }, 'k-prop2': { dots: 1.7 }, bolt: {}, seal: { grey: '#000' },
  grid: { grey: '#000' } }; // thin sections are black, as on a drawing by hand

/** The largest scale at which the motor fits into the paper, and how much of its charge has to be left out for that, mm. A motor is broken only if it would be a thin strip without the break. */
export function scaleFor(len: number, dia: number, charge: number, W: number, H: number, od = dia): { scale: number; gone: number } {
  const last = SCALES[SCALES.length - 1], whole = SCALES.find((s) => dia / s <= H && len / s <= W) ?? last; if (od / whole >= STRIP) return { scale: whole, gone: 0 };
  const s = SCALES.find((q) => dia / q <= H && (len - charge) / q + LEAST <= W) ?? last, gone = len - (W - GAP) * s; return s >= whole || gone <= 0 ? { scale: whole, gone: 0 } : { scale: s, gone };
}
const STRIP = 27, LEAST = 34, GAP = 3; // mm of paper: a case thinner than this is a strip; the charge that has to be left beside a break; the width of the break

/** A dimension line with its arrows, lying (`up` false) or standing. a < b, both along the line, and `at` across it. The text moves out behind b where it does not fit, and past a line at `over` that it would touch. */
function measure(a: number, b: number, at: number, s: string, up: boolean, over = -1): string {
  const p = (u: number, v: number): Pt => (up ? [v, u] : [u, v]), wide = 0.47 * 2.5 * s.length, inside = b - a > 5.2, fits = b - a > wide + 5, tip = (u: number, dir: number) => move([p(u, at), p(u + 2 * dir, at - 0.36), p(u + 2 * dir, at + 0.36)], true), out = 3.4, start = b + out > over - wide - 0.6 && b + out < over + 0.9 ? over + 0.9 : b + out, mid = fits || (inside && b - a > wide + 1) ? (a + b) / 2 : start + wide / 2;
  const from = inside ? a : a - out, to = inside ? b : b + out, [x, y] = p(mid, at - 0.8), far = mid > b ? mid + wide / 2 : to; return `${stroke(move([p(from, at), p(far, at)]), dims)}<path d="${tip(a, inside ? 1 : -1)}${tip(b, inside ? -1 : 1)}" fill="#000"/>${text(x, y, s, 2.5, up ? ` transform="rotate(-90 ${f2(x)} ${f2(y)})"` : '')}`;
}

export interface Drawing { svg: string; w: number; h: number; scale: number; gone: number; cuts: { name: string; x: number }[]; items: number[]; tall: number }
/** The section of the motor on a paper of W × H mm, front at the left. `H` is the most room; `h` is what it takes. */
export function drawingOf(d: MotorDesign, W = 180, H = 80): Drawing {
  const k = sizeOf(d), all = overall(d), L = d.grainLength, o = oneOf(d), n = nozzlesOf(d), wall = caseWall(d), R = d.caseOd / 2, c = chargeOf(d), wide = all.dia > d.caseOd + 0.8, UP = 12.5, DOWN = 18.2, LEFT = 9.5, RIGHT = wide ? 21.8 : 15.8;
  // several exits can reach past the case, so the height is that of all the solids
  const solids = solidsOf(d), top = Math.max(all.dia / 2, ...solids.map((s) => ((s.at ?? 0) + Math.max(...s.outline.map((p) => p[1]))) * k)), { scale: S, gone } = scaleFor(all.length, 2 * top, L, W - LEFT - RIGHT, H - UP - DOWN, d.caseOd);
  // where the charge is broken: where the fewest of its steps go missing, and else in the middle
  const line_ = runs(d, c, 1), steps = [...new Set(line_.flatMap((q) => q.line.map((p) => p[0])))].filter((x) => x > 1 && x < L - 1), side = 13 * S, from = side, to = L - gone - side, places = to > from ? Array.from({ length: 41 }, (_, i) => from + ((to - from) * i) / 40) : [(L - gone) / 2], lost = (a: number) => steps.reduce((n_, x) => n_ + (x > a && x < a + gone ? 1 : x > a - 3 * S && x < a + gone + 3 * S ? 0.4 : 0), 0), a0 = gone ? places.reduce((p, q) => { const u = lost(q) - lost(p); return u < -1e-9 || (u < 1e-9 && Math.abs(q - (L - gone) / 2) < Math.abs(p - (L - gone) / 2) - 1e-6) ? q : p; }) : 0;
  const A = gone ? a0 - L / 2 : Infinity, B = A + gone, half = top / S, y0 = UP + half, length = (all.length - gone) / S + (gone ? GAP : 0), x0 = LEFT + (W - LEFT - RIGHT - length) / 2, X = (x: number) => x0 + (x <= A + 1e-6 ? (x - all.head) / S : (x - all.head - gone) / S + GAP), Y = (y: number) => y0 - y / S, at = ([x, y]: Pt): Pt => [X(x), Y(y)], sides: [number, number][] = gone ? [[-Infinity, A], [B, Infinity]] : [[-Infinity, Infinity]];

  const out: string[] = [], targets = new Map<PartKey, { p: Pt; good: number }>(), point = (part: PartKey, x: number, y: number) => { targets.set(part, { p: [x, y], good: Infinity }); };
  /** One body: filled, hatched and outlined, with no line along the break or along the axis. `rest`: outlines of the same body, whose common edges are not drawn. */
  const body = (rings: Pt[][], look: Look, rest: Pt[][] = []) => {
    for (const [lo, hi] of sides) {
      const rs = rings.map((r) => { let q = r; if (hi < Infinity) q = keep(q, 0, hi, -1); if (lo > -Infinity) q = keep(q, 0, lo, 1); return q; }).filter((r) => r.length > 2); if (!rs.length) continue; const paper = rs.map((r) => r.map(at));
      out.push(fill(paper.map((r) => move(r, true)).join(''), look.grey ?? '#fff')); for (const g of look.lines ?? []) out.push(stroke(hatch(paper, g, look.gap!).map((q) => move(q)).join(''), thin)); if (look.dots) out.push(dotted(paper, look.dots));
      out.push(stroke(rs.map((r, i) => { let t = '', open = false; const others = rest.filter((m) => m !== rings[i]); r.forEach((p, j) => {
        const q = r[(j + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return; if ((p[0] === q[0] && (p[0] === lo || p[0] === hi)) || (Math.abs(p[1]) < 1e-6 && Math.abs(q[1]) < 1e-6)) { open = false; return; }
        for (const [a, b] of bare(p, q, l, others)) { const u = at([p[0] + ((q[0] - p[0]) * a) / l, p[1] + ((q[1] - p[1]) * a) / l]), v = at([p[0] + ((q[0] - p[0]) * b) / l, p[1] + ((q[1] - p[1]) * b) / l]); t += `${open && !a ? '' : `M${f2(u[0])} ${f2(u[1])}`}L${f2(v[0])} ${f2(v[1])}`; open = b === l; } }); return t; }).join(''), line, ' stroke-linejoin="round"'));
    }
  };
  // ---- the bodies, from the inside out ----
  const up = runs(d, c, 1), down = runs(d, c, -1); for (const q of [...up, ...down]) body([q.line.map(([x, r]): Pt => [x - L / 2, r])], LOOKS[q.cls]);
  // edges that are seen behind the cut: the ends of each piece of the charge, and the steps of its port
  const edge = (x: number, a: number, b: number) => { if (a - b > 1e-6 && !(x > A && x < B)) out.push(stroke(move([at([x, a]), at([x, b])]), line)); }, inner = (q: { line: Pt[] }) => q.line.slice(0, q.line.length / 2);
  const free = bodiesOf(d), ringR = Math.max(0, ...free.map((q) => q.y)), holders = holdersOf(d); // of propellant that stands free, all of its ends are seen, and the tube round a rod
  if (free.length) { const p = d.port, far = p.kind === 'rod' ? p.boreD / 2 : ringR + free[0].r; for (const x of [-L / 2, L / 2]) if (p.kind === 'sticks' && p.sticks === 2) for (const m of [ringR, -ringR]) edge(x, m + free[0].r, m - free[0].r); else edge(x, far, -far); }
  else up.forEach((q, i) => { const a = inner(q), b = inner(down[i]); a.forEach(([x, r], j) => { const other = a[j % 2 ? j + 1 : j - 1], low = -b[j][1]; if (!other) edge(x - L / 2, r, -low); else if (other[1] - r > 0.4) edge(x - L / 2, r, -low); }); });
  for (const s of solids) {
    const m = (s.at ?? 0) * k, mids = s.n && s.n > 1 ? [m, -m] : [0], look = LOOKS[s.stuff], halves = mids.flatMap((v) => [1, -1].map((g) => s.outline.map(([x, r]): Pt => [x * k, v + g * r * k]))), h = s.holes, rings = h ? halves.flatMap((r) => { const g = Math.sign(r.reduce((p, q) => p + q[1], 0)), lo = (h.at - h.r) * k, hi = (h.at + h.r) * k; return [keep(r, 1, g * lo, -g as 1 | -1), keep(r, 1, g * hi, g as 1 | -1)].filter((q) => q.length > 2); }) : halves;
    const same = s.part === 'closure' ? solids.filter((q) => q !== s && q.part === 'closure').flatMap((q) => { const v = (q.at ?? 0) * k; return (q.n && q.n > 1 ? [v, -v] : [0]).flatMap((w) => [1, -1].map((g) => q.outline.map(([x, r]): Pt => [x * k, w + g * r * k]))); }) : [];
    for (const r of rings) body([r], look, same); const own = rings.filter((r) => r.some((p) => p[1] > 0)), was = targets.get(s.part), p = s.part === 'case' || s.part === 'insulation' || (s.part === 'throat' && s.stuff !== 'insert') ? null : own.map((r) => middle(r, 0.8 * S, s.part === 'plug' ? 30 * k : 0.88 * R)).sort((a, b) => b[1] - a[1])[0]; if (p && (!was || p[1] > was.good)) targets.set(s.part, { p: p[0], good: p[1] });
  }
  // the bars of the grid lie in the plane of the cut, so they are not hatched
  for (const h of holders) for (const [x0, x1, r0, r1] of barsUp(h)) { for (const g of [1, -1]) body([[[x0 * k, g * r0 * k], [x1 * k, g * r0 * k], [x1 * k, g * r1 * k], [x0 * k, g * r1 * k]]], {}); if (h.end === 'aft') point('grid', ((x0 + x1) / 2) * k, ((r0 + r1) / 2) * k); }
  const ring = oringOf(d); for (const q of oringsOf(d)) for (const g of [1, -1]) out.push(`<circle cx="${f2(X(q.x * k))}" cy="${f2(Y(g * q.r * k))}" r="${f2(Math.max(0.3, (q.section * k) / S))}" fill="#000"/>`); point('seal', ring.x * k, ring.r * k);
  const screw = (x: number, y: number, dia: number, long: number, dir: number) => { const w = dia / 2; body([[[x, y - w], [x, y + w], [x - dir * long, y + w], [x - dir * long, y - w]]], {}); body([[[x, y - 1.56 * w], [x, y + 1.56 * w], [x + dir * dia, y + 1.56 * w], [x + dir * dia, y - 1.56 * w]]], {}); };
  for (const b of boltsOf(d)) { for (const g of [1, -1]) screw(b.x * k, g * b.pcd * k, b.dia * k, b.length * k, b.dir); if (b.part !== 'plug') point(b.part, (b.x + 0.5 * b.dir * b.dia) * k, b.pcd * k); }
  for (const [part, pins] of [['bolts', pinsAt(d)], ['lock', frontPinsAt(d)]] as const) if (pins) { for (const g of [1, -1]) body([[[(pins.x - pins.dia / 2) * k, g * pins.from * k], [(pins.x - pins.dia / 2) * k, g * pins.to * k], [(pins.x + pins.dia / 2) * k, g * pins.to * k], [(pins.x + pins.dia / 2) * k, g * pins.from * k]]], {}); point(part, pins.x * k, ((pins.from + 2 * pins.to) / 3) * k); }
  const pitch = o.pitch * k, re = (d.exitD / 2) * o.q, rt = (d.throatD / 2) * o.q, exitX = o.exitX * k, throatX = o.throatX * k; for (const v of n > 1 ? [pitch, -pitch] : [0]) edge(exitX, v + re, v - re);
  // ---- the lines of the drawing: axes, break, cuts across ----
  const chain = ' stroke-dasharray="5 .9 .7 .9"', x1 = X(all.head), x2 = X(all.head + all.length); out.push(stroke(move([[x1 - 3, y0], [x2 + 2.6, y0]]), dims, chain)); if (n > 1) for (const v of [pitch, -pitch]) out.push(stroke(move([[X(L / 2) - 2, Y(v)], [X(exitX) + 2.5, Y(v)]]), dims, chain));
  if (gone) for (const x of [X(A), X(B)]) { const h = R / S + 2.2; out.push(stroke(move([[x, y0 - h], [x, y0 - 2.2], [x - 0.9, y0 - 1.1], [x + 0.9, y0 + 1.1], [x, y0 + 2.2], [x, y0 + h]]), dims)); }
  const shown = (x: number) => !(x - L / 2 > A && x - L / 2 < B), even = (x: number) => c.pieces.some((p) => x > p.from + 1 && x < p.to - 1 && p.lengths.some((l) => !l.groove && x > l.from + 1 && x < l.to - 1)), find = (want: number, lo: number, hi: number) => { for (let i = 0; i <= 60; i++) for (const g of [1, -1]) { const x = want + (g * i * (hi - lo)) / 60; if (x > lo && x < hi && even(x) && shown(x)) return x; } return want; };
  const front = gone ? a0 : L * (d.rear ? 1 - d.rear.share : 1), xa = find(gone ? a0 - 4.5 * S : 0.45 * front, 0, front), back = d.rear ? find(L * (1 - d.rear.share / 2), L * (1 - d.rear.share), L) : 0, cuts = [{ name: 'A', x: xa }, ...(d.rear ? [{ name: 'B', x: back }] : [])];
  for (const q of cuts) { const x = X(q.x - L / 2), h = R / S; for (const g of [1, -1]) { const y = y0 + g * (h + 1), e = y + 3.6 * g; out.push(stroke(move([[x, y], [x, e]]), '.35'), stroke(move([[x, e], [x + 2.6, e]]), dims), fill(move([[x + 2.6, e], [x + 1, e - 0.45], [x + 1, e + 0.45]], true), '#000'), text(x + 4.2, e + 1.05, q.name, 3)); } }
  // ---- the dimensions: lengths below, diameters at the ends, the smaller one always nearer to the motor ----
  const ext = (a: Pt, b: Pt) => out.push(stroke(move([a, b]), dims)), yb = y0 + half, r1 = yb + 9.6, r2 = yb + 15.8, xl = X(-L / 2), xr = X(L / 2), low = (y: number) => y0 + y / S + 0.7;
  ext([xl, low(R)], [xl, r1 + 1]); ext([xr, low(R)], [xr, r1 + 1]); out.push(measure(xl, xr, r1, dim(L), false)); ext([x2, low(n > 1 ? pitch + re : re)], [x2, r2 + 1]); if (x2 - xr > 2) out.push(measure(xr, x2, r1, dim(Math.round(all.head + all.length - L / 2)), false)); ext([x1, low(46 * k)], [x1, r2 + 1]); out.push(measure(x1, x2, r2, dim(Math.round(all.length)), false));
  const xd = x1 - 5.5; for (const g of [1, -1]) ext([X(wall.x0 * k) - 0.4, Y(g * R)], [xd - 1, Y(g * R)]); out.push(measure(Y(R), Y(-R), xd, `Ø ${dim(d.caseOd)}`, true));
  const many = n > 1 ? `${n} × ` : '', yn = n > 1 ? pitch : 0, right = (r: number, v: number, x: number, xs: number, s: string, i: number) => { const e = x2 + 6.4 + 6 * i, over = i === 0 ? Y(v - re) : i === 1 && wide ? Y(-all.dia / 2) : -1; for (const g of [1, -1]) ext([X(xs) + (i ? 0.7 : 0.4), Y(v + g * r)], [e + 1, Y(v + g * r)]); out.push(measure(Y(v + r), Y(v - r), e, s, true, over)); };
  right(rt, yn, throatX, throatX, `${many}Ø ${dim(2 * rt)}`, 0); right(re, yn, exitX, exitX, `${many}Ø ${dim(2 * re)}`, 1); if (wide) right(all.dia / 2, 0, exitX, all.dia / 2 > d.caseOd / 2 + 0.4 && wall.fw > 0 ? wall.fx * k : exitX, `Ø ${dim(all.dia)}`, 2);
  // ---- the item numbers, in a row above, in the order of their places so that no two leaders cross ----
  const room = gone ? a0 : front, short = room / S < 32, along_ = (u: number) => find(u * room, 0, room), on = (part: PartKey, u: number, r: number) => { const x = along_(u); point(part, x - L / 2, r); }, bore = (x: number) => Math.max(0, inner(up.find((q) => { const a = inner(q); return x >= a[0][0] && x <= a[a.length - 1][0]; }) ?? up[0]).find(([v]) => v >= x)?.[1] ?? 0), body_ = grainOd(d) / 2, xc = along_(short ? 0.42 : 0.6);
  if (free.length) { const q = up[up.length - 1].line; point('charge', xc - L / 2, (q[0][1] + q[2][1]) / 2); } // the outermost wall
  on('case', short ? 0.08 : 0.16, (R + caseRi(d)) / 2); on('insulation', short ? 0.24 : 0.38, caseRi(d) / 2 + liningOd(d) / 4); if (!free.length) point('charge', xc - L / 2, bore(xc) + 0.55 * (body_ - bore(xc)));
  const list = [...targets].map(([part, q]) => ({ part, p: at(q.p) })).sort((p, q) => p.p[0] - q.p[0]), gap = 6.2, slot = list.map((q) => q.p[0]), row = y0 - half - 8.6; for (let i = 0; i < 200; i++) { for (let j = 1; j < slot.length; j++) { const by = gap - slot[j] + slot[j - 1]; if (by > 0) { slot[j - 1] -= by / 2; slot[j] += by / 2; } } slot[0] = Math.max(slot[0], 3.2); slot[slot.length - 1] = Math.min(slot[slot.length - 1], W - 3.2); }
  const meet = (i: number, j: number) => { const [a, b, u, v] = [[slot[i], row], list[i].p, [slot[j], row], list[j].p], side_ = (p: number[], q: number[], r: number[]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return side_(a, b, u) !== side_(a, b, v) && side_(u, v, a) !== side_(u, v, b); }, cost = () => list.reduce((s, q, i) => s + Math.abs(q.p[0] - slot[i]) + list.reduce((m, _, j) => m + (j < i && meet(i, j) ? 100 : 0), 0), 0);
  for (let pass = 0, now = cost(); pass < 4; pass++) for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) { [list[i], list[j]] = [list[j], list[i]]; const next = cost(); if (next < now - 1e-6) now = next; else [list[i], list[j]] = [list[j], list[i]]; }
  list.forEach((q, i) => out.push(stroke(move([[slot[i], row + 2.3], q.p]), dims), `<circle cx="${f2(q.p[0])}" cy="${f2(q.p[1])}" r=".42" fill="#000"/>`, `<circle cx="${f2(slot[i])}" cy="${f2(row)}" r="2.3" fill="#fff" stroke="#000" stroke-width=".18"/>`, text(slot[i], row + 0.95, String(ITEMS[q.part]), 2.7)));
  return { svg: out.join(''), w: W, h: UP + 2 * half + DOWN, scale: S, gone, cuts, items: list.map((q) => ITEMS[q.part]).sort((p, q) => p - q), tall: 2 * half };
}
/** What is left of the edge p–q, of length l, where no edge of the other outlines lies on it, to 0.05 mm: from and to, mm from p. */
function bare(p: Pt, q: Pt, l: number, others: Pt[][]): [number, number][] {
  const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], along = (v: Pt) => (v[0] - p[0]) * u[0] + (v[1] - p[1]) * u[1], off = (v: Pt) => Math.abs((v[0] - p[0]) * u[1] - (v[1] - p[1]) * u[0]); let left: [number, number][] = [[0, l]];
  for (const m of others) m.forEach((a, i) => { const b = m[(i + 1) % m.length]; if (off(a) > 0.05 || off(b) > 0.05) return; const lo = Math.min(along(a), along(b)) - 0.05, hi = Math.max(along(a), along(b)) + 0.05; if (hi - lo < 0.2) return; left = left.flatMap(([x, y]): [number, number][] => (hi <= x || lo >= y ? [[x, y]] : ([[x, lo], [hi, y]] as [number, number][]).filter(([g, h]) => h - g > 0.1))); }); return left;
}
/** Where a leader can point in an outline: the highest place with `enough` of it round about, or else the one with the most. And how good that place is. Nothing above `top` counts. */
function middle(r: Pt[], enough: number, top: number): [Pt, number] {
  const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); let best: [Pt, number] = [[(x0 + x1) / 2, (y0 + y1) / 2], -1];
  const far = (x: number, y: number) => { let m = Infinity, odd = false; r.forEach((p, i) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - p[0] - t * dx, y - p[1] - t * dy)); if (p[1] > y !== q[1] > y && x < p[0] + ((y - p[1]) / dy) * dx) odd = !odd; }); return odd ? m : -1; };
  for (let i = 1; i < 32; i++) for (let j = 1; j < 24; j++) { const x = x0 + ((x1 - x0) * i) / 32, y = y0 + ((y1 - y0) * j) / 24, m = y > top ? -1 : far(x, y), v = m < 0 ? -1 : Math.min(m, enough) / enough + (0.3 * y) / top; if (v > best[1]) best = [[x, y], v]; } return best;
}

/** The same for propellant that stands free: circles, and the flame on both sides of each wall. */
function acrossFree(d: MotorDesign, scale: number): { svg: string; size: number; web: number } {
  const size = d.caseOd / scale + 6.2, m = size / 2, at = (r: number, y = 0, z = 0): Pt[] => Array.from({ length: 240 }, (_, i): Pt => { const t = (i * Math.PI) / 120; return [m + (z + r * Math.sin(t)) / scale, m - (y + r * Math.cos(t)) / scale]; }), R = grainOd(d) / 2, Ro = d.caseOd / 2, Ri = caseRi(d), web = lastWebOf(d), of = (y: number) => circlesOf(d, y).filter((q, i) => i || q[2] < R - 1e-6).map(([u, v, r]) => at(r, u, v)), solid = [...(d.port.kind === 'rod' ? [at(R)] : []), ...of(0)], e = Ro / scale + 2.5;
  const out = [fill(move(at(Ro), true) + move(at(Ri), true), '#fff'), stroke(hatch([at(Ro), at(Ri)], 45, 1).map((q) => move(q)).join(''), thin), fill(move(at(Ri), true) + move(at(R), true), '#8a8a8a'), dotted(solid, web / scale < 3 ? 1.2 : 2.4), ...[1 / 3, 2 / 3].map((g) => stroke(of(web * g).map((r) => move(r, true)).join(''), '.13', ' stroke-dasharray="1.1 .7"')), ...[at(Ro), at(Ri), at(R), ...of(0)].map((r) => stroke(move(r, true), line)), stroke(move([[m - e, m], [m + e, m]]) + move([[m, m - e], [m, m + e]]), dims, ' stroke-dasharray="5 .9 .7 .9"')];
  return { svg: out.join(''), size, web };
}
/** The points of half an arm of a drawn port, with their numbers. The table of their radii and angles stands below the cut. Where both sides are taken a number is left out. */
function pointsOn(p: Extract<Port, { kind: 'drawn' }>, m: number, scale: number): string[] {
  const out: string[] = [], last: number[][] = [], P = p.pts, S = Math.PI / p.arms; P.forEach(([u, r], i) => { // a number stands in the propellant, square to the line, or on the other side of it
    const a = S * u, on = i > 0 && i < P.length - 1, up = on ? r * S * (P[i + 1][0] - P[i - 1][0]) : 1, by = on ? P[i - 1][1] - P[i + 1][1] : 0, k = 1.6 / Math.hypot(up, by), x = m + (r / scale) * Math.sin(a), y = m - (r / scale) * Math.cos(a), free = [k, -k].map((q) => [x + q * (up * Math.sin(a) + by * Math.cos(a)), y - q * (up * Math.cos(a) - by * Math.sin(a))]).find(([v, w]) => last.every(([g, h]) => Math.hypot(g - v, h - w) > 1.3)); out.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r=".38" fill="#000"/>`);
    if (free) { last.push(free); out.push(text(free[0], free[1] + 0.7, String(i + 1), 2, ' stroke="#fff" stroke-width=".7" paint-order="stroke" stroke-linejoin="round"')); }
  }); return out;
}
/** The charge and the case cut across, 1:scale, with the burning surface after a third and two thirds of the web. */
export function acrossOf(d: MotorDesign, x: number, scale: number): { svg: string; size: number; web: number } {
  if (isLoose(d)) return acrossFree(d, scale);
  const c = chargeOf(d), p = c.pieces.find((q) => x <= q.to) ?? c.pieces[c.pieces.length - 1], l = p.lengths.find((q) => x <= q.to) ?? p.lengths[p.lengths.length - 1], R = (l.od ?? c.od) / 2, N = 720, angles = Array.from({ length: N }, (_, i) => (2 * Math.PI * i) / N), size = d.caseOd / scale + 6.2, m = size / 2, at = (r: number[] | number): Pt[] => angles.map((t, i): Pt => { const v = (typeof r === 'number' ? r : Math.min(R, r[i])) / scale; return [m + v * Math.sin(t), m - v * Math.cos(t)]; });
  const front = (y: number) => radiiAt(c, p, x, y, angles, frontRadii), port = front(0), most = Math.max(...port), web = R - most, solid = most <= 0, Ro = d.caseOd / 2, Ri = caseRi(d), h = d.mount, Rl = h ? liningOd(d) / 2 : R, Rs = h?.kind === 'loose' ? R + h.sleeve : Rl, out: string[] = []; // Rl: inside of the insulation. Rs: outside of the sleeve or of the filler
  out.push(fill(move(at(Ro), true) + move(at(Ri), true), '#fff'), stroke(hatch([at(Ro), at(Ri)], 45, 1).map((q) => move(q)).join(''), thin), fill(move(at(Ri), true) + move(at(Rl), true), '#8a8a8a'), ...(h?.kind === 'loose' ? [stroke(hatch([at(Rs), at(R)], 0, LOOKS.sleeve.gap!).map((q) => move(q)).join(''), thin)] : h ? [dotted([at(Rs), at(R)], LOOKS.filler.dots!)] : []), dotted(solid ? [at(R)] : [at(R), at(port)], l.port && d.rear && x > d.grainLength * (1 - d.rear.share) ? 1.7 : 2.4));
  if (!solid) for (const g of [1 / 3, 2 / 3]) out.push(stroke(move(at(front(web * g)), true), '.13', ' stroke-dasharray="1.1 .7"')); for (const r of [at(Ro), at(Ri), at(R), ...(h ? [at(Rl)] : []), ...(Rs < Rl ? [at(Rs)] : []), ...(solid ? [] : [at(port)])]) out.push(stroke(move(r, true), line, ' stroke-linejoin="round"'));
  const e = Ro / scale + 2.5; out.push(stroke(move([[m - e, m], [m + e, m]]) + move([[m, m - e], [m, m + e]]), dims, ' stroke-dasharray="5 .9 .7 .9"'));
  if (l.port?.kind === 'drawn' && !(d.rear && x > d.grainLength * (1 - d.rear.share))) out.push(...pointsOn(l.port, m, scale)); return { svg: out.join(''), size, web: solid ? d.grainLength : web };
}
