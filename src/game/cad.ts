// The display model (print.ts) for a CAD program: the same parts from the same outlines, but each as one solid with true faces, in an assembly. It is loaded only when somebody asks for a STEP file.
// Most parts are an outline turned about the axis, with the heads of bolts, the holes and the housings on its flat faces. A charge with a port that is not round, and a grid, are layers along the axis.
import { piecesAt, frontRadii, type Port } from '../lib/grain.ts';
import { TAU, facetedBody, halved, layeredBody, pointOn, round, straight, through, turnedBody, turnedRound, united, type Bit, type Body, type Boss, type Layer, type P2, type Pin } from '../lib/game/brep.ts';
import { stepFile, type CadPart } from '../lib/game/step.ts';
import type { Placed } from '../lib/game/threemf.ts';
import type { Pt } from '../lib/game/outline.ts';
import type { Arc } from './geometry.ts';
import { aboutLines, solidsFor, type Form, type Part, type PrintSet, type Printing } from './print.ts';

type Of<K extends Form['kind']> = Extract<Form, { kind: K }>;
const EPS = 1e-6, all = (a: Arc) => a.to - a.from > TAU - EPS, far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]), lim = (o: Pt[], k: 0 | 1) => [Math.min(...o.map((q) => q[k])), Math.max(...o.map((q) => q[k]))];

// ---- an outline turned about the axis ----

const placeOf = (f: Of<'turn'>) => ({ at: Math.hypot(...(f.at ?? [0, 0])), th: Math.atan2(f.at?.[1] ?? 0, f.at?.[0] ?? 0) });
/** The outline of a ring with a flat plate in it. */
function withPlate(o: Pt[], [a, b]: P2, R: number): Pt[] {
  const n = o.length, i = o.findIndex((p, k) => { const q = o[(k + 1) % n]; return q[0] > p[0] && Math.max(p[1], q[1]) < R && p[0] < a + EPS && q[0] > b - 5e-3; }); if (i < 0) throw new Error('a plate without its ring');
  const p = o[i], q = o[(i + 1) % n], end = q[0] - b < 5e-3, e: Pt[] = [[a, p[1]], [a, 0], [end ? q[0] : b, 0], ...(end ? [] : [[b, q[1]] as Pt])], row = [...o.slice(0, i + 1), ...e, ...o.slice(i + 1)]; if (end) row.splice(row.indexOf(q), 1); return row; // the ring ends with the plate: one flat face
}
/** The open line of a hole through a plate, from its front face to its rear face; behind it stands a housing with its foot in the plate, if there is one. */
function holeLine([a, b]: P2, r: number, house?: Pt[]): P2[] {
  if (!house) return [[a, r], [b, r]]; const n = house.length, at = (k: number) => house[k % n], i = house.findIndex((p, k) => p[0] <= b && at(k + 1)[0] > b && Math.abs(p[1] - r) < 5e-3 && Math.abs(at(k + 1)[1] - r) < 5e-3); if (i < 0) throw new Error('a housing beside its hole'); const out: P2[] = [[a, r]]; let k = i + 1; while (at(k)[0] > b) out.push([...at(k++)]);
  const [p, q] = [at(k - 1), at(k)]; out[1][1] = r; return [...out, [b, p[1] + ((q[1] - p[1]) * (p[0] - b)) / (p[0] - q[0])]];
}
/** What stands on a flat face of an outline, up to its own axis: the head of a bolt. */
function headLine(o: Pt[], head: Pt[], at: number): P2[] {
  const [x0, x1] = lim(head, 0), r = lim(head, 1)[1], on = o.flatMap((p, i) => { const q = o[(i + 1) % o.length]; return Math.abs(p[0] - q[0]) < 3e-3 && p[0] > x0 && p[0] < x1 && Math.min(p[1], q[1]) < at - r && Math.max(p[1], q[1]) > at + r ? [{ x: p[0], out: q[1] > p[1] ? x1 - p[0] : p[0] - x0, up: q[1] > p[1] }] : []; }).sort((p, q) => q.out - p.out)[0]; if (!on) throw new Error('a head beside its face');
  return on.up ? [[x1, 0], [x1, r], [on.x, r]] : [[on.x, r], [x0, r], [x0, 0]];
}
/** A part that is turned, with all that stands on it. */
function turnedPart(forms: Form[]): Body {
  const main = forms.find((f): f is Of<'turn'> => f.kind === 'turn' && !f.at), plate = forms.find((f): f is Of<'plate'> => f.kind === 'plate'), more = forms.filter((f): f is Of<'turn'> => f.kind === 'turn' && !!f.at), bosses: Boss[] = [], pins: Pin[] = forms.flatMap((f) => (f.kind === 'pin' ? [{ x: f.x, th: f.th, r: f.r, top: f.to }] : [])), arc = (main ?? plate)!.arc;
  const o: Pt[] = main ? (plate ? withPlate(main.o, plate.x, plate.R) : main.o) : [[plate!.x[0], 0], [plate!.x[1], 0], [plate!.x[1], plate!.R], [plate!.x[0], plate!.R]], heads = more.filter((f) => lim(f.o, 1)[0] < EPS), houses = more.filter((f) => !heads.includes(f));
  if (plate) for (let i = 0; i < plate.n; i++) { const th = (i * TAU) / plate.n, own = ownArc(th, arc), house = houses.find((h) => Math.abs(Math.sin((placeOf(h).th - th) / 2)) < 1e-6); if (own) bosses.push({ line: holeLine(plate.x, plate.r, house?.o), at: plate.ring, th, arc: own }); }
  for (const f of heads) { const p = placeOf(f); bosses.push({ line: headLine(o, f.o, p.at), ...p, arc: f.arc }); }
  return turnedBody(o, arc, { bosses, pins, seam: pins.length ? pins[0].th + (pins.length > 1 ? Math.abs(pins[1].th - pins[0].th) / 2 : 1) : 0 });
}
/** What a cut leaves of a round thing at the angle `th`: as arcAt() in geometry.ts, which needs three.js. */
const ownArc = (th: number, arc: Arc): Arc | null => { const same = (a: number) => Math.abs(Math.sin((th - a) / 2)) < 1e-6; if (all(arc)) return { from: 0, to: TAU }; if (same(arc.from)) return { from: arc.from, to: arc.from + Math.PI }; if (same(arc.to)) return { from: arc.to + Math.PI, to: arc.to + TAU }; const t = arc.from + ((((th - arc.from) % TAU) + TAU) % TAU); return t < arc.to ? { from: 0, to: TAU } : null; };

// ---- the charge ----

const turnBy = (e: Bit, w: number): Bit => { const c = Math.cos(w), s = Math.sin(w), f = ([x, y]: P2): P2 => [x * c - y * s, x * s + y * c]; return { ...e, p: f(e.p), q: f(e.q), ...(e.c ? { c: f(e.c), a: [e.a[0] + w, e.a[1] + w] } : {}) }; }, flip = (e: Bit): Bit => { const f = ([x, y]: P2): P2 => [x, -y]; return { ...e, p: f(e.q), q: f(e.p), ...(e.c ? { c: f(e.c), a: [-e.a[1], -e.a[0]] } : {}) }; };
/** Two bits that follow each other on one line or one circle, as one. */
function one(e: Bit, f: Bit): Bit | null { if (e.c && f.c) return far(e.c, f.c) < 1e-6 && Math.abs(e.r - f.r) < 1e-6 ? { ...e, q: f.q, a: [e.a[0], e.a[1] + f.a[1] - f.a[0]] } : null; if (e.c || f.c || e.s || f.s) return null; const u = [e.q[0] - e.p[0], e.q[1] - e.p[1]], v = [f.q[0] - f.p[0], f.q[1] - f.p[1]]; return Math.abs(u[0] * v[1] - u[1] * v[0]) < 1e-7 * Math.hypot(...u) * Math.hypot(...v) ? { ...e, q: f.q } : null; }
/** The smooth lines of a port after a web `y`: every point has gone outward by it. They keep their knots, so that straight lines join the two. Not where a bend is tighter than the web: there the line would cross itself. */
const smoother = (edge: Bit[], y: number): Bit[] => edge.map((e) => {
  if (!e.s) return round(e.c!, e.r + y, e.a[0], e.a[1], e.seam); const { p, u } = e.s, n = u.length - 1, Q = u.map((v) => pointOn(e.s!, v)), way = (i: number) => { const h = 1e-4, v = Math.min(u[n] - h, Math.max(u[0] + h, u[i])), [a, b] = i === 0 ? [p[0], p[1]] : i === n ? [p[p.length - 2], p[p.length - 1]] : [pointOn(e.s!, v - h), pointOn(e.s!, v + h)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const t = u.map((_, i) => way(i)), q = Q.map((v, i): P2 => [v[0] + y * t[i][1], v[1] - y * t[i][0]]); if (q.some((v, i) => i && (v[0] - q[i - 1][0]) * (Q[i][0] - Q[i - 1][0]) + (v[1] - q[i - 1][1]) * (Q[i][1] - Q[i - 1][1]) < 0.2 * far(Q[i] as P2, Q[i - 1] as P2) ** 2)) throw new Error('a smooth line with a bend that is too tight');
  const end = (i: number, j: number, k: number) => { const h = u[j] - u[i], w = [t[j][1] - t[i][1], t[i][0] - t[j][0]], g = 1 + (y * (w[0] * t[k][0] + w[1] * t[k][1])) / h; return [g * t[k][0], g * t[k][1]]; }; return { ...e, p: q[0], q: q[n], s: through(q, end(0, 1, 0), end(n - 1, n, n), u) };
});
/** The edge of a port after a web `y`, anticlockwise from the axis of a ridge, as exact lines and arcs. A smooth line that was drawn comes as one smooth line for each arm, unless `bare`. */
function portEdge(port: Port, y: number, bare: boolean): Bit[] {
  if (port.kind === 'circular') return [round([0, 0], port.d / 2 + y, -Math.PI, Math.PI, [true, true])];
  const { pieces, S } = piecesAt(port, y, 1e5), half = pieces.filter((p) => Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]) > 1e-7).map((p): Bit => { const from = p.from as P2, to = p.to as P2; if (!p.arc) return straight(from, to); const c: P2 = [p.x, p.y], a = Math.atan2(from[1] - c[1], from[0] - c[0]); let z = Math.atan2(to[1] - c[1], to[0] - c[0]); while (z < a) z += TAU; return { ...round(c, p.r, a, z), p: from, q: to }; }), arms = Math.round(Math.PI / S);
  half.forEach((e, i) => { if (i) e.p = half[i - 1].q; }); const arm = [...half.map(flip).reverse(), ...half];
  if (port.kind === 'drawn' && port.curve && !bare) {
    if (y > EPS) return smoother(portEdge(port, 0, false), y); const Q = [arm[0].p, ...arm.map((e) => e.q)], r = Q.map((q) => Math.hypot(...q)), mean = r.reduce((s, v) => s + v, 0) / r.length; if (r.every((v) => Math.abs(v - mean) < 1e-3)) return [round([0, 0], mean, -Math.PI, Math.PI, [true, true])];
    return Array.from({ length: arms }, (_, k) => { const w = 2 * S * k, c = Math.cos(w), s = Math.sin(w), q = Q.map(([a, b]): P2 => [a * c - b * s, a * s + b * c]), way = (t: number) => [-Math.sin(t), Math.cos(t)]; return { p: q[0], q: q[q.length - 1], d: 1, r: 0, a: [0, 0], s: through(q, way(w - S), way(w + S)) }; });
  }
  const loop: Bit[] = []; for (let k = 0; k < arms; k++) for (const e of arm) { const f = turnBy(e, 2 * S * k), last = loop[loop.length - 1], g = last && one(last, f); if (g) loop[loop.length - 1] = g; else loop.push(last ? { ...f, p: last.q } : f); }
  const g = loop.length > 1 && one(loop[loop.length - 1], loop[0]); if (g) { loop.pop(); loop[0] = g; } if (loop.length < 2) return [round([0, 0], loop[0].r, -Math.PI, Math.PI, [true, true])]; loop[0] = { ...loop[0], p: loop[loop.length - 1].q }; return loop;
}
/** A bit of a port, seen from the axis, cut at the angle t. */
function parted(e: Bit, t: number): [Bit, Bit] {
  const c = Math.cos(t), s = Math.sin(t); if (e.s) {
    const u = e.s.u, side = (v: number) => { const p = pointOn(e.s!, v); return p[1] * c - p[0] * s; }; let lo = u[0], hi = u[u.length - 1]; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (side(m) < 0) lo = m; else hi = m; }
    const [a, b] = halved(e.s, lo), x = pointOn(b, lo) as P2; return [{ ...e, q: x, s: a, line: e.line ?? e.s }, { ...e, p: x, s: b, line: e.line ?? e.s }];
  }
  if (!e.c) { const [ax, ay] = e.p, dx = e.q[0] - ax, dy = e.q[1] - ay, k = (ay * c - ax * s) / (dx * s - dy * c), x: P2 = [ax + k * dx, ay + k * dy]; return [{ ...e, q: x }, { ...e, p: x }]; }
  const off = e.c[0] * s - e.c[1] * c, l = e.c[0] * c + e.c[1] * s + Math.sqrt(Math.max(0, e.r * e.r - off * off)), x: P2 = [l * c, l * s]; let a = Math.atan2(x[1] - e.c[1], x[0] - e.c[0]); while (a < e.a[0] - 1e-9) a += TAU; return [{ ...e, q: x, a: [e.a[0], a] }, { ...e, p: x, a: [a, e.a[1]] }];
}
/** The part of a loop round the axis that lies between two angles. */
function clipped(loop: Bit[], arc: Arc): Bit[] {
  const angle = (p: P2) => Math.atan2(p[1], p[0]), out: Bit[] = []; let t = angle(loop[0].p); while (t > arc.from + EPS) t -= TAU; while (t <= arc.from - TAU) t += TAU;
  for (let i = 0; t < arc.to - 1e-9 && i < 3 * loop.length; i++) { const e = loop[i % loop.length], full = e.c && far(e.p, e.q) < EPS ? TAU : (((angle(e.q) - angle(e.p)) % TAU) + TAU) % TAU, z = t + full; let f = e; if (e.c && !e.c[0] && !e.c[1]) f = { ...e, a: [t, z] }; if (z > arc.from + 1e-9) { if (t < arc.from - 1e-9) f = parted(f, arc.from)[1]; if (z > arc.to + 1e-9) f = parted(f, arc.to)[0]; out.push(f); } t = z; } return out;
}
/** A piece of the charge. Where its port gets wider along the way, a round part of it is a cone, and a straight one leans outward. */
function chargePart({ lengths: raw, arc }: Of<'charge'>, bare = false): Body {
  // lengths that differ in nothing are one; and a port that is round all the way makes the whole a body that is turned
  const lengths = raw.map((l) => ({ ...l, x: [...l.x] as P2, cut: [...l.cut] as P2 })).filter((l, i, q) => { const p = q[i - 1]; if (!i || JSON.stringify(p.port) !== JSON.stringify(l.port) || Math.abs(p.R - l.R) > EPS || Math.abs(p.x[1] - l.x[0]) > EPS) return true; l.x[0] = p.x[0]; l.cut[0] = p.cut[0]; p.R = NaN; return true; }).filter((l) => !Number.isNaN(l.R));
  const radius = (p: Port | null) => { if (!p) return 0; const e = portEdge(p, 0, bare); return e.length === 1 && e[0].c && !e[0].c[0] && !e[0].c[1] ? e[0].r : -1; }, bores = lengths.map((l) => radius(l.port));
  if (bores.every((r) => r >= 0)) { const o: Pt[] = [...lengths.flatMap((l, i): Pt[] => l.x.map((x, k) => [x, bores[i] ? bores[i] + l.cut[k] : 0])), ...lengths.flatMap((l): Pt[] => l.x.map((x) => [x, l.R])).reverse()]; return turnedBody(o.filter((p, i) => { const a = o[(i + o.length - 1) % o.length], b = o[(i + 1) % o.length]; return far(a, p) > EPS && Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-7; }), arc); }
  const whole = all(arc), layers = lengths.flatMap((l): Layer[] => {
    const port = l.port!;
    const section = (y: number): Bit[] => { const edge = portEdge(port, y, bare); if (whole) return [round([0, 0], l.R, -Math.PI, Math.PI, [true, true]), ...edge.map(turnedRound).reverse()]; const row = clipped(edge, arc), a = row[0].p, b = row[row.length - 1].q, rim = round([0, 0], l.R, arc.from, arc.to); return [rim, straight(rim.q, b), ...row.map(turnedRound).reverse(), straight(a, rim.p)]; };
    const solid = (y: number) => (p: P2) => { const r = Math.hypot(...p), t = Math.atan2(p[1], p[0]), w = arc.from + ((((t - arc.from) % TAU) + TAU) % TAU); return r < l.R && (whole || w < arc.to) && r > frontRadii(port, y, [t])[0]; }, [y0, y1] = l.cut, at = (y: number) => l.x[0] + ((l.x[1] - l.x[0]) * (y - y0)) / (y1 - y0);
    if (Math.abs(y1 - y0) < 1e-5) { const s = section(y0), f = solid(y0); return [{ x: l.x, left: s, right: s, solid: [f, f] }]; }
    // a corner opens into an arc, and a short side may go: the length is divided where one of these happens
    const alike = (e: Bit[], f: Bit[], d: number) => e.length === f.length && e.every((g, i) => { const h = f[i]; if (g.c && h.c) return far(g.c, h.c) < 1e-5 && Math.min(Math.abs(h.r - g.r), Math.abs(h.r - g.r - d)) < 1e-5; if (g.c || h.c || g.s || h.s) return !!g.s && !!h.s; const u = [g.q[0] - g.p[0], g.q[1] - g.p[1]], v = [h.q[0] - h.p[0], h.q[1] - h.p[1]]; return u[0] * v[0] + u[1] * v[1] > (1 - 1e-9) * Math.hypot(...u) * Math.hypot(...v); });
    const out: Layer[] = [], step = 1e-4; for (let a = y0, n = 0; a < y1 - 3 * step && n < 200; n++) {
      const first = section(a + step), like = (y: number) => alike(first, section(y), y - a - step); let b = y1;
      for (let again = 0; again < 9; again++) { const tries = Array.from({ length: 13 }, (_, i) => a + step + ((b - a - 2 * step) * i) / 12), odd = tries.findIndex((y) => !like(y)); if (odd < 1) break; let lo = tries[odd - 1], hi = tries[odd]; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (like(m)) lo = m; else hi = m; } if (y1 - hi <= 3 * step) break; b = Math.max(hi, a + 3 * step); if (b > hi) break; }
      // the section at each end: the bits of a place just inside it, moved onto the corners that are there
      const near = (y: number, s: Bit[]) => { const own = section(y); if (alike(own, s, own.length && y < (a + b) / 2 ? step : -step)) return own; const q = own.map((e) => e.p), to = (p: P2) => q.reduce((m, v) => (far(v, p) < far(m, p) ? v : m)); return s.map((e): Bit => { const p = to(e.p), z = to(e.q); if (!e.c) return { ...e, p, q: z }; const grows = Math.abs(e.r - l.R) > 1e-9, r = grows ? e.r + (y < (a + b) / 2 ? -step : step) : e.r, [u, v] = e.d > 0 ? [p, z] : [z, p], s0 = Math.atan2(u[1] - e.c[1], u[0] - e.c[0]), k = Math.round((e.a[0] - s0) / TAU) * TAU, s1 = Math.atan2(v[1] - e.c[1], v[0] - e.c[0]), m = Math.round((e.a[1] - s1) / TAU) * TAU; return { ...e, p, q: z, r, a: r < 1e-5 ? e.a : e.a[1] - e.a[0] > TAU - EPS ? e.a : [s0 + k, s1 + m] }; }); };
      const from = a, left = near(a, first), right = near(b, section(b - step)); if (left.length !== right.length) throw new Error('a port that changes too often'); out.push({ x: [at(a), at(b)], left, right, solid: [solid(a), solid(b)], mid: b - from > 0.01 ? (t) => section(from + (b - from) * t).map((e) => [e.p, e.q]) : undefined }); a = b;
    } return out;
  }); return layeredBody(layers);
}

// ---- a holder of rings and bars ----

function gridPart(forms: Form[]): Body {
  const rings = forms.flatMap((f) => { if (f.kind !== 'turn') return []; const [x0, x1] = lim(f.o, 0), at = (x: number, k: 0 | 1) => { const v = f.o.filter((p) => Math.abs(p[0] - x) < 1e-4).map((p) => p[1]); return k ? Math.max(...v) : Math.min(...v); }, p = placeOf(f); if (f.o.length !== 4) throw new Error('a ring with more than four corners'); return [{ x: [x0, x1], in: at(x0, 0), out: [at(x0, 1), at(x1, 1)], c: [...(f.at ?? [0, 0])] as P2, ...p, arc: f.arc }]; }), bars = forms.filter((f): f is Of<'bar'> => f.kind === 'bar'), arc = rings.find((r) => !r.at)!.arc, whole = all(arc);
  const xs = [...rings.flatMap((r) => r.x), ...bars.flatMap((b) => b.x)].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 1e-4), near = (v: number) => xs.reduce((m, x) => (Math.abs(x - v) < Math.abs(m - v) ? x : m)), turn = bars.length ? Math.PI / Math.max(1, new Set(forms.flatMap((f) => (f.kind === 'bar' ? [f.th.toFixed(4)] : []))).size) : 0, first = bars[0]?.th ?? 0;
  const section = (k: number, x: number): { bits: Bit[]; solid: (p: P2) => boolean } => {
    const m = (xs[k] + xs[k + 1]) / 2, R = rings.filter((r) => near(r.x[0]) < m && near(r.x[1]) > m).map((r) => ({ ...r, R: r.out[0] + ((r.out[1] - r.out[0]) * (x - near(r.x[0]))) / (near(r.x[1]) - near(r.x[0])) })), B = bars.filter((b) => near(b.x[0]) < m && near(b.x[1]) > m).map((b) => { const c = Math.cos(b.th), s = Math.sin(b.th); return { ...b, at: (r: number, t: number): P2 => [r * c - t * s, r * s + t * c], own: (p: P2) => [p[0] * c + p[1] * s, p[1] * c - p[0] * s] }; });
    const solid = (p: P2) => { const t = arc.from + ((((Math.atan2(p[1], p[0]) - arc.from) % TAU) + TAU) % TAU); return (whole || t < arc.to) && (R.some((r) => { const d = far(p, r.c); return d < r.R && d > r.in; }) || B.some((b) => { const [r, t_] = b.own(p); return r > b.r[0] && r < b.r[1] && t_ > b.t[0] && t_ < b.t[1]; })); };
    const bits = [...R.flatMap((r) => { const s = r.at ? r.th + Math.PI / 2 : first + turn; return [r.R, r.in].filter((v) => v > EPS).map((v) => round(r.c, v, s, s + TAU, [true, true])); }), ...B.flatMap((b) => { const [r0, r1] = b.r, [t0, t1] = b.t, q = [b.at(r0, t0), b.at(r1, t0), b.at(r1, t1), b.at(r0, t1)]; return q.map((p, i) => straight(p, q[(i + 1) % 4])); }), ...(whole ? [] : [arc.from, arc.to].map((t) => straight([0, 0], [400 * Math.cos(t), 400 * Math.sin(t)])))]; return { bits: united(bits, solid), solid };
  };
  return layeredBody(xs.slice(1).map((x, k): Layer => { const a = section(k, xs[k]), b = section(k, x); if (a.bits.length !== b.bits.length) throw new Error('a ring that changes along the way'); return { x: [xs[k], x], left: a.bits, right: b.bits, solid: [a.solid, b.solid] }; }));
}

// ---- the file ----

/** What a part is made of when none of the ways above will do: the triangles of the other formats, with those in one plane joined. */
const plain = (p: Part, one?: number) => p.meshes.filter((_, i) => one === undefined || i === one).map((m) => facetedBody(m.v, m.t));
/** The solids of one printed part, one for each piece of it. A shape that stands several times is made once. `flat`: of flat faces where a round one was wanted; `why`: what stood in the way. */
export function bodiesOf(p: Part): { bodies: Body[]; at: [y: number, z: number]; piece: number; flat: boolean; why?: string }[] {
  const forms = p.meshes.map((m) => m.form!), said = (e: unknown) => (e as Error).message, alone = (make: () => Body, or: (e: unknown) => ReturnType<typeof bodiesOf> = (e) => [{ bodies: plain(p), at: [0, 0], piece: 0, flat: true, why: said(e) }], flat = false): ReturnType<typeof bodiesOf> => { try { return [{ bodies: [make()], at: [0, 0], piece: 0, flat }]; } catch (e) { return or(e); } };
  if (p.n > 1) { const made = new Map<string, Body[]>(); return forms.map((f, piece) => { const { o, arc, at = [0, 0] } = f as Of<'turn'>, k = JSON.stringify([o, arc]); let bodies = made.get(k); if (!bodies) try { made.set(k, (bodies = [turnedBody(o, arc)])); } catch (e) { return { bodies: plain(p, piece), at: [0, 0], piece, flat: true, why: said(e) }; } return { bodies, at, piece, flat: false }; }); }
  if (p.key === 'grid') return alone(() => gridPart(forms)); const c = forms[0]; return c.kind !== 'charge' ? alone(() => turnedPart(forms)) : alone(() => chargePart(c), () => alone(() => chargePart(c, true), undefined, true)); // a smooth line that something crosses is made of its short straight pieces
}
/** The STEP file of a model. Put together, the axis of the motor is the x axis of the file; side by side, the parts stand as in the other formats. */
export function cadFile(set: PrintSet, o: Printing, name = 'Motor'): string {
  const solids = o.together ? [] : solidsFor(set, false), parts: CadPart[] = []; let k = 0;
  set.parts.forEach((p, i) => { const pieces = bodiesOf(p), seen = new Map<Body[], CadPart>(), title = `${i + 1} ${p.name}`; for (const { bodies, at, piece } of pieces) {
    const s = solids[k++]?.at[0], m = s?.turn ?? [1, 0, 0, 0, 1, 0, 0, 0, 1], shift = [0, 1, 2].map((r) => m[3 * r + 1] * at[0] + m[3 * r + 2] * at[1] + (s?.shift[r] ?? 0)) as [number, number, number], one: Placed & { name: string } = { name: p.n > 1 ? `${title}, ${piece + 1} of ${pieces.length}` : title, turn: m, shift }; let own = seen.get(bodies); if (!own) { own = { name: seen.size ? `${title}, cut ${seen.size + 1}` : title, color: p.color, bodies, at: [] }; seen.set(bodies, own); parts.push(own); } own.at.push(one);
  } }); return stepFile(parts, name, aboutLines(set), 'Rocket Engineer Simulator 2027');
}
