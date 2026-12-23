import test from 'node:test';
import assert from 'node:assert/strict';
import { erfc } from '../src/lib/insulation.ts';
import { solve } from '../src/lib/thermal.ts';
import { LOOK_MOTOR as D, THROAT_WEAR, fire, grainOd, GAME_PROPELLANT as P } from '../src/lib/game/motor.ts';
import { ANGLES, DEPTHS, GRAPHITE, PHENOLIC, RUBBER, STEEL, T_AIR, T_FLAME, bartz, gasTemp, heatOf, wall, webToCase } from '../src/lib/game/heat.ts';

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
  const tip = w.indexOf(Math.min(...w)), gap = w.indexOf(Math.max(...w)), T = H.caseAt(f.burnTime + 60), out = (j: number) => T[j * DEPTHS + DEPTHS - 1];
  assert.ok(out(tip) > out(gap) + 5, `${out(tip)} and ${out(gap)}`);
  // the case keeps heating after the burn: heat soaks through the rubber
  assert.ok(out(tip) > H.caseAt(f.burnTime)[tip * DEPTHS + DEPTHS - 1] + 5);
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
