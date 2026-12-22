import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARGESPRING as O, chargespring, csForce, csGrow, csHold, csLoose, csMass } from '../src/lib/ex/chargespring.ts';

const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} ${b}`);

test('chargespring: the same preload at assembly, and only the soft spring holds in the cold', () => {
  near(csForce('stiff', O.t0), 900, 1e-9); near(csForce('soft', O.t0), 900, 1e-9);
  near(csGrow(O.cold), -(80 - 12.3) * 1e-6 * 800 * 60, 1e-9);
  assert.equal(csForce('stiff', O.cold), 0); near(csLoose('stiff', O.cold), 1.75, 0.01);
  near(csForce('soft', O.cold), 412.6, 0.5); near(csHold('soft', O.cold), 412.6 / (csMass * 9.80665), 0.01);
  near(csForce('stiff', O.hot), 2200, 1); near(csForce('soft', O.hot), 1225, 1);
  assert.ok(csForce('stiff', O.hot) / 1000 < O.chart.fMax);
});

test('chargespring: finite, opacities 0 to 1, no jump where a step starts, and short readouts', () => {
  const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
  for (let j = 0; j <= 800; j++) {
    const s = chargespring(st(j / 200));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1, `${k} ${x}`);
      if (a === 'width') assert.ok(Number(x) >= 0, `${k} ${a}`);
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105, s.stat.text + s.rd.text);
    assert.ok(s.f0.text!.toString().length <= 34 && s.f1.text!.toString().length <= 34, String(s.f0.text));
  }
  for (const n of [1, 2, 3]) {
    const a = chargespring(st(n)), b = chargespring(st(n + 1e-6));
    for (const k of Object.keys(a)) for (const q of Object.keys(a[k])) if (typeof a[k][q] === 'number') assert.ok(Math.abs(Number(a[k][q]) - Number(b[k][q])) < 1.5, `${k}.${q} at step ${n}`);
  }
});
