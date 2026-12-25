import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shapeQ, nrF, surfaceK, folias, throughFailStress, throughCritical, irwinCritical, growToBreakthrough, minToughnessForLeak } from '../src/lib/lbb.ts';
import { readFileSync } from 'node:fs';
import { parisClassFor, PARIS_CLASSES } from '../src/lib/proof.ts';
import { leastShown } from '../src/lib/factors.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('Newman–Raju: semicircular shallow crack, deepest point F = 1.04, Q = 2.464', () => {
  close(nrF(1, 0, Math.PI / 2), 1.04, 1e-9);
  close(shapeQ(1), 2.464, 1e-9);
  // the surface point of a shallow semicircular crack is a little higher (g = 1.1)
  close(nrF(1, 0, 0), 1.04 * 1.1, 1e-9);
});

test('Folias factor is 1 for a short crack and grows with c²/(R t)', () => {
  close(folias(1e-6, 150, 1.4), 1, 1e-9);
  close(folias(10, 150, 1.4), Math.sqrt(1 + 0.6275 * (400 / 420) - 0.003375 * (400 / 420) ** 2), 1e-9);
  assert.ok(folias(20, 150, 1.4) > folias(10, 150, 1.4));
});

test('through-crack critical length: flat-plate LEFM limit and collapse limit', () => {
  // very large radius and flow stress: reduces to Irwin's flat-plate value
  close(throughCritical(1094, 1e9, 1.377, 70, 1e9).c, irwinCritical(1094, 70), 1e-6);
  // with bulging the stable crack is shorter
  assert.ok(throughCritical(1094, 150.69, 1.377, 70, 1485).c < irwinCritical(1094, 70));
  // a very tough material fails by collapse: σ = flow / M
  const t = throughFailStress(20, 150, 2, 500, 600);
  assert.equal(t.mode, 'collapse');
  close(t.fail, 600 / t.M, 1e-9);
});

const d6ac = { sigma: 10 * 150.6885 / 1.377, rangeFraction: 1, a0: 0.25, ac0: 0.5, t: 1.377, R: 150.6885, kic: 70, flow: 1485, C: 1.35e-10, m: 2.25 };

test('worked example 1: the D6AC case breaks before it leaks', () => {
  const r = growToBreakthrough(d6ac);
  assert.notEqual(r.outcome, 'leak');
  close(r.cCrit, 1.289, 0.002);
  close(r.irwin, 1.302, 0.002);
  close(r.c, 1.648, 0.005);
  close(r.N, 1804, 5);
});

test('worked example 2: the 15CDV6 case leaks first', () => {
  // 15CDV6 is quenched and tempered (tempered martensite), so it takes Barsom's martensitic law, not ferrite-pearlite
  const law = PARIS_CLASSES.find((p) => p.key === parisClassFor({ family: 'steel', name: '15CDV6 (1.7734)' }))!;
  assert.equal(law.key, 'mart');
  const t = 2.339, R = 150 + t / 2;
  const r = growToBreakthrough({ ...d6ac, sigma: 10 * R / t, t, R, kic: 90, flow: (790 + 980) / 2, C: law.C, m: law.m });
  assert.equal(r.outcome, 'leak');
  close(2 * r.cCrit, 11.14, 0.03); // page: longest stable through crack 11.1 mm
  close(2 * r.c, 5.78, 0.03); // page: 5.8 mm at breakthrough
  close(r.cCrit / r.c, 1.92, 0.015); // page: margin 1.9
  // the ferrite-pearlite law over-predicts the life at this ΔK (the laws cross at 52.7 MPa√m)
  const fp = growToBreakthrough({ ...d6ac, sigma: 10 * R / t, t, R, kic: 90, flow: (790 + 980) / 2, C: 6.9e-12, m: 3.0 });
  assert.ok(fp.N > 1.7 * r.N);
});

test('least toughness for leak before break: the change from break to leak', () => {
  const k = minToughnessForLeak(d6ac);
  close(k, 81.9, 0.2); // page step 1: approximately 82 MPa√m for the D6AC case
  assert.equal(growToBreakthrough({ ...d6ac, kic: k }).outcome, 'leak');
  assert.notEqual(growToBreakthrough({ ...d6ac, kic: k * 0.995 }).outcome, 'leak');
  close(growToBreakthrough({ ...d6ac, kic: k }).cCrit / growToBreakthrough({ ...d6ac, kic: k }).c, 1, 0.005);
  assert.ok(Number.isNaN(minToughnessForLeak({ ...d6ac, a0: 2 }))); // flaw deeper than the wall
  assert.equal(minToughnessForLeak({ ...d6ac, flow: d6ac.sigma * 0.9 }), Infinity); // above the flow stress
});

test('the least toughness on the drawing is rounded up, so that a wall with it does leak first', () => {
  const at = { ...d6ac, sigma: 10.2 * 150.6885 / 1.377 }; // MEOP 10.2 MPa: 83.47 MPa√m, which was shown as 83
  const k = minToughnessForLeak(at);
  close(k, 83.47, 0.05);
  assert.equal(leastShown(k, 0), 84);
  assert.equal(growToBreakthrough({ ...at, kic: 84 }).outcome, 'leak');
  assert.notEqual(growToBreakthrough({ ...at, kic: 83 }).outcome, 'leak');
  assert.match(readFileSync(new URL('../src/components/LbbCalc.astro', import.meta.url), 'utf8'), /leastShown\(kMin, 0\)/);
});

test('the crack path does not depend on the stress range; only the cycles do', () => {
  const full = growToBreakthrough(d6ac), half = growToBreakthrough({ ...d6ac, rangeFraction: 0.5 });
  close(half.a, full.a, 1e-9);
  close(half.c, full.c, 1e-9);
  close(half.N / full.N, 2 ** 2.25, 1e-6);
});

test('surface K scales with stress', () => {
  const k1 = surfaceK(500, 0.5, 1, 2), k2 = surfaceK(1000, 0.5, 1, 2);
  close(k2.KA / k1.KA, 2, 1e-12);
});
