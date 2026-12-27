import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acrossAt, alongModes, bulkEdge, bulkMode, gasAt, headOf, modesAt, responseAt, responseOf, spaces, stayTime, FEED, type Space } from '../src/lib/game/chamber.ts';
import { burnBackOf, choose, randomDesign, readDesign, setField, setPort, SANDBOX, FIELDS } from '../src/lib/game/contract.ts';
import { gripsOf } from '../src/game/shape.ts';
import { outlineOf, spaceOf } from '../src/game/geometry.ts';
import { constantPort } from '../src/lib/erosive.ts';
import { gasConstant } from '../src/lib/game/heat.ts';
import { longitudinal, soundSpeed, transverse } from '../src/lib/instability.ts';
import { burnBackFor, endSpaces, entranceOf, fire, freeSpace, frameAt, propOf, TERMS } from '../src/lib/game/motor.ts';

const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a - b) <= share * Math.abs(b), `${what}: ${a}, not ${b}`);
const s = spaceOf(SANDBOX), At = (Math.PI * SANDBOX.throatD ** 2) / 4, P = propOf(SANDBOX), now = { p: 7, throat: SANDBOX.throatD, portArea: 7000 };

test('the pressure falls along the port as momentum asks, and is 1 at the nozzle where the gas is slow', () => {
  const end = constantPort(7000 / At, P.gamma), L = s.length / 2, at = (x: number) => gasAt(SANDBOX, s, 7000, SANDBOX.throatD, x);
  near(at(headOf(s)).p, end.totalDrop, 1e-9, 'front'); near(at(-L).p / at(L - 1e-9).p, end.staticDrop, 1e-6, 'front ÷ end of the charge'); near(at(L - 1e-9).M, end.M, 1e-6, 'Mach at the end');
  for (let x = -L, was = Infinity; x < L; x += 20) { const v = at(x); assert.ok(v.p < was || x === -L); was = v.p; near(v.p * (1 + P.gamma * v.M * v.M), end.totalDrop, 1e-9, 'p + ρu²'); }
  const throat = s.path.reduce((q, v) => (v[1] < q[1] ? v : q))[0]; near(at(throat).M, 1, 0.02, 'Mach at the throat'); assert.ok(at(throat + 60).M > 1.5 && at(throat - 30).M < 0.6);
  assert.ok(gasAt(SANDBOX, s, 1.6 * At, SANDBOX.throatD, headOf(s)).p > 1.07, 'a tight port raises the pressure at the front');
});

test('an even tube rings as an organ pipe, and a wide space at each end lowers the first note', () => {
  alongModes([[400, 5000], [500, 5000], [300, 5000]], 3).forEach((w, i) => { near(w.k, ((i + 1) * Math.PI) / 1200, 1e-6, `mode ${i + 1}`); near(Math.abs(w.at(1200).p), 1, 1e-6, 'far end'); assert.ok(Math.abs(w.at(300).p - Math.cos(((i + 1) * Math.PI) / 4)) < 1e-6, 'shape'); });
  assert.ok(alongModes([[60, 20000], [900, 6000], [60, 20000]], 1)[0].k < Math.PI / 1020);
  // two equal spaces joined by a thin neck: a Helmholtz resonator, k² = (A/l)(1/V + 1/V)
  near(alongModes([[50, 40000], [400, 400], [50, 40000]], 1)[0].k, Math.sqrt((400 / 400) * (2 / (50 * 40000))), 0.05, 'neck');
});

test('with an even chamber the balance has its textbook parts', () => {
  const R = s.bore, tube: Space = { dome: 1e-6, length: 900, bore: R, path: [[450, R], [450.001, SANDBOX.throatD / 2], [500, 60]] }, A = Math.PI * R * R, m = modesAt(SANDBOX, tube, { ...now, portArea: A }), g = P.gamma, a = soundSpeed(g, P.tFlame, 8.314462618 / gasConstant(P));
  near(m[0].f, longitudinal(1, a, 900), 1e-3, '1L'); near(m[3].f, transverse(1.8412, a, 2 * R), 1e-9, '1T'); near(m[0].nozzle / m[0].turning, g + 1, 0.01, 'nozzle ÷ turning'); near(m[0].gain / m[0].turning, g * m[0].response, 0.01, 'gain ÷ turning');
  const tau = (A * 900e-9 * 7e6) / (gasConstant(P) * P.tFlame) / ((7 * At) / P.cStar); near(m[0].turning, 1 / (2 * tau), 0.01, 'time that the gas stays'); assert.equal(m[3].nozzle, 0);
});

test('the response of the burning starts at n, has a peak, and then dies away', () => {
  near(responseOf(1e-6, 7, 0.35), 0.35, 1e-3, 'slow change'); const v = [10, 100, 300, 600, 2000, 10000].map((f) => responseOf(f, 7, 0.35)); assert.ok(Math.max(...v) > 4 * 0.35 && v[5] < 0.35 && v[0] < v[1], v.join(' '));
  near(responseOf(100, 7, 0.35), responseOf(400, 14, 0.35), 1e-9, 'it goes with f ÷ r²');
});

test('particles calm the motor, a strong response shakes it, and an open port rings lower from side to side', () => {
  const calm = modesAt(SANDBOX, s, now), clear = modesAt({ ...SANDBOX, propellant: 'c' }, s, now), wild = modesAt({ ...SANDBOX, propellant: 'c' }, s, now, { ...FEED, response: 4 }), late = modesAt(SANDBOX, s, { ...now, portArea: 24000 });
  assert.ok(calm.every((m) => m.rate < 0)); assert.ok(clear[3].particles < 0.1 * calm[3].particles); assert.ok(wild.some((m) => m.rate > 0)); assert.ok(late[3].f < 0.6 * calm[3].f);
  for (const m of calm) near(m.rate, m.gain - m.nozzle - m.turning - m.particles, 1e-9, m.key); near(Math.abs(calm[0].along(headOf(s))), 1, 0.01, 'loudest at the front'); assert.ok(calm[0].along(0) ** 2 < 0.05, 'quiet in the middle');
  assert.ok(Math.abs(acrossAt(calm[3], 0)) < 1e-9, '1T on the axis'); near(acrossAt(calm[3], 1), 1, 1e-9, '1T at the wall'); near(acrossAt(calm[5], 0), 1, 1e-6, '1R on the axis');
});

test('the drawn space is the space of the model', () => {
  const o = outlineOf(SANDBOX); near(o[0][0], headOf(s), 1e-9, 'front'); assert.ok(o[0][1] < 1e-6); near(spaces(s, 7000)[1][0], SANDBOX.grainLength, 1e-9, 'port'); for (let i = 1; i < o.length; i++) assert.ok(o[i][0] >= o[i - 1][0]);
});

test('a handle on the motor moves its size by what the pointer moved', () => {
  const back = (key: string, moved: number) => { const g = gripsOf(SANDBOX).find((q) => q.key === key)!, d = setField(SANDBOX, key, g.value(SANDBOX, moved), true), h = gripsOf(d).find((q) => q.key === key)!; return h.at[g.along ? 0 : 1] - g.at[g.along ? 0 : 1]; };
  for (const [key, moved, slack] of [['caseOd', 12, 0.6], ['grainLength', -50, 3], ['dome', -14, 2], ['throatD', 3, 0.1], ['exitD', 6, 0.1], ['coneDeg', 20, 3]] as const) assert.ok(Math.abs(back(key, moved) - moved) <= slack, `${key}: ${back(key, moved)}`);
});

test('the envelope is gone, and an old link that has one still opens', () => {
  assert.ok(!FIELDS.some((f) => f.key.startsWith('env'))); const d = readDesign({ ...SANDBOX, envD: 240, envL: 1300 })!; assert.ok(d && !('envD' in d) && !('envL' in d));
});

test('the free volumes at the ends of the charge are those of the drawn chamber', () => {
  let seed = 11; const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (const d of [SANDBOX, setField(SANDBOX, 'dome', 0.3, true), setField(SANDBOX, 'endInsulation', 14, true), setField(SANDBOX, 'throatD', 68, true), choose(SANDBOX, 'caseMat', 'carbon'), ...Array.from({ length: 60 }, () => randomDesign(r))]) {
    const v = spaceOf(d), bb = burnBackOf(d, 160), t = spaces(v, bb.portArea0), [front, aft] = endSpaces(d), m = JSON.stringify(d); near(front, t[0][0] * t[0][1], 1e-9, `front ${m}`); near(aft, t[2][0] * t[2][1], 1e-9, `aft ${m}`);
    entranceOf(d).forEach(([x, rad], i) => { near(d.grainLength / 2 + x, v.path[i][0], 1e-9, 'x'); near(rad, v.path[i][1], 1e-9, 'r'); }); if ((d.segments ?? 1) === 1) near(freeSpace(d, bb), t.reduce((q, [l, a]) => q + l * a, 0), 0.002, m);
  }
});

test('insulation in two thicknesses: what the thicker part fills is not gas', () => {
  const T: MotorDesign = { ...SANDBOX, insulation: 2, grainLength: 1100, port: { kind: 'circular', d: 60 } }, slots = { kind: 'slots', slots: 10, coreD: 60, slotW: 11, slotD: 150 } as const;
  for (const [name, d] of [['rear slots', { ...T, rear: { port: slots, share: 0.3 } }], ['segments', { ...T, segments: 3, ends: 2 }], ['grooves', { ...T, grooves: { n: 2, width: 14, d: 130 } }]] as [string, MotorDesign][]) {
    // the bore of the case inside its insulation, length by length, and the gaps between the segments, where the case has the thick insulation as well
    const two = { ...d, hotInsulation: 9 }, bb = burnBackFor(two), [front, aft] = endSpaces(two), charge = bb.cells!.reduce((v, c) => v + c.caseArea * (c.to - c.from), 0), gaps = bb.cells!.reduce((v, c, i, all) => v + (i ? c.from - all[i - 1].to : 0), 0) * Math.PI * (two.caseOd / 2 - two.wall - 9) ** 2;
    near(freeSpace(two, bb), front + aft + charge + gaps - bb.propVolume, 1e-9, name);
  }
});

test('how long the gas stays: gas held ÷ flow, whatever the pressure', () => {
  const V = 7.2e6; for (const p of [1, 7, 15]) near(stayTime(V, At, P.cStar, P.gamma), (V * 1e-9 * p * 1e6) / (gasConstant(P) * P.tFlame) / ((p * At) / P.cStar), 1e-6, `${p} MPa`); near(1000 * stayTime(V, At, P.cStar, P.gamma), 7.69, 1e-3, 'ms');
});

test('the bulk mode: the edge of the balance, and which chambers are too small', () => {
  for (const [n, O, tau] of [[0.25, 6.7, 0.068], [0.35, 4.51, 0.142], [0.45, 3.15, 0.224]]) { const e = bulkEdge(n)!; near(e.O, O, 0.002, `Ω at n ${n}`); near(e.tau, tau, 0.004, `stay time at n ${n}`); near(responseAt(e.O, n)[0], 1, 1e-6, 'in step'); near(responseAt(e.O, n)[1], e.O * e.tau, 1e-9, 'ahead'); }
  assert.equal(bulkEdge(0.1), null, 'a burn rate that hardly follows the pressure never puffs'); near(responseAt((2 * Math.PI * 658 * 1.8e-7) / 0.008 ** 2, 0.35)[0], responseOf(658, 8, 0.35), 1e-12, 'the same response as the notes of the chamber'); near(responseAt(1e-9, 0.35)[0], 0.35, 1e-6, 'slow change');
  // which side is the unstable one: τ·s = R(s) − 1 has a root that grows just below the edge. R along the real direction from its values on the imaginary axis (it is analytic: dR/ds = dR/d(iω))
  const e = bulkEdge(0.35)!, h = 1e-5, a = responseAt(e.O - h, 0.35), b = responseAt(e.O + h, 0.35), dR = [(b[1] - a[1]) / (2 * h), -(b[0] - a[0]) / (2 * h)], grows = (tau: number) => { const x = [dR[0] - tau, dR[1]], f = [0, responseAt(e.O, 0.35)[1] - tau * e.O]; return -(f[0] * x[0] + f[1] * x[1]) / (x[0] ** 2 + x[1] ** 2); }; assert.ok(grows(0.95 * e.tau) > 0 && grows(1.05 * e.tau) < 0);
  const rate = (d: typeof SANDBOX, p: number, tempC: number) => { const q = propOf(d); return q.a * Math.exp(q.sigmaP * (tempC - 20)) * p ** q.n; };
  const f = fire(SANDBOX, { tempC: 20, holds: true }), g = f.frames[0], ok = bulkMode(SANDBOX, s, { p: g.p, throat: g.throat, portArea: 0, rate: rate(SANDBOX, g.p, 20), free: g.free }); assert.ok(ok.margin > 10 && ok.choked, `${ok.margin}`); near(ok.lStar / ok.lStarNeeded, ok.margin, 1e-9, 'L*'); near(ok.lStar, 4.97, 0.005, 'L* of the sandbox, m'); near(ok.stay, 7.7, 0.01, 'ms');
  let d = setPort(SANDBOX, 'circular'); for (const [k, v] of [['d', 40], ['grainLength', 500], ['throatD', 60]] as const) d = setField(d, k, v, true);
  const g0 = fire(d, { tempC: -40, holds: true, off: TERMS }).frames[0], old = bulkMode(d, spaceOf(d), { p: g0.p, throat: 60, portArea: 0, rate: rate(d, g0.p, -40), free: g0.free }); near(old.margin, 0.249, 0.005, 'too small, at the 0.167 MPa of a motor that delivers all of its c*'); near(old.f, 15.6, 0.005, 'puffs in a second'); near(old.lStarNeeded, 4.25, 0.005, 'L* needed');
  const q = fire(d, { tempC: -40, holds: true }), at = (t: number) => { const w = frameAt(q, t); return bulkMode(d, spaceOf(d), { p: w.p, throat: w.throat, portArea: 0, rate: rate(d, w.p, -40), free: w.free }); }; near(at(0).margin, 0.237, 0.005, 'too small, at 0.155 MPa'); near(at(0).f, 14.8, 0.005, 'puffs in a second'); near(at(0).lStar, 1.06, 0.005, 'L*'); near(at(0).lStarNeeded, 4.46, 0.005, 'L* needed'); assert.ok(!at(0).choked && at(6).choked && at(6).margin < 1 && at(25).margin > 1, 'the throat chokes later, and the chamber grows out of it');
  const p1 = bulkMode(SANDBOX, s, now), p2 = bulkMode(SANDBOX, s, { ...now, p: 3.5 }); near(p2.lStarNeeded / p1.lStarNeeded, 2 ** (2 * P.n), 1e-9, 'p^−2n'); assert.equal(bulkMode(SANDBOX, s, now, { ...FEED, response: 0.4 }).margin, Infinity, 'a weak response'); assert.equal(bulkMode(SANDBOX, s, now, { ...FEED, response: 3 }).margin, 0, 'more gas than the throat takes, even for a slow change');
  // over a whole burn the least margin is in the tail, where the pressure is low, and not at ignition
  // the throat opens less in version 7 than the 1 mm of version 6 (5 and 6.3 there), so the margin is larger; with a throat that stays as drawn both have the same
  for (const [tempC, start, least, wear] of [[-40, 12.6, 5.4, 1], [20, 16, 6.8, 1], [-40, 12.6, 5.57, 0], [20, 16, 7.04, 0]]) { const w = fire(SANDBOX, { tempC, holds: true, wear }), m = w.frames.slice(0, -1).map((q) => ({ t: q.t, ...bulkMode(SANDBOX, s, { p: q.p, throat: q.throat, portArea: 0, rate: rate(SANDBOX, q.p, tempC), free: q.free }) })).filter((q) => q.choked), low = m.reduce((a, b) => (b.margin < a.margin ? b : a)); near(m[0].margin, start, 0.01, 'at ignition'); near(low.margin, least, 0.02, 'the least'); assert.ok(low.t > w.action, 'in the tail'); }
});
