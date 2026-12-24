import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atmosphere } from '../src/lib/aeroheating.ts';
import { stayTime } from '../src/lib/game/portburn.ts';
import {
  areaRatio, machFromArea, pressureRatio, machFromPressure, throatPressureRatio, divergence, thrustCoefficient,
  optimumAreaRatio, expansionState, nozzlePoint, erodingThroat, nozzleLoads, heatRatio, throatHeatScaling,
  separatedThrust, separationStart, throatShare, chamberFor, gasProperties, throatFilm, propertyFactor, measuredFilm, wallHeat,
} from '../src/lib/nozzle.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('isentropic relations invert on both branches', () => {
  close(areaRatio(1, 1.2), 1, 1e-12);
  for (const M of [0.2, 0.6, 1.5, 3, 5]) close(machFromArea(areaRatio(M, 1.25), 1.25, M > 1), M, 1e-9, `M ${M}`);
  for (const M of [0.5, 2, 4]) close(machFromPressure(pressureRatio(M, 1.2), 1.2), M, 1e-9);
  close(throatPressureRatio(1.4), 0.5283, 1e-4, 'the familiar 0.528 for air');
  close(divergence(15), 0.9830, 1e-4, 'a 15° cone keeps 98.3% of the momentum thrust');
});

test('thrust coefficient: the sonic exit, the infinite-expansion limit and the optimum', () => {
  // a sonic exit (ε = 1) in vacuum gives the throat momentum and pressure: (1 + γ)·p_t/p_c
  close(thrustCoefficient(1.2, 1, 10, 0).cfVac, 2.2 * throatPressureRatio(1.2), 1e-9);
  // γ = 1.2, ε = 10 in vacuum, by hand: M_e = 3.2783, p_e/p_c = 0.012541, C_F = 1.6171 + 0.1254 = 1.7425
  close(thrustCoefficient(1.2, 10, 10, 0).cfVac, 1.7425, 2e-4);
  // it rises with ε toward √(2γ²/(γ−1)·(2/(γ+1))^((γ+1)/(γ−1))) = 2.2467, and never reaches it
  const v = [10, 100, 1000, 1e5].map((e) => thrustCoefficient(1.2, e, 10, 0).cfVac);
  assert.ok(v.every((x, k) => k === 0 || x > v[k - 1]) && v[3] < 2.2467);
  // the optimum area ratio expands to ambient, and C_F at ambient is highest there
  const eo = optimumAreaRatio(1.2, 10, 0.101325), cf = (e: number) => thrustCoefficient(1.2, e, 10, 0.101325).cf;
  close(thrustCoefficient(1.2, eo, 10, 0.101325).pe, 0.101325, 1e-6);
  assert.ok(cf(eo) > cf(eo * 1.1) && cf(eo) > cf(eo / 1.1));
});

test('expansion states and the Summerfield separation screen', () => {
  assert.equal(expansionState(0.3, 0.1).state, 'under');
  assert.equal(expansionState(0.1, 0.1).state, 'optimum');
  assert.equal(expansionState(0.06, 0.1).state, 'over');
  assert.equal(expansionState(0.03, 0.1).state, 'separated');
  const p = nozzlePoint({ pc: 10, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, cStar: 1540 });
  // at the separation chamber pressure, the exit pressure is 0.4 of ambient
  close(nozzlePoint({ pc: p.pcSeparation, dt: 50, eps: 8, g: 1.2, pa: 0.101325 }).pe, 0.4 * 0.101325, 1e-9);
});

test('the 300 mm motor nozzle: performance at MEOP', () => {
  const p = nozzlePoint({ pc: 10, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, cStar: 1540 });
  close(p.Me, 3.122, 1e-3); close(p.pe, 0.1687, 1e-4);
  close(p.cf, 1.6053, 1e-4); close(p.cfVac, 1.6864, 1e-4);
  close(p.thrust / 1000, 31.52, 0.01); close(p.isp, 252.1, 0.1); close(p.massFlow, 12.75, 0.01);
  close(p.de, 141.4, 0.1); close(p.pcSeparation, 2.403, 0.001);
  assert.equal(p.exp.state, 'under');
});

test('loads: the joint carries the convergent load less the exit cone, and the test load is larger', () => {
  const L = nozzleLoads({ pc: 10, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, ds: 110 });
  close(L.joint, L.convergent - L.exitCone, 1e-6);
  close(L.test, L.joint + L.point.thrust, 1e-6);
  close(L.joint / 1000, 62.55, 0.01);
  close(L.exitCone / 1000, 7.34, 0.01);
  assert.ok(L.test > L.joint);
});

test('throat erosion: closed form, limits and the impulse', () => {
  const base = { pc: 10, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, n: 0.35, tb0: 10 };
  const none = erodingThroat({ ...base, e0: 0 });
  close(none.dEnd, 50, 1e-9); close(none.pEnd, 10, 1e-9); close(none.tb, 10, 1e-9); close(none.impulseRatio, 1, 1e-9);
  // with m = n the throat grows linearly with the web
  close(erodingThroat({ ...base, e0: 0.1, m: 0.35 }).dEnd, 52, 1e-9);
  // against a brute-force time integration
  let d = 50, t = 0;
  const N = 100000;
  for (let s = 0; s < N; s++) { const p = 10 * (50 / d) ** (2 / 0.65), dt = (10 * (10 / p) ** 0.35) / N; d += 2 * 0.1 * (p / 10) ** 0.8 * dt; t += dt; }
  const e = erodingThroat({ ...base, e0: 0.1 });
  close(e.dEnd, d, 1e-5); close(e.tb, t, 1e-4);
  close(e.pEnd, 10 * (50 / e.dEnd) ** (2 / 0.65), 1e-9);
  assert.ok(e.pDrop > 0.1 && e.stretch > 0 && e.impulseRatio < 1 && e.impulseRatio > 0.99, 'pressure falls, the burn stretches, the impulse barely moves');
});

test('throat erosion: the k = -1 limit is d0·exp(X), and a runaway throat is refused', () => {
  const base = { pc: 10, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, tb0: 10 };
  // brute-force time integration of dd/dt = 2·e0·(p/p0)^m, p = p0·(d0/d)^(2/(1-n)), dw/dt = (p/p0)^n / tb0
  const brute = (n: number, m: number, e0: number) => {
    let d = 50, t = 0;
    const N = 100000;
    for (let s = 0; s < N; s++) { const p = 10 * (50 / d) ** (2 / (1 - n)), dt = (10 * (10 / p) ** n) / N; d += 2 * e0 * (p / 10) ** m * dt; t += dt; }
    return { d, t };
  };
  // m = (3n - 1)/2 gives k + 1 = 0: d = d0·exp(2·e0·tb0/d0) = 50·e^0.04 = 52.04 mm (was 54.60 mm or NaN)
  for (const [n, m] of [[0.4, 0.1], [0.5, 0.25], [0.6, 0.4]]) {
    const e = erodingThroat({ ...base, n, m, e0: 0.1 });
    assert.ok(e.ok);
    close(e.dEnd, 50 * Math.exp(0.04), 1e-9, `n ${n} m ${m}`);
    const b = brute(n, m, 0.1);
    close(e.dEnd, b.d, 1e-5); close(e.tb, b.t, 1e-4);
  }
  // k + 1 < 0 with an end of burn: matches the time integration (d = 62.5 mm)
  const neg = erodingThroat({ ...base, n: 0.5, m: 0, e0: 0.5 });
  assert.ok(neg.ok);
  close(neg.dEnd, 62.5, 1e-9); close(neg.dEnd, brute(0.5, 0, 0.5).d, 1e-3);
  // k + 1 < 0 and 1 + (k + 1)·X <= 0 inside the web: the throat runs away, no numbers
  const run = erodingThroat({ ...base, n: 0.5, m: 0, e0: 3 });
  assert.equal(run.ok, false);
});

test('loads: the plugged-throat test load is at the proof pressure when it is given', () => {
  const b = { pc: 10, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, ds: 110 };
  close(nozzleLoads(b).test / 1000, 94.07, 0.01); // at MEOP
  const L = nozzleLoads({ ...b, pTest: 11 }); // proof 11 MPa, for this example only
  close(L.test, (11 - 0.101325) * (Math.PI / 4) * 110 * 110, 1e-6);
  close(L.test / 1000, 103.57, 0.01);
  close(L.joint, nozzleLoads(b).joint, 1e-9, 'the firing load does not change');
});

test('heat transfer scales with the area ratio and the chamber pressure (Bartz)', () => {
  close(heatRatio(1), 1, 1e-12);
  close(heatRatio(4), 4 ** -0.9, 1e-12);
  close(throatHeatScaling(20, 50, 10, 50), 2 ** 0.8, 1e-12);
  assert.ok(throatHeatScaling(10, 25, 10, 50) > 1, 'a smaller throat has a higher heat-transfer coefficient');
});

// the nozzle of the sandbox motor of the game: 42.9 mm throat, 121.4 mm exit, 15°, γ = 1.2, sea level
const EPS = (121.4 / 42.9) ** 2, PA = 0.1013, L15 = divergence(15);

test('thrust once the jet has left the wall: full flow above the separation pressure, and the worked values below it', () => {
  const cf = (p: number) => separatedThrust(1.2, EPS, p, PA, L15), start = separationStart(1.2, EPS, PA);
  close(start, 2.172, 1e-3, 'the pressure at which the jet leaves'); assert.equal(cf(start * 1.0001).state, 'full'); assert.equal(cf(start * 0.9999).state, 'separated');
  for (const [p, want] of [[2.2, 1.318], [5, 1.524], [10, 1.605]]) { close(cf(p).cf, want, 1e-3, `${p} MPa`); assert.equal(cf(p).cf, thrustCoefficient(1.2, EPS, p, PA, L15).cf); }
  for (const [p, want] of [[2, 1.294], [1.5, 1.223], [1, 1.136], [0.5, 0.963], [0.3, 0.788], [0.2, 0.6], [0.15, 0.436]]) { close(cf(p).cf, want, 1e-3, `${p} MPa`); assert.ok(cf(p).cf > thrustCoefficient(1.2, EPS, p, PA, L15).cf, 'the full-flow formula gives too little'); }
  // the wall pressure at which the jet leaves is that of the cone at epsI, and it is (2/3)·pa·(pa/pc)^0.2
  const at = cf(1); close(at.pSep, (2 / 3) * PA * (PA / 1) ** 0.2, 1e-12); close(1 * pressureRatio(machFromArea(at.epsI, 1.2), 1.2), at.pSep, 1e-9); assert.ok(at.epsI < EPS && at.epsI > 1);
  assert.equal(cf(0.15).state, 'subsonic'); assert.deepEqual(separatedThrust(1.2, EPS, 0.1, PA), { cf: 0, state: 'off', epsI: 1, pSep: PA }); assert.equal(separatedThrust(1.2, EPS, 1, 0, L15).cf, thrustCoefficient(1.2, EPS, 1, 0, L15).cf);
});

test('the thrust never falls while the pressure rises, and has no step', () => {
  for (const g of [1.14, 1.2, 1.26]) for (const eps of [2, 4, 8, 15, 25, 40]) {
    const F = (p: number) => separatedThrust(g, eps, p, PA, L15).cf * p, top = Math.max(4, 1.5 * separationStart(g, eps, PA)); let was = 0;
    for (let i = 0; i <= 4000; i++) { const p = PA * (top / PA) ** (i / 4000), f = F(p); assert.ok(f >= was - 1e-12, `γ ${g}, ε ${eps}: ${was} then ${f} at ${p} MPa`); was = f; }
    for (const p of [PA / throatPressureRatio(g), separationStart(g, eps, PA)]) close(F(p * (1 - 1e-6)) / F(p * (1 + 1e-6)), 1, 1e-4, `a step at ${p} MPa`);
  }
  // a very wide cone: from an area ratio of about 45 the formula dips below zero near the choking pressure. Held at zero it still never falls
  for (const [eps, dips] of [[40, false], [60, true], [184, true]] as const) { const top = separationStart(1.2, eps, PA); let was = 0, low = 0; for (let i = 0; i <= 2000; i++) { const p = PA * (top / PA) ** (i / 2000), f = separatedThrust(1.2, eps, p, PA, L15).cf * p; low = Math.min(low, f); assert.ok(Math.max(0, f) >= was - 1e-12, `ε ${eps} at ${p} MPa`); was = Math.max(0, f); } assert.equal(low < 0, dips, `ε ${eps}`); }
});

test('the gas through a throat that no longer chokes, and the pressure that it needs', () => {
  for (const g of [1.14, 1.2, 1.4]) {
    const c = PA / throatPressureRatio(g); assert.equal(throatShare(g, 1.0001 * c, PA), 1); close(throatShare(g, 0.9999 * c, PA), 1, 1e-6); assert.equal(throatShare(g, PA, PA), 0);
    for (const p of [1.0001, 1.01, 1.2, 1.5, 3].map((k) => k * PA)) close(chamberFor(g, p * throatShare(g, p, PA), PA), p, 1e-9, `γ ${g}`); assert.equal(chamberFor(g, 0, PA), PA);
  }
  // against the textbook flow function of air: M = 0.5 passes A*/A = 1 ÷ 1.3398 of the choked flow
  const p = PA / pressureRatio(0.5, 1.4); close(throatShare(1.4, p, PA), 1 / 1.3398, 1e-4);
});

test('the nozzle point and the loads follow the separated thrust, and the full cone stays as it was', () => {
  const i = { pc: 1.5, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, cStar: 1540 }, p = nozzlePoint(i), full = thrustCoefficient(1.2, 8, 1.5, 0.101325, p.lambda); assert.equal(p.jet.state, 'separated'); assert.ok(p.cf > full.cf * 1.05);
  close(p.thrust, p.cf * 1.5 * p.at, 1e-9); close(p.isp, (p.cf * 1540) / 9.80665, 1e-9); close(p.pe, full.pe, 1e-12); close(nozzlePoint({ ...i, pc: p.pcLeaves * 1.001 }).cf, thrustCoefficient(1.2, 8, p.pcLeaves * 1.001, 0.101325, p.lambda).cf, 1e-12);
  const L = nozzleLoads({ ...i, ds: 110 }); close(L.joint, L.convergent - L.exitCone, 1e-6, 'the parts still add up'); assert.ok(p.pcLeaves < p.pcSeparation, 'the 0.4 line warns first');
  // the two lines cross where (2/3)·(pa/pc)^0.2 = 0.4, at pc = 12.9 pa whatever the gas. In a shorter cone the jet leaves before the 0.4 line warns
  for (const g of [1.14, 1.2, 1.26]) { const pc = 0.101325 * (2 / 3 / 0.4) ** 5, eps = areaRatio(machFromPressure((0.4 * 0.101325) / pc, g), g); close(eps, 5.1, 0.55, `γ ${g}`); for (const [k, first] of [[0.9, true], [1, null], [1.1, false]] as const) { const q = nozzlePoint({ ...i, g, eps: k * eps }); if (first === null) close(q.pcLeaves / q.pcSeparation, 1, 1e-6); else assert.equal(q.pcLeaves > q.pcSeparation, first); } }
  const short = nozzlePoint({ ...i, eps: 3, pc: 0.65 }); assert.equal(short.exp.state, 'over'); assert.equal(short.jet.state, 'separated'); const wide = nozzlePoint({ ...i, pc: 2.3 }); assert.equal(wide.exp.state, 'separated'); assert.equal(wide.jet.state, 'full');
  // a throat that no longer chokes lets less gas through than pc·At/c*, and the specific impulse is still thrust ÷ gas
  const weak = nozzlePoint({ ...i, pc: 0.12 }), one = nozzlePoint({ ...i, pc: 0.2 }); close(weak.massFlow, (throatShare(1.2, 0.12, 0.101325) * 0.12 * weak.at) / 1540, 1e-12); assert.ok(weak.massFlow < (0.8 * 0.12 * weak.at) / 1540); close(one.massFlow, (0.2 * one.at) / 1540, 1e-12); for (const q of [weak, one, p]) close(q.isp, q.thrust / (q.massFlow * 9.80665), 1e-9); assert.equal(nozzlePoint({ ...i, pc: 0.1 }).isp, 0);
});

const page = (name: string) => readFileSync(new URL(`../src/content/docs/motor/${name}.mdx`, import.meta.url), 'utf8').replace(/\s+/g, ' ');

test('the nozzle page: the tables of thrust against height and after separation, and the sizes of the throat', () => {
  const text = page('nozzle'), base = { pc: 10, dt: 50, eps: 8, g: 1.2, pa: 0.101325, thetaDeg: 15, cStar: 1540 }, has = (row: string) => assert.ok(text.includes(row), row), kN = (N: number) => (N / 1000).toFixed(1);
  for (const [h, name] of [[0, 'Sea level'], [1.5, '1.5 km'], [3, '3 km'], [10, '10 km']] as const) { const pa = atmosphere(h).p / 1e6, a = nozzlePoint({ ...base, pa }), b = nozzlePoint({ ...base, pa, eps: a.epsOpt }); has(`| ${name} | ${(1000 * pa).toFixed(1)} kPa | ${kN(a.thrust)} kN | ${a.epsOpt.toFixed(1)} | ${kN(b.thrust)} kN |`); }
  const sea = nozzlePoint(base), space = nozzlePoint({ ...base, pa: 0 }); has(`| Vacuum | 0 | ${kN(space.thrust)} kN |`); close(space.thrust / sea.thrust, 1.05, 0.002); const pa3 = atmosphere(3).p / 1e6, a3 = nozzlePoint({ ...base, pa: pa3 }), b3 = nozzlePoint({ ...base, pa: pa3, eps: a3.epsOpt }); close(b3.thrust / a3.thrust, 1.016, 5e-4); has(`an exit of ${b3.de.toFixed(0)} mm in place of ${a3.de.toFixed(0)} mm`); close(a3.epsOpt / 8, 2, 0.06);
  for (const pc of [2, 1.5, 1, 0.5]) { const q = nozzlePoint({ ...base, pc }), full = thrustCoefficient(1.2, 8, pc, 0.101325, q.lambda); has(`| ${pc.toFixed(1)} MPa | ${q.jet.epsI.toFixed(1)} | ${full.cf.toFixed(3)} | ${q.cf.toFixed(3)} | ${(q.thrust / 1000).toFixed(2)} kN |`); }
  has(`falls below ${sea.pcLeaves.toFixed(2)} MPa`); has(`leaves the wall below ${sea.pcLeaves.toFixed(2)} MPa`); has(`sooner, at ${sea.pcSeparation.toFixed(2)} MPa`); has(`The exit pressure is then ${(nozzlePoint({ ...base, pc: sea.pcLeaves }).pe / 0.101325).toFixed(2)} times`);
  const three = nozzlePoint({ ...base, eps: 3 }); has(`at $\\varepsilon = 3$ the jet leaves below ${three.pcLeaves.toFixed(2)} MPa, and the 0.4 line is at ${three.pcSeparation.toFixed(2)} MPa`);
  const wear = (e0: number) => { const e = erodingThroat({ ...base, n: 0.35, tb0: 8.7, e0 }); assert.ok(e.ok); return e as Extract<typeof e, { ok: true }>; }, [least, mean, most] = [0.07, 0.1, 0.13].map(wear); has(`gives ${least.pEnd.toFixed(2)} or ${most.pEnd.toFixed(2)} MPa at the end, not ${mean.pEnd.toFixed(2)} MPa, and ${kN(least.fEnd)} or ${kN(most.fEnd)} kN, not ${kN(mean.fEnd)} kN`); assert.ok(least.tb < mean.tb && mean.tb < most.tb);
  close(throatHeatScaling(10, 25, 10, 50), 1.15, 0.005); close(throatHeatScaling(10, 100, 10, 50), 0.87, 0.005); has('erodes 15% faster than one of 50 mm'); has('a throat of 100 mm 13% slower');
});

test('the propellant and instability pages: the stay time and the L* of the 300 mm motor', () => {
  const At = (Math.PI / 4) * 50 ** 2, V = (bore: number) => (Math.PI / 4) * bore ** 2 * 1000, ms = (bore: number) => 1000 * stayTime(V(bore), At, 1540, 1.2), text = page('propellant'), more = page('combustion-instability');
  for (const row of [`gives ${ms(100).toFixed(1)} ms at ignition`, `the gas stays ${ms(300).toFixed(0)} ms`, `a pressure that is ${(100 * (1 - 0.97 ** (1 / 0.65))).toFixed(1)}% lower`, '$\\Gamma^2 = 0.421$']) assert.ok(text.includes(row), row); close(1494 / 1540, 0.97, 2e-4);
  assert.ok(more.includes(`has $L^* = ${(V(100) / At / 1000).toFixed(1)}$ m`)); close(10 ** (2 * 0.35), 5, 0.02, 'p^−2n over a decade');
  assert.ok(more.includes(`the free volume grows nine times during the burn, but at 0.2 MPa the $L^*$ that is needed is ${((10 / 0.2) ** (2 * 0.35)).toFixed(0)} times that at 10 MPa`)); assert.equal(V(300) / V(100), 9);
});

const BTU = 1055.056 / (0.0254 ** 2 * (5 / 9)), INCH = 25.4, PSI = 0.006894757; // W/m²K in one Btu/s·in²·°R

test('heat to the wall: the correlation against the curves that its author printed', () => {
  // Bartz 1963, fig. 20: heated air at 254 psia and 1513 °R, throat radius 0.902 in, contour radius 1.80 in, wall at 830 to 1080 °R. The curve of eq. 50 has its peak at 15.3e-4 Btu/s·in²·°R
  const g = 1.345, R = 8314.5 / 28.8, T0 = 1513 / 1.8, air = { gamma: g, tFlame: T0, cStar: Math.sqrt(R * T0) / (Math.sqrt(g) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1)))) }, at = (Tw: number, ratio = 1) => wallHeat({ pc: 254 * PSI, dt: 1.804 * INCH, rc: 1.8 * INCH, gas: air, tw: Tw / 1.8 }, ratio, false).h / BTU;
  close(gasProperties(air).R, R, 1e-9); assert.ok(at(1080) < 15.3e-4 && 15.3e-4 < at(830), `${at(1080)} to ${at(830)}`); close(at(955) / 15.3e-4, 1, 0.01, 'a wall in the middle of the range');
  // the measured peak there is 10.6e-4: about 70% of the formula, as the report says on p. 57
  close(10.6 / 15.3, 0.7, 0.01); assert.deepEqual(measuredFilm(1, false), [0.7, 1]);
  // fig. 5 and 10: 300 psia, 4500 °R, c_p 0.567 Btu/lb·°R, γ 1.2. The entrance has 7.98 times the area of the throat, and its film is 4.15 of 26.5 there. With the same wall this is the area to the power 0.9 and σ alone
  const share = wallHeat({ pc: 2, dt: 45, gas: { gamma: 1.2, cStar: 1534, tFlame: 2500 }, tw: 2500 * 0.267 }, (2.5 / 0.885) ** 2, false).h / wallHeat({ pc: 2, dt: 45, gas: { gamma: 1.2, cStar: 1534, tFlame: 2500 }, tw: 2500 * 0.267 }, 1, false).h; close(share, 4.15 / 26.5, 0.004);
});

test('heat to the wall: σ, the recovery temperature and the numbers that saved motors depend on', () => {
  close(propertyFactor(3000, 3000, 0, 1.2), 1, 1e-12, 'a wall as hot as the gas'); assert.ok(propertyFactor(600, 3000, 1, 1.2) > propertyFactor(2400, 3000, 1, 1.2), 'a cold wall takes more'); assert.ok(propertyFactor(2300, 3100, 3, 1.2) < propertyFactor(2300, 3100, 1, 1.2));
  const gas = { gamma: 1.2, cStar: 1540, tFlame: 3100 }, i = { pc: 10, dt: 50, gas, tw: 2300 }; assert.equal(throatFilm(10, 50, gas), 17180.30001238126); // the motor of the game takes this function: another value would change the results of saved designs
  const q = wallHeat(i, 1, true); close(q.h, 17180.3 * propertyFactor(2300, 3100, 1, 1.2), 0.01); close(q.taw, (3100 * (1 + Math.cbrt(4.8 / 5.8) * 0.1)) / 1.1, 1e-9); close(wallHeat({ ...i, rc: 25 }, 1, true).h / q.h, 2 ** 0.1, 1e-12); close(wallHeat(i, 36, false).taw, 3100, 0.5);
  close(throatFilm(20, 50, gas) / throatFilm(10, 50, gas), throatHeatScaling(20, 50, 10, 50), 1e-12); close(throatFilm(10, 25, gas) / throatFilm(10, 50, gas), throatHeatScaling(10, 25, 10, 50), 1e-12);
});

test('heat to the wall: radiation takes the share that NASA gives for the entrance and for the chamber', () => {
  const gas = { gamma: 1.2, cStar: 1540, tFlame: 3100 }, i = { pc: 10, dt: 50, gas, tw: 2300 };
  for (const a of [2.2, 3, 4, 6]) { const q = wallHeat(i, a, false); assert.ok(q.share >= 0.25 && q.share <= 0.5, `the entrance at ${a}: ${q.share}`); } // SP-8115, p. 106: normally 25 to 50%
  const c = wallHeat(i, 36, false), most = c.glow / (c.seen[1] * c.flow); assert.ok(most >= 2 && most <= 3, `the chamber: ${most}`); // SP-8093, p. 35: two to three times the flow, once the flow is as strong as measured
  assert.equal(wallHeat(i, 1, true).glow, 0); assert.equal(wallHeat(i, 8, true).glow, 0); assert.ok(wallHeat(i, 1.06, false).M < 0.8 && wallHeat(i, 1.06, false).glow > 0); assert.equal(wallHeat(i, 1.01, false).glow, 0, 'faster than Mach 0.8');
  close(wallHeat({ ...i, emissivity: 1 }, 36, false).glow / c.glow, 1 / 0.8, 1e-12); close(c.glow, 0.8 * 5.670374e-8 * (3100 ** 4 - 2300 ** 4), 1e-6); close(c.film * 800, c.total, 1e-6);
  // the range: one step on a log scale from the throat to an area ratio of 8, and no jump
  for (const [a, sup, want] of [[1, false, [0.7, 1]], [8, false, [1, 2]], [36, false, [1, 2]], [Math.sqrt(8), false, [Math.sqrt(0.7), Math.SQRT2]], [3.5, true, [0.7, 1]]] as const) measuredFilm(a, sup).forEach((v, k) => close(v, want[k], 1e-12, `${a}`));
});

test('the nozzle page: the heat in numbers', () => {
  const text = page('nozzle'), has = (s: string) => assert.ok(text.includes(s), s), gas = { gamma: 1.2, cStar: 1540, tFlame: 3100 }, i = { pc: 10, dt: 50, gas, tw: 2300, rc: 50 }, MW = (v: number, d = 1) => (v / 1e6).toFixed(d);
  for (const [name, a, sup] of [['Chamber wall', 36, false], ['Entrance', 3, false], ['Throat', 1, true], ['Exit', 8, true]] as const) { const q = wallHeat(i, a, sup); has(`| ${name}, ${a} | ${MW(q.flow, 2)} | ${q.glow ? MW(q.glow, 2) : '–'} | ${MW(q.low)} to ${MW(q.high)} |`); }
  const t = wallHeat(i, 1, true), g = gasProperties(gas), c = wallHeat(i, 36, false), x = wallHeat(i, 8, true); has(`$R = ${g.R.toFixed(0)}$ J/kg·K`); has(`$c_p = ${g.cp.toFixed(0)}$ J/kg·K, $Pr = ${g.Pr.toFixed(2)}$ and $\\mu = ${(1e5 * g.mu).toFixed(1)} \\times 10^{-5}$ Pa·s`); has(`$\\sigma = ${propertyFactor(2300, 3100, 1, 1.2).toFixed(2)}$ and $h = ${(t.h / 1000).toFixed(1)}$ kW/m²K`);
  has(`The recovery temperature is ${t.taw.toFixed(0)} K`); has(`$${(t.h / 1000).toFixed(1)} \\times (${t.taw.toFixed(0)} - 2300) / 1000 = ${MW(t.flow)}$ MW/m²`); close(1 - x.taw / 3100, 0.03, 5e-4); has('it is 3% lower'); close(c.total / t.total, 0.25, 0.005); has('gets a quarter of the heat flux of the throat'); has(`$36^{-0.9} = ${(100 * heatRatio(36)).toFixed(0)}\\%$`); assert.equal((300 / 50) ** 2, 36);
  close(1.184e-7, (46.6e-10 * 0.45359237) / 0.0254 * 1.8 ** 0.6, 1e-10, 'the viscosity in SI units');
  // the starting values of the calculator are those of the example
  const calc = readFileSync(new URL('../src/components/NozzleCalc.astro', import.meta.url), 'utf8'), v = (n: string) => +calc.match(new RegExp(`name="${n}"[^>]*value="([^"]+)"`))![1]; assert.deepEqual(['pc', 'dt', 'eps', 'g', 'cs', 'tc', 'tw', 'dc', 'rr', 'ee'].map(v), [10, 50, 8, 1.2, 1540, 3100, 2300, 300, 50, 0.8]);
});
