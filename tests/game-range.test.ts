// The range: several jets that join, a long burn that is run through, the low flame after a boost, and the numbers of the static-firing page about such motors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { burnBackFor, fire, type Firing, type MotorDesign } from '../src/lib/game/motor.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { AGAIN, LONG, RUSH, SOON, endOf, mayRunThrough, paceAt, sights } from '../src/lib/game/acoustics.ts';
import { jetOf, noiseOf } from '../src/lib/game/exhaust.ts';
import { crowdOf, joined } from '../src/game/plume.ts';
import { burnBack3, type Length } from '../src/lib/grain3d.ts';
import { readTrace, reduceFiring } from '../src/lib/firing.ts';
import { divergence, thrustCoefficient } from '../src/lib/nozzle.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m}: ${a}, not ${b}`), run = (d: MotorDesign) => fire(d, { tempC: 20, holds: true }, burnBackFor(d));
const many = (n: number): MotorDesign => ({ ...SANDBOX, nozzles: n } as MotorDesign), END: MotorDesign = { ...SANDBOX, port: { kind: 'end' }, grainLength: 500, throatD: 13, exitD: 40, insulation: 10 } as MotorDesign;

test('one nozzle: a point of the jet is where it was', () => {
  const c = crowdOf(SANDBOX); assert.equal(c.n, 1); for (const [x, y, z] of [[0, 0, 0], [3, 1, -2], [40, 0.3, 0.4]]) assert.deepEqual(joined(c, x, y, z), [x, Math.hypot(y, z)]);
});

test('several nozzles: at the exits each jet is that of a small nozzle, far away they are one jet as large as all', () => {
  for (const n of [2, 3, 4, 6]) {
    const c = crowdOf(many(n)); assert.equal(c.n, n); near(c.n * c.own ** 2, 1, 1e-12, 'the same area'); assert.ok(c.at > c.own, 'the exits do not touch the axis');
    for (let k = 0; k < n; k++) { // at the exit the lip of each nozzle is at 1, its axis at 0
      const t = (2 * Math.PI * k) / n, [, axis] = joined(c, 0, c.at * Math.cos(t), c.at * Math.sin(t)), [, lip] = joined(c, 0, (c.at + c.own) * Math.cos(t), (c.at + c.own) * Math.sin(t)); assert.ok(axis < 0.15, `axis ${axis}`); near(lip, 1, 0.05, 'lip');
      assert.ok(joined(c, 0.3, 0, 0)[1] > 1, 'between the jets there is no jet');
    }
    for (const r of [0.5, 2, 6]) { const [x, q] = joined(c, 400, r, 0); near(x, 400, 0.02, 'far down'); near(q, r, 0.12, 'one jet'); }
    let was = 0; for (let x = 0; x < 80; x += 0.5) { const X = joined(c, x, 1, 0)[0]; assert.ok(X >= was, 'the way down the jet never turns back'); was = X; }
    // the same from every nozzle to the next
    const a = 0.4, turn = (2 * Math.PI) / n, p = joined(c, 5, 2 * Math.cos(a), 2 * Math.sin(a)), q = joined(c, 5, 2 * Math.cos(a + turn), 2 * Math.sin(a + turn)); near(p[1], q[1], 1e-9, 'symmetry');
  }
});

test('the shader joins the jets by the same rule', () => {
  const s = readFileSync(new URL('../src/game/plume.ts', import.meta.url), 'utf8'), g = s.slice(s.indexOf('vec2 joined(vec3 p)')); for (const q of ['g = 1.0 / (1.0 + 0.25 * q * q)', 'h = 1.0 / (1.0 + q * q)', 'p.yz - g * uAxes[k]', 'pow(near, -0.0625), h * h)']) assert.ok(g.includes(q), q);
});

test('several nozzles close together have the pitch and the core of one with the exit area of all of them', () => {
  const g = run(SANDBOX).frames[40], of = (n: number) => { const d = many(n); return noiseOf(d, jetOf(d, g.p, g.throat)); }, one = of(1); assert.ok(one.peakHz > 100 && one.peakHz < 1600, `${one.peakHz} Hz`); for (const n of [2, 4]) { near(of(n).peakHz, one.peakHz, 0.03, `${n} nozzles`); near(of(n).core, one.core, 1e-9, `core of ${n}`); }
});

const through = (f: Firing, dt = 1 / 60) => { let t = 0, v = 1, real = 0, fast = 0; const at: [number, number][] = []; while (t < f.burnTime) { v += (paceAt(f, t) - v) * (1 - Math.exp(-dt * 6)); t += v * dt; real += dt; fast = Math.max(fast, v); at.push([t, v]); } return { real, fast, at }; };
test('a long burn is run through in a third of its time or less, and what is worth seeing goes at its own pace', () => {
  const f = run(END); assert.ok(f.burnTime > LONG, `${f.burnTime} s`); const { real, fast, at } = through(f); assert.ok(real < f.burnTime / 3, `${real} of ${f.burnTime} s`); assert.ok(fast > 0.95 * RUSH); const pace = (from: number, to: number) => Math.max(...at.filter(([t]) => t > from && t < to).map((q) => q[1]));
  assert.ok(pace(0, 1.9) < 1.6, 'ignition'); assert.ok(pace(f.burnTime - 0.7, f.burnTime) < 1.3, 'the end'); const more = sights(f, [f.burnTime / 2]); assert.equal(more.length, sights(f).length + 1); assert.equal(paceAt(f, f.burnTime / 2, [f.burnTime / 2]), 1); assert.equal(paceAt(f, f.burnTime / 2), RUSH);
});

test('the sound of a plain motor ends as before, and that of a soft sustain does not hiss as if it had ended', () => {
  const f = run(SANDBOX), e = endOf(f); assert.equal(e.low, 0.15); assert.equal(e.drop, 0.6 * f.peak); const soft = structuredClone(f); soft.frames = Array.from({ length: 101 }, (_, i) => ({ ...f.frames[0], t: i / 5, F: i < 10 ? 10000 : i < 100 ? 1200 : 0, p: i < 10 ? 9 : i < 100 ? 1.8 : 0 })); soft.burnTime = 20; soft.peak = 9; const s = endOf(soft); assert.ok(s.low < 0.12 && s.fades > 19 && s.drop < 1.8, JSON.stringify(s));
});

test('the static-firing page: the numbers of the boost and sustain motor and of the end burner', () => {
  const page = readFileSync(new URL('../src/content/docs/verify/static-firing.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' '), says = (...t: string[]) => { for (const q of t) assert.ok(page.includes(q), `the page says ${q}`); };
  // the two example charges of the grain page, with its pressure equation (game-charge.test.ts checks them there)
  const a = 4.05, n = 0.35, rho = 1770, cStar = 1540, CF = 1.5, L = 600, Kn = 7 ** (1 - n) * 1e9 / (rho * a * cStar), charge = (lengths: Length[], aft = false) => burnBack3({ od: 150, length: L, pieces: [{ from: 0, to: L, fore: false, aft, lengths }] });
  const burn = (bb: ReturnType<typeof burnBack3>) => { const st = bb.steps.filter((q) => q.burnArea > 0), At = Math.max(...st.map((q) => q.burnArea)) / Kn, p = (A: number) => (A / At / 1e9 * rho * a * cStar) ** (1 / (1 - n)); let t = 0; const at = st.map((q, i) => { if (i) t += ((q.y - st[i - 1].y) / 2) * (1 / (a * p(q.burnArea) ** n) + 1 / (a * p(st[i - 1].burnArea) ** n)); return { t, y: q.y, p: p(q.burnArea), F: (CF * p(q.burnArea) * At) / 1000 }; }); return { at, At, d: Math.sqrt((4 * At) / Math.PI), m: bb.propVolume * rho * 1e-9 }; };
  const b = burn(charge([{ from: 0, to: 420, port: { kind: 'circular', d: 50 } }, { from: 420, to: L, port: { kind: 'slots', slots: 10, coreD: 50, slotW: 6, slotD: 140 } }])), last = b.at.at(-1)!, low = b.at.filter((q) => q.y > 5 && q.y < 44).reduce((x, y) => (y.p < x.p ? y : x));
  const T = [0], P = [0], F = [0]; for (let i = 1; i < 850; i++) { const t = i * 0.01 - 0.02, k = Math.max(1, b.at.findIndex((q) => q.t >= t)), u = b.at[k - 1], v = b.at[k], w = (t - u.t) / (v.t - u.t), on = t >= 0 && t <= last.t; T.push(i * 0.01); P.push(on ? u.p + w * (v.p - u.p) : 0); F.push(on ? u.F + w * (v.F - u.F) : 0); }
  const r = reduceFiring({ t: T, p: P, F }, { mp: b.m, dPre: b.d, dPost: b.d, web: 50 }); near(r.read.burnTime, 8.1, 0.006, 'web burnout at the end'); near(r.pAction, 3.5, 0.02, 'mean pressure'); near(r.burnRate, 6.2, 0.01, 'one rate for all'); near(0.1 * r.pMax, 0.7, 0.02, 'level');
  const part = (y0: number, y1: number) => { const s = b.at.filter((q) => q.y >= y0 - 1e-6 && q.y <= y1 + 1e-6), D = s.at(-1)!.t - s[0].t; let I = 0, J = 0; for (let i = 1; i < s.length; i++) { const d = s[i].t - s[i - 1].t; I += ((s[i].p + s[i - 1].p) / 2) * d; J += ((s[i].F + s[i - 1].F) / 2) * d; } return { D, w: s.at(-1)!.y - s[0].y, p: I / D, r: (s.at(-1)!.y - s[0].y) / D, J }; }, B = part(0, low.y), S = part(low.y, 50.1);
  says(`The boost burns ${B.w.toFixed(1)} mm in ${B.D.toFixed(2)} s, ${B.r.toFixed(2)} mm/s at a mean of ${B.p.toFixed(2)} MPa`, `other ${S.w.toFixed(1)} mm in ${S.D.toFixed(2)} s, ${S.r.toFixed(2)} mm/s at ${S.p.toFixed(2)} MPa`, `= ${(Math.log(B.r / S.r) / Math.log(B.p / S.p)).toFixed(2)}$`, `the boost gives ${((100 * B.J) / (B.J + S.J)).toFixed(0)}% of the impulse`);
  const cf = (p: number) => thrustCoefficient(1.2, 6, p, 0.101325, divergence(15)).cf; says(`the ideal $C_F$ is ${cf(7).toFixed(2)} at 7.0 MPa and ${cf(2.1).toFixed(2)} at 2.1 MPa`, `The pressure falls ${(7 / 2.1).toFixed(1)} times and the thrust ${((7 * cf(7)) / (2.1 * cf(2.1))).toFixed(1)} times`);
  const e = burn(charge([{ from: 0, to: L, port: null }], true)), A = 0.9 ** -(1 - n), G2 = 1.2 * (2 / 2.2) ** (2.2 / 0.2), V = (Math.PI / 4) * 0.15 ** 2 * 0.6, tau = V / (G2 * cStar * e.At * 1e-6), thrust = e.at[0].F * 1000;
  says(`area has grown by ${(100 * (A - 1)).toFixed(1)}% and the diameter by ${(100 * (Math.sqrt(A) - 1)).toFixed(1)}%`, `only ${(e.d * (Math.sqrt(A) - 1)).toFixed(2)} mm on a throat of ${e.d.toFixed(1)} mm`, `The thrust falls by only ${(100 * (1 - 0.9 * A)).toFixed(1)}%`, `the pressure is ${(100 * (1.1 ** (1 / (1 - n)) - 1)).toFixed(0)}% higher`, `holds ${(V * 1000).toFixed(1)} litres`, `time constant is ${tau.toFixed(2)} s`, `takes ${(2.3026 * tau).toFixed(1)} s to fall to a tenth`);
  says(`The thrust is ${(thrust / 1000).toFixed(2)} kN`, `error of ${(500 / thrust).toFixed(1)}%`, `the ${e.m.toFixed(1)} kg of propellant that leaves is ${(e.m * 9.80665).toFixed(0)} N, which is ${((100 * e.m * 9.80665) / thrust).toFixed(0)}% of the thrust`); near(e.at.at(-1)!.t, 75, 0.002, 'burn time');
  // F ÷ p does not change when the burning area grows, and climbs with the throat
  assert.ok(A > 1.07 && readTrace({ t: T, y: P }).burnTime > 8);
});

test('a burn may be run through from ten seconds, and one that has been watched before from four', async () => {
  assert.ok(AGAIN < SOON && SOON < LONG, 'sooner than before, and sooner still the second time'); assert.equal(mayRunThrough(SOON, false), false); assert.equal(mayRunThrough(SOON + 0.1, false), true); assert.equal(mayRunThrough(16.6, false), true, 'the seventeen seconds of a campaign motor');
  assert.equal(mayRunThrough(6, false), false, 'a first firing of six seconds is watched'); assert.equal(mayRunThrough(6, true), true, 'the same six seconds a second time need not be'); assert.equal(mayRunThrough(AGAIN, true), false); assert.equal(mayRunThrough(1.5, true), false, 'nothing to gain on a short one');
  // the page: the key is offered by this rule, a firing counts as watched when it has ended, and only the player's own contract motor is remembered
  const { readFileSync } = await import('node:fs'), page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8');
  assert.match(page, /const rushable = \(\) => !!firing && mayRunThrough\(firing\.burnTime, shot === 'own' && !panel\.sandbox && watched_\.has\(panel\.order\.code\)\) && t > 0 && t < firing\.burnTime - 2 && !range\.burst;/); assert.match(page, /const f = firing!; if \(shot === 'own' && !panel\.sandbox\) watched_\.add\(panel\.order\.code\);/);
});
