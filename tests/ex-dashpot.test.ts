import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DASHPOT as D, dashpot, dpArm, dpErr, dpFit, dpPeak, dpRubber, dpSeries, dpStrain, dpStress, dpYe, DP_SLS } from '../src/lib/ex/dashpot.ts';
import { creepCompliance, relaxation } from '../src/lib/visco.ts';

const near = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} against ${b}`);
const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));

test('dashpot: the three models against the functions of visco.ts and a step-by-step integration', () => {
  // the pull and the hold: the relaxation modulus summed over the ramp (superposition)
  for (const t of [0.05, 0.1, 0.5, 1, 4]) {
    const n = 4000, q = Math.min(t, D.pull);
    let s = 0;
    for (let i = 0; i < n; i++) s += relaxation(DP_SLS, t - (q * (i + 0.5)) / n) / n;
    near(dpStress(t)[2], (s * q) / D.pull, 1e-6, `solid at ${t}`);
    near(dpStress(t)[0], dpStress(t)[2] - Math.min(1, t / D.pull), 1e-12);
  }
  near(dpPeak, 11, 1e-12);
  near(dpStress(D.pull * 0.9999)[1], dpPeak, 0.01);
  assert.equal(dpStress(1)[1], 1);
  // the creep of the solid is the creep compliance; the recovery is its superposition
  const ts = [0.1, 0.5, 1, 2];
  creepCompliance(DP_SLS, ts).forEach((j, i) => near(dpStrain(ts[i], true).sl, j, 1e-3));
  for (const t of [2.5, 4, 7]) {
    const [a, b] = creepCompliance(DP_SLS, [t, t - D.load]);
    near(dpStrain(t, false).sl, a - b, 3e-3, `recovery at ${t}`);
  }
  // Maxwell and Kelvin-Voigt: d(eps)/dt from the dashpot, integrated
  let kv = 0, mx = 0;
  const h = 1e-4;
  for (let i = 0; i < D.end / h; i++) { const s = i * h < D.load ? 1 : 0; kv += h * (s - kv); mx += h * s; }
  near(dpStrain(D.end, false).kv, kv, 1e-3);
  near(dpStrain(D.end, false).mx, mx, 1e-3);
  // the force balance: long-term spring plus arm carries the load, and then nothing
  for (const t of [0, 1, 2]) near(dpStrain(t, true).sl + dpStrain(t, true).sa, 1, 1e-12);
  for (const t of [2, 5]) near(dpStrain(t, false).sl + dpStrain(t, false).sa, 0, 1e-12);
  assert.ok(dpArm(D.hold) < 0.025);
});

test('dashpot: one arm for each decade follows the seal compound, and one arm does not', () => {
  const { one, five } = dpSeries();
  assert.ok(five.terms.every((a) => a.e > 0) && five.eInf > 0 && one.terms[0].e > 0);
  assert.ok(dpErr(five) < 0.03 && dpErr(one) > 0.25, `${dpErr(five)} ${dpErr(one)}`);
  near(dpRubber(1), 11.6, 0.05); // the value of the worked example
  // no other single arm does better than about 20% anywhere
  for (let k = -30; k <= 30; k++) assert.ok(dpErr(dpFit([10 ** (k / 10)])) > 0.2);
  // one arm falls from 90% to 10% in about 1.3 decades
  near(Math.log10(Math.log(10) / -Math.log(0.9)), 1.34, 0.01);
});

test('dashpot: finite, opacities, readouts, no jumps, and the drawing agrees with the readout', () => {
  let last: ReturnType<typeof dashpot> | undefined;
  for (let j = 0; j <= 4000; j++) {
    const s = dashpot(st(j / 1000));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (a === 'width') assert.ok(Number(x) >= 0);
    }
    assert.ok([...`${s.stat.text}${s.rd.text}`].length <= 105, String(s.rd.text));
    // the parts never jump
    const y = (t: unknown) => Number(/[ (]([-\d.]+)\)$/.exec(String(t))![1]);
    if (last) for (const k of ['mc', 'kc', 'sc', 'mr', 'sr', 'b1', 'b3', 'b5'] as const) near(y(s[k].transform), y(last[k].transform), 1.2, `${k} at ${j}`);
    if (last) for (const k of ['ca', 'cb', 'cols', 'prony', 'stops', 'wm', 'rest'] as const) near(Number(s[k].opacity), Number(last[k].opacity), 0.1, `${k} at ${j}`);
    // the piston stays inside its cylinder: 52 px from its rest place to the cap, less half its height
    assert.ok(y(s.mc.transform) - y(s.mr.transform) <= 44 && y(s.mc.transform) - y(s.mr.transform) >= -1e-9);
    last = s;
  }
  for (const n of [1, 2, 3]) {
    const a = dashpot(st(n)), b = dashpot(st(n + 1e-7));
    for (const k of Object.keys(a)) if (k !== 'stat' && k !== 'rd') for (const q of Object.keys(a[k])) if (typeof a[k][q] === 'number') near(Number(a[k][q]), Number(b[k][q]), k === 'dg' ? 400 : 0.1, `${k}.${q} at step ${n}`);
  }
  const e = dashpot([1, 1, 1, 0]);
  assert.equal(e.rd.text, 'strain left: 2.00 · 0.01 · 0.03');
  near(Number(e.dm.cy), dpYe(2), 0.01);
  assert.equal(e.mc.transform, `translate(0 ${2 * D.U})`);
  assert.match(String(dashpot([1, 1, 1, 1]).rd.text), /^1000 s: rubber 6\.6, five arms 6\.8, one arm 7\.7$/);
});
