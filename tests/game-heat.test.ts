import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { erfc, thetaMoving } from '../src/lib/insulation.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { solve } from '../src/lib/thermal.ts';
import { CONTRACT, SANDBOX, burnBackOf, caseLimit, choose, fieldsOf, getField, randomDesign, readDesign, review, setField, setPort, toContract } from '../src/lib/game/contract.ts';
import { CASE_METALS, INSULATION, PROPELLANTS, isGame, type Solid } from '../src/lib/game/stock.ts';
import { nozzlePath, nozzleStations } from '../src/lib/game/outline.ts';
import { GLOW, areaRatio, heatRatio, wallHeat } from '../src/lib/nozzle.ts';
import { emissivity, surfaceOf } from '../src/lib/game/radiate.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { stream } from '../src/lib/game/make.ts';
import { randomMotor } from '../src/lib/game/options.ts';
import { LOOK_MOTOR as D, caseRi, endInsulOf, fire, grainOd, insulOf, liningOd, metalOf, propOf, segmentsOf, turnOf, GAME_PROPELLANT as P, type MotorDesign } from '../src/lib/game/motor.ts';
import { ALLOY, ANGLES, DEPTHS, GRAPHITE, LATE, PHENOLIC, ROWS, RUBBER, RUNS, STATIONS, STEEL, T_AIR, T_FLAME, bartz, bondOf, bondPeakOf, cloudOf, endsRun, gasIn, gasTemp, glowOn, heatOf, throatMetal, wall, webToCase, type Trace } from '../src/lib/game/heat.ts';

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

test('the throat of the pictures is the wall of the throat, and the pressure falls as (D0/D)^(2/(1-n))', () => {
  const none = fire(D, { tempC: 20, wear: 0 }), last = f.frames[f.frames.length - 1];
  assert.equal(none.frames[none.frames.length - 1].throat, D.throatD);
  const l = f.throat!, end = l.t.length - 1; let grown = 0; for (let i = 1; i <= end; i++) grown += ((l.rate[i] + l.rate[i - 1]) / 2) * (l.t[i] - l.t[i - 1]);
  near(l.lost[end], grown, 0.02); near(last.throat - D.throatD, 2 * (l.lost[end] - l.dep[end]), 1e-6); // the rates of its wall, added up
  // at the same web the law of the page holds, but for the little that the flow along the port changes with the throat
  const y = 25, at = (q: typeof f) => { const i = q.frames.findIndex((v) => v.y >= y), a = q.frames[i - 1], b = q.frames[i], k = (y - a.y) / (b.y - a.y); return { p: a.p + k * (b.p - a.p), throat: a.throat + k * (b.throat - a.throat) }; };
  const [a, b] = [1, 0].map((w) => at(fire(D, { tempC: 20, wear: w, erosion: 0, off: ['combustion'] }))); near(a.p / b.p, (D.throatD / a.throat) ** (2 / (1 - P.n)), 1e-3);
  assert.ok(f.burnTime > none.burnTime && f.peak < none.peak);
});

test('a surface that wears away at a steady rate follows the moving-boundary solution', () => {
  const v = 0.1, te = 8, n = 120, t0 = 60, times = Array.from({ length: 401 }, (_, i) => te * (i / 400) ** 1.6), T = wall([{ m: RUBBER, t: 9.6 }], times, () => 1e7, t0, n, 0, T_FLAME, () => v)[400], dx = (9.6 - v * te) / n;
  for (const i of [6, 12, 24, 36]) near(T[i], t0 + (T_FLAME - t0) * thetaMoving((i * dx) / 1000, te, v / 1000, RUBBER.k / (RUBBER.rho * RUBBER.cp)), 0.004, `${i * dx} mm`);
  // with no heat a warm wall stays as it is, however fast the surface goes
  const still = wall([{ m: RUBBER, t: 5 }, { m: STEEL, t: 1 }], times, () => 1e-9, T_AIR, 40, 0, T_AIR, () => 0.4)[400]; for (const q of still) near(q, T_AIR, 1e-6);
});
test('the wear of the insulation is that of the material library', () => { for (const s of Object.values(INSULATION)) { const is = (MATERIALS.find((m) => m.name === s.lib) as { erosion?: number }).erosion; if (is === undefined) assert.ok(isGame(s, 'erosion') && s.erosion > 0.15, s.name); /* the library has none for the two light ones: they wear faster than every rubber */ else assert.equal(s.erosion, is, s.name); } });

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
  near(peaks({ ...deep, paint: 'white' }).ends.peak, 60, 1e-6); near(peaks(deep).ends.peak, 62.6, 0.02); // a warm painted case behind 28 mm only cools: the heat of the burn comes later than the cool air. Bare metal keeps its own heat longer and passes 60 °C a little, 24 minutes later: 62.6 °C from the solver of second.ts
  // when the motor bursts early, only the bare places have been hot
  const g = fire({ ...D, uts: 700 }, { tempC: 20 }); assert.ok(g.burst); const e = bondOf(D, g); near(e.tube.peak, 20, 1e-6); assert.ok(e.ends.peak > 40);
});

/** The heat behind the cloud of a motor against that behind a cloud of 0.8, for a film of the flow alone: by hand, for a wall at 1,500 K. */
function glowIn(d: MotorDesign, g: ReturnType<typeof fire>) {
  const Q = propOf(d); let a = 0, b = 0; g.frames.forEach((q, i) => { if (!i) return; const w = g.frames[i - 1], I = ((q.p + w.p) / 2) * (q.t - w.t); a += I; b += (I * (q.p + w.p)) / 2; });
  const e = 1 - Math.exp(-3.47 * (Q.ash + 0.1) * (b / a) * (liningOd(d) / 1000)), R = (5.67e-8 * (Q.tFlame ** 4 - 1500 ** 4)) / (Q.tFlame - 1500); return (h: number) => (h > 0 ? (h + e * R) / (h + 0.8 * R) : 1);
}

test('the glow of the gas: the sample motor stays as it was, a clean gas in a small chamber gives less heat, a smoky one in a wide chamber more', () => {
  // what the monograph says (NASA SP-8093, pp. 34 and 35): 0.2 in small motors with many particles below 2 MPa, and nearly 1 in large ones at a high pressure
  const big = setField(D, 'caseOd', 400, true), small = setField(D, 'caseOd', 60, true), ofSample = glowOn(D, f); near(ofSample.e, GLOW, 0.01); near(ofSample.times, 1, 0.005); assert.ok(cloudOf(0.4, 2, 50) < 0.2 && cloudOf(0.4, 2, 50) > 0.1); assert.ok(cloudOf(0.28, 7, 500) > 0.97);
  // a clean gas glows a little too, and every part of what the light passes counts the same
  assert.ok(cloudOf(0, 6.5, 188) > 0.3 && cloudOf(0, 6.5, 188) < 0.4); near(cloudOf(0.28, 6, 100), cloudOf(0.28, 3, 200), 1e-9); near(cloudOf(0.3, 3, 100), cloudOf(0.1, 6, 100), 1e-9);
  // the glow is 2 to 3 times the heat of the flow in the chamber of the sample motor, as measured (p. 35), and the factor is that of the nozzle page, which adds the two up
  const ratio = (liningOd(D) / D.throatD) ** 2, w = (p: number, emissivity?: number) => wallHeat({ pc: p, dt: D.throatD, gas: P, tw: 1500, emissivity }, ratio, false); for (const p of [6, 7]) assert.ok(w(p).glow / w(p).flow > 2 && w(p).glow / w(p).flow < 3, `${p} MPa`);
  const ash = PROPELLANTS.a.ash, of = (d: MotorDesign, share: number) => { PROPELLANTS.a.ash = share; try { return { ...glowOn(d, hold(d, 20)), bond: peaks(d, 20) }; } finally { PROPELLANTS.a.ash = ash; } }, clean = of(D, 0.004), smoky = of(D, 0.4), q = hold(D, 20).peak; assert.ok(q > 6 && q < 9); near(clean.times, w(6.5, clean.e).total / w(6.5).total, 0.05); near(smoky.times, w(6.5, smoky.e).total / w(6.5).total, 0.05);
  // so the case behind the same insulation is cooler or hotter, everywhere, and the wear goes with the heat
  const now = of(D, ash); near(now.bond.peak, peaks(D, 20).peak, 1e-9); for (const [at, less, more] of [['tube', 20, 3], ['ends', 4, 0.2]] as const) { assert.ok(clean.bond[at].peak < now.bond[at].peak - less && smoky.bond[at].peak > now.bond[at].peak + more, `${at} ${clean.bond[at].peak} ${now.bond[at].peak} ${smoky.bond[at].peak}`); assert.ok(clean.bond[at].worn < 0.8 * now.bond[at].worn && smoky.bond[at].worn > now.bond[at].worn); }
  // the same drawing in two sizes: the small one gets less heat for its film, and the big one more
  assert.ok(of(small, 0.004).times < 0.6 && glowOn(small, hold(small, 20)).times < 0.7 && glowOn(big, hold(big, 20)).times > 1.1 && of(big, 0.4).times > 1.15);
  // the page says so in plain words where it explains the heat, with the numbers of this motor
  const say = (d: MotorDesign) => review(d).checks.find((c) => c.key === 'heat')!.working.join(' '); assert.match(say(CONTRACT.rival.design), /a clean propellant in a small chamber needs less insulation than a smoky one in a big chamber/); assert.match(say(small), /the gas glows [2-5]\d% as brightly as it could \(its emissivity\)\. In the sample motor that is 80%\. So for each degree between the gas and the surface of the insulation behind the charge, \d\d% less heat gets across here\. The case feels less of that difference.*That is an assumption: it is known for the flow alone/); assert.match(say(big), /[12]\d% more heat gets across here/);
});

test('in the nozzle the glow counts only where the gas is slow: in front of the throat, below about Mach 0.8', () => {
  const layers = () => [{ m: GRAPHITE, t: 40 }], ratios = [8, 3, 1.3, 1.02, 1, 1.3, 8], stations = ratios.map((ratio, i) => ({ ratio, layers: layers(), before: i < 4, throat: i === 4 })), ash = PROPELLANTS.a.ash, bore = (share: number) => { PROPELLANTS.a.ash = share; try { const h = heatOf(D, f, stations), rows = h.nozzleAt(h.end); return ratios.map((_, i) => rows[i * DEPTHS]); } finally { PROPELLANTS.a.ash = ash; } };
  const now = bore(ash), clean = bore(0.004), less = now.map((v, i) => v - clean[i]); assert.ok(less[0] > 100 && less[1] > 100 && less[2] > 100, String(less)); assert.ok(less[3] > 1 && less[3] < less[2] / 2, `it fades out round Mach 0.8: ${less}`); for (const i of [4, 5, 6]) assert.equal(less[i], 0, `at the throat and behind it: ${less}`);
  const real = nozzleStations(D); assert.ok(real[0].before && !real[real.length - 1].before && real.filter((q) => q.throat).every((q) => !q.before)); near(areaRatio(0.8, P.gamma), 1.038, 0.01);
});

test('the nozzle end is a place of its own: the gas is faster there, so it gives more heat and wears more away', () => {
  for (const d of [D, round, pieces, CONTRACT.rival.design]) for (const tempC of [20, 60]) {
    const g = hold(d, tempC), m = metalOf(d).heat, b = bondOf(d, g, m), aft = b.ends.aft ? b.ends : b.ends.other!, front = b.ends.aft ? b.ends.other! : b.ends, bore = caseRi(d) - endInsulOf(d), k = (bore / turnOf(d)) ** 1.8, glow = glowIn(d, g); assert.ok(b.ends.peak >= b.ends.other!.peak && k > 1.05 && k < 1.6, String(k)); near(aft.worn, k * front.worn, 0.02, 'wear'); assert.ok(aft.char > front.char && Math.abs(aft.peak - front.peak) < 8);
    // the front stays what it was: the film of the whole bore, on a wall that wears at the rate of the insulation. And a wall of its own, with the film and the wear times k, gives the nozzle end
    const gas = gasIn(d, g), times = Array.from({ length: 4001 }, (_, i) => (i < 2000 ? (gas.end * i) / 2000 : gas.end + 300 * ((i - 2000) / 2000) ** 2)), P0 = propOf(d), h0 = bartz(1, d.throatD, P0) * heatRatio((2 * bore / d.throatD) ** 2), own = (x: number) => { const t = endInsulOf(d), rows = wall([{ m: insulOf(d).heat, t }, { m, t: d.wall }], times, (q) => x * h0 * gas.p(q) ** 0.8 * glow(x * h0 * gas.p(q) ** 0.8), tempC, 120, emissivity(surfaceOf(d, 'case'), 'camera'), P0.tFlame - 273, (q) => x * insulOf(d).erosion * (gas.p(q) / 7) ** 0.8 * glow(x * h0 * gas.p(q) ** 0.8)); return Math.max(...rows.map((r) => r[120])); };
    near(front.peak, own(1), 0.012, 'front'); near(aft.peak, own(k), 0.012, 'nozzle end');
  }
  // the picture has them apart too, on the outside of the case
  const at = (x: number) => H.outside(H.end + 120, x, 0); assert.ok(Math.abs(at(-470) - at(470)) > 0.05, `${at(-470)} ${at(470)}`);
});

test('the insulation at the nozzle end can have a thickness of its own, and goes with the ends until it does', () => {
  const own = setField(D, 'aftInsulation', 14, true), a = peaks(D), b = peaks(own), aft = (q: typeof a) => (q.ends.aft ? q.ends : q.ends.other!), front = (q: typeof a) => (q.ends.aft ? q.ends.other! : q.ends); assert.equal(own.aftInsulation, 14); assert.ok(aft(b).peak < aft(a).peak - 20); near(front(b).peak, front(a).peak, 1e-3); near(b.tube.peak, a.tube.peak, 1e-3);
  assert.equal(getField(D, 'aftInsulation'), getField(D, 'endInsulation')); assert.equal(getField(setField(D, 'endInsulation', 12, true), 'aftInsulation'), 12); assert.equal(getField(setField(own, 'endInsulation', 12, true), 'aftInsulation'), 14);
  const back = setField(own, 'aftInsulation', endInsulOf(D), true); assert.ok(!('aftInsulation' in back)); assert.deepEqual(readDesign(JSON.parse(JSON.stringify(own))), readDesign({ ...JSON.parse(JSON.stringify(D)), aftInsulation: 14 })); assert.equal(readDesign(JSON.parse(JSON.stringify(own)))!.aftInsulation, 14); assert.ok(!('aftInsulation' in readDesign(JSON.parse(JSON.stringify(D)))!));
  const big = setField(own, 'caseOd', 300, true); assert.equal(big.aftInsulation, 21); assert.ok(massOf(own, 10).total > massOf(D, 10).total + 0.05); // rubber weighs something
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
  assert.deepEqual(fieldsOf(D, false).filter((q) => q.part === 'insulation').map((q) => q.key), ['insulation', 'endInsulation', 'aftInsulation']); // the last came with version 7: without a value of its own it is that of the ends
});

test('random motors and the extremes of the sandbox give finite temperatures between the air and the flame', () => {
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, all: MotorDesign[] = Array.from({ length: 40 }, () => randomDesign(r));
  for (const od of [40, 600]) for (const end of [0, 1]) { let d: MotorDesign = setField(SANDBOX, 'caseOd', od, true); for (const q of fieldsOf(d, true)) if (q.part === 'insulation' || q.key === 'wall') d = setField(d, q.key, end ? 1e6 : 0, true); all.push(d); }
  assert.ok(new Set(all.map((d) => (endInsulOf(d) / d.insulation).toFixed(2))).size > 10);
  for (const d of all) for (const t of [-40, 60]) { const b = bondOf(d, fire(d, { tempC: t }, burnBackOf(d)), metalOf(d).heat); for (const q of [b.tube, b.ends]) assert.ok(q.peak >= Math.min(t, T_AIR) - 0.01 && q.peak < 3600 && q.char >= q.worn && q.worn >= 0, JSON.stringify([d, t, b])); }
});

// ---- the wall round the throat is a ring ----
/** Times that end a step at `te`: short steps after the flame comes and after it goes. */
const span = (te: number, last: number, n: number) => [0, ...Array.from({ length: n }, (_, i) => te * ((i + 1) / n) ** 1.5), ...Array.from({ length: n }, (_, i) => te + (last - te) * ((i + 1) / n) ** 2.2)];
const THROAT = [{ m: GRAPHITE, t: 23.4, n: 48 }, { m: PHENOLIC, t: 7, n: 28 }, { m: ALLOY, t: 25, n: 25 }];

test('no temperature that a picture shows inside the wall is below the start or above the gas, however fast the surface wears away', () => {
  // cork wears fast and conducts little: before this was mended these read down to 455 °C below zero inside the insulation, while the case was right
  const cork = (caseOd: number, endInsulation: number) => { const d = choose(setField(D, 'caseOd', caseOd, true, true), 'insul', 'cork'); return { ...d, endInsulation }; }, motors: [MotorDesign, string][] = [[cork(200, 14), 'sample'], [cork(270, 15.5), '270 mm'], [cork(200, 3), 'thin'], [{ ...D, endInsulation: 9 }, 'rubber']];
  for (const [d, name] of motors) for (const t of [-40, 60]) {
    const f = fire(d, { tempC: t, holds: true }), h = heatOf(d, f, nozzleStations(d), metalOf(d).heat), low = Math.min(t, T_AIR), top = propOf(d).tFlame - 273; let inside = 0;
    for (const at of [0.05, 0.2, 0.5, 0.8, 1, 1.05, 1.3, 2, 5, 20, 60]) { const T = h.rowsAt(at * h.end); assert.equal(T.length, ROWS * DEPTHS); for (let i = 0; i < T.length; i++) { assert.ok(T[i] > low - 0.01 && T[i] < top + 0.01, `${name} from ${t} °C, at ${at} of the burn, row ${Math.floor(i / DEPTHS)}, depth ${i % DEPTHS}: ${T[i]} °C`); inside++; } }
    const run = endsRun(d, f, metalOf(d).heat); if (t > T_AIR) /* the air warms a cold case from outside */ run.times.forEach((s, k) => { if (s > h.end) return; const q = run.rows[k]; for (let i = 1; i < DEPTHS; i++) assert.ok(q[i] <= q[i - 1] + 0.01, `${name} from ${t} °C, ${s} s: hotter at depth ${i} than nearer to the gas`); }); assert.ok(inside > 1000);
  }
});

test('behind thick cork a short burn chars as deep as on a grid eight times as fine: its hot skin is thinner than a cell of the usual grid', () => {
  let short = 0; for (const i of [55, 100, 191, 212, 3, 11]) {
    const d: MotorDesign = { ...randomMotor(stream(i, 4242)), insul: 'cork' }, q = fire(d, { tempC: i % 2 ? 60 : -40, holds: true }), metal = metalOf(d).heat, a = bondOf(d, q, metal), b = bondOf(d, q, metal, 8); if (q.burnTime < 1) short++;
    for (const at of ['tube', 'ends'] as const) assert.ok(Math.abs(a[at].char - b[at].char) < 0.16, `${i} ${at}, ${q.burnTime} s: ${a[at].char} mm against ${b[at].char}`);
  }
  assert.ok(short >= 3);
});

test('a ring in a steady state has the logarithmic profile of the textbook, and a flat wall the straight one', () => {
  const h = 800, rows = wall([{ m: GRAPHITE, t: 20, n: 40 }, { m: PHENOLIC, t: 10, n: 40 }], [0, 1e5, 1e6, 1e8], () => h, T_AIR, 48, 0, T_FLAME, () => 0, 15), last = rows[3]; // no radiation, so the outside has 12 W/m²K
  const [r0, r1, r2] = [0.015, 0.035, 0.045], q = (T_FLAME - T_AIR) / (1 / h + (r0 * Math.log(r1 / r0)) / GRAPHITE.k + (r0 * Math.log(r2 / r1)) / PHENOLIC.k + r0 / (r2 * 12)), face = T_FLAME - q / h; // per m² of bore
  for (const i of [0, 10, 40]) near(last[i], face - (q * r0 * Math.log((r0 + i * 0.0005) / r0)) / GRAPHITE.k, 1e-5, `node ${i}`); near(last[80], T_AIR + (q * r0) / (r2 * 12), 1e-4);
  const flat = wall([{ m: GRAPHITE, t: 20, n: 40 }], [0, 1e5, 1e6, 1e8], () => h, T_AIR, 48, 0)[3]; near(flat[0] - flat[20], flat[20] - flat[40], 1e-3); assert.ok(last[0] < flat[0]); // the ring loses more outside than it takes in on the same bore
});

test('in a ring no heat is lost: what goes in at the bore is stored or goes out at the back', () => {
  for (const r0 of [0, 21.5, 5]) {
    const times = span(8, 600, 150), of = (t: number) => (t < 8 ? 15000 : 0), rows = wall(THROAT, times, of, T_AIR, 48, 0.85, T_FLAME, () => 0, r0), area = (x: number) => (r0 ? (r0 + x) / r0 : 1), end = rows[rows.length - 1]; let into = 0, out = 0, stored = 0, i = 0, x = 0;
    for (let s = 1; s < times.length; s++) { const dt = times[s] - times[s - 1], hot = of((times[s] + times[s - 1]) / 2), back = rows[s - 1][101] + 273, air = T_AIR + 273; into += dt * (hot ? hot * (T_FLAME - rows[s][0]) : 5 * (T_AIR - rows[s][0])); out += dt * area(55.4) * (12 + 0.85 * 5.67e-8 * (back ** 2 + air ** 2) * (back + air)) * (rows[s][101] - T_AIR); }
    for (const l of THROAT) for (let q = 0; q < l.n; q++, i++) { const w = l.t / l.n, c = (l.m.rho * l.m.cp * w) / 2000; stored += c * (area(x + w / 4) * (end[i] - T_AIR) + area(x + (3 * w) / 4) * (end[i + 1] - T_AIR)); x += w; }
    near(stored + out, into, 1e-5, `bore ${r0 || 'flat'}`); assert.ok(out > 0.02 * into);
  }
});

test('a very wide ring is a flat wall, and without a radius nothing has changed', () => {
  const times = span(8, 300, 60), of = (t: number) => (t < 8 ? 15000 : 0), at = (r0?: number) => wall(THROAT, times, of, T_AIR, 48, 0.85, T_FLAME, () => 0, r0), flat = at(), wide = at(1e8); assert.deepEqual(at(0), flat); wide.forEach((row, s) => row.forEach((v, i) => assert.ok(Math.abs(v - flat[s][i]) < 0.01)));
  const st = nozzleStations(SANDBOX), g = hold(SANDBOX, 20), T = (q: Partial<(typeof st)[0]>) => heatOf(SANDBOX, g, st.map((v) => ({ ...v, ...q }))).nozzleAt(g.burnTime), plain = heatOf(SANDBOX, g, st.map(({ ratio, layers, before }) => ({ ratio, layers, before }))); assert.equal(plain.behind, null); assert.deepEqual(plain.nozzleAt(g.burnTime), T({ r: 0 })); assert.ok(T({})[8 * DEPTHS + 8] < plain.nozzleAt(g.burnTime)[8 * DEPTHS + 8] - 300);
});

test('the stations of the nozzle know their radius, and one of them is at the throat', () => {
  for (const d of [SANDBOX, D, setField(SANDBOX, 'caseOd', 80, true), choose(SANDBOX, 'insert', 'tungsten')]) {
    const st = nozzleStations(d), { path, throatX, exitX } = nozzlePath(d), x0 = path[0][0]; assert.equal(st.length, STATIONS); assert.equal(st.filter((q) => q.throat).length, 1); const j = st.findIndex((q) => q.throat); assert.equal(j, Math.round(((throatX - x0) / (exitX - x0)) * (STATIONS - 1)));
    for (const q of st) near(q.r!, (d.throatD / 2) * Math.sqrt(q.ratio), 1e-9); near(st[j].r!, d.throatD / 2, 0.01); assert.ok(st[j].layers.length >= 3); // the insert, its sleeve, and the metal of the closure
  }
});

test('as the ring it is, the throat insert is some 400 °C cooler than as a plate, and the metal behind it 130 to 190 °C', () => {
  // an explicit solver of its own, with cells of 0.25 mm and bare aluminium outside (it sends out 0.08 of a black body; with 0.85 the metal read 6 to 23 °C less), gave these: 8 mm deep in the insert when the burn ends and at its hottest, and the hottest metal within 300 s of the burn; plate, then ring
  const small = setField(SANDBOX, 'caseOd', 80, true), rows: [MotorDesign, number, number[], number[]][] = [[SANDBOX, 8, [1898, 1943, 428], [1483, 1558, 236]], [CONTRACT.rival.design, 8, [1933, 1976, 434], [1530, 1598, 245]], [small, 2, [2322, 2560, 507], [2197, 2464, 353]]];
  for (const [d, deep, plate, ring] of rows) { const g = hold(d, 20), st = nozzleStations(d), j = st.findIndex((q) => q.throat); for (const [as, want] of [[st.map((q) => ({ ...q, r: undefined })), plate], [st, ring]] as const) {
    const h = heatOf(d, g, [...as]), v = (deep / 60) * (DEPTHS - 1), i = Math.floor(v), read = (t: number) => { const n = h.nozzleAt(t); return n[j * DEPTHS + i] + (v - i) * (n[j * DEPTHS + i + 1] - n[j * DEPTHS + i]); }; let top = 0, metal = 0; for (let t = 0; t <= h.end + 300; t += 0.5) { top = Math.max(top, read(t)); metal = Math.max(metal, h.behind!.at(t)); }
    near(read(h.end), want[0], 0.012); near(top, want[1], 0.012); near(metal, want[2], 0.012); } }
});

test('the metal behind the throat is read inside the metal, and at its hottest, however late that comes', () => {
  const small = setField(SANDBOX, 'caseOd', 80, true), g = hold(small, 20), st = nozzleStations(small), j = st.findIndex((q) => q.throat), h = heatOf(small, g, st), b = h.behind!, n = h.nozzleAt(h.end), sleeve = st[j].layers.slice(0, -1).reduce((s, l) => s + l.t, 0), k = (sleeve / 60) * (DEPTHS - 1), i = Math.floor(k);
  assert.ok(n[j * DEPTHS + i] > 300 && b.end < 45, `${n[j * DEPTHS + i]} in the sleeve, ${b.end} in the metal`); // between two points of the picture the sleeve would mix in
  near(b.at(h.end), b.end, 1e-6); near(b.at(b.when), b.peak, 2e-3); assert.ok(b.at(1e9) < b.peak && b.at(0) === 20);
  // a large closure is at its hottest long after the pictures end
  const late = throatMetal(SANDBOX, hold(SANDBOX), nozzleStations(SANDBOX))!; assert.ok(late.when > 400 && late.when < 600, String(late.when)); near(late.peak, 285.8, 0.02); near(late.end, 60, 0.02); assert.ok(late.at(308) < late.peak - 8); // 285.8 °C at 576 s from the same second solver
  for (const od of [40, 600]) { const d = setField(SANDBOX, 'caseOd', od, true), t = throatMetal(d, hold(d), nozzleStations(d))!; assert.ok(t.when > 5 && t.at(t.when * 3) < t.peak, `${od} mm: ${t.when} s`); }
  assert.deepEqual({ ...heatOf(SANDBOX, hold(SANDBOX), nozzleStations(SANDBOX)).behind!, at: 0 }, { ...late, at: 0 }); assert.equal(throatMetal(SANDBOX, hold(SANDBOX), []), null);
});

test('the case is cold while it works: its temperature when the burn ends, and its hottest moment minutes later', () => {
  const b = peaks(SANDBOX), g = hold(SANDBOX); near(b.tube.end, 59, 0.02); near(b.ends.end, 59, 0.02); near(b.tube.peak, 148.8, 0.01) /* from the solver of second.ts with bare steel outside, as are the next three; 142.4 at 116 s if it sent out 0.85 of a black body */; near(b.tube.when, 128, 0.02); near(b.ends.peak, 136.6, 0.01); near(b.ends.when, 306, 0.02);
  const h = heatOf(SANDBOX, g, []), T = (t: number) => h.outside(t, 0, 0); assert.ok(T(b.tube.when) > T(b.tube.when - 60) && T(b.tube.when) > T(b.tube.when + 60)); // T1 of the page sees the same moment
  for (const at of ['tube', 'ends'] as const) near(peaks(SANDBOX, 60, 4)[at].when, b[at].when, 0.02); const c = peaks(SANDBOX, -40); assert.ok(c.tube.end < -30 && c.tube.when > 100);
  // a warm painted case behind very thick insulation only cools: it was never hotter than at the start
  const deep = peaks({ ...SANDBOX, insulation: 14, endInsulation: 28, paint: 'white' }); assert.equal(deep.ends.when, 0); assert.equal(deep.ends.peak, 60);
});

test('a hottest moment that is only the end of the calculation says so: a cold case that drifts to the air is still rising', () => {
  for (const [od, tempC, tube, ends] of [[200, 60, false, false], [200, -40, false, false], [200, 20, false, false], [300, -40, true, false], [400, -40, true, true], [400, 60, false, false]] as [number, number, boolean, boolean][]) {
    const d = setField(SANDBOX, 'caseOd', od, true), f = fire(d, { tempC, holds: true }, burnBackOf(d)), keep = { tube: { t: [], T: new Float64Array() } as Trace, ends: { t: [], T: new Float64Array() } as Trace }, b = bondOf(d, f, STEEL, 1, keep);
    assert.deepEqual([b.tube.rising, b.ends.rising], [tube, ends], `${od} mm at ${tempC} °C`); for (const at of ['tube', 'ends'] as const) { const { t, T } = keep[at], last = T.length - 1; assert.equal(b[at].rising, T[last] === b[at].peak && b[at].when === t[last]); }
  }
  const throat = (tempC: number, od: number) => { const d = setField(SANDBOX, 'caseOd', od, true); return throatMetal(d, fire(d, { tempC, holds: true }, burnBackOf(d)), nozzleStations(d))!; }; for (const od of [60, 200, 600]) for (const T of [-54, 20, 60]) assert.equal(throat(T, od).rising, false); // the metal behind the throat is followed for long enough in these
});

test('the example of the transient thermal page: the same wall as a plate and as a ring', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/transient-thermal.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' '), times = span(8, 1200, 400), ri = 21.5, ro = ri + 23.4; assert.ok(page.includes('### A ring is not a plate')); assert.ok(page.includes(`has ${((ro ** 2 - ri ** 2) / (2 * ri)).toFixed(0)} mm³ of graphite. A plate has 23 mm³`));
  const of = (r0: number) => { const rows = wall(THROAT, times, (t) => (t < 8 ? 15000 : 0), 20, 48, 0.85, 2800, () => 0, r0), j = times.findIndex((t) => t >= 8 - 1e-9), metal = rows.map((r) => r[48 + 28 + 1]), top = Math.max(...metal), v = (8 / 23.4) * 48, i = Math.floor(v); return { deep: rows[j][i] + (v - i) * (rows[j][i + 1] - rows[j][i]), top, when: times[metal.indexOf(top)] }; }, plate = of(0), ring = of(ri), ten = (v: number) => `${Math.round(v / 10) * 10} °C`;
  assert.ok(page.includes(`| Insert, 8 mm deep, as the gas stops | ${ten(plate.deep)} | ${ten(ring.deep)} |`), `${plate.deep} ${ring.deep}`); assert.ok(page.includes(`| Housing, at its hottest | ${ten(plate.top)} | ${ten(ring.top)} |`), `${plate.top} ${ring.top}`); near(ring.when, 494, 0.03); assert.ok(plate.top - ring.top > 200); assert.ok(Math.abs((ring.when - 8) / 60 - 8) < 0.3);
  const calc = readFileSync(new URL('../src/components/ThermalCalc.astro', import.meta.url), 'utf8'); assert.deepEqual([...calc.matchAll(/<option value="(slab|cylinder|sphere|\w*ring\w*|tube)">/g)].map((m) => m[1]), ['slab', 'cylinder', 'sphere']); assert.ok(page.includes('has plates, solid cylinders and solid spheres, but no rings')); // the page says what its calculator offers
});

test('a wall that wears keeps its energy: the heat that went in is stored, lost outside, or gone with what wore away', () => {
  // the insulation at the end of the sample motor, 9.6 mm and 3 mm of it on the case wall, under the film of its own firing, with the wear of its own pressure; then the same without wear
  const d = D, gas = gasIn(d, fire(d, { tempC: 20, holds: true }, burnBackOf(d))), r = INSULATION[d.insul ?? 'epdm'], m = metalOf(d).heat, film = bartz(1, d.throatD, P) * (((2 * (d.caseOd / 2 - d.wall - endInsulOf(d))) / d.throatD) ** 2) ** -0.9, N = 4000, times = Array.from({ length: N + 1 }, (_, i) => (gas.off * i) / N);
  const balance = (wears: boolean, thick: number, k0 = 80, k1 = 8) => {
    const h = (t: number) => film * gas.p(t) ** 0.8, wear = (t: number) => (wears ? r.erosion * (gas.p(t) / 7) ** 0.8 : 0), rows = wall([{ m: r.heat, t: thick, n: k0 }, { m, t: d.wall, n: k1 }], times, h, 20, 48, 0.85, T_FLAME, wear), L0 = thick / 1000, rc = r.heat.rho * r.heat.cp; let into = 0, out = 0, gone = 0, away = 0;
    for (let s = 1; s <= N; s++) { const dt = times[s] - times[s - 1], mid = (times[s] + times[s - 1]) / 2, hh = h(mid), T = rows[s], back = T[T.length - 1], a = back + 273, b = T_AIR + 273; into += (hh > 0 ? hh * (T_FLAME - T[0]) : 5 * (T_AIR - T[0])) * dt; out += (12 + 0.85 * 5.67e-8 * (a * a + b * b) * (a + b)) * (back - T_AIR) * dt;
      const was = gone; gone = Math.min(0.97 * L0, gone + (hh > 0 ? (wear(mid) / 1000) * dt : 0)); away += rc * (gone - was) * (T[0] - 20); } // what wears away leaves as hot as the surface is
    const T = rows[N], dx0 = (L0 - gone) / k0, dx1 = d.wall / 1000 / k1; let stored = 0; for (let i = 0; i <= k0; i++) stored += rc * dx0 * (i === 0 || i === k0 ? 0.5 : 1) * (T[i] - 20); const curve = m.warm!, cpAt = (v: number) => { let j = 1; while (j < curve.length - 1 && v > curve[j][0]) j++; const [a, b] = [curve[j - 1], curve[j]]; return a[1] + Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))) * (b[1] - a[1]); }, heatTo = (v: number) => { let q = 0; for (let u = 0; u < 200; u++) q += (cpAt(20 + ((v - 20) * (u + 0.5)) / 200) * (v - 20)) / 200; return q; }; // the case: ∫ cp dT
    for (let i = 0; i <= k1; i++) stored += m.rho * dx1 * (i === 0 || i === k1 ? 0.5 : 1) * heatTo(T[k0 + i]);
    return { into, stored, out, away, worn: 1000 * gone, miss: (into - stored - out - away) / into };
  };
  const still = balance(false, endInsulOf(d)), worn = balance(true, endInsulOf(d)), thin = balance(true, 3);
  assert.equal(still.worn, 0); assert.equal(still.away, 0); assert.ok(Math.abs(still.miss) < 2e-4, `without wear ${still.miss}`); near(still.into, 4.52e6, 0.02, 'J/m² into the wall');
  assert.ok(worn.worn > 0.3 && worn.worn < 1.5, `${worn.worn} mm worn`); assert.ok(worn.away > 0.25 * worn.into, 'a good part of the heat leaves with the char'); assert.ok(Math.abs(worn.miss) < 2e-4, `with wear ${worn.miss}`); assert.ok(worn.into > still.into && worn.stored < still.stored, 'a surface that is carried away stays cooler, so more heat goes in and less of it stays');
  assert.ok(Math.abs(thin.miss) < 2e-4, `a thin layer ${thin.miss}`); assert.ok(thin.out > 0 && thin.out > 10 * worn.out, 'through 3 mm some of it reaches the outside');
});

test('a bare metal case sends out little heat, so it gets hotter after the burn than one that is dull, and paint of any colour makes it dull', () => {
  const d: MotorDesign = D, f = fire(d, { tempC: 20, holds: true }, burnBackOf(d)), at = (o: Partial<MotorDesign>, metal = metalOf(d).heat) => bondOf({ ...d, ...o }, f, metal).peak, bare = at({}), rough = at({ make: { route: 'lpbf' } as never }), dull = at({ caseMat: 'carbon' }); // the last with the heat data of the steel: only the surface differs
  assert.ok(bare > rough && rough > dull, `${bare} ${rough} ${dull}`); assert.ok(bare - dull > 3 && bare - dull < 9, `${bare - dull}`); const white = at({ paint: 'white' }); assert.ok(white < bare - 3 && Math.abs(white - dull) < 0.5, `painted ${white}, bare ${bare}`); assert.equal(at({ paint: 'black' }), white, 'its colour does not count'); assert.equal(at({ paint: 'bare' }), bare);
});
test('a case whose heat capacity goes with the temperature: against another program, which carries the enthalpy', () => {
  // 1.25 mm of metal behind so many mm of EPDM, 5 s of gas at 2800 °C and 1500 W/m²K, then still air inside and 12 W/m²K and radiation outside. The other program was written apart from heat.ts: explicit, cell by cell, and the temperature comes out of the enthalpy. °C at the hottest, with the curves of stock.ts
  const REF: [string, number, number][] = [['d6ac', 5, 220.3], ['d6ac', 2.5, 354.2], ['d6ac', 1.5, 456.1], ['d6ac', 1, 535.5], ['titanium', 5, 242.4], ['titanium', 2.5, 416.8], ['titanium', 1.8, 514.8], ['inconel', 5, 225.2], ['inconel', 2.5, 368.1], ['inconel', 1.8, 441.7]];
  const times = [0, ...Array.from({ length: 160 }, (_, i) => 5 * ((i + 1) / 160) ** 1.6), ...Array.from({ length: 216 }, (_, i) => 5 + 295 * ((i + 1) / 216) ** 2.6)], peak = (m: Solid, t: number) => Math.max(...wall([{ m: { k: 0.25, rho: 1100, cp: 2000 }, t, n: 40 }, { m, t: 1.25, n: 6 }], times, (x) => (x < 5 ? 1500 : 0), 20, 48, 0.85, 2800).map((r) => r[40]));
  for (const [k, t, ref] of REF) { const m = CASE_METALS[k].heat, is = peak(m, t); assert.ok(Math.abs(is - ref) < 1.6, `${k} behind ${t} mm: ${is} for ${ref}`); assert.ok(is < peak({ k: m.k, rho: m.rho, cp: m.warm![0][1] }, t), `${k}: the value at 20 °C makes it hotter`); }
  // a flat curve is the same as one number
  const m = CASE_METALS.d6ac.heat, one = { k: m.k, rho: m.rho, cp: 480 }; assert.ok(Math.abs(peak({ ...one, cp: 1, warm: [[0, 480], [900, 480]] }, 2.5) - peak(one, 2.5)) < 1e-3);
});
