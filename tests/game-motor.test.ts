import test from 'node:test';
import assert from 'node:assert/strict';
import { burnBack } from '../src/lib/grain.ts';
import { constantPort } from '../src/lib/erosive.ts';
import { LOOK_MOTOR as D, GAME_PROPELLANT as P, fire, frameAt, grainOd, portRadii, portMach, machAt, crackArea } from '../src/lib/game/motor.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const bb = burnBack({ od: grainOd(D), length: D.grainLength, segments: 1, burningEnds: 0, port: D.port });
const good = fire(D, { tempC: 20 }, bb);

test('the look-test motor meets the sample contract lines it claims', () => {
  assert.equal(good.burst, null);
  assert.ok(good.impulse >= 75e3, `impulse ${good.impulse}`);
  assert.ok(good.areaRatio <= 1.5, `area ratio ${good.areaRatio}`);
  assert.ok(D.caseOd <= 200);
  for (const tempC of [-40, 60]) {
    const f = fire(D, { tempC }, bb);
    assert.equal(f.burst, null);
    assert.ok(f.impulse >= 75e3, `${tempC} °C: impulse ${f.impulse}`);
    assert.ok(f.burstPressure >= 1.5 * f.peak, `${tempC} °C: burst ${f.burstPressure} against peak ${f.peak}`);
  }
});

test('the pressure balance holds: p = (rho a c* Kn)^(1/(1-n))', () => {
  const s = bb.steps[40], At = (Math.PI * D.throatD ** 2) / 4;
  const p = (kn: number) => ((P.rhoP * P.a * P.cStar * kn) / 1e9) ** (1 / (1 - P.n)), plain = fire(D, { tempC: 20, wear: 0, erosion: 0 }, bb);
  // with no erosive burning only the fall of the pressure along the port is left, and it takes 1 to 2% off
  const at = plain.frames.reduce((m, q) => (Math.abs(q.y - s.y) < Math.abs(m.y - s.y) ? q : m)); near(at.p, p(s.burnArea / At), 0.01);
  // a port much larger than the throat: the balance itself
  const small = { ...D, throatD: 15 }, a = fire(small, { tempC: 20, wear: 0, erosion: 0, holds: true }, bb).frames[0]; near(a.p, p(bb.steps[0].burnArea / ((Math.PI * 15 ** 2) / 4)), 1e-3); near(a.pHead, a.p, 1e-3);
});

test('a hot motor burns faster at a higher pressure, for nearly the same impulse', () => {
  const [hot, mid, cold] = [60, 20, -40].map((tempC) => fire(D, { tempC, wear: 0 }, bb)), [hot0, mid0] = [60, 20].map((tempC) => fire(D, { tempC, wear: 0, erosion: 0 }, bb));
  near(hot0.peak / mid0.peak, Math.exp((P.sigmaP * 40) / (1 - P.n)), 1e-4); near(hot.peak / mid.peak, Math.exp((P.sigmaP * 40) / (1 - P.n)), 2e-3); // a law with no erosive burning; with it the ends of the charge do not burn in step
  assert.ok(hot.burnTime < mid.burnTime && mid.burnTime < cold.burnTime);
  near(hot.impulse, cold.impulse, 0.04);
});

test('cracks raise the pressure as the burning area to the power 1/(1-n), and a well-sized case survives them', () => {
  const bad = fire(D, { tempC: -40, wear: 0, cracks: { count: 6, depth: 26 } }, bb), cold = fire(D, { tempC: -40, wear: 0 }, bb), [bad0, cold0] = [{ count: 6, depth: 26 }, undefined].map((cracks) => fire(D, { tempC: -40, wear: 0, erosion: 0, cracks }, bb));
  const s = bb.steps[0], k = (s.burnArea + crackArea({ count: 6, depth: 26 }, D.grainLength, bb.web, 0)) / s.burnArea;
  near(bad0.frames[0].p / cold0.frames[0].p, k ** (1 / (1 - P.n)), 1e-3); // the same flow pattern in the port, so the same share is lost along it
  assert.ok(bad.peak > 1.4 * cold.peak);
  assert.equal(bad.burst, null);
});

test('a long weld flaw leaves less wall, and the case bursts when the pressure reaches its strength', () => {
  const flaw = 0.6, f = fire(D, { tempC: 20, weldFlaw: flaw }, bb), ri = D.caseOd / 2 - D.wall, ro = ri + D.wall - flaw;
  near(f.burstPressure, (D.uts * D.jointEff * (ro * ro - ri * ri)) / (ro * ro + ri * ri), 1e-9);
  near(f.burstPressure, good.burstPressure / 2, 0.01);
  assert.ok(f.burst && f.burst.t > 0 && f.burst.t < good.burnTime);
  near(f.burst!.p, f.burstPressure, 1e-9);
  assert.equal(f.frames[f.frames.length - 1].t, f.burst!.t);
  near(frameAt(good, f.burst!.t).pHead, f.burstPressure, 1e-3); // on the sound motor's curve until it lets go
});

test('the crack area falls to zero as the web burns away', () => {
  assert.equal(crackArea({ count: 2, depth: 10 }, 100, 30, 0), 4000);
  assert.equal(crackArea({ count: 2, depth: 10 }, 100, 30, 25), 2000);
  assert.equal(crackArea({ count: 2, depth: 10 }, 100, 30, 31), 0);
  assert.equal(crackArea(undefined, 100, 30, 0), 0);
});

test('frames interpolate, and the pressure is zero before and after the burn', () => {
  const a = good.frames[20], b = good.frames[21], m = frameAt(good, (a.t + b.t) / 2);
  for (const k of ['p', 'pHead', 'y', 'yAft', 'eta', 'throat', 'F', 'hoop'] as const) near(m[k], (a[k] + b[k]) / 2, 1e-9, k);
  assert.equal(frameAt(good, -0.1).p, 0); assert.equal(frameAt(good, -0.1).pHead, 0);
  assert.equal(frameAt(good, good.burnTime + 1).F, 0);
});

test('the drawn burning surface has the port area of the burn-back', () => {
  const N = 2880, ang = Array.from({ length: N }, (_, i) => (2 * Math.PI * i) / N), R = grainOd(D) / 2;
  for (const y of [0, 5, 20]) {
    const area = portRadii(D.port, y, ang, R).reduce((s, r) => s + (r * r * Math.PI) / N, 0);
    const i = bb.steps.findIndex((s) => s.y >= y), b = bb.steps[i], a = bb.steps[Math.max(0, i - 1)];
    const want = b.y === a.y ? b.portArea : a.portArea + ((y - a.y) / (b.y - a.y)) * (b.portArea - a.portArea);
    near(area, want, 0.01, `y = ${y}`);
  }
  assert.ok(portRadii({ kind: 'circular', d: 60 }, 12, [0, 1, 2], 94).every((r) => Math.abs(r - 42) < 0.05));
  assert.ok(portRadii(D.port, 60, ang, R).every((r) => r === R));
});

test('Mach number: zero at the head end, continuous from the port into the nozzle, one at the throat', () => {
  const At = (Math.PI * D.throatD ** 2) / 4, A = bb.portArea0, Me = constantPort(A / At, P.gamma).M;
  assert.ok(portMach(0, Me, P.gamma) < 1e-6);
  near(machAt(D, { portArea: A, f: 1 }), Me, 1e-6);
  near(machAt(D, { area: A, downstream: false }), Me, 1e-6);
  near(machAt(D, { area: At, downstream: true }), 1, 1e-6);
  assert.ok(machAt(D, { area: At * 8, downstream: true }) > 3);
});
