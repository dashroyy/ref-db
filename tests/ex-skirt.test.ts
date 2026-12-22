import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKIRT as K, skAt, skBand, skBolt, skEnd, skirt, skLoads, skMotor, skProp, skR, skStart, skThroat, skX, skY } from '../src/lib/ex/skirt.ts';

const near = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} against ${b}`);
const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));

test('skirt: the forces of the worked example, by hand', () => {
  const A = Math.PI * 150 ** 2, F = 1.5 * 10 * Math.PI * 25 ** 2;
  near(skLoads.fwd, 10 * A, 1e-6);
  near(skLoads.F, F, 1e-6);
  near(skLoads.aft, 10 * A - F, 1e-6);
  near(skThroat * K.cf, F, 1e-6);
  for (const [q, g, sk, mo] of [[1, 16.0, 7.84, 21.6], [0, 39.2, 19.2, 10.2]]) {
    const L = skAt(q), m = 26.61 + 111.2 * q;
    near(L.skirt, (F * 50) / (m + 50), 1e-6);
    near(L.g, g, 0.05); near(L.skirt / 1000, sk, 0.05); near(L.motor / 1000, mo, 0.05);
    near(L.skirt + L.motor, F, 1e-6);
    // the wall from the two ends: the aft end and the mass behind it, against the forward end less the skirt load
    near(skLoads.aft + L.motor, skLoads.fwd - L.skirt, 1e-6);
  }
  assert.equal((skEnd.skirt / skStart.skirt).toFixed(1), '2.5');
  assert.equal((skBolt.none / 1000).toFixed(2), '2.68');
  assert.equal((skBolt.end / 1000).toFixed(2), '1.48');
  near(skProp, 111.2, 1e-9);
});

test('skirt: the drawing is to scale and agrees with the readout', () => {
  // the width of the band at the aft end and at the skirt, px for each kN (two bands share the force)
  const ys = (d: string) => [...d.matchAll(/([-\d.]+),([-\d.]+)/g)].map((m) => Number(m[2]));
  for (const q of [1, 0.4, 0]) for (const s of [-1, 1] as const) {
    const y = ys(skBand(skAt(q).skirt, s));
    near(y[y.length - 1] - y[0], (skLoads.F / 1000) * K.px, 0.05);
    const at = Number(/H\d+ V([-\d.]+)/.exec(skBand(skAt(q).skirt, s))![1]) + 3.5;
    near(at, y[1], 0.02);
    near(2 * (K.cy + s * (K.ro + K.mid) - y[1]), (skAt(q).skirt / 1000) * K.px, 0.05);
  }
  // the burned area of the drawing grows with the burned mass
  const { R0, R1 } = skMotor;
  near(skR(1), R0, 1e-9); near(skR(0), R1, 1e-9);
  near((skR(0.5) ** 2 - R0 ** 2) / (R1 ** 2 - R0 ** 2), 0.5, 1e-9);
  for (let j = 1; j <= 100; j++) {
    const s = skirt([1, 1, 1, j / 100]);
    const m = /^(\d+) kg of propellant left · ([\d.]+) g · skirt ([\d.]+) kN$/.exec(String(s.rd.text));
    assert.ok(m, String(s.rd.text));
    const q = 1 - (Number(s.dot.cx) - K.ch.x0) / (K.ch.x1 - K.ch.x0);
    near(Number(m[1]), q * skProp, 0.6); near(Number(s.dot.cy), skY(Number(m[3])), 0.4);
    assert.ok(String(s.tp.text).includes(`${m[3]} kN`));
    near(Number(/([\d.]+) kN/.exec(String(s.tm.text))![1]) + Number(m[3]), skLoads.F / 1000, 0.11);
  }
  near(skX(0), K.ch.x1, 1e-9);
});

test('skirt: finite, opacities, readout lengths, and no jumps', () => {
  let last: ReturnType<typeof skirt> | undefined;
  for (let j = 0; j <= 2000; j++) {
    const s = skirt(st(j / 500));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (a === 'width') assert.ok(Number(x) >= 0);
      if (last && typeof x === 'number') near(x, Number(last[k][a]), a === 'opacity' ? 0.05 : 4, `${k}.${a} at ${j}`);
    }
    assert.ok([...`${s.stat.text}${s.rd.text}`].length <= 105);
    last = s;
  }
  for (const n of [1, 2, 3]) {
    const a = skirt(st(n)), b = skirt(st(n + 1e-7));
    for (const k of Object.keys(a)) if (k !== 'stat' && k !== 'rd') assert.deepEqual(a[k], b[k], `${k} at step ${n}`);
  }
});
