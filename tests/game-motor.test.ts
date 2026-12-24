import test from 'node:test';
import assert from 'node:assert/strict';
import { burnBack, portOutline, type Port } from '../src/lib/grain.ts';
import { constantPort } from '../src/lib/erosive.ts';
import { threadedClosure } from '../src/lib/closures.ts';
import { SANDBOX, choose, setField } from '../src/lib/game/contract.ts';
import { LOOK_MOTOR as D, GAME_PROPELLANT as P, caseRi, closureOf, crackArea, fire, frameAt, grainOd, machAt, metalOf, portMach, portRadii, ringOf, strengths, type MotorDesign } from '../src/lib/game/motor.ts';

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
  const p = (kn: number, cEff: number) => ((P.rhoP * P.a * cEff * P.cStar * kn) / 1e9) ** (1 / (1 - P.n)), // the c* that is delivered
     plain = fire(D, { tempC: 20, wear: 0, erosion: 0 }, bb);
  // with no erosive burning only the fall of the pressure along the port is left, and it takes 1 to 2% off
  const at = plain.frames.reduce((m, q) => (Math.abs(q.y - s.y) < Math.abs(m.y - s.y) ? q : m)); near(at.p, p(s.burnArea / At, at.cEff), 0.01);
  // a port much larger than the throat: the balance itself
  const small = { ...D, throatD: 15 }, a = fire(small, { tempC: 20, wear: 0, erosion: 0, holds: true }, bb).frames[0]; near(a.p, p(bb.steps[0].burnArea / ((Math.PI * 15 ** 2) / 4), a.cEff), 1e-3); near(a.pHead, a.p, 1e-3);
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

test('a thread holds what its half in shear and the ring round it hold, and the ring grows with what the case holds', () => {
  const own = (d: MotorDesign, rise: number) => { const ri = caseRi(d), wound = metalOf(d).look === 'wound', uts = wound ? closureOf(d).uts : d.uts, m = { uts, yield: uts }, c = threadedClosure({ ds: 2 * ri, dT: wound ? d.caseOd : 2 * ri, t: wound ? rise : d.wall + rise, pitch: 0.01 * d.caseOd, Le: 0.06 * d.caseOd, caseMat: m, closureMat: m }).checks.find((q) => q.key === 'net')!; return uts / c.s; };
  for (const caseMat of ['d6ac', 'aluminium', 'al2219', 'maraging', 'carbon', 'glass']) for (const caseOd of [100, 200, 350]) { const d = setField(choose(choose(SANDBOX, 'caseMat', caseMat), 'joint', 'thread'), 'caseOd', caseOd, true, true), s = strengths(d), wound = metalOf(d).look === 'wound', at = `${caseMat} ${caseOd}`, shear = (0.577 * Math.min(d.uts, closureOf(d).uts) * 0.06 * d.caseOd) / caseRi(d);
    near(s.closure, Math.min(shear, own(d, ringOf(d))), 1e-9, at); assert.ok(s.closure >= 1.04 * Math.min(s.case, s.dome), `${at}: the case goes first`); assert.ok(ringOf(d) >= 0.02 * d.caseOd && ringOf(d) <= 0.09 * d.caseOd, at); assert.ok(own(d, wound ? 1 : 0.1) < own(d, ringOf(d)), at);
    const thick = setField(d, 'wall', 1.6 * d.wall, true); assert.ok(ringOf(thick) >= ringOf(d), at); if (wound) { assert.ok(ringOf(d) > 0.03 * d.caseOd, at); assert.ok(ringOf(choose(d, 'closureMat', 'steel')) < ringOf(d), `${at}: a stronger ring is thinner`); } }
  const al = choose(choose(SANDBOX, 'caseMat', 'aluminium'), 'joint', 'thread'); assert.ok(ringOf(setField(al, 'wall', 8, true)) > 1.2 * 4, 'the 4 mm that every thread had was too thin'); assert.ok(own(setField(al, 'wall', 8, true), 4) < Math.min(strengths(setField(al, 'wall', 8, true)).case, strengths(setField(al, 'wall', 8, true)).dome));
});

test('the crack area falls to zero as the web burns away', () => {
  assert.equal(crackArea({ count: 2, depth: 10 }, 100, 30, 0), 4000);
  assert.equal(crackArea({ count: 2, depth: 10 }, 100, 30, 25), 2000);
  assert.equal(crackArea({ count: 2, depth: 10 }, 100, 30, 31), 0);
  assert.equal(crackArea(undefined, 100, 30, 0), 0);
});

test('frames interpolate, and the pressure is zero before and after the burn', () => {
  const a = good.frames[20], b = good.frames[21], m = frameAt(good, (a.t + b.t) / 2);
  for (const k of ['p', 'pHead', 'y', 'yAft', 'eta', 'throat', 'F', 'hoop', 'mdot', 'free', 'cEff'] as const) near(m[k], (a[k] + b[k]) / 2, 1e-9, k);
  assert.equal(frameAt(good, -0.1).p, 0); assert.equal(frameAt(good, -0.1).pHead, 0);
  assert.equal(frameAt(good, good.burnTime + 1).F, 0); assert.equal(frameAt(good, good.burnTime + 1).mdot, 0);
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

test('portRadii: the same surface as the outline points spread one by one, on random ports, many times quicker', () => {
  // the older method: each point of the outline spreads as a circle of radius y, and the surface is the outermost of them
  const slow = (port: Port, y: number, angles: number[], R: number, ds: number) => {
    const pts = portOutline(port, ds);
    return angles.map((a) => { const ex = Math.cos(a), ey = Math.sin(a); let r = 0; for (const [px, py] of pts) { const c = px * ey - py * ex; if (Math.abs(c) <= y) r = Math.max(r, px * ex + py * ey + Math.sqrt(y * y - c * c)); } return Math.min(R, r); });
  };
  let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 30; i++) {
    const R = 40 + 160 * r(), k = R / 94, tipD = k * (60 + 100 * r()), slotD = k * (60 + 100 * r()), coreD = Math.min(slotD - 6 * k, k * (40 + 80 * r())), slots = 2 + Math.floor(9 * r());
    const port: Port = i % 3 === 0 ? { kind: 'star', points: 3 + Math.floor(10 * r()), tipD, valleyD: Math.min(tipD - 6 * k, k * (24 + 116 * r())) } : i % 3 === 1 ? { kind: 'slots', slots, coreD, slotD, slotW: Math.min(k * (4 + 20 * r()), (Math.PI * coreD * 0.85) / slots) } : { kind: 'circular', d: tipD };
    const ang = Array.from({ length: 90 }, () => 20 * r() - 10); // any turn, in any order
    for (const y of [1.5, 6, 20, 45].map((v) => v * k)) { const a = portRadii(port, y, ang, R), b = slow(port, y, ang, R, 0.1 * k); a.forEach((v, j) => assert.ok(Math.abs(v - b[j]) < 0.01 * k, `${JSON.stringify(port)} y ${y} at ${ang[j]}: ${v} against ${b[j]}`)); }
  }
  const table = () => { const t0 = performance.now(); for (let k = 0; k <= 60; k++) portRadii(D.port, k, Array.from({ length: 289 }, (_, i) => (i * Math.PI) / 144), 94); return performance.now() - t0; };
  assert.ok(Math.min(...Array.from({ length: 5 }, table)) < 30, 'the 61 steps of the 3D charge, about 100 ms in the older method');
});

test('what leaves through the nozzle is the charge, also with a worn throat and a slotted port', () => {
  const slotted = { ...D, port: { kind: 'slots', slots: 9, coreD: 70, slotW: 10.5, slotD: 106 } as const, throatD: 48 };
  for (const d of [D, slotted, { ...D, port: { kind: 'circular', d: 80 } as const }]) for (const tempC of [-40, 60]) {
    const f = fire(d, { tempC, holds: true });
    let kg = 0; f.frames.forEach((q, i) => { if (i) { const b = f.frames[i - 1]; kg += ((q.mdot + b.mdot) / 2) * (q.t - b.t); if (q.p > 0.2) near(q.mdot, (q.p * (Math.PI / 4) * q.throat ** 2) / (q.cEff * P.cStar), 1e-9, 'p·At ÷ delivered c*'); } });
    near(kg, f.propMass, 0.002, `${d.port.kind} at ${tempC} °C`);
  }
});

test('Mach number: zero at the head end, continuous from the port into the nozzle, one at the throat', () => {
  const At = (Math.PI * D.throatD ** 2) / 4, A = bb.portArea0, Me = constantPort(A / At, P.gamma).M;
  assert.ok(portMach(0, Me, P.gamma) < 1e-6);
  near(machAt(D, { portArea: A, f: 1 }), Me, 1e-6);
  near(machAt(D, { area: A, downstream: false }), Me, 1e-6);
  near(machAt(D, { area: At, downstream: true }), 1, 1e-6);
  assert.ok(machAt(D, { area: At * 8, downstream: true }) > 3);
});
