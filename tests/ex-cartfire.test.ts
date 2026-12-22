import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARTFIRE as O, cartfire, cfFill, cfHoop, cfLoad, cfPeak } from '../src/lib/ex/cartfire.ts';
import { constantPort } from '../src/lib/erosive.ts';

test('cartfire: the tight entry leaves most of the pressure across the charge, and the wide one almost none', () => {
  assert.ok(Math.abs(cfPeak[0] - 5.8) < 0.05 && Math.abs(cfPeak[1] - 0.47) < 0.01, String(cfPeak));
  // Lamé with the difference inside: (b² + a²)/(b² − a²)
  assert.ok(Math.abs(cfHoop[0] / cfPeak[0] - (3600 + 484) / (3600 - 484)) < 1e-9);
  assert.ok(cfFill(100).peak < cfPeak[0] && cfFill(100).peak > cfPeak[1]);
});

test('cartfire: the push is the port drop on the end face and the inertia, largest at ignition', () => {
  const l = cfLoad(0), face = Math.PI * (O.b ** 2 - O.a ** 2);
  assert.ok(Math.abs(l.gas - O.p * (1 - 1 / constantPort(O.j0, O.gamma).staticDrop) * face) < 1e-6);
  assert.ok(Math.abs(l.inertia - face * O.L * 1e-9 * O.rho * 9.80665 * O.accelG) < 1e-6);
  let last = Infinity;
  for (let w = 0; w <= O.webEnd; w += 0.02) { const t = cfLoad(w).total; assert.ok(t < last); last = t; }
  assert.ok(l.total / 1000 < O.fChart.fMax);
});

test('cartfire: finite, opacities 0 to 1, no jump where a step starts, and short readouts', () => {
  const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
  for (let j = 0; j <= 800; j++) {
    const s = cartfire(st(j / 200));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1, `${k} ${x}`);
      if (a === 'width' || a === 'height') assert.ok(Number(x) >= 0, `${k} ${a}`);
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105, s.stat.text + s.rd.text);
  }
  for (const n of [1, 2, 3]) {
    const a = cartfire(st(n)), b = cartfire(st(n + 1e-6));
    for (const k of Object.keys(a)) for (const q of Object.keys(a[k])) if (typeof a[k][q] === 'number' && !(k === 'wipe2' || k === 'pull')) assert.ok(Math.abs(Number(a[k][q]) - Number(b[k][q])) < 1.5, `${k}.${q} at step ${n}: ${a[k][q]} ${b[k][q]}`);
  }
});
