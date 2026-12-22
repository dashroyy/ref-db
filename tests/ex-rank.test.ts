import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RANK as K, rank, rkEnds, rkP4, rkP5, rkScore, rkT4, rkT5, rkX } from '../src/lib/ex/rank.ts';
import { normalise } from '../src/lib/trade.ts';

const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} against ${b}`);

test('rank: the totals by hand, and the numbers of the page', () => {
  // four options: carbon/epoxy = 30·1 + 25·0 + 20·(0.5/3) + 15·0.5 + 10·0.5, and D6AC = 0 + 0 + 20 + 15 + 10
  near(rkT4[3], 30 + 20 * (0.5 / 3) + 7.5 + 5);
  near(rkT4[0], 45);
  // five: D6AC = 30·55/220 + 0 + 20·3/3.2 + 15 + 10·2/3
  near(rkT5[0], (30 * 55) / 220 + (20 * 3) / 3.2 + 15 + 20 / 3);
  near(rkT5[3], 30 + (20 * 0.5) / 3.2 + 7.5 + 10 / 3);
  const page = readFileSync(new URL('../src/content/docs/materials/trade-study.mdx', import.meta.url), 'utf8');
  for (const v of [rkT4[3], rkT4[0], rkT5[0], rkT5[3], rkT5[4]]) assert.ok(page.includes(v.toFixed(1)), v.toFixed(1));
  assert.deepEqual(rkP4, [1, 2, 3, 0, 4]);
  assert.deepEqual(rkP5, [1, 3, 4, 2, 0]);
});

test('rank: the moving scale gives the min-max scores at both ends', () => {
  K.crit.forEach((c, k) => {
    const a = normalise(c.values.slice(0, 4), c.dir), b = normalise(c.values, c.dir);
    a.forEach((s, i) => near(rkScore(k, i, 0), s));
    b.forEach((s, i) => near(rkScore(k, i, 1), s));
    // the best option is on the right of the drawing
    const [w, best] = rkEnds(k, 1);
    near(rkX(k, w), K.ruler.x0);
    near(rkX(k, best), K.ruler.x1);
  });
  // three of the five scales stretch
  assert.equal(K.crit.filter((_, k) => rkEnds(k, 0).some((v, i) => v !== rkEnds(k, 1)[i])).length, 3);
});

test('rank: the drawing agrees with the totals and the places', () => {
  const y = (s: Record<string, string | number>) => Number(/translate\(0 ([-\d.]+)\)/.exec(String(s.transform))![1]);
  const check = (u: number, t: number[], p: number[]) => {
    const s = rank(st(u));
    (['a', 'b', 'c', 'd', 'e'] as const).forEach((l, i) => {
      if (i >= t.length) return;
      near(Number(s[`b${l}`].width), (K.bar.w * t[i]) / K.bar.max, 0.01);
      assert.equal(s[`v${l}`].text, t[i].toFixed(1));
      near(y(s[`g${l}`]), K.bar.y0 + K.bar.dy * p[i], 0.01);
    });
    // the points add up to the total
    for (const [q, i] of [['p', 0], ['q', 3]] as const) {
      near(['a', 'b', 'c', 'd', 'e'].reduce((a, l) => a + Number(s[q + l].text), 0), t[i], 0.21);
      assert.equal(s[`${q}t`].text, t[i].toFixed(1));
    }
  };
  check(1, rkT4, rkP4);
  check(2, rkT5, rkP4); // the bars have the new lengths, and the list is sorted in step 3
  check(3, rkT5, rkP5);
  check(4, rkT4, rkP4);
  assert.match(String(rank(st(2)).rd.text), /D6AC \+2\.9 · carbon\/epoxy −1\.9/);
  assert.match(String(rank(st(4)).rd.text), /0\.8 points/);
});

test('rank: finite, opacities 0 to 1, continuous, and short readouts', () => {
  let prev: ReturnType<typeof rank> | null = null;
  for (let j = 0; j <= 3200; j++) {
    const s = rank(st(j / 800));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (/opacity/.test(a)) assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (a === 'width') assert.ok(Number(x) >= 0, `${k} ${x}`);
      if (!prev || a === 'text' || k === 'add' || k === 'dia') continue; // these two paths get and lose parts
      const n = (z: unknown) => (String(z).match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const p = n(prev[k][a]), q = n(x);
      assert.equal(p.length, q.length, `${k}.${a}`);
      p.forEach((z, i) => assert.ok(Math.abs(z - q[i]) < (/opacity/.test(a) ? 0.2 : 6), `${k}.${a} at ${j}: ${z} ${q[i]}`));
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105);
    prev = s;
  }
});
