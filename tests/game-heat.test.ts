import test from 'node:test';
import assert from 'node:assert/strict';
import { erfc, thetaMoving } from '../src/lib/insulation.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { solve } from '../src/lib/thermal.ts';
import { SANDBOX, burnBackOf, caseLimit, choose, fieldsOf, getField, randomDesign, readDesign, review, setField, setPort, toContract } from '../src/lib/game/contract.ts';
import { INSULATION } from '../src/lib/game/stock.ts';
import { LOOK_MOTOR as D, THROAT_WEAR, endInsulOf, fire, grainOd, metalOf, segmentsOf, GAME_PROPELLANT as P, type MotorDesign } from '../src/lib/game/motor.ts';
import { ANGLES, DEPTHS, GRAPHITE, LATE, PHENOLIC, ROWS, RUBBER, RUNS, STEEL, T_AIR, T_FLAME, bartz, bondOf, bondPeakOf, gasIn, gasTemp, heatOf, wall, webToCase } from '../src/lib/game/heat.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const f = fire(D, { tempC: 20 }), H = heatOf(D, f, [{ ratio: 1, layers: [{ m: GRAPHITE, t: 40 }] }, { ratio: 6, layers: [{ m: PHENOLIC, t: 8 }] }]);

test('a thick wall under a very strong gas film follows the erfc solution', () => {
  const times = Array.from({ length: 401 }, (_, i) => i * 0.02), rows = wall([{ m: RUBBER, t: 12 }], times, () => 1e6, T_AIR, 240), t = 8, a = RUBBER.k / (RUBBER.rho * RUBBER.cp);
  for (const x of [0.5, 1, 2]) near(rows[400][x * 20], T_AIR + (T_FLAME - T_AIR) * erfc(x / 1000 / (2 * Math.sqrt(a * t))), 0.02, `${x} mm`);
});

test('two layers agree with the thermal page solver', () => {
  const h = 1000, r = solve({ geometry: 'slab', layers: [{ mat: RUBBER, thickness: 0.0048 }, { mat: STEEL, thickness: 0.0012 }], t0: T_AIR, phases: [{ duration: 20, h, tEnv: T_FLAME }], back: { h: 12, tEnv: T_AIR } });
  const times = Array.from({ length: 401 }, (_, i) => i * 0.05), rows = wall([{ m: RUBBER, t: 4.8 }, { m: STEEL, t: 1.2 }], times, () => h, T_AIR, 120, 0);
  near(rows[400][120], r.back[r.back.length - 1], 0.03);
});

test('Bartz grows as p^0.8 and d^-0.2, and the throat of the sample motor is near 15 kW/m²K', () => {
  near(bartz(16, 40) / bartz(8, 40), 2 ** 0.8, 1e-9); near(bartz(8, 80) / bartz(8, 40), 2 ** -0.2, 1e-9);
  const h = bartz(8, 42.9); assert.ok(h > 12e3 && h < 18e3, String(h));
  assert.equal(Math.round(gasTemp(0)), T_FLAME); assert.ok(gasTemp(3) < gasTemp(1));
});

test('the flame reaches the case first at the star tips, so the case is hottest there', () => {
  const R = grainOd(D) / 2, w = webToCase(D.port, R, Array.from({ length: ANGLES }, (_, i) => (2 * Math.PI * i) / ANGLES));
  near(Math.min(...w), R - 60, 0.03);
  const angle = (y: number) => (2 * Math.PI * w.indexOf(y)) / ANGLES, tip = angle(Math.min(...w)), gap = angle(Math.max(...w)), out = (th: number, t: number) => H.outside(t, 0, th);
  assert.ok(out(tip, f.burnTime + 60) > out(gap, f.burnTime + 60) + 5, `${out(tip, f.burnTime + 60)} and ${out(gap, f.burnTime + 60)}`);
  // the case keeps heating after the burn: heat soaks through the rubber
  assert.ok(out(tip, f.burnTime + 60) > out(tip, f.burnTime) + 5);
  assert.ok(H.char > 0 && H.char < D.insulation, `char ${H.char}`);
});

test('the nozzle: graphite is hot right through, and the back of the phenolic stays cool in the burn', () => {
  const T = H.nozzleAt(f.burnTime - 1);
  assert.ok(T[0] > 1200 && T[0] < T_FLAME, `throat face ${T[0]}`);
  assert.ok(T[10] > 300, `graphite at 12 mm ${T[10]}`);
  assert.ok(T[DEPTHS + 6] < 60, `phenolic at 7.5 mm ${T[DEPTHS + 6]}`);
  for (const v of H.nozzleAt(f.burnTime + 299)) assert.ok(v >= T_AIR - 0.01 && v < T_FLAME);
});

test('the throat wears at the rate of the nozzle page, and the pressure falls as (D0/D)^(2/(1-n))', () => {
  const none = fire(D, { tempC: 20, wear: 0 }), last = f.frames[f.frames.length - 1];
  assert.equal(none.frames[none.frames.length - 1].throat, D.throatD);
  const wear = (p: number) => 2 * THROAT_WEAR.rate * (p / 7) ** THROAT_WEAR.m; let grown = 0; for (let i = 1; i < f.frames.length; i++) grown += ((wear(f.frames[i].p) + wear(f.frames[i - 1].p)) / 2) * (f.frames[i].t - f.frames[i - 1].t);
  near(last.throat - D.throatD, grown, 5e-3); // the firing takes the mean over each step, and the last one ends at no pressure
  // at the same web the law of the page holds, but for the little that the flow along the port changes with the throat
  const y = 25, at = (q: typeof f) => { const i = q.frames.findIndex((v) => v.y >= y), a = q.frames[i - 1], b = q.frames[i], k = (y - a.y) / (b.y - a.y); return { p: a.p + k * (b.p - a.p), throat: a.throat + k * (b.throat - a.throat) }; };
  const [a, b] = [0.1, 0].map((w) => at(fire(D, { tempC: 20, wear: w, erosion: 0 }))); near(a.p / b.p, (D.throatD / a.throat) ** (2 / (1 - P.n)), 1e-3);
  assert.ok(f.burnTime > none.burnTime && f.peak < none.peak);
});

test('a surface that wears away at a steady rate follows the moving-boundary solution', () => {
  const v = 0.1, te = 8, n = 120, t0 = 60, times = Array.from({ length: 401 }, (_, i) => te * (i / 400) ** 1.6), T = wall([{ m: RUBBER, t: 9.6 }], times, () => 1e7, t0, n, 0, T_FLAME, () => v)[400], dx = (9.6 - v * te) / n;
  for (const i of [6, 12, 24, 36]) near(T[i], t0 + (T_FLAME - t0) * thetaMoving((i * dx) / 1000, te, v / 1000, RUBBER.k / (RUBBER.rho * RUBBER.cp)), 0.004, `${i * dx} mm`);
  // with no heat a warm wall stays as it is, however fast the surface goes
  const still = wall([{ m: RUBBER, t: 5 }, { m: STEEL, t: 1 }], times, () => 1e-9, T_AIR, 40, 0, T_AIR, () => 0.4)[400]; for (const q of still) near(q, T_AIR, 1e-6);
});
test('the wear of the insulation is that of the material library', () => { for (const s of Object.values(INSULATION)) assert.equal(s.erosion, (MATERIALS.find((m) => m.name === s.lib) as { erosion?: number }).erosion, s.name); });

const hold = (d: MotorDesign, tempC = 60) => fire(d, { tempC, holds: true }, burnBackOf(d)), peaks = (d: MotorDesign, tempC = 60, fine = 1) => bondOf(d, hold(d, tempC), metalOf(d).heat, fine);
const round = setPort(SANDBOX, 'circular'), pieces = setField(setField(setField(round, 'segments', 3, true), 'ends', 2, true), 'throatD', 40, true), oneEnd = setField(SANDBOX, 'ends', 1, true);

test('the motor starts at the temperature that it was conditioned to: a hot day gives a hotter case', () => {
  for (const d of [D, round, pieces]) { const [c, n, h] = [-40, 20, 60].map((t) => peaks(d, t)); for (const at of ['tube', 'ends'] as const) assert.ok(c[at].peak + 15 < n[at].peak && n[at].peak + 10 < h[at].peak, `${at} ${c[at].peak} ${n[at].peak} ${h[at].peak}`); }
  const cold = fire(D, { tempC: -40 }), q = heatOf(D, cold, [{ ratio: 1, layers: [{ m: GRAPHITE, t: 40 }] }]); assert.equal(cold.tempC, -40); for (const v of [...q.rowsAt(0), ...q.nozzleAt(0)]) near(v, -40, 1e-9); near(q.outside(0, 100, 1), -40, 1e-9);
  // long after the burn everything comes back to the outside air, not to the start
  assert.ok(q.outside(cold.burnTime + 290, 0, 0) > 0);
  // the contract judges the hottest firing, and says so
  const line = review(D).checks.find((c) => c.key === 'heat')!; assert.ok(line.pass); assert.equal(line.value, `${peaks(D).peak.toFixed(0)} °C`); assert.match(line.working[0], /\+60 °C/); assert.match(line.working[0], /behind the charge|at the ends/);
});

test('more insulation never reads hotter, and the grid is within 2 °C of a much finer one', () => {
  for (const [d0, mat] of [[D, 'd6ac'], [D, 'titanium'], [pieces, 'titanium']] as const) {
    let last = [Infinity, Infinity]; for (let i = 0; i <= 60; i++) { const b = peaks({ ...choose(d0, 'caseMat', mat), wall: 1, insulation: +(2 + i * 0.1).toFixed(1) }), now = [b.tube.peak, b.ends.peak]; now.forEach((v, j) => assert.ok(v <= last[j] + 1e-3, `${mat} ${2 + i * 0.1} mm ${last[j]} to ${v}`)); last = now; }
    for (const t of [2, 4.8]) for (const wall of [1, 2.5]) { const d = { ...choose(d0, 'caseMat', mat), wall, insulation: t }, a = peaks(d), b = peaks(d, 60, 4); assert.ok(Math.abs(a.tube.peak - b.tube.peak) < 2 && Math.abs(a.ends.peak - b.ends.peak) < 2, `${mat} ${t} ${wall}: ${a.tube.peak} ${b.tube.peak}, ${a.ends.peak} ${b.ends.peak}`); }
  }
});

test('the panel, the results and the contract use one solution', () => {
  for (const d of [D, round, pieces, oneEnd]) { const g = hold(d, 20), a = heatOf(d, g, [], metalOf(d).heat), b = bondOf(d, g, metalOf(d).heat); assert.deepEqual(a.bond, b); assert.equal(a.bondPeak, bondPeakOf(d, g, metalOf(d).heat)); assert.equal(a.bondPeak, Math.max(b.tube.peak, b.ends.peak)); }
});

test('a round bore warms its case too: the last of the charge does not go everywhere at once, and the chamber takes a moment to empty', () => {
  const g = hold(round, 20), gas = gasIn(round, g); assert.ok(gas.off > g.burnTime + 0.05 && gas.off < g.burnTime + 1.5, `${gas.off - g.burnTime} s`); assert.ok(LATE * g.burnTime < 0.3); near(gas.p(g.burnTime * 0.5), g.frames.find((q) => q.t >= g.burnTime * 0.5)!.p, 0.02);
  const v = [0.5, 1.6, 2.5, 4].map((t) => peaks({ ...round, insulation: t, endInsulation: 9.6 }, 20).tube.peak); assert.ok(v[0] > 60 && v[3] > 30, String(v)); for (let i = 1; i < 4; i++) assert.ok(v[i] < v[i - 1] - 3, String(v));
});

test('at the ends nothing covers the insulation, so the same thickness is far hotter there, and it wears more', () => {
  const b = peaks({ ...D, endInsulation: D.insulation }), n = peaks(D); assert.ok(b.ends.peak > b.tube.peak + 60 && b.at === 'ends', JSON.stringify(b)); assert.ok(b.ends.worn > 4 * b.tube.worn && b.ends.char > b.ends.worn); assert.equal(endInsulOf(D), 2 * D.insulation); assert.ok(n.peak <= caseLimit(D));
  // the peak of a thick piece comes later than five minutes after the burn, and is still found
  const deep = { ...D, insulation: 14, endInsulation: 28 }, late = heatOf(deep, hold(deep, 20), []), top = late.bond.ends.peak; assert.ok(top > 28 && top < n.ends.peak, String(top)); assert.ok(late.outside(late.end + 300, -470, 0) < top - 1);
  near(peaks(deep).ends.peak, 60, 1e-6); // a warm case behind 28 mm only cools: the heat of the burn comes later than the cool air
  // when the motor bursts early, only the bare places have been hot
  const g = fire({ ...D, uts: 700 }, { tempC: 20 }); assert.ok(g.burst); const e = bondOf(D, g); near(e.tube.peak, 20, 1e-6); assert.ok(e.ends.peak > 40);
});

test('gaps and burning ends make hot bands on the outside of the case, as hot as the panel says', () => {
  const s = segmentsOf(pieces), g = hold(pieces, 20), h = heatOf(pieces, g, []), L = pieces.grainLength / 2, gap = -L + s.each + s.gap / 2, mid = -L + s.each / 2, most = (x: number, th = 1) => { let m = 0; for (let t = 0; t < 250; t += 5) m = Math.max(m, h.outside(t, x, th)); return m; };
  assert.ok(most(gap) > most(mid) + 100, `${most(gap)} over the gap, ${most(mid)} over the middle of a segment`); assert.ok(most(gap) > 0.75 * h.bond.tube.peak); for (const th of [0, 2, 5]) near(most(gap, th), most(gap), 1e-9); // the outside, 1.2 mm of steel further, a little cooler
  const a = most(gap + s.gap / 2 + 15), b = most(gap + s.gap / 2 + 35); assert.ok(most(gap) > a && a > b, `${a} ${b}`); // the flame eats along the segment, so the heat fades with the distance
  const e = heatOf(oneEnd, hold(oneEnd, 20), []), T = (x: number) => e.outside(60, x, Math.PI / 6); assert.ok(T(L - 5) > T(0) + 80); near(T(-L + 5), T(0), 0.02); // only the aft face burns
  // the front dome shows the thicker insulation that is bare from ignition, and the part inside the closure stays cool
  const k = heatOf(D, f, [], STEEL), rows = k.rowsAt(60); near(k.outside(60, -L - 20, 0), rows[RUNS * DEPTHS + DEPTHS - 1], 1e-5); near(k.outside(60, L + 40, 0), T_AIR, 1e-3); assert.equal(rows.length, ROWS * DEPTHS);
});

test('the thickness at the ends is a field of the design', () => {
  assert.equal(getField(D, 'endInsulation'), 9.6); const d = setField(D, 'endInsulation', 12); assert.equal(d.endInsulation, 12); assert.equal(endInsulOf(setField(D, 'insulation', 4)), 8); assert.equal(endInsulOf(setField(d, 'insulation', 4)), 12);
  assert.equal(readDesign(JSON.parse(JSON.stringify(d)))!.endInsulation, 12); assert.equal(readDesign(JSON.parse(JSON.stringify(D)))!.endInsulation, undefined); assert.equal(readDesign({ ...D, endInsulation: 'x' as unknown as number })!.endInsulation, undefined); assert.equal(readDesign({ ...D, endInsulation: 1e9 })!.endInsulation, 28);
  assert.deepEqual(toContract(d).design, d); near(setField(d, 'caseOd', 100, true).endInsulation!, 6, 1e-9); assert.equal(setField(D, 'caseOd', 100, true).endInsulation, undefined);
  assert.deepEqual(fieldsOf(D, false).filter((q) => q.part === 'insulation').map((q) => q.key), ['insulation', 'endInsulation']);
});

test('random motors and the extremes of the sandbox give finite temperatures between the air and the flame', () => {
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, all: MotorDesign[] = Array.from({ length: 40 }, () => randomDesign(r));
  for (const od of [40, 600]) for (const end of [0, 1]) { let d: MotorDesign = setField(SANDBOX, 'caseOd', od, true); for (const q of fieldsOf(d, true)) if (q.part === 'insulation' || q.key === 'wall') d = setField(d, q.key, end ? 1e6 : 0, true); all.push(d); }
  assert.ok(new Set(all.map((d) => (endInsulOf(d) / d.insulation).toFixed(2))).size > 10);
  for (const d of all) for (const t of [-40, 60]) { const b = bondOf(d, fire(d, { tempC: t }, burnBackOf(d)), metalOf(d).heat); for (const q of [b.tube, b.ends]) assert.ok(q.peak >= Math.min(t, T_AIR) - 0.01 && q.peak < 3600 && q.char >= q.worn && q.worn >= 0, JSON.stringify([d, t, b])); }
});
