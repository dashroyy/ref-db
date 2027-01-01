import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { parseTrace, rampOvershoot, reduceFiring, series, standFrequency } from '../src/lib/firing.ts';
import { CONTRACT, SANDBOX, burnBackOf, randomDesign, setField, setPort } from '../src/lib/game/contract.ts';
import { P_AMB, fire, propOf, type Firing, type Frame, type MotorDesign } from '../src/lib/game/motor.ts';
import { RIG, chamber, csvOf, driveOf, onStand, onTheStand, rangeFor, record, reportOf, reportRows, say, thrustFor, type Num, type Report } from '../src/lib/game/record.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m}: ${a}, not ${b}`);
const TIGHT = setField(setField(SANDBOX, 'caseOd', 120, true), 'grainLength', 1500, true); // a long charge with a tight port
const LONG: MotorDesign = { ...SANDBOX, caseOd: 120, wall: 1.6, insulation: 2.5, endInsulation: 5, port: { kind: 'star', points: 7, tipD: 66, valleyD: 40 }, grainLength: 1150, throatD: 35.5, exitD: 96, bolts: { n: 16, size: 6, cls: '10.9' } };
const at20 = (d: MotorDesign) => { const bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb); return { d, bb, f, ...onTheStand(d, f, bb) }; };
const box = at20(SANDBOX), rival = at20(CONTRACT.rival.design), tight = at20(TIGHT), long = at20(LONG), all = { box, rival, tight, long };
const clean = (rows: unknown, m: string) => { const s = JSON.stringify(rows); assert.doesNotMatch(s, /NaN|undefined|Infinity|null/, m); };

test('the record of four motors: the numbers that a separate integration of the same balance gave', () => {
  // these belong to the firing model as it is now (c* by the time that the gas stays, and a jet that leaves the wall of the cone at a low pressure): if fire() changes, they change with it.
  // The other integration followed the mass and the heat of the gas one by one, let it out by the isentropic flow, and took the thrust from the nozzle functions of the site
  // peak at the front and that of the quasi-steady firing, MPa; action time, burn time, s; c* from the front gauge, m/s; C_F
  const want: [keyof typeof all, number, number, number, number, number, number][] = [['box', 8.611, 8.7, 6.521, 4.303, 1528.4, 1.4448], ['rival', 7.293, 7.36, 7.082, 4.84, 1524.9, 1.4176], ['tight', 7.514, 7.898, 3.911, 2.391, 1525.4, 1.4012], ['long', 9.33, 9.432, 3.505, 2.555, 1521, 1.4504]];
  // the numbers of version 7, whose throat waits before it wears. The mass balance in slices of game-second, with a chamber that fills and a throat in its own steps, gives 8.613, 7.296 and 9.347 MPa for box, rival (with the insulation that it has since version 8) and long (its flame covers the charge at once, so it says nothing of the short peak of `tight`), and 6.51, 7.08, 3.87 and 3.50 s
  for (const [k, peak, steady, action, burn, c, cf] of want) { const r = all[k].report; near(r.peak.v, peak, 2e-3, `${k} peak`); near(r.steady, steady, 1e-3, `${k} steady`); near(r.action.v, action, 1e-3, `${k} action time`); near(r.burn.v, burn, 1e-3, `${k} burn time`); near(r.cStar.v, c, 1e-3, `${k} c*`); near(r.cF.v, cf, 1e-3, `${k} C_F`); }
  for (const [m, v] of [[box, 233.1], [rival, 233.8], [tight, 228.3], [long, 229.4]] as const) near(m.report.ispStd.v, v, 1e-3, 'standard Isp'); // the narrow motors have the lower one: their gas leaves sooner, and less of it has burned
  near(box.report.ispVac.v, 247.4, 2e-3, 'vacuum'); near(box.record.gas.made, 35.62, 1e-3, 'kg of gas');
  const first = (share: number) => box.record.p.findIndex((v) => v >= share * box.f.frames[0].pHead) / RIG.hz; near(first(0.1), 0.016, 0.05, '10% of the first level'); near(first(0.9), 0.05, 0.05, '90% of it');
  // a tight port gives a short peak at ignition, which the chamber is too slow to reach. That hardly depends on the time that the flame takes
  for (const s of [0.015, 0.03, 0.06]) { const p = record(TIGHT, tight.f, { rig: { ...RIG, first: s, flame: 1e9 } }).p.reduce((a, b) => Math.max(a, b)) / tight.f.peak; assert.ok(p > 0.9445 && p < 0.9565, `flame spread ${1000 * s} ms: ${p}`); }
  near(box.report.rise.to - box.report.rise.from, first(0.9) - first(0.1), 0.05, 'and the report reads the same rise off the trace');
  const high = ({ f }: { f: Firing }) => { const a = [0, 0]; f.frames.forEach((q, i) => { if (i) { const o = f.frames[i - 1], h = q.t - o.t; a[0] += h * (q.pHead * q.throat ** 2 + o.pHead * o.throat ** 2); a[1] += h * (q.p * q.throat ** 2 + o.p * o.throat ** 2); } }); return a[0] / a[1]; }; // ∫ p·A_t dt with the pressure at the front ÷ with that at the nozzle: as on the page, for a port 3.7 and 1.5 times the throat
  near(high(box), 1.003, 4e-4, 'port 3.7'); near(box.report.port.ratio, 3.7, 0.02); near(high(tight), 1.0175, 4e-4, 'port 1.5'); near(tight.report.port.ratio, 1.5, 0.02);
  const gives = ({ f }: { f: Firing }) => { let a = 0, b = 0; f.frames.forEach((q, i) => { if (i) { const o = f.frames[i - 1], h = q.t - o.t; a += h * (q.mdot * q.cEff + o.mdot * o.cEff); b += h * (q.mdot + o.mdot); } }); return a / b; }; // the share of the c* in the table that the gas of this firing gives
  near(gives(box), 0.9835, 1e-3); near(gives(tight), 0.9678, 1e-3); const more = (r: typeof box) => (RIG.uHistory * 2 * Math.abs(r.report.dPost.v ** 2 - r.report.dPre.v ** 2)) / ((r.report.dPost.v ** 2 + r.report.dPre.v ** 2) / 2), over = (r: typeof box) => r.report.etaC.v / gives(r), late = { box: over(box) - 1.005, tight: over(tight) - 1.021 }; near(late.box, 0.0038, 0.1); near(late.tight, 0.00213, 0.15); assert.ok(late.box < more(box) && late.tight < more(tight), 'the ± of the history covers a throat that waits'); // without that the reduction adds 0.2 to 0.3% of its own (1.005 and 1.021): at the end of a long tail the gauge still reads the outside pressure
  near(box.report.isp.v * 9.80665, box.report.cF.v * box.report.cStar.v, 1e-9, 'C_F·c*/g0 = Isp');
});

test('the gas that is made leaves or stays, and the charge burns once', () => {
  for (const [k, { f, record: r }] of Object.entries(all)) { near(r.gas.out + r.gas.left, r.gas.made, 3e-4, `${k}: out + left`); near(r.gas.made, f.propMass, 1e-3, `${k}: made against the charge`); assert.ok(r.gas.left >= 0 && r.gas.left < 0.01, `${k}: ${r.gas.left} kg stay`); }
});

test('it does not hang on the sample rate, and it stays below the quasi-steady peak', () => {
  const q = driveOf(SANDBOX, box.f), top = (hz: number) => chamber(q, hz).head.reduce((a, b) => Math.max(a, b)); near(top(2000), top(16000), 2e-4, '2 against 16 kHz');
  for (const [k, { f, record: r }] of Object.entries(all)) { const p = r.p.reduce((a, b) => Math.max(a, b)); assert.ok(p < f.peak && p > 0.94 * f.peak, `${k}: ${p} against ${f.peak}`); }
});

test('the same motor and seed give the same record, and no seed gives a record with no error', () => {
  const a = record(SANDBOX, box.f, { seed: 5 }), b = record(SANDBOX, box.f, { seed: 5 }), c = record(SANDBOX, box.f, { seed: 6 }); assert.deepEqual(a, b); assert.notEqual(a.p[4000], c.p[4000]); assert.ok(!a.exact && box.record.exact);
  assert.equal(box.record.taken.mp, box.f.propMass); assert.equal(box.record.taken.dPre, SANDBOX.throatD); for (const k of ['peak', 'action', 'burn', 'impulse', 'isp', 'cStar', 'cF', 'rate'] as const) assert.equal(box.report[k].u, 0, `${k} of a prediction has no ±`);
  const quiet = a.p.slice(-60).map((v, i, w) => v - w.reduce((x, y) => x + y, 0) / w.length), sd = Math.sqrt(quiet.reduce((m, v) => m + v * v, 0) / 59); near(sd, RIG.noise * a.range.p, 0.25, 'noise as a share of the range');
  assert.equal(a.t.length, a.p.length); assert.equal(a.t.length, a.F.length); assert.equal(a.t.length, a.clock.length); near(a.clock[a.clock.length - 1], box.f.frames[box.f.frames.length - 1].t, 1e-9, 'the clock ends with the frames');
});

test('the stated uncertainty covers what 60 measurements of one motor give', () => {
  const N = 60, runs = Array.from({ length: N }, (_, seed) => onTheStand(SANDBOX, box.f, box.bb, { seed }).report), share = (n: Num) => (100 * n.u) / n.v;
  for (const k of ['peak', 'action', 'burn', 'integral', 'impulse', 'isp', 'cStar', 'cF', 'etaF', 'wear', 'mp', 'dPre'] as const) { const inside = runs.filter((r) => Math.abs(r[k].v - box.report[k].v) <= r[k].u).length; assert.ok(inside >= 0.87 * N, `${k}: ${inside} of ${N} inside ±`); }
  for (const k of ['peak', 'impulse', 'isp'] as const) { const sd = Math.sqrt(runs.reduce((m, r) => m + (r[k].v - box.report[k].v) ** 2, 0) / N); near(2 * sd, runs[0][k].u, 0.3, `${k}: not wider than it has to be`); }
  const r = runs[0]; near(share(r.impulse), 1.0, 0.01, 'impulse, %'); near(share(r.isp), 1.047, 0.03, 'Isp, %: 1% of thrust and 0.31% of weighing'); near(share(r.cStar), 1.272, 0.02, 'c*, %: 1.46 with the throat of version 6, which opened twice as far, so its history counted for more'); near(share(r.cF), 1.588, 0.02, 'C_F, %');
});

test('the thrust of the record is that of the model at the pressure and the throat of each moment', () => {
  // the record takes the thrust from a table of 100 pressures: 0.04% is far below the 1% of the load cell
  const stiff = { ...RIG, kCell: 1e7, kFrame: 1e7, damping: 0.7 }, w = chamber(driveOf(SANDBOX, box.f), RIG.hz), F = record(SANDBOX, box.f, { rig: stiff }).F, thrust = thrustFor(SANDBOX);
  for (let i = 400; i < w.p.length; i += 97) if (w.p[i] > 0.5) near(F[i], thrust(w.p[i], w.throat[i], P_AMB) / 1000, 4e-4, `sample ${i}`);
  const g = box.f.frames[40]; near(thrust(g.p, g.throat, P_AMB), g.F, 1e-9, 'thrustFor() against the thrust of a frame');
  assert.equal(record(SANDBOX, box.f, { thrust: () => 0 }).F.reduce((a, b) => a + b, 0), 0, 'the thrust can be given');
});

test('the stand rings at the frequency and to the size of the formulas on the page', () => {
  const m = 60, K = series(RIG.kCell, RIG.kFrame), fn = standFrequency(K, m), hz = 20000, free = { ...RIG, damping: 0 }, ramp = (tr: number) => Array.from({ length: 4000 }, (_, i) => Math.min(1, i / hz / tr)); near(K, 187.5, 1e-9, 'kN/mm');
  for (const tr of [0.004, 0.0137]) { const y = onStand(ramp(tr), () => m, hz, free), over = y.slice(Math.ceil(tr * hz)).reduce((a, b) => Math.max(a, b)) - 1; near(over, rampOvershoot(fn, tr), 0.02, `ramp of ${1000 * tr} ms`); }
  const y = onStand(ramp(1e-9).map((_, i) => (i ? 1 : 0)), () => m, hz), top: number[] = []; for (let i = 1; i < y.length - 1; i++) if (y[i] > y[i - 1] && y[i] >= y[i + 1] && y[i] > 1.001) top.push(i); near(hz / ((top[8] - top[0]) / 8), fn * Math.sqrt(1 - RIG.damping ** 2), 5e-3, 'frequency'); near(Math.log((y[top[0]] - 1) / (y[top[8]] - 1)) / 8, (2 * Math.PI * RIG.damping) / Math.sqrt(1 - RIG.damping ** 2), 0.02, 'decay in a cycle');
  near(box.report.stand.hz[0], 251, 0.01, 'sandbox, full'); near(box.report.stand.hz[1], 346, 0.01, 'sandbox, empty');
});

test('the record goes through the calculator of the site and gives the report', () => {
  const r = onTheStand(SANDBOX, box.f, box.bb, { seed: 3 }), { trace, ok, skipped } = parseTrace(csvOf(r.record)), t = r.record.taken; assert.ok(ok); assert.equal(skipped, 2, 'the two lines of text');
  const x = reduceFiring(trace, { mp: +t.mp.toFixed(2), dPre: +t.dPre.toFixed(2), dPost: +t.dPost.toFixed(2), web: box.bb.web, de: SANDBOX.exitD, g: propOf(SANDBOX).gamma, pa: P_AMB, thetaDeg: SANDBOX.coneDeg });
  near(x.impulse / 1000, r.report.impulse.v, 1e-4, 'impulse'); near(x.isp, r.report.isp.v, 5e-4, 'Isp'); near(x.cStar, r.report.cStar.v, 5e-4, 'c*'); near(x.read.actionTime, r.report.action.v, 1e-3, 'action time'); near(x.read.burnTime, r.report.burn.v, 1e-3, 'burn time'); near(x.etaCf, r.report.etaF.v, 1e-3, 'nozzle efficiency');
});

test('a frame that brings its own gas, free space and c* efficiency is believed', () => {
  const a = driveOf(SANDBOX, box.f), more = { ...box.f, frames: box.f.frames.map((q, i) => ({ ...q, mdot: a.made[i] * 1.01, free: a.free[i] * 1.2e9, cEff: 0.98 })) as Frame[] }, b = driveOf(SANDBOX, more); near(b.made[50], 1.01 * a.made[50], 1e-9, 'gas'); near(b.free[50], 1.2 * a.free[50], 1e-9, 'space'); near(b.cStar[50], 0.98 * propOf(SANDBOX).cStar, 1e-9, 'c*');
  near(chamber(b, 2000).tau[0], (1.2 / (b.cStar[0] / a.cStar[0])) * chamber(a, 2000).tau[0], 1e-9, 'time constant');
  near(a.free[a.free.length - 1] - a.free[0], box.f.propMass / propOf(SANDBOX).rhoP, 1e-3, 'the free space grows by the volume of the charge'); near(1000 * a.free[0], 7.18, 0.01, 'litres at ignition');
});

test('the standard specific impulse takes the nozzle and the pressure out: two motors of one size and propellant come together', () => {
  const s = [box, rival].map((m) => m.report.ispStd.v), d = [box, rival].map((m) => m.report.isp.v), apart = ([a, b]: number[]) => Math.abs(a / b - 1); assert.ok(apart(s) < 0.4 * apart(d) && apart(d) > 0.01, `standard ${s}, delivered ${d}`);
  for (const m of [box, rival, tight, long]) assert.ok(m.report.ispVac.v > m.report.isp.v, 'more in a vacuum');
});

test('a knee that is not the end of the web gives no burn rate', () => {
  assert.ok(box.report.webOut.knee && !tight.report.webOut.knee); near(box.report.rate.v, box.bb.web / box.report.burn.v, 1e-9, 'web ÷ burn time'); assert.ok(Number.isNaN(tight.report.rate.v)); assert.match(reportRows(tight.report).find((r) => r.key === 'r-rate')!.how[0], /not the end of the web/);
});

test('a case that bursts leaves a record that stops, and the report says no more than it can', () => {
  const weak = (strength: number) => fire(SANDBOX, { tempC: 20, built: { rate: 1, area: 1, throat: 1, wall: 1, strength } }, box.bb);
  for (const [f, what] of [[weak(0.5), 'in the burn'], [weak(0.2), 'at ignition']] as const) {
    assert.ok(f.burst, what); const { record: r, report: x } = onTheStand(SANDBOX, f, box.bb, { seed: 1 }), i = Math.round(r.burst!.t * r.hz); near(r.burst!.p, f.burst.p, 0.012, `${what}: the pressure at the burst`); near(r.burst!.p, record(SANDBOX, f).p.reduce((a, b) => Math.max(a, b)), 1e-3, `${what}: it opens at the highest pressure that it has seen`); assert.ok(Math.abs(r.burst!.t - f.burst.t) < 0.15, `${what}: ${r.burst!.t} s against ${f.burst.t}`);
    assert.ok(r.p[i + 40] < 0.1 * r.p[i], `${what}: 20 ms later the case is empty, ${r.p[i + 40]} MPa`); assert.ok(r.t[r.t.length - 1] < r.burst!.t + 0.3); assert.ok(Math.abs(r.gas.out + r.gas.left - r.gas.made) < 0.002 + 1e-4 * r.gas.made, `${what}: the gas, within 2 g: ${r.gas.out} + ${r.gas.left} of ${r.gas.made}`);
    for (const k of ['action', 'burn', 'isp', 'cStar', 'cF', 'rate'] as const) assert.ok(Number.isNaN(x[k].v), `${what}: ${k}`); assert.ok(x.peak.v > 1 && x.impulse.v > 0); const rows = reportRows(box.report, x); clean(rows, what); assert.match(rows.find((q) => q.key === 'r-isp')!.how[0], /burst at/);
  }
});

test('a burst just after ignition: the chamber fills first, and the case opens at the pressure that it cannot hold', () => {
  const open = (d: MotorDesign, bb: typeof box.bb, share: number, of: Firing) => { const f = fire(d, { tempC: 20, built: { rate: 1, area: 1, throat: 1, wall: 1, strength: (share * of.frames[0].pHead) / of.burstPressure } }, bb), r = record(d, f); assert.ok(f.burst && r.burst); near(r.burst.p, f.burst.p, 0.012, `share ${share}`); near(r.p.reduce((a, b) => Math.max(a, b)), r.burst.p, 1e-3, 'no reading above it'); return { f, r }; };
  assert.equal(open(TIGHT, tight.bb, 0.9, tight.f).f.frames.length, 1, 'a tight port, where the front is 10% above the nozzle'); // a plain bore climbs from its first frame on, so this one bursts in a frame soon after it
  const d = setPort(SANDBOX, 'circular'), m = at20(d), { f, r } = open(d, m.bb, 1.001, m.f); assert.ok(f.frames.length > 1 && f.burst.t < 0.06, `${f.frames.length} frames, ${f.burst!.t} s`); near(r.clock[r.clock.length - 1], f.frames[f.frames.length - 1].t, 1e-9, 'the picture waits at the last frame'); assert.ok(r.burst!.t > r.spread);
});

test('segments with burning ends: the prediction and the measurement read one knee, or neither has one', () => {
  const go = (port: 'star' | 'circular' | 'slots', segments: number, ends: 1 | 2) => { const d: MotorDesign = { ...setPort(SANDBOX, port), segments, ends }, m = at20(d); return { m, p: m.report, seeds: [1, 2, 3, 4].map((seed) => onTheStand(d, m.f, m.bb, { seed }).report), tag: `${port}, ${segments} segments, ${ends} ends` }; };
  for (const [port, segments] of [['slots', 3], ['star', 4], ['slots', 4], ['star', 6], ['circular', 4]] as const) { const { p, seeds, tag } = go(port, segments, 2), web = Math.min(p.webOut.front, p.webOut.aft) - p.read.t0; assert.ok(p.burn.v > 0.98 * web && p.burn.v < 1.07 * web, `${tag}: burn time ${p.burn.v}, first web of the model ${web}`); for (const s of seeds) assert.ok(Math.abs(s.burn.v - p.burn.v) < Math.min(s.burn.u, 0.01 * p.burn.v), `${tag}: ${s.burn.v} ± ${s.burn.u} against ${p.burn.v}`); }
  for (const port of ['star', 'circular', 'slots'] as const) { const { m, p, seeds, tag } = go(port, 8, 2); for (const r of [p, ...seeds]) { for (const v of [r.burn.v, r.pBurn.v, r.rate.v, r.tail.time, r.tail.share, r.level]) assert.ok(Number.isNaN(v), `${tag}: no knee, so nothing that needs one`); assert.ok(r.action.v > 3 && r.isp.v > 200, 'the rest is there'); } const rows = reportRows(p, seeds[0]); clean(rows, tag); assert.match(rows.find((r) => r.key === 'r-burn')!.how[0], /no knee/); assert.match(rows.find((r) => r.key === 'r-rate')!.how[0], /no knee/); assert.ok(m.f.burst === null); }
  let s = 21; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647); let apart = 0; for (let i = 0; i < 24; i++) { const d = setField(setField(randomDesign(rnd), 'segments', 2 + Math.floor(3 * rnd()), true), 'ends', 2, true), bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb), a = onTheStand(d, f, bb), b = onTheStand(d, f, bb, { seed: i }).report; near(a.record.gas.out + a.record.gas.left, a.record.gas.made, 5e-4, `design ${i}: gas`); clean(reportRows(a.report, b), `design ${i}`); if (!(Math.abs(a.report.burn.v - b.burn.v) < 0.01 * a.report.burn.v) && !(Number.isNaN(a.report.burn.v) && Number.isNaN(b.burn.v))) apart++; } assert.ok(apart <= 1, `${apart} of 24 motors in segments read differently with noise`);
});

test('the scale fits the motor: a small motor has a specific impulse that is worth reading', () => {
  near(box.record.scale, 0.001 * (box.f.propMass + 19.6), 0.02, 'a thousandth of the loaded motor, kg'); assert.equal(record(SANDBOX, box.f, { dry: 200 }).scale, RIG.uMass, 'never more than the scale of the page');
  for (const [L, kg] of [[300, 1.9], [150, 0.95]]) { const d = setField(setField(SANDBOX, 'caseOd', 80, true, true), 'grainLength', L, true, true), m = at20(d); near(m.f.propMass, kg, 0.01, 'kg'); let in2 = 0; for (let seed = 0; seed < 40; seed++) { const r = onTheStand(d, m.f, m.bb, { seed }).report; assert.ok(r.isp.u / r.isp.v < 0.012, `${L} mm: Isp ±${(100 * r.isp.u) / r.isp.v}%`); assert.ok(r.cStar.u / r.cStar.v < 0.03, `${L} mm: c* ±${(100 * r.cStar.u) / r.cStar.v}%`); if (Math.abs(r.isp.v - m.report.isp.v) <= r.isp.u) in2++; } assert.ok(in2 >= 35, `${in2} of 40 inside ±`); assert.match(reportRows(m.report).find((r) => r.key === 'r-isp')!.how[0], /the weighing \(±\d+ g\)/); }
});

test('the wear of the throat is what its wall has lost, less what lies on it, spread over the action time', () => {
  for (const port of ['star', 'circular', 'slots'] as const) { const r = at20(setPort(SANDBOX, port)).report; const l = at20(setPort(SANDBOX, port)).f.throat!; near(r.wear.v, (l.lost.at(-1)! - l.dep.at(-1)!) / r.action.v, 5e-3, `${port}, mm/s`); assert.ok(Math.max(...l.rate) > 1.5 * r.wear.v, 'it waits first, so while it wears it wears faster than this mean'); assert.match(reportRows(r).find((q) => q.key === 'r-throat')!.how[0], /over the action time, at a mean of \d\.\d\d MPa/); }
});

test('a firing into a vacuum comes to an end, and agrees with the vacuum value of the firing at sea level', () => {
  const v = onTheStand(SANDBOX, box.f, box.bb, { outside: 0 }); near(v.report.isp.v, box.report.ispVac.v, 3e-3, 'Isp in a vacuum'); near(v.record.gas.out + v.record.gas.left, v.record.gas.made, 3e-4, 'gas'); clean(reportRows(v.report), 'vacuum'); assert.ok(v.record.t[v.record.t.length - 1] < 20);
  for (const x of [NaN, Infinity]) assert.throws(() => rangeFor(x), /not a number/); assert.throws(() => onTheStand(SANDBOX, box.f, box.bb, { outside: NaN }), /not a number/);
});

test('a ± is never printed as nothing', () => {
  assert.equal(say({ v: 8.0308, u: 0.00055 }, 's'), '8.031 ± 0.001 s'); assert.equal(say({ v: 7.9594, u: 0.0017 }, 's'), '7.959 ± 0.002 s'); assert.equal(say({ v: 8.0308, u: 0 }, 's'), '8.03 s'); assert.equal(say({ v: 8.44, u: 0.084 }, 'MPa'), '8.44 ± 0.08 MPa'); assert.equal(say({ v: NaN, u: NaN }, 's'), '–');
  const d = setPort(SANDBOX, 'circular'), m = at20(d), r = onTheStand(d, m.f, m.bb, { seed: 1 }).report; assert.ok(r.burn.u >= 1 / RIG.hz, 'no better than the time between two readings'); for (const q of reportRows(m.report, r)) assert.doesNotMatch(`${q.measured} ${q.how.join(' ')}`, /± 0(\.0+)?(?![\d.])/, q.key);
});

test('the rows: two columns, the page behind each, and a mark only where the difference is more than the ±', () => {
  const page = (p: string) => existsSync(new URL(`../src/content/docs/${p}.mdx`, import.meta.url)), only = reportRows(box.report), same = reportRows(box.report, box.report); clean([only, same], 'prediction'); assert.equal(new Set(only.map((r) => r.key)).size, only.length); for (const r of only) { assert.ok(page(r.page), r.page); assert.equal(r.measured, '–'); assert.equal(r.value, r.predicted); assert.equal(r.mark, undefined); } for (const r of same) assert.equal(r.mark, undefined, `${r.key}: a perfect prediction`);
  const fast = fire(SANDBOX, { tempC: 20, holds: true, built: { rate: 1.03, area: 1, throat: 1, wall: 1, strength: 1 } }, box.bb), m = onTheStand(SANDBOX, fast, box.bb, { seed: 2 }).report, rows = reportRows(box.report, m), of = (k: string) => rows.find((r) => r.key === k)!; clean(rows, 'measured');
  assert.equal(of('r-peak').mark, 'note', 'a charge that burns 3% faster shows in the peak'); assert.equal(of('r-action').mark, 'note'); assert.equal(of('r-impulse').mark, undefined, 'and not in the impulse'); assert.match(of('r-peak').measured, /^\d+\.\d\d ± 0\.\d\d MPa$/); assert.match(of('r-peak').predicted, /^\d+\.\d\d MPa$/); assert.equal(of('r-peak').value, of('r-peak').measured);
});

test('designs drawn at random: every one can be read, and no row holds a hole', () => {
  let s = 99; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647), off: number[] = []; for (let i = 0; i < 24; i++) { const d = randomDesign(rnd), bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb), { record: r, report: x } = onTheStand(d, f, bb, { seed: i }); clean(reportRows(reportOf(d, f, bb, record(d, f)), x), `design ${i}`); near(r.gas.out + r.gas.left, r.gas.made, 5e-4, `design ${i}: gas`); assert.ok(Number.isFinite(x.burn.v) && x.burn.v < x.action.v, `design ${i}: burn time`); if (!x.webOut.knee) off.push(i); }
  assert.ok(off.length <= 3, `the knee is the end of the web in nearly all: not in ${off}`);
  const slots = at20(setPort(SANDBOX, 'slots')); clean(reportRows(slots.report), 'slots');
});

test('the gauges, and a record quick enough for the click', () => {
  assert.deepEqual([0.3, 1.2, 8.4, 19.4, 21.9].map(rangeFor), [0.4, 1.6, 10, 25, 25]);
  const ms = Array.from({ length: 7 }, (_, seed) => { const t = performance.now(); record(SANDBOX, box.f, { seed }); return performance.now() - t; }).sort((a, b) => a - b)[3]; assert.ok(ms < 80, `${ms} ms; it takes about 11 on a quiet machine`);
  const rough: Report = box.report; assert.ok(rough.level > 0.1, 'the sandbox motor is no motor for testing a propellant');
});
