import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hazeOf, inCone, lineFace, lineSum, makeSpread, type Glow } from '../src/lib/game/scatter.ts';

const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a / b - 1) < share, `${what}: ${a}, not ${b}`);
const N = [30, 15, 15] as const, row = (n: number, d: number, o = 0) => Float32Array.from({ length: n }, (_, i) => o + d * (i + 0.5));
const box = { nx: N[0], ny: N[1], nz: N[2], X: row(N[0], 0.5), Y: row(N[1], 0.6), Z: row(N[2], 0.6, -4.5) }, flame: Glow = { x0: 1, x1: 3, y: box.Y[7], z: box.Z[7] }, at = (i: number, j: number, k: number) => i + N[0] * (j + N[1] * k);
/** Light in a box with smoke given cell by cell as [σₜ′, share swallowed], 1/m. */
const lit = (smoke: (x: number, y: number, z: number) => [number, number], s = flame, sweeps = 400) => { const q = makeSpread(...N); q.grid(box); for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) { const [e, a] = smoke(box.X[i], box.Y[j], box.Z[k]); q.ext[at(i, j, k)] = e; q.soak[at(i, j, k)] = e * a; } q.reach(s); let last = 1; for (let i = 0; i < sweeps; i++) last = q.sweep(); return Object.assign(q, { last }); };
const straight = (x: number, h: number) => lineSum(h, flame.x0 - x, flame.x1 - x) / 2;

test('the light of a line agrees with the sum over its points', () => {
  const sum = (f: (t: number) => number) => { let s = 0; for (let i = 0; i < 4000; i++) s += f((i + 0.5) / 4000) / 4000; return s; };
  near(lineSum(0.7, -1, 3), 4 * sum((t) => 1 / (0.49 + (-1 + 4 * t) ** 2)), 1e-5, 'in the air'); near(lineSum(25, -1, 1), 2 / 625, 0.01, 'far away a line is a point');
  for (const [a, b, n] of [[[-1, 2, 0.3], [2, 2, 0.3], [0, 1, 0]], [[0.4, 0.5, 1], [3, 0.5, 1], [0.6, 0, 0.8]], [[-2, 0.4, 0], [1, 0.4, 0], [1, 0, 0]], [[-2, 0.4, 0], [1, 0.4, 0], [-0.8, 0.6, 0]]]) // the last two faces have a part of the line behind them
    near(lineFace(a, b, n), sum((t) => { const p = a.map((v, i) => v + t * (b[i] - v)), r = Math.hypot(...p); return Math.max(0, p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) / r ** 3; }), 2e-3, `on a face ${n}`);
  assert.equal(lineFace([-1, 2, 0], [2, 2, 0], [0, -1, 0]), 0, 'none on a face that is turned away');
});

test('without smoke nothing is scattered, and the light falls with the distance', () => {
  const q = lit(() => [0, 0]); assert.ok(q.phi.every((v) => v === 0) && q.depth.every((v) => v === 0)); let last = Infinity; for (let h = 0.3; h < 8; h += 0.4) { const v = straight(2, h); assert.ok(v < last); last = v; } near(straight(2, 6) / straight(2, 3), 0.25, 0.09, 'by the square of it once the line is short against it');
});

test('in even smoke the diffused light falls with the distance, and slower than the straight light', () => {
  const q = lit(() => [0.8, 0]); assert.ok(q.last < 1e-5, `settled: ${q.last}`); let last = Infinity; for (let i = 6; i < N[0]; i++) { const v = q.phi[at(i, 7, 7)]; assert.ok(v > 0 && v < last, `cell ${i}`); last = v; }
  const far = at(20, 7, 7), close = at(8, 7, 7), way = (c: number) => q.phi[c] / (Math.exp(-q.depth[c]) * straight(box.X[c % N[0]], 0.3)); assert.ok(way(far) > 4 * way(close), `${way(far)} against ${way(close)}`);
});

test('what is scattered is either swallowed or leaves the box', () => {
  for (const a of [0, 0.05, 0.4]) { const { put, eaten, gone } = lit((x, y) => [0.4 + 0.5 * Math.sin(x) ** 2 + 0.2 * y, a]).balance(); near(eaten + gone, put, 2e-3, `with a share of ${a}`); if (!a) assert.equal(eaten, 0); else assert.ok(eaten > 0.02 * put); }
});

test('smoke that is the same on both sides is lit the same on both sides, and light finds the same way back', () => {
  const q = lit((x, _y, z) => [0.3 + Math.abs(z) * 0.2 + 0.1 * x, 0.02]); for (let i = 0; i < N[0]; i += 3) for (let j = 0; j < N[1]; j += 2) for (let k = 0; k < 7; k++) near(q.phi[at(i, j, k)], q.phi[at(i, j, 14 - k)], 4e-3, `${i} ${j} ${k}`);
  const a = at(9, 5, 3), b = at(22, 9, 10), one = (c: number) => { const q = makeSpread(...N); q.grid(box); for (let i = 0; i < q.ext.length; i++) q.ext[i] = 0.2 + 0.6 * ((i * 7) % 5) / 5; q.reach(flame); q.first.fill(0); q.first[c] = 1; for (let i = 0; i < 400; i++) q.sweep(); return q; }; near(one(a).phi[b], one(b).phi[a], 1e-2, 'from a to b as from b to a');
});

test('smoke in front takes the straight light away, soot swallows, and clean smoke spreads', () => {
  const wall = (x: number): number => (x > 5 && x < 7 ? 1.5 : 0.02), clean = lit((x) => [wall(x), 0]), soot = lit((x) => [wall(x), 0.7]), before = at(8, 7, 7), behind = at(20, 7, 7);
  assert.ok(clean.depth[before] < 0.1 && Math.abs(clean.depth[behind] - 3) < 0.35, `smoke between: ${clean.depth[behind]}`); assert.ok(soot.phi[behind] < 0.35 * clean.phi[behind], `${soot.phi[behind]} against ${clean.phi[behind]}`);
  const none = lit(() => [0.02, 0]), side = at(8, 1, 7); assert.ok(clean.phi[side] > 2 * none.phi[side], 'a wall of clean smoke lights what stands before it');
});

test('a few sweeps are enough to follow smoke that moves', () => {
  const q = lit((x) => [0.3 + 0.5 * Math.exp(-((x - 7) ** 2)), 0.02]), set = (m: number) => { for (let c = 0; c < q.ext.length; c++) { q.ext[c] = 0.3 + 0.5 * Math.exp(-((box.X[c % N[0]] - m) ** 2)); q.soak[c] = 0.02 * q.ext[c]; } }; for (let i = 0; i < 8; i++) { set(7 + 0.2 * i); q.reach(flame); for (let s = 0; s < 3; s++) q.sweep(); }
  const w = lit((x) => [0.3 + 0.5 * Math.exp(-((x - 8.4) ** 2)), 0.02]); for (const c of [at(8, 7, 7), at(16, 7, 7), at(20, 3, 9)]) near(q.phi[c], w.phi[c], 0.06, 'behind the smoke by little');
});

test('damp air is hazier, and never ends in fog', () => {
  assert.ok(hazeOf(90) > 2.4 * hazeOf(50) && hazeOf(50) > hazeOf(30)); near(3.9 / hazeOf(50), 15000, 1e-6, 'it is clear for 15 km at 50 %'); assert.equal(hazeOf(100), hazeOf(98)); assert.ok(3.9 / hazeOf(100) > 2000);
});

test('the light of a lamp in the air: from where to where a line of sight lies in it', () => {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, unit = () => { const z = 2 * r() - 1, f = 2 * Math.PI * r(), h = Math.sqrt(1 - z * z); return [h * Math.cos(f), z, h * Math.sin(f)]; }, N = 4000, far = 30; let hits = 0;
  for (let i = 0; i < 400; i++) { const w = [16 * r() - 8, 12 * r() - 9, 16 * r() - 8], d = unit(), u = unit(), c = 0.3 + 0.65 * r(), got = inCone(w, d, u, c, far); let n = 0, first = -1; // by trying points on the line, one after the other
    for (let k = 0; k < N; k++) { const t = ((k + 0.5) / N) * far, p = w.map((v, j) => v + t * d[j]); if (p[0] * u[0] + p[1] * u[1] + p[2] * u[2] > c * Math.hypot(...p)) { n++; if (first < 0) first = t; } }
    assert.ok(Math.abs((got ? got[1] - got[0] : 0) - (n / N) * far) < 0.03, `line ${i}: ${got}, tried: ${(n / N) * far} m from ${first}`); if (n) { hits++; assert.ok(Math.abs(got![0] - first) < 0.03, `line ${i} starts at ${got![0]}, tried: ${first}`); } }
  assert.ok(hits > 60, `${hits} lines cross the light`);
  // a line of sight that runs along the edge of the light. One such pixel without a number, spread by the glow round lights, made the whole picture black
  for (const w of [[-1, -1, 0], [2, -4, 0.5], [0, 3, 0], [-6, 2, 1]]) for (const d of [[0.6, -0.8, 0], [-0.6, 0.8, 0]]) { const got = inCone(w, d, [0, -1, 0], 0.8, far) ?? [0, 0], by = inCone(w, [d[0], d[1], 1e-3], [0, -1, 0], 0.8, far) ?? [0, 0]; assert.ok(got.every(Number.isFinite) && Math.abs(got[0] - by[0]) < 0.05 && Math.abs(got[1] - by[1]) < 0.05, `from ${w} along ${d}: ${got}, and beside it ${by}`); }
});
