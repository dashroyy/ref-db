import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREAD_TABLES } from '../src/lib/threadtables.ts';
import { ORING_TABLES } from '../src/lib/oringtables.ts';
import { trapLimits, acmeLimits } from '../src/lib/powerthreads.ts';
import T from '../src/data/threadref.json' with { type: 'json' };
import R from '../src/data/oringref.json' with { type: 'json' };
import F from '../src/data/orings.json' with { type: 'json' };

const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
const page = (p: string) => readFileSync(new URL(`../src/content/docs/${p}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');

test('each reference table is complete: a source, a check, unique keys, and rows that fit the columns', () => {
  for (const list of [THREAD_TABLES, ORING_TABLES]) {
    assert.equal(new Set(list.map((t) => t.key)).size, list.length);
    for (const t of list) {
      assert.ok(t.rows.length && t.src.length && t.check && t.std, t.key);
      for (const s of t.src) assert.ok(s.t && (!s.u || /^https?:\/\//.test(s.u)), `${t.key} ${s.t}`);
      for (const r of t.rows) {
        assert.equal(r.length, t.cols.length, t.key);
        for (const v of r) assert.ok(v === null || (typeof v === 'number' ? Number.isFinite(v) : v !== '' && !/undefined|NaN|\[object/.test(v)), `${t.key} ${JSON.stringify(r)}`);
      }
      for (const n of [...(t.notes ?? []), t.check, t.name]) assert.ok(!/—|\bnull\b/.test(n), `${t.key}: ${n}`);
    }
  }
});

test('a pair of minimum and maximum columns is in the right order in every row', () => {
  for (const t of [...THREAD_TABLES, ...ORING_TABLES]) t.cols.forEach((c, j) => {
    const p = t.cols[j - 1]; if (!p || !/^(max|min)$/.test(c.l)) return;
    for (const r of t.rows) if (typeof r[j] === 'number' && typeof r[j - 1] === 'number') assert.ok(c.l === 'max' ? r[j]! >= r[j - 1]! : r[j]! <= r[j - 1]!, `${t.key} ${r[0]} ${p.l}/${c.l}: ${r[j - 1]} ${r[j]}`);
  });
});

test('power thread limits agree with published values', () => {
  const s = trapLimits(8, 1.5, '7e', '7H')!; // IS 7685 / ISO 2903
  near(s.screw.d2max, 7.183, 0.0006, 'Tr8x1.5 d2max'); near(s.screw.d2min, 7.013, 0.0006, 'd2min'); near(s.screw.d3min, 5.921, 0.0011, 'd3min');
  near(trapLimits(20, 4, '8c', '8H')!.nut.D2max, 18.45, 0.0006, 'Tr20x4 8H D2max');
  for (const [cls, hi, lo] of [['2G', 4.7319, 4.6973], ['3G', 4.7364, 4.7202], ['4G', 4.7409, 4.7294]] as const) { // NBS H28, 5-2 Acme
    const a = acmeLimits('5', cls)!; near(a.d2max, hi, 0.00011, `Acme ${cls} max`); near(a.d2min, lo, 0.00011, `Acme ${cls} min`);
  }
});

test('British threads: the major diameter follows from the profile', () => {
  const rows = (k: string) => THREAD_TABLES.find((t) => t.key === k)!.rows as (string | number)[][];
  for (const [size, tpi, D, e] of rows('bsf')) near(+D, +e + 0.640327 * 25.4 / +tpi, 0.004, `BSF ${size}`);
  near(+rows('ba').find((r) => r[0] === '0 BA')![2], 6, 1e-6, '0 BA'); near(+rows('ba').find((r) => r[0] === '2 BA')![2], 4.7, 0.006, '2 BA');
});

test('the numbers on the thread data page come from the tables', () => {
  const b = T.proofLoads.find((r) => r.d === 10)! as { F10_9: number }, n = T.nutLoads.find((r) => r.d === 10)!, text = page('joints/thread-data.mdx');
  for (const v of [b.F10_9, n.proof10, n.proof8]) assert.ok(text.includes(`${(v / 1000).toFixed(1)} kN`) || text.includes(`${(v / 1000).toFixed(1)}`), String(v));
  assert.equal(((n.proof8 / b.F10_9 - 1) * 100).toFixed(0), '5');
});

test('the groove example on the O-ring data page is computed from the chart', () => {
  const g = R.glands.staticRadial.find((r) => r.section === 5.33)!, h = (g.depthIn[0] + g.depthIn[1]) / 2 * 25.4, w = (g.grooveWidth[0] + g.grooveWidth[1]) / 2, text = page('seals/o-ring-data.mdx');
  const sq = (d: number) => ((1 - h / d) * 100).toFixed(0), fill = (d: number) => ((Math.PI * d * d / 4 / (h * w)) * 100).toFixed(0);
  assert.deepEqual([h.toFixed(2), sq(5.33), sq(5.7), fill(5.7), fill(5.33)], ['4.36', '18', '24', '81', '71']);
  for (const s of ['4.36 mm deep', 'has 18% squeeze', 'has 24% squeeze', 'fills 81%', 'against 71%']) assert.ok(text.includes(s), s);
});

test('moving O-ring grooves use only the sizes that do not roll', () => {
  assert.deepEqual(R.glands.dynamic.map((r) => r.dash), ['006-012', '104-116', '201-222', '309-349', '425-460']);
  for (const [a, b] of R.glands.staticRadial.map((r, k) => [r, R.glands.dynamic[k]] as const)) assert.ok(b.depthIn[0] > a.depthIn[0], 'a moving seal has a deeper groove');
});

test('compounds: limits are in order, and no elastomer is "good" in liquid oxygen', () => {
  assert.equal(R.compounds.length, 76);
  for (const c of [...R.compounds, ...F.compounds]) {
    if (c.tMin !== undefined && c.tMax !== undefined) assert.ok(c.tMin < c.tMax, c.code);
    if (c.media) assert.ok(['no', undefined].includes((c.media as Record<string, string>).lox), c.code);
  }
  for (const c of F.compounds) { assert.deepEqual(Object.keys(c.media).sort(), F.media.map((m) => m.key).sort(), c.code); assert.notEqual(c.media.gox, 'ok', c.code); }
  const f = (k: string) => F.compounds.find((c) => c.code === k)!;
  assert.deepEqual([f('VMQ').tMin, f('VMQ').tMax, f('FEPM').tMax, f('IIR').tMin, f('PTFE-enc/FKM').tMin], [-54, 204, 204, -40, -20]);
});
