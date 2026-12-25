import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  phi, phiInv, cdfFailures, lowerBound, trialsNeeded, interference, factorForBeta, betaFor, series, allocate,
  acceptance, defectiveAt, meanFromMinimum,
} from '../src/lib/reliability.ts';
import { podLowerBound, minTrials } from '../src/lib/ndt.ts';
import { leastShown, mostShown } from '../src/lib/factors.ts';
import { readFileSync } from 'node:fs';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const rel = (a: number, b: number, tol: number, msg?: string) => close(a / b, 1, tol, msg);

test('the normal distribution, far into the tails', () => {
  close(phi(0), 0.5, 1e-7); close(phi(1.959964), 0.975, 1e-7); rel(phi(-3), 0.0013498980, 1e-6);
  rel(phi(-6), 9.8658765e-10, 1e-6, 'six sigma'); rel(phi(-10), 7.6198530e-24, 1e-6, 'ten sigma');
  close(phiInv(0.975), 1.959964, 1e-6); close(phiInv(1e-9), -5.997807, 1e-5); close(phiInv(0.5), 0, 1e-7);
  for (const b of [0.5, 2, 3.02, 4.75, 7]) close(betaFor(phi(-b)), b, 1e-6, 'β round trip');
});

test('pass/fail tests: the success run and the binomial bound', () => {
  close(cdfFailures(10, 0, 0.9), 0.9 ** 10, 1e-12); close(cdfFailures(3, 1, 0.5), 0.5, 1e-12); assert.equal(cdfFailures(5, 5, 0.3), 1);
  close(lowerBound(10, 0, 0.9), 0.1 ** 0.1, 1e-12, 'ten successes: 79% at 90%');
  // the table of the page: firings with no failure for 90, 99 and 99.9% at 50, 90 and 95% confidence
  assert.deepEqual([0.9, 0.99, 0.999].map((R) => [0.5, 0.9, 0.95].map((C) => trialsNeeded(R, C))), [[7, 22, 29], [69, 230, 299], [693, 2302, 2995]]);
  assert.deepEqual([0.9, 0.99].map((R) => [0.5, 0.9, 0.95].map((C) => trialsNeeded(R, C, 1))), [[17, 38, 46], [168, 388, 473]]);
  // a failure costs more than it seems: each count is the least that passes
  for (const [R, C, f] of [[0.99, 0.9, 1], [0.9, 0.95, 2], [0.999, 0.9, 1]] as const) {
    const n = trialsNeeded(R, C, f);
    assert.ok(lowerBound(n, f, C) >= R && lowerBound(n - 1, f, C) < R, `${R} at ${C} with ${f}`);
  }
  // the same statistics as the 29-of-29 demonstration of the NDT page
  assert.equal(trialsNeeded(0.9, 0.95), 29); assert.equal(trialsNeeded(0.9, 0.95, 1), minTrials(0.9, 0.95, 1));
  close(lowerBound(29, 1, 0.95), podLowerBound(29, 28, 0.95), 1e-9);
});

test('stress–strength interference and the reliability index', () => {
  const nrm = interference(100, 0.1, 150, 0.1, 'normal');
  close(nrm.beta, 50 / Math.hypot(15, 10), 1e-12); close(nrm.pf, phi(-nrm.beta), 1e-15);
  // lognormal with equal scatters: the medians keep the ratio of the means
  const ln = interference(1, 0.1, 1.5, 0.1);
  close(ln.beta, Math.log(1.5) / (Math.SQRT2 * Math.sqrt(Math.log(1.01))), 1e-12);
  for (const d of ['normal', 'lognormal'] as const) {
    const k = factorForBeta(3.5, 0.08, 0.15, d);
    close(interference(1, 0.08, k, 0.15, d).beta, 3.5, 1e-9, `${d} round trip`);
  }
  assert.equal(factorForBeta(6, 0.05, 0.2, 'normal'), Infinity, 'a normal capability with a large scatter cannot reach a high β');
  // more scatter, less reliability at the same central factor
  assert.ok(interference(1, 0.1, 1.5, 0.2).pf > 10 * interference(1, 0.1, 1.5, 0.1).pf);
});

test('the motor as a chain, and lot acceptance', () => {
  close(series(Array(8).fill(allocate(0.99, 8))), 0.99, 1e-12);
  close(acceptance(2, 0, 0.05), 0.9025, 1e-12);
  close(defectiveAt(2, 0, 0.1), 1 - Math.sqrt(0.1), 1e-9, 'two firings reject a lot only when most of it is bad');
  close(acceptance(10, 1, defectiveAt(10, 1, 0.5)), 0.5, 1e-9);
});

test('the worked example: the 300 mm motor programme', () => {
  close(lowerBound(12, 0, 0.9), 0.8254, 0.0001, 'twelve clean firings');
  assert.equal(trialsNeeded(0.99, 0.9), 230); assert.equal(trialsNeeded(0.99, 0.9, 1), 388);
  const each = allocate(0.99, 8);
  close(each, 0.998744, 0.000001); close(betaFor(1 - each), 3.02, 0.005);
  const burst = interference(9.53, 0.017, 13.5, 0.03);
  assert.ok(burst.beta > 10 && burst.pf < 1e-20, 'the case does not fail by burst');
  const bond = interference(1, 0.1, 1.5, 0.2);
  close(bond.beta, 1.76, 0.005); close(1 / bond.pf, 25.6, 0.1, 'about one bond in 26');
  close(factorForBeta(betaFor(1 - each), 0.1, 0.2), 1.98, 0.005, 'the factor that the allocation needs');
  close(factorForBeta(betaFor(1 - each), 0.1, 0.1), 1.53, 0.005, 'or half the scatter');
  close(defectiveAt(2, 0, 0.95), 0.0253, 0.0001); close(defectiveAt(2, 0, 0.1), 0.6838, 0.0001);
});

test('a capability given as a minimum k standard deviations below the mean', () => {
  // normal: min = μ(1 − kV); 12.5 MPa at 2.5σ with 3% scatter → 12.5/0.925 = 13.51 MPa (hand calculation)
  close(meanFromMinimum(12.5, 0.03, 2.5, 'normal'), 13.5135, 0.0001);
  // lognormal: min = S̃·exp(−kσln), σln = √ln(1.0009) = 0.029993, μ = S̃·√1.0009 → 12.5 × 1.07778 × 1.00045 = 13.479
  const m = meanFromMinimum(12.5, 0.03, 2.5, 'lognormal');
  close(m, 13.479, 0.001);
  // round trip: the k-sigma lower fractile of a lognormal with that mean is the minimum again
  const sl = Math.sqrt(Math.log(1 + 0.03 ** 2));
  close((m / Math.sqrt(1 + 0.03 ** 2)) * Math.exp(-2.5 * sl), 12.5, 1e-9);
  // the page's burst case: about 8% above the minimum, β about 10
  close(m / 12.5 - 1, 0.08, 0.005);
  close(interference(9.53, 0.017, m, 0.03).beta, 10.05, 0.01);
  // k = 0: the value is the median (lognormal) or the mean (normal); no normal mean exists once kV ≥ 1
  close(meanFromMinimum(12.5, 0.03, 0, 'lognormal'), 12.5 * Math.sqrt(1 + 0.03 ** 2), 1e-12);
  assert.equal(meanFromMinimum(12.5, 0.03, 0, 'normal'), 12.5);
  assert.ok(Number.isNaN(meanFromMinimum(1, 0.5, 2, 'normal')));
});

test('the factors of the page and of the calculator do meet the share: a least value is rounded up', () => {
  const page = readFileSync(new URL('../src/content/docs/verify/reliability.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const [, a, b, c] = page.match(/A central factor of ([\d.]+) meets the share.*?then a factor of ([\d.]+) is enough\. With normal scatter instead of lognormal, the factor would have to be ([\d.]+):/)!.map(Number);
  const share = 1 - allocate(0.99, 8);
  for (const [k, vS, d] of [[a, 0.2, 'lognormal'], [b, 0.1, 'lognormal'], [c, 0.2, 'normal']] as const) {
    assert.ok(interference(1, 0.1, k, vS, d).pf <= share, `a factor of ${k} meets the share`);
    assert.ok(interference(1, 0.1, k - 0.01, vS, d).pf > share, `${k} is the least one with two decimals`);
    assert.equal(leastShown(factorForBeta(betaFor(share), 0.1, vS, d)), k, 'as the calculator shows it');
  }
  // 229 firings are one short of 99% at 90% confidence: 98.9996% is not shown as 99%
  assert.equal(mostShown(100 * lowerBound(229, 0, 0.9), 1), 98.9); assert.ok(mostShown(100 * lowerBound(230, 0, 0.9), 3) >= 99);
  assert.equal(mostShown(100 * (1 - phi(-5)), 4), 99.9999); assert.equal(mostShown(82.5, 1), 82.5); assert.equal(leastShown(Infinity), Infinity);
});
