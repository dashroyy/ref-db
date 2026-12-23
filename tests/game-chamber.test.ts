import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acrossAt, alongModes, gasAt, headOf, modesAt, responseOf, spaces, FEED, type Space } from '../src/lib/game/chamber.ts';
import { readDesign, setField, SANDBOX, FIELDS } from '../src/lib/game/contract.ts';
import { gripsOf } from '../src/game/shape.ts';
import { outlineOf, spaceOf } from '../src/game/geometry.ts';
import { constantPort } from '../src/lib/erosive.ts';
import { gasConstant } from '../src/lib/game/heat.ts';
import { longitudinal, soundSpeed, transverse } from '../src/lib/instability.ts';
import { propOf } from '../src/lib/game/motor.ts';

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
