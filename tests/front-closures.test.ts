// The front end of a motor: flat and dished lids, the flat end in one piece, the bolts of a flange and the end ring (src/lib/closures.ts), against the samples of their sources, against the finite elements
// of the game, and against the numbers that /motor/closures/ quotes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { closurePlate, dishFactor, dishedLid, dishedThickness, endLoad, endRing, flangeBolts, flatEnd, flatEndThickness, plateThickness, RING_RUNOUT, type EndRing, type RingSide } from '../src/lib/closures.ts';
import { femOf, isotropic, mesher, press } from '../src/lib/game/fem.ts';

const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by * Math.abs(b), `${what} ${a}, not ${b}`);
const AL = { uts: 570, yield: 500 }, STEEL = { uts: 1520, yield: 1310 };

test('a plate and a dish of the thickness that is asked for are at their stress', () => {
  for (const edge of ['ss', 'fixed'] as const) near(closurePlate(196.7, plateThickness(20, 196.7, 570, 0.33, edge), 0.33, edge, AL).s * 20, 570, 1e-12, edge);
  for (const k of [0.3, 0.5, 0.8, 1]) near(dishedLid(196.7, dishedThickness(20, 196.7, 570, k), AL, k).s * 20, 570, 1e-12, `dish ${k}`);
  assert.equal(dishFactor(0.5), 1); assert.equal(dishFactor(1), 0.5); near(dishFactor(0.4), 2.125, 1e-12, 'a flat dish is pressed together at its rim');
});

test('the flat end in one piece: the sample of KAPL-M-LD-5, a rigid plate, and its thickness', () => {
  // the sample of the report: a mean radius of 31.5, a wall of 3 and a plate of 7.5 inches; the plate reaches 0.92·p(a/tp)² at its centre and 0.32 at its edge
  const q = flatEnd({ ds: 60, tc: 3, tp: 7.5, mat: STEEL }), by = (k: string) => q.checks.find((c) => c.key === k)!.s, unit = (31.5 / 7.5) ** 2; near(q.a, 31.5, 1e-12); near(by('centre') / unit, 0.92, 0.005, 'centre'); near(by('edge') / unit, 0.32, 0.01, 'edge');
  // a plate that does not give bends the case to 1.54 times its hoop stress, and the pull along it is half of that stress more
  const stiff = flatEnd({ ds: 200, tc: 2, tp: 200, mat: STEEL }).checks[0].s; near(stiff, (1.54 + 0.5) * (101 / 2), 0.01, 'rigid');
  for (const D of [50, 200, 500]) { const t = flatEndThickness(20, D, 1520); near(Math.max(...flatEnd({ ds: D, tc: t, tp: t, mat: STEEL }).checks.map((c) => c.s)) * 20, 1520, 1e-9); near(t / D, flatEndThickness(20, 200, 1520) / 200, 1e-9, 'scales'); }
});

test('the bolts of a flange carry more than their share', () => near(flangeBolts({ ds: 196.7, n: 32, area: 36.6, boltMat: AL }).s, (1.6 * endLoad(1, 196.7)) / (32 * 36.6), 1e-12));

/** The same ring with finite elements: the run-out as a smooth ramp, the lid pulling on the bore just behind the seal. */
function solved(q: EndRing, hold: number) {
  const { R, t, p } = q, i = q.side === 'outside' ? 0 : q.side === 'inside' ? 1 : 0.5, far = 8 * Math.sqrt(R * t), x0 = -q.runout, { mesh, block } = mesher(), ramp = (x: number) => { const u = Math.min(1, Math.max(0, (x - x0) / q.runout)); return u * u * (3 - 2 * u); }, xs: number[] = [], h = Math.min(0.25 * Math.sqrt(R * t), 2) / 1.5;
  for (let j = 0, m = Math.ceil(far / h); j < m; j++) xs.push(x0 - far + (far * j) / m); for (let j = 0, m = Math.ceil((2 * q.runout) / h); j < m; j++) xs.push(x0 + (q.runout * j) / m);
  const stops = [0, q.seal, hold, q.L]; for (let s = 0; s < 3; s++) for (let j = 0, m = Math.max(2, Math.ceil((stops[s + 1] - stops[s]) / h)); j < m; j++) xs.push(stops[s] + ((stops[s + 1] - stops[s]) * j) / m); xs.push(q.L);
  const a = xs[0], len = q.L - a, nv = 6, s = block(0, xs.map((x) => (x - a) / len), nv, (u, v) => { const x = a + u * len, f = ramp(x), lo = R - i * q.rise * f; return [x, lo + v * (R + t + (1 - i) * q.rise * f - lo)]; }, () => [0, 0]), bore = Array.from({ length: 2 * s.nu + 1 }, (_, j) => s.id(j, 0));
  const f = femOf(mesh, [isotropic(q.E, q.nu)], Array.from({ length: 2 * nv + 1 }, (_, j) => ({ a: s.id(0, j), b: -1, dir: 0 as const, k: 1e9 }))), load = new Float64Array(2 * f.n); press(load, mesh, bore, p, (x) => x < q.seal);
  const at = bore.filter((v) => Math.abs(mesh.x[v] - hold) < 1.2); for (const v of at) load[2 * v] += (p * (R - i * q.rise) ** 2) / 2 / at.length; const U = f.solve(load), S = f.stress(U);
  let along = 0; for (let e = 0; e < 8 * mesh.mat.length; e++) { const x = mesh.x[mesh.el[e]]; if (x > a + 2 * Math.sqrt(R * t) && x <= 0) along = Math.max(along, S[8 * f.point[e]]); }
  return { along: along / ((p * R) / t), seal: U[2 * bore.reduce((b, v) => (Math.abs(mesh.x[v] - q.seal) < Math.abs(mesh.x[b] - q.seal) ? v : b)) + 1] };
}
const ringOn = (D: number, t: number, p: number, side: RingSide, times = RING_RUNOUT[side]): [EndRing, number] => { const rise = 0.015 * D, land = Math.max(6, 0.06 * D); return [{ R: D / 2 - t, t, side, rise, L: land + 0.055 * D, runout: times * rise, seal: 0.55 * land, E: 205000, nu: 0.29, p }, land + 0.01 * D]; };

test('the end ring: a stiff ring holds the wall as a clamp does, and the hand values lie on the safe side of finite elements', () => {
  const r = endRing({ R: 100, t: 1, side: 'outside', rise: 30, L: 60, runout: 0, seal: 1e-6, E: 205000, nu: 0.3, p: 10 }); near(r.free, (10 * 100 * 100.5 * 0.85) / 205000, 1e-12); assert.ok(r.bend / r.hoop > 1.2 && r.bend / r.hoop < 1.7, `${r.bend / r.hoop}`);
  for (const [D, t, p] of [[200, 0.8, 7], [200, 1.65, 15], [500, 4.1, 15]]) for (const side of ['outside', 'inside', 'both'] as const) {
    const [q, hold] = ringOn(D, t, p, side), h = endRing(q), f = solved(q, hold), at = `${D} mm, ${p} MPa, ${side}`; assert.ok(h.along / h.hoop > f.along, `${at}: ${h.along / h.hoop} by hand, ${f.along} solved`); assert.ok(h.seal > f.seal && h.seal < 2.2 * f.seal, `${at}: seal ${h.seal} by hand, ${f.seal} solved`);
    assert.ok(f.along < 1, `${at}: with the run-out of RING_RUNOUT the stress along the wall stays below its hoop stress: ${f.along}`); assert.ok(f.seal < 0.25 * h.free, `${at}: the ring holds the seal`);
  }
  const [short, hold] = ringOn(200, 1.65, 15, 'inside', 3); assert.ok(solved(short, hold).along > 1, 'an inside ring with a short run-out does not');
});
