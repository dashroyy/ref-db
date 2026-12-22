import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOOP as O, LP_WALK, fx, loop, lpAt, lpBase, lpGen, lpGland, lpHalf, lpMid, lpX } from '../src/lib/ex/loop.ts';

const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} against ${b}`);

test('loop: the stack against a calculation by hand, and against the page and the calculator', () => {
  near(lpGland, 150.0315 - 74.94 - 70.75);
  near(lpBase.nominal, 5.33 - lpGland);
  near(lpMid, 5.33 - (150.0315 - 141.5) / 2);
  const t = [0.13, 0.025, 0.025, 0.01, 0.0315]; // the ring, root ÷ 2, runout ÷ 2, pilot ÷ 2, bore
  const rss = (v: number[]) => Math.sqrt(v.reduce((a, x) => a + x * x, 0));
  near(lpBase.wcMin, 0.9885 - t.reduce((a, x) => a + x, 0));
  near(lpBase.rss, rss(t));
  near(lpHalf.rss, rss([t[0], ...t.slice(1).map((x) => x / 2)]));
  near(lpGen.wcMin, lpBase.wcMin - 0.075);
  // the least squeeze from the limits themselves: the smallest ring in the deepest gland
  near(lpBase.wcMin, 5.2 - (150.063 - 149.86 / 2 - 141.45 / 2 + 0.025));
  assert.ok(lpHalf.rssMin - lpBase.rssMin < 0.01 && lpHalf.rssMin > lpBase.rssMin);
  assert.ok(lpBase.wcMin > O.need && lpGen.wcMin < O.need);
  assert.equal(fx(0.9885), '0.989');
  const page = readFileSync(new URL('../src/content/docs/drawing/tolerance-stack.mdx', import.meta.url), 'utf8');
  for (const s of [`nominal squeeze is ${fx(lpBase.nominal)} mm`, `**${fx(lpBase.wcMin)} mm**`, `**${fx(lpBase.rssMin)} mm**`, `**${fx(lpGen.wcMin)} mm**`, `**${Math.round(100 * lpBase.rows[0].varShare)}% of the`]) assert.ok(page.includes(s), s);
  const calc = readFileSync(new URL('../src/components/StackCalc.astro', import.meta.url), 'utf8');
  for (const s of ['max: 5.46, min: 5.2', 'max: 150.063, min: 150', 'max: 149.9, min: 149.86', 'max: 141.55, min: 141.45']) assert.ok(calc.includes(s), s);
});

test('loop: the arrows close, and the drawing agrees with the numbers', () => {
  // each arrow starts where the last one ends, and the last one ends at the start of the first
  LP_WALK.forEach((q, i) => assert.equal(q.x1, LP_WALK[(i + 1) % 5].x0));
  assert.equal(LP_WALK[0].x0, O.L);
  // on the drawing too, the open side has the deeper gland and both rings are squeezed
  const open = lpAt.RL - O.L, tight = O.R - lpAt.RR;
  assert.ok(open > tight && open < O.d);
  const end = loop([1, 1, 1, 1]);
  const low = (ks: string[]) => Math.min(...ks.map((k) => Number(end[k].x)));
  const s = (x: number) => lpBase.nominal - (O.chart.x - x) / O.chart.k;
  near(s(low(['w0', 'w1', 'w2', 'w3', 'w4'])), lpBase.wcMin, 1e-4);
  near(s(low(['r0', 'r1'])), lpBase.rssMin, 1e-4);
  near(s(low(['h0', 'h1'])), lpHalf.rssMin, 1e-4);
  near(s(low(['g0', 'g1', 'g2', 'g3', 'g4'])), lpGen.wcMin, 1e-4);
  assert.ok(low(['w4']) > lpX(O.need) && low(['g4']) < lpX(O.need), 'one bar passes and one fails');
  // the tolerances on the arrows add up to the worst case
  const tol = (q: number[]) => ['tRo', 'tRu', 'tPi', 'tBo'].reduce((a, k) => a + Number(String(loop(q)[k].text).slice(2)), 0.13);
  near(tol([1, 1, 1, 0]), lpBase.wc, 1e-6);
  near(tol([1, 1, 1, 1]), lpGen.wc, 1e-6);
  near(tol([1, 1, 1, 0.38]), lpHalf.wc, 2e-4);
  assert.match(String(loop([1, 1, 1, 0.38]).rd.text), new RegExp(`RSS ${fx(lpHalf.rssMin)} mm$`));
  assert.match(String(end.rd.text), new RegExp(`${fx(lpGen.wcMin)} mm$`));
  assert.match(String(loop([1, 0, 0, 0]).nomt.text), /0\.989$/);
});

test('loop: finite, opacities 0 to 1, no jump, and short readouts', () => {
  let last = loop(st(0));
  for (let j = 1; j <= 1600; j++) {
    const s = loop(st(j / 400));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1 && Math.abs(Number(x) - Number(last[k][a])) < 0.35, `${k} opacity at ${j}`);
      if (a === 'width') assert.ok(Number(x) >= 0, `${k} width`);
      if (typeof x === 'number' && a !== 'opacity') assert.ok(Math.abs(x - Number(last[k][a])) < 20, `${k}.${a} at ${j}`);
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105 && String(s.stat.text).length <= 52, `${s.stat.text} ${s.rd.text}`);
    last = s;
  }
  // where a step starts, nothing moves
  for (const n of [1, 2, 3]) {
    const a = loop(st(n)), b = loop(st(n + 1e-6));
    for (const k of Object.keys(a)) for (const q of Object.keys(a[k])) if (typeof a[k][q] === 'number') assert.ok(Math.abs(Number(a[k][q]) - Number(b[k][q])) < 0.05, `${k}.${q} at step ${n}`);
  }
});
