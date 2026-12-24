import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chamberStep, chamberTime, equilibriumPressure, massIn, massOut } from '../src/lib/ballistics.ts';
import { gammaFn, rt0 } from '../src/lib/erosive.ts';

const near = (a: number, b: number, share: number, what = '') => assert.ok(Math.abs(a - b) <= share * Math.abs(b), `${what}: ${a}, not ${b}`);

test('the time constant is the gas held over the gas that leaves', () => {
  const V = 0.0072, At = (Math.PI / 4) * 0.0429 ** 2, c = 1540, g = 1.2, p = 6e6;
  near(chamberTime(V, At, c, g), ((p * V) / rt0(c, g)) / ((p * At) / c), 1e-12, 'pV/RT over pA/c*');
  near(chamberTime(V, At, c, g), V / (gammaFn(g) ** 2 * c * At), 1e-12, 'L*/(Γ²c*)');
  near(chamberTime(V, At, c, g), 7.7e-3, 0.01, 'about 8 ms for 7 litres on a 43 mm throat');
});

test('the step is the exact answer of the balance, and small steps give the same as one large step', () => {
  const pEq = 6, n = 0.35, tau = 0.0077, T = 0.02;
  let q = 0.1; const N = 200000, h = T / N; // Heun on tau·dp/dt = pEq^(1−n)·p^n − p
  const f = (p: number) => (pEq ** (1 - n) * p ** n - p) / tau;
  for (let i = 0; i < N; i++) { const a = f(q), b = f(q + h * a); q += (h * (a + b)) / 2; }
  near(chamberStep(0.1, pEq, n, T, tau), q, 1e-8, 'against 200,000 small steps');
  let s = 0.1; for (let i = 0; i < 50; i++) s = chamberStep(s, pEq, n, T / 50, tau);
  near(chamberStep(0.1, pEq, n, T, tau), s, 1e-12, 'fifty steps');
});

test('it goes to the equilibrium from both sides, and a small error dies with τ/(1 − n)', () => {
  const b = { rhoP: 1780, a: 4.05, n: 0.35, cStar: 1540, kn: 200 }, p = equilibriumPressure(b);
  near(massIn(b, p), massOut(b, p), 1e-12);
  for (const from of [0.1, 2 * p]) near(chamberStep(from, p, b.n, 1, 0.01), p, 1e-12, `from ${from}`);
  near(chamberStep(p * 1.001, p, b.n, 0.01 / (1 - b.n), 0.01) / p - 1, 0.001 / Math.E, 1e-3, 'one e-fold');
  near(chamberStep(p, p, b.n, 0.004, 0.01), p, 1e-12, 'it stays there');
});

test('with nothing burning the chamber blows down', () => {
  near(chamberStep(5, 0, 0.35, 0.02, 0.01), 5 * Math.exp(-2), 1e-12);
});
