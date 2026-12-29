// The wear of the nozzle (src/lib/game/erosion.ts, liner.ts): against firings that NASA has published, at its two limits, for each kind of material, and inside the firings of the game.
// The published firings are named by their report. Of the exhaust only the numbers of its gas count here, and one lumped number for how much carbon it can take, which is an estimate from what the report says of it.
// Run:  node --no-warnings --test tests/game-erosion.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EROSION as K, eroder, gasIndex, paceAt, softer, stepBehind, wearIndex, type Exhaust, type Place } from '../src/lib/game/erosion.ts';
import { CONES, INSERTS, PROPELLANTS, type HotStock } from '../src/lib/game/stock.ts';
import { fire, LOOK_MOTOR, propOf, throatWallOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { linerOf, throatOf } from '../src/lib/game/liner.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { gasProperties, throatFilm } from '../src/lib/nozzle.ts';
import { choose } from '../src/lib/game/contract.ts';

const near = (a: number, b: number, rel: number, why = '') => assert.ok(Math.abs(a / b - 1) <= rel, `${why}: ${a}, expected ${b} within ${100 * rel}%`), inside = (v: number, [lo, hi]: readonly [number, number], why: string) => assert.ok(v >= lo && v <= hi, `${why}: ${v}, expected ${lo} to ${hi}`);
const STEEL = { k: 43, rho: 7850, cp: 460 };
/** A plain nozzle: entrance at 45 degrees, cone at 15. The insert covers A/At up to 1.7 on both sides; the rest is the material of the cone. */
function nozzle(D: number, insert: HotStock, cone: HotStock, o: { tInsert?: number; tCone?: number; inlet?: number; turn?: number; behind?: Place['layers'] } = {}): Place[] {
  const rt = D / 2, tI = o.tInsert ?? Math.max(8, 0.6 * D), tC = o.tCone ?? Math.max(5, 0.25 * D), place = (ratio: number, sup: boolean, throat = false): Place => {
    const r = rt * Math.sqrt(ratio), ins = ratio <= 1.7, m = ins ? insert : cone, xj = (rt * (Math.sqrt(1.7) - 1)) / Math.tan(Math.PI / 12), x = (r - rt) / Math.tan(Math.PI / 12);
    return { ratio, sup, r, throat, angle: throat ? 0 : sup ? 15 : (o.inlet ?? 45), turn: sup && ratio > 2 ? (o.turn ?? 0) : 0, loss: m.loss, step: sup && !ins && softer(insert.loss, cone.loss) ? stepBehind((x - xj) / D) : 1, layers: ins ? [{ m: m.heat, t: tI }, ...(o.behind ?? [{ m: CONES.cphen.heat, t: Math.max(3, 0.14 * D) }]), { m: STEEL, t: Math.max(4, 0.2 * D) }] : [{ m: m.heat, t: tC }, { m: STEEL, t: Math.max(3, 0.1 * D) }] };
  };
  return [4, 2.5, 1.6, 1.2].map((q) => place(q, false)).concat(place(1, false, true), [1.2, 1.6, 2.5, 4, 6].map((q) => place(q, true)));
}
interface Case { name: string; report: string; gas: Exhaust; D: number; insert: HotStock; cone: HotStock; t: number; p(t: number, D: number): number; geo?: Parameters<typeof nozzle>[3]; tc?: Record<number, number> }
const ramp = (p0: number, rise = 0.15) => (t: number) => p0 * Math.min(1, t / rise);
/** A charge of constant burning area: the pressure follows the throat, p ∝ At^(−1/(1−n)). */
const level = (p0: number, D0: number, n: number) => (t: number, D: number) => p0 * Math.min(1, t / 0.15) * (D0 / D) ** (2 / (1 - n));
const run = (c: Case, o: Parameters<typeof eroder>[3] = {}) => {
  const places = nozzle(c.D, c.insert, c.cone, c.geo), it = places.findIndex((q) => q.throat), e = eroder(c.gas, places, c.D, o), dt = Math.min(0.05, c.t / 200); let end = 0, least = c.D, late = 0, n = 0;
  const T: Record<number, number> = {}; for (let t = 0; t < c.t - 1e-9; t += dt) { end = c.p(t + dt / 2, e.throatD()); e.step(dt, end); least = Math.min(least, e.throatD()); if (t > 0.6 * c.t) { late += e.rate[it]; n++; } for (const k of Object.keys(c.tc ?? {})) if (t < +k && t + dt >= +k - 1e-9) T[+k] = e.at(it, 1.27); }
  const at = (ratio: number, sup: boolean) => places.findIndex((q) => q.sup === sup && Math.abs(q.ratio - ratio) < 1e-9); return { e, it, T, lost: e.lost[it], start: e.onset[it], late: late / n, mean: e.lost[it] / c.t, end, thickest: (c.D - least) / 2, inlet: e.lost[at(1.6, false)] / c.t, far: e.lost[at(6, true)] / c.t };
};
const I = INSERTS, C = CONES, cool: Exhaust = { gamma: 1.22, cStar: 1450, tFlame: 2867, ash: 0, ox: 0.2 }, hot: Exhaust = { gamma: 1.16, cStar: 1580, tFlame: 3811, ash: 0.3, ox: 0.08 }, test_: Exhaust = { gamma: 1.19, cStar: 1550, tFlame: 3300, ash: 0.3, ox: 0.11 }, big: Exhaust = { gamma: 1.19, cStar: 1560, tFlame: 3380, ash: 0.3, ox: 0.11 };
const few: Exhaust = { gamma: 1.18, cStar: 1560, tFlame: 3367, ash: 0.3, ox: 0.02 }, F = (v: number) => (v - 32) / 1.8 + 273.15;
// the small motor of NASA TN D-1658 and D-3428: an insert of 30.5 mm outside, on 1.27 mm of zirconia and about 4 mm of resin with fibres. `tc`: what a thermocouple 1.27 mm (0.05 in) behind the throat showed, °F by seconds (fig. 7 of both)
const small = { D: 7.34, t: 28, geo: { tInsert: 11.57, behind: [{ m: { k: 1.5, rho: 5000, cp: 500 }, t: 1.27 }, { m: { k: 0.3, rho: 1500, cp: 1200 }, t: 4 }] } }, thick = { tInsert: 100, tCone: 50 }, large = { tInsert: 100, tCone: 60 }, D3428 = 'NASA TN D-3428, table III';
const FIRED = {
  a: { name: 'graphite, 9 mm, 19 to 14.5 MPa, clean, 4 s', report: 'NTRS 20170005288, fig. 7', gas: { gamma: 1.22, cStar: 1500, tFlame: 2950, ash: 0, ox: 0.2 }, D: 9.05, insert: I.graphite, cone: C.block, t: 4, p: (t: number) => (t < 0.55 ? (19 * t) / 0.55 : 19 - (4.5 * (t - 0.55)) / 3.45), geo: { tInsert: 20 } },
  b: { ...small, name: 'graphite, 7.3 mm, 6.9 MPa falling, cool and clean', report: D3428, gas: cool, insert: I.graphite, cone: C.block, p: level(6.9, 7.34, 0.49), tc: { 2.5: 1450, 5: 1960, 10: 2500, 15: 2630 } },
  bDense: { ...small, name: 'the same, dense graphite', report: D3428, gas: cool, insert: I.fine, cone: C.block, p: level(6.9, 7.34, 0.49) },
  bMoly: { ...small, name: 'the same, molybdenum', report: D3428, gas: cool, insert: I.moly, cone: C.block, p: ramp(6.9), tc: { 2.5: 1380, 5: 1800, 10: 2290, 15: 2540, 19: 2585 } },
  c: { ...small, name: 'graphite, 7.3 mm, hot with many particles', report: D3428, gas: hot, insert: I.graphite, cone: C.block, p: level(6.9, 7.34, 0.49) },
  cDense: { ...small, name: 'the same, dense graphite', report: D3428, gas: hot, insert: I.fine, cone: C.block, p: level(6.9, 7.34, 0.49), tc: { 2.5: 3600 } },
  cTungsten: { ...small, name: 'the same, tungsten', report: D3428, gas: hot, insert: I.tungsten, cone: C.block, p: level(6.9, 7.34, 0.49), tc: { 2.3: 4000 } },
  d: { ...small, name: 'graphite, 7.3 mm, particles and the fewest oxidising gases', report: D3428, gas: few, insert: I.graphite, cone: C.block, p: level(5.72, 7.34, 0.49) },
  dDense: { ...small, name: 'the same, dense graphite', report: D3428, gas: few, insert: I.fine, cone: C.block, p: level(5.72, 7.34, 0.49), tc: { 2.5: 2200, 5: 2900, 8.3: 3430 } },
  dMoly: { ...small, name: 'the same, molybdenum', report: D3428, gas: few, insert: I.moly, cone: C.block, p: level(5.72, 7.34, 0.49), tc: { 2.5: 1460, 5: 1920, 10: 2460, 15: 2850, 20: 3150, 25: 3380 } },
  dTungsten: { ...small, name: 'the same, tungsten', report: D3428, gas: few, insert: I.tungsten, cone: C.block, p: level(5.72, 7.34, 0.49) },
  e: { name: 'carbon phenolic, 44 mm, 3.2 MPa, 33 s', report: 'NASA CR-72641, pp. 17 to 19', gas: test_, D: 44.2, insert: I.cphen, cone: C.cphen, t: 33.2, p: ramp(3.21), geo: thick },
  f: { name: 'silica phenolic, 36 mm, 3.1 MPa, 33 s', report: 'NASA CR-72641, p. 17', gas: test_, D: 35.8, insert: I.moulded, cone: C.sphen, t: 33, p: ramp(3.07), geo: thick },
  g: { ...small, name: 'dense tungsten, 7.3 mm, 6.9 MPa, clean', report: D3428, gas: cool, insert: I.tungsten, cone: C.block, p: ramp(6.9) },
  h: { ...small, name: 'molybdenum, 7.3 mm, 6.9 MPa falling, very hot', report: D3428, gas: hot, insert: I.moly, cone: C.block, p: level(6.9, 7.34, 0.49) },
  i: { name: 'carbon phenolic, 1.80 m, 3.7 MPa, 114 s', report: 'NASA CR-72080, p. 32', gas: big, D: 1800, insert: I.cphen, cone: C.cphen, t: 114, p: ramp(3.67, 1), geo: large },
  j: { name: 'carbon phenolic, 0.77 m, 3.6 MPa, 74 s', report: 'NASA CR-72080, p. 33', gas: big, D: 770, insert: I.cphen, cone: C.cphen, t: 74.4, p: ramp(3.58, 1), geo: large },
  k: { name: 'graphite phenolic, 0.96 m, 3.6 MPa, 109 s', report: 'NASA CR-72080, p. 34', gas: big, D: 958, insert: I.cphen, cone: C.cphen, t: 109.2, p: ramp(3.585, 1), geo: large },
} satisfies Record<string, Case>;
const ran = Object.fromEntries(Object.entries(FIRED).map(([k, c]) => [k, run(c)])) as Record<keyof typeof FIRED, ReturnType<typeof run>>;

// ---- against the published firings ----
test('the published firings: the loss comes out where the reports have it, or as far off as this table says', () => {
  const r = ran, times = (is: number, said: number, most: number, what: string) => inside(is / said, [1 / most, most], `${what}: ${is}, published ${said}; the share`);
  // a, not fitted: starts after 0.5 s, then 0.30 mm/s; 0.92 mm in all
  times(r.a.start, 0.5, 1.25, 'a starts, s'); times(r.a.late, 0.3, 1.25, 'a rate, mm/s'); times(r.a.lost, 0.92, 1.25, 'a lost, mm');
  // b and c: how fast bulk graphite reacts was set to come between a, b and c. Their loss is fast in the first seconds and then nearly stops, and the model has it the other way round: only the totals can be compared
  times(r.b.lost, 0.77, 1.6, 'b lost, mm'); times(r.b.end, 3.2, 1.35, 'b ends at, MPa'); times(r.c.lost, 1.02, 1.6, 'c lost, mm'); times(r.c.end, 2.8, 1.35, 'c ends at, MPa'); times(r.bDense.lost, 0.24, 1.4, 'dense graphite in b, mm'); times(r.cDense.lost, 0.46, 1.25, 'dense graphite in c, mm');
  // d: no loss. The model loses a little. The layer that froze on: 0.04 (bulk) and 0.13 mm (dense graphite), 0.23 to 0.27 on dense metals, and 0.12 to 0.15 on tungsten in c. There from the first seconds to the end; in the model it grows for 15 s and melts when the wall is hot
  inside(r.d.lost, [0, 0.16], 'd lost, mm, published none'); inside(r.d.thickest, [0.04, 0.2], 'd layer, mm'); inside(r.dDense.thickest, [0.1, 0.2], 'on dense graphite'); inside(r.dMoly.thickest, [0.18, 0.27], 'on molybdenum'); inside(r.dTungsten.thickest, [0.18, 0.27], 'on tungsten'); inside(r.cTungsten.thickest, [0.12, 0.15], 'on tungsten in c');
  // e: throat 0.10 to 0.16, entrance 0.06 to 0.15, cone 0.015 to 0.033 mm/s. The supply of gas was fitted to it
  inside(r.e.mean, [0.1, 0.16], 'e throat, mm/s'); inside(r.e.inlet, [0.06, 0.15], 'e entrance'); inside(r.e.far, [0.015, 0.035], 'e cone');
  // f: throat 0.40 to 0.46, entrance 0.42, cone 0.23 mm/s at a place that the report does not say. The heat that takes silica away was fitted to the throat
  inside(r.f.mean, [0.4, 0.46], 'f throat, mm/s'); times(r.f.inlet, 0.42, 1.4, 'f entrance'); inside(r.f.far, [0.07, 0.3], 'f cone');
  // g: 0.09 mm in 13.5 s and 0.13 mm in 28 s; another billet, with loose grains, lost 0.67 mm. Its oxidation was fitted to the good ones
  inside(r.g.lost, [0.09, 0.13], 'g lost, mm');
  // h: 1.24 mm, and none in b. Fitted between the two
  times(r.h.lost, 1.24, 1.75, 'h lost, mm'); inside(r.bMoly.lost, [0, 0.25], 'molybdenum in b, published none'); inside(r.dMoly.lost, [0, 0.1], 'and none in d');
  // i: 0.156 mm/s; j: 0.113 to 0.191 round the throat. The supply was fitted to both. k: 0.130 mm/s, and nothing is fitted to it
  times(r.i.mean, 0.156, 1.15, 'i throat, mm/s'); inside(r.j.mean, [0.113, 0.191], 'j throat, mm/s'); times(r.k.mean, 0.1305, 1.15, 'k throat, mm/s');
});
test('the temperature 1.27 mm behind the throat, against the thermocouples of the small motor', () => {
  const off = (k: 'b' | 'bMoly' | 'cDense' | 'cTungsten' | 'dDense' | 'dMoly') => Object.entries(FIRED[k].tc as Record<number, number>).map(([t, f]) => [+t, ran[k].T[+t] / F(f)] as const);
  for (const [t, q] of off('b')) inside(q, [0.95, 1.05], `graphite in the clean exhaust, ${t} s, share of the measured kelvin`);
  for (const [t, q] of off('bMoly')) inside(q, [0.87, t > 12 ? 1.2 : 1.05], `molybdenum there, ${t} s: too hot at the end, because in so short an insert heat also leaves lengthways`);
  for (const [t, q] of off('dMoly')) inside(q, [0.75, 1.05], `molybdenum in d, ${t} s`); for (const [t, q] of off('dDense')) inside(q, [0.6, 1], `dense graphite in d, ${t} s`);
  // the hottest exhaust: the wall there took three times the heat that the same throat took from the other two, and no film that goes by size and pressure gives both. Left as it is, and said in the plan
  for (const k of ['cDense', 'cTungsten'] as const) for (const [t, q] of off(k)) inside(q, [0.35, 1.05], `${k}, ${t} s: known to be far too cold`);
});
test('the rate hardly knows the size of the throat and goes as the textbook has it with the pressure', () => {
  const rate = (D: number, p: number) => { const e = eroder(test_, [{ ratio: 1, sup: false, r: D / 2, angle: 0, turn: 0, throat: true, loss: I.cphen.loss, layers: [{ m: I.cphen.heat, t: 100 }] }], D); for (let i = 0; i < 400; i++) e.step(0.05, p); return e.rate[0]; };
  inside(rate(1000, 5) / rate(100, 5), [0.8, 1], 'ten times as large'); inside(Math.log2(rate(200, 6) / rate(200, 3)), [0.78, 0.82], 'the power of the pressure: 0.8, that of the film');
  // in a throat so small that the boundary layer is not turbulent the film itself goes steeper with the pressure (NTRS 19690030691, fig. 26)
  const at = (p: number) => paceAt(PROPELLANTS.a, p, 10)(3100).rate; near(Math.log2(at(8) / at(4)) , 1.85, 0.35, 'a throat of 10 mm');
});
test('the mesh: within 3% of one that is three times as fine, from a small throat to a large one', () => {
  const lost = (key: string, D: number, fine: boolean) => { const was = { CELLS: K.CELLS, SKIN: K.SKIN, SUB: K.SUB }; if (fine) Object.assign(K, { CELLS: 40, SKIN: 0.012, SUB: 0.01 }); const m = I[key], e = eroder(PROPELLANTS.a, [{ ratio: 1, sup: false, r: D / 2, angle: 0, turn: 0, throat: true, loss: m.loss, layers: [{ m: m.heat, t: Math.max(8, 0.55 * D) }, { m: C.cphen.heat, t: 0.16 * D }, { m: STEEL, t: 0.4 * D }] }], D); for (let i = 0; i < 130; i++) e.step(0.05, 7); Object.assign(K, was); return e.lost[0]; };
  for (const key of ['graphite', 'cphen', 'moulded']) for (const D of [12, 43, 85]) near(lost(key, D, false), lost(key, D, true), 0.03, `${key}, ${D} mm`);
});

// ---- the two limits ----
test('a cool wall goes by the chemistry, a hot one by the supply of gas, and the change lies where BAND says', () => {
  const gas = PROPELLANTS.a, D = 50, p = 7, g = gasProperties(gas), wall = (m: HotStock, t: number): Place => ({ ratio: 1, sup: false, r: D / 2, angle: 0, turn: 0, throat: true, loss: m.loss, layers: [{ m: m.heat, t }, { m: STEEL, t: 10 }] });
  const kinetic = (T: number, m: HotStock) => (m.loss.react * 4.8e5 * Math.exp(-288e3 / (8.314462 * T)) * Math.sqrt(((gas.ox * g.MW) / 12) * p * (2 / (gas.gamma + 1)) ** (gas.gamma / (gas.gamma - 1)) / 0.101325)) / m.loss.rho * 1000, supply = (m: HotStock) => (0.47 * (D / 134) ** 0.15 * (throatFilm(p, D, gas) / g.cp) * gas.ox * m.loss.rough * (1 - m.loss.block)) / m.loss.rho * 1000; // mm/s, written out again from the numbers in the comment of EROSION
  const cold = eroder(gas, [wall(I.graphite, 60)], D, { deposit: false }); let seen = 0; for (let i = 0; i < 200; i++) { cold.step(0.05, p); if (cold.regime[0] > 1e-6 && cold.regime[0] < 0.02) { near(cold.rate[0], kinetic(cold.Tw[0], I.graphite), 0.015, `at ${cold.Tw[0]} K`); seen++; } } assert.ok(seen > 3, 'it was cool for a while');
  const hot = eroder(gas, [wall(I.cphen, 30)], D, { deposit: false }); for (let i = 0; i < 200; i++) hot.step(0.05, p); assert.ok(hot.regime[0] > 0.97, `the supply sets it: ${hot.regime[0]}`); near(hot.rate[0], supply(I.cphen) * (D / hot.throatD()) ** 0.05, 0.03, 'the supply law');
  // graphite in between: a quarter of the supply at the lower end of the band, three quarters at the upper
  const e = eroder(gas, [wall(I.graphite, 8)], D, { deposit: false }), at: [number, number][] = []; for (let i = 0; i < 600; i++) { e.step(0.02, p); at.push([e.Tw[0], e.regime[0]]); } const share = (T: number) => at.find((q) => q[0] >= T)![1]; inside(share(K.BAND[0]), [0.2, 0.3], 'share at the lower end'); inside(share(K.BAND[1]), [0.7, 0.8], 'and at the upper'); assert.ok(at.every((q) => q[1] <= 1));
});
test('without a loss the wall is that of the heat model: the same temperatures from another solver', async () => {
  const { wall } = await import('../src/lib/game/heat.ts'), D = 50, gas = { ...PROPELLANTS.a, ox: 0, ash: 0 }, layers = throatWallOf(LOOK_MOTOR).layers.map((l) => ({ ...l, m: { rho: l.m.rho, k: l.m.hot?.[0] ?? l.m.k, cp: l.m.hot?.[1] ?? l.m.cp } })), times = Array.from({ length: 201 }, (_, i) => i * 0.05), h = throatFilm(7, D, gas), T = wall(layers, times, () => h, 20, 160, 0, gas.tFlame - 273.15, () => 0, D / 2), e = eroder(gas, [{ ratio: 1, sup: false, r: D / 2, angle: 0, turn: 0, throat: true, loss: I.graphite.loss, layers }], D);
  times.slice(1).forEach((t, i) => { e.step(0.05, 7); if (i > 5) near(e.Tw[0] - 293.15, T[i + 1][0] - 20, 0.01, `at ${t} s`); }); assert.equal(e.lost[0], 0);
});

// ---- the materials ----
test('each kind of material goes in its own way', () => {
  const lost = (key: string, gas: Exhaust, t = 8, more = {}) => { const m = I[key], e = eroder(gas, [{ ratio: 1, sup: false, r: 25, angle: 0, turn: 0, throat: true, loss: m.loss, layers: [{ m: m.heat, t: 30 }, { m: CONES.cphen.heat, t: 7 }, { m: STEEL, t: 25 }] }], 50, { deposit: false, ...more }); for (let i = 0; i < t / 0.05; i++) e.step(0.05, 7); return e; }, P = PROPELLANTS;
  // carbon is taken by the gas: twice the oxidising gas, twice the loss of a hot wall. Silica does not care for it, but for the heat
  const twice = (key: string) => lost(key, { ...P.g, ox: 0.14 }).lost[0] / lost(key, P.g).lost[0]; inside(twice('graphite'), [1.4, 2], 'carbon, twice the gas'); inside(twice('cphen'), [1.85, 2.01], 'a char, twice the gas'); near(twice('moulded'), 1, 1e-12, 'silica, twice the gas');
  const s = lost('moulded', P.a); assert.equal(s.hot[0], I.moulded.loss.fail, 'its surface gets no hotter than it lets go'); assert.ok(lost('moulded', { ...P.f, tFlame: 2150 }).lost[0] === 0, 'and behind a gas that is cooler than that it stays');
  // a thin insert is hot sooner and loses more. The published factor of 1.5 to 3 (NASA CR-72641, p. 35) is for a phenolic with graphite particles, 2 in against 4 in, and none is published for bulk graphite: so only the direction is held here
  const thin = (t: number) => { const e = eroder(P.a, [{ ratio: 1, sup: false, r: 25, angle: 0, turn: 0, throat: true, loss: I.graphite.loss, layers: [{ m: I.graphite.heat, t }, { m: CONES.cphen.heat, t: 7 }, { m: STEEL, t: 25 }] }], 50); for (let i = 0; i < 200; i++) e.step(0.05, 7); return e.lost[0]; }; assert.ok(thin(5) > 1.05 * thin(10) && thin(10) > 1.05 * thin(20) && thin(20) >= thin(60), `thin against thick: ${[5, 10, 20, 60].map(thin)}`);
  // the order of the inserts: metals, then the graphites, then carbon-carbon close to them, then the phenolics
  const w = Object.fromEntries(Object.entries(I).map(([k, m]) => [k, wearIndex(m)])); assert.equal(w.graphite, 1); for (const [a, b] of [['tungsten', 'moly'], ['wcu', 'moly'], ['moly', 'pyro'], ['pyro', 'fine'], ['fine', 'graphite'], ['graphite', 'cc'], ['cc', 'cphen'], ['cphen', 'moulded']]) assert.ok(w[a] < w[b], `${a} ${w[a]} < ${b} ${w[b]}`); inside(w.cc / w.cphen, [0.33, 0.5], 'carbon-carbon against the cloth phenolic: a third to a half (NASA SP-8115, p. 50)');
  // behind a joint to a softer ring a groove up to twice as deep, and none behind one to a harder one
  assert.equal(stepBehind(0), 2); assert.equal(stepBehind(0.5), 1); assert.ok(softer(I.graphite.loss, C.cphen.loss) && softer(I.tungsten.loss, I.graphite.loss) && softer(C.cphen.loss, C.gphen.loss) && !softer(C.gphen.loss, C.cphen.loss) && !softer(C.block.loss, C.block.loss));
});
test('the propellants: hot and clean is the hardest on a carbon throat, and a cool gas hardly touches it', () => {
  const P = PROPELLANTS, w = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, gasIndex(p)])), order = Object.keys(w).sort((a, b) => w[b] - w[a]); assert.deepEqual(order.slice(0, 4), ['k', 'g', 'b', 'e']); assert.deepEqual(order.slice(-3), ['h', 'i', 'f']); assert.equal(w.a, 1); assert.ok(w.f < 0.05);
  // the number of each goes with its particles: many of them leave few oxidising gases
  for (const [k, p] of Object.entries(P)) inside(p.ox, [0.06, 0.18], k); const clean = Object.values(P).filter((p) => p.ash < 0.06), full = Object.values(P).filter((p) => p.ash > 0.2); assert.ok(Math.min(...clean.map((p) => p.ox)) > 1.5 * Math.max(...full.map((p) => p.ox)));
});
test('particles: a deposit on a cool wall that goes when the wall is hot, and impact only where the wall faces the flow', () => {
  const D = 50, flat = (m: HotStock, more: Partial<Place> = {}): Place => ({ ratio: 1, sup: false, r: 25, angle: 0, turn: 0, throat: true, loss: m.loss, layers: [{ m: m.heat, t: 30 }, { m: STEEL, t: 25 }], ...more }), go = (e: ReturnType<typeof eroder>, t: number) => { let most = 0; for (let i = 0; i < t / 0.05; i++) { e.step(0.05, 7); most = Math.max(most, e.dep[0]); } return { e, most }; };
  const w = go(eroder(PROPELLANTS.g, [flat(I.graphite)], D), 6); assert.ok(w.most > 0.01 && w.e.dep[0] === 0, 'it was there, and it is gone'); const c = go(eroder({ ...PROPELLANTS.g, ash: 0 }, [flat(I.graphite)], D), 6); assert.equal(c.most, 0, 'a clean gas leaves none');
  const t = go(eroder(PROPELLANTS.a, [flat(I.tungsten)], D), 3).e; assert.ok(t.throatD() < D && t.lost[0] < 0.01, 'a tungsten throat ends narrower than it was made');
  const wall = (angle: number, turn = 0, sup = false) => { const e = eroder(PROPELLANTS.g, [flat(I.graphite), flat(I.graphite, { throat: false, ratio: 1.2, sup, angle, turn })], D); for (let i = 0; i < 100; i++) e.step(0.05, 12); return e; };
  assert.equal(wall(45).mech[0], 0, 'none at the throat'); assert.ok(wall(60).mech[1] > wall(30).mech[1] && wall(30).mech[1] > 0); assert.equal(wall(15, 5, true).mech[1], 0); assert.ok(wall(15, 20, true).mech[1] > wall(15, 12, true).mech[1] && wall(15, 12, true).mech[1] > 0);
});

// ---- in the firings of the game ----
const D0 = LOOK_MOTOR, end = (f: ReturnType<typeof fire>) => f.frames[f.frames.length - 1].throat;
test('switched off, the throat stays as drawn; and set to twice the wear it opens further', () => {
  for (const c of [{ off: ['wear'] as const }, { wear: 0 }]) { const f = fire(D0, { tempC: 20, ...c }); assert.ok(f.frames.every((q) => q.throat === D0.throatD)); assert.equal(f.throat, undefined); assert.equal(linerOf(D0, f), null); assert.equal(throatOf(D0, f), null); }
  const [one, two] = [1, 2].map((wear) => fire(D0, { tempC: 20, wear })); inside(two.throat!.lost.at(-1)! / one.throat!.lost.at(-1)!, [1.7, 2], 'less than twice, because the pressure falls more'); assert.ok(end(two) > end(one));
});
test('the throat of the frames is that of its wall at every step, and the profile afterwards has the same throat', () => {
  for (const d of [D0, ...MISSIONS.map((m) => m.chief), choose(D0, 'insert', 'moulded'), choose(D0, 'insert', 'tungsten'), { ...D0, nozzles: 4 } as MotorDesign]) {
    const f = fire(d, { tempC: 20 }), l = f.throat!, g = Math.sqrt(d.nozzles ?? 1), w = linerOf(d, f)!; assert.equal(l.t.length, f.frames.length);
    f.frames.forEach((q, i) => { assert.ok(Math.abs(q.t - l.t[i]) < 1e-9); assert.ok(Math.abs(q.throat / g - (d.throatD / g + 2 * (l.lost[i] - l.dep[i]))) < 1e-3, `frame ${i}: ${q.throat / g}`); }); near(w.lost[w.throat], l.lost.at(-1)!, 0.01, 'the profile at the throat'); assert.equal(linerOf(d, f), w, 'kept');
  }
});
test('the profile of the sample motor: worst behind the joint to the softer cone, more before the throat than in it, and less and less to the exit', () => {
  const f = fire(D0, { tempC: 20 }), w = linerOf(D0, f)!, s = w.spots, cone = s.map((q, i) => ({ q, i })).filter(({ q }) => q.zone === 'cone'), ins = s.map((q, i) => ({ q, i })).filter(({ q }) => q.zone === 'insert'); assert.equal(w.deepest, cone[0].i); for (let i = 1; i < cone.length; i++) assert.ok(w.lost[cone[i].i] < w.lost[cone[i - 1].i]);
  const before = Math.max(...ins.filter(({ i }) => i < w.throat).map(({ i }) => w.lost[i])); assert.ok(before > w.lost[w.throat]); assert.ok(w.struck[w.throat] === 0 && Math.max(...w.struck) > 0); assert.ok(w.worst.share < 0.2 && w.worst.share > 0.01);
  // and it grows: at half the burn less than at the end, and nothing at the start
  assert.ok(w.at(0).every((v) => v === 0)); const half = w.at(f.burnTime / 2), last = w.at(99); assert.ok(half[w.deepest] > 0 && half[w.deepest] < last[w.deepest]); near(last[w.deepest], w.lost[w.deepest] - w.dep[w.deepest], 1e-5);
  const q = throatOf(D0, f)!; assert.ok(q.starts > 1 && q.starts < 2 && q.limit === 'both' && q.least < q.before && q.after > q.before);
});
test('a submerged nozzle and a round that is tighter wear faster; a cold motor starts to wear later', () => {
  const lost = (d: MotorDesign, tempC = 20) => fire(d, { tempC, holds: true }).throat!; assert.ok(lost({ ...D0, submerged: 0.2 } as MotorDesign).lost.at(-1)! > 1.05 * lost(D0).lost.at(-1)!); assert.ok(lost(D0, -40).start > lost(D0, 60).start);
});

test('the curve in the picture of the regime is the law of the firing: the rate at the surface temperature that the throat has', () => {
  const D = 50, G = INSERTS.graphite, f = paceAt(PROPELLANTS.a, 7, D), e = eroder(PROPELLANTS.a, [{ ratio: 1, sup: false, r: D / 2, angle: 0, turn: 0, loss: G.loss, layers: [{ m: G.heat, t: 30 }], throat: true }], D, { deposit: false }); for (let t = 0; t < 8; t += 0.05) e.step(0.05, 7); near(e.rate[0], paceAt(PROPELLANTS.a, 7, e.throatD())(e.Tw[0]).rate, 0.002, 'rate at the end');
  for (const T of [1500, 1800, 2100, 2400, 2700, 3000]) { const q = f(T); assert.ok(q.rate < Math.min(q.chemistry, q.supply) && q.rate > 0.4 * Math.min(q.chemistry, q.supply), `${T}`); } const cool = f(1500), hot = f(3200); near(cool.rate, cool.chemistry, 0.02, 'cool: the chemistry'); near(hot.rate, hot.supply, 0.02, 'hot: the supply');
  const g = paceAt(PROPELLANTS.a, 14, D); near(g(1500).rate / f(1500).rate, Math.SQRT2, 0.02, 'twice the pressure on a cool wall'); near(g(3200).rate / f(3200).rate, 2 ** 0.8, 0.01, 'and on a hot one, as the film'); near(f(2200).chemistry / f(2000).chemistry, Math.exp((K.E / 8.314462) * (1 / 2000 - 1 / 2200)), 1e-6, 'Arrhenius'); assert.ok(propOf(LOOK_MOTOR).ox > 0);
});
