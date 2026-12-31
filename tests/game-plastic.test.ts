// The solver behind the stress and plastic strain of the whole motor: against closed solutions first, and then the motor itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isotropic, mesher, press } from '../src/lib/game/fem.ts';
import { plasticTable } from '../src/lib/feacards.ts';
import { autofrettage } from '../src/lib/residual.ts';
import { misesLame } from '../src/lib/pv.ts';
import { readFileSync } from 'node:fs';
import { NOZZLE_SOLID, afterPressure, alongFiring, atPressure, between, field, firingLoad, firstYield, makeModel, peak, solidModel, type Region, type SolidModel, type SolidState } from '../src/lib/game/plastic.ts';
import { SANDBOX, choose, randomDesign, setField } from '../src/lib/game/contract.ts';
import { burnBackFor, fire, frameAt, metalOf, strengths, type Firing, type MotorDesign } from '../src/lib/game/motor.ts';
import { firstLimit } from '../src/lib/game/shell.ts';
import { heatOf } from '../src/lib/game/heat.ts';
import { nozzleStations } from '../src/lib/game/outline.ts';
import { WOUND } from './game-samples.ts';
import { flowStress, hardening, ideal, solidOf, type Act, type Link, type Rest, type Yield } from '../src/lib/game/solid.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`), even = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n), cold = () => 1;
/** A strip of one metal, held where `hold` says, and what acts on it. The first line of the strip is the inside. */
function body(us: number[], nv: number, map: (u: number, v: number) => readonly [number, number], y: { E: number; nu: number; a?: number; flow?: Yield }, hold: (x: number, r: number) => [boolean, boolean], T: (x: number, r: number) => number = () => 20) {
  const { mesh, block } = mesher(), b = block(0, us, nv, map, () => [0, 0]), k = 1e4 * y.E, links: Link[] = mesh.x.flatMap((x, i) => { const [a, c] = hold(x, mesh.r[i]); return [...(a ? [{ dof: [2 * i], c: [1], k }] : []), ...(c ? [{ dof: [2 * i + 1], c: [1], k }] : [])]; }), a = y.a ?? 0;
  const s = solidOf(mesh, () => ({ D: isotropic(y.E, y.nu), a: [a, a, a], keep: cold, flow: y.flow }), links), inside = Array.from({ length: 2 * b.nu + 1 }, (_, i) => b.id(i, 0)), one = new Float64Array(2 * s.n); press(one, mesh, inside, 1); const temp = Float64Array.from(mesh.x, (x, i) => T(x, mesh.r[i])), rest = new Float64Array(links.length);
  const act = (p: number, more?: (F: Float64Array) => void): Act => { const F = one.map((v) => v * p); more?.(F); return { F, mean: temp, hot: temp, pull: rest }; }, run = (list: number[], from: Rest = s.start(), more?: (F: Float64Array, p: number) => void) => { let q = from; for (const p of list) { const w = s.find(q, act(p, more && ((F) => more(F, p)))); assert.ok(w, `no balance at ${p}`); q = w; } return q; };
  const at = new Map<number, number>(); mesh.el.forEach((v, i) => at.set(v, s.point[i])); return { mesh, b, s, act, run, value: (q: Rest, i: number, j: number) => { const p = at.get(b.id(i, j))!, w = s.atPoints(q); return { along: w.S[4 * p], through: w.S[4 * p + 1], hoop: w.S[4 * p + 2], ep: w.ep[p], r: mesh.r[b.id(i, j)] }; } };
}
const steps = (to: number, n: number) => even(n).slice(1).map((v) => v * to);

/** The pull of a stress s along a bar of 5 mm radius, on its end at the nodes `id`, for one radian. */
const pullOn = (F: Float64Array, id: (j: number) => number, s: number) => { for (let e = 0; e < 2; e++) { const r0 = 2.5 * e, r1 = r0 + 2.5; F[2 * id(2 * e)] += (s * 2.5 * r0) / 6; F[2 * id(2 * e + 1)] += (s * 2.5 * 2 * (r0 + r1)) / 6; F[2 * id(2 * e + 2)] += (s * 2.5 * r1) / 6; } };
test('a stretched bar follows the material card of the site, row by row, and keeps the strain of the card when it is let go', () => {
  // the worked example of verify/fea-cards: D6AC with 1450 and 1520 MPa and 5% uniform elongation, 1394 MPa at zero plastic strain and 1596 MPa at 4.10%
  const E = 205000, card = plasticTable(E, 1450, 1520, 0.05)!, y = hardening(1450, 1520, E, 0.05), q = body([0, 0.5, 1], 2, (u, v) => [20 * u, 5 * v], { E, nu: 0.29, flow: y }, (x) => [x === 0, false]), tip = 2 * q.b.id(4, 0), load = (F: Float64Array, s: number) => { F.fill(0); pullOn(F, (j) => q.b.id(4, j), s); };
  near(card.table[0].trueStress, 1394, 0.001); near(card.table[7].trueStress, 1596, 0.001); near(card.table[7].truePlastic, 0.041, 0.001); near(flowStress(y, 0.002), 1450 * (1 + 0.002 + 1450 / E), 0.002, 'the yield strength leaves 0.2%');
  let up = q.s.start(), was = 0; for (const { trueStress: s, truePlastic: ep } of card.table.slice(1)) { near(flowStress(y, ep), s, 0.002, 'the curve'); const pull = flowStress(y, ep); up = q.run(steps(1, 4).map((k) => was + k * (pull - was)), up, load); was = pull; const at = q.value(up, 2, 2); near(at.ep, ep, 2e-3, 'plastic strain'); near(at.along, s, 0.002, 'stress'); near(up.U[tip] / 20, ep + pull / E, 2e-3, 'stretch'); }
  const back = q.run([was / 2, 0], up, load); near(back.U[tip] / 20, card.table[7].truePlastic, 2e-3, 'what stays'); assert.ok(Math.abs(q.value(back, 2, 2).along) < 0.1, `stress left: ${q.value(back, 2, 2).along}`); near(flowStress(y, 0.2), card.table[7].trueStress, 0.0015, 'after the last row it stays');
});
const A = 100, Bo = 150, FY = 300, E = 200000;
/** A slice of a long tube that keeps its length (plane strain). With ν near 0.5 the axial stress lies midway between the others, and then von Mises has Hill's closed solution with 2 fy / √3 in place of the yield stress of Tresca. */
const tube = (nv: number, nu = 0.4999) => body([0, 1], nv, (u, v) => [4 * u, A + v * (Bo - A)], { E, nu, flow: ideal(FY) }, () => [true, false]);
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
  const s = (nv: number) => { const us = even(24); return body(us, nv, (u, v) => { const r = A + v * (Bo - A), f = (u * Math.PI) / 2; return [-r * Math.cos(f), r * Math.sin(f)]; }, { E, nu: 0.3, flow: ideal(FY) }, (x) => [Math.abs(x) < 1e-6, false]); }, q = s(10), first = ((2 * FY) / 3) * (1 - (A / Bo) ** 3), c = 120, p = 2 * FY * Math.log(c / A) + ((2 * FY) / 3) * (1 - (c / Bo) ** 3);
  assert.equal(Math.max(...q.run([0.99 * first]).ep), 0); assert.ok(Math.max(...q.run([1.05 * first]).ep) > 0); const up = q.run(steps(p, 5)), a = q.value(up, 24, 2), b = q.value(up, 24, 16); near(a.hoop, -p + 2 * FY * Math.log(1.05) + FY, 0.02, 'plastic part'); near(b.hoop, ((2 * FY * c ** 3) / (3 * Bo ** 3)) * (1 + Bo ** 3 / (2 * 140 ** 3)), 0.01, 'elastic part');
});
test('the bore of a closed tube yields at the pressure of the case-sizing page', () => {
  for (const t of [1, 20]) { const q = body([0, 0.5, 1], t > 5 ? 30 : 4, (u, v) => [4 * u, A + v * t], { E, nu: 0.3, flow: { ...ideal(FY), m: 0.05, e0: 1e-3, end: 1 } }, (x) => [x === 0, false]), nv = t > 5 ? 30 : 4, end = (F: Float64Array, p: number) => { const all = (p * A * A) / 2, ro = A + t, h = t / nv, s = all / ((ro * ro - A * A) / 2); for (let e = 0; e < nv; e++) { const r0 = A + e * h; for (const [j, w] of [[0, r0], [1, 4 * r0 + 2 * h], [2, r0 + h]]) F[2 * q.b.id(4, 2 * e + j)] += (s * h * w) / 6; } }, py = FY / misesLame(1, A, A + t);
    assert.equal(Math.max(...q.run([0.995 * py], undefined, end).ep), 0); assert.ok(Math.max(...q.run([1.012 * py], undefined, end).ep) > 0, `${t} mm`); }
});
test('a tube that is overstrained once keeps the stress of the autofrettage example', () => {
  // materials/residual-stress: bore 10 mm, outside 25 mm, 1000 MPa, 650 MPa once. The page has Tresca's rule. In a long tube von Mises gives the same with 2/√3 of the strength
  const af = autofrettage(5, 12.5, 1000, 650), q = body([0, 1], 24, (u, v) => [u, 5 + v * 7.5], { E, nu: 0.4999, flow: ideal((1000 * Math.sqrt(3)) / 2) }, () => [true, false]), up = q.run(steps(650, 8)), down = q.run(steps(1, 4).map((k) => 650 * (1 - k)), up);
  near(af.boreHoop, -548, 0.002); near(af.overstrain, 0.23, 0.02); near(q.value(down, 1, 0).hoop, af.boreHoop, 0.02, 'bore'); for (const j of [8, 24, 40]) { const m = q.value(down, 1, j); assert.ok(Math.abs(m.hoop - af.residual(m.r).st) < 8, `at ${m.r}: ${m.hoop} vs ${af.residual(m.r).st}`); }
});
test('a tube with a hot inside and a cold outside has the stress of the closed solution', () => {
  const a = 1.2e-5, dT = 100, nu = 0.3, T = (_: number, r: number) => 20 + (dT * Math.log(Bo / r)) / Math.log(Bo / A), q = body(even(40), 8, (u, v) => [600 * u, A + v * (Bo - A)], { E, nu, a }, (x) => [x === 0, false], T), w = q.run([0]), l = Math.log(Bo / A), k = (E * a * dT) / (2 * (1 - nu) * l);
  for (const [j, r] of [[0, A], [16, Bo]]) near(q.value(w, 0, j).hoop, k * (1 - Math.log(Bo / r) - ((A * A) / (Bo * Bo - A * A)) * (1 + (Bo / r) ** 2) * l), 0.02, `at ${r}`);
});

// ---- the motor ----
const AL = choose(SANDBOX, 'caseMat', 'aluminium'), body_ = (r: Region) => r.part !== 'nozzle', top = (a: ArrayLike<number>) => { let m = -Infinity; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; };
const burn = (m: SolidModel, f: Firing, count?: number) => { const g = alongFiring(m, f, { count }); let r = g.next(), n = 0, done = 0; while (!r.done) { n++; assert.ok(r.value.done >= done && r.value.done <= r.value.of); done = r.value.done; r = g.next(); } return { states: r.value, slices: n }; };
/** The force along the tube, N, from the stresses across it, half way along. */
function alongTube(m: SolidModel, s: SolidState): number {
  const { mesh, c, size } = m, q = c.strip, a = field(m, s, 'along'), at = new Map<number, number>(); mesh.el.forEach((v, i) => { if (i < 8 * m.cased) at.set(v, a[i]); }); let i = 0; for (let k = 0; k <= 2 * q.nu; k += 2) if (Math.abs(mesh.x[q.id(k, 0)]) < Math.abs(mesh.x[q.id(i, 0)])) i = k;
  let sum = 0; for (let j = 0; j < 2 * q.nv; j += 2) { const [u, v, w] = [0, 1, 2].map((k) => { const n = q.id(i, j + k); return at.get(n)! * mesh.r[n]; }); sum += ((mesh.r[q.id(i, j + 2)] - mesh.r[q.id(i, j)]) * (u + 4 * v + w)) / 6; } return sum * 2 * Math.PI * size ** 2;
}

test('cold and below yield the bench shows exactly the stress view of today', () => {
  for (const [name, d, p] of [['flange', SANDBOX, 8], ['thread', choose(SANDBOX, 'joint', 'thread'), 8], ['pins', choose(SANDBOX, 'joint', 'pins'), 8], ['four nozzles', { ...SANDBOX, nozzles: 4 }, 8], ['wound', WOUND, 12], ['400 mm', setField(SANDBOX, 'caseOd', 400, true, true), 8]] as const) {
    const m = solidModel(d)!, s = atPressure(m, p), old = m.c.at(p); assert.equal(m.left, m.c.left); assert.ok(!(peak(m, s, 'plastic')!.value > 0), name); near(s.p, p, 1e-9);
    for (const q of ['vm', 'hoop', 'along', 'use'] as const) { const a = field(m, s, q), b = m.c.values(old, q), most = top(b.map(Math.abs)); let miss = 0; for (let i = 0; i < b.length; i++) miss = Math.max(miss, Math.abs(a[i] - b[i])); assert.ok(miss < (q === 'use' ? 0.006 : 0.004) * most, `${name}, ${q}: ${miss} of ${most}`); } if (old.bolt) near(s.bolt, old.bolt, 1e-3, name);
  }
});
test('the bench past yield: where it starts, what grows, what stays, and the balance', () => {
  const m = solidModel(SANDBOX)!, first = firstYield(m)!, limit = firstLimit(m.c); assert.match(first.place, /knuckle/); assert.equal(first.side, 'inside'); assert.ok(first.p < limit.p && first.p > 0.8 * limit.p); assert.equal(peak(m, atPressure(m, 0.99 * first.p), 'plastic')!.value, 0); assert.ok(peak(m, atPressure(m, 1.02 * first.p), 'plastic')!.value > 0);
  let was = 0; for (const p of [11, 13, 15, 16.5]) { const s = atPressure(m, p), e = peak(m, s, 'plastic')!.value; assert.ok(e > was); was = e; near(alongTube(m, s), p * Math.PI * (m.c.wall.Ri * m.size) ** 2, 0.005, `force along the tube at ${p}`); } assert.deepEqual(atPressure(m, 13).S, atPressure(m, 13).S); // the order of the questions does not matter
  const up = atPressure(m, 15), off = afterPressure(m, 15); near(peak(m, off, 'plastic')!.value, peak(m, up, 'plastic')!.value, 1e-6, 'it stays'); assert.ok(peak(m, off, 'vm', body_)!.value > 100, 'residual stress'); assert.ok(Math.abs(alongTube(m, off)) < 0.01 * alongTube(m, up));
  const far = atPressure(m, 60); assert.ok(far.p < 25 && far.asked === 60 && far.large, 'it stops and says so'); assert.ok(!up.large);
});
test('a finer mesh changes the peaks little', () => {
  const a = solidModel(SANDBOX)!, b = makeModel(SANDBOX, 2, 4)!; for (const p of [9, 15]) near(peak(a, atPressure(a, p), 'vm', body_)!.value, peak(b, atPressure(b, p), 'vm', body_)!.value, 0.02, 'stress'); near(peak(a, atPressure(a, 15), 'plastic')!.value, peak(b, atPressure(b, 15), 'plastic')!.value, 0.05, 'plastic strain');
});
test('a firing below yield: thrust, forces, heat, and nothing left at the end', () => {
  const f = fire(SANDBOX, { tempC: 20 }), m = solidModel(SANDBOX)!, w = frameAt(f, 0.4 * f.burnTime), L = firingLoad(m, w); near(L.thrust * 0.947, w.F, 0.03, 'the pressure on the walls adds up to the thrust, less the losses of the nozzle');
  const { states, slices } = burn(m, f, 12); assert.ok(slices > 30); assert.deepEqual(states.map((s) => s.when), ['before', ...Array(12).fill('burn'), 'after', 'after', 'cold']); for (let i = 1; i < states.length; i++) assert.ok(states[i].t >= states[i - 1].t); near(top(states.map((s) => s.p)), f.peak - 0.1013, 1e-3, 'the peak is one of the moments');
  assert.ok(states.every((s) => peak(m, s, 'plastic', body_)!.value === 0)); near(peak(m, states[states.length - 1], 'vm', body_)!.value, peak(m, states[0], 'vm', body_)!.value, 1e-3, 'as before');
  const hot = states.reduce((a, s) => (s.p > a.p ? s : a)), all = m.c.wall.Ri * m.size, tube = alongTube(m, hot), wf = frameAt(f, hot.t), load = firingLoad(m, wf); assert.ok(tube < hot.p * Math.PI * all * all && tube > hot.p * Math.PI * all * all - 1.1 * load.thrust, 'the thrust comes off the end load');
  for (const [name, kind] of [['throat insert', 'brittle'], ['exit cone', 'fibre']]) { const r = m.regions.find((q) => q.name === name)!; assert.equal(r.kind, kind); assert.equal(peak(m, hot, 'plastic', name), null); assert.ok(peak(m, hot, 'principal', name)!.value > 0); assert.equal(peak(m, atPressure(m, 5), 'vm', name), null, 'the bench does not load it'); }
  assert.ok(peak(m, hot, 'temp', 'throat insert')!.value > 1000); const mid = between(states[2], states[3], 0.5); near(mid.p, (states[2].p + states[3].p) / 2, 1e-12);
});
test('the case has the temperature of the heat model', () => {
  const f = fire(SANDBOX, { tempC: 20 }), m = solidModel(SANDBOX)!, h = heatOf(SANDBOX, f, nozzleStations(SANDBOX), metalOf(SANDBOX).heat), { states } = burn(m, f, 6), off = states.find((s) => s.when === 'after')!, late = states.filter((s) => s.when === 'after')[1]; near(peak(m, late, 'temp', (r) => r.part === 'case')!.value, h.bond.peak, 0.05); assert.ok(peak(m, off, 'temp', (r) => r.part === 'case')!.value <= h.bond.peak + 1); near(peak(m, states[states.length - 1], 'temp')!.value, 20, 1e-9);
});
test('the closure of a large motor is not taken for its hot insert', () => { // the rows of the heat model end 60 mm deep
  const d = setField(SANDBOX, 'caseOd', 600, true, true), f = fire(d, { tempC: 20 }), m = solidModel(d)!, h = heatOf(d, f, nozzleStations(d), metalOf(d).heat), { states } = burn(m, f, 4); for (const s of states) if (s.when !== 'cold') assert.ok(peak(m, s, 'temp', 'aft closure')!.value < Math.max(60, 1.6 * h.behind!.at(s.t)), `${s.when} ${peak(m, s, 'temp', 'aft closure')!.value} ${h.behind!.at(s.t)}`);
});
test('a motor that bursts has its last state at the burst, and its plastic strain only grows', () => {
  const f = fire(AL, { tempC: 20 }), m = solidModel(AL)!; assert.ok(f.burst); const { states } = burn(m, f, 12), last = states[states.length - 1]; assert.equal(last.when, 'burn'); near(last.p, f.burst.p - 0.1013, 0.01); near(last.t, f.burst.t, 1e-6); let was = 0; for (const s of states) { const e = peak(m, s, 'plastic', (r) => r.part === 'case')!.value; assert.ok(e >= was - 1e-9); was = e; } assert.ok(was > 0.002);
  near(peak(m, burn(m, f, 24).states.at(-1)!, 'plastic')!.value, was, 0.02, 'more moments');
});
test('what cannot yield has no plastic strain, and a wound wall is judged by its fibres', () => {
  const m = solidModel(WOUND)!, s = atPressure(m, 0.5 * strengths(WOUND).case); assert.equal(m.regions.find((r) => r.name === 'case tube')!.kind, 'fibre'); assert.equal(peak(m, s, 'plastic', 'case tube'), null); assert.ok(peak(m, s, 'use', 'case tube')!.value > 0.3); assert.ok(field(m, s, 'plastic').some((v) => v === 0) && field(m, s, 'plastic').some(Number.isNaN));
});
test('the solids of the nozzle are those of the material library', () => {
  const lib = JSON.parse(readFileSync(new URL('../src/data/materials.json', import.meta.url), 'utf8')).materials as { name: string; E: number; cte: number; uts: number; tPyro?: number }[]; for (const [key, q] of Object.entries(NOZZLE_SOLID)) { const w = lib.find((v) => v.name === q.lib)!; assert.ok(w, key); near(q.E, 1000 * w.E, 1e-9, key); near(q.a, 1e-6 * w.cte, 1e-9, key); assert.equal(q.uts, w.uts); if (w.tPyro) assert.equal(q.char, w.tPyro); }
});
test('random designs give an answer, on the bench and in a firing', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const sorts: MotorDesign[] = [{ ...SANDBOX, contour: 0.8 }, { ...SANDBOX, submerged: 0.15 }, { ...SANDBOX, insert: 'tungsten' }, { ...SANDBOX, insertT: 0.5 }, { ...SANDBOX, coneMat: 'cc', insert: 'cc' }, ...Array.from({ length: 5 }, () => randomDesign(rnd))];
  for (const [i, d] of sorts.entries()) { const m = solidModel(d)!; assert.ok(m, `${i}`); const f = fire(d, { tempC: 20 }, burnBackFor(d, 60, 60)), { states } = burn(m, f, 4); assert.ok(states.length >= 5, `${i} ${states.length}`); for (const s of states) { assert.ok(s.U.every(Number.isFinite), `${i}`); const e = peak(m, s, 'vm', body_)!; assert.ok(e.value >= 0 && e.place, `${i}`); } }
});
