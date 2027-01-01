// The solver behind the stress and plastic strain of the whole motor: against closed solutions first, and then the motor itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isotropic, mesher, press } from '../src/lib/game/fem.ts';
import { plasticTable } from '../src/lib/feacards.ts';
import { autofrettage } from '../src/lib/residual.ts';
import { misesLame } from '../src/lib/pv.ts';
import { readFileSync } from 'node:fs';
import { NOZZLE_SOLID, afterPressure, alongFiring, atPressure, between, caseShares, field, firingLoad, firstYield, makeModel, peak, solidModel, type AsBuilt, type Region, followed, strengthGone, warmth, type Behind, type SolidModel, type SolidState } from '../src/lib/game/plastic.ts';
import { conductor, film } from '../src/lib/game/spread.ts';
import { CLOSURE_METAL, FRACTURE, MEASURED, STIFF, along, solidMetal, uniform } from '../src/lib/game/solidstuff.ts';
import { SANDBOX, choose, randomDesign, setField } from '../src/lib/game/contract.ts';
import { P_AMB, burnBackFor, exitLoss, fire, frameAt, metalOf, nozzleLoss, propOf, strengths, type Firing, type MotorDesign } from '../src/lib/game/motor.ts';
import { realShare, setMake, type Look, type RouteKey } from '../src/lib/game/make.ts';
import { BOLT_CLASS, CASE_METALS, CLOSURES, CONES, INSERTS } from '../src/lib/game/stock.ts';
import { closurePlateOf } from '../src/lib/game/nozzleset.ts';
import { separatedThrust } from '../src/lib/nozzle.ts';
import { firstLimit } from '../src/lib/game/shell.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import { heatOf, metalFrom } from '../src/lib/game/heat.ts';
import { nozzleStations } from '../src/lib/game/outline.ts';
import { surfaceOf } from '../src/lib/game/radiate.ts';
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
const burn = (m: SolidModel, f: Firing, count?: number, late?: number[]) => { const g = alongFiring(m, f, { count, late }); let r = g.next(), n = 0, done = 0; while (!r.done) { n++; assert.ok(r.value.done >= done && r.value.done <= r.value.of); done = r.value.done; r = g.next(); } return { states: r.value, slices: n }; };
/** The force along the tube, N, from the stresses across it, half way along. */
function alongTube(m: SolidModel, s: SolidState): number {
  const { mesh, c, size } = m, q = c.strip, a = field(m, s, 'along'), at = new Map<number, number>(); mesh.el.forEach((v, i) => { if (i < 8 * m.cased) at.set(v, a[i]); }); let i = 0; for (let k = 0; k <= 2 * q.nu; k += 2) if (Math.abs(mesh.x[q.id(k, 0)]) < Math.abs(mesh.x[q.id(i, 0)])) i = k;
  let sum = 0; for (let j = 0; j < 2 * q.nv; j += 2) { const [u, v, w] = [0, 1, 2].map((k) => { const n = q.id(i, j + k); return at.get(n)! * mesh.r[n]; }); sum += ((mesh.r[q.id(i, j + 2)] - mesh.r[q.id(i, j)]) * (u + 4 * v + w)) / 6; } return sum * 2 * Math.PI * size ** 2;
}

test('cold and below yield the bench shows exactly the stress view of today', () => {
  // `use` of the tube: that view divides by the joint efficiency, with its allowance for flaws. This one takes the metal as it is, so the known factor stands between the two
  for (const [name, d, p] of [['flange', SANDBOX, 8], ['thread', choose(SANDBOX, 'joint', 'thread'), 8], ['pins', choose(SANDBOX, 'joint', 'pins'), 8], ['four nozzles', { ...SANDBOX, nozzles: 4 }, 8], ['wound', WOUND, 12], ['400 mm', setField(SANDBOX, 'caseOd', 400, true, true), 8]] as const) {
    const m = solidModel(d)!, s = atPressure(m, p), old = m.c.at(p); assert.equal(m.left, m.c.left); assert.ok(!(peak(m, s, 'plastic')!.value > 0), name); near(s.p, p, 1e-9);
    for (const q of ['vm', 'hoop', 'along', 'use'] as const) { const a = field(m, s, q), b = m.c.values(old, q).map((v, i) => (q === 'use' && !m.c.wound && m.regions[m.region[i >> 3]].name === 'case tube' ? (v * d.jointEff) / caseShares(d).tube : v)), most = top(b.map(Math.abs)); let miss = 0; for (let i = 0; i < b.length; i++) miss = Math.max(miss, Math.abs(a[i] - b[i])); assert.ok(miss < (q === 'use' ? 0.006 : 0.004) * most, `${name}, ${q}: ${miss} of ${most}`); } if (old.bolt) near(s.bolt, old.bolt, 1e-3, name);
  }
});
test('the bench past yield: where it starts, what grows, what stays, and the balance', () => {
  const m = solidModel(SANDBOX)!, first = firstYield(m)!, limit = firstLimit(m.c); assert.match(first.place, /knuckle/); assert.equal(first.side, 'inside'); assert.ok(first.p < limit.p && first.p > 0.8 * limit.p); assert.equal(peak(m, atPressure(m, 0.99 * first.p), 'plastic')!.value, 0); assert.ok(peak(m, atPressure(m, 1.05 * first.p), 'plastic')!.value > 0); // the solver keeps the strain at points a little under the face, which get there some 4% later
  const y0 = hardening(1310, 1520, 205000, uniform(1310, 1520, 205000)).y0; near(peak(m, atPressure(m, first.p), 'vm', 'front dome')!.value, y0, 0.002, 'at that pressure the face of the wall is at its proportional limit'); const then = hardening(1310, 1520, 205000, uniform(1310, 1520, 205000) - 1520 / 205000).y0; near(first.p, (9.46 * y0) / then, 0.01, 'a second program, with 12,000 nodes'); // it had 9.46 MPa with a curve that began to yield at `then`. Up to there all is elastic, so the pressure goes with that stress
  let was = 0; for (const p of [11, 13, 15, 16.5]) { const s = atPressure(m, p), e = peak(m, s, 'plastic')!.value; assert.ok(e > was); was = e; near(alongTube(m, s), p * Math.PI * (m.c.wall.Ri * m.size) ** 2, 0.005, `force along the tube at ${p}`); } assert.deepEqual(atPressure(m, 13).S, atPressure(m, 13).S); // the order of the questions does not matter
  const up = atPressure(m, 15), off = afterPressure(m, 15); near(peak(m, off, 'plastic')!.value, peak(m, up, 'plastic')!.value, 1e-6, 'it stays'); assert.ok(peak(m, off, 'vm', body_)!.value > 100, 'residual stress'); assert.ok(Math.abs(alongTube(m, off)) < 0.01 * alongTube(m, up));
  const far = atPressure(m, 60); assert.ok(far.p < 25 && far.asked === 60 && far.large, 'it stops and says so'); assert.ok(!up.large);
});
test('a finer mesh changes the peaks little', () => {
  const a = solidModel(SANDBOX)!, b = makeModel(SANDBOX, 2, 4)!; for (const p of [9, 15]) near(peak(a, atPressure(a, p), 'vm', body_)!.value, peak(b, atPressure(b, p), 'vm', body_)!.value, 0.02, 'stress'); near(peak(a, atPressure(a, 15), 'plastic')!.value, peak(b, atPressure(b, 15), 'plastic')!.value, 0.05, 'plastic strain');
});
test('a firing below yield: thrust, forces, heat, and nothing left in the case at the end', () => {
  const f = fire(SANDBOX, { tempC: 20 }), m = solidModel(SANDBOX)!, w = frameAt(f, 0.4 * f.burnTime), L = firingLoad(m, w); const lost = nozzleLoss(SANDBOX), cf = (D: number, spread: number) => separatedThrust(propOf(SANDBOX).gamma, (SANDBOX.exitD / D) ** 2, w.p, P_AMB, spread).cf;
  near((L.thrust * (1 - lost.particles - lost.wall) * cf(w.throat, exitLoss(SANDBOX, (SANDBOX.exitD / w.throat) ** 2)) * w.throat ** 2) / cf(SANDBOX.throatD, 1) / SANDBOX.throatD ** 2, w.F, 0.01, 'the pressure on the walls adds up to the thrust, less what the game takes off for particles, friction, the spread of the jet, and the worn throat');
  const { states, slices } = burn(m, f, 12); assert.ok(slices > 30); const whens = states.map((s) => s.when), rests = whens.filter((w) => w === 'after').length; assert.ok(rests >= 2 && rests <= 4, 'the pressure gone, and at most three hot moments'); assert.deepEqual(whens, ['before', ...Array(12).fill('burn'), ...Array(rests).fill('after'), 'cold']); for (let i = 1; i < states.length; i++) assert.ok(states[i].t >= states[i - 1].t); near(top(states.map((s) => s.p)), f.peak - 0.1013, 1e-3, 'the peak is one of the moments');
  const keeps = (s: SolidState, part: Region['part']) => peak(m, s, 'plastic', (r) => r.part === part)!.value; assert.ok(states.every((s) => keeps(s, 'case') === 0)); assert.ok(states.slice(0, 14).every((s) => keeps(s, 'closure') === 0), 'nor the closure, as long as there is pressure');
  assert.equal(keeps(states.at(-1)!, 'closure'), 0, 'nor later, when the heat has come to it and spread'); near(peak(m, states[states.length - 1], 'vm', body_)!.value, peak(m, states[0], 'vm', body_)!.value, 1e-3, 'as before');
  const hot = states.reduce((a, s) => (s.p > a.p ? s : a)), all = m.c.wall.Ri * m.size, tube = alongTube(m, hot), wf = frameAt(f, hot.t), load = firingLoad(m, wf); assert.ok(tube < hot.p * Math.PI * all * all && tube > hot.p * Math.PI * all * all - 1.1 * load.thrust, 'the thrust comes off the end load');
  for (const [name, kind] of [['throat insert', 'brittle'], ['exit cone', 'fibre']]) { const r = m.regions.find((q) => q.name === name)!; assert.equal(r.kind, kind); assert.equal(peak(m, hot, 'plastic', name), null); assert.ok(peak(m, hot, 'principal', name)!.value > 0); assert.equal(peak(m, atPressure(m, 5), 'vm', name), null, 'the bench does not load it'); }
  assert.ok(peak(m, hot, 'temp', 'throat insert')!.value > 1000); const mid = between(states[2], states[3], 0.5); near(mid.p, (states[2].p + states[3].p) / 2, 1e-12);
});
test('the case has the temperature of the heat model', () => {
  const f = fire(SANDBOX, { tempC: 20 }), m = solidModel(SANDBOX)!, h = heatOf(SANDBOX, f, nozzleStations(SANDBOX), metalOf(SANDBOX).heat), { states } = burn(m, f, 6), off = states.find((s) => s.when === 'after')!, at = warmth(m, h)(h.bond.tube.when).hot, end = Math.min(...[...m.mesh.el].filter((_, i) => m.regions[m.region[i >> 3]].name === 'end ring').map((v) => m.mesh.x[v])); let most = 0; m.mesh.el.forEach((v, i) => { if (m.regions[m.region[i >> 3]].part === 'case' && m.mesh.x[v] < end - 100) most = Math.max(most, at[v]); }); near(most, h.bond.tube.peak, 0.05, 'away from the joint, where the heat of the closure comes in'); assert.ok(peak(m, off, 'temp', (r) => r.part === 'case')!.value <= h.bond.peak + 1); near(peak(m, states[states.length - 1], 'temp')!.value, 20, 1e-9);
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
  const lib = JSON.parse(readFileSync(new URL('../src/data/materials.json', import.meta.url), 'utf8')).materials as { name: string; E: number; cte: number; uts: number; yield: number; tPyro?: number; formerly?: string }[]; // bulk graphite is found by its former name (`formerly`), as in the library itself
  // corrected in the library in January 2027, and waiting in the game for its next version: [the game's own number, the library's]. Only the picture of the stress in the nozzle has them
  const waits: Record<string, { E?: [number, number]; cte?: [number, number]; uts?: [number, number] }> = { 'Silica phenolic (ablative)': { cte: [12, 7], uts: [40, 52] }, 'Glass phenolic (ablative)': { E: [18, 31.7], cte: [12, 8.3] } };
  for (const [key, q] of Object.entries(NOZZLE_SOLID)) { const w = lib.find((v) => v.name === q.lib || v.formerly === q.lib)!; assert.ok(w, key); const own = (k: 'E' | 'cte' | 'uts') => { const p = waits[q.lib]?.[k]; if (!p) return w[k]; assert.equal(w[k], p[1], `${key} ${k}`); return p[0]; }; near(q.E, 1000 * own('E'), 1e-9, key); near(q.a, 1e-6 * own('cte'), 1e-9, key); assert.equal(q.uts, own('uts'), key); if (w.tPyro) assert.equal(q.char, w.tPyro); if (q.kind === 'metal') assert.equal(q.fy, w.yield); }
});
test('every material that the game offers has numbers of its own, and none falls back on another', () => {
  const lib = JSON.parse(readFileSync(new URL('../src/data/materials.json', import.meta.url), 'utf8')).materials as { name: string; E: number; cte: number; uts: number; yield: number }[], el = JSON.parse(readFileSync(new URL('../src/data/matdetail.json', import.meta.url), 'utf8')).detail as Record<string, { el?: number }>;
  const check = (key: string, name: string, closure: boolean) => { const q = solidMetal(key, closure), w = lib.find((v) => v.name === name)!; assert.ok(w, name); assert.deepEqual([q.E, q.fy, q.uts], [1000 * w.E, w.yield, w.uts], name); near(q.a, 1e-6 * w.cte, 1e-9, name); assert.ok(q.eu > 0.01 && q.eu < 0.12, `${name} ${q.eu}`); for (const T of [20, 200, 400]) assert.ok(q.soft(T) > 0 && q.keep(T) > 0 && q.soft(T) <= 1); };
  for (const [key, s] of Object.entries(CASE_METALS)) if (s.look === 'metal') { check(key, s.lib!, false); const e = el[s.lib!]?.el; if (e !== undefined) near(FRACTURE[key], e / 100, 1e-9, key); }
  for (const [key, s] of Object.entries(CLOSURES)) { check(key, s.lib!, true); if (key !== 'al6082') assert.equal(CASE_METALS[CLOSURE_METAL[key]].lib, s.lib); }
  for (const [list, all] of [['INSERTS', INSERTS], ['CONES', CONES]] as const) for (const [key, s] of Object.entries(all)) assert.equal(NOZZLE_SOLID[key]?.lib, s.lib, `${list} ${key}`);
  for (const d of [{ ...SANDBOX, caseMat: 'unknown' }, { ...SANDBOX, closureMat: 'unknown' }, { ...SANDBOX, insert: 'unknown' }, { ...SANDBOX, coneMat: 'unknown' }]) { let m: SolidModel | null = null; try { m = solidModel(d as MotorDesign); } catch { /* it stops earlier */ } assert.equal(m, null, 'no numbers, no picture'); }
  const pull = Object.keys(BOLT_CLASS).map((cls) => atPressure(solidModel({ ...SANDBOX, bolts: { n: 24, size: 8, cls } })!, 0).bolt / BOLT_CLASS[cls]); near(pull[1], pull[0], 1e-3, 'each class of bolt has its own preload'); near(pull[2], pull[0], 1e-3);
});
test('the uniform elongation is the one at which the curve of the metal reaches its largest load', () => {
  for (const [fy, uts, E] of [[1310, 1520, 205000], [1690, 1725, 186000], [517, 655, 205000], [500, 570, 71700]]) { const eu = uniform(fy, uts, E), m = Math.log(1 + eu - uts / E) /* the plastic part */, load = (e: number) => fy * (e / 0.002) ** m * Math.exp(-e); assert.ok(load(m) > load(0.97 * m) && load(m) > load(1.03 * m)); near(load(m), uts, 1e-6, 'and that load is the tensile strength'); }
  assert.equal(solidMetal('aluminium').eu, MEASURED.aluminium); assert.ok(solidMetal('maraging').eu < 0.035 && NOZZLE_SOLID.tungsten.eu === 0.015 && solidMetal('s4130').eu > 0.08); const e = uniform(1690, 1725, 186000), end = hardening(1690, 1725, 186000, e).end; near(end, Math.log(1 + e) - (1725 * (1 + e)) / 186000, 1e-6, 'the curve ends at the plastic strain of the rule, as true strain'); assert.ok(end > 0.016, 'and not at half of it'); for (const c of Object.values(STIFF)) for (let i = 1; i < c.length; i++) assert.ok(c[i][0] > c[i - 1][0] && c[i][1] < c[i - 1][1]); near(along(STIFF.steel, 482), 173 / 207.5, 0.01, 'between the points, against the table of the source');
});
const made = (mat: string, route: RouteKey, look: Look) => setMake(choose(SANDBOX, 'caseMat', mat), { route, look });
// The game draws the plate of the closure, and the ring round pins of a wound case, as strong as its burst rule has the case, with the allowance for flaws (closurePlateOf). So an inspected motor is drawn with a thicker plate.
// The metal is the same all the same: with nothing of that in the mesh the two are equal to the last digit, and with it they are equal away from the joint
test('two cases that differ only in their inspection have the same stress and the same strain', () => {
  for (const [mat, route, a, b] of [['d6ac', 'weld', 'none', 'rt'], ['al6061', 'weld', 'none', 'ut'], ['titanium', 'waam', 'none', 'ct'], ['carbon', 'wound', 'none', 'ut']] as const) {
    const x = made(mat, route, a), y = { ...made(mat, route, b), wall: x.wall }; assert.notEqual(x.jointEff, y.jointEff); const [m, n] = [solidModel(x)!, solidModel(y)!], p = 0.9 * Math.min(m.rule.p, n.rule.p); assert.ok(n.rule.p > 1.05 * m.rule.p, 'the burst rule does see the look'); assert.match(m.rule.why!, /nobody has looked for/);
    const front = (z: SolidModel, q: 'vm' | 'use' | 'plastic') => field(z, atPressure(z, p), q).filter((_, i) => z.mesh.x[z.mesh.el[i]] < 0), same = closurePlateOf(x) === closurePlateOf(y); assert.equal(same, mat === 'al6061', 'where the plate is at its least, the drawing is the same too');
    for (const q of ['vm', 'plastic', 'use'] as const) { const [u, v] = [front(m, q), front(n, q)], scale = q === 'vm' ? 1000 : q === 'use' ? 1 : 0.01; assert.ok(u.length > 500 && u.length === v.length); u.forEach((w, i) => assert.ok((Number.isNaN(w) && Number.isNaN(v[i])) /* fibres have no plastic strain */ || Math.abs(w - v[i]) < 1e-6 * scale, `${mat} ${route} ${q}: ${w} and ${v[i]}`)); }
    if (mat === 'carbon') continue; /* its ring round the pins is drawn by the burst rule too */ const [s, u] = same ? [m, n] : [solidModel({ ...x, joint: 'pins' })!, solidModel({ ...y, joint: 'pins' })!]; for (const q of ['vm', 'plastic', 'use'] as const) assert.deepEqual(field(s, atPressure(s, p), q), field(u, atPressure(u, p), q), `${mat} ${route} ${q}`);
  }
});
test('the metal decides, and the way it was made where that changes the metal', () => {
  const pinned = (route: RouteKey) => solidModel({ ...made('d6ac', route, 'rt'), joint: 'pins' })!, weld = pinned('weld'), flow = pinned('flow'), p = 14; /* pins: the plate, which the game draws by the burst rule, is not in the mesh */ assert.deepEqual(field(weld, atPressure(weld, p), 'plastic'), field(flow, atPressure(flow, p), 'plastic'), 'a weld of D6AC has the strength of the metal beside it once it is heat treated'); assert.equal(flow.rule.why, null);
  const soft = solidModel(made('al6061', 'weld', 'rt'))!, bar = solidModel(made('al6061', 'bar', 'rt'))!, spun = solidModel(made('al6061', 'flow', 'rt'))!, tubeUse = (m: SolidModel) => peak(m, atPressure(m, 1), 'use', 'case tube')!.value; near(tubeUse(soft) / tubeUse(spun), 1 / realShare('al6061', 'weld'), 1e-3); near(tubeUse(bar) / tubeUse(spun), 1 / 0.88, 1e-3);
  // the same shape and pressure in four materials: the stress is nearly that of the load alone, the share of the strength and what stays are those of the metal
  const model = (mat: string) => solidModel({ ...choose(SANDBOX, 'caseMat', mat), wall: 3, jointEff: 1, make: undefined })!, [yTi, yAl, yMar] = ['titanium', 'aluminium', 'maraging'].map((k) => firstYield(model(k))!.p), p4 = 1.1 * yTi; assert.ok(yAl < yTi && p4 < yMar, `${yAl} ${yTi} ${yMar}`); // a pressure at which titanium has begun to yield and the maraging steel has not
  const at = (mat: string) => { const m = model(mat), s = atPressure(m, p4); return { vm: peak(m, s, 'hoop', 'case tube')!.value, use: peak(m, s, 'use', 'case tube')!.value, ep: peak(m, s, 'plastic', (r) => r.part === 'case')?.value ?? 0 }; }, [ti, al, mar, cf] = ['titanium', 'aluminium', 'maraging', 'carbon'].map(at);
  assert.ok(mar.use < ti.use && ti.use < al.use, `${mar.use} ${ti.use} ${al.use}`); assert.ok(mar.ep === 0 && ti.ep > 0 && al.ep > 2 * ti.ep, `${mar.ep} ${ti.ep} ${al.ep}`); near(ti.vm, mar.vm, 0.1); assert.ok(cf.use > 0 && cf.use < 1);
});
test('a real motor has its own wall and strength, and a knock takes strength from the fibres of a wound case', () => {
  const as = (d: MotorDesign, b: AsBuilt) => solidModel(d, b)!, d = made('d6ac', 'weld', 'none'), drawn = solidModel(d)!, same = { wall: 1, strength: realShare('d6ac', 'weld') / d.jointEff }, p = 13, tube = (m: SolidModel, q: 'vm' | 'use' | 'plastic') => peak(m, atPressure(m, p), q, 'case tube')!.value;
  near(tube(as(d, same), 'use'), tube(drawn, 'use'), 1e-9, 'a motor just as drawn'); const weak = as(d, { ...same, strength: 0.94 * same.strength }), thin = as(d, { ...same, wall: 0.95 }); near(tube(weak, 'use'), tube(drawn, 'use') / 0.94, 0.02); near(tube(thin, 'vm'), tube(drawn, 'vm') / 0.95, 0.02); assert.ok(peak(weak, atPressure(weak, p), 'plastic')!.value > peak(drawn, atPressure(drawn, p), 'plastic')!.value); near(weak.rule.p, strengths(d, { ...same, strength: 0.94 * same.strength }).case, 1e-9);
  const w = made('carbon', 'wound', 'ut'), sound = solidModel(w)!, hit = as(w, { wall: 1, strength: 0.7 }); for (const r of ['case tube', 'front dome']) near(peak(hit, atPressure(hit, 8), 'use', r)!.value, peak(sound, atPressure(sound, 8), 'use', r)!.value / 0.7, 1e-6, r); near(peak(hit, atPressure(hit, 8), 'vm', 'front boss')!.value, peak(sound, atPressure(sound, 8), 'vm', 'front boss')!.value, 1e-9, 'the metal boss is another part');
});
test('a flat dome is fine enough where its knuckle is tight', () => { // the elements follow the bend, so the stress of the bench moved by 2% there: before, it read 1.8% low. At a dome of 0.5 it moved by 0.5%
  const d = { ...SANDBOX, dome: 0.35 }, a = solidModel(d)!, b = makeModel(d, 2, 4)!; near(peak(a, atPressure(a, 5), 'vm', body_)!.value, peak(b, atPressure(b, 5), 'vm', body_)!.value, 0.01); near(peak(a, atPressure(a, 11), 'plastic')!.value, peak(b, atPressure(b, 11), 'plastic')!.value, 0.03);
});
test('thick metal has one temperature, and a smaller rise than the thin wall beside it', () => {
  const f = fire(WOUND, { tempC: 20 }), m = solidModel(WOUND)!, { states } = burn(m, f, 4), low = (a: Float64Array) => -top(a.map((v) => -v)); let hot = 0; for (const late of states.filter((s) => s.when === 'after')) {
    const T = field(m, late, 'temp'), of = (name: string) => T.filter((_, i) => m.regions[m.region[i >> 3]].name === name), boss = of('front boss'); hot = Math.max(hot, top(of('front dome'))); assert.ok(top(boss) < 60 && top(boss) - low(boss) < 15, `${low(boss)} to ${top(boss)}`); assert.ok(peak(m, late, 'use', 'front boss')!.value < 1);
  } assert.ok(hot > 100);
});
test('the gas gets behind the insert, and a hot metal insert yields instead of cracking', () => {
  const run_ = (d: MotorDesign) => { const f = fire(d, { tempC: 20 }), m = solidModel(d)!, { states } = burn(m, f, 8); return { m, states, most: (q: 'use' | 'plastic') => Math.max(...states.map((s) => peak(m, s, q, 'throat insert')?.value ?? 0)) }; }, stone = run_(SANDBOX); assert.ok(stone.most('use') < 1.15, `${stone.most('use')}`); assert.equal(stone.most('plastic'), 0);
  for (const insert of ['tungsten', 'moly', 'wcu']) { const w = run_({ ...SANDBOX, insert }); assert.equal(w.m.regions.find((r) => r.name === 'throat insert')!.kind, 'metal'); assert.ok(w.most('plastic') > 1e-3 && w.most('plastic') < 0.1, `${insert} ${w.most('plastic')}`); assert.ok(w.most('use') < 1.6, `${insert} ${w.most('use')}`); assert.ok(w.states.every((s) => !s.large) && w.states.at(-1)!.when === 'cold', 'it is not the case that gives'); }
});
test('every insert and cone that the game offers goes through a firing with a sound share of its strength', () => { // 3 is no limit of a material: it is far above what these parts reach (at most 2.5, at corners where two parts of graphite meet, and those values grow with a finer mesh), and it catches a number that belongs to the model and not to the part, as the 18 that a stack of washers once had as one block
  for (const over of [...Object.keys(INSERTS).map((insert) => ({ insert })), ...Object.keys(CONES).map((coneMat) => ({ coneMat }))]) {
    const d = { ...SANDBOX, ...over } as MotorDesign, m = solidModel(d)!; assert.ok(m, JSON.stringify(over)); const { states } = burn(m, fire(d, { tempC: 20 }), 6); for (const r of m.regions.filter((q) => q.part === 'nozzle')) { const v: number[] = states.map((s: SolidState) => peak(m, s, 'use', r.name)?.value ?? NaN).filter((x) => x === x), loose = r.name === 'throat insert' && NOZZLE_SOLID[d.insert ?? 'graphite'].stack; assert.equal(v.length > 0, !loose, `${JSON.stringify(over)} ${r.name}`); const bulk = 'coneMat' in over && over.coneMat === 'block' && r.name === 'sleeve behind the insert'; if (v.length && !bulk) assert.ok(Math.max(...v) < 3, `${JSON.stringify(over)} ${r.name} ${Math.max(...v)}`);
      // and away from the ends of a part, where its corners are, no part comes near that. The sleeve of bulk graphite is judged only there: at its front corner three parts meet, and the value goes from 3 to 4.4 and 4.8 with a mesh twice and three times as fine. From 6 mm on it reads 1.94 (1.8 on the finer mesh), so it is over its strength there too, and this bound of 2 passes it by only 3%
      const xs = [...m.mesh.el].filter((_, i) => m.regions[m.region[i >> 3]] === r).map((n) => m.mesh.x[n]), lo = Math.min(...xs) + 6, hi = Math.max(...xs) - 6; if (v.length) for (const s of states) { const u = field(m, s, 'use'); let most = 0; m.mesh.el.forEach((n, i) => { if (m.regions[m.region[i >> 3]] === r && m.mesh.x[n] > lo && m.mesh.x[n] < hi && u[i] > most) most = u[i]; }); assert.ok(most < 2, `${JSON.stringify(over)} ${r.name}, away from its ends: ${most}`); } }
    if (over && 'insert' in over && NOZZLE_SOLID[over.insert!].stack) assert.ok(m.assumed.some((q) => /loose washers/.test(q)), 'and the text says why'); if (d.coneMat === 'block') assert.ok(m.assumed.some((q) => /may well crack on its outside/.test(q)) && m.assumed.some((q) => /A sleeve of bulk graphite is over its strength near its front end/.test(q)));
  }
});
test('a hot metal insert carries no more than its flow stress, a graphite cone is not glued in, and what is borrowed is said', () => {
  const most = (d: MotorDesign, name: string) => { const m = solidModel(d)!, { states } = burn(m, fire(d, { tempC: 20 }), 8); return Math.max(...states.map((s) => peak(m, s, 'use', name)?.value ?? 0)); }; for (const insert of ['tungsten', 'wcu', 'moly']) assert.ok(most({ ...SANDBOX, insert }, 'throat insert') < 1.15, insert);
  const says = (d: MotorDesign, q: RegExp) => solidModel(d)!.assumed.some((s) => q.test(s)), glued = solidModel(SANDBOX)!, loose = solidModel({ ...SANDBOX, coneMat: 'block' })!; assert.ok(glued.assumed.some((s) => /glued to/.test(s)) && loose.assumed.some((s) => /without glue/.test(s)) && !loose.assumed.some((s) => /glued to/.test(s)));
  assert.ok(says({ ...SANDBOX, closureMat: 'mg' }, /curve of aluminium 7075/) && says(SANDBOX, /2¼Cr-1Mo/) && says(choose(SANDBOX, 'caseMat', 'maraging'), /2¼Cr-1Mo/) && !says(choose(SANDBOX, 'caseMat', 'titanium'), /has the curve of/)); for (const coneMat of ['gphen', 'cotton']) assert.ok(says({ ...SANDBOX, coneMat }, /silica cloth/)); assert.ok(!says(SANDBOX, /silica cloth/) && says({ ...SANDBOX, insert: 'fine' }, /bent bars/) && !says(SANDBOX, /bent bars/));
});
test('away from its corners a cone of bulk graphite is at its limit, whatever the mesh', () => { // from 10 mm behind the insert to 5 mm before the end of the closure only its own gradient acts: hot inside, cool outside
  const d = { ...SANDBOX, coneMat: 'block' }, f = fire(d, { tempC: 20 }), [a, b] = [1, 2].map((fine) => { const m = makeModel(d, fine, 4)!, mid = Array.from(m.mesh.el, (v, i) => m.regions[m.region[i >> 3]].name === 'exit cone' && m.mesh.x[v] > 590 && m.mesh.x[v] < 612); return Math.max(...burn(m, f, 8).states.filter((q) => q.when === 'burn').map((s) => top(field(m, s, 'use').filter((_, i) => mid[i])))); }); assert.ok(a > 0.8 && a < 1.2, `${a}`); near(a, b, 0.05);
});
test('the cone has the temperature of the wall that stands behind it: metal up to the end of the closure, air beyond', () => {
  const d = { ...SANDBOX, coneMat: 'block' }, m = solidModel(d)!, { states } = burn(m, fire(d, { tempC: 20 }), 6), s = states.filter((q) => q.when === 'burn').at(-2)!, T = field(m, s, 'temp'), of = (name: string) => { const o = new Map<string, number>(); m.mesh.el.forEach((v, i) => { if (m.regions[m.region[i >> 3]].name === name) o.set(`${m.mesh.x[v].toFixed(3)} ${m.mesh.r[v].toFixed(3)}`, T[i]); }); return o; }, metal = of('aft closure'), cone = of('exit cone'); let n = 0;
  for (const [k, v] of cone) if (metal.has(k)) { n++; assert.ok(Math.abs(v - metal.get(k)!) < 150, `${k}: ${v} against ${metal.get(k)}`); } assert.ok(n > 5);
});
test('the moments after the burn are those at which the closure and the case have their highest share, and the closure never holds more than it can', () => {
  for (const [key, insert] of [['shop', 'graphite'], ['work', 'graphite'], ['work', 'tungsten']] as const) {
    const d = { ...buildTemplate(TEMPLATES.find((t) => t.key === key)!), insert } as MotorDesign, f = fire(d, { tempC: 20, holds: true }), m = solidModel(d)!, heat = heatOf(d, f, nozzleStations(d), metalOf(d).heat), run_ = (late?: number[]) => { const g = alongFiring(m, f, { count: 8, heat, ...(late ? { late } : {}) }); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
    const few = run_(), many = run_([5, 10, 20, 30, 45, 60, 80, 100, 130, 160, 200, 245, 290, 340, 400, 470, 550, 600, ...(key === 'shop' ? [] : [750, 1000, 1500])].map((t) => f.burnTime + t)); for (const part of ['closure', 'case'] as const) { const [a, b] = [few, many].map((s) => Math.max(...s.map((q) => peak(m, q, 'use', (r) => r.part === part)!.value))); near(a, b, 0.03, `${key}, ${insert}, ${part}`); if (part === 'closure') assert.ok(b < 1.05, `${key}: ${b}`); } // once 156%: a stress that was carried from cool points to a hot face
  }
  assert.ok(solidModel(SANDBOX)!.assumed.some((q) => /^Heat spreads in the closure/.test(q))); assert.ok(solidModel({ ...SANDBOX, coneMat: 'block' })!.assumed.some((q) => /^Nothing insulates the aluminium closure/.test(q)));
});
test('the heat that spreads: a plate by hand, in time and steady, with and without a joint in its middle', () => { // the wall of a very large tube, 20 mm thick: 20 kW/m² goes in at one face and out to the air at the other
  const R = 100, L = 0.02, k = 15, rc = 2e5, q = 20000, dull = 0.2; for (const joint of [1e7, 300]) {
    const x: number[] = [], r: number[] = [], el: number[][] = [], half = (r0: number) => { const id = new Map<string, number>(), at = (i: number, j: number) => { const key = `${i} ${j}`; if (!id.has(key)) { id.set(key, x.length); x.push(i * 0.005); r.push(r0 + (j * L) / 8); } return id.get(key)!; }; for (const j of [0, 2]) el.push([at(0, j), at(2, j), at(2, j + 2), at(0, j + 2), at(1, j), at(2, j + 1), at(1, j + 2), at(0, j + 1)]); return [0, 1, 2].map((i) => [at(i, 0), at(i, 4)]); };
    const A = half(R), B = half(R + L / 2), area = [1, 4, 1].map((v) => (v / 6) * 0.01 * R), n = x.length, air = new Float64Array(n); B.forEach(([, o], i) => { air[o] = area[i]; }); const metal = { x, r, parts: [{ el, k, rc }], joints: A.map(([, a], i) => ({ a, b: B[i][0], g: joint * area[i] })), sends: () => dull }, o = { given: (t: number) => { const v = new Float64Array(n); A.forEach(([i], j) => { v[i] = q * t * area[j]; }); return v; }, ref: () => 20 }, start = new Float64Array(n).fill(20), run = conductor({ ...metal, air }), times = Array.from({ length: 401 }, (_, i) => i * 50), s = run(times, start, o), u = s.T.at(-1)!;
    let out = 20; for (let i = 0; i < 200; i++) out = (out + 20 + q / film(out, dull)) / 2; near(u[B[1][1]], out, 1e-3, 'outside'); near(u[A[1][0]], out + (q * L) / k + q / joint, 1e-3, 'inside'); if (joint < 1e6) near(u[A[1][1]] - u[B[1][0]], q / joint, 1e-3, 'over the joint'); near(s.held + s.lost, s.given, 1e-6, 'energy');
    const go = conductor({ ...metal, air }), a = go(times.slice(0, 7), start, o), b = go(times.slice(6, 30), a.T.at(-1)!, o); near(b.T.at(-1)![A[1][0]], s.T[29][A[1][0]], 1e-9, 'gone on from a state'); near(a.held + b.held + a.lost + b.lost, a.given + b.given, 1e-6, 'energy of both');
    if (joint > 1e6) { const dt = 0.2, T = conductor({ ...metal, air: new Float64Array(n) })(Array.from({ length: 101 }, (_, i) => i * dt), start, o).T.at(-1)!, t = 100 * dt, fo = (k / rc) * t / L ** 2; near(T[A[1][0]] - 20, ((q * L) / k) * (fo + 1 / 3), 0.01, 'a plate that loses nothing, its hot face'); near(T[B[1][1]] - 20, ((q * L) / k) * (fo - 1 / 6), 0.01, 'and its cool one'); }
  }
});
const topOf = (M: SolidModel, T: ArrayLike<number>, name: string) => { let v = -Infinity; M.mesh.el.forEach((n, i) => { if (M.regions[M.region[i >> 3]].name === name) v = Math.max(v, T[n]); }); return v; };
test('the heat in the closure: what comes in is held or lost, it is followed past its peak, and finer steps and elements change little', () => {
  for (const key of ['work', 'shop', 'light']) {
    const d = buildTemplate(TEMPLATES.find((t) => t.key === key)!), f = fire(d, { tempC: 20, holds: true }), h = heatOf(d, f, nozzleStations(d), metalOf(d).heat), m = solidModel(d)!, T = warmth(m, h), q = T.spread!(), end = h.end + followed(d); near(q.held + q.lost, q.given, 1e-6, `${key}: energy`); assert.ok(q.times.at(-1)! >= end - 1); assert.equal(followed(d), Math.max(600, 2500 * (d.caseOd / 200) ** 2));
    const ring = (t: number) => topOf(m, T(t).mean, 'end ring'), all = Array.from({ length: 60 }, (_, i) => h.end + followed(d) * ((i + 1) / 60) ** 2), most = Math.max(...all.map(ring)); assert.ok(ring(end) < 0.95 * most, `${key}: the end of the case is past its hottest when the field ends`); if (key !== 'shop') assert.ok(most > 1.1 * ring(h.end + 290), `${key}: and gets hotter after the first five minutes`);
    const fineMesh = makeModel(d, 2, 4)!, F = warmth(fineMesh, h), G = warmth(m, h, { fine: 2 }); for (const t of [30, 90, 295, 0.95 * followed(d)].map((v) => h.end + v)) for (const name of ['aft closure', 'end ring']) { const v = topOf(m, T(t).mean, name); for (const [what, b] of [['steps', topOf(m, G(t).mean, name)], ['elements', topOf(fineMesh, F(t).mean, name)]] as const) assert.ok(Math.abs(v - b) < Math.max(2.5, 0.03 * v), `${key}, ${name}, ${what} halved, ${t}: ${v} vs ${b}`); }
  }
});
test('the closure loses heat by its own surface: bare metal keeps it longer than a dull one would', () => {
  const d = buildTemplate(TEMPLATES.find((t) => t.key === 'shop')!), f = fire(d, { tempC: 20, holds: true }), m = solidModel(d)!, h = heatOf(d, f, nozzleStations(d), metalOf(d).heat), q = warmth(m, h).spread!(), painted = { ...d, paint: 'white' } as MotorDesign; assert.ok(surfaceOf(d, 'closure').fresh.camera < 0.3); assert.ok(surfaceOf(painted, 'case').fresh.camera > 0.8); const P = solidModel(painted)!, p = warmth(P, heatOf(painted, f, nozzleStations(painted), metalOf(painted).heat)).spread!(); assert.ok(p.lost / p.given > q.lost / q.given + 0.01, `${p.lost / p.given} vs ${q.lost / q.given}`);
});
test('behind a cone that insulates nothing the wall is solved together with the closure, and the thin end overheats', () => {
  for (const coneMat of ['block', 'cc']) { const d = { ...SANDBOX, coneMat } as MotorDesign, f = fire(d, { tempC: 20 }), m = solidModel(d)!, h = heatOf(d, f, nozzleStations(d), metalOf(d).heat), T = warmth(m, h), q = T.spread!(); near(q.held + q.lost, q.given, 1e-6, `${coneMat}: energy`); const at = [1, 4, 8, 15, 30, 60, 120, 240, 360].map((t) => T(h.end + t).mean), hot = Math.max(...at.map((v) => topOf(m, v, 'aft closure'))); assert.ok(hot > strengthGone(d) && hot < h.flame, `${coneMat}: ${hot}`); const ring = Math.max(...at.map((v) => topOf(m, v, 'end ring'))); near(ring, coneMat === 'cc' ? 278 : 318, 0.06, `${coneMat}: the end of the case, against another program (two dimensions, from the gas film to the air)`); for (const v of at) assert.ok(topOf(m, v, 'exit cone') < h.flame && v.every(Number.isFinite)); }
});
test('a closure of titanium or steel is solved together with the wall of the nozzle, and no place of it yields', () => { // with the heat that the wall model lets through it read 441 and 571 °C in titanium. The values here are those of a second solver, written apart from this one
  const pencil = buildTemplate(TEMPLATES.find((t) => t.key === 'pencil')!); for (const [base, closureMat, want] of [[SANDBOX, 'ti', 350], [pencil, 'ti', 439], [SANDBOX, 'steel', 192]] as [MotorDesign, string, number][]) for (const tempC of [20, 60]) {
    const d = { ...base, closureMat } as MotorDesign, f = fire(d, { tempC, holds: true }), m = solidModel(d)!, h = heatOf(d, f, nozzleStations(d), metalOf(d).heat), T = warmth(m, h), q = T.spread!(), name = `${closureMat}, ${d.caseOd} mm, ${tempC} °C`; near(q.held + q.lost, q.given, 1e-6, `${name}: energy`);
    if (tempC === 20) near(Math.max(...q.times.filter((t) => t > h.end).map((t) => topOf(m, T(t).mean, 'aft closure'))), want, 0.06, name); const own = warmth(m, h, { joint: 0 })(h.end + 5).mean, now = T(h.end + 5).mean; near(topOf(m, now, 'throat insert'), topOf(m, own, 'throat insert'), 1e-9, `${name}: the insert stays that of the heat model`);
    const { states } = burn(m, f, 6), dense = burn(m, f, 6, [15, 30, 60, 100].map((t) => f.burnTime + t * (d.caseOd / 200) ** 2)).states, most = (s: SolidState[]) => Math.max(...s.filter((v) => v.when === 'after').map((v) => peak(m, v, 'use', 'aft closure')!.value)); assert.ok(most(states) > 0.93 * most(dense), `${name}: the moments miss the highest share: ${most(states)} of ${most(dense)}`); assert.ok(states.every((s) => peak(m, s, 'plastic', 'aft closure')!.value < 1e-6), `${name}: it yields`);
  }
});
test('a motor whose burn ends at once still has temperatures', () => { // a burst at the first moment: steps of no length once gave no number at all
  const f = fire({ ...SANDBOX, throatD: 24 }, { tempC: 20 }), d = { ...SANDBOX, throatD: 24 }; assert.ok(f.burst); const m = solidModel(d)!, h = heatOf(d, f, nozzleStations(d), metalOf(d).heat); for (const t of [0, h.end, h.end + 1]) assert.ok(warmth(m, h)(t).mean.every(Number.isFinite), `${h.end}, ${t}`);
  const at0: typeof h = { ...h, end: 0 }; for (const t of [0, 1]) assert.ok(warmth(m, at0)(t).mean.every(Number.isFinite), `no burn, ${t}`);
});
test('after the burn the bolts grow with the flange that they hold, and pull as at first when all is cold again', () => { // left at 20 °C they once pulled 37 to 53 kN, where an M8 of class 10.9 breaks at 38
  const bolts = (d: MotorDesign, tempC: number) => { const m = solidModel(d)!, { states } = burn(m, fire(d, { tempC }), 4); return { first: states[0].bolt / 1e3, late: states.filter((s) => s.when === 'after').slice(1).map((s) => s.bolt / 1e3), cold: states.at(-1)!.bolt / 1e3, used: Math.max(...states.filter((s) => s.when === 'after').map((s) => peak(m, s, 'use', 'aft closure')!.value)) }; };
  const a = bolts(SANDBOX, 20), holds = (36.6 * BOLT_CLASS['10.9']) / 1e3; near(a.first, 0.6 * holds, 0.01, 'as tightened'); near(a.cold, a.first, 0.005, 'cold again'); near(Math.max(...a.late), 28, 0.03, 'hot'); near(a.used, 0.3, 0.05, 'the closure');
  const steel = bolts({ ...SANDBOX, closureMat: 'steel' }, 20); assert.ok(Math.max(...steel.late) < 1.1 * steel.first, 'a flange that grows like the bolts pulls them little'); for (const coneMat of ['block', 'cc']) assert.ok(Math.max(...bolts({ ...SANDBOX, coneMat }, 20).late) < holds, coneMat);
  const warm = bolts(SANDBOX, 60), chilly = bolts(SANDBOX, -40); assert.ok(chilly.first < a.first && a.first < warm.first && warm.first < 1.1 * a.first); assert.ok(solidModel(SANDBOX)!.assumed.some((q) => /just as warm as the flange/.test(q)));
});
test('the metal behind the throat is told from the field, and lies inside it', () => {
  for (const [d, low, high] of [[SANDBOX, 155, 170], [{ ...SANDBOX, coneMat: 'block' }, 640, 700]] as [MotorDesign, number, number][]) { let q: Behind | null = null; const m = solidModel(d)!, f = fire(d, { tempC: 20 }), g = alongFiring(m, f, { count: 4, behind: (b) => (q = b) }); let r = g.next(); while (!r.done) r = g.next(); const { t, T } = q!; assert.equal(t.length, T.length); const k = metalFrom({ t, T }, f.burnTime); assert.ok(k.peak > low && k.peak < high, String(k.peak)); near(k.at(k.when), k.peak, 0.02); assert.ok(k.end <= k.peak && !k.rising); }
});
test('the metal round the end of a wound case has one temperature, and is not taken for the hot winding in it', () => { // its nodes on the winding once had the temperature of the winding, 277 °C beside 135, and it read 355% of its yield strength
  const f = fire(WOUND, { tempC: 20, holds: true }), m = solidModel(WOUND)!, g = alongFiring(m, f, { count: 4, late: [5, 10, 20, 40].map((t) => f.burnTime + t) }); let r = g.next(); while (!r.done) r = g.next(); for (const s of r.value) assert.ok(peak(m, s, 'use', 'end ring')!.value < 1, `${s.t}: ${peak(m, s, 'use', 'end ring')!.value}`);
});
test('random designs give an answer, on the bench and in a firing', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const sorts: MotorDesign[] = [{ ...SANDBOX, contour: 0.8 }, { ...SANDBOX, submerged: 0.15 }, { ...SANDBOX, insert: 'tungsten' }, { ...SANDBOX, insertT: 0.5 }, { ...SANDBOX, coneMat: 'cc', insert: 'cc' }, ...Array.from({ length: 5 }, () => randomDesign(rnd))];
  for (const [i, d] of sorts.entries()) { const m = solidModel(d)!; assert.ok(m, `${i}`); const f = fire(d, { tempC: 20 }, burnBackFor(d, 60, 60)), { states } = burn(m, f, 4); assert.ok(states.length >= 5, `${i} ${states.length}`); for (const s of states) { assert.ok(s.U.every(Number.isFinite), `${i}`); const e = peak(m, s, 'vm', body_)!; assert.ok(e.value >= 0 && e.place, `${i}`); } }
});
