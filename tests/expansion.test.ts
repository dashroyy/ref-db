import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXP_MATERIALS, fitChange, fitPressure, fitStresses, fitHolding, fitWindow, thinLayerStress, bondedOverlap, patternSlip } from '../src/lib/expansion.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const M = (k: string) => EXP_MATERIALS.find((m) => m.key === k)!;
import { DEFAULTS } from '../src/lib/materials.ts';
const steel = M(DEFAULTS.caseSteel), al = M(DEFAULTS.aluminium), ti = M(DEFAULTS.titanium), cfrp = M(DEFAULTS.cfrpLaminate);

test('Lamé shrink fit: same material, solid shaft, matches the textbook closed form', () => {
  // equal materials, solid inner: p = E·δ·(D² − d²)/(2·d·D²)
  const f = { d: 50, D: 100, di: 0, Eo: 200000, nuo: 0.3, Ei: 200000, nui: 0.3 };
  close(fitPressure(0.05, f), (200000 * 0.05 * (100 ** 2 - 50 ** 2)) / (2 * 50 * 100 ** 2), 1e-9);
  assert.equal(fitPressure(-0.01, f), 0);
  const s = fitStresses(100, f);
  close(s.hoopOuter, (100 * (100 ** 2 + 50 ** 2)) / (100 ** 2 - 50 ** 2), 1e-9);
  close(s.hoopInner, -100, 1e-9); // solid shaft: uniform −p
});

test('worked example: an aluminium skirt ring on the steel attach ring loosens when hot', () => {
  const f = { d: 310, D: 330, di: 290, Eo: al.E, nuo: al.nu, Ei: steel.E, nui: steel.nu };
  const cold = 0.10 + fitChange(310, steel.alpha, al.alpha, -60), hot = 0.10 + fitChange(310, steel.alpha, al.alpha, 40);
  close(cold, 0.3065, 0.001); close(hot, -0.0376, 0.001);
  close(fitPressure(cold, f), 3.31, 0.01);
  close(fitStresses(fitPressure(cold, f), f).hoopOuter, 53.0, 0.1);
  assert.equal(fitPressure(hot, f), 0);
  close(fitHolding(fitPressure(0.10, f), 310, 30, 0.15).force, 4730, 2);
  // titanium has lower expansion than steel: it tightens hot instead
  assert.ok(0.10 + fitChange(310, steel.alpha, ti.alpha, 40) > 0.10);
});

test('thin layer and bonded overlap: edge shear saturates with overlap length', () => {
  close(thinLayerStress(cfrp.E, cfrp.nu, steel.alpha, cfrp.alpha, -60), -44.14, 0.01);
  const b20 = bondedOverlap(steel.E, 1.37, cfrp.E, 3, 800, 0.2, 20, steel.alpha - cfrp.alpha, -60);
  const b100 = bondedOverlap(steel.E, 1.37, cfrp.E, 3, 800, 0.2, 100, steel.alpha - cfrp.alpha, -60);
  close(Math.abs(b100.tauMax), 12.22, 0.01);
  assert.ok(Math.abs(b100.tauMax - b20.tauMax) / Math.abs(b100.tauMax) < 0.04, 'five times the overlap barely changes the peak');
  close(b100.decay, 4.94, 0.01);
  // force balance: the two adherends carry equal and opposite force
  close(b100.sigma1 * 1.37 + b100.sigma2 * 3, 0, 1e-9);
  // the long-overlap adherend stress tends to the full-constraint value
  close(Math.abs(b100.Nmax), (Math.abs(steel.alpha - cfrp.alpha) * 60) / (1 / (steel.E * 1.37) + 1 / (cfrp.E * 3)), 1);
});

test('bonded overlap sign: the part that shrinks more is held in tension when cold', () => {
  // Steel (part 1) on CFRP (part 2), cooled 60 °C. Steel wants to shrink more, so the CFRP holds it in tension and
  // the steel holds the CFRP in compression. Long overlap: mid-overlap strains of the two parts must match
  // (compatibility N1/(E1 t1) + α1 ΔT = N2/(E2 t2) + α2 ΔT, Timoshenko bimetal / Volkersen shear lag).
  const b = bondedOverlap(steel.E, 1.37, cfrp.E, 3, 800, 0.2, 100, steel.alpha - cfrp.alpha, -60);
  assert.ok(steel.alpha > cfrp.alpha, 'test premise: steel expands more than the CFRP laminate');
  assert.ok(b.sigma1 > 0, `steel in tension, got ${b.sigma1}`);
  assert.ok(b.sigma2 < 0, `CFRP in compression, got ${b.sigma2}`);
  const e1 = b.sigma1 / steel.E + steel.alpha * -60, e2 = b.sigma2 / cfrp.E + cfrp.alpha * -60;
  assert.ok(Math.abs(e1 - e2) / Math.abs(e2) < 0.02, `mid-overlap strains match: ${e1} vs ${e2}`);
  // hand calculation of the full-constraint force: N1 = −Δα·ΔT/S
  const S = 1 / (steel.E * 1.37) + 1 / (cfrp.E * 3);
  close(b.Nmax, (-(steel.alpha - cfrp.alpha) * -60) / S, 0.01 * Math.abs(b.Nmax));
  // heating reverses both signs
  const h = bondedOverlap(steel.E, 1.37, cfrp.E, 3, 800, 0.2, 100, steel.alpha - cfrp.alpha, 40);
  assert.ok(h.sigma1 < 0 && h.sigma2 > 0, 'hot: steel in compression, CFRP in tension');
});

test('assembly interference window: tight at the loose end, below yield at the tight end', () => {
  // Hand calculation, equal steels, solid shaft d = 100 in a D = 200 hub (E 200 GPa, ν 0.3):
  // outer term 100/200000·(5/3 + 0.3) = 9.833e-4, inner term 100/200000·(1 − 0.3) = 3.5e-4, so p = 750 MPa per mm of δ;
  // hoop 5/3·p = 1250, von Mises √(1250² + 1250·750 + 750²) = 1750 MPa per mm. Expansion 12e-6 inner, 23e-6 outer:
  // −60 °C tightens by 100·11e-6·60 = 0.066 mm, +40 °C loosens by 0.044 mm. Yield 350 MPa: δ ≤ 0.2 mm at the tight end.
  const f = { d: 100, D: 200, di: 0, Eo: 200000, nuo: 0.3, Ei: 200000, nui: 0.3 };
  close(fitStresses(fitPressure(1, f), f).vmOuter, 1750, 1e-9);
  const w = fitWindow(f, 12e-6, 23e-6, -60, 40, 350);
  close(w.min, 0.044, 1e-12);
  close(w.max, 0.2 - 0.066, 1e-12);
  assert.equal(w.looseAt, 'hot'); assert.equal(w.tightAt, 'cold');
  // at the limits: zero interference when hot, yield when cold
  close(w.min + fitChange(100, 12e-6, 23e-6, 40), 0, 1e-12);
  close(fitStresses(fitPressure(w.max + fitChange(100, 12e-6, 23e-6, -60), f), f).vmOuter, 350, 1e-9);
  assert.ok(Number.isNaN(fitWindow(f, 12e-6, 23e-6, -60, 40, NaN).max), 'no yield, no upper limit');
  // assembly below the range: both changes loosen, so the tightest point (the yield limit) is the assembly itself
  const above = fitWindow(f, 12e-6, 23e-6, 10, 40, 350);
  assert.equal(above.tightAt, 'assembly'); assert.equal(above.looseAt, 'hot');
  close(above.max, 0.2, 1e-12); close(above.min, 0.044, 1e-12);
  // same expansion: the fit does not change, both limits apply at assembly
  const same = fitWindow(f, 12e-6, 12e-6, -60, 40, 350);
  assert.equal(same.looseAt, 'assembly'); assert.equal(same.tightAt, 'assembly');
});

test('bolt pattern slip', () => {
  close(patternSlip(al.alpha, steel.alpha, -60, 140), 0.0932, 0.0001);
});
