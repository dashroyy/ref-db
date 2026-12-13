import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseFatigueStrength, surfaceFactor, sizeFactor, marin, notchSensitivity, fatigueNotchFactor, snCurve, fatigueFraction, equivalentReversed, proportionalFactor, miner, strainAmplitude, transitionReversals, neuberProduct } from '../src/lib/fatigue.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('base fatigue strength: steel 0.5·Sut capped at 700 MPa; aluminium 0.4·Sut capped at 130 MPa at 5×10⁸', () => {
  close(baseFatigueStrength('steel', 1000).se, 500, 1e-9);
  close(baseFatigueStrength('steel', 1900).se, 700, 1e-9);
  const al = baseFatigueStrength('al', 570);
  close(al.se, 130, 1e-9);
  assert.equal(al.limit, false);
  close(al.nE, 5e8, 0);
});

test('Marin factors: surface and size follow Shigley', () => {
  close(surfaceFactor(1280, 'machined'), 4.51 * 1280 ** -0.265, 1e-12);
  assert.equal(surfaceFactor(200, 'ground'), 1); // capped at 1
  close(sizeFactor(25, 'bending'), 1.24 * 25 ** -0.107, 1e-12);
  assert.equal(sizeFactor(25, 'axial'), 1);
});

test('notch sensitivity: Peterson, and Kf between 1 and Kt', () => {
  const { a, q } = notchSensitivity(2, 1280, 'steel');
  close(a, 0.0254 * (2070 / 1280) ** 1.8, 1e-12);
  const kf = fatigueNotchFactor(1.8, q);
  assert.ok(kf > 1 && kf < 1.8);
  // a sharp notch in a soft material is less sensitive than a blunt one in a hard material
  assert.ok(notchSensitivity(0.2, 400, 'steel').q < notchSensitivity(2, 1500, 'steel').q);
});

test('S-N curve passes through its anchors; steel has an endurance limit, aluminium does not', () => {
  const c = snCurve(1000, 400, 1e6, true);
  close(c.S(1e3), 900, 1e-9);
  close(c.S(1e6), 400, 1e-9);
  close(c.N(650), 1e3 * (650 / 900) ** (1 / c.b), 1e-6);
  assert.equal(c.N(399), Infinity);
  const a = snCurve(500, 130, 5e8, false);
  assert.ok(Number.isFinite(a.N(100)));
});

test('mean-stress criteria order: Soderberg ≥ Goodman ≥ Gerber for tensile mean; no credit for compression', () => {
  const g = equivalentReversed(100, 300, 1000, 800, 'goodman');
  close(g, 100 / 0.7, 1e-9);
  assert.ok(equivalentReversed(100, 300, 1000, 800, 'soderberg') >= g);
  assert.ok(equivalentReversed(100, 300, 1000, 800, 'gerber') <= g);
  close(equivalentReversed(100, -300, 1000, 800, 'goodman'), 100, 1e-12);
  close(equivalentReversed(100, 100, 1000, 800, 'swt'), Math.sqrt(200 * 100), 1e-12);
});

test('fatigue strength fraction at 10³ cycles: Shigley f(Sut) for steels in bending, 0.75 axial', () => {
  // Shigley 10th ed. Fig. 6-18 fit, Sut in kpsi: 1280 MPa = 185.65 kpsi, f = 1.06 − 0.51982 + 0.23781 = 0.7780
  close(fatigueFraction('steel', 1280, 'bending'), 0.778, 0.0005);
  close(fatigueFraction('ss', 1000, 'bending'), 0.799, 0.0005); // 145.04 kpsi
  close(fatigueFraction('steel', 400, 'bending'), 0.9, 0); // below 70 kpsi Shigley takes 0.9
  close(fatigueFraction('steel', 1900, 'bending'), fatigueFraction('steel', 1379, 'bending'), 1e-3); // held at 200 kpsi
  close(fatigueFraction('steel', 1280, 'axial'), 0.75, 0); // Juvinall; Norton
  close(fatigueFraction('al', 572, 'bending'), 0.9, 0); // the fit is for steels only
  close(fatigueFraction('ti', 900, 'axial'), 0.75, 0);
  // the S-N line passes through f·Sut at 10³
  close(snCurve(1280, 310, 1e6, true, 0.778).S(1e3), 0.778 * 1280, 1e-9);
});

test('worked example: 4340 bracket, machined then ground', () => {
  const uts = 1280, sy = 1180, base = baseFatigueStrength('steel', uts);
  const kf = fatigueNotchFactor(1.8, notchSensitivity(2, uts, 'steel').q);
  close(kf, 1.777, 0.001);
  const blocks = [{ sa: 90, sm: 50, n: 5e6 }, { sa: 250, sm: 250, n: 2000 }, { sa: 180, sm: 60, n: 20000 }];
  const run = (surface: string, load = 'bending') => {
    const m = marin({ uts, sePrime: base.se, surface, load, dMm: 25, kd: 1, reliability: '99' });
    return { m, r: miner(blocks, kf, uts, sy, 'goodman', snCurve(uts, m.se, base.nE, base.limit, fatigueFraction('steel', uts, load))) };
  };
  const mach = run('machined'), grnd = run('ground');
  close(mach.m.se, 310.0, 0.2);
  close(mach.r.rows[0].d, 0, 0); // transport vibration is below the endurance limit
  // hand calculation: line from 0.778 × 1280 = 996 MPa at 10³ to 310 MPa at 10⁶, b = log(310/996)/3 = −0.169;
  // handling σar 680 MPa: N = 10³ (680/996)^(−1/0.169) = 9 570, D = 0.209; firings σar 349 MPa: D = 0.040
  close(mach.r.rows[1].N, 9567, 30);
  close(mach.r.D, 0.250, 0.002);
  close(mach.r.lives, 4.0, 0.05);
  close(grnd.m.se, 393.7, 0.2);
  close(grnd.r.D, 0.117, 0.001);
  close(grnd.r.lives, 8.5, 0.1);
  // the 0.9·Sut anchor overstated the machined life by about 1.5 times (D 0.162, 6.2 lives)
  const old = miner(blocks, kf, uts, sy, 'goodman', snCurve(uts, mach.m.se, base.nE, base.limit));
  close(old.D, 0.162, 0.001);
  // axial loading: line from 0.75 × 1280 = 960 MPa, Se with kc 0.85 and no size factor: shorter life
  const ax = run('machined', 'axial');
  close(ax.m.se, 299.9, 0.2);
  close(ax.r.D, 0.3075, 0.002);
});

test('factor on stress: amplitude and mean scaled together (proportional load line), Shigley sec. 6-12', () => {
  // σa 60, σm 600, Sut 1280, Se 310: Goodman n = 1/(60/310 + 600/1280) = 1.510, against Se/σar = 2.745 (mean held)
  const k = proportionalFactor(60, 600, 310, 1280, 1180, 'goodman');
  close(k, 1 / (60 / 310 + 600 / 1280), 1e-12);
  close(k, 1.510, 0.001);
  close(310 / equivalentReversed(60, 600, 1280, 1180, 'goodman'), 2.745, 0.001);
  // at k the scaled cycle sits on the line for every criterion
  for (const c of ['goodman', 'gerber', 'soderberg', 'swt'] as const) {
    const kc = proportionalFactor(60, 600, 310, 1280, 1180, c);
    close(equivalentReversed(kc * 60, kc * 600, 1280, 1180, c), 310, 1e-6, c);
  }
  // compressive mean gets no credit: k = Se/σa; fully reversed: k = Se/σa
  close(proportionalFactor(100, -200, 310, 1280, 1180, 'goodman'), 3.1, 1e-12);
  close(proportionalFactor(100, 0, 310, 1280, 1180, 'gerber'), 3.1, 1e-12);
  // a static load alone: Goodman k = Sut/σm
  close(proportionalFactor(0, 640, 310, 1280, 1180, 'goodman'), 2, 1e-12);
});

test('strain-life: elastic and plastic parts meet at the transition life', () => {
  const [sfE, b, ef, c] = [0.005, -0.09, 0.5, -0.6]; // schematic steel-like constants
  const t = transitionReversals(sfE, b, ef, c);
  assert.ok(Math.abs(sfE * t ** b - ef * t ** c) < 1e-12);
  assert.ok(Math.abs(t - 100 ** (1 / 0.51)) < 1e-6);
  // well past the transition the elastic (Basquin) term is almost all of it
  const long = strainAmplitude(1e8, sfE, b, ef, c);
  assert.ok((sfE * 1e8 ** b) / long > 0.99);
});

test("Neuber's rule: local σ·ε from the elastic notch stress", () => {
  // K_t 3 on 150 MPa nominal in steel: elastic notch stress 450 MPa, σε = 450²/200 000
  assert.ok(Math.abs(neuberProduct(3, 150, 200000) - 1.0125) < 1e-12);
});
