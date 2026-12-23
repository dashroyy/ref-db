// The finite-element model behind the stress view: the solver against exact answers, and the case with its closure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { femOf, isotropic, laminate, mesher, press, vonMises, type Spring } from '../src/lib/game/fem.ts';
import { caseModel, caseOf, firstLimit, highest, membrane, wallLine, type CaseModel } from '../src/lib/game/shell.ts';
import { SANDBOX, choose, randomDesign, rangeOf, readDesign, fieldsOf, setBolts, setField } from '../src/lib/game/contract.ts';
import { WOUND } from './game-samples.ts';
import { metalOf, strengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { ELASTIC, LAYERS } from '../src/lib/game/stock.ts';
import { edgeExact } from '../src/lib/fea.ts';
import { HEAD, headAt } from '../src/lib/explainers.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const even = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n), sum = (a: ArrayLike<number>, from: number, step: number) => { let s = 0; for (let i = from; i < a.length; i += step) s += a[i]; return s; };
/** A strip of elements with a pressure of p on its first line, which is the inside, and the stress at each half step along it: [inside, middle, outside]. */
function strip(us: number[], nv: number, map: (u: number, v: number) => readonly [number, number], E: number, nu: number, p: number, hold: (x: number, r: number) => [boolean, boolean], end = 0) {
  const { mesh, block } = mesher(), b = block(0, us, nv, map, () => [0, 0]), springs: Spring[] = mesh.x.flatMap((x, i) => { const [a, c] = hold(x, mesh.r[i]); return [...(a ? [{ a: i, b: -1, dir: 0 as const, k: 1e13 }] : []), ...(c ? [{ a: i, b: -1, dir: 1 as const, k: 1e13 }] : [])]; });
  const fem = femOf(mesh, [isotropic(E, nu)], springs), load = new Float64Array(2 * fem.n), nodes = Array.from({ length: 2 * b.nu + 1 }, (_, i) => i); press(load, mesh, nodes.map((i) => b.id(i, 0)), p);
  if (end) { const w = Array.from({ length: 2 * nv + 1 }, (_, j) => (j % 2 ? 4 : j === 0 || j === 2 * nv ? 1 : 2)), all = w.reduce((s, v) => s + v, 0); w.forEach((v, j) => { load[2 * b.id(2 * b.nu, j)] += (end * v) / all; }); } // Simpson's rule, over a thin wall
  const U = fem.solve(load), S = fem.stress(U), at = new Map<number, number>(); mesh.el.forEach((v, i) => at.set(v, fem.point[i])); const line = (j: number, k: number) => nodes.map((i) => S[8 * at.get(b.id(i, j))! + k]);
  return { mesh, b, U, load, line, reaction: springs.filter((s) => s.dir === 0).reduce((s, q) => s + q.k * U[2 * q.a], 0) };
}

test('a thick tube agrees with Lamé', () => {
  const ri = 50, ro = 100, p = 10, E = 205000, nu = 0.3, tube = (nv: number) => strip([0, 1], nv, (u, v) => [10 * u, ri + v * (ro - ri)], E, nu, p, () => [true, false]), k = (p * ri * ri) / (ro * ro - ri * ri);
  const q = tube(12), at = q.b.id(0, 0); near(q.U[2 * at + 1], ((1 + nu) / E) * k * ((1 - 2 * nu) * ri + (ro * ro) / ri), 1e-5, 'movement of the bore'); near(q.line(0, 2)[1], k * (1 + (ro / ri) ** 2), 0.006, 'hoop'); near(q.line(24, 2)[1], 2 * k, 0.003, 'hoop outside'); near(q.line(0, 1)[1], -p, 0.03, 'through');
  assert.ok(Math.abs(tube(3).line(0, 2)[1] / (k * 5) - 1) > Math.abs(q.line(0, 2)[1] / (k * 5) - 1)); // more elements come closer
});

test('the edge of a clamped tube agrees with the exact answer', () => {
  const p = 10, r = 100, t = 1, E = 205000, nu = 0.3, L = 90, ri = r - t / 2, exact = edgeExact(p, r, t, E, nu);
  for (const n of [40, 90]) { const us = even(n).map((u) => u ** 1.3), q = strip(us, 1, (u, v) => [L * u, ri + v * t], E, nu, p, (x) => [x === 0, x === 0], (p * ri * ri) / 2); near(q.line(0, 0)[0], exact, 0.02, `${n} elements`); near(q.line(1, 2)[2 * n - 20], (p * ri) / t, 0.02, 'far from the edge'); }
});

test('a hemisphere on a tube bends as thin-shell theory says', () => {
  // The hemisphere grows less than the tube. Halving that difference takes a shear Q = p / 8β at the joint, whose moment is
  // largest, 0.3224 Q / β, at β x = π / 4. So the highest stress along the wall is 1 + 6 × 2 × 0.3224 / (8 √(3 (1 − ν²))) times p a / 2 t
  const a = 100, t = 0.5, p = 1, E = 205000, nu = 0.3, L = 60, ri = a - t / 2, arc = (Math.PI / 2) * a, all = arc + L, theory = 1 + (12 * Math.exp(-Math.PI / 4) * Math.SQRT1_2) / (8 * Math.sqrt(3 * (1 - nu * nu)));
  near(theory, 1.293, 0.001); const us = [0]; while (us[us.length - 1] < 1) { const s = us[us.length - 1] * all; us.push(Math.min(1, (s + (Math.abs(s - arc) < 40 ? 1.5 : 6)) / all)); } const m = us.findIndex((u) => u * all >= arc); us[m] = arc / all;
  const q = strip(us, 1, (u, v) => { const s = u * all, r = ri + v * t; return s >= arc ? [s - arc, r] : [-r * Math.cos(s / a), r * Math.sin(s / a)]; }, E, nu, p, (x, r) => [r < 1e-6, false], (p * ri * ri) / 2);
  const along = Math.max(...q.line(2, 0), ...q.line(0, 0)) / ((p * a) / (2 * t)); near(along, theory, 0.012, 'highest stress along the wall'); assert.ok(Math.abs(q.reaction) < 1e-3 * p * a * a, `the held point pulls with ${q.reaction} N`);
  near(q.line(1, 2)[2], (p * a) / (2 * t), 0.02, 'near the crown');
});

test('a wound layer is as stiff as its fibres say', () => {
  const ply = LAYERS.carbon, D = laminate(ply, 0.3, 0.4); near(laminate(ply, 0, 1)[0], ply.E1, 0.01); near(laminate(ply, 1, 0)[10], ply.E1, 0.01); assert.ok(D[10] > D[0] && D[5] === ply.E2); near(vonMises(3, 0, 0, 0), 3, 1e-12); near(vonMises(0, 0, 0, 1), Math.sqrt(3), 1e-12);
});

const vessel = (d: MotorDesign, q: 'hoop' | 'along' = 'hoop') => { const c = caseOf(d)!; const l = wallLine(c, c.at(5), q), i = l.s.findIndex((s) => s > 0.6 * (l.s[l.s.length - 1])); return { c, l, i }; };
test('the tube of the motor agrees with Lamé, and the dome with membrane theory', () => {
  for (const [name, d] of [['sample', SANDBOX], ['80 mm', setField(SANDBOX, 'caseOd', 80, true, true)], ['400 mm', setField(SANDBOX, 'caseOd', 400, true, true)], ['6 mm wall', setField(SANDBOX, 'wall', 6, true)]] as const) {
    const { c, l, i } = vessel(d), ro = c.wall.Ro, ri = c.wall.Ri, k = (5 * ri * ri) / (ro * ro - ri * ri); near(l.inside[i], k * (1 + (ro / ri) ** 2), 0.01, name); near(l.outside[i], 2 * k, 0.01, name); const a = vessel(d, 'along'); near((a.l.inside[i] + a.l.outside[i]) / 2, k, 0.01, `${name}, along`);
  }
  const e7 = setField(setField(SANDBOX, 'dome', 0.7, true), 'wall', 0.8, true), { c, l } = vessel(e7), g7 = vessel(e7, 'along').l; let n = 0; c.stations.forEach((s, i) => { if (s > c.wall.s.boss + 15 && s < c.wall.s.dome - 25) { near(l.middle[i], l.hand[i], 0.08, `dome, round it, at ${s.toFixed(0)} mm`); near(g7.middle[i], g7.hand[i], 0.02, `dome, along it, at ${s.toFixed(0)} mm`); n++; } }); assert.ok(n > 2);
  // the same head as the one of the site's explainer, away from its edges
  const k = 2, e = setField({ ...SANDBOX, dome: 1 / k }, 'wall', 1, true), m = caseOf(e)!, w = m.wall, j = m.stations.find((s) => s > w.s.dome - 35)!, [[x, r]] = w.at(j), b = w.Ri / k, phi = Math.atan2(r * b * b, (w.x0 - x) * w.Ri * w.Ri), h = headAt(k, phi, HEAD.p), g = membrane(m, HEAD.p, j), f = (HEAD.a / HEAD.t) / (w.Ri / w.wall); near(g.along * f, h.sphi, 0.03); near(g.hoop * f, h.sth, 0.08);
});

test('the motor is in balance, and its bolts carry the load', () => {
  const c = caseOf(SANDBOX)!, s = c.at(0), h = c.at(9), F = (q: CaseModel, p: number) => (p * Math.PI * (q.wall.Ri * q.size) ** 2) / (q.d.bolts?.n ?? 24);
  const held = c.strip.id(0, 2 * c.strip.nv); assert.ok(Math.abs(h.U[2 * held]) * 1e10 < 1, 'the held point pulls'); near(s.bolt, c.preload, 1e-9); near(c.preload, 0.6 * 36.6 * 1040, 1e-9); assert.ok(h.bolt > s.bolt && h.bolt < s.bolt + F(c, 9), 'preload takes most of the push'); assert.ok(s.touch > 0.5 && s.open < 1e-3 && h.open > 0.02 && h.open < 0.2);
  const w = caseOf(setBolts(SANDBOX, { n: 12, size: 6, cls: '8.8' }))!, o = w.at(9); assert.equal(o.touch, 0); near(o.bolt, F(w, 9), 0.002, 'an open joint: the bolts carry the whole push'); assert.ok(o.open > h.open);
  const t = caseOf(choose(SANDBOX, 'joint', 'thread'))!; assert.equal(t.preload, 0); assert.equal(t.at(9).bolt, 0); assert.equal(t.at(0).U.every((v) => v === 0), true);
  assert.ok([...h.S, ...h.U].every(Number.isFinite)); near(highest(c.values(c.at(9), 'vm')).value, highest(caseModel(SANDBOX, 2, 6).values(caseModel(SANDBOX, 2, 6).at(9), 'vm')).value, 0.03, 'a finer mesh');
});

test('a flat dome yields at its knuckle, on the inside, and a thicker or deeper one later', () => {
  const at = (d: MotorDesign) => firstLimit(caseOf(d)!), a = at(SANDBOX), S = strengths(SANDBOX); assert.match(a.place, /knuckle/); assert.equal(a.side, 'inside'); assert.ok(a.p < S.case && a.p > 0.5 * S.case); near(highest(caseOf(SANDBOX)!.values(caseOf(SANDBOX)!.at(a.p), 'use')).value, 1, 0.001);
  assert.ok(at(setField(SANDBOX, 'domeWall', 1.4, true)).p > 1.25 * a.p); assert.ok(at(setField(SANDBOX, 'dome', 0.7, true)).p > 1.3 * a.p); assert.ok(at(setField(SANDBOX, 'dome', 0.35, true)).p < 0.7 * a.p);
  const f = at(WOUND); assert.ok(caseOf(WOUND)!.wound && f.p < strengths(WOUND).case); assert.ok(at(setField(WOUND, 'dome', 0.6, true)).p > 1.2 * f.p); // wound domes like to be deeper
});

test('the thickness of the dome is part of the design', () => {
  const d = setField(SANDBOX, 'domeWall', 1.5, true); assert.equal(readDesign(JSON.parse(JSON.stringify(d)))!.domeWall, 1.5); assert.equal(readDesign(JSON.parse(JSON.stringify(SANDBOX)))!.domeWall, SANDBOX.domeWall); assert.ok(strengths(setField(d, 'dome', 0.4, true)).dome > 1.4 * strengths(setField(SANDBOX, 'dome', 0.4, true)).dome); near(strengths(d).case, strengths(SANDBOX).case, 1e-12);
});

test('200 random designs, and the ends of every range, give an answer', () => {
  let seed = 4; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, metals = Object.keys({ ...ELASTIC, ...LAYERS }).filter((k) => !['al', 'ti', 'steel'].includes(k));
  for (let i = 0; i < 200; i++) {
    let d = randomDesign(r); if (i % 2) { d = setField(d, 'caseOd', 80 + 320 * r(), true); for (const f of fieldsOf(d, true)) if (f.part !== 'propellant' && f.key !== 'caseOd') { const [a, b] = rangeOf(f, d); d = setField(d, f.key, r() < 0.4 ? a : r() < 0.6 ? b : a + (b - a) * r(), true); } d = choose(d, 'caseMat', metals[Math.floor(metals.length * r())]); d = setBolts(d, { n: 4 + 40 * r(), size: [5, 8, 12, 24][Math.floor(4 * r())] }); }
    const c = caseModel(d), f = firstLimit(c), s = c.at(f.p), id = `${i} ${JSON.stringify(d)}`; assert.ok(f.p > 0 && f.p < 3000 && f.place, id); assert.ok(sum(s.U, 0, 1) === sum(s.U, 0, 1) && Number.isFinite(s.bolt + s.open + s.gap + s.touch), id); assert.equal(c.wound, metalOf(d).look === 'wound'); assert.ok(c.fem.n < 4000, id);
  }
});
