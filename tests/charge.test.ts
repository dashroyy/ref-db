import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loading, relativeGrowth, closingRise, springPreload, liftOffG, supportLoad, boreHoop, collapsePressure, gapFill, tubeArea, entryFor } from '../src/lib/charge.ts';
import { constantPort, rt0 } from '../src/lib/erosive.ts';

const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('the same case holds most propellant when the charge is bonded to it', () => {
  const base = { D: 150, L: 1000, port: 50, insulation: 2, sleeve: 0, endSpace: 20, rho: 1770 };
  const bonded = loading({ ...base, layer: 0 }), potted = loading({ ...base, layer: 1.5 }), cart = loading({ ...base, layer: 3, sleeve: 2, endSpace: 60 });
  assert.ok(bonded.mass > potted.mass && potted.mass > cart.mass);
  near(bonded.od, 146); near(cart.od, 136);
  // by hand: π/4·(146² − 50²)·980 / (π/4·150²·1000)
  near(bonded.loading, ((146 ** 2 - 50 ** 2) * 980) / (150 ** 2 * 1000), 1e-12);
  assert.equal(loading({ ...base, layer: 60 }).mass, 0); // no negative mass
});

test('the gap and the spring follow the relative growth', () => {
  const g = { alphaP: 80e-6, alphaC: 12.3e-6 };
  near(relativeGrowth(g, 1000, 100), 6.77, 1e-9); // the 6.8 mm of the propellant page
  near(relativeGrowth(g, 1000, closingRise(g, 1000, 3)), 3, 1e-9);
  const s = { k: 100, x0: 5 };
  near(springPreload(s, g, 1000, 0), 500);
  assert.ok(springPreload(s, g, 1000, 40) > 500 && springPreload(s, g, 1000, -40) < 500);
  assert.equal(springPreload(s, g, 1000, -100), 0); // the charge has shrunk away from the spring
  near(liftOffG(98.0665, 10), 1);
});

test('the support carries the pressure drop on the face and the inertia', () => {
  const r = supportLoad({ pHead: 10, portToThroat: 2, gamma: 1.2, faceArea: 10000, mass: 20, accelG: 10 });
  const c = constantPort(2, 1.2);
  near(r.drop, 10 - 10 / c.staticDrop); near(r.gas, r.drop * 10000); near(r.inertia, 1961.33);
  assert.ok(supportLoad({ pHead: 10, portToThroat: 6, gamma: 1.2, faceArea: 10000, mass: 20, accelG: 10 }).gas < r.gas / 5);
});

test('Lamé: equal pressures only compress the tube, and a full difference pulls the bore open', () => {
  near(boreHoop(20, 50, 7, 7), -7);
  near(boreHoop(20, 50, 7, 0), (7 * (2500 + 400)) / (2500 - 400));
  near(boreHoop(20, 50, 0, 7), (-2 * 7 * 2500) / 2100);
  // a thin tube tends to p·R/t
  near(boreHoop(99.5, 100.5, 1, 0) / 100, 1, 0.01);
  near(collapsePressure(200, 0.5, 2, 50) / collapsePressure(200, 0.5, 1, 50), 8);
});

test('the gap fills behind the port: a small entry leaves a large difference, a large one almost none', () => {
  const V = Math.PI * 100 * 2 * 800, base = { p: 7, tRise: 0.02, V, cd: 0.8, gamma: 1.2, RT: rt0(1540, 1.2) };
  const peak = (A: number) => gapFill({ ...base, A }).peak;
  assert.ok(peak(5) > peak(20) && peak(20) > peak(100));
  assert.ok(peak(2000) < 0.05 && peak(1) < 7);
  // the result does not depend on the time step
  near(gapFill({ ...base, A: 20, n: 4000 }).peak, gapFill({ ...base, A: 20, n: 16000 }).peak, 0.01);
  // V/A sets the lag: half the volume and half the entry give the same difference
  near(gapFill({ ...base, V: V / 2, A: 10 }).peak, peak(20), 1e-9);
  const r = gapFill({ ...base, A: 20 });
  assert.ok(r.gap.every((q, k) => q <= r.port[k] + 1e-9) && Math.abs(r.gap.at(-1)! - 7) < 0.2);
});

test('a tube that burns on both surfaces is neutral and burns for half the time', () => {
  near(tubeArea(20, 50, 100, 0, true), tubeArea(20, 50, 100, 14, true));
  assert.ok(tubeArea(20, 50, 100, 29, false) > 2.4 * tubeArea(20, 50, 100, 0, false));
  assert.equal(tubeArea(20, 50, 100, 15.1, true), 0);
});

test('the entry for a wanted difference gives that difference back', () => {
  const V = Math.PI * 122 * 2 * 800, base = { p: 7, tRise: 0.02, V, cd: 0.8, gamma: 1.2, RT: rt0(1540, 1.2) };
  const A = entryFor(base, 0.5);
  near(gapFill({ ...base, A }).peak, 0.5, 0.02);
  assert.ok(entryFor(base, 0.2) > A && Number.isNaN(entryFor(base, 0)));
});

test('the worked example of the charge design page', () => {
  const base = { D: 150, L: 1000, port: 50, rho: 1770, insulation: 2 };
  const b = loading({ ...base, layer: 0, sleeve: 0, endSpace: 20 }).mass, f = loading({ ...base, layer: 2, sleeve: 2, endSpace: 60 }).mass;
  near(b, 25.6, 0.05); near(f, 21.6, 0.05); near((1 - f / b) * 100, 16, 0.5);
  const g = { alphaP: 80e-6, alphaC: 12.3e-6 }, s = { k: 150, x0: 6 }, m = Math.PI * (60 ** 2 - 22 ** 2) * 800 * 1770e-9;
  near(2 - relativeGrowth(g, 60, -60), 2.24, 0.005); near(2 - relativeGrowth(g, 60, 40), 1.84, 0.005);
  near(springPreload(s, g, 800, -60), 413, 0.6); near(springPreload(s, g, 800, 40), 1225, 0.6); near(liftOffG(springPreload(s, g, 800, -60), m), 3.0, 0.05);
  const r = supportLoad({ pHead: 7, portToThroat: 2.2, gamma: 1.2, faceArea: Math.PI * (60 ** 2 - 22 ** 2), mass: m, accelG: 10 });
  near(r.gas / 1000, 5.9, 0.05); near(r.inertia / 1000, 1.4, 0.05); near(r.total / 3000, 2.4, 0.05);
  const V = Math.PI * (62 ** 2 - 60 ** 2) * 800, A = entryFor({ p: 7, tRise: 0.02, V, cd: 0.8, gamma: 1.2, RT: rt0(1540, 1.2) }, 0.5);
  near(A, 284, 1); near((A * 800) / V, 0.37, 0.005);
});
