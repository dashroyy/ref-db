import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FlowSolver } from '../src/lib/game/cfd.ts';
import { airAt, airTemp, between, jetOf, jobsFor, loudness, noiseOf, pitchTo, pack, smokeOf, tooClose, JET, LOUDEST, TOO_CLOSE } from '../src/lib/game/exhaust.ts';
import { SANDBOX, burnBackOf, choose } from '../src/lib/game/contract.ts';
import { divergence, thrustCoefficient } from '../src/lib/nozzle.ts';
import { P_AMB, fire, propOf } from '../src/lib/game/motor.ts';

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
  assert.ok(Math.abs(loudness({ ...n, core: 0 }, 10, 90) - loudness({ ...n, core: 0 }, 20, 90) - 6) < 0.1, 'from a point'); assert.ok(loudness(n, 50, 55) > loudness(n, 50, 170) + 8); assert.equal(loudness(noiseOf(SANDBOX, { ...j, thrust: 0, speed: 0 }), 10, 90), 0);
  assert.ok(n.peakHz > 150 && n.peakHz < 900);
});

test('the sound starts down the jet, and near it the rule says nothing', () => {
  const j = jetOf(SANDBOX, 7), n = noiseOf(SANDBOX, j); near(j.exitMach, 3.12, 2e-3, 'exit Mach number'); near(j.fullMach, 3.2, 3e-3, 'Mach number of the jet at the outside pressure'); near(n.core / j.fullD, 3.45 * (1 + 0.38 * j.fullMach) ** 2, 1e-9, 'core in diameters of the fully expanded jet'); near(n.core, 2.18, 0.01, 'core, m');
  assert.equal(LOUDEST, 50); assert.ok(tooClose(n, 4.3) && !tooClose(n, 4.45)); assert.match(TOO_CLOSE, /too close to say/); assert.equal(loudness(n, 1, 90), loudness(n, 3, 90), 'held at two core lengths');
  // far away it is nearly the point at the nozzle, on the side by under 0.3 dB, and the loudest direction is about 50° from the jet
  const point = { ...n, core: 0 }; for (let a = 0; a <= 180; a += 5) assert.ok(Math.abs(loudness(n, 200, a) - loudness(point, 200, a)) < 0.3, `${a}°`);
  const all = Array.from({ length: 181 }, (_, a) => loudness(n, 2000, a)); assert.ok(Math.abs(all.indexOf(Math.max(...all)) - 50) <= 1);
});

test('beside and behind the motor the noise falls as the source says', () => {
  // NASA SP-8072, fig. 9: the curve of a chemical rocket, r.m.s. pressure ÷ the highest, read off at 60, 90, 120 and 180 degrees from the jet
  const n = { ...noiseOf(SANDBOX, jetOf(SANDBOX, 7)), core: 0 }, top = loudness(n, 100, LOUDEST); for (const [a, share] of [[60, 0.86], [90, 0.39], [120, 0.22], [180, 0.11]]) assert.ok(Math.abs(loudness(n, 100, a) - top - 20 * Math.log10(share)) < 1, `${a}°: ${loudness(n, 100, a) - top}`);
  let all = 0; for (let a = 0.5; a < 180; a++) all += 10 ** ((loudness(n, 1000, a) - n.power + 10 * Math.log10(2 * Math.PI * 1e6) + 4) / 10) * Math.sin((a * Math.PI) / 180) * (Math.PI / 360); assert.ok(Math.abs(10 * Math.log10(all)) < 1, `the power in all directions is that of the jet: ${all}`);
});

test('the deep part of the noise goes down the range, so beside the motor the loudest pitch is higher', () => {
  assert.equal(pitchTo(0), 1); assert.equal(pitchTo(LOUDEST), 1); assert.ok(pitchTo(75) > 1.2 && pitchTo(90) >= 1.4 && pitchTo(90) <= 4 && pitchTo(180) === pitchTo(90)); for (let a = 1; a <= 180; a++) assert.ok(pitchTo(a) >= pitchTo(a - 1) && pitchTo(a) - pitchTo(a - 1) < 0.05, `${a}°`);
});

test('the jet of the flow panel is the jet of the firing', () => {
  const f = fire(SANDBOX, { tempC: 20, holds: true }, burnBackOf(SANDBOX)); for (const g of f.frames.filter((q) => q.p > 0)) { const j = jetOf(SANDBOX, g.p, g.throat, P_AMB, g.cEff); assert.ok(Math.abs(j.thrust - g.F) <= 1e-9 * Math.max(1, g.F)); if (g.mdot > 0.01) near(j.mdot, g.mdot, 1e-6, `gas at ${g.p} MPa`); }
});

test('the air at a height, and a solved case that belongs to it', () => {
  near(airAt(1.5).p, 0.08456, 1e-3, 'at 1.5 km'); near(airAt(10).p, 0.02644, 1e-3, 'at 10 km'); near(airAt(10).T, 223.15, 1e-4, 'K at 10 km'); assert.deepEqual(airAt(0), { p: P_AMB, T: 293 }); for (const km of [0.5, 3, 7, 11]) near(airTemp(airAt(km).p), airAt(km).T, 1e-4, `${km} km`);
  const high = jobsFor(SANDBOX, 8.4, 5.5, { x: 155, blend: 24 }, airAt(10).p); assert.ok(high.every((j) => j.key !== jobs[0].key) && high.length > jobs.length, 'a jet in thin air leaves the wall later'); assert.equal(jobsFor(SANDBOX, 8.4, 5.5, { x: 155, blend: 24 }, P_AMB)[0].key, jobs[0].key); near(high[0].c.pa * high[0].p, airAt(10).p, 1e-9, 'outside pressure of the case');
  assert.ok(jobsFor(SANDBOX, 8.4, 5.5, { x: 155, blend: 24 }, 0).every((j) => Object.values(j.c).every((v) => typeof v !== 'number' || Number.isFinite(v))), 'no air at all');
});
