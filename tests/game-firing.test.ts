import test from 'node:test';
import assert from 'node:assert/strict';
import { equilibriumPressure } from '../src/lib/ballistics.ts';
import { MUKUNDA_PAUL, burn1D, section } from '../src/lib/erosive.ts';
import { LOOK_MOTOR as D, P_AMB, P_THRUST, T_REF, actionOf, burningAreas, crackArea, fire, frameAt, grainOd, nozzleLoss, propOf, strengths, type Firing, type FiringConditions, type Frame, type MotorDesign } from '../src/lib/game/motor.ts';
import { MU, burnPort } from '../src/lib/game/portburn.ts';
import { CONTRACT, PORTS, SANDBOX, burnBackOf, choose, fieldsOf, maxExpected, randomDesign, rangeOf, review, setField, sizeThroat, startOf } from '../src/lib/game/contract.ts';
import { WOUND } from './game-samples.ts';
import { G0, action, burnedMass, losses, rangeNote, resultsOf, webTimes, whatIf, whatIfSteps, type Effect } from '../src/lib/game/results.ts';
import { PROPELLANTS } from '../src/lib/game/stock.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const set = (d: MotorDesign, o: Record<string, number>) => Object.entries(o).reduce((e, [k, v]) => setField(e, k, v, true), d), rng = (s: number) => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const at = (d: MotorDesign, c: Partial<FiringConditions> = {}, bb = burnBackOf(d)) => ({ d, bb, tempC: 20, dry: 12, f: fire(d, { tempC: 20, ...c }, bb) }), bb = burnBackOf(SANDBOX), good = fire(SANDBOX, { tempC: 20 }, bb);
/** Gas through the throat ÷ propellant. */
const balance = (d: MotorDesign, f: Firing) => { let m = 0; const q = (g: Frame) => (g.p * Math.PI * g.throat ** 2) / 4 / propOf(d).cStar; for (let i = 1; i < f.frames.length; i++) m += ((q(f.frames[i]) + q(f.frames[i - 1])) / 2) * (f.frames[i].t - f.frames[i - 1].t); return m / f.propMass; };
// two motors that met every line of the contract while the firing left erosive burning out
const TIGHT = [{ ...SANDBOX, port: { kind: 'star', points: 9, tipD: 100, valleyD: 44 }, throatD: 45.5, wall: 0.9 }, { ...SANDBOX, port: { kind: 'star', points: 9, tipD: 100, valleyD: 46 }, throatD: 46, grainLength: 1000, wall: 0.95 }] as MotorDesign[];

test('erosive burning: the firing agrees with the finer march of the erosive-burning page', () => {
  const cases: [string, MotorDesign, number][] = [['sample', D, 20], ['round bore', { ...D, port: { kind: 'circular', d: 60 } }, 20], ['wound', WOUND, 20], ['tight star, hot', TIGHT[0], 60]];
  for (const [name, d, tempC] of cases) {
    const P = propOf(d), a = P.a * Math.exp(P.sigmaP * (tempC - T_REF)), fine = burn1D({ od: grainOd(d), length: d.grainLength, port: d.port, prop: { ...P, a }, gas: { gamma: P.gamma, cStar: P.cStar, mu: MU }, law: MUKUNDA_PAUL, throatD: d.throatD, sec: section(grainOd(d), d.grainLength, d.port, 240) });
    const f = fire(d, { tempC, wear: 0, holds: true }, burnBackOf(d)), a0 = f.frames[0]; assert.ok(fine.ok);
    near(a0.pHead, fine.start.pHead, 0.005, `${name}, start`); near(a0.p, fine.trace[0].p0, 0.005, `${name}, start at the nozzle`); near(a0.eta - 1, fine.trace[0].etaMax - 1, 0.15, `${name}, rate at the aft end`); near(f.peak, fine.peak.p, 0.01, `${name}, peak`);
  }
});

test('with no erosive law, and a wide port, the firing is the uniform-pressure model', () => {
  const d = set(SANDBOX, { throatD: 16 }), f = fire(d, { tempC: 20, wear: 0, erosion: 0, holds: true }, bb), P = propOf(d), At = (Math.PI * 16 ** 2) / 4;
  for (const g of f.frames.filter((q) => q.y > 1 && q.y < 0.9 * bb.web)) { const i = bb.steps.findIndex((s) => s.y > g.y), [a, b] = [bb.steps[i - 1], bb.steps[i]], kn = (a.burnArea + ((g.y - a.y) / (b.y - a.y)) * (b.burnArea - a.burnArea)) / At; near(g.p, equilibriumPressure({ ...P, kn }), 0.004, `web ${g.y}`); near(g.pHead, g.p, 1e-3); assert.equal(g.eta, 1); }
});

test('more erosion, a higher start and an aft end that is gone sooner', () => {
  const [off, on, twice] = [0, 1, 2].map((erosion) => at(TIGHT[0], { erosion, wear: 0, holds: true })), first = (q: typeof on) => webTimes(q.f, q.bb.web);
  assert.ok(off.f.frames[0].pHead < 0.75 * on.f.frames[0].pHead && on.f.frames[0].pHead < 0.8 * twice.f.frames[0].pHead); assert.equal(off.f.frames[0].eta, 1); assert.ok(off.f.frames[0].pHead > off.f.frames[0].p); // the gas still speeds up
  assert.ok(first(off).aft >= first(off).front && first(on).aft < first(on).front - 0.2 && first(twice).aft < first(on).aft);
  for (const q of [off, on, twice]) near(balance(q.d, q.f), 1, 0.01); near(on.f.impulse, off.f.impulse, 0.02);
});

test('the front of the charge decides the burst, the hoop stress and the peak', () => {
  assert.ok(good.frames.slice(0, -1).every((g) => g.pHead > g.p)); near(good.peak, Math.max(...good.frames.map((g) => g.pHead)), 1e-12);
  const f = fire(TIGHT[0], { tempC: 60 }, burnBackOf(TIGHT[0])), free = fire(TIGHT[0], { tempC: 60, holds: true }, burnBackOf(TIGHT[0])), lim = Math.min(...Object.values(strengths(TIGHT[0]))), weak = fire({ ...TIGHT[0], uts: (1520 * free.peak * 0.99) / lim }, { tempC: 60 }, burnBackOf(TIGHT[0]));
  assert.equal(f.burst, null); assert.ok(weak.burst && weak.burst.t === 0 && weak.frames[0].p < weak.burstPressure, 'the nozzle end alone would have held'); near(weak.frames[0].pHead, weak.burstPressure, 1e-12);
});

test('motors that were only safe without erosive burning now miss the burst line', () => {
  for (const d of TIGHT) { const b = burnBackOf(d), r = review(d, b), line = r.checks.find((c) => c.key === 'burst')!, old = fire(d, { tempC: 60, erosion: 0, holds: true }, b); assert.ok(r.hot.burstPressure / old.peak > 1.5, 'it passed before'); assert.ok(!line.pass && +line.value < 1.25, line.value); assert.ok(r.checks.find((c) => c.key === 'port')!.pass); assert.match(r.checks.find((c) => c.key === 'port')!.working.join(' '), /without erosive burning.* times as fast/); }
  assert.ok(review(D).pass);
});

test('every design fires: the gas is the propellant, and nothing runs backwards', () => {
  const r = rng(11), all: [string, MotorDesign, FiringConditions][] = [];
  for (let i = 0; i < 70; i++) all.push([`random ${i}`, randomDesign(r), { tempC: 20 }]);
  for (let i = 0; i < 70; i++) { let d: MotorDesign = setField({ ...SANDBOX, port: Object.values(PORTS)[i % 3] }, 'caseOd', 80 + 320 * r(), true, true); for (const f of fieldsOf(d, true)) if (f.key !== 'caseOd') { const [a, b] = rangeOf(f, d); d = setField(d, f.key, a + (b - a) * r(), true); } all.push([`wild ${i}`, d, { tempC: -60 + 140 * r(), wear: 0.6 * r(), erosion: 2 * r(), cracks: i % 4 ? undefined : { count: 8, depth: 30 } }]); }
  for (const kind of Object.values(PORTS)) for (let k = 0; k < 64; k += 5) { let d: MotorDesign = { ...SANDBOX, port: kind }; fieldsOf(d, true).forEach((f, i) => { d = setField(d, f.key, rangeOf(f, d)[(k >> i % 6) & 1], true); }); all.push([`corner ${kind.kind} ${k}`, d, { tempC: k & 1 ? 80 : -60, wear: k & 4 ? 0.6 : 0 }]); }
  for (const [name, d, c] of all) {
    const f = fire(d, { ...c, holds: true }, burnBackOf(d, 160)), q = f.frames; assert.ok(q.length > 20 && q.every((g) => Object.values(g).every(Number.isFinite)), name);
    assert.ok(q.every((g, i) => !i || (g.t >= q[i - 1].t && g.y >= q[i - 1].y - 1e-9 && g.yAft >= q[i - 1].yAft - 1e-9 && g.throat >= q[i - 1].throat)), `${name}: something goes back`); assert.ok(q.every((g) => g.pHead >= g.p * 0.9999 && g.eta >= 1), `${name}: front below the nozzle`);
    near(balance(d, f), 1, 0.08, `${name}: mass`); assert.ok(f.action > 0 && f.action <= f.burnTime + 1e-9 && f.impulse >= 0, name); assert.equal(q[q.length - 1].p, 0);
    const g = frameAt(f, f.burnTime / 2); assert.ok(Object.values(g).every(Number.isFinite));
  }
  // the usual sizes close much better than the corners of the sandbox
  for (const d of [SANDBOX, ...TIGHT, set(SANDBOX, { throatD: 60 }), { ...SANDBOX, port: { kind: 'circular', d: 40 } } as MotorDesign]) near(balance(d, fire(d, { tempC: 20, holds: true }, burnBackOf(d))), 1, 0.01, JSON.stringify(d.port));
});

test('cracks make more gas sooner, but no gas out of nothing', () => {
  for (const d of [SANDBOX, { ...SANDBOX, port: { kind: 'circular', d: 80 } } as MotorDesign, WOUND]) { const b = burnBackOf(d), sound = fire(d, { tempC: 20, holds: true }, b); assert.deepEqual(burningAreas(b, d.grainLength), b.steps.map((s) => s.burnArea));
    for (const [count, depth] of [[1, 10], [3, 10], [6, 20], [6, 26], [12, 50]]) { const c = { count, depth }, f = fire(d, { tempC: 20, holds: true, cracks: c }, b), all = burningAreas(b, d.grainLength, c), at = `${d.port.kind} ${count} × ${depth} mm`;
      near(balance(d, f), 1, 0.005, `${at}: gas ÷ propellant`); near(all.reduce((v, a, i) => (i ? v + ((a + all[i - 1]) / 2) * (b.steps[i].y - b.steps[i - 1].y) : 0), 0), b.propVolume, 0.01, `${at}: volume`); assert.ok(f.frames[0].pHead > sound.frames[0].pHead, at); near(f.impulse, sound.impulse, depth > 30 ? 0.1 : 0.03, `${at}: impulse`); near(all[0], b.steps[0].burnArea + crackArea(c, d.grainLength, b.web, 0), 1e-9); }
  }
});

test('a port smaller than the throat: the port sets the flow, and the front of the charge pays for it', () => {
  const d = set({ ...SANDBOX, port: { kind: 'circular', d: 40 } }, { throatD: 56, grainLength: 1600 }), b = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, b), a = f.frames[0], J = b.portArea0 / ((Math.PI * 56 ** 2) / 4); assert.ok(J < 0.6);
  assert.ok(a.pHead > 1.9 * a.p, `${a.pHead} at the front, ${a.p} at the nozzle`); near(balance(d, f), 1, 0.01); near(f.frames[60].p / f.frames[60].pHead, 1, 0.1); // the port has opened by then
});

test('the answer does not depend on the number of lengths and steps', () => {
  const P = propOf(SANDBOX), run = (lengths: number, steps: number) => { let peak = 0, start = 0; burnPort({ bb, area: (s) => s.burnArea, rhoP: P.rhoP, a: P.a, n: P.n, cStar: P.cStar, gamma: P.gamma, erosion: 1, throatD: SANDBOX.throatD, wear: () => 0, floor: P_AMB, lengths, steps }, (m) => { start ||= m.pHead; peak = Math.max(peak, m.pHead); return false; }); return { peak, start }; };
  const a = run(12, 80), z = run(48, 320); near(a.start, z.start, 1e-3); near(a.peak, z.peak, 3e-3);
});

test('the action time runs from a tenth of the peak up to a tenth of the peak down', () => {
  const g = (t: number, pHead: number): Frame => ({ ...good.frames[0], t, pHead }), tri = [g(0, 0), g(1, 10), g(2, 10), g(4, 0)]; assert.deepEqual(actionOf(tri).map((v) => +v.toFixed(9)), [0.1, 3.8]);
  assert.deepEqual(actionOf([g(0, 5), g(2, 5)]), [0, 2]); assert.deepEqual(actionOf([g(0, 5)]), [0, 0]);
  const [a, b] = actionOf(good.frames); near(good.action, b - a, 1e-12); near(frameAt(good, b).pHead, 0.1 * good.peak, 1e-9); assert.ok(good.action < 0.85 * good.burnTime);
});

test('the nozzle loses more with more particles and in a smaller throat, and the sample keeps its impulse in the cold', () => {
  const lost = (o: Record<string, number>, v = 'a') => nozzleLoss(set(choose(SANDBOX, 'propellant', v), o)).particles; near(lost({ throatD: 50 }), (0.04 * 0.28) / 0.3, 1e-9); assert.ok(lost({ throatD: 20 }) > lost({ throatD: 60 }) && lost({}, 'b') > lost({}, 'a') && lost({}, 'c') < 0.005);
  for (const v of Object.keys(PROPELLANTS)) for (const throatD of [14, 68]) { const l = lost({ throatD }, v); assert.ok(l >= 0 && l <= 0.15); }
  assert.ok(fire(D, { tempC: CONTRACT.tCold }).impulse >= 75e3);
});

test('mean thrust, mean mass flow and specific impulse agree, and so do web, rate and time', () => {
  for (const d of [SANDBOX, ...TIGHT, set(SANDBOX, { segments: 3, ends: 2 }), choose(SANDBOX, 'propellant', 'e')]) {
    const o = at(d, { holds: true }), rows = Object.fromEntries(resultsOf(o).map((r) => [r.key, r])), n = (k: string) => rows[k].value.match(/[\d.]+/g)!.map(Number), act = action(o.f);
    const isp = (1000 * n('thrust')[0]) / n('flow')[0] / G0; near(isp, n('isp')[0], 0.03, 'mean thrust ÷ mean flow'); near(act.time, o.f.action, 1e-9); assert.ok(Math.abs(n('time')[1] - o.f.action) <= 0.051);
    assert.ok(Math.abs(n('web')[0] / n('web')[1] - n('time')[0]) <= 0.09, 'web ÷ rate'); near(losses(d, o.f).real, o.f.impulse / o.f.propMass / G0, 1e-9); assert.equal(rows.isp.value, `${losses(d, o.f).real.toFixed(0)} s`);
  }
  const low = at(set(SANDBOX, { grainLength: 160 })), l = losses(low.d, low.f); near(l.real, low.f.impulse / low.f.propMass / G0, 1e-9); assert.ok(l.steps.every((s) => s.isp > -1e-6)); // thrust below zero counts as none in both
});

test('the sliver that is left, with burning ends', () => {
  for (const [segments, ends] of [[1, 0], [3, 2], [8, 2], [8, 1]]) {
    const o = at(set(SANDBOX, { segments, ends }), { holds: true }), row = resultsOf(o).find((r) => r.key === 'web')!, said = +row.how.join(' ').match(/case: ([\d.]+)%/)![1], S = o.bb.steps; let late = 0, all = 0;
    for (let i = 1; i < S.length; i++) { const v = ((S[i].burnArea + S[i - 1].burnArea) / 2) * (S[i].y - S[i - 1].y); all += v; if (S[i - 1].y >= o.bb.web - 1e-9) late += v; } assert.ok(Math.abs(said - (100 * late) / all) < 1, `${segments} × ${ends}: ${said}% against ${(100 * late) / all}%`);
  }
  const gone = resultsOf(at(set({ ...SANDBOX, port: PORTS.circular }, { segments: 8, ends: 2 }), { holds: true })).find((r) => r.key === 'web')!; assert.ok(gone.how.includes('Nothing is left: the segments burn out from their ends first.')); assert.doesNotMatch(gone.say, /reaches the case/);
});

test('a burst at ignition and a motor with no thrust still give results without a NaN', () => {
  const boom = at(set(SANDBOX, { wall: 0.4, throatD: 30 })); assert.ok(boom.f.burst && boom.f.burst.t === 0 && boom.f.frames.length === 1 && burnedMass(boom.d, boom.f) === 0);
  const still = at(set(SANDBOX, { throatD: 68, r7: 2 })); assert.equal(still.f.impulse, 0); assert.ok(still.f.frames.every((g) => g.p < P_THRUST));
  for (const o of [boom, still]) for (const r of resultsOf(o)) assert.doesNotMatch(`${r.value} ${r.say} ${r.how.join(' ')}`, /NaN|Infinity|undefined|–/, r.key);
  const rows = Object.fromEntries(resultsOf(boom).map((r) => [r.key, r])); assert.match(rows.flow.label, /if it had held/); assert.equal(rows.impulse.value, '0.0 kN·s'); assert.notEqual(rows.exit.mark, 'bad'); assert.ok(losses(still.d, still.f).steps.every((s) => Number.isFinite(s.isp)));
  const cond = { tempC: 60, cracks: { count: 6, depth: 26 } }, own = { ...at(set(SANDBOX, { wall: 0.6 }), cond), tempC: 60, cond }; assert.ok(own.f.burst); const peak = +resultsOf(own).find((r) => r.key === 'peak')!.value.match(/[\d.]+/)![0]; near(peak, fire(own.d, { ...cond, holds: true }, own.bb).peak, 0.02, 'held with its own cracks');
});

test('the full results judge the design: the made motor is only told, the jet is taken at its weakest, and the prying takes no points', () => {
  const row = (o: Parameters<typeof resultsOf>[0], k: string) => resultsOf(o).find((r) => r.key === k)!, built = { rate: 1, throat: 1, area: 1, wall: 0.97, strength: 0.94 }, plain = at(SANDBOX), made = { ...at(SANDBOX, { built }), tempC: 20, cond: { tempC: 20, built } }, card = review(SANDBOX, bb).checks;
  assert.ok(made.f.burstPressure < 0.95 * plain.f.burstPressure); assert.equal(row(made, 'burst').value, row(plain, 'burst').value); assert.equal(row(made, 'burst').value, card.find((c) => c.key === 'burst')!.value.match(/[\d.]+/)![0]); assert.equal(row(made, 'burst').mark, row(plain, 'burst').mark);
  assert.ok(row(made, 'burst').how.includes(`That is the motor as drawn. The motor of this firing, as it was built, holds ${made.f.burstPressure.toFixed(2)} MPa.`)); assert.doesNotMatch(row(plain, 'burst').how.join(), /as it was built/);
  for (const exitD of [100, 125, 150, 175]) { const o = at(set(SANDBOX, { exitD })), c = review(o.d, o.bb).checks.find((q) => q.key === 'nozzle')!, q = row(o, 'exit'); assert.equal(q.value, c.value, `${exitD} mm`); assert.equal(q.mark === 'bad', !c.pass, `${exitD} mm`); assert.match(q.how[1], /mean pressure of this firing/); }
  const pried = at(choose(set(SANDBOX, { wall: 1.6 }), 'joint', 'flange')); for (const n of [12, 14, 16, 18, 20, 24, 28]) { const q = row({ ...pried, d: { ...pried.d, bolts: { ...pried.d.bolts!, n } } }, 'bolt'); if (q.mark !== 'ok') { assert.equal(q.mark, 'note'); assert.match(q.how.join(' '), /takes no points for this/); } }
  const thread = row(at(choose(SANDBOX, 'joint', 'thread')), 'thread'); assert.equal(thread.mark, 'ok'); near(parseFloat(thread.value), strengths(choose(SANDBOX, 'joint', 'thread')).closure, 0.02); assert.equal(resultsOf(plain).some((r) => r.key === 'thread'), false);
});

test('what if: signs, limits, and nothing to compare with', () => {
  const keys: Effect[] = ['peak', 'impulse', 'mass', 'time', 'burst', 'bond', 'port'], up = Object.fromEntries(whatIf(SANDBOX, true).map((c) => [c.key, c])), down = Object.fromEntries(whatIf(SANDBOX, true, 20, -0.05).map((c) => [c.key, c]));
  near(up.throatD.port, 100 * (1.05 ** -2 - 1), 1e-6); assert.ok(up.insulation.bond < -2 && down.insulation.bond > 2 && up.throatD.peak < 0 && down.throatD.peak > 0); assert.equal(down.points.to, '5'); assert.equal(up.temp.to, '40 °C'); assert.equal(down.temp.to, '0 °C'); assert.equal(up.temp.burst, 0); // the factor is always taken at +60 °C
  const edge = set(SANDBOX, { wall: 1.1 }), c = Object.fromEntries(whatIf(edge, true, 20, -0.05).map((q) => [q.key, q])); assert.equal(c.wall.limit.burst, 'breaks'); assert.equal(c.exitD.limit.burst, undefined); const poor = set(SANDBOX, { wall: 1.04 }), m = Object.fromEntries(whatIf(poor, true).map((q) => [q.key, q])); assert.equal(m.wall.limit.burst, 'meets');
  const none = whatIf(set(SANDBOX, { throatD: 68, r7: 2 }), true); assert.ok(none.every((q) => Number.isNaN(q.impulse) && Number.isFinite(q.peak) && Number.isFinite(q.bond)));
  const r = rng(5); for (let i = 0; i < 6; i++) { const d = randomDesign(r), jobs = whatIfSteps(d, true, 20, i % 2 ? 0.05 : -0.05); for (const job of jobs) { const q = job(); assert.ok(keys.every((k) => Number.isFinite(q[k])), `${q.key} ${JSON.stringify(q)}`); } }
});

test('outside the range of the burn law, and below 1 MPa, the results say so', () => {
  assert.equal(rangeNote(SANDBOX, 8), null); assert.match(rangeNote(SANDBOX, 174)!, /above/); assert.match(rangeNote(SANDBOX, 1.5)!, /below/); assert.match(rangeNote(SANDBOX, 0.5)!, /may not keep burning/);
  for (const P of Object.values(PROPELLANTS)) assert.ok(P.range[0] >= 1 && P.range[1] > 8 && P.range[1] <= 20);
  const row = resultsOf(at(set(SANDBOX, { throatD: 14 }), { holds: true })).find((q) => q.key === 'peak')!; assert.equal(row.mark, 'warn'); assert.match(row.say, /a guess/);
});

test('the start of the firing in words', () => {
  const o = at(D), s = startOf(D, o.f, o.bb); near(s.even, fire(D, { tempC: 20, erosion: 0 }, o.bb).frames[0].pHead, 1e-12); // the first instant alone gives the same as the whole firing
  assert.ok(s.p > 1.05 * s.even && s.eta > 1.15); assert.match(s.say, /it would be 5\.6 MPa without erosive burning/); assert.match(startOf(D, fire(D, { tempC: 20, erosion: 0 }, o.bb), o.bb, { tempC: 20, erosion: 0 }).say, /switched off/);
  const wide = at(setField(SANDBOX, 'caseOd', 400, true, true), { holds: true }); assert.match(startOf(wide.d, wide.f, wide.bb).say, /too slow to change/);
  const slow = at(choose(set(SANDBOX, { throatD: 62, grainLength: 2600, valleyD: 34, tipD: 92 }), 'propellant', 'd'), { holds: true }); assert.match(startOf(slow.d, slow.f, slow.bb).say, /a trend, not a prediction/);
  near(fire(sizeThroat(TIGHT[0], 9), { tempC: 20, holds: true }, burnBackOf(TIGHT[0])).peak, 9, 0.02); assert.ok(maxExpected(D, o.f).p > o.f.peak);
});

test('a firing stays quick', () => {
  const t = performance.now(); for (let i = 0; i < 40; i++) fire(SANDBOX, { tempC: 20 }, bb); const each = (performance.now() - t) / 40; assert.ok(each < 25, `${each} ms`); // 3 to 5 ms on a quiet machine
});
