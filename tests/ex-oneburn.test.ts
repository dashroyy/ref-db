import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ONEBURN as O, oneburn, obArea, obAt, obEnd, obFlow, obP, obTrace } from '../src/lib/ex/oneburn.ts';
import { massIn, massOut } from '../src/lib/ballistics.ts';
import { hexBolt, motorSection, oRing, path } from '../src/lib/draw.ts';

test('oneburn: the balance, the climb and the hot motor', () => {
  // the gas made equals the gas out at the ignition level
  const b = { ...O.prop, kn: O.kn0 };
  assert.ok(Math.abs(massIn(b, obEnd.p0) - massOut(b, obEnd.p0)) < 1e-6);
  assert.ok(Math.abs(obEnd.p0 - 3.38) < 0.02, String(obEnd.p0));
  // the area ×1.6 gives the pressure ×1.6^(1/0.65)
  assert.equal(obArea(O.b), 1.6);
  assert.ok(Math.abs(obEnd.p1 / obEnd.p0 - 1.6 ** (1 / 0.65)) < 1e-9);
  assert.ok(Math.abs(obP(O.b, true) / obP(O.b) - 1.08) < 1e-9);
  // the gas that leaves in the burn is the propellant
  const { p, t } = obTrace();
  let m = 0;
  for (let i = 1; i < t.length; i++) m += ((obFlow(p[i]) + obFlow(p[i - 1])) / 2) * (t[i] - t[i - 1]);
  const grain = Math.PI * (O.b ** 2 - O.a0 ** 2) * O.L * 1e-9 * O.prop.rhoP;
  assert.ok(Math.abs(m / grain - 1) < 0.002, `${m} against ${grain}`);
  assert.ok(Math.abs(obAt * O.kn0 - 2 * Math.PI * 0.06 * 0.8) < 1e-9);
  assert.ok(obEnd.tHot < obEnd.t && obEnd.hot < O.meop);
});

test('oneburn: finite, opacities 0 to 1, no jump where a step starts, and short readouts', () => {
  const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
  for (let j = 0; j <= 800; j++) {
    const s = oneburn(st(j / 200));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (a === 'width' || a === 'height') assert.ok(Number(x) >= 0, `${k} ${a}`);
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105);
  }
  for (const n of [1, 2, 3]) {
    const a = oneburn(st(n)), b = oneburn(st(n + 1e-6));
    for (const k of ['made', 'out', 'dot', 'gas', 'heat'] as const) for (const q of Object.keys(a[k])) if (typeof a[k][q] === 'number') assert.ok(Math.abs(Number(a[k][q]) - Number(b[k][q])) < 1.5, `${k}.${q} at step ${n}: ${a[k][q]} ${b[k][q]}`);
  }
});

test('draw: closed shapes with finite numbers, and a squeezed ring keeps its area', () => {
  const M = motorSection({ cy: 100, xF: 90, xA: 300, ro: 70 });
  for (const v of Object.values(M)) if (typeof v === 'string') assert.doesNotMatch(v, /NaN|undefined/);
  assert.ok(Math.abs(M.nozzleR(M.xT) - M.rT) < 0.2 && M.nozzleR(M.xE) > M.rT * 2);
  const b = hexBolt(50, 20, 10, 60, 25, 60);
  for (const v of [b.head, b.shank, b.thread, b.nut, b.washer(10)]) assert.match(v, /^M.*Z$/);
  // the flat of the squeezed ring: area = pi·h²/4 + h·flat
  const w = 20, h = 16, d = oRing(0, 0, w, h);
  const flat = 2 * Number(/H(-?[\d.]+)/.exec(d)![1]);
  assert.ok(Math.abs((Math.PI * h * h) / 4 + h * flat - (Math.PI * w * w) / 4) < 2);
  assert.equal(path([[0, 0], [1, 1]], false), 'M0,0 L1,1');
});
