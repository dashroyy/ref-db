import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UNTEST as U, untested, utAt, utHalf, utHeight, utHidden } from '../src/lib/ex/untested.ts';

const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
const num = (x: unknown) => Number(x);

test('untested: the joints with a hidden cut, counted case by case', () => {
  // each joint: ring A cut or not, ring B cut or not. A joint test from inside passes when one ring is good. With a port,
  // the test finds a cut ring with the probability c.
  const { d, c } = U.ex;
  let noPort = 0, port = 0;
  for (const a of [true, false]) for (const b of [true, false]) {
    const p = (a ? d : 1 - d) * (b ? d : 1 - d);
    if (a !== b) { noPort += p; port += p * (1 - c); }
  }
  assert.ok(Math.abs(utHidden(false) - 1e4 * noPort) < 1e-9);
  assert.ok(Math.abs(utHidden(true) - 1e4 * port) < 1e-9);
  assert.equal(utHidden(false).toFixed(0), '198');
  assert.equal(utHidden(true).toFixed(0), '2');
  // the inputs are those of the worked example of the page
  const page = readFileSync(new URL('../src/content/docs/fundamentals/criticality.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  for (const t of ['a random failure of $1 \\times 10^{-4}$, an assembly defect of 1 in 100, a leak test that finds 99% of defects, and $\\beta = 0.05$', '<SealTest />']) assert.ok(page.includes(t), t);
});

test('untested: the rings are squeezed, stay in their grooves and keep their area', () => {
  const h = U.floor - U.bore, a = utHalf(h);
  assert.ok(Math.abs((Math.PI * h * h) / 4 + h * (2 * a - h) - (Math.PI * U.free ** 2) / 4) < 1e-9);
  const sq = 1 - h / U.free;
  assert.ok(sq > 0.1 && sq < 0.25, String(sq));
  for (const g of [U.g1, U.g2]) {
    assert.ok(Math.abs(utAt(g, -1) - a - g[0]) < 1e-9 && Math.abs(utAt(g, 1) + a - g[1]) < 1e-9);
    assert.ok(2 * a < g[1] - g[0]);
  }
  assert.equal(utHeight(U.end + 40), U.free);
  assert.equal(utHeight(U.g2[1]), h);
});

test('untested: direction of the push, and the gauge agrees with the readout', () => {
  const cx = (s: ReturnType<typeof untested>) => num(/translate\((-?[\d.]+)/.exec(String(s.cut.transform))![1]);
  const mid = utAt(U.g1, 0);
  assert.ok(cx(untested(st(1))) === Math.round(mid * 100) / 100);
  assert.ok(cx(untested(st(2))) > mid && cx(untested(st(3))) < mid); // from inside: outward. From the port: toward the chamber.
  for (let j = 200; j <= 600; j++) {
    const s = untested(st(j / 200)), rd = String(s.rd.text);
    const m = /gauge (\d+)%$/.exec(rd);
    if (!m) continue;
    const n = rd.startsWith('test from inside') ? s.needle1 : s.needle2;
    const p = (num(/rotate\((-?[\d.]+)/.exec(String(n.transform))![1]) + 120) / 172;
    assert.ok(Math.abs(100 * p - num(m[1])) < 0.6, rd);
  }
  // no port and no gas in it before step 3; the outer ring never lets gas out: the gas ends at its centre
  for (let j = 0; j <= 400; j++) assert.equal(untested(st(j / 200)).port.opacity, 0);
  const e = untested(st(4));
  assert.equal(e.val1.text, '198');
  assert.equal(e.val2.text, '2');
  assert.match(String(e.rd.text), /no port: 198 .* port: 2$/);
  assert.ok(Math.abs(num(e.bar1.width) / num(e.bar2.width) - 100) < 1);
  assert.equal(num(e.gas1.opacity), 0);
});

test('untested: finite, opacities 0 to 1, continuous, short readouts', () => {
  let prev = untested(st(0));
  for (let j = 0; j <= 1600; j++) {
    const s = untested(st(j / 400));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(num(x) >= 0 && num(x) <= 1);
      if (a === 'width') assert.ok(num(x) >= 0);
      if (typeof x === 'number' && a !== 'stroke-dashoffset') {
        const lim = a === 'opacity' ? 0.16 : 16;
        assert.ok(Math.abs(x - num(prev[k][a])) <= lim, `${k}.${a} jumps at ${j / 400}: ${prev[k][a]} to ${x}`);
      }
    }
    assert.ok([...`${s.stat.text}${s.rd.text}`].length <= 105);
    assert.ok([...String(s.stat.text)].length <= 52);
    prev = s;
  }
});
