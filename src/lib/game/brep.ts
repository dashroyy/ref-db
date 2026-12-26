// Solids with true faces: planes, cylinders, cones, and surfaces of a smooth line that is turned about an axis or drawn along one. Each has edges that two faces share, so it is closed by the way it is made.
// Two ways to make one: an outline turned about the axis, with round bosses, holes and pins on it; and layers along the axis, each with a section of straight lines and arcs. step.ts writes them down.
// Nothing here knows what a motor is. Units: mm, x along the axis. An angle goes from +y towards +z. No DOM and no three.js.

export type P2 = [number, number];
export type P3 = [number, number, number];
/** A cubic B-spline through some points, from the first to the last: its control points, and its knots, each once; the first and the last one count four times. */
export interface Spline { p: number[][]; u: number[] }
/** The line of an edge, from its start to its end. A circle runs anticlockwise about `n`. */
export type Curve = { k: 'line' } | { k: 'circle'; c: P3; n: P3; r: number } | { k: 'spline'; s: Spline };
/** `n`: the normal of a plane, the axis of a cylinder or a cone, or the way along which a line is drawn. A cone has the radius r at `o`, and t more for each mm along n. `turned`: about the line through `o` along x. `between`: straight from each point of one smooth line to that of another with the same knots. */
export type Surface = { k: 'plane'; o: P3; n: P3 } | { k: 'cylinder'; o: P3; n: P3; r: number } | { k: 'cone'; o: P3; n: P3; r: number; t: number } | { k: 'turned'; o: P3; s: Spline } | { k: 'drawn'; n: P3; s: Spline } | { k: 'between'; s: Spline; z: Spline };
export interface Edge { a: number; b: number; c: Curve; seam?: boolean } // seam: where a round face meets itself
/** `uses`: the edges round it, as number + 1, with a minus where it is passed from its end to its start; the face lies on the left, seen from outside. `same`: the surface looks outward as it is. `loops`: the same in order, the outer one first. */
export interface Face { s: Surface; same: boolean; uses: number[]; loops: number[][]; closed?: boolean }
export interface Body { v: P3[]; e: Edge[]; f: Face[] }

export const TAU = 2 * Math.PI;
const EPS = 1e-6, NEAR = 2e-5; // mm: what counts as nothing, and points that are one
const X: P3 = [1, 0, 0], X_: P3 = [-1, 0, 0];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0), cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], far = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i])), unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- a smooth line through points ----

/** The four functions that are not nothing at u, and the number of the first one. */
function basis(U: number[], u: number): [number, number[]] {
  const n = U.length - 5; let i = 3; while (i < n && u >= U[i + 1]) i++; const N = [1], l: number[] = [], r: number[] = []; for (let j = 1; j < 4; j++) { l[j] = u - U[i + 1 - j]; r[j] = U[i + j] - u; let was = 0; for (let k = 0; k < j; k++) { const t = N[k] / (r[k + 1] + l[j - k]); N[k] = was + r[k + 1] * t; was = l[j - k] * t; } N[j] = was; } return [i - 3, N];
}
const full = (u: number[]) => [u[0], u[0], u[0], ...u, u[u.length - 1], u[u.length - 1], u[u.length - 1]];
export function pointOn(s: Spline, u: number): number[] { const [i, N] = basis(full(s.u), u); return s.p[0].map((_, d) => N.reduce((q, w, k) => q + w * s.p[i + k][d], 0)); }
/** A line that is smooth to the second derivative. `t0`, `t1`: its directions at the ends; without them it bends there as its first three points do. `at`: the knots, if they are given; then the two are not made a unit long. */
export function through(Q: number[][], t0?: number[], t1?: number[], at?: number[]): Spline {
  const u = at ?? [0]; if (!at) for (let i = 1; i < Q.length; i++) u.push(u[i - 1] + far(Q[i], Q[i - 1])); const n = Q.length - 1, dim = Q[0].map((_, d) => d), one = (t: number[]) => { const l = at ? 1 : Math.hypot(...t) || 1; return t.map((v) => v / l); };
  const bend = (a: number, b: number, c: number) => { const h = u[b] - u[a], k = u[c] - u[a]; return one(dim.map((d) => ((Q[b][d] - Q[a][d]) * k * k - (Q[c][d] - Q[a][d]) * h * h) / (h * k * (k - h)))); }, chord = one(dim.map((d) => Q[n][d] - Q[0][d]));
  const D0 = t0 ? one(t0) : n < 2 ? chord : bend(0, 1, 2), D1 = t1 ? one(t1) : n < 2 ? chord : bend(n, n - 1, n - 2), U = full(u), P: number[][] = Array.from({ length: n + 3 }, () => dim.map(() => 0));
  P[0] = [...Q[0]]; P[n + 2] = [...Q[n]]; P[1] = dim.map((d) => Q[0][d] + ((u[1] - u[0]) / 3) * D0[d]); P[n + 1] = dim.map((d) => Q[n][d] - ((u[n] - u[n - 1]) / 3) * D1[d]);
  // the points between: three control points have a say in each
  const row = Array.from({ length: Math.max(0, n - 1) }, (_, k) => basis(U, u[k + 1])[1]), c: number[] = [], y: number[][] = []; for (let k = 0; k < n - 1; k++) { const [a, b, e] = row[k], m = k ? b - a * c[k - 1] : b; c[k] = e / m; y[k] = dim.map((d) => (Q[k + 1][d] - (k ? a * y[k - 1][d] : a * P[1][d]) - (k === n - 2 ? e * P[n + 1][d] : 0)) / m); }
  for (let k = n - 2; k >= 0; k--) P[k + 2] = dim.map((d) => y[k][d] - (k < n - 2 ? c[k] * P[k + 3][d] : 0)); return { p: P, u };
}
/** The two parts of a smooth line, cut at u: the same line, so nothing moves. The knot is put in until the line stands on it. */
export function halved(s: Spline, u: number): [Spline, Spline] {
  let U = full(s.u), P = s.p; for (let r = 0; r < 3; r++) { let k = 3; while (U[k + 1] <= u) k++; P = Array.from({ length: P.length + 1 }, (_, i) => { if (i <= k - 3) return P[i]; if (i > k - r) return P[i - 1]; const a = (u - U[i]) / (U[i + 3] - U[i]); return P[i].map((v, d) => a * v + (1 - a) * P[i - 1][d]); }); U = [...U.slice(0, k + 1), u, ...U.slice(k + 1)]; }
  const n = s.u.filter((v) => v < u).length + 2; return [{ p: P.slice(0, n + 1), u: [...s.u.filter((v) => v < u), u] }, { p: P.slice(n), u: [u, ...s.u.filter((v) => v > u)] }];
}
const mapped = (s: Spline, f: (p: number[]) => P3): Spline => ({ p: s.p.map(f), u: s.u });

// ---- the parts of a solid ----

export const newBody = (): Body => ({ v: [], e: [], f: [] });
const vertex = (b: Body, p: P3) => { const i = b.v.findIndex((q) => Math.abs(q[0] - p[0]) < NEAR && Math.abs(q[1] - p[1]) < NEAR && Math.abs(q[2] - p[2]) < NEAR); return i < 0 ? b.v.push(p) - 1 : i; };
const edge = (b: Body, a: number, z: number, c: Curve = { k: 'line' }, seam = false) => b.e.push({ a, b: z, c, ...(seam ? { seam } : {}) }); // its number + 1, as it is used
const face = (b: Body, s: Surface, same: boolean, uses: number[], closed = false) => b.f.push({ s, same, uses, loops: [], closed }) - 1;
const startOf = (b: Body, u: number) => (u > 0 ? b.e[u - 1].a : b.e[-u - 1].b), endOf = (b: Body, u: number) => startOf(b, -u);
/** The direction in which an edge leaves its start, or comes to its end, as it is used. */
function heading(b: Body, u: number, atEnd: boolean): P3 {
  const e = b.e[Math.abs(u) - 1], end = atEnd === u > 0, p = b.v[end ? e.b : e.a], c = e.c, d = c.k === 'line' ? sub(b.v[e.b], b.v[e.a]) : c.k === 'circle' ? cross(c.n, sub(p, c.c)) : end ? sub(c.s.p[c.s.p.length - 1] as P3, c.s.p[c.s.p.length - 2] as P3) : sub(c.s.p[1] as P3, c.s.p[0] as P3), l = unit(d); return u > 0 ? l : [-l[0], -l[1], -l[2]];
}
/** Points along an edge as it is used, without the last one. */
function along(b: Body, u: number): P3[] {
  const e = b.e[Math.abs(u) - 1], c = e.c; let p: P3[]; if (c.k === 'line') p = [b.v[e.a], b.v[e.b]];
  else if (c.k === 'spline') p = Array.from({ length: 33 }, (_, i) => pointOn(c.s, c.s.u[0] + ((c.s.u[c.s.u.length - 1] - c.s.u[0]) * i) / 32) as P3);
  else { const s = sub(b.v[e.a], c.c), t = cross(c.n, s), z = sub(b.v[e.b], c.c); let w = Math.atan2(dot(z, t), dot(z, s)); if (e.a === e.b) w = TAU; else if (w <= 0) w += TAU; p = Array.from({ length: 33 }, (_, i) => { const a = (w * i) / 32, k = Math.cos(a), m = Math.sin(a); return [0, 1, 2].map((d) => c.c[d] + k * s[d] + m * t[d]) as P3; }); }
  if (u < 0) p.reverse(); return p.slice(0, -1);
}
/** What looks outward of a face at one of its corners. */
function outAt(f: Face, p: P3): P3 {
  const s = f.s, k = f.same ? 1 : -1, as = (n: P3): P3 => { const u = unit(n); return [k * u[0], k * u[1], k * u[2]]; }; if (s.k === 'plane') return as(s.n);
  if (s.k === 'cylinder' || s.k === 'cone') { const d = sub(p, s.o), h = dot(d, s.n), t = s.k === 'cone' ? s.t : 0, r = unit([0, 1, 2].map((i) => d[i] - h * s.n[i]) as P3); return as([0, 1, 2].map((i) => r[i] - t * s.n[i]) as P3); }
  // a corner stands at an end of the line that was turned or drawn
  const q = s.s.p as P3[], n = q.length, at = s.k === 'turned' ? (v: P3): P2 => [v[0], Math.hypot(v[1] - s.o[1], v[2] - s.o[2])] : (v: P3): P2 => [v[1], v[2]], z = at(p), end = far(at(q[n - 1]), z) < far(at(q[0]), z), t = end ? sub(q[n - 1], q[n - 2]) : sub(q[1], q[0]); if (s.k !== 'turned') return as(cross(t, X));
  const [a, b] = end ? [at(q[n - 2]), at(q[n - 1])] : [at(q[0]), at(q[1])], r = unit([0, p[1] - s.o[1], p[2] - s.o[2]]); return as([a[1] - b[1], (b[0] - a[0]) * r[1], (b[0] - a[0]) * r[2]]);
}

/** Puts the edges of a face in order. Where more than two of them meet, the way goes on along the first one clockwise from where it came: that keeps the face on its left. */
function trace(b: Body, f: Face): number[][] {
  const left = new Set(f.uses), from = new Map<number, number[]>(), out: number[][] = []; for (const u of f.uses) { const v = startOf(b, u); from.set(v, [...(from.get(v) ?? []), u]); }
  /** The angle clockwise from where `u` came to where `w` goes: a whole turn for the way straight back. */
  const turnTo = (u: number, w: number) => { if (w === -u) return TAU; const n = outAt(f, b.v[endOf(b, u)]), d = heading(b, u, true), e = heading(b, w, false), back: P3 = [-d[0], -d[1], -d[2]], a = Math.atan2(-dot(cross(back, e), n), dot(back, e)); return a <= 1e-9 ? a + TAU : a; };
  for (const first of f.uses) if (left.delete(first)) {
    const loop = [first]; for (let u = first; ; ) { const next = (from.get(endOf(b, u)) ?? []).filter((w) => w === first || left.has(w)); if (!next.length) throw new Error('a face that is not closed'); const w = next.length === 1 ? next[0] : next.reduce((m, q) => (turnTo(u, q) < turnTo(u, m) ? q : m)); if (w === first) break; loop.push((u = w)); left.delete(w); }
    if (f.s.k !== 'plane') { out.push(loop); continue; } const way: number[] = []; for (const u of loop) { way.push(u); const i = way.findIndex((w) => startOf(b, w) === endOf(b, u)); if (i >= 0) out.push(way.splice(i)); } // a loop that touches itself at a corner is two
  } return out;
}
/** The area inside a loop, with a minus if it goes round clockwise. On a round face: as it is unrolled. */
function areaOf(b: Body, f: Face, loop: number[]): number {
  const p = loop.flatMap((u) => along(b, u)), s = f.s; if (s.k === 'plane') { const n = outAt(f, p[0]), o = p[0]; let sum = 0; for (let i = 1; i + 1 < p.length; i++) sum += dot(cross(sub(p[i], o), sub(p[i + 1], o)), n) / 2; return sum; }
  if (s.k === 'drawn' || s.k === 'between') return 1; const n = s.k === 'turned' ? X : s.n, d0 = unit(cross(n, Math.abs(n[0]) > 0.5 ? [0, 0, 1] : X)), d1 = cross(n, d0); let sum = 0; const q = p.map((v) => { const d = sub(v, s.o); return [dot(d, n), Math.atan2(dot(d, d1), dot(d, d0))]; }); q.forEach(([h, a], i) => { const [g, c] = q[(i + 1) % q.length]; let t = c - a; t -= TAU * Math.round(t / TAU); sum += ((h + g) / 2) * t; }); return Math.abs(sum);
}
/** Is a point of the plane of a face inside a loop of it? */
function within(b: Body, f: Face, loop: number[], p: P3): boolean { const n = outAt(f, p), d0 = unit(cross(n, Math.abs(n[0]) > 0.5 ? [0, 0, 1] : X)), d1 = cross(n, d0), q = loop.flatMap((u) => along(b, u)).map((v) => [dot(sub(v, p), d0), dot(sub(v, p), d1)]); let inside = false; q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % q.length]; if (y > 0 !== v > 0 && x - (y * (u - x)) / (v - y) > 0) inside = !inside; }); return inside; }

const flat = (a: Surface, b: Surface) => { // are two faces parts of one surface? The normal of both looks the same way
  if (a.k === 'plane' && b.k === 'plane') return dot(a.n, b.n) > 1 - 1e-10 && Math.abs(dot(sub(a.o, b.o), a.n)) < NEAR; const beside = (p: P3, q: P3) => Math.hypot(p[1] - q[1], p[2] - q[2]) < NEAR;
  if (a.k === 'cylinder' && b.k === 'cylinder') return beside(a.o, b.o) && Math.abs(a.r - b.r) < NEAR; if (a.k === 'cone' && b.k === 'cone') return beside(a.o, b.o) && dot(a.n, b.n) > 0 && Math.abs(a.t - b.t) < 1e-7 && Math.abs(a.r + a.t * dot(sub(b.o, a.o), a.n) - b.r) < NEAR; return a.k === 'drawn' && b.k === 'drawn' && a.s.p.length === b.s.p.length && a.s.p.every((p, i) => beside(p as P3, b.s.p[i] as P3));
};
/** The last step: faces that are parts of one become one, edges of one line too, and each face gets its loops. */
export function finish(b: Body): Body {
  const up = b.f.map((_, i) => i), top = (i: number): number => (up[i] === i ? i : (up[i] = top(up[i]))), by: number[][] = b.e.map(() => []); b.f.forEach((f, i) => { for (const u of f.uses) by[Math.abs(u) - 1].push(i); }); if (by.some((q) => q.length !== 2)) throw new Error('an edge without its two faces');
  by.forEach(([i, k]) => { if (k !== undefined && i !== k && b.f[i].same === b.f[k].same && flat(b.f[i].s, b.f[k].s)) up[top(i)] = top(k); });
  const round = new Set(b.f.flatMap((f, i) => (f.closed ? [top(i)] : []))), gone = by.map(([i, k], e) => k !== undefined && top(i) === top(k) && !(b.e[e].seam && round.has(top(i)))), all = new Map<number, Face>();
  b.f.forEach((f, i) => { const t = top(i), g = all.get(t) ?? { ...b.f[t], uses: [] }; g.uses.push(...f.uses.filter((u) => !gone[Math.abs(u) - 1])); all.set(t, g); }); let faces = [...all.values()];
  // a point where only two edges of one line meet is no corner
  const e = b.e.map((q) => ({ ...q })), at = new Map<number, number[]>(); e.forEach((q, i) => { if (!gone[i]) for (const v of [q.a, q.b]) at.set(v, [...(at.get(v) ?? []), i]); });
  const one = (p: Edge, q: Edge, v: number) => p.c.k === 'line' ? q.c.k === 'line' && Math.abs(dot(unit(sub(b.v[p.b], b.v[p.a])), unit(sub(b.v[q.b], b.v[q.a])))) > 1 - 1e-10 && far(b.v[p.a === v ? p.b : p.a], b.v[q.a === v ? q.b : q.a]) > Math.max(far(b.v[p.a], b.v[p.b]), far(b.v[q.a], b.v[q.b])) : p.c.k === 'circle' && q.c.k === 'circle' && far(p.c.c, q.c.c) < NEAR && Math.abs(p.c.r - q.c.r) < NEAR && dot(p.c.n, q.c.n) > 0.5;
  const swap = new Map<number, number[]>(), look = (u: number): number[] => { const s = swap.get(Math.abs(u)); return s ? s.flatMap((w) => look(Math.sign(u) * w)) : [u]; };
  for (const [v, [i, k, more]] of at) { if (k === undefined || more !== undefined || i === k) continue; const p = e[i], q = e[k]; if (!one(p, q, v)) continue; const back = (p.b === v) === (q.b === v); if (back && p.c.k !== 'line') continue; if (p.a === v && p.b === v) continue;
    // the first one takes the other one in, and keeps its own way round
    if (p.b === v) p.b = q.a === v ? q.b : q.a; else p.a = q.b === v ? q.a : q.b; p.seam ||= q.seam; gone[k] = true; swap.set(k + 1, []); for (const w of [p.a, p.b]) at.set(w, at.get(w)!.map((z) => (z === k ? i : z))); }
  const keep = new Map<number, number>(), edges: Edge[] = []; e.forEach((q, i) => { if (!gone[i]) keep.set(i + 1, edges.push(q)); }); faces = faces.map((f) => ({ ...f, uses: f.uses.flatMap(look).map((u) => Math.sign(u) * keep.get(Math.abs(u))!) }));
  const seen = new Map<number, number>(), v: P3[] = []; for (const q of edges) for (const k of ['a', 'b'] as const) { let i = seen.get(q[k]); if (i === undefined) seen.set(q[k], (i = v.push(b.v[q[k]]) - 1)); q[k] = i; } const out: Body = { v, e: edges, f: [] };
  for (const f of faces) {
    if (!f.uses.length) continue; const loops = trace(out, f).map((l) => ({ l, a: areaOf(out, f, l) })).sort((p, q) => Math.abs(q.a) - Math.abs(p.a)); if (f.s.k !== 'plane') { out.f.push({ ...f, loops: loops.map((q) => q.l) }); continue; }
    // a flat face in several pieces: each has one loop round it, and the holes that lie in it
    const outer = loops.filter((q) => q.a > 0).map((q) => ({ ...q, holes: [] as number[][] })); for (const h of loops) if (h.a <= 0) { const q = along(out, h.l[0]), z = out.v[endOf(out, h.l[0])], p = q[16] ?? ([0, 1, 2].map((d) => (q[0][d] + z[d]) / 2) as P3), home = outer.filter((q) => within(out, f, q.l, p)).pop() ?? outer[0]; if (!home) throw new Error('a hole without a face'); home.holes.push(h.l); }
    for (const q of outer) out.f.push({ ...f, uses: [q.l, ...q.holes].flat(), loops: [q.l, ...q.holes] });
  } return out;
}

// ---- an outline turned about an axis, with bosses on it ----

export interface Sector { from: number; to: number } // rad; all round when it is a whole turn
/** A line in the half plane beside an axis, (x, r): its corners, and what joins each to the next one, a straight line (null) or a smooth one. An outline goes round anticlockwise, with the solid on its left. */
export interface Line { c: P2[]; s: (Spline | null)[] }
const whole = (a: Sector) => a.to - a.from > TAU - EPS, FLAT = 0.24, SAG = 0.025; // rad, mm: two pieces of a drawn curve meet at less than this angle, and a smooth line stands off them by less than this
/** An outline as it was drawn, in short straight pieces, with the curves in it made smooth again: a row of points where the line turns only a little at each. A point of the outline stays on the line. `sag`: how far the line may stand off the straight pieces. */
export function lineOf(o: P2[], closed = true, sag = SAG): Line {
  const p = o.map((q): P2 => [...q]), n = p.length; for (let i = closed ? 0 : 1; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], dx = Math.abs(a[0] - b[0]), dr = Math.abs(a[1] - b[1]); if (dr < 3e-3 && dx > 0.02) a[1] = b[1] = Math.min(a[1], b[1]) < EPS ? 0 : (a[1] + b[1]) / 2; else if (dx < 3e-3 && dr > 0.02) a[0] = b[0] = (a[0] + b[0]) / 2; } // level is level
  const at = (i: number) => p[((i % n) + n) % n], len = (i: number) => far(at(i), at(i + 1)), bend = (i: number) => { const a = at(i - 1), b = at(i), c = at(i + 1); return Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); };
  const soft = p.map((q, i) => (closed || (i > 0 && i < n - 1)) && q[1] > EPS && bend(i) < FLAT && (Math.max(len(i - 1), len(i)) * bend(i)) / 8 < sag && Math.max(len(i - 1), len(i)) < 4 * Math.min(len(i - 1), len(i))), first = Math.max(0, soft.indexOf(false)), c: P2[] = [], s: Line['s'] = [], runs: [number, number][] = [];
  for (let i = first; i < first + (closed ? n : n - 1); ) { let j = i + 1; while (j < first + n && soft[j % n]) j++; if (j - i < 3) for (; i < j; i++) runs.push([i, i + 1]); else { runs.push([i, j]); i = j; } }
  runs.forEach(([i, j], k) => {
    c.push(at(i)); if (j - i < 2) { s.push(null); return; } const Q = Array.from({ length: j - i + 1 }, (_, m) => at(i + m)), was = runs[(k + runs.length - 1) % runs.length], next = runs[(k + 1) % runs.length], way = (a: P2, b: P2) => [b[0] - a[0], b[1] - a[1]];
    // it runs on from a straight neighbour without a corner, if the angle there is no larger than the next one
    const t0 = (closed || k > 0) && was[1] - was[0] < 2 && bend(i) < 1.3 * bend(i + 1) + 0.01 ? way(at(i - 1), at(i)) : undefined, t1 = (closed || k < runs.length - 1) && next[1] - next[0] < 2 && bend(j) < 1.3 * bend(j - 1) + 0.01 ? way(at(j), at(j + 1)) : undefined, q = through(Q, t0, t1);
    if (Q.slice(1).every((b, m) => { const a = Q[m], v = pointOn(q, (q.u[m] + q.u[m + 1]) / 2), l = far(a, b); return Math.abs((v[0] - a[0]) * (b[1] - a[1]) - (v[1] - a[1]) * (b[0] - a[0])) / l < 1.5 * sag && v[1] > 0; })) s.push(q); else { s.push(null); for (let m = 1; m < j - i; m++) { c.push(at(i + m)); s.push(null); } }
  }); if (!closed) c.push(at(n - 1)); return { c, s };
}
/** An outline as lineOf() makes it, but not so smooth that a small or thin body gets larger or smaller by more than 0.3%: then its longest pieces stay straight. */
function closeTo(o: P2[]): Line {
  const turn = (p: P2[]) => p.reduce((s, [x, r], i) => { const [u, w] = p[(i + 1) % p.length]; return s - ((u - x) * (r * r + r * w + w * w)) / 3; }, 0), V = turn(o); // over π
  for (let sag = SAG; ; sag /= 2) { const l = lineOf(o, true, sag < 1e-3 ? 0 : sag); if (sag < 1e-3 || Math.abs(turn(l.c.flatMap((c, i) => { const s = l.s[i]; return s ? Array.from({ length: 8 * s.u.length }, (_, k) => pointOn(s, s.u[0] + ((s.u[s.u.length - 1] - s.u[0]) * k) / (8 * s.u.length)) as P2) : [c]; })) / V - 1) < 0.003) return l; }
}
type Gap = { seg: number; end: 0 | 1; lo: number; hi: number };
/** The faces of a line that is turned about an axis through `y`, `z`. `ring`: its circles. `cut`: the edges of the two flat faces of a sector. `faces`: that of each piece of the line. `gaps`: what a boss takes out of the two ends of a flat piece. */
function sweep(b: Body, l: Line, closed: boolean, arc: Sector, [y, z]: P2, seam: number, gaps: Gap[] = []) {
  const all = whole(arc), A = all ? seam : arc.from, B = all ? seam : arc.to, n = l.c.length, put = ([x, r]: number[], t: number): P3 => [x, y + r * Math.cos(t), z + r * Math.sin(t)], v = [A, B].map((t) => l.c.map((q) => vertex(b, put(q, t)))), ring = l.c.map(([x, r], i) => (r < EPS ? 0 : edge(b, v[0][i], v[1][i], { k: 'circle', c: [x, y, z], n: X, r }))), cut: [number[], number[]] = [[], []], faces: number[] = [], back = (u: number[]) => u.map((q) => -q).reverse();
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, [p, q] = [l.c[i], l.c[j]], s = l.s[i], [dx, dr] = [q[0] - p[0], q[1] - p[1]], level = !s && Math.abs(dx) < EPS, on = p[1] < EPS && q[1] < EPS; if (on) { if (!all) { const u = edge(b, v[0][i], v[0][j]); cut[0].push(-u); cut[1].push(u); } faces.push(-1); continue; }
    const way = (e: 0 | 1): number[] => { const t = e ? B : A, up = Math.sign(dr), stops = gaps.filter((g) => g.seg === i && g.end === e).sort((g, h) => up * (g.lo - h.lo)), out: number[] = []; if (s) return [edge(b, v[e][i], v[e][j], { k: 'spline', s: mapped(s, (w) => put(w, t)) }, all)]; let at = v[e][i]; for (const g of stops) { const [near, off] = up > 0 ? [g.lo, g.hi] : [g.hi, g.lo], w = vertex(b, put([p[0], near], t)); if (w !== at) out.push(edge(b, at, w)); at = vertex(b, put([p[0], off], t)); } if (at !== v[e][j]) out.push(edge(b, at, v[e][j], { k: 'line' }, all)); return out; };
    const a = level && all ? [] : way(0), e = level && all ? [] : all ? a : way(1); if (!all) { cut[0].push(...back(a)); cut[1].push(...e); } const uses = [...a, ring[j], ...back(e), -ring[i]].filter(Boolean), o: P3 = [p[0], y, z];
    faces.push(level ? face(b, { k: 'plane', o, n: dr > 0 ? X : X_ }, true, uses) : s ? face(b, { k: 'turned', o: [0, y, z], s: mapped(s, (w) => put(w, A)) }, false, uses, all) : face(b, Math.abs(dr) < EPS ? { k: 'cylinder', o, n: X, r: p[1] } : { k: 'cone', o, n: dr / dx > 0 ? X : X_, r: p[1], t: Math.abs(dr / dx) }, dx < 0, uses, all));
  } return { ring, cut, faces };
}
/** Something round on a flat face, or through two of them: an open line, turned about an axis beside that of the solid, at the angle `th` and the distance `at` from it. Each of its ends stands on a flat face, or on its own axis. With the solid on its left, as an outline has it. `arc`: half a turn where the cut goes through it. */
export interface Boss { line: P2[]; at: number; th: number; arc: Sector }
/** A round pin that stands out of the widest round face, at `x` and the angle `th`, up to the distance `top` from the axis. */
export interface Pin { x: number; th: number; r: number; top: number }
export function turnedBody(o: P2[], arc: Sector, { at = [0, 0] as P2, seam = 0, bosses = [] as Boss[], pins = [] as Pin[] } = {}): Body {
  const b = newBody(), l = closeTo(o), n = l.c.length, all = whole(arc), gaps: Gap[] = [];
  const on = bosses.map((q) => { // which flat faces it stands on
    const line = lineOf(q.line, false), half = !whole(q.arc), side: 0 | 1 = half && Math.abs(Math.sin((q.th - arc.from) / 2)) > 1e-6 ? 1 : 0, ends = [line.c[0], line.c[line.c.length - 1]].map((e) => { if (e[1] < EPS) return -1; const i = l.c.findIndex((a, k) => { const c = l.c[(k + 1) % n]; return !l.s[k] && Math.abs(a[0] - c[0]) < EPS && Math.abs(a[0] - e[0]) < 5e-3 && Math.min(a[1], c[1]) < q.at - e[1] + EPS && Math.max(a[1], c[1]) > q.at + e[1] - EPS; }); if (i < 0) throw new Error('a boss beside its face'); e[0] = l.c[i][0]; if (half) gaps.push({ seg: i, end: side, lo: q.at - e[1], hi: q.at + e[1] }); return i; }); return { ...q, line, half, side, ends };
  });
  const m = sweep(b, l, true, arc, at, seam, gaps);
  for (const q of on) { const s = sweep(b, q.line, false, q.arc, [at[0] + q.at * Math.cos(q.th), at[1] + q.at * Math.sin(q.th)], q.th); if (q.ends[0] >= 0) b.f[m.faces[q.ends[0]]].uses.push(s.ring[0]); if (q.ends[1] >= 0) b.f[m.faces[q.ends[1]]].uses.push(-s.ring[s.ring.length - 1]); if (q.half) m.cut[q.side].push(...s.cut[0], ...s.cut[1]); }
  for (const q of pins) {
    const i = l.c.reduce((k, a, j) => { const c = l.c[(j + 1) % n]; return !l.s[j] && Math.abs(a[1] - c[1]) < EPS && a[0] - q.r > q.x && c[0] + q.r < q.x && (k < 0 || a[1] > l.c[k][1]) ? j : k; }, -1); if (i < 0) throw new Error('a pin beside its face'); const R = l.c[i][1], c = Math.cos(q.th), s = Math.sin(q.th), put = (h: number, f: number): P3 => { const t = -q.r * Math.sin(f); return [q.x + q.r * Math.cos(f), at[0] + h * c - t * s, at[1] + h * s + t * c]; }, foot = (f: number) => put(Math.sqrt(R * R - (q.r * Math.sin(f)) ** 2), f), N = 48, way = [0, s, -c], e_r: P3 = [0, c, s];
    const a = vertex(b, foot(0)), t = vertex(b, put(q.top, 0)), low = edge(b, a, a, { k: 'spline', s: through(Array.from({ length: N + 1 }, (_, k) => foot((TAU * k) / N)), way, way) }), high = edge(b, t, t, { k: 'circle', c: [q.x, at[0] + q.top * c, at[1] + q.top * s], n: e_r, r: q.r }), up = edge(b, a, t, { k: 'line' }, true);
    b.f[m.faces[i]].uses.push(-low); face(b, { k: 'cylinder', o: [q.x, at[0], at[1]], n: e_r, r: q.r }, true, [low, up, -high, -up], true); face(b, { k: 'plane', o: [q.x, at[0] + q.top * c, at[1] + q.top * s], n: e_r }, true, [high]);
  }
  if (!all) { const o_: P3 = [0, ...at]; face(b, { k: 'plane', o: o_, n: [0, Math.sin(arc.from), -Math.cos(arc.from)] }, true, m.cut[0]); face(b, { k: 'plane', o: o_, n: [0, -Math.sin(arc.to), Math.cos(arc.to)] }, true, m.cut[1]); } return finish(b);
}

// ---- layers along the axis ----

/** A piece of a section, from p to q with the solid on its left: straight, or an arc of radius r about c between two angles (d is 1 when it runs anticlockwise), or a smooth line that runs from p to q when d is 1, and may be a part of `line`. `seam`: do its ends stand where a round face may meet itself? */
export interface Bit { p: P2; q: P2; d: 1 | -1; c?: P2; r: number; a: P2; s?: Spline; line?: Spline; seam?: [boolean, boolean] }
export const straight = (p: P2, q: P2): Bit => ({ p, q, d: 1, r: 0, a: [0, 0] });
export const round = (c: P2, r: number, a: number, z: number, seam?: [boolean, boolean]): Bit => { const at = (t: number): P2 => [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)], p = at(a); return { p, q: z - a > TAU - EPS ? p : at(z), d: 1, c, r, a: [a, z], ...(seam ? { seam } : {}) }; };
export const turnedRound = (e: Bit): Bit => ({ ...e, p: e.q, q: e.p, d: e.d > 0 ? -1 : 1, ...(e.seam ? { seam: [e.seam[1], e.seam[0]] } : {}) });
const middle = (e: Bit): P2 => { if (e.s) return pointOn(e.s, (e.s.u[0] + e.s.u[e.s.u.length - 1]) / 2) as P2; if (!e.c) return [(e.p[0] + e.q[0]) / 2, (e.p[1] + e.q[1]) / 2]; const t = (e.a[0] + e.a[1]) / 2; return [e.c[0] + e.r * Math.cos(t), e.c[1] + e.r * Math.sin(t)]; };
const nothing = (e: Bit) => !(e.c && e.a[1] - e.a[0] > 3) && far(e.p, e.q) < NEAR;
/** How far along a bit a point of it lies, from its start: an angle, or mm. */
const place = (e: Bit, v: P2) => { if (!e.c) return dot([v[0] - e.p[0], v[1] - e.p[1]], [e.q[0] - e.p[0], e.q[1] - e.p[1]]) / (far(e.p, e.q) || 1); const t = Math.atan2(v[1] - e.c[1], v[0] - e.c[0]), w = (((t - e.a[0]) % TAU) + TAU) % TAU, on = w > TAU - NEAR / e.r ? w - TAU : w; return e.d > 0 ? on : e.a[1] - e.a[0] - on; };
const onIt = (e: Bit, v: P2) => { const t = place(e, v), l = e.c ? e.a[1] - e.a[0] : far(e.p, e.q), k = NEAR / (e.c ? e.r : 1); return t > -k && t < l + k; };
/** Where two bits meet. Two on one line or one circle: the ends of each that lie on the other one. */
function meet(e: Bit, f: Bit): P2[] {
  if (e.s && f.s) { if (alike(e, f)) return []; const chain = (g: Bit) => Array.from({ length: 65 }, (_, i) => pointOn(g.s!, share(g.s!, i / 64)) as P2), P = chain(e), Q = chain(f); if (P.some((p, i) => i && Q.some((q, j) => j && meet(straight(P[i - 1], p), straight(Q[j - 1], q)).length))) throw new Error('two smooth lines that cross'); return []; }
  if (e.s || f.s) { // on which side of a straight line or a circle the smooth one is, and where it changes over
    const [s, o] = e.s ? [e.s, f] : [f.s!, e], off = (u: number) => { const p = pointOn(s, u); return o.c ? far(p, o.c) - o.r : ((o.q[0] - o.p[0]) * (p[1] - o.p[1]) - (o.q[1] - o.p[1]) * (p[0] - o.p[0])) / far(o.p, o.q); }, out: P2[] = [], N = 8 * s.u.length; let u0 = s.u[0], d0 = off(u0);
    for (let i = 1; i <= N; i++) { const u1 = share(s, i / N), d1 = off(u1); if (d0 * d1 < 0 && Math.abs(d0) > 1e-9 && Math.abs(d1) > 1e-9) { let lo = u0, hi = u1; for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (off(m) * d0 > 0) lo = m; else hi = m; } const p = pointOn(s, (lo + hi) / 2) as P2; if (onIt(o, p)) out.push(p); } u0 = u1; d0 = d1; } return out;
  }
  const ends = () => [...[f.p, f.q].filter((v) => onIt(e, v)), ...[e.p, e.q].filter((v) => onIt(f, v))]; let hit: P2[] = [];
  if (!e.c && !f.c) { const u = [e.q[0] - e.p[0], e.q[1] - e.p[1]], v = [f.q[0] - f.p[0], f.q[1] - f.p[1]], w = [f.p[0] - e.p[0], f.p[1] - e.p[1]], k = u[0] * v[1] - u[1] * v[0], l = Math.hypot(...u), m = Math.hypot(...v); if (Math.abs(k) < 1e-7 * l * m) return Math.abs(u[0] * w[1] - u[1] * w[0]) / l < NEAR ? ends() : []; const t = (w[0] * v[1] - w[1] * v[0]) / k; hit = [[e.p[0] + t * u[0], e.p[1] + t * u[1]]]; }
  else {
    const [c, o] = e.c ? [e, f] : [f, e]; let nx, ny, s; if (o.c) { const l = far(o.c, c.c!); if (l < NEAR) return Math.abs(o.r - c.r) < NEAR ? ends() : []; nx = (o.c[0] - c.c![0]) / l; ny = (o.c[1] - c.c![1]) / l; s = (c.r * c.r - o.r * o.r + l * l) / (2 * l); } else { const l = far(o.p, o.q); nx = (o.q[1] - o.p[1]) / l; ny = (o.p[0] - o.q[0]) / l; s = nx * (o.p[0] - c.c![0]) + ny * (o.p[1] - c.c![1]); }
    const h2 = c.r * c.r - s * s; if (h2 < -1e-9 * c.r) return []; const h = Math.sqrt(Math.max(0, h2)), x = c.c![0] + s * nx, y = c.c![1] + s * ny; hit = [[x - h * ny, y + h * nx], [x + h * ny, y - h * nx]];
  } return hit.filter((v) => onIt(e, v) && onIt(f, v));
}
const share = (s: Spline, k: number) => s.u[0] + (s.u[s.u.length - 1] - s.u[0]) * k;
/** Where on a smooth line a point of it lies. */
const spot = (s: Spline, v: P2) => { const N = 8 * s.u.length; let u = s.u[0], least = Infinity; for (let i = 0; i <= N; i++) { const w = share(s, i / N), d = far(pointOn(s, w), v); if (d < least) { least = d; u = w; } } for (let h = (share(s, 1) - s.u[0]) / N; h > 1e-11; h /= 2) for (const w of [u - h, u + h]) if (w >= s.u[0] && w <= share(s, 1)) { const d = far(pointOn(s, w), v); if (d < least) { least = d; u = w; } } return u; };
/** A bit, cut at some points of it, in order. */
function cutAt(e: Bit, at: P2[]): Bit[] {
  const ends = (v: P2) => far(v, e.p) < 2 * NEAR || far(v, e.q) < 2 * NEAR; if (e.s) { const u = at.filter((v) => !ends(v)).map((v) => spot(e.s!, v)).sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 2 * NEAR), out: Bit[] = [], fore = e.d > 0; let s = e.s, p = fore ? e.p : e.q; for (const v of u) { const [a, b] = halved(s, v), x = pointOn(b, v) as P2; out.push(fore ? { ...e, p, q: x, s: a } : { ...e, p: x, q: p, s: a }); s = b; p = x; } out.push(fore ? { ...e, p, s } : { ...e, q: p, s }); return fore ? out : out.reverse(); }
  const stops = at.filter((v) => !ends(v)).map((v) => ({ v, t: place(e, v) })).sort((a, b) => a.t - b.t).filter((s, i, q) => !i || far(s.v, q[i - 1].v) > 2 * NEAR); if (!stops.length) return [e];
  const p = [{ v: e.p, t: 0 }, ...stops, { v: e.q, t: e.a[1] - e.a[0] }], n = p.length; return p.slice(1).map((z, i): Bit => ({ ...e, p: p[i].v, q: z.v, ...(e.c ? { a: e.d > 0 ? [e.a[0] + p[i].t, e.a[0] + z.t] : [e.a[1] - z.t, e.a[1] - p[i].t] } : {}), ...(e.seam ? { seam: [!i && e.seam[0], i === n - 2 && e.seam[1]] } : {}) }));
}
const alike = (e: Bit, f: Bit): -1 | 0 | 1 => (far(middle(e), middle(f)) > 4 * NEAR ? 0 : far(e.p, f.p) < 2 * NEAR && far(e.q, f.q) < 2 * NEAR ? (far(e.p, e.q) < 2 * NEAR && e.d !== f.d ? -1 : 1) : far(e.p, f.q) < 2 * NEAR && far(e.q, f.p) < 2 * NEAR ? -1 : 0);
const clear = (e: Bit, f: Bit) => { const box = (g: Bit) => { if (g.s) return [-1e9, -1e9, 1e9, 1e9]; if (g.c) return [g.c[0] - g.r, g.c[1] - g.r, g.c[0] + g.r, g.c[1] + g.r]; return [Math.min(g.p[0], g.q[0]), Math.min(g.p[1], g.q[1]), Math.max(g.p[0], g.q[0]), Math.max(g.p[1], g.q[1])]; }, a = box(e), b = box(f); return a[0] > b[2] + NEAR || b[0] > a[2] + NEAR || a[1] > b[3] + NEAR || b[1] > a[3] + NEAR; };
/** The edge of what several shapes cover together. `bits`: the edges of them all. `solid`: does one of them cover a point? */
export function united(bits: Bit[], solid: (p: P2) => boolean): Bit[] {
  const out: Bit[] = []; bits.forEach((e, i) => { for (const g of cutAt(e, bits.flatMap((f, j) => (i === j || clear(e, f) ? [] : meet(e, f))))) {
    const m = middle(g), n: P2 = g.c ? [(g.d * (g.c[0] - m[0])) / g.r, (g.d * (g.c[1] - m[1])) / g.r] : (() => { const l = far(g.p, g.q); return [(g.p[1] - g.q[1]) / l, (g.q[0] - g.p[0]) / l]; })(), L = solid([m[0] + 1e-4 * n[0], m[1] + 1e-4 * n[1]]), R = solid([m[0] - 1e-4 * n[0], m[1] - 1e-4 * n[1]]); if (L === R || out.some((o) => alike(o, g))) continue; out.push(L ? g : turnedRound(g)); // n looks to the left
  } }); return out;
}
/** What lies between two places along the axis: the section at both, bit by bit, and what is solid there. `mid`: where the starts and the ends of the bits stand at a share of the way, if they do not go straight. */
export interface Layer { x: P2; left: Bit[]; right: Bit[]; solid: [(p: P2) => boolean, (p: P2) => boolean]; mid?: (t: number) => [P2, P2][] }
export function layeredBody(layers: Layer[]): Body {
  const b = newBody(), chains = layers.map(() => [[], []] as [number[][], number[][]]), at = (x: number, v: P2) => vertex(b, [x, ...v]), put = (x: number, e: Bit) => { const [p, q] = [at(x, e.p), at(x, e.q)]; return e.c ? e.d * edge(b, ...(e.d > 0 ? [p, q] : [q, p]) as P2, { k: 'circle', c: [x, ...e.c], n: X, r: e.r }) : e.s ? e.d * edge(b, ...(e.d > 0 ? [p, q] : [q, p]) as P2, { k: 'spline', s: mapped(e.s, (v) => [x, v[0], v[1]]) }) : edge(b, p, q); };
  for (let j = 0; j <= layers.length; j++) {
    // where two layers meet: an edge of both is one, and the rest bounds a flat face
    const A = layers[j - 1], B = layers[j], x = B ? B.x[0] : A.x[1], a = A?.right ?? [], c = B?.left ?? [], split = (e: Bit[], f: Bit[]) => e.map((g) => (nothing(g) ? [] : cutAt(g, f.flatMap((h) => (nothing(h) || clear(g, h) ? [] : meet(g, h)))))), P = split(a, c), Q = split(c, a), fore: number[] = [], aft: number[] = [], known: { e: Bit; u: number; both: boolean }[] = [];
    P.forEach((row, i) => { chains[j - 1][1][i] = row.map((e) => { const u = put(x, e); known.push({ e, u, both: false }); return u; }); });
    Q.forEach((row, i) => { chains[j][0][i] = row.map((e) => { const twin = known.find((k) => alike(k.e, e)); if (twin) { if (twin.both || alike(twin.e, e) < 0) throw new Error('two layers that only touch'); twin.both = true; return twin.u; } const u = put(x, e); (A?.solid[1](middle(e)) ? aft : fore).push(-u); return u; }); });
    for (const k of known) if (!k.both) (B?.solid[0](middle(k.e)) ? fore : aft).push(k.u); if (aft.length) face(b, { k: 'plane', o: [x, 0, 0], n: X }, true, aft); if (fore.length) face(b, { k: 'plane', o: [x, 0, 0], n: X_ }, true, fore);
  }
  layers.forEach((l, k) => {
    const [x0, x1] = l.x, ways = new Map<string, number>(), steps = l.mid ? Array.from({ length: 13 }, (_, i) => (i && i < 12 ? l.mid!(i / 12) : null)) : null, way = (i: number, z: 0 | 1, seam: boolean) => { const [p, q] = z ? [l.left[i].q, l.right[i].q] : [l.left[i].p, l.right[i].p], [v, w] = [at(x0, p), at(x1, q)], key = `${v} ${w}`; let u = ways.get(key); if (u) return u; const row = steps?.map((s, m) => (s ? s[i][z] : m ? q : p)), bent = row?.some((r, m) => far(r, [p[0] + ((q[0] - p[0]) * m) / 12, p[1] + ((q[1] - p[1]) * m) / 12]) > 5e-6); u = edge(b, v, w, bent ? { k: 'spline', s: through(row!.map((r, m) => [x0 + ((x1 - x0) * m) / 12, ...r])) } : { k: 'line' }, seam); ways.set(key, u); return u; };
    l.left.forEach((e, i) => {
      const f = l.right[i], shut = !!e.c && e.a[1] - e.a[0] > TAU - EPS, up = way(i, 1, shut || !!e.seam?.[1]), down = way(i, 0, shut || !!e.seam?.[0]), uses = [...chains[k][0][i], up, ...chains[k][1][i].map((u) => -u).reverse(), -down], g = nothing(e) ? f : e; let s: Surface, same = true;
      if (e.s) { const [p, q] = [e.line ?? e.s, f.line ?? f.s!], put = (l: Spline, x: number) => mapped(l, (v) => [x, v[0], v[1]]), level = p.p.length === q.p.length && p.p.every((v, i) => far(v, q.p[i]) < NEAR); if (!level && p.p.length !== q.p.length) throw new Error('two smooth lines that do not match'); s = level ? { k: 'drawn', n: X, s: put(p, x0) } : { k: 'between', s: put(p, x0), z: put(q, x1) }; same = e.d > 0; }
      else if (e.c) { const t = (f.r - e.r) / (x1 - x0), o: P3 = [x0, ...e.c]; same = e.d > 0; s = Math.abs(f.r - e.r) < EPS ? { k: 'cylinder', o, n: X, r: e.r } : { k: 'cone', o, n: t > 0 ? X : X_, r: e.r, t: Math.abs(t) }; }
      else s = { k: 'plane', o: [x0, ...e.p], n: unit(cross([0, g.q[0] - g.p[0], g.q[1] - g.p[1]], [x1 - x0, f.p[0] - e.p[0], f.p[1] - e.p[1]])) };
      face(b, s, same, uses, shut);
    });
  }); return finish(b);
}

// ---- triangles ----

/** A closed skin of triangles as a solid with flat faces: triangles that lie in one plane become one face. For what has no better way. */
export function facetedBody(v: number[], t: number[]): Body {
  const b = newBody(), seen = new Map<string, number>(), at = (i: number): P3 => [v[3 * i], v[3 * i + 1], v[3 * i + 2]]; for (let i = 0; i < v.length / 3; i++) b.v.push(at(i));
  const side = (p: number, q: number) => { const known = seen.get(`${q} ${p}`); if (known) return -known; const u = edge(b, p, q); seen.set(`${p} ${q}`, u); return u; };
  const thin: [number, number][] = []; for (let i = 0; i < t.length; i += 3) { const c = [t[i], t[i + 1], t[i + 2]], l = c.map((p, k) => far(at(p), at(c[(k + 1) % 3]))), long = l.indexOf(Math.max(...l)), w = cross(sub(at(c[1]), at(c[0])), sub(at(c[2]), at(c[0]))); face(b, { k: 'plane', o: at(c[0]), n: unit(w) }, true, c.map((p, k) => side(p, c[(k + 1) % 3]))); if (Math.hypot(...w) < 1e-5 * l[long]) thin.push([b.f.length - 1, Math.abs(b.f[b.f.length - 1].uses[long])]); }
  for (const [i, u] of thin) { const beside = b.f.find((f, k) => k !== i && f.uses.some((w) => Math.abs(w) === u)); if (beside) b.f[i].s = beside.s; } return finish(b); // three points in a row look nowhere: they belong to the face along their longest side
}
