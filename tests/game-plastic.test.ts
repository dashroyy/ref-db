// The solver behind the stress and plastic strain of the whole motor: against closed solutions first, and then the motor itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isotropic, mesher, press } from '../src/lib/game/fem.ts';
import { flowStress, hardening, solidOf, type Act, type Link, type Rest, type Solid, type Yield } from '../src/lib/game/solid.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`), even = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n), cold = () => 1;
/** A strip of one metal, held where `hold` says, and what acts on it. The first line of the strip is the inside. */
function body(us: number[], nv: number, map: (u: number, v: number) => readonly [number, number], y: { E: number; nu: number; a?: number; flow?: Yield }, hold: (x: number, r: number) => [boolean, boolean], T: (x: number, r: number) => number = () => 20) {
  const { mesh, block } = mesher(), b = block(0, us, nv, map, () => [0, 0]), k = 1e4 * y.E, links: Link[] = mesh.x.flatMap((x, i) => { const [a, c] = hold(x, mesh.r[i]); return [...(a ? [{ dof: [2 * i], c: [1], k }] : []), ...(c ? [{ dof: [2 * i + 1], c: [1], k }] : [])]; }), a = y.a ?? 0;
  const s = solidOf(mesh, () => ({ D: isotropic(y.E, y.nu), a: [a, a, a], keep: cold, flow: y.flow }), links), inside = Array.from({ length: 2 * b.nu + 1 }, (_, i) => b.id(i, 0)), one = new Float64Array(2 * s.n); press(one, mesh, inside, 1); const temp = Float64Array.from(mesh.x, (x, i) => T(x, mesh.r[i])), rest = new Float64Array(links.length);
  const act = (p: number, more?: (F: Float64Array) => void): Act => { const F = one.map((v) => v * p); more?.(F); return { F, mean: temp, hot: temp, pull: rest }; }, run = (list: number[], from: Rest = s.start(), more?: (F: Float64Array, p: number) => void) => { let q = from; for (const p of list) { const w = s.find(q, act(p, more && ((F) => more(F, p)))); assert.ok(w, `no balance at ${p}`); q = w; } return q; };
  const at = new Map<number, number>(); mesh.el.forEach((v, i) => at.set(v, s.point[i])); return { mesh, b, s, act, run, value: (q: Rest, i: number, j: number) => { const p = at.get(b.id(i, j))!, w = s.atPoints(q); return { along: w.S[4 * p], through: w.S[4 * p + 1], hoop: w.S[4 * p + 2], ep: w.ep[p], r: mesh.r[b.id(i, j)] }; } };
}
const steps = (to: number, n: number) => even(n).slice(1).map((v) => v * to), ideal = (fy: number, E: number): Yield => ({ fy, E, n: 0 });

test('the curve of a metal goes through its yield and its tensile strength', () => {
  const y = hardening(1310, 1520, 205000); near(flowStress(y, 0), 1310, 1e-12); let most = 0; for (let e = 0; e < 0.4; e += 1e-4) most = Math.max(most, flowStress(y, e) * Math.exp(-(e + flowStress(y, e) / y.E))); near(most, 1520, 0.002, 'the highest force of a bar ÷ its first section');
});

test('a bar pulled past yield and let go keeps the strain that the curve says', () => {
  const y = hardening(500, 570, 72000), pull = 545, q = body([0, 0.5, 1], 2, (u, v) => [20 * u, 5 * v], { E: 72000, nu: 0.33, flow: y }, (x) => [x === 0, false]);
  const force = (F: Float64Array, s: number) => { F.fill(0); for (let e = 0; e < 2; e++) { const r0 = 2.5 * e, r1 = 2.5 * (e + 1), rm = (r0 + r1) / 2, h = r1 - r0; F[2 * q.b.id(4, 2 * e)] += (s * h * r0) / 6; F[2 * q.b.id(4, 2 * e + 1)] += (s * h * 4 * rm) / 6; F[2 * q.b.id(4, 2 * e + 2)] += (s * h * r1) / 6; } };
  const up = q.run([400, 520, pull], undefined, force), back = q.run([200, 0], up, force), ep = ((pull / y.fy) ** (1 / y.n) - 1) * (y.fy / y.E); near(q.value(up, 2, 2).ep, ep, 1e-4, 'under load'); near(q.value(up, 2, 2).along, pull, 1e-6); near(up.U[2 * q.b.id(4, 0)] / 20, ep + pull / 72000, 1e-4, 'stretch'); near(back.U[2 * q.b.id(4, 0)] / 20, ep, 1e-4, 'what stays'); assert.ok(Math.abs(q.value(back, 2, 2).along) < 1e-3);
});

const A = 100, Bo = 150, FY = 300, E = 200000;
/** A slice of a long tube that keeps its length (plane strain). With ν near 0.5 the axial stress lies midway between the others, and then von Mises has Hill's closed solution with 2 fy / √3 in place of the yield stress of Tresca. */
const tube = (nv: number, nu = 0.4999) => body([0, 1], nv, (u, v) => [4 * u, A + v * (Bo - A)], { E, nu, flow: ideal(FY, E) }, () => [true, false]);
const K2 = (2 * FY) / Math.sqrt(3), hill = (c: number) => K2 * (Math.log(c / A) + (1 - (c / Bo) ** 2) / 2);
test('a thick tube agrees with Lamé, and past yield with Hill: the plastic radius, the stress under load and what stays', () => {
  const c = 120, p = hill(c), q = tube(20), up = q.run(steps(p, 6)), down = q.run([p / 2, 0], up), lame = (r: number) => ((p * A * A) / (Bo * Bo - A * A)) * (1 + (Bo / r) ** 2);
  const e = q.run([10]); near(q.value(e, 1, 0).hoop, ((10 * A * A) / (Bo * Bo - A * A)) * (1 + (Bo / A) ** 2), 0.003, 'Lamé');
  let edge = A; for (let g = 0; g < q.s.gauss; g++) if (up.ep[g] > 0) edge = Math.max(edge, A + ((Math.floor(g / 4) + (g % 4 > 1 ? 1 : 0) * 0.577 + 0.2113) * 50) / 20); near(edge, c, 0.02, 'plastic radius');
  for (const j of [4, 10, 30]) { const m = q.value(up, 1, j), r = m.r, hoop = r < c ? -p + K2 * Math.log(r / A) + K2 : ((K2 * c * c) / 2 / Bo ** 2) * (1 + (Bo / r) ** 2); near(m.hoop, hoop, 0.01, `hoop at ${r}`); near(q.value(down, 1, j).hoop, hoop - lame(r), 0.03, `residual at ${r}`); }
  near(q.value(down, 1, 0).hoop, K2 - p - lame(A), 0.03, 'residual at the bore');
});
test('the pressure that a tube can hold at the most', () => {
  const most = K2 * Math.log(Bo / A), q = tube(12); assert.ok(q.s.find(q.run(steps(0.99 * most, 12)), q.act(0.995 * most))); let r: Rest | null = q.run(steps(0.99 * most, 12)); r = q.s.find(r, q.act(1.01 * most)); assert.ok(!r || Math.max(...r.ep) > 0.2, 'past it there is no balance');
});
test('a thick sphere yields where theory says, and its plastic zone grows as theory says', () => {
  const s = (nv: number) => { const us = even(24); return body(us, nv, (u, v) => { const r = A + v * (Bo - A), f = (u * Math.PI) / 2; return [-r * Math.cos(f), r * Math.sin(f)]; }, { E, nu: 0.3, flow: ideal(FY, E) }, (x) => [Math.abs(x) < 1e-6, false]); }, q = s(10), first = ((2 * FY) / 3) * (1 - (A / Bo) ** 3), c = 120, p = 2 * FY * Math.log(c / A) + ((2 * FY) / 3) * (1 - (c / Bo) ** 3);
  assert.equal(Math.max(...q.run([0.99 * first]).ep), 0); assert.ok(Math.max(...q.run([1.05 * first]).ep) > 0); const up = q.run(steps(p, 5)), a = q.value(up, 24, 2), b = q.value(up, 24, 16); near(a.hoop, -p + 2 * FY * Math.log(1.05) + FY, 0.02, 'plastic part'); near(b.hoop, ((2 * FY * c ** 3) / (3 * Bo ** 3)) * (1 + Bo ** 3 / (2 * 140 ** 3)), 0.01, 'elastic part');
});
test('a thin tube with closed ends yields at 2/√3 of what the hoop stress alone says', () => {
  const t = 1, q = body([0, 0.5, 1], 2, (u, v) => [4 * u, A - t / 2 + v * t], { E, nu: 0.3, flow: { fy: FY, E, n: 0.05 } }, (x) => [x === 0, false]), ri = A - t / 2, end = (F: Float64Array, p: number) => { for (let e = 0; e < 2; e++) for (const [j, w] of [[0, 1], [1, 4], [2, 1]]) { const i = q.b.id(4, 2 * e + j); F[2 * i] += (((p * ri * ri) / 2) * w) / 12; } }, py = ((2 / Math.sqrt(3)) * FY * t) / A;
  assert.equal(Math.max(...q.run([0.98 * py], undefined, end).ep), 0); assert.ok(Math.max(...q.run([1.01 * py], undefined, end).ep) > 0);
});
test('a tube with a hot inside and a cold outside has the stress of the closed solution', () => {
  const a = 1.2e-5, dT = 100, nu = 0.3, T = (_: number, r: number) => 20 + (dT * Math.log(Bo / r)) / Math.log(Bo / A), q = body(even(40), 8, (u, v) => [600 * u, A + v * (Bo - A)], { E, nu, a }, (x) => [x === 0, false], T), w = q.run([0]), l = Math.log(Bo / A), k = (E * a * dT) / (2 * (1 - nu) * l);
  for (const [j, r] of [[0, A], [16, Bo]]) near(q.value(w, 0, j).hoop, k * (1 - Math.log(Bo / r) - ((A * A) / (Bo * Bo - A * A)) * (1 + (Bo / r) ** 2) * l), 0.02, `at ${r}`);
});
