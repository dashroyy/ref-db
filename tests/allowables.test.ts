import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalCdf, normalQuantile, noncentralTCdf, toleranceFactor, kAApprox, kBApprox, sampleStats, basisValues, retention, tQuantile, maxNormedResidual, andersonDarling } from '../src/lib/allowables.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('normal distribution helpers', () => {
  close(normalCdf(0), 0.5, 1e-9);
  close(normalCdf(1.959964), 0.975, 1e-6);
  close(normalQuantile(0.9), 1.281552, 1e-5);
  close(normalQuantile(0.99), 2.326348, 1e-5);
  close(normalQuantile(0.01), -2.326348, 1e-5);
});

test('noncentral t with δ = 0 is the central t', () => {
  close(noncentralTCdf(0, 10, 0), 0.5, 1e-6);
  close(noncentralTCdf(1.812461, 10, 0), 0.95, 1e-4); // t_0.95, ν = 10
});

test('tolerance factors match published one-sided tables (95% confidence)', () => {
  // [n, k for 90% (B-basis), k for 99% (A-basis)]
  const table: [number, number, number][] = [[5, 3.407, 5.741], [10, 2.355, 3.981], [20, 1.926, 3.295], [30, 1.778, 3.064], [100, 1.527, 2.684]];
  for (const [n, kB, kA] of table) {
    close(toleranceFactor(n, 0.9), kB, 0.003, `kB n=${n}`);
    close(toleranceFactor(n, 0.99), kA, 0.003, `kA n=${n}`);
  }
});

test("CMH-17's approximations are within 1% from n = 10", () => {
  for (const n of [10, 15, 20, 30, 50, 100]) {
    assert.ok(Math.abs(kBApprox(n) / toleranceFactor(n, 0.9) - 1) < 0.01);
    assert.ok(Math.abs(kAApprox(n) / toleranceFactor(n, 0.99) - 1) < 0.01);
  }
});

test('sample statistics use n − 1', () => {
  const s = sampleStats([1, 2, 3, 4]);
  close(s.mean, 2.5, 1e-12);
  close(s.sd, Math.sqrt(5 / 3), 1e-12);
});

test('worked example: 20 tests give B 442.6 and A 430.3 MPa; five tests give less', () => {
  const xs = [471, 458, 463, 449, 467, 455, 476, 452, 461, 444, 468, 459, 457, 472, 450, 464, 446, 462, 456, 469];
  const b = basisValues(xs);
  close(b.mean, 459.95, 1e-9);
  close(b.sd, 8.99, 0.01);
  close(b.B, 442.6, 0.1);
  close(b.A, 430.3, 0.1);
  const b5 = basisValues(xs.slice(0, 5));
  assert.ok(b5.A < b.A - 15); // fewer tests, bigger k, lower allowable
});

test('retention curves interpolate and refuse to extrapolate', () => {
  close(retention('al', 100), 0.9, 1e-12);
  close(retention('al', 125), 0.79, 1e-12);
  close(retention('steel', 20), 1, 1e-12);
  assert.ok(Number.isNaN(retention('al', 400)));
});

// the calculator's default data: 20 coupon results, MPa
const COUPONS = [471, 458, 463, 449, 467, 455, 476, 452, 461, 444, 468, 459, 457, 472, 450, 464, 446, 462, 456, 469];

test('Student t quantiles', () => {
  close(tQuantile(0.975, 10), 2.228, 0.002); // published tables
  close(tQuantile(0.975, 30), 2.042, 0.002);
});

test('maximum normed residual: critical values and an outlier (CMH-17, two-sided α = 0.05)', () => {
  // the published table (CMH-17 Vol 1 and ASTM E178): n 10 2.290, 20 2.709, 30 2.908, 50 3.128
  const spread = (n: number) => Array.from({ length: n }, (_, i) => normalQuantile((i + 0.5) / n));
  for (const [n, C] of [[10, 2.29], [20, 2.709], [30, 2.908], [50, 3.128]] as const) close(maxNormedResidual(spread(n)).critical, C, 0.002, `n = ${n}`);
  const r = maxNormedResidual(COUPONS);
  close(r.mnr, 1.7845, 1e-3); assert.equal(r.outlier, false);
  const bad = maxNormedResidual([...COUPONS.slice(0, 19), 400]);
  assert.equal(bad.outlier, true); assert.equal(bad.value, 400);
});

test('Anderson–Darling: the coupons pass, an exponential sample fails', () => {
  // independent evaluation of AD and the CMH-17 observed significance level
  const ad = (xs: number[]) => {
    const n = xs.length, m = xs.reduce((a, b) => a + b, 0) / n, s = Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1));
    const F = [...xs].sort((a, b) => a - b).map((x) => normalCdf((x - m) / s));
    let sum = 0;
    for (let i = 1; i <= n; i++) sum += (2 * i - 1) * (Math.log(F[i - 1]) + Math.log(1 - F[n - i]));
    const A = -n - sum / n, As = (1 + 4 / n - 25 / (n * n)) * A;
    return { A, osl: 1 / (1 + Math.exp(-0.48 + 0.78 * Math.log(As) + 4.58 * As)) };
  };
  const r = andersonDarling(COUPONS), ref = ad(COUPONS);
  close(r.ad, ref.A, 1e-9); close(r.osl, ref.osl, 1e-9);
  close(r.osl, 0.797, 0.002); assert.equal(r.normal, true);
  const expo = Array.from({ length: 20 }, (_, i) => -Math.log(1 - (i + 0.5) / 20));
  const e = andersonDarling(expo);
  assert.ok(e.osl < 0.05, `OSL ${e.osl}`); assert.equal(e.normal, false);
});
