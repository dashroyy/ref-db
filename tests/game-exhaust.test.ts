import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FlowSolver } from '../src/lib/game/cfd.ts';
import { between, jetOf, jobsFor, loudness, noiseOf, pack, smokeOf, JET } from '../src/lib/game/exhaust.ts';
import { SANDBOX, choose } from '../src/lib/game/contract.ts';
import { divergence, thrustCoefficient } from '../src/lib/nozzle.ts';
import { P_AMB, propOf } from '../src/lib/game/motor.ts';

const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a / b - 1) < share, `${what}: ${a}, not ${b}`);
const jobs = jobsFor(SANDBOX, 8.4, 5.5, { x: 155, blend: 24 }), solver = new FlowSolver(jobs[0].c); while (!solver.work()); const first = pack(solver, jobs[0]);

test('the solved nozzle agrees with one-dimensional theory', () => {
  const p = jobs[0].p, one = thrustCoefficient(propOf(SANDBOX).gamma, (SANDBOX.exitD / SANDBOX.throatD) ** 2, p, P_AMB, divergence(SANDBOX.coneDeg));
  near(first.n.cf, one.cf, 0.015, 'thrust coefficient'); near(first.n.exitMach, one.Me, 0.015, 'exit Mach number'); near(first.n.mass, 1, 0.012, 'mass flow');
});

test('the shocks in the jet are evenly spaced and fade', () => {
  const x = first.n.peaks.slice(0, 3), at = (q: number) => { let i = 0; while (solver.centres.x[i] / 2 < q - 1e-3) i++; return solver.W[3][i * (solver.W[0].length / (solver.X.length - 1))] / solver.c.pa; };
  assert.equal(x.length, 3); near(x[2] - x[1], x[1] - x[0], 0.15, 'spacing'); assert.ok(at(x[0]) > at(x[1]) && at(x[1]) > at(x[2]) && at(x[2]) > 1, x.map(at).join(' '));
  // Prandtl and Pack: 1.306 √(M² − 1) diameters for a jet at the outside pressure
  const g = first.gamma, M = Math.sqrt((2 / (g - 1)) * ((first.p / P_AMB) ** ((g - 1) / g) - 1)); near(first.n.cell, 1.306 * Math.sqrt(M * M - 1), 0.15, 'cell length');
});

test('no exhaust is thrown out sideways, and all values are real', () => {
  assert.ok(first.jet.every(Number.isFinite) && first.noz.every(Number.isFinite));
  for (let a = 0; a < JET.w; a += 8) { const x = (40 * (a + 0.5)) / JET.w; for (let b = 0; b < JET.h; b++) { const r = 7 * ((b + 0.5) / JET.h) ** JET.bend; if (r > 2 + 0.12 * x) assert.ok(first.jet[4 * (b * JET.w + a) + 3] < 0.12, `exhaust at ${x.toFixed(1)}, ${r.toFixed(1)}`); } }
});

test('the cases cover the burn, and the picture moves between them', () => {
  const ps = jobs.map((j) => j.p).sort((a, b) => a - b); assert.ok(ps.length >= 4 && ps[ps.length - 1] > 7.4 && jetOf(SANDBOX, ps[0]).exitRatio < 0.5 && jetOf(SANDBOX, ps[0]).exitRatio > 0.33, ps.join(' '));
  const L = ps.map((p) => ({ ...first, p })), m = between(L, Math.sqrt(ps[1] * ps[2]))!; assert.equal(m.a.p, ps[1]); assert.equal(m.b.p, ps[2]); near(m.k, 0.5, 1e-9, 'between'); assert.equal(between(L, 99)!.k, 0);
  assert.equal(jobsFor({ ...SANDBOX, exitD: SANDBOX.throatD * 9 }, 5, 4, { x: 600, blend: 24 }).length, 0, 'a nozzle that never flows full');
});

test('smoke follows the propellant, the air and the charred insulation', () => {
  const of = (key: string, wet: number, char = 1) => { const d = choose(SANDBOX, 'propellant', key); return smokeOf(d, jetOf(d, 7), wet, char, 9); };
  assert.ok(of('b', 40).depth > of('a', 40).depth && of('a', 40).depth > 5 * of('c', 40).depth); assert.equal(of('c', 40).haze, 0);
  assert.ok(of('c', 95).depth > 5 * of('c', 40).depth, 'low smoke, but not in damp air'); assert.ok(of('c', 40, 3).depth > of('c', 40, 0).depth && of('c', 40, 3).dark > 0.3); assert.ok(of('c', 40).through > 0.5 && of('a', 40).through < 0.05);
});

test('loudness follows the power of the jet, the distance and the side', () => {
  const j = jetOf(SANDBOX, 7), n = noiseOf(SANDBOX, j); near(n.power, 10 * Math.log10((0.005 * 0.5 * j.thrust * j.speed) / 1e-12), 1e-9, 'power'); near(j.mdot, (7 * Math.PI * SANDBOX.throatD ** 2) / 4 / propOf(SANDBOX).cStar, 1e-9, 'mass flow');
  assert.ok(Math.abs(loudness(n, 10, 90) - loudness(n, 20, 90) - 6) < 0.1); assert.ok(loudness(n, 50, 55) > loudness(n, 50, 170) + 8); assert.equal(loudness(noiseOf(SANDBOX, { ...j, thrust: 0, speed: 0 }), 10, 90), 0);
  assert.ok(n.peakHz > 150 && n.peakHz < 900);
});
