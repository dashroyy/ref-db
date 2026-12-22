import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CORNER as O, corner, crCorner, crElement, crExact, crField, crHot, crLam, crStep, crWall, crX, crY, crZone } from '../src/lib/ex/corner.ts';

const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));

test('corner: the wall settles on the closed form and the corner grows as h^(λ − 1)', () => {
  const [p, r, t, E, nu] = O.wall, W = crWall();
  // the closed form written again: a long cylinder clamped at its end, M0 = 2·D·β²·w
  const b = (3 * (1 - nu * nu)) ** 0.25 / Math.sqrt(r * t), D = (E * t ** 3) / (12 * (1 - nu * nu));
  const w = ((p * r * r) / (E * t)) * (1 - nu / 2);
  const exact = (p * r) / (2 * t) + (6 * 2 * D * b * b * w) / (t * t);
  assert.ok(Math.abs(crExact / exact - 1) < 1e-9);
  assert.ok(Math.abs(crZone - Math.PI / b) < 1e-9 && Math.round(crZone) === 35);
  assert.deepEqual(W.map(Math.round), [1267, 1811, 2108, 2205, 2232, 2238]);
  assert.ok(Math.abs(W[5] / exact - 1) < 0.002);
  // the condition of the free faces for 270°: sin(3πλ/2) = λ
  assert.ok(Math.abs(Math.sin(1.5 * Math.PI * crLam) - crLam) < 1e-9 && crLam > 0.5 && crLam < 1);
  assert.equal(crStep.toFixed(2), '1.37');
  assert.equal(crCorner(5).toFixed(2), '4.85');
  // the coloured elements give the same growth as the chart, from the field alone
  O.hs.forEach((h, i) => assert.ok(Math.abs(crHot(h) / crHot(32) / crCorner(i) - 1) < 1e-9, `${h} mm`));
  // after one halving the two parts look alike; after three they do not
  assert.ok(W[1] / W[0] > crCorner(1) && crCorner(3) > 1.4 * (W[3] / W[0]));
});

test('corner: the field is symmetric about the bisector and strongest at the corner', () => {
  // the bisector maps (x, y) to (-y, -x)
  for (const [x, y] of [[5, 3], [-4, 9], [12, 1], [-6, -2]]) assert.ok(Math.abs(crField(x, y) / crField(-y, -x) - 1) < 1e-9);
  assert.ok(crElement(0, 0, 4) > crElement(4, 0, 4) && crElement(-4, 0, 4) > crElement(-16, 12, 4));
});

test('corner: finite, opacities 0 to 1, no jump, short readouts that agree with the drawing', () => {
  let last = corner(st(0));
  for (let j = 0; j <= 1600; j++) {
    const s = corner(st(j / 400));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (a === 'width') assert.ok(Number(x) >= 0);
      if (typeof x === 'number') assert.ok(Math.abs(x - Number(last[k][a])) < (a === 'opacity' ? 0.06 : 6), `${k}.${a} jumps at ${j}`);
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 95);
    // while the dots stand on a mesh, the readout names that mesh and its values
    const i = O.hs.findIndex((_, q) => Math.abs(crX(q) - Number(s.cdot.cx)) < 0.02);
    if (i >= 0) {
      assert.ok(Math.abs(Number(s.cdot.cy) - crY(crCorner(i))) < 0.1 && Math.abs(Number(s.wdot.cy) - crY(crWall()[i] / crWall()[0])) < 0.1);
      assert.equal(s.ctag.text, `×${crCorner(i).toFixed(2)}`);
      assert.equal(s.wtag.text, `${Math.round(crWall()[i])} MPa`);
      if (/elements/.test(String(s.rd.text))) assert.match(String(s.rd.text), new RegExp(`^${O.hs[i]} mm `));
    }
    last = s;
  }
});

test('corner: the page shows it once, and the caption has the exponent of the theory', () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  assert.equal(read('content/docs/verify/fea-and-test.mdx').split('<FeaConvergence />').length, 2);
  assert.ok(read('components/FeaConvergence.astro').includes(`the power −${(1 - crLam).toFixed(2)}.`));
});
